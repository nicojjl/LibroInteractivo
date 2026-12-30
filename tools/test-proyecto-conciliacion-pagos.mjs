#!/usr/bin/env node
/**
 * Verifica el proyecto guiado "Conciliación de pagos de un negocio" (#proy-conciliacion-pagos)
 * en Chromium real contra el worker Pyodide local (vendor/pyodide/):
 * - Ubicación en sidebar: Python → Proyectos guiados → Intermedio
 * - Enunciado y ejemplo público V01=-100 visibles sin abrir ayudas + ZIP HTTP 200
 * - Paso 2: «Ver pista» y «Ver respuesta» explican separar filas inválidas de diccionarios + prompt IA
 * - Ejecutar muestra informe JSON con V01 (-100), duplicado V04 y 2 inválidas
 * - Solución correcta -> «Proyecto aprobado» (6/6 Pasó)
 * - Solución parcialmente correcta (signo invertido mv - mp) -> «Por corregir» + enlace paso-4
 * - Error de sintaxis -> «No se pudo verificar» + grupos restantes «No ejecutado»
 * - Ejecución cancelada (bucle infinito -> Cancelar) conservando borrador
 * - Persistencia de borrador, paso activo, entregables y predicción tras ir a #m11-leccion-1, volver y recargar
 * - Vista móvil 390 px / 20 px sin overflow + capturas + 0 errores reales
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const SHOT_DIR = path.join(ROOT, "test-results/proy-conciliacion-pagos");
fs.mkdirSync(SHOT_DIR, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".zip": "application/zip",
  ".whl": "application/octet-stream",
};

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  const fp = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, ""));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(fp).toLowerCase()] || "application/octet-stream" });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const port = server.address().port;
const baseUrl = `http://127.0.0.1:${port}/index.html`;

const browser = await chromium.launch({ headless: true });
const errors = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`console.error: ${m.text()}`); });

  await page.goto(`${baseUrl}#proy-conciliacion-pagos`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".proy-hero h1");

  // 1. Sidebar + enunciado + ejemplo V01=-100 visibles
  assert.match(await page.textContent(".proy-hero h1"), /Conciliación de pagos de un negocio/);
  assert.match(await page.textContent(".proy-hero"), /-100/);
  assert.ok(await page.locator('#nav-children-track-proyectos a[href="#proy-conciliacion-pagos"]').count() >= 1);

  // 2. ZIP HTTP 200
  const zipResp = await page.request.get(`http://127.0.0.1:${port}/assets/proyectos/conciliacion-pagos.zip`);
  assert.equal(zipResp.status(), 200);

  // 3. Paso 2: pista + respuesta sobre separar filas inválidas
  await page.locator("#det-paso-2 summary").click();
  await page.locator("#det-paso-2 button", { hasText: "Ver pista" }).click();
  await page.locator("#det-paso-2 button", { hasText: "Ver respuesta" }).click();
  const paso2Text = await page.textContent("#det-paso-2");
  assert.match(paso2Text, /inválidas/i);
  assert.match(paso2Text, /Prompt de ayuda para copiar a una IA/i);

  // 4. Ejecutar muestra informe público JSON con V01 (-100) y V04 duplicado
  await page.click("#proy-btn-run");
  await page.waitForFunction(() => /"diferencia":\s*-100/.test(document.querySelector("#proy-stdout")?.textContent || ""), undefined, { timeout: 60000 });
  assert.match(await page.textContent("#proy-stdout"), /"V04"/);

  // 5. Solución correcta -> «Proyecto aprobado» (6/6 Pasó)
  await page.click("#proy-btn-verify");
  await page.waitForFunction(() => /Proyecto aprobado/.test(document.querySelector("#proy-verify-summary")?.textContent || ""), undefined, { timeout: 60000 });
  assert.equal(await page.locator("#proy-verify-body .proy-status-pass").count(), 6);
  await page.screenshot({ path: path.join(SHOT_DIR, "conciliacion-aprobado-1280.png"), fullPage: true });

  // 6. Solución parcialmente correcta (signo invertido mv - mp) -> «Por corregir» + enlace paso-4
  const validCode = await page.inputValue("#proy-editor");
  const partialCode = validCode.replace("mp - mv", "mv - mp");
  await page.fill("#proy-editor", partialCode);
  await page.click("#proy-btn-verify");
  await page.waitForFunction(() => /Por corregir/.test(document.querySelector("#proy-verify-summary")?.textContent || ""), undefined, { timeout: 60000 });
  assert.match(await page.textContent("#proy-failing-detail"), /Informe distinto|V01/);
  assert.equal(await page.locator('#proy-failing-detail a[href="#paso-4"]').count(), 1);

  // 7. Error de sintaxis -> «No se pudo verificar» + grupos restantes «No ejecutado»
  await page.fill("#proy-editor", "def leer_fuente_csv(\n");
  await page.click("#proy-btn-verify");
  await page.waitForFunction(() => /No se pudo verificar/.test(document.querySelector("#proy-verify-summary")?.textContent || ""), undefined, { timeout: 60000 });
  assert.ok((await page.locator("#proy-verify-body .proy-status-skip").count()) >= 5);

  // 8. Cancelación de bucle infinito conservando borrador
  const loopCode = "while True:\n    pass\n";
  await page.fill("#proy-editor", loopCode);
  await page.click("#proy-btn-run");
  await page.waitForTimeout(400);
  await page.click("#proy-btn-cancel");
  assert.match(await page.textContent("#proy-run-status"), /cancelada/i);
  assert.equal(await page.inputValue("#proy-editor"), loopCode);

  // 9. Persistencia tras navegar a #m11-leccion-1, volver y recargar
  const draftMarker = validCode + "\n# guardado-conciliacion\n";
  await page.fill("#proy-editor", draftMarker);
  await page.fill("#proy-test-log", "Probé V01 (-100), V04 duplicado y 20 filas sintéticas.");
  await page.fill("#proy-prediction", "Con tolerancia +-50 cambiará S12 en muestra sintética.");
  await page.waitForTimeout(150);
  await page.goto(`${baseUrl}#m11-leccion-1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("h1");
  await page.goto(`${baseUrl}#proy-conciliacion-pagos`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#proy-editor");
  assert.equal(await page.inputValue("#proy-editor"), draftMarker);
  assert.equal(await page.inputValue("#proy-test-log"), "Probé V01 (-100), V04 duplicado y 20 filas sintéticas.");
  assert.equal(await page.inputValue("#proy-prediction"), "Con tolerancia +-50 cambiará S12 en muestra sintética.");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#proy-editor");
  assert.equal(await page.inputValue("#proy-editor"), draftMarker);
  assert.equal(await page.getAttribute("#det-paso-2", "open"), "");

  // 10. Vista móvil 390 px / 20 px sin overflow horizontal
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mobileCtx.newPage();
  await mPage.goto(`${baseUrl}#proy-conciliacion-pagos`, { waitUntil: "domcontentloaded" });
  await mPage.waitForSelector(".proy-hero h1");
  await mPage.evaluate(() => { document.documentElement.style.fontSize = "20px"; });
  const ov390 = await mPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(ov390 <= 1, `Overflow móvil 390px/20px: ${ov390}`);
  await mPage.screenshot({ path: path.join(SHOT_DIR, "conciliacion-390.png"), fullPage: true });
  await mobileCtx.close();

  const realErrors = errors.filter((e) => !/cancel|terminated/i.test(e));
  assert.deepEqual(realErrors, [], `Errores reales: ${realErrors.join("; ")}`);
  console.log("✅ test-proyecto-conciliacion-pagos OK (sidebar, ZIP 200, V01=-100, duplicado V04, 6/6 aprobado, parcial, sintaxis, cancelación, persistencia, 390px/20px, 0 errores reales).");
} finally {
  await browser.close();
  server.close();
}
