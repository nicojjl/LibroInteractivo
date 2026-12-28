#!/usr/bin/env node
/**
 * Ejecuta y verifica db/data/profundizacion-lab.json en SQLite 3.45.2 WASM real (sql-wasm.js):
 * LEFT JOIN + NULL en 2 datasets, cardinalidad 1:N, normalización con FK, 2 sesiones y EXPLAIN QUERY PLAN.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const initSqlJs = require("../ingles/js/vendor/sql-wasm.js");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "db/data/profundizacion-lab.json"), "utf8"));

const SQL = await initSqlJs({ locateFile: (f) => path.join(ROOT, "ingles/js/vendor", f) });

// 1. LEFT JOIN + NULL en ambos datasets
for (const [i, setup] of data.joinNull.datasets.entries()) {
  const db = new SQL.Database();
  db.run(setup);
  const buggy = db.exec(data.joinNull.buggySql)[0].values;
  const fixed = db.exec(data.joinNull.fixedSql)[0].values;
  const totalFac = db.exec("SELECT COUNT(*) FROM facultades")[0].values[0][0];
  assert.ok(buggy.length < totalFac, `DS${i}: buggy debió perder facultades sin beca`);
  assert.equal(fixed.length, totalFac, `DS${i}: fixed debe conservar todas las facultades`);
  db.close();
}

// 2. Cardinalidad JOIN 1:N
{
  const db = new SQL.Database();
  db.run(data.cardinality.setupSql);
  assert.equal(db.exec(data.cardinality.buggySql)[0].values[0][0], data.cardinality.expectedBuggy);
  assert.equal(db.exec(data.cardinality.fixedSql)[0].values[0][0], data.cardinality.expectedFixed);
  db.close();
}

// 3. Normalización con FK activa
{
  const db = new SQL.Database();
  db.run(data.normalization.schemaSql);
  assert.throws(() => db.run("INSERT INTO pedidos_norm VALUES (1, 999);"), /FOREIGN KEY constraint failed/);
  db.close();
}

// 4. Dos sesiones aisladas en memoria
{
  const sA = new SQL.Database();
  const sB = new SQL.Database();
  sA.run("CREATE TABLE t (x INT); BEGIN; INSERT INTO t VALUES (1);");
  sB.run("CREATE TABLE t (x INT); INSERT INTO t VALUES (9);");
  assert.equal(sA.exec("SELECT x FROM t")[0].values[0][0], 1);
  assert.equal(sB.exec("SELECT x FROM t")[0].values[0][0], 9);
  sA.run("ROLLBACK;");
  assert.equal(sA.exec("SELECT COUNT(*) FROM t")[0].values[0][0], 0);
  assert.equal(sB.exec("SELECT COUNT(*) FROM t")[0].values[0][0], 1);
  sA.close();
  sB.close();
}

// 5. EXPLAIN QUERY PLAN antes y después del índice
{
  const db = new SQL.Database();
  db.run(data.indexPlan.setupSql);
  const before = db.exec(data.indexPlan.querySql)[0].values.map((r) => r[3]).join(" ");
  assert.match(before, /SCAN ordenes/i);
  db.run(data.indexPlan.indexSql);
  const after = db.exec(data.indexPlan.querySql)[0].values.map((r) => r[3]).join(" ");
  assert.match(after, /USING INDEX idx_ordenes_estado/i);
  db.close();
  console.log(`✅ test-db-profundizacion OK (plan antes: "${before}" → después: "${after}").`);
}
