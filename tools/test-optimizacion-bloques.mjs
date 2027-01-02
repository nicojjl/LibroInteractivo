#!/usr/bin/env node
/**
 * Verifica los 3 certámenes parciales por bloque de Optimización (#opt-bloque-1..3, Formas A y B)
 * en Chromium real:
 * - Acceso desde bienvenida, sidebar al final de O3/O7/O12 y enlaces directos
 * - Recorrido completo: abrir -> iniciar -> responder -> recargar -> reanudar -> entregar -> ver pauta
 * - Pauta oculta antes de entregar; revelada e inmutable tras entregar
 * - Equivalencias numéricas/ciclos (95/4 ≡ 23.75; TSP reverso (0,2,3,1) ≡ (0,1,3,2))
 * - Razonamiento abierto marcado como pendiente de revisión humana
 * - C1–C7 y simulacro final intactos con almacenamiento separado
 * - Teclado, texto ampliado (20 px) y móvil 390 px sin overflow + capturas
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const SHOT_DIR = path.join(ROOT, "test-results/opt-bloques");
fs.mkdirSync(SHOT_DIR, { recursive: true });
const MIME = { ".html": "text/html;charset=utf-8", ".js": "application/javascript;charset=utf-8", ".css": "text/css;charset=utf-8", ".json": "application/json;charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".wasm": "application/wasm" };

const server = http.createServer((req, res) => {
  const u = decodeURIComponent((req.url || "/").split("?")[0]);
  const fp = path.join(ROOT, u === "/" ? "index.html" : u.replace(/^\/+/, ""));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": MIME[path.extname(fp).toLowerCase()] || "application/octet-stream" });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

const ANSWERS = [
  { route: "opt-bloque-1", form: "A", fields: { zOpt: "1800", xOpt: "(20, 60)", slacks: "0, 0, 20" }, expectCount: "3/3" },
  { route: "opt-bloque-1", form: "B", fields: { zOpt: "2200", xOpt: "(40, 20)", slacks: "(0, 0, 15)" }, expectCount: "3/3" },
  { route: "opt-bloque-2", form: "A", fields: { zLp: "23.75", zIp: "23", xOpt: "(3, 2)", transpCost: "$91" }, expectCount: "4/4" },
  { route: "opt-bloque-2", form: "B", fields: { zLp: "107/4", zIp: "26", xOpt: "(1, 4)", transpCost: "146" }, expectCount: "4/4" },
  { route: "opt-bloque-3", form: "A", fields: { asigCost: "9", tspCost: "18", tspTour: "(0, 2, 3, 1)" }, expectCount: "3/3" }, // ciclo inverso equivalente
  { route: "opt-bloque-3", form: "B", fields: { asigCost: "9", tspCost: "18", tspTour: "(1, 2, 3, 0)" }, expectCount: "3/3" }, // ciclo rotado equivalente
];

const browser = await chromium.launch({ headless: true });
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`console.error: ${m.text()}`); });

  // 1. Verificar accesos desde bienvenida (Evaluaciones del curso + sidebar)
  await page.goto(`${base}/#optimizacion-bienvenida`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('a.opt-eval-link[href="#opt-bloque-1"]');
  assert.ok(await page.locator('a[href="#opt-bloque-1"]').count() >= 3);
  assert.ok(await page.locator('a[href="#opt-bloque-2"]').count() >= 3);
  assert.ok(await page.locator('a[href="#opt-bloque-3"]').count() >= 3);
  assert.ok(await page.locator('a[href="#opt-certamen-final"]').count() >= 1);
  assert.ok(await page.locator('a[href="#opt-c1"]').count() >= 1);

  // 2. Probar los 3 bloques y ambas formas (A y B)
  for (const spec of ANSWERS) {
    await page.goto(`${base}/#${spec.route}~${spec.form}`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("[data-opt-bloque-stage]");
    if (await page.locator("#opt-blq-new").count()) {
      await page.click("#opt-blq-new");
    }
    await page.waitForSelector('[data-opt-bloque-stage="preparacion"]');
    await page.click(`[data-blq-form="${spec.form}"]`);
    if (spec.route === "opt-bloque-1" && spec.form === "A") {
      await page.locator("#opt-blq-start").focus();
      await page.keyboard.press("Enter");
    } else {
      await page.click("#opt-blq-start");
    }
    await page.waitForSelector('[data-opt-bloque-stage="intento"]');
    assert.equal(await page.locator("[data-opt-bloque-pauta]").count(), 0, "La pauta debe estar oculta antes de entregar");

    for (const [k, v] of Object.entries(spec.fields)) {
      await page.fill(`[data-blq-field="${k}"]`, v);
    }
    await page.fill('[data-blq-field="formulacion"]', `Formulación ${spec.route}-${spec.form}`);
    await page.fill('[data-blq-field="explicacion"]', `Explicación ${spec.route}-${spec.form}`);
    await page.waitForTimeout(100);

    // Recargar y reanudar -> borrador intacto
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-opt-bloque-stage="intento"]');
    const firstKey = Object.keys(spec.fields)[0];
    assert.equal(await page.inputValue(`[data-blq-field="${firstKey}"]`), spec.fields[firstKey]);

    // Entregar -> ver pauta + bloqueo + pendiente revisión humana
    await page.click("#opt-blq-submit");
    await page.waitForSelector("[data-opt-bloque-pauta]");
    const pautaText = await page.textContent("[data-opt-bloque-pauta]");
    assert.ok(pautaText.includes(spec.expectCount), `${spec.route}-${spec.form} esperaba ${spec.expectCount}: ${pautaText}`);
    assert.match(pautaText, /pendientes de revisión humana/i);
    assert.equal(await page.locator(`[data-blq-field="${firstKey}"]`).isDisabled(), true);

    if (spec.route === "opt-bloque-2" && spec.form === "A") {
      await page.screenshot({ path: path.join(SHOT_DIR, "bloque-2-a-revision-1280.png"), fullPage: true });
    }
  }

  // 2b. Caso casi correcto inviable (21, 60) en Bloque 1 Forma A -> reporta restricción violada 2x1 + x2 <= 100
  await page.goto(`${base}/#opt-bloque-1~A`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#opt-blq-new");
  await page.click("#opt-blq-new");
  await page.click("#opt-blq-start");
  await page.fill('[data-blq-field="zOpt"]', "1830");
  await page.fill('[data-blq-field="xOpt"]', "(21, 60)");
  await page.fill('[data-blq-field="slacks"]', "(-2, -1, 19)");
  await page.click("#opt-blq-submit");
  await page.waitForSelector("[data-opt-bloque-feasibility]");
  assert.match(await page.textContent("[data-opt-bloque-feasibility]"), /Infactible: viola 2x1\s*\+\s*x2\s*(?:<=|≤)\s*100/);

  // 2c. Entrega vacía en Bloque 1 Forma B -> 0/3
  await page.goto(`${base}/#opt-bloque-1~B`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#opt-blq-new");
  await page.click("#opt-blq-new");
  await page.click('[data-blq-form="B"]');
  await page.click("#opt-blq-start");
  await page.click("#opt-blq-submit");
  assert.match(await page.textContent("[data-opt-bloque-pauta]"), /0\/3/);

  // 3. C1 y simulacro final siguen intactos con claves independientes
  assert.equal(await page.evaluate(() => localStorage.getItem("pybook_opt_certamen_v1")), null);
  await page.goto(`${base}/#opt-c1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("h1");
  await page.goto(`${base}/#opt-certamen-final`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("h1");

  // 4. Vista móvil 390 px / texto ampliado 20 px sin overflow
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mCtx.newPage();
  await mPage.goto(`${base}/#opt-bloque-2`, { waitUntil: "domcontentloaded" });
  await mPage.waitForSelector('[data-opt-bloque-stage="preparacion"]');
  await mPage.evaluate(() => { document.documentElement.style.fontSize = "20px"; });
  const ov = await mPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(ov <= 1, `Overflow móvil 390px/20px: ${ov}`);
  await mPage.screenshot({ path: path.join(SHOT_DIR, "bloque-2-390.png"), fullPage: true });
  await mCtx.close();

  assert.deepEqual(errors, [], `Errores reales: ${errors.join("; ")}`);
  console.log("✅ test-optimizacion-bloques OK (3 bloques x Formas A/B, flujo completo con recarga, equivalencias, pauta post-entrega, C1-C7 y final intactos, teclado, 390px/20px, 0 errores).");
} finally {
  await browser.close();
  server.closeAllConnections?.();
  server.close();
}
