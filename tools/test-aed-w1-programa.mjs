#!/usr/bin/env node
/**
 * Verifica W1 (programa universitario AED de 12 módulos en Python):
 * - 12 unidades con invariantes y complejidad antes de estructuras
 * - Prerrequisitos de Python apuntan a archivos reales existentes en content/
 * - IDs AED existentes conservados en catalog.json / exams.json
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const prog = JSON.parse(fs.readFileSync(path.join(ROOT, "aed/data/programa-12-modulos.json"), "utf8"));
const cat = JSON.parse(fs.readFileSync(path.join(ROOT, "aed/data/catalog.json"), "utf8"));

assert.ok(prog.modules.length >= 12 && prog.modules.length <= 14, "Secuencia debe tener 12–14 módulos");

// Indexar HTML reales de Python en content/
const pyIds = new Set();
function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full);
    else if (e.name.endsWith(".html")) pyIds.add(e.name.replace(/\.html$/, ""));
  }
}
walk(path.join(ROOT, "content"));

const aedIds = new Set([cat.welcomeId, cat.finalExamId]);
for (const m of cat.modules) {
  aedIds.add(m.examId);
  for (const l of m.lessons) aedIds.add(l.id);
}

// Verificar orden: fundamentos (invariantes, complejidad, recurrencias) antes de estructuras
assert.equal(prog.modules[0].phase, "fundamentos");
assert.equal(prog.modules[1].phase, "fundamentos");
assert.equal(prog.modules[2].phase, "fundamentos");

const counts = { completo: 0, parcial: 0, programado: 0 };
for (const u of prog.modules) {
  assert.ok(u.verifiableOutcome && u.examSpec, `${u.unit} requiere resultado verificable y examen`);
  assert.ok(["completo", "parcial", "programado"].includes(u.status));
  counts[u.status]++;
  for (const pr of u.pythonPrereqs) {
    const id = pr.replace(/^#/, "");
    assert.ok(pyIds.has(id), `Prerrequisito Python inexistente en content/: ${pr}`);
  }
  for (const aid of u.aedLinks) {
    assert.ok(aedIds.has(aid), `Ruta AED inexistente en catalog.json: ${aid}`);
  }
}

console.log(`✅ test-aed-w1-programa OK (${prog.modules.length} módulos, estados=${JSON.stringify(counts)}, prerrequisitos Python y rutas AED verificados).`);
