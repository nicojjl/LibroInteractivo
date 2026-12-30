#!/usr/bin/env node
/**
 * Verifica el proyecto guiado "Reservas de equipos con SQLite" (#proy-reservas-sqlite)
 * en Chromium real contra el worker Pyodide local (donde sqlite3 es unvendored):
 * - Ubicación en sidebar: Python → Proyectos guiados → Intermedio
 * - Enlace al prerrequisito SQL básico (#db-m02-l1), aviso explícito de alcance y ZIP HTTP 200
 * - Paso 1: «Ver pista» y «Ver respuesta» explican qué garantiza la restricción frente a SELECT previo + prompt IA
 * - Ejecutar muestra honestamente el límite del runtime web + comando local verificable
 * - Solución válida en navegador -> 3/3 web en Pasó + sqlite3 en No ejecutado -> «No se pudo verificar» (sin nota falsa)
 * - Solución parcialmente correcta (PRAGMA foreign_keys = OFF) -> «Por corregir» + enlace paso-2
 * - Error de sintaxis -> «No se pudo verificar» + grupos restantes «No ejecutado»
 * - Ejecución cancelada (bucle infinito -> Cancelar) conservando borrador
 * - Persistencia tras ir a #db-m02-l1, volver y recargar
 * - Vista móvil 390 px / 20 px sin overflow + capturas + 0 errores reales
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const SHOT_DIR = path.join(ROOT, "test-results/proy-reservas-sqlite");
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

  await page.goto(`${baseUrl}#proy-reservas-sqlite`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".proy-hero h1");

  // 1. Sidebar + prerrequisito SQL + aviso explícito de alcance
  assert.match(await page.textContent(".proy-hero h1"), /Reservas de equipos con SQLite/);
  assert.match(await page.textContent(".proy-hero"), /vendor\/pyodide/);
  assert.ok(await page.locator('#nav-children-track-proyectos a[href="#proy-reservas-sqlite"]').count() >= 1);
  assert.ok(await page.locator('.proy-hero a[href="#db-m02-l1"]').count() >= 1);

  // 2. ZIP HTTP 200
  const zipResp = await page.request.get(`http://127.0.0.1:${port}/assets/proyectos/reservas-sqlite.zip`);
  assert.equal(zipResp.status(), 200);

  // 3. Paso 1: pista + respuesta explican restricción vs SELECT previo
  await page.locator("#det-paso-1 button", { hasText: "Ver pista" }).click();
  await page.locator("#det-paso-1 button", { hasText: "Ver respuesta" }).click();
  const paso1Text = await page.textContent("#det-paso-1");
  assert.match(paso1Text, /SELECT previo/i);
  assert.match(paso1Text, /Prompt de ayuda para copiar a una IA/i);

  // 4. Ejecutar reporta honestamente límite sqlite3 + comando local
  await page.click("#proy-btn-run");
  await page.waitForFunction(() => /sqlite3/.test(document.querySelector("#proy-stdout")?.textContent || ""), undefined, { timeout: 60000 });
  assert.match(await page.textContent("#proy-run-status"), /unittest discover/);

  // 5. Solución válida en navegador -> 3 Pasó + 1 No ejecutado (sqlite3) -> «No se pudo verificar»
  await page.click("#proy-btn-verify");
  await page.waitForFunction(() => /No se pudo verificar/.test(document.querySelector("#proy-verify-summary")?.textContent || ""), undefined, { timeout: 60000 });
  assert.equal(await page.locator("#proy-verify-body .proy-status-pass").count(), 3);
  assert.equal(await page.locator("#proy-verify-body .proy-status-skip").count(), 1);
  await page.screenshot({ path: path.join(SHOT_DIR, "reservas-alcance-1280.png"), fullPage: true });

  // 6. Solución parcialmente correcta (PRAGMA foreign_keys = OFF) -> «Por corregir» + enlace paso-2
  const validCode = await page.inputValue("#proy-editor");
  const partialCode = validCode.replace("PRAGMA foreign_keys = ON;", "PRAGMA foreign_keys = OFF;");
  await page.fill("#proy-editor", partialCode);
  await page.click("#proy-btn-verify");
  await page.waitForFunction(() => /Por corregir/.test(document.querySelector("#proy-verify-summary")?.textContent || ""), undefined, { timeout: 60000 });
  assert.match(await page.textContent("#proy-failing-detail"), /PRAGMA foreign_keys = ON/);
  assert.equal(await page.locator('#proy-failing-detail a[href="#paso-2"]').count(), 1);

  // 7. Error de sintaxis -> «No se pudo verificar» + 4 grupos en «No ejecutado»
  await page.fill("#proy-editor", "def conectar(\n");
  await page.click("#proy-btn-verify");
  await page.waitForFunction(() => /No se pudo verificar/.test(document.querySelector("#proy-verify-summary")?.textContent || ""), undefined, { timeout: 60000 });
  assert.equal(await page.locator("#proy-verify-body .proy-status-skip").count(), 4);

  // 8. Cancelación de bucle infinito conservando borrador
  const loopCode = "while True:\n    pass\n";
  await page.fill("#proy-editor", loopCode);
  await page.click("#proy-btn-run");
  await page.waitForTimeout(400);
  await page.click("#proy-btn-cancel");
  assert.match(await page.textContent("#proy-run-status"), /cancelada/i);
  assert.equal(await page.inputValue("#proy-editor"), loopCode);

  // 9. Persistencia tras navegar a #db-m02-l1, volver y recargar
  const draftMarker = validCode + "\n# guardado-reservas\n";
  await page.fill("#proy-editor", draftMarker);
  await page.fill("#proy-test-log", "Probé FK, UNIQUE, comillas y rollback en Python 3.12 local.");
  await page.fill("#proy-prediction", "Con turno AM/PM cambiará unicidad-ocupado.");
  await page.locator("#det-paso-4 summary").click();
  await page.waitForTimeout(150);
  await page.goto(`${baseUrl}#db-m02-l1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("h1");
  await page.goto(`${baseUrl}#proy-reservas-sqlite`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#proy-editor");
  assert.equal(await page.inputValue("#proy-editor"), draftMarker);
  assert.equal(await page.inputValue("#proy-test-log"), "Probé FK, UNIQUE, comillas y rollback en Python 3.12 local.");
  assert.equal(await page.inputValue("#proy-prediction"), "Con turno AM/PM cambiará unicidad-ocupado.");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#proy-editor");
  assert.equal(await page.inputValue("#proy-editor"), draftMarker);
  assert.equal(await page.getAttribute("#det-paso-4", "open"), "");

  // 10. Vista móvil 390 px / 20 px sin overflow horizontal
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mobileCtx.newPage();
  await mPage.goto(`${baseUrl}#proy-reservas-sqlite`, { waitUntil: "domcontentloaded" });
  await mPage.waitForSelector(".proy-hero h1");
  await mPage.evaluate(() => { document.documentElement.style.fontSize = "20px"; });
  const ov390 = await mPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(ov390 <= 1, `Overflow móvil 390px/20px: ${ov390}`);
  await mPage.screenshot({ path: path.join(SHOT_DIR, "reservas-390.png"), fullPage: true });
  await mobileCtx.close();

  const realErrors = errors.filter((e) => !/cancel|terminated|loading sqlite3|Failed to fetch/i.test(e));
  assert.deepEqual(realErrors, [], `Errores reales: ${realErrors.join("; ")}`);
  console.log("✅ test-proyecto-reservas-sqlite OK (sidebar, #db-m02-l1, ZIP 200, alcance sqlite3 honesto, 3/3 web + 1 skip, parcial FK OFF, sintaxis, cancelación, persistencia, 390px/20px, 0 errores reales).");
} finally {
  await browser.close();
  server.close();
}
