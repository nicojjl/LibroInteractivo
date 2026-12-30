#!/usr/bin/env node
/**
 * Verifica W4 (funciones de ventana con empates, acumulados, EXPLAIN QUERY PLAN
 * antes/después de índice, equivalencia lógica exacta y caso no indexable) en SQLite real.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const initSqlJs = require("../ingles/js/vendor/sql-wasm.js");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "db/data/laboratorios/w4-ventanas-indices-explain.json"), "utf8"));
const SQL = await initSqlJs({ locateFile: (f) => path.join(ROOT, "ingles/js/vendor", f) });

// 1. Informe de historial con empates y acumulado
{
  const db = new SQL.Database();
  db.run(data.windowReport.setupSql);
  const rows = db.exec(data.windowReport.sql)[0].values;
  // Norte: id=1 (500, rn=1, rnk=1, drnk=1, ac=500), id=2 (500, rn=2, rnk=1, drnk=1, ac=1000), id=3 (300, rn=3, rnk=3, drnk=2, ac=1300)
  // Sur: id=5 (200, rn=1, rnk=1, drnk=1, ac=200), id=6 (200, rn=2, rnk=1, drnk=1, ac=400)
  assert.deepEqual(rows, [
    [1, "Norte", "2026-10-01", 500, 1, 1, 1, 500],
    [2, "Norte", "2026-10-02", 500, 2, 1, 1, 1000],
    [3, "Norte", "2026-10-03", 300, 3, 3, 2, 1300],
    [5, "Sur", "2026-10-01", 200, 1, 1, 1, 200],
    [6, "Sur", "2026-10-02", 200, 2, 1, 1, 400],
  ]);
  db.close();
}

// 2. Comparación de plan y equivalencia lógica sobre 20.000 filas (tiempos medidos reales)
{
  const db = new SQL.Database();
  db.run(data.indexComparison.setupSql);
  const count = db.exec("SELECT COUNT(*) FROM ventas_perf;")[0].values[0][0];
  assert.equal(count, data.indexComparison.rowCount);

  const planBefore = db.exec(data.indexComparison.planSql)[0].values.map((r) => r[3]).join(" ");
  assert.match(planBefore, /SCAN ventas_perf/i);

  const t0 = performance.now();
  let rowsBefore;
  for (let i = 0; i < 10; i++) rowsBefore = db.exec(data.indexComparison.querySql)[0].values;
  const msBefore = +(performance.now() - t0).toFixed(2);

  db.run(data.indexComparison.indexSql);
  const planAfter = db.exec(data.indexComparison.planSql)[0].values.map((r) => r[3]).join(" ");
  assert.match(planAfter, /USING INDEX idx_vp_cliente_estado/i);

  const t1 = performance.now();
  let rowsAfter;
  for (let i = 0; i < 10; i++) rowsAfter = db.exec(data.indexComparison.querySql)[0].values;
  const msAfter = +(performance.now() - t1).toFixed(2);

  // Equivalencia lógica exacta
  assert.deepEqual(rowsAfter, rowsBefore, "El resultado lógico debe ser idéntico con y sin índice");

  // Caso negativo: función sobre la columna impide usar índice simple
  const planNonSarg = db.exec(data.indexComparison.nonSargablePlanSql)[0].values.map((r) => r[3]).join(" ");
  assert.match(planNonSarg, /SCAN ventas_perf/i);

  db.close();
  console.log(`✅ test-db-w4-ventanas-explain OK (5 filas con empates verificadas; ${count} filas, filas devueltas=${rowsAfter.length}; 10 ejecuciones: antes="${planBefore}" [${msBefore} ms] → después="${planAfter}" [${msAfter} ms]; LOWER() sigue en SCAN).`);
}
