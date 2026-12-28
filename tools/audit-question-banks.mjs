#!/usr/bin/env node
/**
 * Informe reproducible de patrones y sesgo de longitud en bancos de preguntas.
 * Separa práctica de lección, controles/guías y certámenes/exámenes.
 * Uso: node tools/audit-question-banks.mjs [--json] [--check-ia]
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const AS_JSON = process.argv.includes("--json");
const CHECK_IA = process.argv.includes("--check-ia");

function readJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
}

function analyzeBank(name, kind, items) {
  const counts = {};
  let alwaysA = 0;
  let cycleABC = 0;
  let uniqueLongest = 0;
  let tiedLongest = 0;
  let expectedRandom = 0;
  const abcHits = [];

  items.forEach((q, idx) => {
    const opts = q.options || [];
    if (!opts.length) return;
    expectedRandom += 1 / opts.length;
    const ansIdx = opts.findIndex((o) => String(o.id) === String(q.answer));
    const key = opts[ansIdx]?.id ?? String(q.answer);
    counts[key] = (counts[key] || 0) + 1;
    if (ansIdx === 0) alwaysA++;
    const cycleTarget = idx % opts.length;
    if (ansIdx === cycleTarget) cycleABC++;
    abcHits.push(ansIdx);

    const lens = opts.map((o) => String(o.text || "").length);
    const maxLen = Math.max(...lens);
    const maxIndices = lens.map((l, i) => (l === maxLen ? i : -1)).filter((i) => i >= 0);
    if (maxIndices.length === 1 && maxIndices[0] === ansIdx) uniqueLongest++;
    else if (maxIndices.length > 1 && maxIndices.includes(ansIdx)) tiedLongest++;
  });

  const n = items.length;
  const abcPatternRun = abcHits.length >= 3 && abcHits.every((v, i) => v === (abcHits[0] + i) % (items[i].options?.length || 3));
  return {
    name,
    kind,
    total: n,
    counts,
    expectedRandomPct: n ? Math.round((expectedRandom / n) * 1000) / 10 : 0,
    alwaysAPct: n ? Math.round((alwaysA / n) * 1000) / 10 : 0,
    cycleABCPct: n ? Math.round((cycleABC / n) * 1000) / 10 : 0,
    uniqueLongest,
    uniqueLongestPct: n ? Math.round((uniqueLongest / n) * 1000) / 10 : 0,
    tiedLongest,
    tiedLongestPct: n ? Math.round((tiedLongest / n) * 1000) / 10 : 0,
    strictCycle: abcPatternRun,
  };
}

function collectCourseModuleQuizzes(courseDir, name) {
  const modsDir = path.join(ROOT, courseDir, "data/modules");
  if (!fs.existsSync(modsDir)) return [];
  const files = fs.readdirSync(modsDir).filter((f) => f.endsWith(".json")).sort();
  const out = [];
  for (const f of files) {
    const data = JSON.parse(fs.readFileSync(path.join(modsDir, f), "utf8"));
    for (const l of data.lessons || []) {
      for (const q of l.quiz || []) {
        if (q.options?.length && q.answer !== undefined) out.push({ ...q, _src: `${f}:${l.id}` });
      }
      if (l.practice?.questions) {
        for (const q of l.practice.questions) {
          if (q.options?.length && q.answer !== undefined) out.push({ ...q, _src: `${f}:${l.id}:practice` });
        }
      }
    }
  }
  return out.length ? [analyzeBank(name, "practica-leccion", out)] : [];
}

function collectExamQuestions(relPath, name) {
  const fp = path.join(ROOT, relPath);
  if (!fs.existsSync(fp)) return [];
  const data = readJson(relPath);
  const out = [];
  const list = data.exams || data.evaluations || [];
  for (const ex of list) {
    if (Array.isArray(ex.questions)) {
      for (const q of ex.questions) {
        if (q.options?.length && q.answer !== undefined) out.push({ ...q, _src: ex.id });
      }
    }
    if (Array.isArray(ex.forms)) {
      for (const fm of ex.forms) {
        for (const q of fm.multipleChoice || fm.questions || []) {
          if (q.options?.length && q.answer !== undefined) out.push({ ...q, _src: `${ex.id}:${fm.id}` });
        }
      }
    }
  }
  return out.length ? [analyzeBank(name, "certamen", out)] : [];
}

function collectTel335Practice() {
  const modsDir = path.join(ROOT, "tel335/data/modules");
  if (!fs.existsSync(modsDir)) return [];
  const out = [];
  for (const f of fs.readdirSync(modsDir).filter((x) => x.endsWith(".json")).sort()) {
    const data = JSON.parse(fs.readFileSync(path.join(modsDir, f), "utf8"));
    for (const l of data.lessons || []) {
      for (const q of l.check?.questions || l.quiz || []) {
        if (q.options?.length && q.answer !== undefined) out.push({ ...q, _src: `${f}:${l.id}` });
      }
    }
  }
  return out.length ? [analyzeBank("Aplicación web · práctica", "practica-leccion", out)] : [];
}

function collectRedesGuides() {
  const fp = path.join(ROOT, "redes/data/guides.json");
  if (!fs.existsSync(fp)) return [];
  const data = readJson("redes/data/guides.json");
  const out = [];
  for (const g of data.guides || []) {
    for (const q of g.quiz || g.questions || (g.check?.options ? [g.check] : [])) {
      if (q.options?.length && q.answer !== undefined) out.push({ ...q, _src: g.id });
    }
  }
  return out.length ? [analyzeBank("Redes · guías", "control-guia", out)] : [];
}

const report = [
  ...collectCourseModuleQuizzes("ia", "IA · práctica"),
  ...collectExamQuestions("ia/data/exams.json", "IA · exámenes"),
  ...collectCourseModuleQuizzes("db", "BD · práctica"),
  ...collectCourseModuleQuizzes("aed", "AED · práctica"),
  ...collectCourseModuleQuizzes("linux", "Linux · práctica"),
  ...collectCourseModuleQuizzes("elec", "Elec · práctica"),
  ...collectCourseModuleQuizzes("redes", "Redes · práctica"),
  ...collectRedesGuides(),
  ...collectTel335Practice(),
  ...collectExamQuestions("tel335/data/evaluaciones.json", "Aplicación web · certámenes"),
];

if (AS_JSON) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.log("Banco | Tipo | Total | Claves | Azar | Siempre A | Ciclo ABC | Única +larga | Empate +larga | Ciclo estricto");
  console.log("--- | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | ---");
  for (const r of report) {
    console.log(
      `${r.name} | ${r.kind} | ${r.total} | ${JSON.stringify(r.counts)} | ${r.expectedRandomPct}% | ${r.alwaysAPct}% | ${r.cycleABCPct}% | ${r.uniqueLongest}/${r.total} (${r.uniqueLongestPct}%) | ${r.tiedLongest}/${r.total} (${r.tiedLongestPct}%) | ${r.strictCycle ? "⚠️ SÍ" : "no"}`
    );
  }
}

if (CHECK_IA) {
  for (const r of report.filter((x) => x.name.startsWith("IA ·"))) {
    assert.equal(r.strictCycle, false, `${r.name} mantiene un ciclo A-B-C estricto`);
    assert.ok(r.uniqueLongestPct <= 45, `${r.name} tiene sesgo de longitud excesivo: ${r.uniqueLongestPct}%`);
    assert.ok(r.alwaysAPct <= 50, `${r.name} favorece siempre A: ${r.alwaysAPct}%`);
    assert.ok(r.cycleABCPct <= 50, `${r.name} favorece ciclo A-B-C: ${r.cycleABCPct}%`);
  }
  console.log("✅ check-ia OK.");
}
