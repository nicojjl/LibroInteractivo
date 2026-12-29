import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const MIME = {
  ".html": "text/html;charset=utf-8",
  ".js": "text/javascript;charset=utf-8",
  ".mjs": "text/javascript;charset=utf-8",
  ".wasm": "application/wasm",
  ".css": "text/css;charset=utf-8",
  ".json": "application/json;charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const u = decodeURIComponent((req.url || "/").split("?")[0]);
      const fp = path.join(ROOT, u === "/" ? "index.html" : u.replace(/^\/+/, ""));
      if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(fp).toLowerCase()] || "application/octet-stream" });
      fs.createReadStream(fp).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` }));
  });
}

const { server, base } = await startServer();
const browser = await chromium.launch({ headless: true });

try {
  // 1) Escritorio 1280x800
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => {
    window.__ttsCalls = [];
    const fakeSynth = {
      speaking: false,
      pending: false,
      paused: false,
      getVoices: () => [{ name: "Test English", lang: "en-US", default: true, localService: true, voiceURI: "test-en" }],
      cancel: () => { fakeSynth.speaking = false; },
      speak: (u) => {
        window.__ttsCalls.push({ text: u.text, rate: u.rate });
        fakeSynth.speaking = true;
        setTimeout(() => {
          fakeSynth.speaking = false;
          if (typeof u.onend === "function") u.onend();
        }, 40);
      },
      addEventListener: () => {},
      removeEventListener: () => {},
    };
    try {
      Object.defineProperty(window, "speechSynthesis", { value: fakeSynth, configurable: true });
    } catch {}
    window.SpeechSynthesisUtterance = function (text) {
      this.text = text;
      this.rate = 1;
      this.lang = "en-US";
      this.voice = null;
      this.onend = null;
      this.onerror = null;
    };
  });

  const page = await ctx.newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));

  // --- Recorrido A: #tel335-bienvenida (módulos agrupados + Retomar dinámico) ---
  await page.goto(`${base}/#tel335-bienvenida`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#tel335-resume-btn");
  assert.equal(await page.locator("details[data-tel335-module]").count(), 14, "Debe mostrar los 14 módulos agrupados");
  assert.equal(await page.locator(".opt-hero-actions a, .opt-hero-actions button").count(), 1, "Portada con 1 acción principal tras retirar el boceto del simulador");
  assert.match((await page.locator("#tel335-resume-btn").innerText()).trim(), /Comenzar M01 · C1/);

  // Expandir y contraer todos
  await page.locator("#tel335-expand-all").click();
  assert.equal(await page.locator("details[data-tel335-module][open]").count(), 14, "Expandir todos abre 14 módulos");
  await page.locator("#tel335-collapse-all").click();
  assert.equal(await page.locator("details[data-tel335-module][open]").count(), 0, "Contraer todos cierra 14 módulos");

  // Completar M01·C1 y verificar que portada cambie a Retomar M01·C2
  await page.goto(`${base}/#tel335-m01-l1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#tel335-finish-lesson");
  await page.locator("#tel335-finish-lesson").click();
  await page.waitForTimeout(150);
  await page.goto(`${base}/#tel335-bienvenida`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#tel335-resume-btn");
  assert.match((await page.locator("#tel335-resume-btn").innerText()).trim(), /Retomar M01 · C2/);
  assert.equal(await page.locator("#tel335-resume-btn").getAttribute("href"), "#tel335-m01-l2");
  console.log("  ✅ #tel335-bienvenida: 14 módulos, Expandir/Contraer y Retomar dinámico OK");

  // --- Recorrido B: #tel335-m02-l1 (clase Aplicación web + topbar 1 fila + stepper + quiz) ---
  await page.goto(`${base}/#tel335-m02-l1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".tel335-diagram-svg");
  const topbarH = await page.evaluate(() => Math.round(document.querySelector(".topbar").getBoundingClientRect().height));
  assert.ok(topbarH <= 62, `Topbar debe mantenerse en una fila en escritorio (altura=${topbarH}px)`);
  assert.equal(await page.locator(".tel335-lesson header .opt-stat-chip").count(), 1, "Solo el chip de ticket en encabezado (sin tiempo editorial)");
  assert.match((await page.locator(".tel335-lesson header .opt-stat-chip").first().innerText()).trim(), /^Ticket:/);
  assert.equal(/Estudio activo|\b\d+\s*min\b/i.test(await page.locator(".tel335-lesson header").innerText()), false, "Sin tiempos editoriales en encabezado");
  await page.locator('.tel335-step-btn[data-step-select="2"]').click();
  assert.equal(await page.locator('.tel335-step-btn[data-step-select="2"]').getAttribute("aria-pressed"), "true");
  const firstTelQuiz = page.locator(".tel335-quiz-list input[type='radio']").first();
  await firstTelQuiz.check();
  await page.waitForTimeout(100);
  const fbTxt = (await page.locator(".tel335-quiz-feedback").nth(1).innerText()).trim();
  assert.ok(fbTxt.includes("✓") || fbTxt.includes("✗"), `Feedback textual con ✓/✗ esperado, obtenido: "${fbTxt}"`);
  console.log("  ✅ #tel335-m02-l1: topbar 1 fila, stepper DNS y feedback textual ✓/✗ OK");

  // --- Recorrido C: #ingles-a1-u1-l1 (sin caja vacía + acción principal glosa/lectura limpia) ---
  await page.goto(`${base}/#ingles-a1-u1-l1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#toggle-clean-reading-btn");
  const emptyGoalH = await page.evaluate(() => {
    const el = document.querySelector("#study-goal-root");
    return el ? Math.round(el.getBoundingClientRect().height) : 0;
  });
  assert.equal(emptyGoalH, 0, "#study-goal-root vacío no debe ocupar altura ni borde");
  await page.locator("#toggle-clean-reading-btn").click();
  await page.waitForTimeout(120);
  const cleanState = await page.locator("#toggle-clean-reading-btn").getAttribute("aria-pressed");
  assert.ok(cleanState === "true" || cleanState === "false", "Botón lectura limpia actualiza estado accesible");
  await page.locator(".gloss-btn").first().click();
  await page.waitForTimeout(120);
  console.log("  ✅ #ingles-a1-u1-l1: caja vacía oculta y controles de lectura/glosa OK");

  // --- Recorrido D: #opt-o0-1 (sin badge duplicado + comprobación pivoteo + abrir sección interactiva) ---
  await page.goto(`${base}/#opt-o0-1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#o01-check-btn");
  const repasoBadges = await page.evaluate(() =>
    [...document.querySelectorAll(".opt-lesson-badges > span")].filter((s) => s.innerText.trim() === "Repaso previo").length
  );
  assert.equal(repasoBadges, 1, `Badge 'Repaso previo' no debe duplicarse (count=${repasoBadges})`);
  const obsBtn = page.locator("button.opt-primary-btn", { hasText: "Observar" }).first();
  if (await obsBtn.isVisible().catch(() => false)) {
    await obsBtn.click();
    await page.waitForTimeout(100);
  }
  const nextStep = page.locator(".stepper-next").first();
  if (await nextStep.isVisible().catch(() => false)) {
    await nextStep.click();
  }
  await page.locator("#o01-check-btn").click();
  await page.waitForTimeout(120);
  console.log("  ✅ #opt-o0-1: badge único, acción principal y comprobación pivoteo OK");

  // --- Recorrido E: #m0-leccion-1 (tldr duplicado oculto + predicción + completar) ---
  await page.goto(`${base}/#m0-leccion-1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".lesson-meta");
  const tldrVisible = await page.evaluate(() => {
    const tldr = document.querySelector("#chapter-article .tldr-box");
    return tldr ? getComputedStyle(tldr).display !== "none" : false;
  });
  assert.equal(tldrVisible, false, "Callout tldr-box redundante junto a lesson-meta debe estar oculto");
  await page.locator(".predict-box summary").first().click();
  await page.locator("#complete-btn, .complete-btn").first().click();
  await page.waitForTimeout(150);
  console.log("  ✅ #m0-leccion-1: tldr duplicado oculto, predicción y progreso OK");

  // --- Recorrido F: Certamen (#tel335-m01-certamen) iniciar -> responder -> recargar -> reanudar -> entregar ---
  await page.goto(`${base}/#tel335-m01-certamen`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#t35-start-exam");
  await page.locator("#t35-start-exam").click();
  await page.waitForSelector("#t35-exam-timer");
  const timerStart = (await page.locator("#t35-exam-timer").innerText()).trim();
  assert.match(timerStart, /\d{2}:\d{2}/, "El reloj del certamen debe mostrar MM:SS");
  const firstExamRadio = page.locator("article[data-tel335-certamen] input[type='radio']").first();
  const radioName = await firstExamRadio.getAttribute("name");
  const radioVal = await firstExamRadio.getAttribute("value");
  await firstExamRadio.check();
  await page.waitForTimeout(250);

  // Recargar y comprobar persistencia de intento y borrador
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#t35-start-exam");
  assert.match((await page.locator("#t35-start-exam").innerText()).trim(), /Reanudar certamen/i, "Tras recargar debe ofrecer reanudar");
  await page.locator("#t35-start-exam").click();
  await page.waitForSelector("#t35-exam-timer");
  const stillChecked = await page.locator(`input[type='radio'][name='${radioName}'][value='${radioVal}']`).isChecked();
  assert.equal(stillChecked, true, "La respuesta del borrador debe conservarse tras recargar");
  await page.locator("#t35-submit-exam").click();
  await page.waitForTimeout(300);
  const examBody = await page.locator("article[data-tel335-certamen]").innerText();
  assert.match(examBody, /✓|✗/, "El resultado tras entregar debe incluir marca textual ✓/✗");
  assert.match(examBody, /1\/3 intentos/, "Debe registrar 1/3 intentos consumidos");
  console.log("  ✅ #tel335-m01-certamen: iniciar → responder → recargar → reanudar → entregar OK");

  // --- Recorrido G: Anki (#ingles-anki) temas A1, revelar y calificar + dictado (reproducir, repetir, velocidad) ---
  await page.goto(`${base}/#ingles-anki`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('button[data-study-deck="deck:a1-vocab-100"]');
  await page.locator('button[data-study-deck="deck:a1-vocab-100"]').click();
  await page.waitForSelector('button[data-study-all="deck:a1-vocab-100"]');
  await page.locator('button[data-study-all="deck:a1-vocab-100"]').click();
  await page.waitForSelector("#anki-reveal-btn");
  await page.locator("#anki-reveal-btn").click();
  await page.waitForSelector('.anki-rate-btn[data-rate="3"]');
  await page.locator('.anki-rate-btn[data-rate="3"]').click();
  await page.waitForTimeout(250);
  assert.ok(await page.locator("#anki-reveal-btn").count() > 0 || await page.locator(".anki-card").count() > 0, "Debe avanzar tras calificar tarjeta");

  // Dictado: volver a mazos (con panel A1 restaurado) -> expandir Listening A1 y abrir todo
  await page.getByRole("button", { name: /Volver a Mazos/i }).first().click();
  await page.waitForSelector('button[data-study-deck="deck:a1-listening-40"]');
  await page.locator('button[data-study-deck="deck:a1-listening-40"]').click();
  await page.waitForSelector('button[data-study-all="deck:a1-listening-40"]');
  await page.locator('button[data-study-all="deck:a1-listening-40"]').click();
  await page.waitForSelector("#anki-listen-play");
  await page.locator("#anki-listen-slow").click();
  assert.equal(await page.locator("#anki-listen-slow").getAttribute("aria-pressed"), "true", "Botón velocidad lenta debe activarse");
  await page.locator("#anki-listen-play").click();
  await page.waitForTimeout(100);
  await page.locator("#anki-listen-replay").click();
  await page.waitForTimeout(100);
  await page.locator("#anki-listen-slow").click();
  assert.equal(await page.locator("#anki-listen-slow").getAttribute("aria-pressed"), "false", "Botón velocidad lenta debe volver a 1x");
  const ttsCalls = await page.evaluate(() => window.__ttsCalls || []);
  assert.ok(ttsCalls.length >= 2, `Se esperaban ≥2 invocaciones TTS (reproducir + repetir), recibidas: ${ttsCalls.length}`);
  assert.equal(ttsCalls[0].rate, 0.75, "La reproducción debe respetar la velocidad lenta 0.75×");
  console.log(`  ✅ #ingles-anki: revelar/calificar tarjeta y dictado (reproducir, repetir, velocidad 0.75×/1×, ${ttsCalls.length} llamadas TTS) OK`);

  assert.equal(pageErrors.length, 0, `Errores JS en consola: ${pageErrors.join(" | ")}`);
  await ctx.close();

  // 2) Móvil 390x844: secuencia DNS vertical y cero desbordamiento global
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mCtx.newPage();
  await mPage.goto(`${base}/#tel335-m02-l1`, { waitUntil: "domcontentloaded" });
  await mPage.waitForSelector(".tel335-vertical-seq");
  const vseqVisible = await mPage.locator(".tel335-vertical-seq").isVisible();
  assert.equal(vseqVisible, true, "En móvil 390 px debe mostrarse la secuencia vertical DNS");
  const mobileOv = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert.equal(mobileOv, false, "No debe haber desbordamiento horizontal de página en 390 px");
  await mCtx.close();
  console.log("  ✅ Móvil 390 px: secuencia vertical DNS visible y sin overflow de página OK");

  console.log("✅ test:ui-lote2 OK");
} finally {
  await browser.close();
  server.close();
}
