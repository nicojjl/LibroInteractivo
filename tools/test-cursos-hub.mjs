#!/usr/bin/env node
/**
 * Pruebas unitarias + Chromium 390px para Linux y aviso de retiro de Electrónica digital.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIME = { ".html":"text/html; charset=utf-8", ".js":"application/javascript; charset=utf-8", ".mjs":"application/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".json":"application/json; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png", ".woff2":"font/woff2", ".wasm":"application/wasm" };
const startStatic = (root) => new Promise((res) => {
  const s = http.createServer((req, resp) => {
    const p = path.join(root, decodeURIComponent((req.url || "/").split("?")[0]).replace(/^\/$/, "/index.html"));
    if (!p.startsWith(root) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { resp.writeHead(404); resp.end(); return; }
    resp.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
    fs.createReadStream(p).pipe(resp);
  });
  s.listen(0, "127.0.0.1", () => res(s));
});

assert.equal(fs.existsSync(path.join(ROOT, "elec")), false, "elec/ debe haber sido retirado");

const cat = JSON.parse(fs.readFileSync(path.join(ROOT, "linux/data/catalog.json"), "utf8"));
const exs = JSON.parse(fs.readFileSync(path.join(ROOT, "linux/data/exams.json"), "utf8")).exams;
assert.equal(cat.modules.length, 6, "linux módulos");
const exSet = new Set(exs.map((e) => e.id));
assert.ok(exSet.has(cat.finalExamId), "linux examen final");
const keys = { a: 0, b: 0, c: 0 };
let tot = 0;
for (const m of cat.modules) {
  assert.ok(exSet.has(m.examId), `linux:${m.examId}`);
  const d = JSON.parse(fs.readFileSync(path.join(ROOT, m.dataFile), "utf8"));
  for (const l of d.lessons) for (const q of l.quiz || []) { tot++; keys[q.answer]++; }
}
console.log(`LINUX quiz: total=${tot}, keys=${JSON.stringify(keys)}`);

const { chromium } = await import("@playwright/test");
const srv = await startStatic(ROOT);
const baseUrl = `http://127.0.0.1:${srv.address().port}/index.html`;
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errors = [];
  const bad404 = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  page.on("response", (r) => { if (r.status() === 404) bad404.push(r.url()); });

  // Linux lección con pista
  await page.goto(`${baseUrl}#linux-m01-l2`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".hub-quiz");
  await page.locator(".hub-details summary").first().click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow linux");

  // Enlace antiguo de Electrónica digital -> aviso de curso retirado sin 404 ni errores
  await page.goto(`${baseUrl}#elec-m01-l1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".hub-hero h1");
  assert.match(await page.textContent(".hub-hero h1"), /Electrónica digital fue retirado/i);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow aviso elec");

  // Examen M01 Linux: no debe aprobar solo con alternativa; exige evidencia práctica y muestra rúbrica
  await page.goto(`${baseUrl}#linux-m01-examen`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-hub-practice-section="linux-m01-examen"]');
  assert.equal(await page.locator("[data-hub-rubric-check]").count(), 3, "Deben existir 3 criterios de rúbrica");
  await page.locator('.hub-quiz[data-hub-q] button[data-opt-id="a"]').click();
  await page.getByRole("button", { name: "Registrar resultado" }).click();
  assert.doesNotMatch(await page.textContent("#hub-exam-status"), /Aprobado/i, "No debe marcar Aprobado solo por alternativa");
  assert.match(await page.textContent("#hub-exam-mc-status"), /Alternativas: 1\/1/);
  await page.fill('[data-hub-evidence="linux-m01-examen"]', "chmod 640 /tmp/nexo-p1/.env.example\nls -l /tmp/nexo-p1/.env.example");
  await page.locator('[data-hub-rubric-check="r1"]').check();
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-hub-evidence="linux-m01-examen"]');
  assert.match(await page.inputValue('[data-hub-evidence="linux-m01-examen"]'), /chmod 640/, "Evidencia debe persistir");
  assert.equal(await page.locator('[data-hub-rubric-check="r1"]').isChecked(), true, "Rúbrica marcada debe persistir");
  await page.getByRole("button", { name: "Registrar resultado" }).click();
  assert.match(await page.textContent("#hub-exam-status"), /pendiente de revisión humana/i);
  assert.doesNotMatch(await page.textContent("#hub-exam-status"), /Aprobado/i);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow linux-m01-examen");

  // Incidentes y laboratorios Linux (3 incidentes + W1 + W3 + W4) con persistencia
  await page.goto(`${baseUrl}#linux-laboratorios`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-linux-incidents="practica"]');
  assert.equal(await page.locator("[data-linux-form]").count(), 3, "Deben mostrarse los 3 incidentes NexoAPI");
  assert.equal(await page.locator("[data-linux-lab-card]").count(), 3, "Deben mostrarse los 3 laboratorios Linux (W1, W3, W4)");
  await page.fill('[data-linux-note="forma-a"]', "EACCES por 0600 root:root; corregir a 640 root:nexo");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-linux-note="forma-a"]');
  assert.match(await page.inputValue('[data-linux-note="forma-a"]'), /640 root:nexo/, "Nota de incidente debe persistir");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow linux-laboratorios");

  assert.deepEqual(bad404, [], `Respuestas 404 inesperadas: ${bad404.join("\n")}`);
  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("✅ test-cursos-hub.mjs Chromium OK (Linux pista, enlace antiguo #elec-m01-l1 muestra aviso de retiro, 0 404, 390px sin overflow, 0 errores).");
} finally {
  if (browser) await browser.close();
  srv.close();
}
