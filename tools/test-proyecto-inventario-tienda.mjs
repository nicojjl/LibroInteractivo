#!/usr/bin/env node
/**
 * Verifica el proyecto guiado "Inventario de una tienda" (#proy-inventario-tienda)
 * en Chromium real contra el worker Pyodide local (vendor/pyodide/):
 * - Regresión del despachador: ir de #proy-cierre-caja -> #proy-inventario-tienda
 * - Ubicación en sidebar: Python → Proyectos guiados → Básico (M4–M6)
 * - Enunciado y ejemplos públicos visibles sin abrir ayudas + ZIP HTTP 200
 * - Paso 4: «Ver pista» y «Ver respuesta» (condición de venta + momento de mutación + prompt IA)
 * - Ejecutar con entradas de menú (#proy-stdin) -> salida con RECHAZ, TAZA: 3, VASO: 3
 * - Solución correcta -> «Proyecto aprobado» (8/8 Pasó)
 * - Solución parcialmente correcta (cantidad >= stock_actual) -> «Por corregir» + enlace paso-4
 * - Error de sintaxis -> «No se pudo verificar» + grupos restantes «No ejecutado»
 * - Ejecución cancelada (bucle infinito -> Cancelar) conservando borrador
 * - Persistencia de borrador, stdin, paso activo, entregables y predicción tras ir a #m5-leccion-1, volver y recargar
 * - Teclado, 1280 px y 390 px / 20 px sin overflow + capturas
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const SHOT_DIR = path.join(ROOT, "test-results/proy-inventario-tienda");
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

  // 0. Comprobar transición desde #proy-cierre-caja hacia #proy-inventario-tienda
  await page.goto(`${baseUrl}#proy-cierre-caja`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".proy-hero h1");
  assert.match(await page.textContent(".proy-hero h1"), /Cierre de caja de un restaurante/);

  await page.goto(`${baseUrl}#proy-inventario-tienda`, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => /Inventario de una tienda/.test(document.querySelector(".proy-hero h1")?.textContent || ""));

  // 1. Sidebar ubicación + enunciado visible sin abrir ayudas
  assert.match(await page.textContent(".proy-hero"), /TAZA=5.*VASO=0/);
  assert.ok(await page.locator('#nav-children-track-proyectos a[href="#proy-inventario-tienda"]').count() >= 1, "Debe aparecer en Python -> Proyectos guiados");

  // 2. ZIP HTTP 200
  const zipResp = await page.request.get(`http://127.0.0.1:${port}/assets/proyectos/inventario-tienda.zip`);
  assert.equal(zipResp.status(), 200);

  // 3. Paso 4 con teclado (Enter en summary) + Ver pista + Ver respuesta
  await page.locator("#det-paso-4 summary").focus();
  await page.keyboard.press("Enter");
  await page.locator("#det-paso-4 button", { hasText: "Ver pista" }).click();
  await page.locator("#det-paso-4 button", { hasText: "Ver respuesta" }).click();
  const paso4Text = await page.textContent("#det-paso-4");
  assert.match(paso4Text, /condici[oó]n que autoriza/i);
  assert.match(paso4Text, /modificarse el stock|Mutar SOLO/i);
  assert.match(paso4Text, /Prompt de ayuda para copiar a una IA/i);

  // 4. Ejecutar con entradas de menú (#proy-stdin)
  await page.click("#proy-btn-run");
  await page.waitForFunction(() => /TAZA:\s*3/.test(document.querySelector("#proy-stdout")?.textContent || ""), { timeout: 60000 });
  const runOut = await page.textContent("#proy-stdout");
  assert.match(runOut.toUpperCase(), /RECHAZ/);
  assert.match(runOut, /TAZA:\s*3/);
  assert.match(runOut, /VASO:\s*3/);

  // 5. Solución correcta -> «Proyecto aprobado» (8/8 Pasó)
  await page.click("#proy-btn-verify");
  await page.waitForFunction(() => /Proyecto aprobado/.test(document.querySelector("#proy-verify-summary")?.textContent || ""), { timeout: 60000 });
  const passCount = await page.locator("#proy-verify-body .proy-status-pass").count();
  assert.equal(passCount, 8, `Esperaba 8 criterios en Pasó, obtuve ${passCount}`);
  await page.screenshot({ path: path.join(SHOT_DIR, "inventario-aprobado-1280.png"), fullPage: true });

  // 6. Solución parcialmente correcta (cantidad >= stock_actual impide venta exacta) -> «Por corregir» + enlace paso-4
  const validCode = await page.inputValue("#proy-editor");
  const partialCode = validCode.replace("cantidad > stock_actual", "cantidad >= stock_actual");
  await page.fill("#proy-editor", partialCode);
  await page.click("#proy-btn-verify");
  await page.waitForFunction(() => /Por corregir/.test(document.querySelector("#proy-verify-summary")?.textContent || ""), { timeout: 60000 });
  assert.match(await page.textContent("#proy-failing-detail"), /exacta/i);
  assert.equal(await page.locator('#proy-failing-detail a[href="#paso-4"]').count(), 1);

  // 7. Error de sintaxis -> «No se pudo verificar» + grupos restantes en «No ejecutado»
  await page.fill("#proy-editor", "def vender_stock(\n");
  await page.click("#proy-btn-verify");
  await page.waitForFunction(() => /No se pudo verificar/.test(document.querySelector("#proy-verify-summary")?.textContent || ""), { timeout: 60000 });
  assert.ok((await page.locator("#proy-verify-body .proy-status-skip").count()) >= 7);

  // 8. Cancelación de bucle infinito conservando borrador
  const loopCode = "while True:\n    pass\n";
  await page.fill("#proy-editor", loopCode);
  await page.click("#proy-btn-run");
  await page.waitForTimeout(400);
  await page.click("#proy-btn-cancel");
  assert.match(await page.textContent("#proy-run-status"), /cancelada/i);
  assert.equal(await page.inputValue("#proy-editor"), loopCode, "Cancelar no debe borrar el borrador");

  // 9. Persistencia de borrador, stdin, entregables y paso activo tras ir a #m5-leccion-1, volver y recargar
  const draftMarker = validCode + "\n# guardado-inventario\n";
  const stdinMarker = "1\nTAZA\n4";
  await page.fill("#proy-editor", draftMarker);
  await page.fill("#proy-stdin", stdinMarker);
  await page.fill("#proy-test-log", "Probé TAZA 5->3->rechaza 4.");
  await page.fill("#proy-prediction", "Fallará sku-inexistente al ingresar PLATO.");
  await page.waitForTimeout(150);
  await page.goto(`${baseUrl}#m5-leccion-1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("h1");
  await page.goto(`${baseUrl}#proy-inventario-tienda`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#proy-editor");
  assert.equal(await page.inputValue("#proy-editor"), draftMarker);
  assert.equal(await page.inputValue("#proy-stdin"), stdinMarker);
  assert.equal(await page.inputValue("#proy-test-log"), "Probé TAZA 5->3->rechaza 4.");
  assert.equal(await page.inputValue("#proy-prediction"), "Fallará sku-inexistente al ingresar PLATO.");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#proy-editor");
  assert.equal(await page.inputValue("#proy-editor"), draftMarker);
  assert.equal(await page.getAttribute("#det-paso-4", "open"), "");

  // 10. Vista móvil 390 px / texto ampliado 20 px sin overflow horizontal
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mobileCtx.newPage();
  await mPage.goto(`${baseUrl}#proy-inventario-tienda`, { waitUntil: "domcontentloaded" });
  await mPage.waitForSelector(".proy-hero h1");
  await mPage.evaluate(() => { document.documentElement.style.fontSize = "20px"; });
  const ov390 = await mPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(ov390 <= 1, `Overflow móvil 390px/20px: ${ov390}`);
  await mPage.screenshot({ path: path.join(SHOT_DIR, "inventario-390.png"), fullPage: true });
  await mobileCtx.close();

  const realErrors = errors.filter((e) => !/cancel|terminated/i.test(e));
  assert.deepEqual(realErrors, [], `Errores reales: ${realErrors.join("; ")}`);
  console.log("✅ test-proyecto-inventario-tienda OK (transición, sidebar, ZIP 200, teclado, stdin, 8/8 aprobado, parcial, sintaxis, cancelación, persistencia, 390px/20px, 0 errores reales).");
} finally {
  await browser.close();
  server.close();
}
