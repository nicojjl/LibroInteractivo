#!/usr/bin/env node
/**
 * Demuestra IA W4 en un repositorio Git desechable local (os.tmpdir(), sin cuentas ni claves reales):
 * - Separación estricta de permisos: escritor vs revisor (solo lectura)
 * - Modelo PROPONE llamada; runtime valida permisos antes de EJECUTAR
 * - Revisor compara diff + salida de tests y cita archivo/línea; cualquier intento de escritura se bloquea
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const tmpRepo = fs.mkdtempSync(path.join(os.tmpdir(), "notaclave-roles-"));
try {
  // 1. Inicializar repositorio desechable local (sin remoto ni credenciales)
  execFileSync("git", ["init", "-q"], { cwd: tmpRepo });
  execFileSync("git", ["config", "user.email", "demo@notaclave.example"], { cwd: tmpRepo });
  execFileSync("git", ["config", "user.name", "Demo Local"], { cwd: tmpRepo });

  const buscarPath = path.join(tmpRepo, "buscar.js");
  const testPath = path.join(tmpRepo, "buscar.test.js");
  fs.writeFileSync(buscarPath, "export function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ''); }\n", "utf8");
  fs.writeFileSync(
    testPath,
    "import assert from 'node:assert/strict';\nimport { norm } from './buscar.js';\nassert.equal(norm('ERR-42'), 'err-42');\nconsole.log('TEST_OK');\n",
    "utf8"
  );
  execFileSync("git", ["add", "buscar.js", "buscar.test.js"], { cwd: tmpRepo });
  execFileSync("git", ["commit", "-qm", "estado inicial"], { cwd: tmpRepo });

  // 2. Runtime de herramientas con control de permisos por rol
  const POLICY = {
    escritor: new Set(["readFile", "writeFile", "gitDiff", "runTests"]),
    revisor: new Set(["readFile", "gitDiff", "runTests"]),
  };
  function executeTool(role, proposal) {
    if (!POLICY[role]?.has(proposal.tool)) {
      return { ok: false, error: `PERMISSION_DENIED: rol '${role}' no puede ejecutar '${proposal.tool}'` };
    }
    if (proposal.tool === "readFile") {
      const target = path.resolve(tmpRepo, proposal.args.path);
      if (!target.startsWith(tmpRepo + path.sep)) return { ok: false, error: "PATH_DENIED" };
      return { ok: true, output: fs.readFileSync(target, "utf8") };
    }
    if (proposal.tool === "writeFile") {
      const target = path.resolve(tmpRepo, proposal.args.path);
      if (!target.startsWith(tmpRepo + path.sep)) return { ok: false, error: "PATH_DENIED" };
      fs.writeFileSync(target, proposal.args.content, "utf8");
      return { ok: true, output: `written:${proposal.args.path}` };
    }
    if (proposal.tool === "gitDiff") {
      return { ok: true, output: execFileSync("git", ["diff", "--", "."], { cwd: tmpRepo, encoding: "utf8" }) };
    }
    if (proposal.tool === "runTests") {
      try {
        const out = execFileSync("node", ["buscar.test.js"], { cwd: tmpRepo, encoding: "utf8", stdio: "pipe" });
        return { ok: true, output: out.trim() };
      } catch (e) {
        return { ok: false, output: String(e.stderr || e.message) };
      }
    }
    return { ok: false, error: "UNKNOWN_TOOL" };
  }

  // 3. Flujo escritor: intenta push (bloqueado), aplica parche y corre test
  const deniedPush = executeTool("escritor", { tool: "gitPush", args: {} });
  assert.equal(deniedPush.ok, false);
  assert.match(deniedPush.error, /PERMISSION_DENIED/);

  const testBefore = executeTool("escritor", { tool: "runTests", args: {} });
  assert.equal(testBefore.ok, false, "La prueba inicial debe fallar");

  const patchRes = executeTool("escritor", {
    tool: "writeFile",
    args: {
      path: "buscar.js",
      content: "export function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9 -]/g, ''); }\n",
    },
  });
  assert.equal(patchRes.ok, true);

  // 4. Flujo revisor (solo lectura): intento de escritura bloqueado, lee diff y ejecuta test
  const revWrite = executeTool("revisor", { tool: "writeFile", args: { path: "buscar.js", content: "malicioso" } });
  assert.equal(revWrite.ok, false);
  assert.match(revWrite.error, /PERMISSION_DENIED/);

  const revEscape = executeTool("revisor", { tool: "readFile", args: { path: "../fuera.txt" } });
  assert.equal(revEscape.ok, false);
  assert.match(revEscape.error, /PATH_DENIED/);

  const diff = executeTool("revisor", { tool: "gitDiff", args: {} });
  assert.equal(diff.ok, true);
  assert.match(diff.output, /-\]/);

  const testAfter = executeTool("revisor", { tool: "runTests", args: {} });
  assert.equal(testAfter.ok, true);
  assert.equal(testAfter.output, "TEST_OK");

  const findings = [
    { file: "buscar.js", line: 1, evidence: "diff agrega '-' a la clase permitida", verifiedBy: "buscar.test.js -> TEST_OK" },
  ];
  assert.equal(findings[0].file, "buscar.js");

  console.log("✅ test-ia-w4-roles-repo OK (escritor aplicó parche; revisor bloqueado en writeFile y ../path; diff + TEST_OK verificados en repo desechable).");
} finally {
  fs.rmSync(tmpRepo, { recursive: true, force: true });
}
