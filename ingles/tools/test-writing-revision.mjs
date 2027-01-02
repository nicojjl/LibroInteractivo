#!/usr/bin/env node
/**
 * Verifica Inglés W3 + extensión A1–C2:
 * - Valida las 6 tareas graduadas (A1, A2, B1, B2, C1, C2) con ejemplo parcial ANTES del modelo completo
 * - Etiqueta feedback automático orientativo vs. revisión humana requerida y sin certificación oficial
 * - Verifica en Chromium real a 390 px: teclado, borrador v1, reescritura v2, comparación diff y recarga
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "ingles/data/writing-revision-graduada.json"), "utf8"));

assert.ok(/automátic/i.test(data.feedbackPolicy.autoFeedbackLabel));
assert.ok(/humana/i.test(data.feedbackPolicy.humanReviewRequired));
assert.ok(/no otorga certificación oficial/i.test(data.certificationBoundary || ""));
assert.equal(data.tasks.length, 6, "Deben existir las 6 tareas graduadas A1–C2");
assert.deepEqual(data.tasks.map((t) => t.level), ["A1", "A2", "B1", "B2", "C1", "C2"]);
for (const t of data.tasks) {
  assert.ok(t.purpose && t.recipient && t.partialExample?.comments?.length >= 3 && t.fullModel);
  assert.ok(Array.isArray(t.rubric) && t.rubric.length >= 3, `${t.id}: falta rúbrica`);
  const pIdx = t.workflow.indexOf("partial_example_comments");
  const r2Idx = t.workflow.indexOf("rewrite_v2");
  const mIdx = t.workflow.indexOf("full_model");
  assert.ok(pIdx >= 0 && r2Idx > pIdx && mIdx > r2Idx, `${t.id}: flujo debe incluir ejemplo parcial -> reescritura v2 -> modelo`);
}

// Comprobar teclado, borrador v1, reescritura v2, comparación diff y recarga a 390 px en Chromium
const MIME = { ".html":"text/html; charset=utf-8", ".js":"application/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".json":"application/json; charset=utf-8" };
const srv = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  const fp = path.join(ROOT, urlPath === "/" ? "ingles/writing/index.html" : urlPath);
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": MIME[path.extname(fp)] || "application/octet-stream" });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => srv.listen(0, "127.0.0.1", r));
const url = `http://127.0.0.1:${srv.address().port}/ingles/writing/index.html`;
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  await page.goto(url, { waitUntil: "domcontentloaded" });
  // Teclado: navegar y activar etapa Borrador v1
  const v1Btn = page.locator("button", { hasText: /Borrador v1/i }).first();
  await v1Btn.focus();
  await page.keyboard.press("Enter");
  const draftV1 = "Hello, I want to study at the library tomorrow.";
  await page.locator("textarea").first().fill(draftV1);

  // Reescritura v2 + comparación diff
  const v2Btn = page.locator("button", { hasText: /Reescritura v2/i }).first();
  await v2Btn.focus();
  await page.keyboard.press("Enter");
  const draftV2 = "Hello Sam, would you like to study at the library tomorrow at 4 p.m.?";
  await page.locator("textarea").first().fill(draftV2);

  await page.locator("button", { hasText: /Comparar versiones/i }).first().click();
  const bodyTxt = await page.textContent("#wc-app");
  assert.match(bodyTxt, /4 p\.m\./, "La comparación debe reflejar la mejora en v2");

  // Recarga conserva ambos borradores (v1 y v2)
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator("button", { hasText: /Borrador v1/i }).first().click();
  assert.equal(await page.locator("textarea").first().inputValue(), draftV1);
  await page.locator("button", { hasText: /Reescritura v2/i }).first().click();
  assert.equal(await page.locator("textarea").first().inputValue(), draftV2);

  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow en writing a 390px");
  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("✅ test-writing-revision OK (6 tareas A1–C2, v1+v2+comparación diff, teclado, recarga y 390px sin overflow).");
} finally {
  if (browser) await browser.close();
  srv.close();
}
