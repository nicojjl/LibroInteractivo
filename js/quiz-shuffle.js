/* Utilidad compartida de mezcla determinista por semilla para preguntas de opción múltiple.
 * Corrige siempre por ID estable (option.id === question.answer), nunca por posición visual.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    const PyBook = (root.PyBook = root.PyBook || {});
    Object.assign(PyBook, factory());
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  function hashSeed(input) {
    const str = String(input ?? "");
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffleOptionsSeeded(options, seed) {
    const list = Array.isArray(options) ? options.slice() : [];
    if (list.length <= 1) return list;
    const rng = mulberry32(typeof seed === "number" ? seed >>> 0 : hashSeed(seed));
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  function gradeByStableId(question, selectedId) {
    if (!question || !Array.isArray(question.options)) {
      return { ok: false, option: null, expectedId: question?.answer ?? null };
    }
    const chosen = question.options.find((opt) => String(opt.id) === String(selectedId)) || null;
    const ok = Boolean(chosen) && String(chosen.id) === String(question.answer);
    return {
      ok,
      option: chosen,
      expectedId: String(question.answer),
      feedback: chosen?.feedback || "",
    };
  }

  return { hashSeed, shuffleOptionsSeeded, gradeByStableId };
});
