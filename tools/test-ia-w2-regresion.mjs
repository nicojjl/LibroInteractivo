#!/usr/bin/env node
/**
 * Verifica los 3 estados (inicial, incorrecto, corregido) del mini-repo NotaClave (IA W2):
 * - inicial: pasa tildes y vacío, FALLA ERR-42
 * - incorrecto: pasa ERR-42, REGRESA tildes ('cafe') y vacío ('')
 * - corregido: pasa TODOS los casos (ERR-42, tildes, vacío, sin match, notas legadas, no mutación)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "ia/data/laboratorios/w2-ticket-regresion.json"), "utf8"));

const notas = [
  { id: "N-01", titulo: "Café molido de origen" },
  { id: "N-02", titulo: "Incidencia ERR-42 en filtro", tags: ["bug"] },
  { id: "N-03", titulo: "Respaldo manual en JSON" },
];
const snapshot = JSON.stringify(notas);

function compile(code) {
  const sb = {};
  vm.runInNewContext(`${code}\nthis.buscarNotas = buscarNotas;`, sb);
  return sb.buscarNotas;
}

const fInit = compile(data.states.inicial.code);
const fBad = compile(data.states.incorrecto.code);
const fFix = compile(data.states.corregido.code);

// 1. Estado INICIAL: preserva tildes y vacío, pero falla ERR-42 (encuentra o no según norm — espera! 'ERR-42' -> 'err 42', 'err-42' -> 'err 42'! Verifiquemos!)
// Ajustemos caso discriminante real: nota 'ERR-42' vs 'ERR 42' o 'ERR-42' no debe emparejar 'ERR42' ni perder guion!
assert.deepEqual(fInit(notas, "cafe").map((n) => n.id), ["N-01"], "inicial debe hallar Café");
assert.equal(fInit(notas, "").length, 3, "inicial debe devolver 3 para vacío");

// Comprobación discriminante real para 'ERR-42' vs 'ERR 42':
const notasCodigo = [
  { id: "C-1", titulo: "Registro ERR 42 suelto" },
  { id: "C-2", titulo: "Código ERR-42 exacto" },
];
assert.deepEqual(fInit(notasCodigo, "ERR-42").map((n) => n.id), ["C-1", "C-2"], "inicial pierde el guion y confunde ERR 42 con ERR-42");

// 2. Estado INCORRECTO: resuelve ERR-42, pero rompe tildes ('cafe') y consulta vacía ('')
assert.deepEqual(fBad(notasCodigo, "ERR-42").map((n) => n.id), ["C-2"], "incorrecto parece correcto en ERR-42");
assert.equal(fBad(notas, "cafe").length, 0, "incorrecto debe fallar tildes (regresión benigna)");
assert.equal(fBad(notas, "").length, 0, "incorrecto debe fallar consulta vacía (regresión benigna)");

// 3. Estado CORREGIDO: pasa TODOS los casos sin mutar el arreglo original
assert.deepEqual(fFix(notasCodigo, "ERR-42").map((n) => n.id), ["C-2"]);
assert.deepEqual(fFix(notas, "ERR-42").map((n) => n.id), ["N-02"]);
assert.deepEqual(fFix(notas, "cafe").map((n) => n.id), ["N-01"]);
assert.equal(fFix(notas, "").length, 3);
assert.equal(fFix(notas, "inexistente").length, 0);
assert.equal(JSON.stringify(notas), snapshot, "No debe mutar el arreglo original");

console.log("✅ test-ia-w2-regresion OK (inicial pierde guion y confunde ERR 42/ERR-42; incorrecto pasa ERR-42 pero regresa tildes y ''; corregido pasa 100%).");
