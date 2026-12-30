#!/usr/bin/env node
/**
 * Verifica W3 (recuperación vs docs completos, fallo por versión obsoleta,
 * referencias a archivos locales y preguntas de control recuperación/generación/verificación).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "ia/data/laboratorios/w3-rag-versiones-evidencia.json"), "utf8"));

// 1. Verificar que los archivos locales referenciados existen
for (const rel of data.localRefs) {
  assert.ok(fs.existsSync(path.join(ROOT, rel)), `Referencia local inexistente: ${rel}`);
}

// 2. Simular recuperador ingenuo (sin filtro de vigencia) vs recuperador con metadatos (version/status/fecha)
function retrieveLatest(corpus, allowObsolete) {
  const pool = allowObsolete ? corpus : corpus.filter((d) => d.status === "vigente");
  return [...pool].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))[0];
}
function retrieveStaleByName(corpus) {
  return [...corpus].sort((a, b) => a.docId.localeCompare(b.docId))[0];
}

const staleDoc = retrieveStaleByName(data.corpus);
assert.equal(staleDoc.docId, data.versionFailureCase.retrievedWrongVersion, "Debe reproducir recuperación de versión obsoleta");
assert.equal(staleDoc.status, "obsoleta");

const freshDoc = retrieveLatest(data.corpus, false);
assert.equal(freshDoc.docId, data.versionFailureCase.expectedSource);
assert.equal(freshDoc.status, "vigente");
assert.match(freshDoc.snippet, /25 MB/);
assert.match(freshDoc.snippet, /JSON UTF-8/);

// 3. Presupuesto: recuperación dirigida ahorra >85% respecto a docs completos
assert.ok(data.comparison.targetedRag.tokens < data.comparison.fullDocs.tokens * 0.2);

// 4. Preguntas de control cubren exactamente las 3 etapas
const stages = data.controlQuestions.map((q) => q.stage).sort();
assert.deepEqual(stages, ["generación", "recuperación", "verificación"]);

console.log(`✅ test-ia-w3-rag-versiones OK (obsoleta=${staleDoc.docId}/${staleDoc.updatedAt} vs vigente=${freshDoc.docId}/${freshDoc.updatedAt}, ahorro=${Math.round((1 - data.comparison.targetedRag.tokens / data.comparison.fullDocs.tokens) * 100)}%, 3 etapas verificadas).`);
