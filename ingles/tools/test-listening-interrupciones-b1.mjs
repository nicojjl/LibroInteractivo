#!/usr/bin/env node
/**
 * Verifica Inglés W5:
 * - Diálogo, anuncio e interrupción controlada marcados como TTS con transcripción oculta hasta responder
 * - Contraste de cobertura B1 oficial (ingles/data/b1-preliminary.json) sin modificarlo
 * - Verificación de pistas en ingles/data/audio-manifest.json (Piper TTS MIT) y frontera diagnóstico vs certificación
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const r = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));

const data = r("ingles/data/listening-interrupciones-b1.json");
const b1 = r("ingles/data/b1-preliminary.json");
const audioMan = r("ingles/data/audio-manifest.json");

assert.equal(data.audioProvenance.markedAsTts, true);
assert.equal(audioMan.isTts, true);
assert.ok(audioMan.origin && audioMan.license, "audio-manifest debe declarar origin y license");
assert.match(audioMan.engine, /Piper TTS.*MIT/i);
assert.match(audioMan.humanRecordingsStatus || "", /pendiente/i, "Debe dejar grabaciones humanas como pendiente");
assert.ok(Object.keys(audioMan.tracks || {}).length >= 30, "Deben existir pistas verificadas en audio-manifest.json");
for (const tr of Object.values(audioMan.tracks)) {
  assert.equal(tr.isTts, true, `${tr.id}: debe marcar isTts`);
  assert.ok(tr.origin && tr.license, `${tr.id}: falta origin/license`);
  assert.ok(tr.engine && /Piper TTS/i.test(tr.engine), `${tr.id}: falta engine`);
  assert.ok(tr.voiceModel && Array.isArray(tr.voiceModels) && tr.voiceModels.length === tr.voices.length, `${tr.id}: falta voiceModel/voiceModels`);
  assert.ok(tr.attribution && /rhasspy\/piper-voices/i.test(tr.attribution), `${tr.id}: falta attribution`);
  assert.match(tr.license, /CC BY 4\.0|CC0 1\.0/, `${tr.id}: falta licencia del modelo de voz`);
  assert.equal(tr.humanRecordingStatus, "pending", `${tr.id}: humanRecordingStatus debe ser pending`);
  for (const vm of tr.voiceModels) {
    assert.ok(vm.model && vm.accent && vm.license && vm.source && vm.attribution, `${tr.id}: modelo incompleto`);
  }
}

// Verificar que ingles/js/audio-manifest.js coincide exactamente con ingles/data/audio-manifest.json
const jsManifestRaw = fs.readFileSync(path.join(ROOT, "ingles/js/audio-manifest.js"), "utf8");
const jsManifestObj = JSON.parse(jsManifestRaw.replace(/^"use strict";\s*window\.ReadBookAudioManifest\s*=\s*/, "").trim().replace(/;$/, ""));
assert.deepEqual(jsManifestObj, audioMan, "ingles/js/audio-manifest.js debe coincidir con ingles/data/audio-manifest.json");

const kinds = new Set(data.items.map((x) => x.kind));
for (const k of ["dialogo", "anuncio", "interrupcion-controlada"]) {
  assert.ok(kinds.has(k), `Falta tipo de audio: ${k}`);
}
for (const item of data.items) {
  assert.equal(item.isTts, true, `${item.id}: debe marcar TTS`);
  assert.ok(item.origin && item.license, `${item.id}: falta origin/license`);
  assert.equal(item.transcriptHiddenUntilAnswered, true, `${item.id}: transcripción debe ocultarse hasta responder`);
  assert.equal(item.evidenceRevealAfterSubmit, true, `${item.id}: evidencia debe revelarse tras enviar`);
  const cc = item.comprehensionChecks || {};
  assert.ok(cc.gist && cc.detail && cc.inference && cc.evidenceQuote, `${item.id}: requiere idea general, detalle, inferencia y cita de evidencia`);
  assert.ok(item.accentVariants.includes("en-GB") && item.accentVariants.includes("en-US"));
  assert.ok(item.transcript && item.question && item.answer);
}

// Verificar cobertura B1 oficial (solo lectura)
assert.ok(b1.sourceUrl && /cambridgeenglish\.org/i.test(b1.sourceUrl));
assert.ok(b1.consultedAt && /^\d{4}-\d{2}-\d{2}$/.test(b1.consultedAt));
assert.ok(b1.disclaimer && /diagnóstico.*preparación|certificación oficial.*Cambridge/i.test(b1.disclaimer));
const mockCount = Array.isArray(b1.mocks) ? b1.mocks.length : Object.keys(b1.mocks || {}).length;
assert.ok(mockCount >= 2, "B1 debe conservar sus 2 simulacros originales");

// Frontera explícita diagnóstico vs certificación
assert.ok(/interna/i.test(data.certificationBoundary.internalDiagnostic));
assert.ok(/no equivalen|no reemplazan/i.test(data.certificationBoundary.notOfficialCertificate));

console.log(`✅ test-listening-interrupciones-b1 OK (3 tipos TTS, ${Object.keys(audioMan.tracks).length} pistas con motor/modelo/atribución/licencia, B1 ${mockCount} simulacros verificados sin modificar).`);
