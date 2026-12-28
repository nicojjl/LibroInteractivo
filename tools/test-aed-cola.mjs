#!/usr/bin/env node
/**
 * Verifica aed/data/cola-circular-c.json:
 * - Si gcc/clang está disponible, compila el código C con -std=c11 -Wall -Wextra -Werror y ejecuta pruebas
 *   de cola vacía, llena, wrap-around, invariante y orden FIFO.
 * - Comprueba la traza manual cap=4 paso a paso y la progresión árboles -> heaps -> grafos.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "aed/data/cola-circular-c.json"), "utf8"));

// 1. Verificar invariante en toda la traza manual cap=4
const cap = 4;
for (const row of data.manualTraceCap4) {
  assert.ok(row.count >= 0 && row.count <= cap, `step ${row.step}: count fuera de rango`);
  assert.ok(row.head >= 0 && row.head < cap, `step ${row.step}: head fuera de rango`);
  assert.ok(row.tail >= 0 && row.tail < cap, `step ${row.step}: tail fuera de rango`);
  assert.equal(row.tail, (row.head + row.count) % cap, `step ${row.step}: invariante roto`);
}

// 2. Verificar progresión árboles, heaps y grafos
const expectedTopics = ["Árboles", "Heaps", "Grafos"];
assert.equal(data.progression.length, 3);
for (let i = 0; i < expectedTopics.length; i++) {
  const item = data.progression[i];
  assert.ok(item.topic.includes(expectedTopics[i]), `Falta tema ${expectedTopics[i]}`);
  assert.ok(item.invariant.length > 20, `Invariante vacía en ${item.topic}`);
  assert.ok(Object.keys(item.costs).length >= 3, `Faltan costos en ${item.topic}`);
  assert.ok(item.keyTest.length > 15, `Falta prueba clave en ${item.topic}`);
}

// 3. Compilar y ejecutar C real si gcc o clang está presente
const compiler = ["gcc", "clang"].find((cmd) => spawnSync(cmd, ["--version"], { stdio: "ignore" }).status === 0);
if (compiler) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "libro-aed-cola-"));
  const cPath = path.join(tmpDir, "cola.c");
  const binPath = path.join(tmpDir, process.platform === "win32" ? "cola.exe" : "cola");
  try {
    fs.writeFileSync(cPath, data.cSource, "utf8");
    const compile = spawnSync(compiler, ["-std=c11", "-Wall", "-Wextra", "-Werror", cPath, "-o", binPath], { encoding: "utf8" });
    assert.equal(compile.status, 0, `Fallo compilando con ${compiler}:\n${compile.stderr}`);
    const run = spawnSync(binPath, [], { encoding: "utf8" });
    assert.equal(run.status, 0, `Fallo ejecutando binario:\n${run.stderr}`);
    assert.match(run.stdout, /COLA_C_OK empty\+full\+wrap\+fifo/);
    console.log(`✅ test-aed-cola OK (compilado y ejecutado con ${compiler} -std=c11 -Wall -Wextra -Werror; traza ${data.manualTraceCap4.length} pasos; 3 temas de progresión).`);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
} else {
  console.log(`⚠️ test-aed-cola: sin gcc/clang en este entorno; traza manual (${data.manualTraceCap4.length} pasos) y progresión (3 temas) verificadas en JS.`);
}
