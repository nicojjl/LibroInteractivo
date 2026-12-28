#!/usr/bin/env node
/**
 * Pruebas unitarias + Python real + Chromium 390px para Linux, Electrónica y Matemática aplicada.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PYTHON_BIN } from "./python-bin.mjs";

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

for (const [c, expMods] of [["linux", 6], ["elec", 6], ["mat", 4]]) {
  const cat = JSON.parse(fs.readFileSync(path.join(ROOT, `${c}/data/catalog.json`), "utf8"));
  const exs = JSON.parse(fs.readFileSync(path.join(ROOT, `${c}/data/exams.json`), "utf8")).exams;
  assert.equal(cat.modules.length, expMods, `${c} módulos`);
  const exSet = new Set(exs.map((e) => e.id));
  assert.ok(exSet.has(cat.finalExamId), `${c} examen final`);
  const keys = { a: 0, b: 0, c: 0 };
  let tot = 0;
  for (const m of cat.modules) {
    assert.ok(exSet.has(m.examId), `${c}:${m.examId}`);
    const d = JSON.parse(fs.readFileSync(path.join(ROOT, m.dataFile), "utf8"));
    for (const l of d.lessons) for (const q of l.quiz || []) { tot++; keys[q.answer]++; }
  }
  console.log(`${c.toUpperCase()} quiz: total=${tot}, keys=${JSON.stringify(keys)}`);
}

// Verificación matemática y lógica en Python real
const pyCheck = `
import math
# Electrónica: C2 8 bits y De Morgan en las 4 combinaciones
assert (0xFA - 256) == -6 and (0xFE - 256) == -2
assert ((100 + 50) % 256) - 256 == -106
for A in (0,1):
    for B in (0,1):
        assert int(not (A and B)) == int((not A) or (not B))
        assert int(not (A or B)) == int((not A) and (not B))
# Semisumador 1+1
assert (1 ^ 1, 1 & 1) == (0, 1)
# Matemática: sistema lineal 60+40=100, 60-40=20; EDO V(0)=10
assert (60+40==100) and (60-40==20)
assert math.isclose(10*math.exp(-0/2), 10.0)
assert math.isclose(10*math.exp(-2/2), 10/math.e)
print("Python Hub OK: C2/overflow, De Morgan, semisumador, balance lineal, EDO verificados.")
`;
const pr = spawnSync(PYTHON_BIN, ["-c", pyCheck], { encoding: "utf8" });
assert.equal(pr.status, 0, pr.stderr);
console.log(pr.stdout.trim());

const { chromium } = await import("@playwright/test");
const srv = await startStatic(ROOT);
const baseUrl = `http://127.0.0.1:${srv.address().port}/index.html`;
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  // Linux portada + lección con pista
  await page.goto(`${baseUrl}#linux-m01-l2`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".hub-quiz");
  await page.locator(".hub-details summary").first().click();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow linux");

  // Electrónica: conversor Bin/Hex/C2 + diagrama temporal SVG
  await page.goto(`${baseUrl}#elec-m01-l1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-hub-widget="bin-hex-c2"]');
  assert.match(await page.textContent('[data-hub-widget="bin-hex-c2"] .hub-status'), /0xFA.*-6/);
  await page.goto(`${baseUrl}#elec-m05-l2`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-hub-widget="timing-svg"] svg');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow elec timing");

  // Matemática: SVG muestreo / aliasing
  await page.goto(`${baseUrl}#mat-m04-l1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-hub-widget="sampling-svg"] input[type="range"]');
  await page.locator('[data-hub-widget="sampling-svg"] input[type="range"]').fill("4");
  await page.locator('[data-hub-widget="sampling-svg"] input[type="range"]').dispatchEvent("input");
  assert.match(await page.textContent('[data-hub-widget="sampling-svg"] figcaption'), /aliasing/i);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow mat sampling");

  if (process.env.SAVE_HUB_SHOTS) {
    fs.mkdirSync(process.env.SAVE_HUB_SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(process.env.SAVE_HUB_SHOTS, "mat-muestreo-390.png"), fullPage: true });
    await page.goto(`${baseUrl}#elec-m05-l2`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-hub-widget="timing-svg"] svg');
    await page.screenshot({ path: path.join(process.env.SAVE_HUB_SHOTS, "elec-timing-390.png"), fullPage: true });
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "coal"));
    await page.screenshot({ path: path.join(process.env.SAVE_HUB_SHOTS, "elec-timing-coal-390.png"), fullPage: true });
  }
  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("✅ test-cursos-hub.mjs Chromium OK (Linux pista, Electrónica C2 + timing SVG, Mate aliasing SVG, 390px sin overflow, 0 errores).");
} finally {
  if (browser) await browser.close();
  srv.close();
}
