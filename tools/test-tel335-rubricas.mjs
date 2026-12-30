#!/usr/bin/env node
/**
 * Verifica que las 56 tareas de desarrollo de TEL335 usen rúbricas de evidencia
 * observable (separando comprobación automática, revisión humana y soluciones equivalentes),
 * con ejemplos calibrados parciales y sin depender de countKeywordHits en el renderizador.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "tel335/data/evaluaciones.json"), "utf8"));
const routeJs = fs.readFileSync(path.join(ROOT, "js/tel335-route.js"), "utf8");

assert.doesNotMatch(routeJs, /countKeywordHits/, "El renderizador no debe evaluar por coincidencia de palabras clave");
assert.match(routeJs, /Evidencia observable requerida:/);
assert.match(routeJs, /Comprobación automática:/);
assert.match(routeJs, /Revisión humana:/);
assert.match(routeJs, /Implementaciones equivalentes aceptadas:/);
assert.match(routeJs, /Ejemplo calibrado parcialmente correcto/);

let taskCount = 0;
let calibratedCount = 0;
for (const e of data.evaluations) {
  for (const v of ["A", "B"]) {
    for (const t of e.versions[v].devTasks) {
      taskCount++;
      assert.equal(t.rubricMode, "observable-evidence-v1", `${t.id} debe declarar rubricMode observable`);
      assert.ok(t.evidenceSpec?.artifact, `${t.id} requiere evidenceSpec.artifact`);
      assert.ok(t.evidenceSpec?.autoChecks, `${t.id} requiere evidenceSpec.autoChecks`);
      assert.ok(t.evidenceSpec?.humanReview, `${t.id} requiere evidenceSpec.humanReview`);
      assert.ok(t.evidenceSpec?.equivalentSolutions, `${t.id} requiere evidenceSpec.equivalentSolutions`);
      assert.equal(t.criteria?.length, 3, `${t.id} debe conservar 3 criterios`);
      assert.equal(t.criteria.reduce((s, c) => s + c.points, 0), 30, `${t.id} criterios deben sumar 30 pts`);
      if (t.calibratedPartial) {
        calibratedCount++;
        assert.ok(t.calibratedPartial.score && t.calibratedPartial.answer && t.calibratedPartial.howToReachFull);
        assert.equal(t.calibratedPartial.breakdown.length, 3);
      }
    }
  }
}

assert.equal(taskCount, 56, "Deben verificarse las 56 tareas de desarrollo");
assert.ok(calibratedCount >= 2, "Deben existir ejemplos calibrados parciales");
console.log(`✅ test-tel335-rubricas OK (${taskCount}/56 tareas con evidencia observable, ${calibratedCount} ejemplos calibrados, 0 countKeywordHits).`);
