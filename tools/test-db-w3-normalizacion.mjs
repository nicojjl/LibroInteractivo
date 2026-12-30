#!/usr/bin/env node
/**
 * Verifica W3 (dependencias funcionales, cierres paso a paso, claves candidatas,
 * anomalía de actualización reproducible en SQLite y comparación Forma A vs Forma B).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const initSqlJs = require("../ingles/js/vendor/sql-wasm.js");
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "db/data/laboratorios/w3-dependencias-normalizacion.json"), "utf8"));

function computeClosure(seed, fds) {
  const closure = new Set(seed);
  const steps = [];
  let changed = true;
  while (changed) {
    changed = false;
    for (const fd of fds) {
      if (fd.lhs.every((a) => closure.has(a))) {
        const added = fd.rhs.filter((a) => !closure.has(a));
        if (added.length > 0) {
          added.forEach((a) => closure.add(a));
          steps.push(`${fd.lhs.join("")}→${fd.rhs.join("")} añade {${added.join(",")}}`);
          changed = true;
        }
      }
    }
  }
  return { closure: [...closure].sort(), steps };
}

function subsets(arr) {
  const out = [];
  for (let mask = 1; mask < 1 << arr.length; mask++) {
    const s = [];
    for (let i = 0; i < arr.length; i++) if (mask & (1 << i)) s.push(arr[i]);
    out.push(s.sort());
  }
  return out.sort((a, b) => a.length - b.length || a.join("").localeCompare(b.join("")));
}

function findCandidateKeys(attrs, fds) {
  const target = [...attrs].sort().join(",");
  const keys = [];
  for (const sub of subsets(attrs)) {
    const c = computeClosure(sub, fds).closure.join(",");
    if (c === target) {
      const isMinimal = !keys.some((k) => k.every((a) => sub.includes(a)));
      if (isMinimal) keys.push(sub);
    }
  }
  return keys;
}

// 1. Cierres paso a paso, claves candidatas y preservación de dependencias en Forma A y B
for (const form of data.forms) {
  for (const ex of form.closureExamples) {
    const { closure, steps } = computeClosure(ex.seed, form.fds);
    assert.deepEqual(closure, [...ex.expectedClosure].sort(), `${form.id} cierre(${ex.seed.join(",")})`);
    console.log(`  [${form.id}] {${ex.seed.join(",")}}+ = {${closure.join(",")}} (${steps.join("; ") || "sin expansión"})`);
  }
  const gotKeys = findCandidateKeys(form.attributes, form.fds);
  const expKeys = form.expectedCandidateKeys.map((k) => [...k].sort()).sort();
  assert.deepEqual(gotKeys, expKeys, `${form.id} claves candidatas`);

  // Verificar preservación directa (proyección de FDs en cada tabla)
  const lost = form.fds.filter((fd) => {
    const fdAttrs = [...new Set([...fd.lhs, ...fd.rhs])];
    return !form.decomposition.some((rel) => fdAttrs.every((a) => rel.includes(a)));
  });
  assert.deepEqual(lost, form.lostFds, `${form.id} DF perdidas`);
  assert.equal(lost.length === 0, form.preservesAllFds, `${form.id} preservesAllFds`);
}

// 2. Comprobación SQLite real: anomalía de actualización vs descomposición normalizada
const SQL = await initSqlJs({ locateFile: (f) => path.join(ROOT, "ingles/js/vendor", f) });
{
  const db = new SQL.Database();
  db.run(data.updateAnomalyDemo.setupSql);
  db.run(data.updateAnomalyDemo.badUpdateSql);
  const distinctEmails = db.exec(data.updateAnomalyDemo.checkInconsistencySql)[0].values[0][0];
  assert.equal(distinctEmails, 2, "La tabla plana debe reproducir 2 correos distintos para cliente_id=10");
  db.close();
}
{
  const db = new SQL.Database();
  db.run(data.updateAnomalyDemo.normalizedSchemaSql);
  db.run(data.updateAnomalyDemo.goodUpdateSql);
  const rows = db.exec(data.updateAnomalyDemo.checkNormalizedSql)[0].values;
  assert.deepEqual(rows, [[1, "nuevo@nexo.example", "EL-101"], [2, "nuevo@nexo.example", "MD-201"]]);
  db.close();
}

console.log("✅ test-db-w3-normalizacion OK (Forma A y Forma B distintas, cierres y claves verificados, anomalía de actualización reproducida y resuelta en SQLite).");
