#!/usr/bin/env node
/**
 * Verifica db/data/ejercicios-recuperados.json contra SQLite 3.45.2 WASM real (sql-wasm.js).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const initSqlJs = require("../ingles/js/vendor/sql-wasm.js");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "db/data/ejercicios-recuperados.json"), "utf8"));
const SQL = await initSqlJs({ locateFile: (f) => path.join(ROOT, "ingles/js/vendor", f) });

// 1. JOIN + NULL (2 datasets borde)
const e1 = data.exercises[0];
for (const ds of e1.datasets) {
  const db = new SQL.Database();
  db.run(e1.schemaSql + " " + ds.seedSql);
  const got = db.exec(e1.solutionSql)[0].values;
  assert.deepEqual(got, ds.expected, `${e1.id} / ${ds.name}`);
  db.close();
}

// 2. Agregados 1:N (2 datasets)
const e2 = data.exercises[1];
for (const ds of e2.datasets) {
  const db = new SQL.Database();
  db.run(e2.schemaSql + " " + ds.seedSql);
  const buggy = db.exec("SELECT SUM(f.total) FROM facturas f JOIN abonos a ON f.id = a.factura_id;")[0].values[0][0];
  assert.equal(buggy, ds.buggyTotal, `${e2.id} buggy total`);
  const got = db.exec(e2.solutionSql)[0].values;
  assert.deepEqual(got, ds.expected, `${e2.id} / ${ds.name}`);
  db.close();
}

// 3. Transacciones (CHECK + ROLLBACK + COMMIT)
const e3 = data.exercises[2];
{
  const db = new SQL.Database();
  db.run(e3.schemaSql);
  assert.throws(() => db.run("UPDATE cuentas SET saldo = saldo - 150 WHERE id = 1;"), /CHECK constraint failed/);
  db.run(e3.txSteps.join(" "));
  assert.deepEqual(db.exec("SELECT id, saldo FROM cuentas ORDER BY id;")[0].values, e3.expectedAfterRollback);
  db.run("BEGIN; UPDATE cuentas SET saldo = saldo - 40 WHERE id = 1; UPDATE cuentas SET saldo = saldo + 40 WHERE id = 2; COMMIT;");
  assert.deepEqual(db.exec("SELECT id, saldo FROM cuentas ORDER BY id;")[0].values, e3.expectedAfterCommit);
  db.close();
}

console.log("✅ test-db-recuperados OK (JOIN+NULL, agregados 1:N, CHECK/ROLLBACK/COMMIT verificados en SQLite real).");
