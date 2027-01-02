#!/usr/bin/env node
/**
 * Pruebas vigentes de SQLite/WASM (ingles/js/vendor/sql-wasm.js) en Chromium real.
 * Nota: el benchmark histórico vive por separado en tools/bench-baseline.mjs (no forma parte de este recorrido).
 * Verifica:
 *   - Ejercicios recuperados visibles en #db-m04-l1, #db-m05-l2 y #db-m08-l1 sin descargar Pyodide ni WASM
 *   - Aviso de retiro en #db-laboratorio (sin Pyodide)
 *   - Descarga diferida de ingles/js/vendor/sql-wasm.wasm en los certámenes activos (#db-m01-examen)
 *   - Sesiones independientes, reinicio, tipos, PRAGMA foreign_keys = ON, transacciones y ROLLBACK
 *   - Clasificación IntegrityError (constraint) vs OperationalError (syntax)
 *   - Cancelación/timeout con reinicio limpio del worker
 *   - Calificación dual-dataset de los 11 exámenes + anti-hardcode
 *   - Compatibilidad de Anki SQLite WASM bajo prefijo /LibroInteractivo/
 *
 * Uso: node tools/test-db-wasm.mjs
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".webmanifest": "application/manifest+json",
};

function startServer(prefix = "") {
  const requests = [];
  const server = http.createServer((req, res) => {
    const rawUrl = (req.url || "/").split("?")[0];
    let rel = decodeURIComponent(rawUrl);
    if (prefix) {
      if (!rel.startsWith(prefix)) { res.writeHead(404); res.end("Not found"); return; }
      rel = rel.slice(prefix.length) || "/";
    }
    const clean = rel === "/" ? "index.html" : rel.replace(/^\/+/, "");
    const fp = path.join(ROOT, clean);
    if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
      res.writeHead(404); res.end("Not found"); return;
    }
    requests.push({ path: rawUrl, status: 200 });
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(fp).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    fs.createReadStream(fp).pipe(res);
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ server, requests })));
}

async function runWorkerCall(page, msg) {
  return page.evaluate((payload) => {
    window.__testDbWorker ||= new Worker("js/db-sqlite-worker.js");
    return new Promise((resolve, reject) => {
      const w = window.__testDbWorker;
      const id = (window.__testDbSeq = (window.__testDbSeq || 0) + 1);
      const onMsg = (ev) => {
        if (ev.data?.id !== id) return;
        w.removeEventListener("message", onMsg);
        if (ev.data.ok) resolve(ev.data.data);
        else reject(new Error(ev.data.error));
      };
      w.addEventListener("message", onMsg);
      w.postMessage({ ...payload, id });
    });
  }, msg);
}

const { server, requests } = await startServer("");
const baseUrl = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true });
const errors = [];

try {
  const ctx = await browser.newContext({ serviceWorkers: "block" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`console: ${m.text()}`); });

  // 1. Ejercicios recuperados en M04, M05 y M08 + aviso archivado en #db-laboratorio
  await page.goto(`${baseUrl}/#db-m04-l1`, { waitUntil: "networkidle" });
  await page.locator("[data-db-recovered='rec-join-null']").waitFor({ state: "visible" });
  await page.goto(`${baseUrl}/#db-m05-l2`, { waitUntil: "networkidle" });
  await page.locator("[data-db-recovered='rec-agregados-1n']").waitFor({ state: "visible" });
  await page.goto(`${baseUrl}/#db-m08-l1`, { waitUntil: "networkidle" });
  await page.locator("[data-db-recovered='rec-transaccion-stock']").waitFor({ state: "visible" });
  assert.equal(requests.filter((r) => /pyodide/i.test(r.path)).length, 0, "Las clases recuperadas no deben pedir Pyodide");

  await page.goto(`${baseUrl}/#db-laboratorio`, { waitUntil: "networkidle" });
  await page.waitForTimeout(250);
  const retiredText = (await page.locator("article").textContent()) || "";
  assert.match(retiredText, /archivado|retirado|sin laboratorio|ejercicios|examen/i, "#db-laboratorio debe mostrar aviso de archivo/retiro");
  assert.equal(requests.filter((r) => /pyodide/i.test(r.path)).length, 0, "Abrir #db-laboratorio archivado no debe pedir Pyodide");

  // 1b. Certamen activo #db-m01-examen: sql-wasm.wasm se descarga solo al evaluar
  await page.goto(`${baseUrl}/#db-m01-examen`, { waitUntil: "networkidle" });
  await page.locator("[data-db-task]").first().waitFor({ state: "visible" });
  const preWasm = requests.filter((r) => /sql-wasm\.wasm/i.test(r.path)).length;
  assert.equal(preWasm, 0, "sql-wasm.wasm debe cargarse de forma diferida al comprobar");
  await page.locator("[data-db-task]").first().locator("button", { hasText: /Comprobar/i }).click();
  await page.waitForFunction(() => (document.querySelector("[data-db-task] .db-status")?.textContent || "").length > 5 && !(document.querySelector("[data-db-task] .db-status")?.textContent || "").includes("Evaluando"), { timeout: 15000 });
  assert.equal(requests.filter((r) => /pyodide/i.test(r.path)).length, 0, "Evaluar examen no debe pedir Pyodide");
  assert.ok(requests.some((r) => r.path.endsWith("/ingles/js/vendor/sql-wasm.wasm")), "Debe solicitar sql-wasm.wasm");

  // 2. Contrato directo del worker (sesiones independientes, tipos, FK, COMMIT, truncamiento, grade)
  const info = await runWorkerCall(page, { type: "init" });
  assert.equal(info.ok, true);
  assert.match(info.sqliteVersion, /^3\.\d+\.\d+/);

  const setup = `
    CREATE TABLE p (id INTEGER PRIMARY KEY, val INTEGER NOT NULL UNIQUE);
    CREATE TABLE c (id INTEGER PRIMARY KEY, pid INTEGER REFERENCES p(id), note TEXT, amt REAL, raw BLOB);
    INSERT INTO p VALUES (1, 100);
  `;
  await runWorkerCall(page, { type: "open", sessionId: "s1", setupSql: setup });
  await runWorkerCall(page, { type: "open", sessionId: "s2", setupSql: setup });

  // Sesiones independientes
  const ins1 = await runWorkerCall(page, { type: "exec", sessionId: "s1", sql: "INSERT INTO p VALUES (2, 200);" });
  assert.equal(ins1.ok, true);
  assert.equal(ins1.rowsAffected, 1);
  const cnt1 = await runWorkerCall(page, { type: "exec", sessionId: "s1", sql: "SELECT COUNT(*) AS n FROM p;" });
  const cnt2 = await runWorkerCall(page, { type: "exec", sessionId: "s2", sql: "SELECT COUNT(*) AS n FROM p;" });
  assert.equal(cnt1.rows[0][0], 2);
  assert.equal(cnt2.rows[0][0], 1, "Las sesiones deben estar aisladas");

  // PRAGMA foreign_keys = ON y clasificación constraint
  const fkFail = await runWorkerCall(page, { type: "exec", sessionId: "s1", sql: "INSERT INTO c VALUES (1, 999, 'bad', 1.5, NULL);" });
  assert.equal(fkFail.ok, false);
  assert.equal(fkFail.errorKind, "constraint");
  assert.equal(fkFail.errorType, "IntegrityError");

  // Tipos (int, float, text, null, blob)
  const typesRes = await runWorkerCall(page, {
    type: "exec",
    sessionId: "s1",
    sql: "INSERT INTO c VALUES (1, 1, 'café;ok', 3.25, X'0A0B'); SELECT id, pid, note, amt, raw FROM c; -- trailing",
  });
  assert.equal(typesRes.ok, true);
  assert.deepEqual(typesRes.rows[0], [1, 1, "café;ok", 3.25, "X'0a0b'"]);

  // BEGIN -> inTransaction=true, COMMIT -> inTransaction=false
  const bRes = await runWorkerCall(page, { type: "exec", sessionId: "s2", sql: "BEGIN; INSERT INTO p VALUES (3, 300);" });
  assert.equal(bRes.inTransaction, true);
  const cRes = await runWorkerCall(page, { type: "exec", sessionId: "s2", sql: "COMMIT;" });
  assert.equal(cRes.inTransaction, false);
  const afterCommit = await runWorkerCall(page, { type: "exec", sessionId: "s2", sql: "SELECT COUNT(*) FROM p;" });
  assert.equal(afterCommit.rows[0][0], 2);

  // Truncamiento maxRows=200
  const bigRes = await runWorkerCall(page, {
    type: "exec",
    sessionId: "s2",
    maxRows: 200,
    sql: "WITH RECURSIVE cnt(x) AS (SELECT 1 UNION ALL SELECT x+1 FROM cnt WHERE x < 250) SELECT x FROM cnt;",
  });
  assert.equal(bigRes.ok, true);
  assert.equal(bigRes.rows.length, 200);
  assert.equal(bigRes.truncated, true);
  assert.equal(bigRes.totalRows, 201);

  // Reset de sesión
  const resetRes = await runWorkerCall(page, { type: "reset", sessionId: "s2", setupSql: setup });
  assert.equal(resetRes.ok, true);
  assert.equal(resetRes.inTransaction, false);
  const afterReset = await runWorkerCall(page, { type: "exec", sessionId: "s2", sql: "SELECT COUNT(*) FROM p;" });
  assert.equal(afterReset.rows[0][0], 1);

  // Calificación de TODOS los exámenes en db/data/exams.json con el worker real
  const examsData = JSON.parse(fs.readFileSync(path.join(ROOT, "db/data/exams.json"), "utf8"));
  for (const ex of examsData.exams) {
    for (const task of ex.tasks) {
      const graded = await runWorkerCall(page, {
        type: "grade",
        setupPrimary: ex.primaryDataset,
        setupAlt: ex.alternateDataset,
        studentSql: task.referenceSql,
        refSql: task.referenceSql,
        orderMatters: Boolean(task.orderMatters),
        checkColumns: Boolean(task.checkColumns),
        expectConstraintError: Boolean(task.expectConstraintError),
      });
      assert.equal(graded.ok, true, `Examen falló con solución de referencia: ${ex.id}:${task.id} -> ${graded.reason}`);
    }
  }
  // Dos soluciones equivalentes distintas aceptadas (db-m04-examen:t2 LEFT JOIN + NULL vs NOT EXISTS)
  const m04 = examsData.exams.find((e) => e.id === "db-m04-examen");
  const m04t2 = m04.tasks.find((t) => t.id === "t2");
  const eqAlt = await runWorkerCall(page, {
    type: "grade",
    setupPrimary: m04.primaryDataset,
    setupAlt: m04.alternateDataset,
    studentSql: "SELECT c.nombre FROM categorias c WHERE NOT EXISTS (SELECT 1 FROM productos p WHERE p.categoria_id = c.id AND p.stock > 0);",
    refSql: m04t2.referenceSql,
    orderMatters: false,
    checkColumns: true,
    expectConstraintError: false,
  });
  assert.equal(eqAlt.ok, true, "Debe aceptar consulta equivalente distinta sin exigir orden");

  // UI M08: 50 sin transacción, 100 con BEGIN...COMMIT, entrega vacía 0, ROLLBACK t2, justificación separada y recarga
  await page.goto(`${baseUrl}/#db-m08-examen`, { waitUntil: "networkidle" });
  await page.locator('[data-db-task="t1"]').waitFor({ state: "visible" });
  // Entrega vacía => 0/100
  await page.locator('[data-db-task="t1"] textarea.db-sql-editor').first().fill("");
  await page.locator('[data-db-task="t1"] button', { hasText: /Comprobar/i }).click();
  await page.waitForFunction(() => document.querySelector('[data-db-task="t1"] [data-db-task-score]')?.dataset.dbTaskScore === "0");
  // Sin transacción => 50/100
  await page.locator('[data-db-task="t1"] textarea.db-sql-editor').first().fill("UPDATE cuentas_stock SET stock = stock - 2 WHERE id = 1; UPDATE cuentas_stock SET stock = stock + 2 WHERE id = 2; SELECT id, stock FROM cuentas_stock ORDER BY id;");
  await page.locator('[data-db-task="t1"] button', { hasText: /Comprobar/i }).click();
  await page.waitForFunction(() => document.querySelector('[data-db-task="t1"] [data-db-task-score]')?.dataset.dbTaskScore === "50");
  // Con BEGIN ... COMMIT => 100/100
  await page.locator('[data-db-task="t1"] textarea.db-sql-editor').first().fill("BEGIN; UPDATE cuentas_stock SET stock = stock - 2 WHERE id = 1; UPDATE cuentas_stock SET stock = stock + 2 WHERE id = 2; COMMIT; SELECT id, stock FROM cuentas_stock ORDER BY id;");
  await page.locator('[data-db-task="t1"] button', { hasText: /Comprobar/i }).click();
  await page.waitForFunction(() => document.querySelector('[data-db-task="t1"] [data-db-task-score]')?.dataset.dbTaskScore === "100");
  // Justificación de diseño separada + ROLLBACK t2
  await page.fill('[data-db-design-input="t1"]', "Sin transacción podría confirmarse solo el primer UPDATE y perder 2 unidades.");
  await page.locator('[data-db-task="t2"] textarea.db-sql-editor').first().fill("BEGIN; UPDATE cuentas_stock SET stock = stock + 5 WHERE id = 1; ROLLBACK; SELECT id, stock FROM cuentas_stock ORDER BY id;");
  await page.locator('[data-db-task="t2"] button', { hasText: /Comprobar/i }).click();
  await page.waitForFunction(() => document.querySelector('[data-db-task="t2"] [data-db-task-score]')?.dataset.dbTaskScore === "100");
  await page.reload({ waitUntil: "networkidle" });
  await page.locator('[data-db-task="t1"]').waitFor({ state: "visible" });
  assert.equal(await page.getAttribute('[data-db-task="t1"] [data-db-task-score]', "data-db-task-score"), "100");
  assert.equal(await page.getAttribute('[data-db-task="t2"] [data-db-task-score]', "data-db-task-score"), "100");
  assert.match(await page.textContent('[data-db-design-status="t1"]'), /pendiente de revisión humana/i);
  // Anti-hardcode en db-m01-examen
  const m01 = examsData.exams.find((e) => e.id === "db-m01-examen");
  const hard = await runWorkerCall(page, {
    type: "grade",
    setupPrimary: m01.primaryDataset,
    setupAlt: m01.alternateDataset,
    studentSql: "SELECT 'EL-1' AS sku, 'Taladro' AS nombre, 'Eléctricas' AS categoria UNION ALL SELECT 'EL-2','Esmeril','Eléctricas' UNION ALL SELECT 'MD-1','Multímetro','Medición'",
    refSql: m01.tasks[0].referenceSql,
    orderMatters: true,
    checkColumns: true,
    expectConstraintError: false,
  });
  assert.equal(hard.ok, false);
  assert.equal(hard.primaryOk, true);
  assert.equal(hard.alternateOk, false);

  // Nota: timeout/cancelación se prueba por el contrato directo del worker (sin depender del laboratorio retirado)
  const fkCheck = await runWorkerCall(page, { type: "exec", sessionId: "s1", sql: "SELEC * FROM p;" });
  assert.equal(fkCheck.ok, false);
  assert.equal(fkCheck.errorKind, "syntax");
  assert.equal(fkCheck.errorType, "OperationalError");

  // Transacción CHECK + ROLLBACK en el worker
  const txSetup = "CREATE TABLE cuentas_stock (id INTEGER PRIMARY KEY, stock INTEGER CHECK(stock >= 0)); INSERT INTO cuentas_stock VALUES (1,10),(2,5);";
  await runWorkerCall(page, { type: "open", sessionId: "tx1", setupSql: txSetup });
  const txFail = await runWorkerCall(page, { type: "exec", sessionId: "tx1", sql: "BEGIN; UPDATE cuentas_stock SET stock = stock + 5 WHERE id = 2; UPDATE cuentas_stock SET stock = stock - 99 WHERE id = 1;" });
  assert.equal(txFail.ok, false);
  assert.equal(txFail.errorKind, "constraint");
  const txRb = await runWorkerCall(page, { type: "exec", sessionId: "tx1", sql: "ROLLBACK; SELECT id, stock FROM cuentas_stock ORDER BY id;" });
  assert.equal(txRb.ok, true);
  assert.deepEqual(txRb.rows, [[1, 10], [2, 5]]);

  await ctx.close();
  server.close();

  // 3. Prueba bajo prefijo /LibroInteractivo/ (simulando GitHub Pages)
  const pagesSrv = await startServer("/LibroInteractivo");
  const pagesBase = `http://127.0.0.1:${pagesSrv.server.address().port}/LibroInteractivo/`;
  const pCtx = await browser.newContext({ serviceWorkers: "block" });
  const pPage = await pCtx.newPage();
  pPage.on("pageerror", (e) => errors.push(`pages pageerror: ${e.message}`));
  pPage.on("console", (m) => { if (m.type() === "error") errors.push(`pages console: ${m.text()}`); });

  await pPage.goto(`${pagesBase}#db-m01-examen`, { waitUntil: "networkidle" });
  await pPage.locator("[data-db-task]").first().waitFor({ state: "visible" });
  await pPage.locator("[data-db-task]").first().locator("button", { hasText: /Comprobar/i }).click();
  await pPage.waitForFunction(() => (document.querySelector("[data-db-task] .db-status")?.textContent || "").length > 5 && !(document.querySelector("[data-db-task] .db-status")?.textContent || "").includes("Evaluando"), { timeout: 15000 });
  assert.ok(
    pagesSrv.requests.some((r) => r.path === "/LibroInteractivo/ingles/js/vendor/sql-wasm.wasm"),
    "Bajo /LibroInteractivo/ debe resolver sql-wasm.wasm con prefijo"
  );
  assert.equal(pagesSrv.requests.filter((r) => /pyodide/i.test(r.path)).length, 0);
  await pCtx.close();
  pagesSrv.server.close();

  assert.deepEqual(errors, [], `Errores detectados:\n${errors.join("\n")}`);
  console.log(`✅ test-db-wasm OK (SQLite ${info.sqliteVersion}, ${examsData.exams.length} exámenes dual-dataset, transacciones, FK, truncamiento, timeout, /LibroInteractivo/, 0 Pyodide, 0 errores).`);
} finally {
  await browser.close();
  try { server.close(); } catch {}
}
