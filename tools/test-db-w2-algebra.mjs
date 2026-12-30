#!/usr/bin/env node
/**
 * Verifica W2 (álgebra relacional ↔ SQL, duplicados, NULL y filas sin pareja)
 * en SQLite 3.45.2 WASM real sobre dos datasets alternativos.
 * Cuando la consulta no tiene ORDER BY, la comparación es independiente del orden.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const initSqlJs = require("../ingles/js/vendor/sql-wasm.js");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "db/data/laboratorios/w2-algebra-relacional-sql.json"), "utf8"));
const SQL = await initSqlJs({ locateFile: (f) => path.join(ROOT, "ingles/js/vendor", f) });

function canon(rows) {
  return rows.map((r) => JSON.stringify(r)).sort();
}
function execRows(db, sql) {
  const res = db.exec(sql);
  return res.length ? res[0].values : [];
}

let checks = 0;
for (const ds of data.datasets) {
  const db = new SQL.Database();
  db.run(data.schemaSql + "\n" + ds.seedSql);

  for (const t of data.translations) {
    if (t.id === "sel" || t.id === "count-null-pair") {
      assert.deepEqual(canon(execRows(db, t.sql)), canon(t.expectedByDataset[ds.id]), `${t.id}/${ds.id}`);
      checks++;
    } else if (t.id === "proj-dup") {
      assert.deepEqual(canon(execRows(db, t.sqlDistinct)), canon(t.expectedDistinctByDataset[ds.id]), `proj-distinct/${ds.id}`);
      assert.deepEqual(canon(execRows(db, t.sqlBag)), canon(t.expectedBagByDataset[ds.id]), `proj-bag/${ds.id}`);
      checks += 2;
    } else if (t.id === "union-pair") {
      assert.deepEqual(canon(execRows(db, t.sqlSet)), canon(t.expectedSetByDataset[ds.id]), `union-set/${ds.id}`);
      assert.deepEqual(canon(execRows(db, t.sqlBag)), canon(t.expectedBagByDataset[ds.id]), `union-bag/${ds.id}`);
      checks += 2;
    } else if (t.id === "join-null-pair") {
      assert.deepEqual(canon(execRows(db, t.sqlFixed)), canon(t.expectedFixedByDataset[ds.id]), `join-fixed/${ds.id}`);
      assert.deepEqual(canon(execRows(db, t.sqlBuggy)), canon(t.expectedBuggyByDataset[ds.id]), `join-buggy/${ds.id}`);
      checks += 2;
    }
  }
  db.close();
}

console.log(`✅ test-db-w2-algebra OK (${checks} verificaciones independientes del orden sobre 2 datasets con duplicados, NULL y filas sin pareja).`);
