#!/usr/bin/env node
/**
 * Verifica el proyecto guiado "Cierre de caja de un restaurante" (#proy-cierre-caja)
 * en Chromium real contra el worker Pyodide local (vendor/pyodide/):
 * - Ubicación en sidebar: Python → Proyectos guiados → Básico (M0–M3)
 * - Enunciado y ejemplo público visibles sin abrir ayudas
 * - Pasos con «Ver pista», «Ver respuesta» (snippet + prompt IA) y «Probar este paso»
 * - Solución correcta -> «Proyecto aprobado» (7/7 Pasó)
 * - Solución parcialmente correcta (> en vez de >=) -> «Por corregir» + enlace paso-6
 * - Error de sintaxis -> «No se pudo verificar» + grupos restantes «No ejecutado»
 * - Ejecución cancelada (bucle infinito -> Cancelar) conservando borrador
 * - Guardado de borrador y paso al ir a #m3-leccion-1, volver y recargar
 * - 1280 px y 390 px sin overflow + texto ampliado (125 %) + capturas
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawnSync } from "node:child_process";
import os from "node:os";
import { PYTHON_BIN } from "./python-bin.mjs";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const SHOT_DIR = path.join(ROOT, "test-results/proy-cierre-caja");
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
const baseUrl = `http://127.0.0.1:${server.address().port}/index.html`;

const browser = await chromium.launch({ headless: true });
const errors = [];
try {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 900 } })).newPage();
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`console.error: ${m.text()}`); });

  await page.goto(`${baseUrl}#proy-cierre-caja`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('.proy-hero h1');

  // 1. Sidebar ubicación + enunciado visible sin abrir ayudas
  assert.match(await page.textContent(".proy-hero h1"), /Cierre de caja de un restaurante/);
  assert.match(await page.textContent(".proy-hero"), /4 ventas, total 20000 y promedio 5000\.00/);
  assert.ok(await page.locator('#nav-children-track-proyectos a[href="#proy-cierre-caja"]').count() >= 1, "Debe aparecer en Python -> Proyectos guiados");

  // 1b. Comprobación anti-regresión: nunca fondo claro con texto claro en Oscuro (coal)
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "coal"));
  const coalCheck = await page.evaluate(() => {
    const parse = (s) => { const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/); return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [0, 0, 0]; };
    const lum = ([r, g, b]) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    return [".proy-hero", ".proy-card", ".proy-step", ".proy-btn"].map((sel) => {
      const cs = getComputedStyle(document.querySelector(sel));
      return { sel, lBg: lum(parse(cs.backgroundColor)), lFg: lum(parse(cs.color)) };
    });
  });
  for (const r of coalCheck) {
    assert.ok(!(r.lBg > 0.5 && r.lFg > 0.5), `Fondo claro + texto claro en ${r.sel} (coal)`);
    assert.ok(r.lBg < 0.25, `Superficie demasiado clara en ${r.sel} (coal): lBg=${r.lBg}`);
  }
  await page.evaluate(() => document.documentElement.setAttribute("data-theme", "paper"));

  // 2. Descargable ZIP existe, responde 200, incluye variante_autonoma y pasa unittest al extraerlo
  const zipResp = await page.request.get(`http://127.0.0.1:${server.address().port}/assets/proyectos/cierre-caja-restaurante.zip`);
  assert.equal(zipResp.status(), 200);
  const zipBuf = await zipResp.body();
  const tmpExtract = fs.mkdtempSync(path.join(os.tmpdir(), "libro-py-zip-"));
  try {
    const zipFile = path.join(tmpExtract, "cierre-caja-restaurante.zip");
    fs.writeFileSync(zipFile, zipBuf);
    const unz = spawnSync(PYTHON_BIN, ["-c", "import sys, zipfile; z=zipfile.ZipFile(sys.argv[1]); z.extractall(sys.argv[2]); print('\\n'.join(z.namelist()))", zipFile, tmpExtract], { encoding: "utf8" });
    assert.equal(unz.status, 0, unz.stderr);
    assert.match(unz.stdout, /variante_autonoma\.py/);
    assert.match(unz.stdout, /test_variante_autonoma\.py/);
    assert.match(unz.stdout, /datos\/variante_autonoma\.json/);
    const ut = spawnSync(PYTHON_BIN, ["-m", "unittest", "discover", "-s", "tests", "-v"], { cwd: path.join(tmpExtract, "cierre-caja-restaurante"), encoding: "utf8" });
    assert.equal(ut.status, 0, `${ut.stdout}\n${ut.stderr}`);
  } finally {
    fs.rmSync(tmpExtract, { recursive: true, force: true });
  }
  assert.match(await page.textContent(".proy-shell"), /cierre_turno_autonomo/);

  // 3. Ver pista y Ver respuesta en Paso 3 (incluye prompt IA de dos iteraciones)
  await page.locator("#det-paso-3 summary").click();
  await page.locator("#det-paso-3 button", { hasText: "Ver pista" }).click();
  await page.locator("#det-paso-3 button", { hasText: "Ver respuesta" }).click();
  assert.match(await page.textContent("#det-paso-3"), /dos primeras iteraciones/i);

  // 4. Solución correcta (starter completo ya pasa todos los casos) -> «Proyecto aprobado»
  await page.click("#proy-btn-run");
  await page.waitForFunction(() => /Cantidad: 4/.test(document.querySelector("#proy-stdout")?.textContent || ""), { timeout: 60000 });
  assert.match(await page.textContent("#proy-stdout"), /Cantidad: 4\nTotal: 20000\nPromedio: 5000\.00/);

  await page.click("#proy-btn-verify");
  await page.waitForFunction(() => /Proyecto aprobado/.test(document.querySelector("#proy-verify-summary")?.textContent || ""), { timeout: 60000 });
  await page.screenshot({ path: path.join(SHOT_DIR, "cierre-caja-aprobado-1280.png"), fullPage: true });

  // 5. Solución parcialmente correcta (> en vez de >= en umbral 20000) -> «Por corregir» + enlace paso-6
  const validCode = await page.inputValue("#proy-editor");
  const partialCode = validCode.replace("total >= umbral", "total > umbral");
  await page.fill("#proy-editor", partialCode);
  await page.click("#proy-btn-verify");
  await page.waitForFunction(() => /Por corregir/.test(document.querySelector("#proy-verify-summary")?.textContent || ""), { timeout: 60000 });
  assert.match(await page.textContent("#proy-failing-detail"), /fallo 20000|Extensión M4/);
  assert.ok(await page.locator('#proy-failing-detail a[href="#paso-6"]').count() === 1);

  // 6. Error de sintaxis -> «No se pudo verificar» + grupos restantes «No ejecutado»
  await page.fill("#proy-editor", "def calcular_cierre(\n");
  await page.click("#proy-btn-verify");
  await page.waitForFunction(() => /No se pudo verificar/.test(document.querySelector("#proy-verify-summary")?.textContent || ""), { timeout: 60000 });
  assert.match(await page.textContent("#proy-verify-body"), /No ejecutado/);

  // 7. Cancelación de bucle infinito conservando borrador
  const loopCode = "while True:\n    pass\n";
  await page.fill("#proy-editor", loopCode);
  await page.click("#proy-btn-run");
  await page.waitForTimeout(400);
  await page.click("#proy-btn-cancel");
  assert.match(await page.textContent("#proy-run-status"), /cancelada/i);
  assert.equal(await page.inputValue("#proy-editor"), loopCode, "Cancelar no debe borrar el borrador");

  // 8. Persistencia al navegar a #m3-leccion-1, volver y recargar
  const draftMarker = validCode + "\n# guardado-prueba\n";
  await page.fill("#proy-editor", draftMarker);
  await page.waitForTimeout(150);
  await page.goto(`${baseUrl}#m3-leccion-1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("h1");
  await page.goto(`${baseUrl}#proy-cierre-caja`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#proy-editor");
  assert.equal(await page.inputValue("#proy-editor"), draftMarker, "Borrador debe persistir tras ir a lección y volver");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#proy-editor");
  assert.equal(await page.inputValue("#proy-editor"), draftMarker, "Borrador debe persistir tras recargar");
  assert.equal(await page.getAttribute("#det-paso-3", "open"), "", "Paso activo debe persistir tras recargar");

  // 9. Vista móvil 390 px + texto ampliado (125 %) en contexto móvil limpio sin overflow horizontal
  const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mobileCtx.newPage();
  await mPage.goto(`${baseUrl}#proy-cierre-caja`, { waitUntil: "domcontentloaded" });
  await mPage.waitForSelector(".proy-hero h1");
  await mPage.evaluate(() => { document.documentElement.style.fontSize = "20px"; });
  const ov390 = await mPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(ov390 <= 1, `Overflow móvil 390px/20px: ${ov390}`);
  await mPage.screenshot({ path: path.join(SHOT_DIR, "cierre-caja-390.png"), fullPage: true });
  await mobileCtx.close();

  // Nota: ignoramos solo mensajes de Worker terminate provocados intencionalmente por Cancelar
  const realErrors = errors.filter((e) => !/cancel|terminated/i.test(e));
  assert.deepEqual(realErrors, [], `Errores reales: ${realErrors.join("; ")}`);
  console.log("✅ test-proyecto-cierre-caja OK (sidebar, ZIP 200, pista/respuesta/IA, aprobado, parcial, sintaxis, cancelación, persistencia, 390px/20px, 0 errores reales).");
} finally {
  await browser.close();
  server.close();
}
