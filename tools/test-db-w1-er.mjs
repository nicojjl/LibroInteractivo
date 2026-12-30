#!/usr/bin/env node
/**
 * Verifica W1 (ER y modelado lógico de Taller Nexo) en SQLite 3.45.2 WASM real:
 * - Esquema con entidad débil (orden_items), tabla de unión (asignaciones_orden) y CHECK condicional
 * - 7 inserciones inválidas rechazadas por SQLite con PRAGMA foreign_keys = ON
 * - Preservación del precio histórico frente al modelo con pérdida
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const initSqlJs = require("../ingles/js/vendor/sql-wasm.js");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "db/data/laboratorios/w1-er-taller-nexo.json"), "utf8"));

const SQL = await initSqlJs({ locateFile: (f) => path.join(ROOT, "ingles/js/vendor", f) });
const db = new SQL.Database();
db.run(data.schemaSql);
db.run(data.seedSql);

// Verificar las 7 inserciones inválidas
for (const inv of data.invalidInserts) {
  assert.throws(
    () => db.run(inv.sql),
    new RegExp(inv.expectError, "i"),
    `Debió fallar "${inv.name}" con ${inv.expectError}`
  );
}

// Verificar que actualizar el catálogo no altera el precio histórico de la entidad débil
db.run(data.historicalPreservationCheck.updateSql);
const gotHist = db.exec(data.historicalPreservationCheck.verifySql)[0].values;
assert.deepEqual(gotHist, data.historicalPreservationCheck.expected);

// Verificar que dos técnicos distintos conviven en OT-001 (N:M)
const asignados = db.exec("SELECT COUNT(*) FROM asignaciones_orden WHERE orden_id = 1;")[0].values[0][0];
assert.equal(asignados, 2, "OT-001 debe conservar ambos técnicos vía tabla de unión");

// Verificar que ENTRADA sin orden es válida mientras SALIDA sin orden falla
db.run("INSERT INTO movimientos VALUES (10,2,NULL,'ENTRADA',5);");
assert.equal(db.exec("SELECT COUNT(*) FROM movimientos WHERE orden_id IS NULL AND tipo = 'ENTRADA';")[0].values[0][0], 2);

db.close();
console.log(`✅ test-db-w1-er OK (${data.invalidInserts.length} inserciones inválidas rechazadas, precio histórico intacto y N:M preservado).`);
