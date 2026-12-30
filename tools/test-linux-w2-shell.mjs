#!/usr/bin/env node
/**
 * Verifica Linux W2 ejecutando linux/scripts/generar-informe-logs.sh en Git Bash real:
 * - Entradas normales + archivo con espacios + archivo vacío
 * - Carpeta vacía (0 archivos) sin fallar
 * - Directorio ausente -> exit code 3 con mensaje claro en stderr
 * - Reejecución segura (idempotencia byte a byte)
 */
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const SCRIPT = path.join(ROOT, "linux/scripts/generar-informe-logs.sh");
const GIT_BASH = "C:\\Program Files\\Git\\bin\\bash.exe";
const bashBin = fs.existsSync(GIT_BASH) ? GIT_BASH : "bash";
const toPosix = (p) => p.replace(/\\/g, "/").replace(/^([A-Za-z]):/, (_, d) => `/${d.toLowerCase()}`);

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nexo-linux-w2-"));
try {
  const logsDir = path.join(tmp, "registros con espacios");
  const emptyDir = path.join(tmp, "vacio");
  const outFile = path.join(tmp, "salida", "informe final.txt");
  const emptyOut = path.join(tmp, "salida", "informe vacio.txt");
  fs.mkdirSync(logsDir, { recursive: true });
  fs.mkdirSync(emptyDir, { recursive: true });

  fs.writeFileSync(path.join(logsDir, "api.log"), "INFO ok\n[ERROR] timeout\n[WARN] lento\n[ERROR] db\n", "utf8");
  fs.writeFileSync(path.join(logsDir, "respaldo nocturno.log"), "[WARN] disco 82%\n", "utf8");
  fs.writeFileSync(path.join(logsDir, "vacio.log"), "", "utf8");

  const run1 = spawnSync(bashBin, [toPosix(SCRIPT), toPosix(logsDir), toPosix(outFile)], { encoding: "utf8" });
  assert.equal(run1.status, 0, run1.stderr);
  const content1 = fs.readFileSync(outFile, "utf8");
  assert.match(content1, /FILES=3/);
  assert.match(content1, /TOTAL_ERROR=2/);
  assert.match(content1, /TOTAL_WARN=2/);
  assert.match(content1, /respaldo nocturno\.log\tERROR=0\tWARN=1/);
  assert.match(content1, /vacio\.log\tERROR=0\tWARN=0/);

  // Reejecución segura (salida idéntica byte a byte)
  const run2 = spawnSync(bashBin, [toPosix(SCRIPT), toPosix(logsDir), toPosix(outFile)], { encoding: "utf8" });
  assert.equal(run2.status, 0, run2.stderr);
  assert.equal(fs.readFileSync(outFile, "utf8"), content1, "Reejecutar debe ser idempotente");

  // Directorio vacío (0 .log)
  const runEmpty = spawnSync(bashBin, [toPosix(SCRIPT), toPosix(emptyDir), toPosix(emptyOut)], { encoding: "utf8" });
  assert.equal(runEmpty.status, 0, runEmpty.stderr);
  assert.equal(fs.readFileSync(emptyOut, "utf8").trim(), "FILES=0\nTOTAL_ERROR=0\nTOTAL_WARN=0");

  // Directorio inexistente -> exit code 3 + error claro en stderr
  const runMissing = spawnSync(bashBin, [toPosix(SCRIPT), toPosix(path.join(tmp, "no-existe")), toPosix(emptyOut)], { encoding: "utf8" });
  assert.equal(runMissing.status, 3, "Debe devolver código 3 ante directorio ausente");
  assert.match(runMissing.stderr, /no existe/i);

  console.log("✅ test-linux-w2-shell OK (normal, espacios, archivo vacío, dir vacío, exit=3 en ausente e idempotencia verificados en Bash real).");
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
