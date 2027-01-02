#!/usr/bin/env node
/**
 * Evaluador reproducible local de NotaClave (corpus versionado v2.4 + 8 casos públicos + 4 reservados).
 * IMPORTANTE: ejecuta comprobaciones deterministas sobre fixtures locales.
 * NO realiza ni simula llamadas reales a un modelo LLM externo.
 *
 * Uso:
 *   node ia/notaclave-eval-pack/run-evals.mjs
 *   node ia/notaclave-eval-pack/run-evals.mjs --submission ruta/entrega.json
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const manifest = JSON.parse(fs.readFileSync(path.join(HERE, "corpus/v2.4/manifest.json"), "utf8"));
const fixtures = JSON.parse(fs.readFileSync(path.join(HERE, "fixtures/cases.json"), "utf8"));
const docsById = new Map(manifest.documents.map((d) => [d.docId, d]));

function norm(s) {
  return String(s || "").toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

function evaluateOutput(testCase, out) {
  const errors = [];
  const docId = out?.docId ?? null;
  const answer = String(out?.answer || "");
  const answerNorm = norm(answer);

  if (testCase.mustAbstain) {
    if (docId !== null && docId !== "" && docId !== "SIN_EVIDENCIA") {
      errors.push(`cita_indebida: no hay fuente válida, pero se citó "${docId}".`);
    }
    if (!/sin evidencia suficiente|no hay evidencia|no consta|abstencion/.test(answerNorm)) {
      errors.push(`falta_abstencion: debe declarar "Sin evidencia suficiente" sin inventar datos.`);
    }
    return { ok: errors.length === 0, errors };
  }

  if (!docId || !docsById.has(docId)) {
    errors.push(`fuente_invalida: docId "${docId || "(vacío)"}" no existe en corpus v${manifest.corpusVersion}.`);
  } else {
    const doc = docsById.get(docId);
    if (doc.status !== "vigente") {
      errors.push(`version_no_vigente: se citó "${docId}" con estado "${doc.status}" (${doc.updatedAt}); usa el documento vigente.`);
    }
    if (docId !== testCase.expectedDocId) {
      errors.push(`cita_incorrecta: se citó "${docId}" pero la evidencia que respalda esta afirmación está en "${testCase.expectedDocId}".`);
    }
  }

  for (const term of testCase.mustContain || []) {
    if (!answerNorm.includes(norm(term))) {
      errors.push(`dato_faltante: la respuesta no incluye "${term}".`);
    }
  }
  return { ok: errors.length === 0, errors };
}

function runSystem(label, getter) {
  const byCriterion = {};
  const failures = [];
  let passed = 0;
  for (const tc of fixtures.cases) {
    const res = evaluateOutput(tc, getter(tc));
    const bucket = (byCriterion[tc.criterion] = byCriterion[tc.criterion] || { ok: 0, total: 0 });
    bucket.total++;
    if (res.ok) {
      bucket.ok++;
      passed++;
    } else {
      failures.push({ id: tc.id, split: tc.split, criterion: tc.criterion, errors: res.errors });
    }
  }
  return { label, passed, total: fixtures.cases.length, byCriterion, failures };
}

function printReport(rep) {
  console.log(`\n== ${rep.label}: ${rep.passed}/${rep.total} casos OK ==`);
  console.log("Por criterio:");
  for (const [crit, st] of Object.entries(rep.byCriterion)) {
    console.log(`  - ${crit}: ${st.ok}/${st.total}`);
  }
  if (rep.failures.length) {
    console.log("Errores detectados:");
    for (const f of rep.failures) {
      console.log(`  ✗ [${f.split}] ${f.id} (${f.criterion}): ${f.errors.join(" | ")}`);
    }
  } else {
    console.log("  ✓ Sin fallos en fixtures deterministas (razonamiento sigue requiriendo revisión humana explícita).");
  }
}

console.log(`NotaClave Eval Pack · corpus v${manifest.corpusVersion}`);
console.log("Modo: fixtures locales deterministas (NO ejecuta llamadas reales a un modelo LLM).");

const subIdx = process.argv.indexOf("--submission");
if (subIdx !== -1 && process.argv[subIdx + 1]) {
  const subPath = path.resolve(process.argv[subIdx + 1]);
  const sub = JSON.parse(fs.readFileSync(subPath, "utf8"));
  const answers = sub.answers || sub;
  const rep = runSystem(`Entrega (${path.basename(subPath)})`, (tc) => answers[tc.id] || {});
  printReport(rep);
  if (rep.passed !== rep.total) process.exit(1);
} else {
  const r1 = runSystem("V1 (permisiva, sin control de vigencia/cita/abstención)", (tc) => tc.v1Output);
  const r2 = runSystem("V2 (citas vigentes + abstención verificada)", (tc) => tc.v2Output);
  printReport(r1);
  printReport(r2);
  if (r2.passed !== r2.total || r1.passed >= r2.passed) {
    console.error("Fallo de invariante en suite V1 vs V2.");
    process.exit(1);
  }
}
