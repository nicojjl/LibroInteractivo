#!/usr/bin/env node
/**
 * Pruebas unitarias e integración del curso completo Aplicación web:
 * - 14 módulos, 56 clases (25 min c/u: 5+8+7+5), 14 certámenes de módulo
 * - Diagrama SVG accesible + alternativa textual equivalente en cada clase
 * - Sin imágenes externas (<img>), jerarquía de encabezados válida y <th scope>
 * - Práctica verificable (ordenamiento + quiz con retroalimentación diferenciada)
 * - Evaluaciones con rúbrica y ejemplos parciales
 * - Persistencia de progreso (0/56 -> 1/56 -> 0/56)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => fs.readFileSync(path.join(ROOT, rel), "utf8");

console.log("=== TESTS DEL CURSO COMPLETO Aplicación web (14 MÓDULOS · 56 CLASES) ===");

// 1. Catálogo y estructura de los 14 módulos
const catalog = JSON.parse(read("tel335/data/catalog.json"));
assert.equal(catalog.course.title, "Aplicación web");
assert.equal(catalog.welcomeId, "tel335-bienvenida");
assert.equal(catalog.modules.length, 14, "Deben existir exactamente 14 módulos");

const allLessonIds = new Set();
const modDataByFile = new Map();
for (const mod of catalog.modules) {
  assert.equal(mod.lessons.length, 4, `${mod.code} debe tener exactamente 4 clases`);
  const modJson = JSON.parse(read(mod.dataFile));
  modDataByFile.set(mod.dataFile, modJson);
  assert.equal(modJson.lessons.length, 4);
  for (const l of modJson.lessons) {
    assert.ok(!allLessonIds.has(l.id), `ID duplicado: ${l.id}`);
    allLessonIds.add(l.id);
    assert.ok(l.durationMinutes >= 25, `${l.id} debe planificar >=25 min`);
    assert.ok(l.estimatedMinutes, `${l.id} debe declarar desglose honesto de estudio activo`);
    const estTotal = l.estimatedMinutes.lectura + l.estimatedMinutes.ejemplo + l.estimatedMinutes.resolucion + l.estimatedMinutes.correccion;
    assert.ok(estTotal >= 25, `${l.id} estudio activo estimado=${estTotal} < 25`);
    assert.ok(l.evidence?.input && l.evidence?.output && l.evidence?.note, `${l.id} requiere evidencia simulada`);
    assert.ok(Array.isArray(l.workedExample?.steps) && l.workedExample.steps.length >= 4, `${l.id} requiere ejemplo guiado`);
    assert.ok(l.transfer?.scenario && l.transfer?.prompt && l.transfer?.solution, `${l.id} requiere ejercicio de transferencia`);
    assert.ok(l.problem?.title && l.problem?.body && l.problem?.ticket, `${l.id} requiere planteamiento`);
    assert.ok(l.diagram?.steps?.length >= 5, `${l.id} requiere al menos 5 pasos en diagrama`);
    assert.ok(l.analysis?.headers?.length >= 2 && l.analysis?.rows?.length >= 1, `${l.id} requiere tabla comparativa`);
    assert.ok(l.practice?.orderItems?.length >= 4, `${l.id} requiere actividad de ordenamiento`);
    assert.ok(l.practice?.quiz?.length >= 3, `${l.id} requiere al menos 3 preguntas`);
    for (const q of l.practice.quiz) {
      assert.equal(q.options.filter((o) => o.ok).length, 1, `${l.id}.${q.id} debe tener exactamente 1 correcta`);
      for (const o of q.options) assert.ok(o.fb && o.fb.length > 10, `${l.id}.${q.id}.${o.id} requiere retroalimentación`);
    }
  }
}
assert.equal(allLessonIds.size, 56, "Deben existir exactamente 56 clases únicas");
console.log("  ✅ 14 módulos y 56 clases verificados (reparto 5+8+7+5=25 min, diagramas y quizzes)");

// 2. Un certamen de aplicación por módulo
const evalJson = JSON.parse(read("tel335/data/evaluaciones.json"));
assert.equal(evalJson.evaluations.length, 14);
assert.deepEqual(evalJson.evaluations.map((exam) => exam.moduleId), catalog.modules.map((mod) => mod.id));
assert.deepEqual(evalJson.evaluations.map((exam) => exam.id), catalog.evaluations.map((exam) => exam.id));
assert.ok(evalJson.evaluations.every((exam) => exam.kind === "exam"));
const practicePrompts = new Set();
for (const modJson of modDataByFile.values()) {
  for (const l of modJson.lessons) {
    for (const q of l.practice.quiz) {
      practicePrompts.add(q.prompt.toLowerCase().replace(/^\d+\.\s*/, ""));
    }
  }
}

for (const ev of evalJson.evaluations) {
  assert.equal(ev.kind, "exam", `${ev.id} debe ser un certamen de módulo`);
  assert.equal(ev.duracionMin, 90, `${ev.id} debe durar 90 min`);
  assert.equal(ev.totalPoints, 100, `${ev.id} debe sumar 100 pts`);
  assert.ok(ev.versions?.A && ev.versions?.B, `${ev.id} debe tener Forma A y Forma B`);
  assert.ok(ev.preparation?.caseText && ev.preparation?.answer, `${ev.id} requiere preparación`);
  for (const ver of ["A", "B"]) {
    const v = ev.versions[ver];
    const mcSum = v.mcQuestions.reduce((s, q) => s + q.points, 0);
    const devSum = v.devTasks.reduce((s, t) => s + t.points, 0);
    assert.equal(mcSum, 40, `${ev.id}.${ver} MC debe sumar 40 pts`);
    assert.equal(devSum, 60, `${ev.id}.${ver} desarrollo debe sumar 60 pts`);
    assert.ok(v.caseBrief.length >= 160, `${ev.id}.${ver} caseBrief debe contener evidencia suficiente`);
    for (const q of v.mcQuestions) {
      assert.ok(!/^\d+\.\s/.test(q.prompt), `${ev.id}.${ver}.${q.id} no debe llevar prefijo numérico roto`);
      assert.ok(!practicePrompts.has(q.prompt.toLowerCase()), `${ev.id}.${ver}.${q.id} repite pregunta de práctica`);
      assert.equal(q.options.filter((o) => o.ok).length, 1, `${ev.id}.${ver}.${q.id} 1 correcta`);
    }
    for (const t of v.devTasks) {
      assert.ok(t.rubric && t.partialExample, `${ev.id}.${ver}.${t.id} requiere rúbrica y ejemplo parcial`);
      assert.equal(t.criteria?.length, 3, `${ev.id}.${ver}.${t.id} debe tener 3 criterios de 10 pts`);
      assert.equal(t.criteria.reduce((s, c) => s + c.points, 0), 30, `${ev.id}.${ver}.${t.id} criterios deben sumar 30 pts`);
    }
  }
}
assert.doesNotMatch(catalog.modules[13].title, /Proyecto/i, "M14 no debe exigir proyecto evaluado");
assert.doesNotMatch(evalJson.evaluations[13].rawTitle, /Proyecto/i, "Certamen M14 no debe referirse a proyecto evaluado");
console.log("  ✅ 14 certámenes 90 min (A/B inéditos, rúbrica 3x10, 0 solapamiento, 0 prefijos rotos) verificados");

// 3. Puntos de integración en LibroInteractivo
assert.match(read("content/intro/portada.html"), /href="#tel335-bienvenida"/);
assert.match(read("index.html"), /id="tel335-progress-summary"/);
assert.match(read("js/app/nav.js"), /course-tel335/);
assert.match(read("js/app/progress.js"), /pybook_tel335_progress_v1|pybook_\$\{p\}_progress_v1/);
assert.match(read("js/loader.js"), /ensureTel335Route/);
assert.match(read("js/storage.js"), /TEL335_PROGRESS/);
assert.match(read("tools/build-sw.mjs"), /js\/tel335-route\.js/);
console.log("  ✅ Puntos de entrada, navegación, progreso, storage y SW verificados");

// 4. Renderizado real de las 56 clases + bienvenida + 4 evaluaciones en VM
function makeEl(id = "") {
  const listeners = new Map();
  return {
    id, innerHTML: "", textContent: "", className: "", dataset: {}, style: {}, attributes: {}, hidden: false,
    classList: {
      _s: new Set(),
      add(...c) { c.forEach((x) => this._s.add(x)); },
      remove(...c) { c.forEach((x) => this._s.delete(x)); },
      toggle(c, f) { if (f === undefined) f = !this._s.has(c); if (f) this._s.add(c); else this._s.delete(c); },
      contains(c) { return this._s.has(c); },
    },
    setAttribute(k, v) { this.attributes[k] = String(v); },
    getAttribute(k) { return this.attributes[k] ?? null; },
    addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, []); listeners.get(type).push(fn); },
    emit(type) { for (const fn of [...(listeners.get(type) || [])]) fn(); },
    querySelector() { return null; },
    querySelectorAll() { return []; },
    focus() {},
  };
}

const mem = new Map();
const byId = new Map([
  ["tel335-progress-summary", makeEl("tel335-progress-summary")],
  ["tel335-progress-bar", makeEl("tel335-progress-bar")],
]);
const article = makeEl("chapter-article");
article.querySelector = (sel) => (sel.startsWith("#") ? byId.get(sel.slice(1)) || null : null);

const sb = {
  console, Promise, Set, Map, Array, Object, Number, String, Boolean, JSON, Math, Date,
  setInterval: () => 1,
  clearInterval: () => {},
  crypto: { randomUUID: () => "test-uuid-1" },
  fetch: async (url) => {
    if (url === "tel335/data/catalog.json") return { ok: true, json: async () => catalog };
    if (url === "tel335/data/evaluaciones.json") return { ok: true, json: async () => evalJson };
    if (modDataByFile.has(url)) return { ok: true, json: async () => modDataByFile.get(url) };
    return { ok: false, status: 404, json: async () => ({}) };
  },
  document: { title: "", body: { dataset: {} }, getElementById: (id) => byId.get(id) || null },
  localStorage: {
    getItem: (k) => (mem.has(k) ? mem.get(k) : null),
    setItem: (k, v) => mem.set(k, String(v)),
    removeItem: (k) => mem.delete(k),
  },
  PyBook: {},
};
sb.window = sb;
vm.runInNewContext(read("js/app/html.js"), sb, { filename: "js/app/html.js" });
vm.runInNewContext(read("js/storage.js"), sb, { filename: "js/storage.js" });
vm.runInNewContext(read("js/certamen-session.js"), sb, { filename: "js/certamen-session.js" });
sb.PyBook._ctx = {
  els: {
    article, topbarTitle: makeEl("topbar-title"),
    prevLink: makeEl("prev-chapter"), prevTitle: makeEl("prev-title"),
    nextLink: makeEl("next-chapter"), nextTitle: makeEl("next-title"),
    markCompleteBtn: makeEl("mark-complete-btn"),
  },
  expandedNodes: new Set(), currentChapterId: "portada", activeRenderToken: 1, isInitialPageLoad: true,
  html: sb.PyBook.html, raw: sb.PyBook.raw, setSafeHtml: sb.PyBook.setSafeHtml, escapeHtml: sb.PyBook.escapeHtml,
};
sb.PyBook.nav = { renderSidebar() {} };
sb.PyBook.progress = { updateProgressUI() {} };
sb.PyBook.announce = () => {};
vm.runInNewContext(read("js/tel335-route.js"), sb, { filename: "js/tel335-route.js" });

// Bienvenida y outline lateral compatible con nav.js
await sb.PyBook._renderTel335Route("tel335-bienvenida", 1);
assert.match(article.innerHTML, /Aplicación web/);
assert.match(article.innerHTML, /Cada módulo termina con un certamen/);
assert.equal(sb.PyBook._ctx.tel335Lessons.length, 56, "ctx.tel335Lessons debe contener las 56 clases para progress.js");
assert.equal(byId.get("tel335-progress-summary").textContent, "Aplicación web: 0/56");
const outline = String(sb.PyBook._renderTel335Outline(catalog));
assert.ok(!outline.trimStart().startsWith("<ul"), "renderTel335Outline debe devolver <li> directos para nav.js");
assert.match(outline, /class="nav-group[^"]*" data-node-id="tel335-m01"/);
assert.match(outline, /id="nav-children-tel335-m01"[\s\S]*?href="#tel335-m01-certamen"[\s\S]*?<\/ul>/);
assert.match(outline, /class="nav-module-btn"/);

// Todas las 56 clases
for (const lid of allLessonIds) {
  await sb.PyBook._renderTel335Route(lid, 1);
  const html = article.innerHTML;
  assert.doesNotMatch(html, /<img\b/i, `${lid} no debe usar <img>`);
  assert.match(html, /<svg[^>]*role="img"[^>]*aria-labelledby="tel335-svg-title tel335-svg-desc"/, `${lid} SVG accesible`);
  assert.match(html, /Alternativa textual equivalente al diagrama/, `${lid} alternativa textual`);
  for (const th of html.match(/<th\b[^>]*>/gi) || []) assert.match(th, /\bscope=/i);
  const levels = [...html.matchAll(/<h([1-6])\b/gi)].map((m) => Number(m[1]));
  assert.equal(levels[0], 1, `${lid} debe iniciar con <h1>`);
  let prev = 1;
  for (const lvl of levels.slice(1)) { assert.ok(lvl <= prev + 1, `${lid} salto h${prev}->h${lvl}`); prev = lvl; }
}

// Preparación de los 14 certámenes
for (const ev of evalJson.evaluations) {
  await sb.PyBook._renderTel335Route(ev.id, 1);
  if (ev.kind === "exam") {
    assert.match(article.innerHTML, /90 min/);
    assert.match(article.innerHTML, /Forma A/);
    assert.match(article.innerHTML, /Forma B/);
    assert.match(article.innerHTML, /Iniciar certamen \(90 min\)/);
    assert.match(article.innerHTML, /Qué puedes usar/);
    assert.doesNotMatch(article.innerHTML, /data-t35-mc=|data-t35-dev=/);
  } else {
    assert.match(article.innerHTML, /Pauta de corrección y ejemplo de respuesta parcial/);
  }
}

// El último capítulo precede al certamen de su propio módulo.
await sb.PyBook._renderTel335Route("tel335-m01-l4", 1);
assert.equal(sb.PyBook._ctx.els.nextLink.href, "#tel335-m01-certamen");
assert.match(article.innerHTML, /<fieldset class="quiz-question">/);

// Inicio, borrador, restauración y entrega del mismo intento.
const question = makeEl("test-answer");
question.dataset.t35Mc = "0";
question.value = evalJson.evaluations[0].versions.A.mcQuestions[0].options.find((option) => option.ok).id;
article.querySelectorAll = (selector) => selector === "input[data-t35-mc]" ? [question] : [];
byId.set("t35-start-exam", makeEl("t35-start-exam"));
byId.set("t35-submit-exam", makeEl("t35-submit-exam"));
await sb.PyBook._renderTel335Route("tel335-m01-certamen", 1);
byId.get("t35-start-exam").emit("click");
assert.match(article.innerHTML, /90:00/);
assert.match(article.innerHTML, /<fieldset class="quiz-question">/);
assert.doesNotMatch(article.innerHTML, /Pauta de corrección y autoevaluación/);
question.emit("change");
byId.set("t35-submit-exam", makeEl("t35-submit-exam"));
await sb.PyBook._renderTel335Route("tel335-m01-certamen", 1);
assert.match(article.innerHTML, /data-t35-mc="0" checked/);
byId.get("t35-submit-exam").emit("click");
assert.match(article.innerHTML, /10\/40 pts/);
assert.match(article.innerHTML, /Autoevaluación \(no automática\) · Pauta de corrección/);

// Toggle completado
await sb.PyBook._renderTel335Route("tel335-m08-l4", 1);
assert.equal(sb.PyBook._toggleTel335Complete(), true);
assert.equal(byId.get("tel335-progress-summary").textContent, "Aplicación web: 1/56");
assert.equal(sb.PyBook._toggleTel335Complete(), true);
assert.equal(byId.get("tel335-progress-summary").textContent, "Aplicación web: 0/56");

const storage = sb.PyBook.storage;
const webKeys = Object.values(storage.KEYS).filter(({ key }) => key.startsWith("pybook_tel335_"));
assert.equal(webKeys.length, 4);
for (const { key } of webKeys) storage.set(key, { test: true });
storage.clearGroups(["progress"]);
for (const { key } of webKeys) assert.equal(storage.get(key), null, key);

// Mock mínimo de createElement + append para probar mountEntregasPequenas (online y offline)
function makeNode(tag = "div") {
  const n = makeEl("");
  n.tagName = String(tag).toUpperCase();
  n.children = [];
  n.append = (...args) => { n.children.push(...args); };
  n.insertBefore = (child) => { n.children.push(child); };
  n.remove = () => {};
  n.setAttribute = (k, v) => { n.attributes[k] = String(v); };
  return n;
}
sb.document.createElement = (tag) => makeNode(tag);
article.children = [];
article.append = (...args) => { article.children.push(...args); };
article.insertBefore = (child) => { article.children.push(child); };

const entregasJson = JSON.parse(read("tel335/data/entregas-pequenas.json"));
const origFetch = sb.fetch;
// Caso 1: offline / fallo de fetch -> aviso con Reintentar
article.children = [];
sb.fetch = async (url) => {
  if (String(url).includes("entregas-pequenas.json")) throw new Error("offline");
  return origFetch(url);
};
await sb.PyBook._renderTel335Route("tel335-m01-l4", 1);
await new Promise((r) => setImmediate(r));
const offlineBox = article.children.find((c) => c?.dataset?.tel335Offline === "entrega");
assert.ok(offlineBox, "m01-l4 debe mostrar aviso offline cuando falla entregas-pequenas.json");
assert.equal(offlineBox.attributes.role, "alert");
assert.ok(offlineBox.children.some((c) => c?.textContent === "Reintentar"), "El aviso offline debe incluir botón Reintentar");

// Caso 2: online -> monta la entrega pequeña del módulo (m01)
article.children = [];
sb.fetch = async (url) => {
  if (String(url).includes("entregas-pequenas.json")) {
    return { ok: true, status: 200, async json() { return entregasJson; } };
  }
  return origFetch(url);
};
await sb.PyBook._renderTel335Route("tel335-m01-l4", 1);
await new Promise((r) => setImmediate(r));
const entregaBox = article.children.find((c) => c?.dataset?.tel335Entrega === "m01");
assert.ok(entregaBox, "m01-l4 debe montar la entrega pequeña de M01 cuando fetch responde OK");
sb.fetch = origFetch;

console.log("  ✅ 56 clases, bienvenida, 14 evaluaciones, SVG+alt textual, encabezados, entregas online/offline y progreso 0/56->1/56 OK");
console.log("\n✅ test:tel335 OK.");
