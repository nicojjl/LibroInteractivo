#!/usr/bin/env node
/**
 * Verifica el piloto de contrato de API (POST /api/notas) y la cobertura M01–M14
 * en tel335/data/entregas-pequenas.json.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "tel335/data/entregas-pequenas.json"), "utf8"));
assert.equal(data.modules.length, 14, "Se esperan entregas para los 14 módulos M01–M14");

const sb = {};
vm.runInNewContext(`${data.apiContractPilot.validatorJs}\nthis.validarNota = validarNota;`, sb);
for (const c of data.apiContractPilot.cases) {
  const res = sb.validarNota(c.input);
  assert.equal(res.status, c.expectedStatus, `${c.label}: ${res.status} != ${c.expectedStatus}`);
}
console.log(`✅ test-tel335-entregas OK (14 módulos cubiertos, contrato POST /api/notas verificado en ${data.apiContractPilot.cases.length} casos).`);
