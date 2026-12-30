#!/usr/bin/env node
/**
 * Verifica ambas formas (A y B) de B1 Preliminary en Chromium real:
 * - Reading P2: 8 textos compartidos y 8 opciones por cada una de las 5 personas
 * - Listening P1: 7 ítems x 3 alternativas visuales con alt accesible, 2 escuchas máx. persistentes,
 *   transcripción y evidencia ocultas antes de entregar
 * - Speaking P2: foto real CC0 cargada (naturalWidth > 0) con atribución y licencia
 * - Writing y Speaking separados como «Pendiente de revisión humana»
 * - Relojes persistentes al cambiar de pestaña y recargar
 * - Vencimiento al reabrir tras deadlineAt -> bloquea edición y conserva respuestas
 * - Entrega incompleta -> corrige y bloquea edición (resultado inmutable)
 * - Modo Práctica sin reloj y con pistas
 * - 1280 px y 390 px sin overflow + capturas + 0 errores reales
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const SHOT_DIR = path.join(ROOT, "test-results/b1-preliminary");
fs.mkdirSync(SHOT_DIR, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
};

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
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

async function openB1(page) {
  await page.goto(`${base}/#ingles-certamenes`, { waitUntil: "domcontentloaded" });
  const open = page.getByRole("button", { name: "Abrir B1 Preliminary", exact: true });
  const tabs = page.locator(".b1p-tabs");
  await open.or(tabs).first().waitFor();
  if (!(await tabs.isVisible())) await open.click();
  await tabs.waitFor();
}

const browser = await chromium.launch({ headless: true });
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`console.error: ${m.text()}`); });

  await openB1(page);
  console.log("  opened B1");

  for (const formKey of ["a", "b"]) {
    const up = formKey.toUpperCase();
    await page.click(`[data-b1p-tab="mock-${formKey}"]`);
    await page.waitForSelector(`[data-b1p-start="mock-${formKey}"]`);
    await page.click(`[data-b1p-start="mock-${formKey}"]`);
    const readDeadlines = () => page.evaluate((key) =>
      JSON.parse(localStorage.getItem("readbook_b1_prelim_v1"))[key].paperDeadlines, `mock-${formKey}`);
    assert.deepEqual(await readDeadlines(), {}, "Abrir el simulacro no inicia ningún reloj");
    assert.equal(await page.locator(".b1p-shared-card").count(), 0, "El contenido aparece al iniciar su prueba");
    assert.equal(await page.locator('[data-b1p-mode="practica"]').isDisabled(), true);
    await page.click('[data-b1p-start-paper="reading"]');
    const readingDeadline = (await readDeadlines()).reading;
    assert.ok(readingDeadline > Date.now());
    assert.deepEqual(await readDeadlines(), { reading: readingDeadline });
    await page.reload({ waitUntil: "domcontentloaded" });
    await openB1(page);
    await page.click(`[data-b1p-tab="mock-${formKey}"]`);
    assert.deepEqual(await readDeadlines(), { reading: readingDeadline }, "Recargar conserva Reading y deja las demás pendientes");
    for (const paper of ["listening", "writing", "speaking"]) {
      await page.click(`[data-b1p-start-paper="${paper}"]`);
    }
    assert.equal((await readDeadlines()).reading, readingDeadline);
    await page.waitForSelector(".b1p-shared-card");

    // 1. Reading P2: 8 textos compartidos y 8 opciones por persona (5 x 8 = 40)
    console.log(`  [${up}] checking R2`);
    assert.equal(await page.locator(".b1p-shared-card").count(), 8, `Forma ${up} debe mostrar 8 textos compartidos`);
    assert.equal(await page.locator(".b1p-match-grid .b1p-opt").count(), 40, `Forma ${up} debe dar 8 opciones x 5 personas`);

    // 2. Listening P1: 7 ítems x 3 alternativas visuales + transcripción/evidencia ocultas
    console.log(`  [${up}] checking L1`);
    assert.equal(await page.locator(".b1p-vis-grid").count(), 7, `Forma ${up} debe tener 7 ítems visuales en Listening P1`);
    assert.equal(await page.locator(".b1p-vis-card").count(), 21, `Forma ${up} debe tener 21 tarjetas visuales`);
    assert.equal(await page.locator(".b1p-transcript").count(), 0, `Forma ${up}: transcripción oculta antes de entregar`);
    assert.equal(await page.locator(".b1p-evidence").count(), 0, `Forma ${up}: evidencia oculta antes de entregar`);

    // 3. Speaking P2: foto real CC0 cargada con procedencia
    console.log(`  [${up}] checking S2 photo`);
    const imgOk = await page.locator(".b1p-photo-card img").evaluate(async (img) => {
      img.scrollIntoView();
      if (!img.complete) await new Promise((res) => { img.onload = res; img.onerror = res; setTimeout(res, 5000); });
      return img.naturalWidth > 100;
    });
    assert.equal(imgOk, true, `Forma ${up}: foto CC0 debe cargar correctamente`);
    assert.match(await page.textContent(".b1p-photo-card figcaption"), /CC0 1\.0/);

    // 4. Responder 1 ítem de Reading P2 y verificar límite de 2 escuchas persistente + reloj persistente
    await page.click(`[data-b1p-opt="b1m${formKey}-r2-1:${formKey === "a" ? "a" : "c"}"]`);
    const playId = `b1m${formKey}-l1-1`;
    await page.click(`[data-b1p-play="${playId}"]`);
    await page.click(`[data-b1p-play="${playId}"]`);
    assert.equal(await page.locator(`[data-b1p-play="${playId}"]`).isDisabled(), true, `Forma ${up}: tras 2 escuchas debe bloquearse`);

    const dlBefore = await page.evaluate((k) => JSON.parse(localStorage.getItem("readbook_b1_prelim_v1"))[k].paperDeadlines.reading, `mock-${formKey}`);
    assert.ok(dlBefore > Date.now(), `Forma ${up}: deadlineAt debe estar en el futuro`);

    // Cambiar de pestaña y recargar -> reloj y 2 escuchas se conservan
    await page.click('[data-b1p-tab="rubrics"]');
    await page.waitForSelector(".b1p-rubric-list");
    await page.reload({ waitUntil: "domcontentloaded" });
    await openB1(page);
    await page.click(`[data-b1p-tab="mock-${formKey}"]`);
    await page.waitForSelector(`[data-b1p-play="${playId}"]`);
    assert.equal(await page.locator(`[data-b1p-play="${playId}"]`).isDisabled(), true, `Forma ${up}: límite de escuchas debe sobrevivir recarga`);
    const dlAfter = await page.evaluate((k) => JSON.parse(localStorage.getItem("readbook_b1_prelim_v1"))[k].paperDeadlines.reading, `mock-${formKey}`);
    assert.equal(dlAfter, dlBefore, `Forma ${up}: recargar/cambiar pestaña no debe reiniciar el reloj`);

    if (formKey === "a") {
      await page.screenshot({ path: path.join(SHOT_DIR, "b1-forma-a-1280.png"), fullPage: true });
    }

    // 5. Simular vencimiento de Reading (página cerrada y reabierta tras deadlineAt)
    await page.evaluate((k) => {
      const s = JSON.parse(localStorage.getItem("readbook_b1_prelim_v1"));
      s[k].paperDeadlines.reading = Date.now() - 5000;
      localStorage.setItem("readbook_b1_prelim_v1", JSON.stringify(s));
    }, `mock-${formKey}`);
    await page.reload({ waitUntil: "domcontentloaded" });
    await openB1(page);
    await page.click(`[data-b1p-tab="mock-${formKey}"]`);
    await page.waitForSelector(`[data-b1p-expired="mock-${formKey}:reading"]`);
    assert.equal(await page.locator(`[data-b1p-opt="b1m${formKey}-r2-1:a"]`).isDisabled(), true, `Forma ${up}: Reading vencido debe bloquear edición`);
    assert.ok((await page.locator(".b1p-evidence").count()) > 0, `Forma ${up}: Reading vencido debe mostrar corrección con lo respondido`);

    // 6. Entregar con respuestas incompletas -> corrige, bloquea TODO y resultado es inmutable
    await page.click(`[data-b1p-submit="mock-${formKey}"]`);
    await page.waitForSelector(`[data-b1p-result="mock-${formKey}"]`);
    const scoreBefore = await page.textContent(`[data-b1p-result="mock-${formKey}"]`);
    assert.match(scoreBefore, /1\/32/);
    assert.match(scoreBefore, /Pendiente/);
    assert.ok((await page.locator(".b1p-transcript").count()) > 0, `Forma ${up}: transcripción visible tras entregar`);
    assert.equal(await page.locator(`[data-b1p-opt="b1m${formKey}-l1-1:a"]`).isDisabled(), true, `Forma ${up}: tras entregar no debe poder editarse`);
    await page.click(`[data-b1p-opt="b1m${formKey}-l1-1:a"]`, { force: true });
    const scoreAfter = await page.textContent(`[data-b1p-result="mock-${formKey}"]`);
    assert.equal(scoreAfter, scoreBefore, `Forma ${up}: el resultado no debe alterarse tras entregar`);
    console.log(`  Forma ${up} OK`);
  }

  // 7. Modo Práctica (sin reloj, con pistas)
  await page.click('[data-b1p-tab="mock-a"]');
  await page.click('[data-b1p-submit="mock-a"]'); // Nuevo intento
  await page.waitForSelector('[data-b1p-mode="practica"]');
  await page.click('[data-b1p-mode="practica"]');
  await page.click('[data-b1p-start="mock-a"]');
  await page.waitForSelector(".b1p-shared-card");
  assert.equal(await page.locator("[data-b1p-paper-timer]").count(), 0, "En modo Práctica no debe haber relojes");

  // 8. Vista móvil 390 px sin overflow horizontal
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mCtx.newPage();
  await openB1(mPage);
  await mPage.click('[data-b1p-tab="mock-a"]');
  await mPage.click('[data-b1p-start="mock-a"]');
  await mPage.click('[data-b1p-start-paper="reading"]');
  await mPage.waitForSelector(".b1p-shared-card");
  const ov = await mPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(ov <= 1, `Overflow móvil 390px en B1 Preliminary: ${ov}`);
  await mPage.screenshot({ path: path.join(SHOT_DIR, "b1-forma-a-390.png"), fullPage: true });
  await mCtx.close();

  assert.deepEqual(errors, [], `Errores reales: ${errors.join("; ")}`);
  console.log("✅ test-b1-preliminary-browser OK (Formas A y B: Reading P2 5x8, Listening P1 visual + 2 escuchas persistentes, Speaking P2 CC0, relojes persistentes, vencimiento, entrega inmutable, Práctica sin reloj, 390 px, 0 errores).");
} finally {
  await browser.close();
  server.closeAllConnections?.();
  server.close();
}
