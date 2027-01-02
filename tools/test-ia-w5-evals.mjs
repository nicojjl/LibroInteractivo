#!/usr/bin/env node
/**
 * Verifica IA W5: suite reproducible de evals (normal, borde, ambigua, regresión),
 * comparación V1 vs V2 sobre los mismos 8 casos, ejemplos de fallo conservados,
 * separación automático/humano, fecha de observación y tarea inédita.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "ia/data/laboratorios/w5-evals-caso-final.json"), "utf8"));

assert.ok(/^\d{4}-\d{2}-\d{2}$/.test(data.toolBehaviorNotes.observedDate), "Debe fechar la observación");
assert.ok(data.toolBehaviorNotes.consultedDocs.length >= 3, "Debe citar documentación consultada");
assert.equal(data.cases.length, 8, "Se esperan 8 casos de eval");

const kinds = new Set(data.cases.map((c) => c.kind));
for (const k of ["normal", "borde", "ambigua", "regresion"]) {
  assert.ok(kinds.has(k), `Falta categoría de eval: ${k}`);
}

let v1Passed = 0;
let v2Passed = 0;
let preservedFailures = 0;
for (const c of data.cases) {
  assert.ok(c.autoCheck && c.humanCheck, `${c.id} debe separar criterio automático y revisión humana`);
  if (c.v1Pass) v1Passed++;
  else {
    assert.ok(c.v1Failure && c.v1Failure.length > 10, `${c.id} debe conservar el ejemplo de fallo de V1`);
    preservedFailures++;
  }
  if (c.v2Pass) v2Passed++;
}

import { execFileSync } from "node:child_process";
assert.ok(v2Passed > v1Passed, "V2 debe superar a V1 sobre el mismo conjunto");
assert.equal(preservedFailures, data.cases.length - v1Passed);
assert.ok(data.unseenTask?.id && data.unseenTask?.deliverables?.length === 4, "Debe incluir tarea inédita con 4 entregables");

// Ejecutar el paquete local reproducible NotaClave v2.4 (8 públicos + 4 reservados)
const packOut = execFileSync(process.execPath, [path.join(ROOT, "ia/notaclave-eval-pack/run-evals.mjs")], { encoding: "utf8" });
assert.match(packOut, /NO ejecuta llamadas reales a un modelo LLM/);
assert.match(packOut, /V2.*12\/12 casos OK/);
assert.match(packOut, /res-wrong-citation/);
assert.match(packOut, /res-near-dup-version/);
assert.match(packOut, /res-near-dup-draft/);
assert.match(packOut, /res-missing-source/);

console.log(`✅ test-ia-w5-evals OK (V1=${v1Passed}/${data.cases.length} vs V2=${v2Passed}/${data.cases.length}, paquete reproducible 12/12 con 4 reservados).`);
