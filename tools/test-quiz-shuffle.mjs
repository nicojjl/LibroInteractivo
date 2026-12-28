#!/usr/bin/env node
/**
 * Pruebas unitarias del modelo compartido de mezcla estable y corrección por ID (js/quiz-shuffle.js).
 * Uso: node tools/test-quiz-shuffle.mjs
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { hashSeed, shuffleOptionsSeeded, gradeByStableId } = require("../js/quiz-shuffle.js");

const q = {
  id: "m01-q1",
  prompt: "Pregunta de prueba",
  options: [
    { id: "a", text: "Opción A", feedback: "Feedback A" },
    { id: "b", text: "Opción B", feedback: "Feedback B" },
    { id: "c", text: "Opción C", feedback: "Feedback C" },
  ],
  answer: "b",
};

// 1. Determinismo: misma semilla produce exactamente el mismo orden
const s1 = hashSeed("intento-1:m01-q1");
const run1 = shuffleOptionsSeeded(q.options, s1).map((o) => o.id);
const run2 = shuffleOptionsSeeded(q.options, s1).map((o) => o.id);
assert.deepEqual(run1, run2, "La misma semilla debe reproducir el mismo orden tras recargar");
assert.equal(q.options.map((o) => o.id).join(","), "a,b,c", "No debe mutar el arreglo original");

// 2. Dispersión: distintas semillas generan órdenes variados
const orders = new Set();
for (let i = 0; i < 30; i++) {
  orders.add(shuffleOptionsSeeded(q.options, hashSeed(`seed-${i}`)).map((o) => o.id).join(""));
}
assert.ok(orders.size >= 4, `Se esperaban varios órdenes distintos, obtenidos: ${orders.size}`);

// 3. Corrección por ID estable independiente del orden visual
for (let i = 0; i < 20; i++) {
  const shuffled = shuffleOptionsSeeded(q.options, i + 100);
  const visualB = shuffled.find((o) => o.id === "b");
  const visualA = shuffled.find((o) => o.id === "a");
  assert.equal(gradeByStableId(q, visualB.id).ok, true);
  assert.equal(gradeByStableId(q, visualA.id).ok, false);
  assert.equal(gradeByStableId(q, visualA.id).feedback, "Feedback A");
}

// 4. ID inexistente devuelve ok=false
assert.equal(gradeByStableId(q, "z").ok, false);

console.log(`✅ test-quiz-shuffle OK (determinista, ${orders.size} órdenes en 30 semillas, corrección por ID estable).`);
