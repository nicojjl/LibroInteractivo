#!/usr/bin/env node
/**
 * Verifica que ingles/data/mapa-habilidades-a1-c2.json refleje exactamente los conteos reales
 * de lessons.json, listening.json, speaking.json, writing-course-data.js y mazos Anki (sin modificarlos).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const r = (rel) => JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));

const map = r("ingles/data/mapa-habilidades-a1-c2.json");
const lessons = r("ingles/data/lessons.json").levels;
const listening = r("ingles/data/listening.json").levels;
const speaking = r("ingles/data/speaking.json").levels;
const wSrc = fs.readFileSync(path.join(ROOT, "ingles/js/writing-course-data.js"), "utf8");
const wCounts = {};
for (const m of wSrc.matchAll(/\blevel:\s*["'](A1|A2|B1|B2|C1|C2)["']/g)) {
  wCounts[m[1]] = (wCounts[m[1]] || 0) + 1;
}

assert.equal(map.levels.length, 6);
for (const row of map.levels) {
  const lv = row.level.toLowerCase();
  const lObj = lessons.find((x) => x.id === lv || x.id === `ingles-${lv}`);
  const liObj = listening.find((x) => x.id === lv);
  const spObj = speaking.find((x) => x.id === lv);
  const lCount = (lObj.units || []).reduce((s, u) => s + (u.lessons || []).length, 0);
  const liCount = (liObj.units || []).reduce((s, u) => s + (u.lessons || []).length, 0);
  const spCount = (spObj.units || []).reduce((s, u) => s + (u.lessons || []).length, 0);
  const av = r(`ingles/data/anki-${lv}-vocab.json`).cards.length;
  const al = r(`ingles/data/anki-${lv}-listening.json`).cards.length;

  assert.equal(row.reading, lCount, `${row.level} reading`);
  assert.equal(row.listening, liCount, `${row.level} listening`);
  assert.equal(row.speaking, spCount, `${row.level} speaking`);
  assert.equal(row.writing, wCounts[row.level], `${row.level} writing`);
  assert.equal(row.ankiVocabDep, av, `${row.level} anki vocab dep`);
  assert.equal(row.ankiListeningDep, al, `${row.level} anki listening dep`);
  assert.ok(row.verifiableOralProduct && row.verifiableWrittenProduct);
}

console.log("✅ test-mapa-habilidades OK (conteos exactos A1–C2 verificados contra Reading, Listening, Speaking, Writing y Anki).");
