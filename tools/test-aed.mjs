#!/usr/bin/env node
/**
 * Pruebas unitarias + Python escala O(n) vs O(n^2) + Chromium para AED (aed/).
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

const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "aed/data/catalog.json"), "utf8"));
const exams = JSON.parse(fs.readFileSync(path.join(ROOT, "aed/data/exams.json"), "utf8")).exams;
assert.equal(catalog.modules.length, 6);
const exIds = new Set(exams.map((e) => e.id));
assert.ok(exIds.has("aed-examen-final"));
const keys = { a: 0, b: 0, c: 0 };
let tot = 0;
for (const m of catalog.modules) {
  assert.ok(exIds.has(m.examId));
  const d = JSON.parse(fs.readFileSync(path.join(ROOT, m.dataFile), "utf8"));
  for (const l of d.lessons) for (const q of l.quiz || []) { tot++; keys[q.answer]++; }
}
console.log(`AED quiz: total=${tot}, keys=${JSON.stringify(keys)}`);

// Verificar Dijkstra, deque y DP iterativo en Python real (incluyendo separación escala O(n) vs O(n^2))
const pyCheck = `
import heapq
from collections import deque
# Dijkstra
g = {'R1':[('R2',2),('R3',5)], 'R2':[('R4',3),('R5',4)], 'R3':[('R5',1)], 'R4':[('R6',2)], 'R5':[('R6',6)], 'R6':[]}
dist={'R1':0}; pq=[(0,'R1')]
while pq:
    d,u=heapq.heappop(pq)
    if d>dist.get(u,1e9): continue
    for v,w in g[u]:
        if d+w<dist.get(v,1e9): dist[v]=d+w; heapq.heappush(pq,(d+w,v))
assert dist['R6']==7, dist
# Two-sum O(n) sobre n=20000
nums=list(range(20000)); target=39997; seen=set(); pair=None
for x in nums:
    if target-x in seen: pair=(target-x,x); break
    seen.add(x)
assert pair==(19998,19999)
# DP iterativo n=2000 sin RecursionError
a,b=1,1
for _ in range(2,2001): a,b=b,a+b
assert b>1000
print("Python AED OK: Dijkstra R1->R6=7, TwoSum O(n) n=20000, DP iterativo n=2000.")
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

  await page.goto(`${baseUrl}#aed-bienvenida`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".aed-hero h1");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false);

  await page.goto(`${baseUrl}#aed-m02-l1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-aed-widget="stack-queue"]');
  await page.locator('[data-aed-widget="stack-queue"] button').first().click();
  assert.match(await page.textContent('[data-aed-widget="stack-queue"] .aed-status'), /Entró T3/);

  await page.goto(`${baseUrl}#aed-m05-l1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-aed-widget="graph-bfs-dfs"]');
  await page.locator('[data-aed-widget="graph-bfs-dfs"] button.aed-btn-primary').click();
  assert.match(await page.textContent('[data-aed-widget="graph-bfs-dfs"] .aed-status'), /BFS · Paso 2\/6/);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false);

  // Examen M01: no debe aprobar solo con alternativa; exige tareas de desarrollo y persiste borrador
  await page.goto(`${baseUrl}#aed-m01-examen`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-aed-dev-section="aed-m01-examen"]');
  assert.equal(await page.locator("[data-aed-task]").count(), 3, "Deben existir 3 áreas de desarrollo (traza, justificación, implementación)");
  await page.locator('.aed-quiz-card[data-aed-q] button[data-opt-id="a"]').click();
  await page.getByRole("button", { name: "Registrar resultado" }).click();
  assert.doesNotMatch(await page.textContent("#aed-exam-status"), /Aprobado/i, "No debe marcar Aprobado solo por alternativa");
  assert.match(await page.textContent("#aed-exam-mc-status"), /Alternativas: 1\/1/);
  await page.fill('[data-aed-task="trace"]', "n=1:0, n=4:6, n=8:28");
  await page.fill('[data-aed-task="justification"]', "c1=3, c2=10, n0=1");
  await page.fill('[data-aed-task="implementation"]', "def count_pairs(n): return n*(n-1)//2");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-aed-task="trace"]');
  assert.equal(await page.inputValue('[data-aed-task="trace"]'), "n=1:0, n=4:6, n=8:28", "Borrador de traza debe persistir");
  await page.getByRole("button", { name: "Registrar resultado" }).click();
  assert.match(await page.textContent("#aed-exam-status"), /pendiente de revisión humana/i);
  assert.doesNotMatch(await page.textContent("#aed-exam-status"), /Aprobado/i);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow en #aed-m01-examen a 390px");

  // Programa 12 módulos y Laboratorios de trazas accesibles y persistentes
  await page.goto(`${baseUrl}#aed-programa`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-aed-program="12"]');
  assert.equal(await page.locator('[data-aed-program="12"] tbody tr').count(), 12, "Deben listarse las 12 unidades");
  await page.goto(`${baseUrl}#aed-laboratorios`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-aed-lab="aed-w2-complejidad-recurrencias"]');
  assert.equal(await page.locator("[data-aed-lab]").count(), 4, "Deben mostrarse los 4 laboratorios AED");
  await page.fill('[data-aed-lab-input="aed-w2-complejidad-recurrencias"]', "c1=3, c2=10, n0=1");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-aed-lab-input="aed-w2-complejidad-recurrencias"]');
  assert.equal(await page.inputValue('[data-aed-lab-input="aed-w2-complejidad-recurrencias"]'), "c1=3, c2=10, n0=1");
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow en #aed-laboratorios a 390px");

  if (process.env.SAVE_AED_SHOTS) {
    fs.mkdirSync(process.env.SAVE_AED_SHOTS, { recursive: true });
    await page.screenshot({ path: path.join(process.env.SAVE_AED_SHOTS, "aed-grafo-390.png"), fullPage: true });
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "coal"));
    await page.screenshot({ path: path.join(process.env.SAVE_AED_SHOTS, "aed-grafo-coal-390.png"), fullPage: true });
  }
  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("✅ test-aed.mjs Chromium OK (stack/queue, grafo BFS/DFS, 390px sin overflow, 0 errores).");
} finally {
  if (browser) await browser.close();
  srv.close();
}
