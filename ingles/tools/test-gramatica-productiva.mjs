#!/usr/bin/env node
/**
 * Verifica el evaluador de gramática productiva (completar, transformar, reescribir):
 * - Acepta variantes UK y US válidas
 * - Respeta mayúsculas y puntuación SOLO cuando la consigna lo exige (checkCase/checkPunctuation)
 * - No penaliza espacios extra ni puntuación no objetivo
 * - Devuelve retroalimentación diferenciada por estructura, registro o significado
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "ingles/data/gramatica-productiva.json"), "utf8"));

function normalize(text, { checkCase, checkPunctuation }) {
  let out = String(text || "").trim().replace(/\s+/g, " ");
  if (!checkPunctuation) out = out.replace(/[.?!]+$/g, "").trim();
  if (!checkCase) out = out.toLowerCase();
  return out;
}

function grade(item, input) {
  const normIn = normalize(input, item);
  const match = item.accepted.find((a) => normalize(a.text, item) === normIn);
  if (match) return { ok: true, variant: match.variant };
  const low = String(input || "").toLowerCase();
  const diag = item.errorDiagnostics.find((d) => low.includes(d.pattern.toLowerCase()));
  if (diag) return { ok: false, dimension: diag.dimension, feedback: diag.feedback };
  if (item.checkCase || item.checkPunctuation) {
    const loose = item.accepted.find(
      (a) => normalize(a.text, { checkCase: false, checkPunctuation: false }) === normalize(input, { checkCase: false, checkPunctuation: false })
    );
    if (loose) return { ok: false, dimension: "forma", feedback: "La estructura es válida, pero revisa mayúscula inicial o signo de interrogación." };
  }
  return { ok: false, dimension: item.dimension, feedback: "Revisa la construcción solicitada." };
}

// 1. gp-01: UK, US, mayúsculas/punto ignorados porque no son el objetivo + diagnóstico estructura
const g1 = data.items[0];
assert.equal(grade(g1, "has just arrived").ok, true);
assert.equal(grade(g1, "  JUST ARRIVED.  ").ok, true, "No debe penalizar mayúsculas ni punto no objetivo");
assert.equal(grade(g1, "just have arrived").dimension, "estructura");

// 2. gp-02: exige mayúscula y '?' (registro formal)
const g2 = data.items[1];
assert.equal(grade(g2, "Could you please send me the updated file today?").ok, true);
assert.equal(grade(g2, "Could you send me the updated file today, please?").ok, true);
assert.equal(grade(g2, "could you please send me the updated file today").ok, false, "Debe revisar mayúscula/puntuación exigidas");
assert.equal(grade(g2, "Send me the updated file today.").dimension, "registro");

// 3. gp-03: ortografía UK y US aceptadas + diagnóstico significado
const g3 = data.items[2];
assert.equal(grade(g3, "The meeting was cancelled because the manager was ill.").variant, "UK");
assert.equal(grade(g3, "the meeting was canceled because the manager fell ill").variant, "US");
assert.equal(grade(g3, "The meeting was postponed because the manager was ill.").dimension, "significado");

console.log("✅ test-gramatica-productiva OK (UK/US, múltiples válidas, caso/puntuación selectivos y feedback estructura/registro/significado).");
