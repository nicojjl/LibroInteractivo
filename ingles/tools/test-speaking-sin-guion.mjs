#!/usr/bin/env node
/**
 * Verifica Inglés W4 (Speaking sin guion):
 * - Metas y restricciones distintas por participante (A vs B)
 * - Repregunta obligatoria en niveles altos (B2, C1)
 * - Modelo revelado después del intento, pronunciación separada y prohibición de similitud de voz
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "ingles/data/speaking-sin-guion.json"), "utf8"));

assert.equal(data.assessmentPolicy.voiceSimilarityForbidden, true);
assert.equal(data.assessmentPolicy.pronunciationSeparated, true);
assert.equal(data.scenarios.length, 6, "Deben existir 6 escenarios A1–C2");
assert.deepEqual(data.scenarios.map((s) => s.level), ["A1", "A2", "B1", "B2", "C1", "C2"]);

for (const s of data.scenarios) {
  assert.ok(s.participantA?.constraint && s.participantB?.constraint);
  assert.notEqual(s.participantA.constraint, s.participantB.constraint, `${s.id}: restricciones deben ser distintas`);
  assert.equal(s.revealModelAfterAttempt, true);
  assert.ok(s.posteriorModel && s.rubric.length >= 3);
  assert.ok(s.followUpQuestion && s.followUpQuestion.length > 20, `${s.id}: exige pregunta nueva / repregunta`);
}

console.log("✅ test-speaking-sin-guion OK (6 escenarios A1–C2, restricciones asimétricas, repregunta nueva en todos, sin similitud de voz).");
