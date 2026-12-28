#!/usr/bin/env node
/**
 * Verifica linux/data/lab-permisos-servicios.json:
 * - Declara explícitamente salidas simuladas (sin terminal Linux real en navegador).
 * - Comprueba la primera línea útil del log de arranque.
 * - Verifica lógica de permisos POSIX (640 permite root rw, grupo nexo r, otros ninguno; rechaza 777, 644, 600).
 * - Verifica que ExecStart final use ruta absoluta válida.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const lab = JSON.parse(fs.readFileSync(path.join(ROOT, "linux/data/lab-permisos-servicios.json"), "utf8"));

assert.equal(lab.environmentMode, "simulated");
assert.match(lab.environmentNote, /simulada/i);
assert.match(lab.environmentNote, /terminal/i);

// 1. Primera línea útil del log
const firstUseful = lab.initialState.simulatedLogs[lab.initialState.usefulFirstLineIndex];
assert.match(firstUseful, /Cannot find module '\/root\/srv\/nexo\/server\.js'/);

// 2. Evaluador POSIX de acceso mínimo
function canAccess(modeStr, owner, group, actorUser, actorGroups, need) {
  const mode = parseInt(modeStr, 8);
  const shift = actorUser === owner ? 6 : actorGroups.includes(group) ? 3 : 0;
  const bits = (mode >> shift) & 7;
  const req = (need.includes("r") ? 4 : 0) | (need.includes("w") ? 2 : 0) | (need.includes("x") ? 1 : 0);
  return (bits & req) === req;
}

const f = lab.expectedFinalState;
assert.equal(canAccess(f.envMode, f.envOwner, f.envGroup, "root", ["root"], "rw"), true, "root debe leer y escribir");
assert.equal(canAccess(f.envMode, f.envOwner, f.envGroup, "nexo", ["nexo"], "r"), true, "grupo nexo debe leer");
assert.equal(canAccess(f.envMode, f.envOwner, f.envGroup, "nexo", ["nexo"], "w"), false, "grupo nexo no debe escribir");
assert.equal(canAccess(f.envMode, f.envOwner, f.envGroup, "nobody", ["nogroup"], "r"), false, "otros no deben leer");

// 3. Antipatrones realmente fallan el criterio de mínimo privilegio
for (const bad of lab.task.rejectedAntiPatterns) {
  const passesMinPriv =
    canAccess(bad.mode, f.envOwner, f.envGroup, "root", ["root"], "rw") &&
    canAccess(bad.mode, f.envOwner, f.envGroup, "nexo", ["nexo"], "r") &&
    !canAccess(bad.mode, f.envOwner, f.envGroup, "nexo", ["nexo"], "w") &&
    !canAccess(bad.mode, f.envOwner, f.envGroup, "nobody", ["nogroup"], "r");
  assert.equal(passesMinPriv, false, `Antipatrón ${bad.mode} no debió pasar mínimo privilegio`);
}

// 4. Ruta absoluta en ExecStart
const execTarget = f.execStart.split(/\s+/)[1];
assert.ok(execTarget.startsWith("/srv/nexo/server.js"), "ExecStart final debe usar ruta absoluta");
assert.equal(execTarget.includes("./"), false, "ExecStart final no debe conservar ruta relativa");

console.log("✅ test-linux-lab OK (modo simulado declarado, log inicial, POSIX 640 y ruta absoluta verificados).");
