#!/usr/bin/env node
/**
 * Verifica Inglés W3:
 * - Valida las 3 tareas graduadas (A2, B1, B2) con ejemplo parcial ANTES del modelo completo
 * - Etiqueta feedback automático vs. revisión humana requerida
 * - Verifica en Chromium real que ingles/writing/index.html persiste borrador v1 al recargar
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
assert.equal(data.tasks.length, 3);
for (const t of data.tasks) {
  assert.ok(t.purpose && t.recipient && t.partialExample?.comments?.length >= 3 && t.fullModel);
  const pIdx = t.workflow.indexOf("partial_example_comments");
  const mIdx = t.workflow.indexOf("full_model");
  assert.ok(pIdx >= 0 && mIdx > pIdx, `${t.id}: ejemplo parcial debe mostrarse ANTES del modelo completo`);
}

// Comprobar persistencia de borrador al recargar en Chromium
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
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
  await page.goto(url, { waitUntil: "domcontentloaded" });
  await page.locator('button', { hasText: /Borrador v1/i }).first().click();
  const sampleDraft = "Hello, I would like to reschedule my Tuesday appointment to Thursday afternoon.";
  await page.locator("textarea").first().fill(sampleDraft);
  await page.waitForTimeout(150);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.locator('button', { hasText: /Borrador v1/i }).first().click();
  const restored = await page.locator("textarea").first().inputValue();
  assert.equal(restored, sampleDraft, "El borrador v1 debe conservarse al recargar");
  console.log("✅ test-writing-revision OK (3 tareas graduadas con ejemplo parcial antes del modelo, feedback auto vs humano y persistencia al recargar en Chromium).");
} finally {
  if (browser) await browser.close();
  srv.close();
}
