#!/usr/bin/env node
/**
 * Verifica Linux W1 con archivos ficticios en os.tmpdir() usando Git Bash real cuando está disponible.
 * Comprueba navegación, archivos ocultos, lectura de documentación y reinicio limpio.
 */
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const GIT_BASH = "C:\\Program Files\\Git\\bin\\bash.exe";
const bashBin = fs.existsSync(GIT_BASH) ? GIT_BASH : "bash";
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nexo-linux-w1-"));
const toPosix = (p) => p.replace(/\\/g, "/").replace(/^([A-Za-z]):/, (_, d) => `/${d.toLowerCase()}`);

try {
  const srvDir = path.join(tmp, "srv", "nexo");
  const docsDir = path.join(srvDir, "docs");
  fs.mkdirSync(docsDir, { recursive: true });
  fs.writeFileSync(path.join(srvDir, ".env.example"), "NEXO_PORT=8080\nDB_URL=sqlite:///tmp/nexo.db\n", "utf8");
  fs.writeFileSync(path.join(docsDir, "LEEME.txt"), "NexoAPI entorno de práctica local\nSolo datos ficticios .example\nSin acceso externo\n", "utf8");

  const labPosix = toPosix(tmp);
  const script = [
    "set -euo pipefail",
    `LAB="${labPosix}"`,
    'cd "$LAB/srv/nexo"',
    'pwd',
    'ls -la | grep -q ".env.example"',
    'test -r "$LAB/srv/nexo/.env.example"',
    'grep -q "NexoAPI" "$LAB/srv/nexo/docs/LEEME.txt"',
    'ls --help | head -n 1',
    'echo "W1_OK"',
  ].join("\n");

  const out = execFileSync(bashBin, ["-c", script], { encoding: "utf8" });
  assert.match(out, /\/srv\/nexo/);
  assert.match(out, /W1_OK/);
  console.log(`✅ test-linux-w1-terminal OK (Git Bash real: navegación, oculto .env.example, docs LEEME.txt, ayuda ls --help).`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
  assert.equal(fs.existsSync(tmp), false, "El reinicio debe limpiar completamente el directorio temporal");
}
