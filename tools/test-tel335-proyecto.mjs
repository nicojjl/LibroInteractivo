#!/usr/bin/env node
/**
 * Verifica el proyecto continuo de 6 hitos (ReservaSala) en
 * tel335/data/proyecto-continuo.json contra las 56 clases reales de catalog.json.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "tel335/data/catalog.json"), "utf8"));
const proj = JSON.parse(fs.readFileSync(path.join(ROOT, "tel335/data/proyecto-continuo.json"), "utf8"));

const realLessonIds = new Set();
for (const m of catalog.modules) {
  for (const l of m.lessons) realLessonIds.add(l.id);
}
assert.equal(realLessonIds.size, 56, "catalog.json debe contener 56 clases");

assert.equal(proj.version, 2);
assert.equal(proj.milestones.length, 6, "Deben existir exactamente 6 hitos");
assert.ok(proj.seedData?.rooms?.length >= 3, "Faltan salas semilla");
assert.ok(proj.seedData?.users?.length >= 3, "Faltan usuarios semilla");
assert.ok(proj.seedData?.reservations?.length >= 2, "Faltan reservas semilla");

const mappedLessons = new Set();
for (let i = 0; i < proj.milestones.length; i++) {
  const h = proj.milestones[i];
  assert.equal(h.order, i + 1, `Orden inválido en ${h.id}`);
  assert.ok(h.deliverable && h.deliverable.length >= 20, `${h.id} requiere entregable concreto`);
  assert.ok(h.happyPathTest?.name && h.happyPathTest?.steps, `${h.id} requiere prueba feliz`);
  assert.ok(h.edgeCaseTest?.name && h.edgeCaseTest?.steps, `${h.id} requiere caso borde`);
  assert.ok(Array.isArray(h.acceptanceCriteria) && h.acceptanceCriteria.length >= 3, `${h.id} requiere ≥3 criterios de aceptación`);
  assert.ok(Array.isArray(h.lessons) && h.lessons.length >= 4, `${h.id} debe vincular clases reales`);
  for (const lid of h.lessons) {
    assert.ok(realLessonIds.has(lid), `ID inexistente en catalog.json: ${lid}`);
    assert.ok(!mappedLessons.has(lid), `Clase duplicada entre hitos: ${lid}`);
    mappedLessons.add(lid);
  }
}

const h6 = proj.milestones[5];
assert.deepEqual(
  h6.integratesMilestones,
  ["hito-1", "hito-2", "hito-3", "hito-4", "hito-5"],
  "Hito 6 debe integrar explícitamente los hitos 1–5"
);

const missing = [...realLessonIds].filter((id) => !mappedLessons.has(id));
assert.equal(missing.length, 0, `Clases sin mapear: ${missing.join(", ")}`);
assert.equal(mappedLessons.size, 56, "Las 56 clases deben quedar cubiertas exactamente una vez");

console.log(`✅ test-tel335-proyecto OK (6 hitos, ${mappedLessons.size}/56 clases reales mapeadas, 0 rotas, 0 duplicadas).`);
