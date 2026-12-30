#!/usr/bin/env node
/**
 * Pruebas unitarias + SQLite real + Chromium del curso Bases de datos (db/).
 * Uso:
 *   node tools/test-db.mjs --unit
 *   node tools/test-db.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PYTHON_BIN } from "./python-bin.mjs";

const MIME = { ".html":"text/html; charset=utf-8", ".js":"application/javascript; charset=utf-8", ".mjs":"application/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".json":"application/json; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png", ".woff2":"font/woff2", ".wasm":"application/wasm" };
function startStaticServer(root) {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      let filePath = path.join(root, urlPath === "/" ? "index.html" : urlPath);
      if (!filePath.startsWith(root) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404); res.end("Not found"); return;
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
      fs.createReadStream(filePath).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const UNIT_ONLY = process.argv.includes("--unit");

function loadJson(rel) {
  return JSON.parse(fs.readFileSync(path.join(ROOT, rel), "utf8"));
}

// 1. Validar estructura, claves de quiz y sesgo de longitud
const catalog = loadJson("db/data/catalog.json");
const scenarios = loadJson("db/data/scenarios.json");
const examsData = loadJson("db/data/exams.json");

assert.equal(catalog.welcomeId, "db-bienvenida");
assert.equal(catalog.labId, "db-laboratorio");
assert.equal(catalog.modules.length, 10, "Se esperan 10 módulos en Bases de datos.");

const examIds = new Set(examsData.exams.map((e) => e.id));
assert.ok(examIds.has("db-examen-final"), "Falta db-examen-final.");

const keyCounts = { a: 0, b: 0, c: 0 };
let uniqueLongest = 0;
let totalQuiz = 0;

for (const mod of catalog.modules) {
  assert.ok(examIds.has(mod.examId), `Falta examen ${mod.examId}`);
  const data = loadJson(mod.dataFile);
  assert.equal(data.lessons.length, mod.lessons.length);
  for (const lesson of data.lessons) {
    assert.ok(lesson.sections.length >= 1, `${lesson.id} sin secciones`);
    for (const q of lesson.quiz || []) {
      totalQuiz++;
      keyCounts[q.answer] = (keyCounts[q.answer] || 0) + 1;
      const lens = q.options.map((o) => ({ id: o.id, len: o.text.length }));
      const maxLen = Math.max(...lens.map((x) => x.len));
      const longest = lens.filter((x) => x.len === maxLen);
      if (longest.length === 1 && longest[0].id === q.answer) uniqueLongest++;
    }
  }
}

console.log(`BD quiz: total=${totalQuiz}, keys=${JSON.stringify(keyCounts)}, uniqueLongest=${uniqueLongest}/${totalQuiz} (${((uniqueLongest / totalQuiz) * 100).toFixed(1)}%)`);
for (const [k, v] of Object.entries(keyCounts)) {
  assert.ok(v / totalQuiz <= 0.45, `Clave '${k}' concentrada (${v}/${totalQuiz})`);
}
assert.ok(uniqueLongest / totalQuiz <= 0.5, `Sesgo de longitud excesivo: ${uniqueLongest}/${totalQuiz}`);

// 2. Validar TODOS los escenarios y exámenes en SQLite real (Python sqlite3)
const pyScript = `
import json, sqlite3, sys

scenarios = json.load(open("db/data/scenarios.json", encoding="utf-8"))["scenarios"]
for sc in scenarios:
    conn = sqlite3.connect(":memory:", isolation_level=None)
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.executescript(sc["setupSql"])
    conn.execute("PRAGMA foreign_keys = ON;")
    for stmt in [s.strip() for s in sc["defaultSql"].split(";") if s.strip()]:
        cur = conn.execute(stmt)
        if cur.description:
            cur.fetchall()
    conn.close()

exams = json.load(open("db/data/exams.json", encoding="utf-8"))["exams"]
def norm(rows, ordered):
    out = [tuple(round(v,4) if isinstance(v,float) else v for v in r) for r in rows]
    if not ordered:
        out.sort(key=lambda r: tuple("" if x is None else str(x) for x in r))
    return out

def exec_last(setup, sql):
    conn = sqlite3.connect(":memory:", isolation_level=None)
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.executescript(setup)
    conn.execute("PRAGMA foreign_keys = ON;")
    last = None
    for stmt in [s.strip() for s in sql.split(";") if s.strip()]:
        cur = conn.execute(stmt)
        if cur.description:
            last = ([d[0] for d in cur.description], cur.fetchall())
    conn.close()
    return last

for ex in exams:
    for t in ex["tasks"]:
        if t.get("expectConstraintError"):
            for ds in (ex["primaryDataset"], ex["alternateDataset"]):
                try:
                    exec_last(ds, t["referenceSql"])
                    raise AssertionError(f"{ex['id']}:{t['id']} debió fallar con IntegrityError")
                except sqlite3.IntegrityError:
                    pass
        else:
            rp = exec_last(ex["primaryDataset"], t["referenceSql"])
            ra = exec_last(ex["alternateDataset"], t["referenceSql"])
            assert rp and len(rp[1]) > 0, f"{ex['id']}:{t['id']} sin filas en primary"
            assert ra and len(ra[1]) > 0, f"{ex['id']}:{t['id']} sin filas en alternate"
            assert norm(rp[1], t.get("orderMatters")) != norm(ra[1], t.get("orderMatters")), f"{ex['id']}:{t['id']} datasets idénticos"

# Comprobar que una respuesta fija (hardcoded) pasa primary pero FALLA alternate en m01
fixed = "SELECT 'EL-1' AS sku, 'Taladro' AS nombre, 'Eléctricas' AS categoria UNION ALL SELECT 'EL-2','Esmeril','Eléctricas' UNION ALL SELECT 'MD-1','Multímetro','Medición'"
m01 = [e for e in exams if e["id"] == "db-m01-examen"][0]
ref_p = exec_last(m01["primaryDataset"], m01["tasks"][0]["referenceSql"])
ref_a = exec_last(m01["alternateDataset"], m01["tasks"][0]["referenceSql"])
fix_p = exec_last(m01["primaryDataset"], fixed)
fix_a = exec_last(m01["alternateDataset"], fixed)
assert norm(fix_p[1], True) == norm(ref_p[1], True), "Respuesta fija debería coincidir con primary"
assert norm(fix_a[1], True) != norm(ref_a[1], True), "Respuesta fija NO debe coincidir con alternate"
print(f"SQLite real OK: {len(scenarios)} escenarios, {len(exams)} exámenes (primary+alternate + anti-hardcode).")
`;

const pyRes = spawnSync(PYTHON_BIN, ["-c", pyScript], { cwd: ROOT, encoding: "utf8" });
assert.equal(pyRes.status, 0, `Fallo validación SQLite:\n${pyRes.stderr}\n${pyRes.stdout}`);
console.log(pyRes.stdout.trim());

if (UNIT_ONLY) process.exit(0);

// 3. Prueba Chromium (390px + flujo real + persistencia aislada)
const { chromium } = await import("@playwright/test");
const srv = await startStaticServer(ROOT);
const port = srv.address().port;
const baseUrl = `http://127.0.0.1:${port}/index.html`;
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  // Portada BD + ER SVG
  await page.goto(`${baseUrl}#db-bienvenida`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".db-hero h1");
  assert.match(await page.textContent(".db-hero h1"), /Bases de datos/);
  assert.ok(await page.locator(".db-figure svg").count() >= 1, "Falta diagrama ER en portada BD");
  let overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert.equal(overflow, false, "Overflow horizontal en #db-bienvenida a 390px");

  // Lección + quiz + completar + recarga (selecciona por texto correcto, independiente del barajado)
  const m01q = loadJson("db/data/modules/m01.json").lessons[0].quiz[0];
  const ansText = m01q.options.find((o) => o.id === m01q.answer).text;
  await page.goto(`${baseUrl}#db-m01-l1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".db-quiz-card");
  await page.locator(".db-quiz-card").first().locator(".db-quiz-opt", { hasText: ansText }).click();
  assert.match(await page.locator(".db-quiz-card").first().locator(".db-feedback").textContent(), /✓ Correcto/);
  await page.locator(".db-nav-footer button.db-btn-primary").click();
  await page.waitForFunction(() => JSON.parse(localStorage.getItem("pybook_db_progress_v1") || "[]").includes("db-m01-l1"));

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector(".db-nav-footer button.db-btn-primary");
  assert.match(await page.locator(".db-nav-footer button.db-btn-primary").textContent(), /Completada ✓/);

  // Laboratorio SQLite global retirado por decisión de producto (no debe reintroducirse #db-sql-editor)
  await page.goto(`${baseUrl}#db-laboratorio`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("h1");
  assert.match(await page.textContent("main"), /laboratorio en navegador fue retirado/i);
  assert.equal(await page.locator("#db-sql-editor").count(), 0, "No debe reintroducirse el laboratorio global retirado");
  overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert.equal(overflow, false, "Overflow horizontal en #db-laboratorio a 390px");
  // Verificar que el progreso de la lección completada sigue intacto al visitar la ruta retirada
  const persisted = await page.evaluate(() => JSON.parse(localStorage.getItem("pybook_db_progress_v1") || "[]"));
  assert.ok(persisted.includes("db-m01-l1"), "El progreso guardado debe conservarse tras visitar #db-laboratorio");
  // Capturas 390px si se solicita
  if (process.env.SAVE_DB_SHOTS) {
    fs.mkdirSync(process.env.SAVE_DB_SHOTS, { recursive: true });
    await page.goto(`${baseUrl}#db-bienvenida`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".db-hero h1");
    await page.screenshot({ path: path.join(process.env.SAVE_DB_SHOTS, "db-bienvenida-390.png"), fullPage: true });
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "coal"));
    await page.screenshot({ path: path.join(process.env.SAVE_DB_SHOTS, "db-bienvenida-coal-390.png"), fullPage: true });
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "paper"));
    await page.goto(`${baseUrl}#db-laboratorio`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("h1");
    await page.screenshot({ path: path.join(process.env.SAVE_DB_SHOTS, "db-lab-390.png"), fullPage: true });
  }

  assert.deepEqual(errors, [], `Errores de consola/JS en BD:\n${errors.join("\n")}`);
  console.log("✅ test-db.mjs Chromium OK (390px sin overflow, quiz, progreso, borrador pybook_db_lab_v1, 0 errores).");
} finally {
  if (browser) await browser.close();
  srv.close();
}
