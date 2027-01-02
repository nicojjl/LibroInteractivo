#!/usr/bin/env node
/**
 * Pruebas unitarias + Chromium del curso Ingeniería de software con IA (ia/).
 * Uso:
 *   node tools/test-ia.mjs --unit
 *   node tools/test-ia.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const UNIT_ONLY = process.argv.includes("--unit");
const MIME = { ".html":"text/html; charset=utf-8", ".js":"application/javascript; charset=utf-8", ".mjs":"application/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".json":"application/json; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png", ".woff2":"font/woff2", ".wasm":"application/wasm" };

function startStaticServer(root) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const filePath = path.join(root, urlPath === "/" ? "index.html" : urlPath);
      if (!filePath.startsWith(root) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404); res.end("Not found"); return;
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function loadJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
}

const catalog = loadJson("ia/data/catalog.json");
const examsData = loadJson("ia/data/exams.json");
assert.equal(catalog.modules.length, 8, "Se esperan 8 módulos en Ingeniería con IA.");
assert.ok(examsData.finalProject?.rubric?.length >= 5, "Falta rúbrica del proyecto final IA.");

const examIds = new Set(examsData.exams.map((e) => e.id));
const keys = { a: 0, b: 0, c: 0 };
let total = 0;
let uniqueLongest = 0;

for (const mod of catalog.modules) {
  assert.ok(examIds.has(mod.examId), `Falta examen ${mod.examId}`);
  const data = loadJson(mod.dataFile);
  assert.equal(data.lessons.length, mod.lessons.length);
  for (const l of data.lessons) {
    for (const q of l.quiz || []) {
      total++;
      keys[q.answer]++;
      const maxLen = Math.max(...q.options.map((o) => o.text.length));
      const longest = q.options.filter((o) => o.text.length === maxLen);
      if (longest.length === 1 && longest[0].id === q.answer) uniqueLongest++;
    }
  }
}
console.log(`IA quiz: total=${total}, keys=${JSON.stringify(keys)}, uniqueLongest=${uniqueLongest}/${total} (${((uniqueLongest / total) * 100).toFixed(1)}%)`);
for (const [k, v] of Object.entries(keys)) {
  assert.ok(v / total <= 0.45, `Clave '${k}' concentrada (${v}/${total})`);
}
assert.ok(uniqueLongest / total <= 0.5, `Sesgo de longitud excesivo: ${uniqueLongest}/${total}`);

if (UNIT_ONLY) process.exit(0);

const { chromium } = await import("@playwright/test");
const srv = await startStaticServer(ROOT);
const port = srv.address().port;
const baseUrl = `http://127.0.0.1:${port}/index.html`;
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  // Portada + overflow 390px
  await page.goto(`${baseUrl}#ia-bienvenida`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".ia-hero h1");
  assert.match(await page.textContent(".ia-hero h1"), /Ingeniería de software con IA/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow en #ia-bienvenida a 390px");

  // Widget de ventana de contexto (M01·C1): estado inicial válido, borde de desborde y movimiento reducido
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto(`${baseUrl}#ia-m01-l1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-ia-widget="context-budget"]');
  assert.match(await page.textContent('[data-ia-widget="context-budget"] .ia-status'), /Dentro del supuesto/);
  // Borde: incluir documentación y log completos desborda la ventana (16.700 + 3.000 = 19.700 / 16.000)
  await page.locator('[data-ia-widget="context-budget"] .ia-triage-list .ia-choice-group').nth(3).locator("button").first().click();
  await page.locator('[data-ia-widget="context-budget"] .ia-triage-list .ia-choice-group').nth(4).locator("button").first().click();
  assert.match(await page.textContent('[data-ia-widget="context-budget"] .ia-status'), /Desborde:/);
  // Restaurar borde mínimo de reserva de salida (1000) y comprobar que las transiciones respetan reduced-motion
  await page.locator('[data-ia-widget="context-budget"] input[type="range"]').first().fill("1000");
  await page.locator('[data-ia-widget="context-budget"] input[type="range"]').first().dispatchEvent("input");
  const transitionDur = await page.evaluate(() => getComputedStyle(document.querySelector('[data-ia-widget="context-budget"] .ia-meter-in')).transitionDuration);
  assert.ok(transitionDur === "0s" || transitionDur === "0.01ms" || parseFloat(transitionDur) <= 0.001, `Transición no reducida: ${transitionDur}`);
  await page.emulateMedia({ reducedMotion: "no-preference" });

  // Widget revisor de diff (M05·C1): las 2 líneas con bug son índice 2 (tags.map) e índice 5 (SQL interpolado)
  await page.goto(`${baseUrl}#ia-m05-l1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-ia-widget="diff-review"]');
  await page.locator('[data-ia-widget="diff-review"] .ia-diff-line').nth(2).click();
  await page.locator('[data-ia-widget="diff-review"] .ia-diff-line').nth(5).click();
  await page.locator('[data-ia-widget="diff-review"] button.ia-btn-primary').click();
  assert.match(await page.textContent('[data-ia-widget="diff-review"] .ia-feedback'), /✓ Revisión exacta/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow en #ia-m05-l1 a 390px");

  // Widget mediana/p95 (M06·C2)
  await page.goto(`${baseUrl}#ia-m06-l2`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-ia-widget="latency-p95"]');
  assert.match(await page.textContent('[data-ia-widget="latency-p95"] .ia-status'), /p95=2400 ms/);

  // Proyecto final + rúbrica persistida + solución de referencia
  await page.goto(`${baseUrl}#ia-proyecto-final`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#ia-rubric-card");
  await page.locator("#ia-rubric-card select").first().selectOption("10");
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("pybook_ia_state_v1") || "{}").rubric?.m01_ctx === 10);
  assert.match(await page.textContent("#ia-rubric-total"), /10\/50/);

  // Examen M01 IA: alternativa (30 pts) por sí sola no aprueba; exige caso aplicado (70 pts) y revisión humana
  await page.goto(`${baseUrl}#ia-m01-examen`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-ia-exam-case="ia-m01-examen"]');
  assert.equal(await page.locator('[data-ia-exam-solution="ia-m01-examen"]').isHidden(), true, "La solución comentada debe estar oculta antes de entregar");
  await page.locator('[data-ia-exam-q="m01-ex-q1"] button[data-opt-id="a"]').click();
  await page.getByRole("button", { name: "Registrar resultado del examen" }).click();
  assert.doesNotMatch(await page.textContent("#ia-exam-status"), /Aprobado/i, "No debe marcar Aprobado solo por alternativa en IA");
  assert.match(await page.textContent("#ia-exam-mc-status"), /Alternativas: 1\/1 \(30\/30 pts\)/);
  assert.match(await page.textContent("#ia-exam-case-state"), /Pendiente de redacción/i);
  await page.fill('[data-ia-exam-case="ia-m01-examen"] textarea', "Frase 1 corregir (limpiarCache), Frase 2 corregir (manual), Frase 3 pendiente. Presupuesto 6600/16000.");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-ia-exam-case="ia-m01-examen"]');
  assert.equal(await page.locator('[data-ia-exam-q="m01-ex-q1"] button[data-opt-id="a"]').getAttribute("aria-pressed"), "true", "Opción elegida debe persistir tras recargar");
  assert.match(await page.textContent("#ia-exam-case-state"), /Borrador guardado/i);
  await page.getByRole("button", { name: "Registrar resultado del examen" }).click();
  assert.match(await page.textContent("#ia-exam-status"), /pendiente de revisión humana/i);
  assert.doesNotMatch(await page.textContent("#ia-exam-status"), /Aprobado/i);

  // Devolución revisada vinculada estrictamente a examId + attemptId en el certamen IA
  await page.waitForSelector("[data-ia-attempt]");
  assert.equal(await page.locator('[data-ia-exam-solution="ia-m01-examen"]').isHidden(), false, "La solución debe revelarse tras entregar");
  const iaAtt1 = await page.locator("[data-ia-attempt]").first().getAttribute("data-ia-attempt");
  await page.click(`[data-ia-export-btn="${iaAtt1}"]`);
  const iaExp = JSON.parse(await page.inputValue(`[data-ia-export="${iaAtt1}"]`));
  assert.ok(iaExp.prompt?.prompt && Array.isArray(iaExp.rubric) && iaExp.rubric.length > 0 && iaExp.caseText);

  // Rechaza devolución de práctica (pybook_ia_review_v1) y de otro certamen
  await page.fill('[data-ia-exam-review-input="ia-m01-examen"]', JSON.stringify({
    schema: "pybook_ia_review_v1",
    corpusVersion: "2.4.0",
    reviewer: "Revisor",
    passed: true,
    notes: "Devolución de práctica",
  }));
  await page.click('[data-ia-exam-apply-review="ia-m01-examen"]');
  assert.match(await page.textContent('[data-ia-exam-review-msg="ia-m01-examen"]'), /rechazada/i);
  await page.fill('[data-ia-exam-review-input="ia-m01-examen"]', JSON.stringify({
    schema: "pybook_ia_exam_review_v1",
    examId: "ia-m02-examen",
    attemptId: iaAtt1,
    reviewer: "Revisor",
    passed: true,
    casePts: 60,
    notes: "Otro certamen",
  }));
  await page.click('[data-ia-exam-apply-review="ia-m01-examen"]');
  assert.match(await page.textContent('[data-ia-exam-review-msg="ia-m01-examen"]'), /no coincide/i);

  // Devolución rechazada (passed:false) + recarga
  await page.fill('[data-ia-exam-review-input="ia-m01-examen"]', JSON.stringify({
    schema: "pybook_ia_exam_review_v1",
    examId: "ia-m01-examen",
    attemptId: iaAtt1,
    reviewer: "Revisor IA (declarado)",
    passed: false,
    casePts: 15,
    notes: "Falta detallar el margen de presupuesto.",
  }));
  await page.click('[data-ia-exam-apply-review="ia-m01-examen"]');
  assert.match(await page.textContent("#ia-exam-status"), /Requiere ajustes/i);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#ia-exam-status");
  assert.match(await page.textContent("#ia-exam-status"), /Requiere ajustes/i);

  // Segundo intento #2 -> solución vuelve a ocultarse hasta entregar
  await page.getByRole("button", { name: /Reintentar con nuevo orden/ }).click();
  assert.equal(await page.locator('[data-ia-exam-solution="ia-m01-examen"]').isHidden(), true, "La solución debe ocultarse en un intento nuevo");
  await page.locator('[data-ia-exam-q="m01-ex-q1"] button[data-opt-id="a"]').click();
  await page.fill('[data-ia-exam-case="ia-m01-examen"] textarea', "1 corregir limpiarCache; 2 corregir manual; 3 pendiente sin medición. 3600 entrada + 3000 salida = 6600/16000 (margen 9400).");
  await page.getByRole("button", { name: "Registrar resultado del examen" }).click();
  assert.equal(await page.locator("[data-ia-attempt]").count(), 2);
  const iaAtt2 = await page.locator("[data-ia-attempt]").first().getAttribute("data-ia-attempt");
  assert.notEqual(iaAtt1, iaAtt2);

  // Aislamiento: una devolución aprobada al intento #1 NO cambia la nota del intento #2
  await page.fill('[data-ia-exam-review-input="ia-m01-examen"]', JSON.stringify({
    schema: "pybook_ia_exam_review_v1",
    examId: "ia-m01-examen",
    attemptId: iaAtt1,
    reviewer: "Revisor Tardío",
    passed: true,
    casePts: 65,
    notes: "Revisión tardía del intento 1.",
  }));
  await page.click('[data-ia-exam-apply-review="ia-m01-examen"]');
  assert.match(await page.textContent('[data-ia-exam-review-msg="ia-m01-examen"]'), /NO cambió/i);
  assert.match(await page.textContent("#ia-exam-status"), /En revisión/i);

  // Rechaza suma incoherente por criterio
  await page.fill('[data-ia-exam-review-input="ia-m01-examen"]', JSON.stringify({
    schema: "pybook_ia_exam_review_v1",
    examId: "ia-m01-examen",
    attemptId: iaAtt2,
    reviewer: "Revisor IA (declarado)",
    passed: true,
    casePts: 60,
    notes: "Suma incoherente.",
    criteria: [{ id: "c1", points: 20, comment: "Incompleto" }],
  }));
  await page.click('[data-ia-exam-apply-review="ia-m01-examen"]');
  assert.match(await page.textContent('[data-ia-exam-review-msg="ia-m01-examen"]'), /no coincide/i);

  // Devolución aprobada por criterio dirigida al intento #2 + identidad declarada + recarga
  await page.fill('[data-ia-exam-review-input="ia-m01-examen"]', JSON.stringify({
    schema: "pybook_ia_exam_review_v1",
    examId: "ia-m01-examen",
    attemptId: iaAtt2,
    reviewer: "Revisor IA (declarado)",
    passed: true,
    casePts: 60,
    totalScore: 90,
    notes: "Citas, veredicto y presupuesto correctos.",
    criteria: [
      { id: "c1", points: 35, comment: "Veredicto fundamentado con evidencia." },
      { id: "c2", points: 25, comment: "Presupuesto con margen explícito." },
    ],
  }));
  await page.click('[data-ia-exam-apply-review="ia-m01-examen"]');
  assert.match(await page.textContent("#ia-exam-status"), /Revisado · Aprobado/i);
  assert.match(await page.textContent(`[data-ia-attempt-review="${iaAtt2}"]`), /Identidad declarada/i);
  assert.match(await page.textContent(`[data-ia-attempt-review="${iaAtt2}"]`), /Presupuesto con margen explícito/i);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#ia-exam-status");
  assert.match(await page.textContent("#ia-exam-status"), /Revisado · Aprobado/i);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow en #ia-m01-examen a 390px");

  // Laboratorio NotaClave reproducible (#ia-notaclave) con ejecutor de regresión local
  await page.goto(`${baseUrl}#ia-notaclave`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-ia-notaclave="1"]');
  await page.locator('[data-ia-reg-runner="1"] button.ia-btn-primary').click();
  assert.match(await page.textContent('[data-ia-reg-runner="1"] .ia-status'), /inicial: 2\/3 OK.*incorrecto: 1\/3 OK.*corregido: 3\/3 OK/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow en #ia-notaclave a 390px");

  // Suite reproducible V1 vs V2 (#ia-evals) con predicción y tarea inédita persistida
  await page.goto(`${baseUrl}#ia-evals`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-ia-evals="1"]');
  await page.locator('[data-eval-pred="ev-amb-1"]').check();
  await page.locator('[data-ia-evals="1"] ~ section button.ia-btn-primary').first().click();
  assert.match(await page.textContent("#ia-evals-result"), /V1: 3\/8 · V2: 8\/8/);
  await page.fill('[data-ia-unseen-note="ia-tarea-inedita-etiquetas"]', "Usar AND para ?tags=bug,ux y conservar filtro ERR-42");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-ia-unseen-note="ia-tarea-inedita-etiquetas"]');
  assert.equal(await page.locator('[data-eval-pred="ev-amb-1"]').isChecked(), true);
  assert.match(await page.inputValue('[data-ia-unseen-note="ia-tarea-inedita-etiquetas"]'), /AND para \?tags=bug,ux/);

  // Paquete reproducible NotaClave v2.4: casos reservados (vacío, cita incorrecta, casi idéntico, abstención, recarga y revisión humana)
  await page.waitForSelector('[data-ia-eval-pack="2.4.0"]');
  await page.click('[data-ia-pack-run="1"]');
  assert.match(await page.textContent('[data-ia-pack-result="1"]'), /0\/4 OK/);
  await page.selectOption('[data-ia-pack-doc="res-wrong-citation"]', "docs/respaldo.md");
  await page.fill('[data-ia-pack-ans="res-wrong-citation"]', "Usa lotes de 50.");
  await page.selectOption('[data-ia-pack-doc="res-near-dup-version"]', "docs/limites-rate-v1.md");
  await page.fill('[data-ia-pack-ans="res-near-dup-version"]', "30 req/min HTTP 429");
  await page.click('[data-ia-pack-run="1"]');
  const packBad = await page.textContent('[data-ia-pack-result="1"]');
  assert.match(packBad, /cita_incorrecta/);
  assert.match(packBad, /version_no_vigente/);
  await page.selectOption('[data-ia-pack-doc="res-wrong-citation"]', "docs/buscar-err42.md");
  await page.fill('[data-ia-pack-ans="res-wrong-citation"]', "Ante ERR-42 reintenta con lotes de 50 registros.");
  await page.selectOption('[data-ia-pack-doc="res-near-dup-version"]', "docs/limites-rate-v2.md");
  await page.fill('[data-ia-pack-ans="res-near-dup-version"]', "El límite vigente es 60 req/min y devuelve HTTP 429.");
  await page.selectOption('[data-ia-pack-doc="res-near-dup-draft"]', "docs/politica-sesion-n14.md");
  await page.fill('[data-ia-pack-ans="res-near-dup-draft"]', "No envía SMS; inicia sesión con tu correo registrado.");
  await page.selectOption('[data-ia-pack-doc="res-missing-source"]', "SIN_EVIDENCIA");
  await page.fill('[data-ia-pack-ans="res-missing-source"]', "Sin evidencia suficiente en el corpus v2.4.");
  await page.click('[data-ia-pack-run="1"]');
  assert.match(await page.textContent('[data-ia-pack-result="1"]'), /4\/4 OK/);
  assert.match(await page.textContent('[data-ia-pack-result="1"]'), /pendiente de revisión humana/i);
  await page.locator('[data-ia-eval-pack="2.4.0"] summary').click();
  await page.fill('[data-ia-pack-review-input="1"]', JSON.stringify({
    schema: "pybook_ia_review_v1",
    corpusVersion: "2.4.0",
    reviewer: "Revisor IA (declarado)",
    passed: true,
    notes: "Citas vigentes y abstención justificadas.",
  }));
  await page.click('[data-ia-pack-apply-review="1"]');
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-ia-pack-result="1"]');
  assert.match(await page.textContent('[data-ia-pack-result="1"]'), /revisado y aprobado/i);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow en #ia-evals a 390px");

  if (process.env.SAVE_IA_SHOTS) {
    fs.mkdirSync(process.env.SAVE_IA_SHOTS, { recursive: true });
    await page.goto(`${baseUrl}#ia-m05-l1`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-ia-widget="diff-review"]');
    await page.screenshot({ path: path.join(process.env.SAVE_IA_SHOTS, "ia-diff-390.png"), fullPage: true });
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "coal"));
    await page.screenshot({ path: path.join(process.env.SAVE_IA_SHOTS, "ia-diff-coal-390.png"), fullPage: true });
  }

  assert.deepEqual(errors, [], `Errores de consola/JS en IA:\n${errors.join("\n")}`);
  console.log("✅ test-ia.mjs Chromium OK (widgets contexto/diff/p95, rúbrica persistida, 390px sin overflow, 0 errores).");
} finally {
  if (browser) await browser.close();
  srv.close();
}
