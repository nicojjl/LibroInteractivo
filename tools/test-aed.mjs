#!/usr/bin/env node
/**
 * Pruebas unitarias + contratos Python (7 evaluaciones con bordes) + Chromium para AED (aed/).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PYTHON_BIN } from "./python-bin.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIME = { ".html":"text/html; charset=utf-8", ".js":"application/javascript; charset=utf-8", ".mjs":"application/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".json":"application/json; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png", ".woff2":"font/woff2", ".wasm":"application/wasm", ".zip":"application/zip", ".whl":"application/octet-stream" };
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
const examsData = JSON.parse(fs.readFileSync(path.join(ROOT, "aed/data/exams.json"), "utf8"));
const exams = examsData.exams;
assert.equal(catalog.modules.length, 6);
assert.equal(exams.length, 7, "Deben existir 6 evaluaciones de módulo y 1 integradora");
const exIds = new Set(exams.map((e) => e.id));
assert.ok(exIds.has("aed-examen-final"));
const keys = { a: 0, b: 0, c: 0 };
let tot = 0;
for (const m of catalog.modules) {
  assert.ok(exIds.has(m.examId));
  const d = JSON.parse(fs.readFileSync(path.join(ROOT, m.dataFile), "utf8"));
  for (const l of d.lessons) for (const q of l.quiz || []) { tot++; keys[q.answer]++; }
}
for (const ex of exams) {
  assert.ok(ex.transferCase?.prompt, `Falta caso de transferencia en ${ex.id}`);
  assert.ok(Array.isArray(ex.rubricCriteria) && ex.rubricCriteria.length >= 4, `Falta rúbrica en ${ex.id}`);
  assert.ok(ex.codeContract?.cases?.length >= 3, `Faltan casos de contrato en ${ex.id}`);
  assert.ok(ex.codeContract.cases.some((c) => c.kind === "empty"), `${ex.id} debe incluir caso vacío`);
}
console.log(`AED quiz: total=${tot}, keys=${JSON.stringify(keys)}, exams=${exams.length} con contratos y transferencia.`);

// Ejecutar los 7 contratos Python reales (solución de referencia OK + solución errónea falla)
const referenceSolutions = {
  "aed-m01-examen": `
def count_pairs(n):
    if n <= 1:
        return 0
    return n * (n - 1) // 2
`,
  "aed-m02-examen": `
class ColaCircular:
    def __init__(self, cap=2):
        self._buf = [None] * max(1, cap)
        self._head = 0
        self._count = 0
    def _resize(self):
        new_buf = [None] * (len(self._buf) * 2)
        for i in range(self._count):
            new_buf[i] = self._buf[(self._head + i) % len(self._buf)]
        self._buf = new_buf
        self._head = 0
    def enqueue(self, item):
        if self._count == len(self._buf):
            self._resize()
        self._buf[(self._head + self._count) % len(self._buf)] = item
        self._count += 1
    def dequeue(self):
        if self._count == 0:
            raise IndexError("cola vacía")
        val = self._buf[self._head]
        self._buf[self._head] = None
        self._head = (self._head + 1) % len(self._buf)
        self._count -= 1
        return val
    def __len__(self):
        return self._count
`,
  "aed-m03-examen": `
class TablaHash:
    def __init__(self, cap=4):
        self._buckets = [[] for _ in range(max(1, cap))]
        self._len = 0
    def _idx(self, k):
        return hash(k) % len(self._buckets)
    def _resize(self):
        old = self._buckets
        self._buckets = [[] for _ in range(len(old) * 2)]
        for bucket in old:
            for k, v in bucket:
                self._buckets[self._idx(k)].append((k, v))
    def set(self, k, v):
        b = self._buckets[self._idx(k)]
        for i, (ek, _) in enumerate(b):
            if ek == k:
                b[i] = (k, v)
                return
        b.append((k, v))
        self._len += 1
        if self._len / len(self._buckets) > 0.75:
            self._resize()
    def get(self, k, default=None):
        for ek, ev in self._buckets[self._idx(k)]:
            if ek == k:
                return ev
        return default
    def __len__(self):
        return self._len
`,
  "aed-m04-examen": `
def busqueda_binaria(arr, target):
    lo, hi = 0, len(arr) - 1
    while lo <= hi:
        mid = (lo + hi) // 2
        if arr[mid] == target:
            return mid
        if arr[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
`,
  "aed-m05-examen": `
import heapq
def distancias_dijkstra(grafo, origen):
    dist = {origen: 0}
    pq = [(0, origen)]
    while pq:
        d, u = heapq.heappop(pq)
        if d > dist.get(u, float("inf")):
            continue
        for v, w in grafo.get(u, []):
            nd = d + w
            if nd < dist.get(v, float("inf")):
                dist[v] = nd
                heapq.heappush(pq, (nd, v))
    return dist
`,
  "aed-m06-examen": `
def cambio_dp(coins, target):
    if target == 0:
        return []
    if not coins or target < 0:
        return None
    INF = target + 1
    dp = [INF] * (target + 1)
    choice = [-1] * (target + 1)
    dp[0] = 0
    for s in range(1, target + 1):
        for c in coins:
            if c > 0 and c <= s and dp[s - c] + 1 < dp[s]:
                dp[s] = dp[s - c] + 1
                choice[s] = c
    if dp[target] >= INF:
        return None
    res = []
    cur = target
    while cur > 0:
        c = choice[cur]
        res.append(c)
        cur -= c
    return res
`,
  "aed-examen-final": `
def primer_par_suma(nums, target):
    seen = set()
    for x in nums:
        if target - x in seen:
            return (target - x, x)
        seen.add(x)
    return None

def tiene_ciclo(grafo):
    state = {}
    def dfs(u):
        state[u] = 1
        for v in grafo.get(u, []):
            st = state.get(v, 0)
            if st == 1:
                return True
            if st == 0 and dfs(v):
                return True
        state[u] = 2
        return False
    for node in list(grafo.keys()):
        if state.get(node, 0) == 0 and dfs(node):
            return True
    return False
`,
};

const wrongSolutions = {
  "aed-m01-examen": "def count_pairs(n): return n * n",
  "aed-m06-examen": `
def cambio_dp(coins, target):
    if target == 0: return []
    rem = target; res = []
    for c in sorted(coins, reverse=True):
        while c <= rem:
            res.append(c); rem -= c
    return res if rem == 0 else None
`,
  "aed-examen-final": "def primer_par_suma(nums, target): return None\ndef tiene_ciclo(grafo): return False",
};

const pyDriver = `
import json
exams = json.loads(${JSON.stringify(JSON.stringify(exams))})
refs = json.loads(${JSON.stringify(JSON.stringify(referenceSolutions))})
wrongs = json.loads(${JSON.stringify(JSON.stringify(wrongSolutions))})
for ex in exams:
    ns = {}
    exec(refs[ex['id']], ns)
    for c in ex['codeContract']['cases']:
        exec(c['check'], ns)
for eid, code in wrongs.items():
    ex = next(e for e in exams if e['id'] == eid)
    ns = {}
    exec(code, ns)
    failed = 0
    for c in ex['codeContract']['cases']:
        try:
            exec(c['check'], ns)
        except Exception:
            failed += 1
    assert failed >= 1, f"solucion erronea de {eid} no fallo ningun caso"
print(f"Python AED OK: {len(exams)}/7 contratos verificados (nominal+vacio+duplicados+ciclo) y {len(wrongs)}/3 erroneas rechazadas.")
`;
const pr = spawnSync(PYTHON_BIN, ["-X", "utf8", "-"], { input: pyDriver, encoding: "utf8" });
assert.equal(pr.status, 0, pr.error?.message || pr.stderr || pr.stdout);
console.log(pr.stdout.trim());

const { chromium } = await import("@playwright/test");
const srv = await startStatic(ROOT);
const baseUrl = `http://127.0.0.1:${srv.address().port}/index.html`;
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const page = await ctx.newPage();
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

  // Examen M01: ciclo completo de evaluación
  await page.goto(`${baseUrl}#aed-m01-examen`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-aed-dev-section="aed-m01-examen"]');
  assert.equal(await page.locator("[data-aed-task]").count(), 4, "Deben existir 4 áreas (traza, justificación, implementación, transferencia)");

  // 1. Solo alternativa correcta => jamás aprobado
  await page.locator('.aed-quiz-card[data-aed-q] button[data-opt-id="a"]').click();
  await page.getByRole("button", { name: "Registrar entrega" }).click();
  assert.doesNotMatch(await page.textContent("#aed-exam-status"), /Aprobado/i, "No debe aprobar solo con alternativa");
  assert.match(await page.textContent("#aed-exam-mc-status"), /Alternativas \(auto\): 1\/1/);

  // 2. Pegar texto trivial sin evidencia => jamás aprobado ni enviado a revisión
  await page.fill('[data-aed-task="trace"]', "ok ok listo");
  await page.fill('[data-aed-task="justification"]', "bien bien si");
  await page.fill('[data-aed-task="implementation"]', "nada");
  await page.fill('[data-aed-task="transfer"]', "no se");
  await page.getByRole("button", { name: "Registrar entrega" }).click();
  assert.match(await page.textContent("#aed-exam-submit-msg"), /evidencia/i);
  assert.doesNotMatch(await page.textContent("#aed-exam-status"), /En revisión|Aprobado/i);

  // 3. Ejecutar contrato vacío y luego erróneo vs correcto con Pyodide real en navegador
  await page.fill('[data-aed-task="implementation"]', "");
  await page.click('[data-aed-run-contract="aed-m01-examen"]');
  assert.match(await page.textContent('[data-aed-contract-results="aed-m01-examen"]'), /0\/5 casos superados/);

  await page.fill('[data-aed-task="implementation"]', "def count_pairs(n):\n    return n * n\n");
  await page.click('[data-aed-run-contract="aed-m01-examen"]');
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-aed-contract-results="aed-m01-examen"]');
    return el && !el.hidden && /Fallo/.test(el.textContent || "");
  }, { timeout: 35000 });
  const badContractText = await page.textContent('[data-aed-contract-results="aed-m01-examen"]');
  assert.match(badContractText, /✗ Fallo/, "Código erróneo debe fallar el contrato");

  await page.fill('[data-aed-task="implementation"]', "def count_pairs(n):\n    return 0 if n <= 1 else n * (n - 1) // 2\n");
  await page.click('[data-aed-run-contract="aed-m01-examen"]');
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-aed-contract-results="aed-m01-examen"]');
    return el && !el.hidden && /5\/5 casos superados/.test(el.textContent || "");
  }, { timeout: 20000 });

  // 4. Completar entrega #1, recargar, exportar JSON
  await page.fill('[data-aed-task="trace"]', "n=1: 0 comparaciones; n=4: 6 comparaciones; n=8: 28 comparaciones.");
  await page.fill('[data-aed-task="justification"]', "c1=3, c2=10, n0=1 demuestran Θ(n²); en n=20 el overhead oculta el crecimiento.");
  await page.fill('[data-aed-task="transfer"]', "Usar set para detectar SKUs duplicados en O(n) tiempo y O(n) espacio; falla si se mide solo n=20.");
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-aed-task="trace"]');
  assert.match(await page.inputValue('[data-aed-task="trace"]'), /n=4: 6/);
  assert.match(await page.textContent("#aed-exam-contract-status"), /5\/5/);

  await page.getByRole("button", { name: "Registrar entrega" }).click();
  assert.match(await page.textContent("#aed-exam-status"), /pendiente de revisión humana/i);
  assert.doesNotMatch(await page.textContent("#aed-exam-status"), /Aprobado/i);

  await page.locator('[data-aed-export-btn]').first().click();
  const exportedRaw = await page.inputValue('[data-aed-export-json="aed-m01-examen"]');
  const exported = JSON.parse(exportedRaw);
  assert.equal(exported.schema, "pybook_aed_submission_v1");
  assert.equal(exported.attemptNumber, 1);
  assert.equal(exported.codeResults.filter((r) => r.ok).length, 5);

  // 5. Cargar rúbrica con puntaje bajo => Requiere nueva entrega (persiste al recargar)
  const failingReview = {
    schema: "pybook_aed_review_v1",
    examId: "aed-m01-examen",
    attemptId: exported.attemptId,
    reviewer: "Docente Prueba (declarado)",
    notes: "Falta justificar caso n=0 en la traza y detallar espacio en el peor caso.",
    scores: { trace: 2, justification: 2, transfer: 2 },
  };
  await page.fill('[data-aed-review-input="aed-m01-examen"]', JSON.stringify(failingReview));
  await page.click('[data-aed-apply-review="aed-m01-examen"]');
  assert.match(await page.textContent("#aed-exam-status"), /Requiere nueva entrega/i);
  assert.doesNotMatch(await page.textContent("#aed-exam-status"), /Aprobado/i);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#aed-exam-status");
  assert.match(await page.textContent("#aed-exam-status"), /Requiere nueva entrega/i);

  // 6. Segunda entrega: conservar historial revisado de intento #1 y aprobar intento #2 con rúbrica válida
  await page.getByRole("button", { name: /Nueva entrega/ }).click();
  await page.locator('.aed-quiz-card[data-aed-q] button[data-opt-id="a"]').click();
  await page.fill('[data-aed-task="trace"]', "n=0: 0; n=1: 0; n=4: 6; n=8: 28 comparaciones verificadas paso a paso.");
  await page.fill('[data-aed-task="justification"]', "Para n>=1, 3n^2 <= 3n^2+5n+2 <= 10n^2 => c1=3, c2=10, n0=1. En n=20 domina intérprete.");
  await page.fill('[data-aed-task="implementation"]', "def count_pairs(n):\n    return 0 if n <= 1 else n * (n - 1) // 2\n");
  await page.click('[data-aed-run-contract="aed-m01-examen"]');
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-aed-contract-results="aed-m01-examen"]');
    return el && !el.hidden && /5\/5 casos superados/.test(el.textContent || "");
  }, { timeout: 20000 });
  await page.fill('[data-aed-task="transfer"]', "Con set en una pasada: O(n) tiempo promedio, O(n) espacio extra; considerar colisiones adversariales.");
  await page.getByRole("button", { name: "Registrar entrega" }).click();
  assert.equal(await page.locator("[data-aed-attempt]").count(), 2, "Deben coexistir intento #1 y #2 en historial");
  await page.locator('[data-aed-export-btn]').first().click();
  const exported2 = JSON.parse(await page.inputValue('[data-aed-export-json="aed-m01-examen"]'));
  assert.equal(exported2.attemptNumber, 2);

  const passingReview = {
    schema: "pybook_aed_review_v1",
    examId: "aed-m01-examen",
    attemptId: exported2.attemptId,
    reviewer: "Docente Prueba (declarado)",
    notes: "Traza completa, cotas verificadas y elección de estructura bien justificada.",
    scores: { trace: 18, justification: 14, transfer: 14 },
  };
  await page.fill('[data-aed-review-input="aed-m01-examen"]', JSON.stringify(passingReview));
  await page.click('[data-aed-apply-review="aed-m01-examen"]');
  assert.match(await page.textContent("#aed-exam-status"), /Revisado · Aprobado/i);
  assert.match(await page.textContent(`[data-aed-attempt="${exported2.attemptId}"]`), /Identidad declarada/i);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#aed-exam-status");
  assert.match(await page.textContent("#aed-exam-status"), /Revisado · Aprobado/i);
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

  // Verificar examen M05 (grafo con ciclo) accesible y sin overflow
  await page.goto(`${baseUrl}#aed-m05-examen`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-aed-run-contract="aed-m05-examen"]');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow en #aed-m05-examen a 390px");

  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("✅ test-aed.mjs Chromium OK (7 contratos Python, evidencia, Pyodide real, exportación, revisión fallida/aprobada, 2da entrega, recarga, 390px sin overflow, 0 errores).");
} finally {
  if (browser) await browser.close();
  srv.close();
}
