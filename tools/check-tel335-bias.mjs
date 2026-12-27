import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function measureQuestions(items) {
  let total = 0;
  let uniqueLongest = 0, tiedLongest = 0, botFirst = 0, botExpected = 0;
  let uniqueShortest = 0, tiedShortest = 0, botShortFirst = 0, botShortExpected = 0;
  const pos = { a: 0, b: 0, c: 0 };
  const problems = [];

  for (const item of items) {
    total++;
    const opts = item.options;
    const lens = opts.map((o) => o.text.length);
    const maxLen = Math.max(...lens);
    const minLen = Math.min(...lens);
    const maxIdxs = lens.map((l, i) => (l === maxLen ? i : -1)).filter((i) => i >= 0);
    const minIdxs = lens.map((l, i) => (l === minLen ? i : -1)).filter((i) => i >= 0);
    const corIdx = opts.findIndex((o) => o.ok);
    const corId = opts[corIdx]?.id || "?";
    if (pos[corId] !== undefined) pos[corId]++;
    const corLen = lens[corIdx];

    const isMax = corLen === maxLen;
    if (isMax) {
      if (maxIdxs.length === 1) {
        uniqueLongest++;
        botFirst++;
        botExpected += 1;
      } else {
        tiedLongest++;
        if (maxIdxs[0] === corIdx) botFirst++;
        botExpected += 1 / maxIdxs.length;
      }
    }

    const isMin = corLen === minLen;
    if (isMin) {
      if (minIdxs.length === 1) {
        uniqueShortest++;
        botShortFirst++;
        botShortExpected += 1;
      } else {
        tiedShortest++;
        if (minIdxs[0] === corIdx) botShortFirst++;
        botShortExpected += 1 / minIdxs.length;
      }
    }

    if (isMax && maxIdxs.length === 1 && (corLen - minLen >= 10 || corLen >= Math.round(minLen * 1.15))) {
      problems.push({ key: item.key, kind: "longest", corLen, lens, maxLen, minLen });
    }
    if (isMin && minIdxs.length === 1 && (maxLen - corLen >= 10 || maxLen >= Math.round(corLen * 1.15))) {
      problems.push({ key: item.key, kind: "shortest", corLen, lens, maxLen, minLen });
    }
  }

  return {
    total,
    uniqueLongest,
    uniquePct: +((uniqueLongest / total) * 100).toFixed(1),
    tiedLongest,
    tiedPct: +((tiedLongest / total) * 100).toFixed(1),
    botFirst,
    botFirstPct: +((botFirst / total) * 100).toFixed(1),
    botExpected: +botExpected.toFixed(1),
    botExpectedPct: +((botExpected / total) * 100).toFixed(1),
    uniqueShortest,
    uniqueShortPct: +((uniqueShortest / total) * 100).toFixed(1),
    tiedShortest,
    botShortFirst,
    botShortFirstPct: +((botShortFirst / total) * 100).toFixed(1),
    botShortExpected: +botShortExpected.toFixed(1),
    botShortExpectedPct: +((botShortExpected / total) * 100).toFixed(1),
    pos,
    problemCount: problems.length,
    longProblemCount: problems.filter((p) => p.kind === "longest").length,
    shortProblemCount: problems.filter((p) => p.kind === "shortest").length,
    problems,
  };
}

// Practice
const pracItems = [];
const pracByMod = {};
for (let i = 1; i <= 14; i++) {
  const mm = String(i).padStart(2, "0");
  const mod = JSON.parse(fs.readFileSync(path.join(ROOT, `tel335/data/modules/m${mm}.json`), "utf8"));
  const mItems = [];
  for (const l of mod.lessons) {
    for (const q of l.practice.quiz) {
      const it = { key: `${l.id}.${q.id}`, options: q.options };
      pracItems.push(it);
      mItems.push(it);
    }
  }
  pracByMod[`M${mm}`] = measureQuestions(mItems);
}

// Exams
const ev = JSON.parse(fs.readFileSync(path.join(ROOT, "tel335/data/evaluaciones.json"), "utf8")).evaluations;
const examItems = [];
const examByForm = {};
for (const e of ev) {
  for (const v of ["A", "B"]) {
    const fItems = e.versions[v].mcQuestions.map((q) => ({ key: `${e.code}.${v}.${q.id}`, options: q.options }));
    examItems.push(...fItems);
    examByForm[`${e.code}-${v}`] = measureQuestions(fItems);
  }
}

const pTotal = measureQuestions(pracItems);
const eTotal = measureQuestions(examItems);

if (process.argv.includes("--json")) {
  console.log(JSON.stringify({ practice: { total: pTotal, byMod: pracByMod }, exams: { total: eTotal, byForm: examByForm } }, null, 2));
  process.exit(0);
}

console.log("=== GLOBAL PRACTICE (168) ===");
console.log(JSON.stringify({ ...pTotal, problems: undefined }));
console.log("=== GLOBAL EXAMS (112) ===");
console.log(JSON.stringify({ ...eTotal, problems: undefined }));

console.log("\n=== PRACTICE BY MODULE ===");
for (const [k, v] of Object.entries(pracByMod)) {
  const flag = v.botFirstPct >= 50 || v.botShortFirstPct >= 50 ? " ⚠️" : "";
  console.log(`${k}: uL=${v.uniqueLongest}/${v.total} tL=${v.tiedLongest} botL=${v.botFirst}/${v.total} (${v.botFirstPct}%) | uS=${v.uniqueShortest}/${v.total} botS=${v.botShortFirst}/${v.total} (${v.botShortFirstPct}%) pos=${JSON.stringify(v.pos)}${flag}`);
}

console.log("\n=== EXAMS BY FORM ===");
for (const [k, v] of Object.entries(examByForm)) {
  const flag = v.botFirstPct >= 50 || v.botShortFirstPct >= 50 ? " ⚠️" : "";
  console.log(`${k}: uL=${v.uniqueLongest}/${v.total} tL=${v.tiedLongest} botL=${v.botFirst}/${v.total} (${v.botFirstPct}%) | uS=${v.uniqueShortest}/${v.total} botS=${v.botShortFirst}/${v.total} (${v.botShortFirstPct}%) pos=${JSON.stringify(v.pos)}${flag}`);
}

if (process.argv.includes("--check")) {
  const okP = pTotal.botFirstPct < 40 && pTotal.botExpectedPct < 40 && pTotal.botShortFirstPct < 40;
  const okE = eTotal.botFirstPct < 40 && eTotal.botExpectedPct < 40 && eTotal.botShortFirstPct < 40;
  const badForms = Object.entries(examByForm).filter(([, v]) => v.botFirstPct > 50 || v.botShortFirstPct > 50).map(([k]) => k);
  const badMods = Object.entries(pracByMod).filter(([, v]) => v.botFirstPct > 50 || v.botShortFirstPct > 50).map(([k]) => k);
  if (!okP || !okE) {
    console.error(`\n❌ Sesgo de longitud excede 40%: práctica botL=${pTotal.botFirstPct}% botS=${pTotal.botShortFirstPct}%, certamen botL=${eTotal.botFirstPct}% botS=${eTotal.botShortFirstPct}%`);
    process.exit(1);
  }
  console.log(`\n✅ Umbral <40% cumplido en ambos sentidos (práctica: L=${pTotal.botFirstPct}%, S=${pTotal.botShortFirstPct}%; certamen: L=${eTotal.botFirstPct}%, S=${eTotal.botShortFirstPct}%). Formas >50%: ${badForms.join(", ") || "ninguna"}. Módulos >50%: ${badMods.join(", ") || "ninguno"}.`);
}
