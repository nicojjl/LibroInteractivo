#!/usr/bin/env node
/**
 * Verifica lógicamente Linux W3 (evaluador de permisos POSIX 2770/0640, acceso por usuario
 * normal vs externo, directivas de endurecimiento systemd y separación privilegios/normal).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "linux/data/laboratorios/w3-usuarios-permisos-systemd.json"), "utf8"));

function canAccess(modeStr, fileOwner, fileGroup, user, userGroups, bit) {
  const mode = parseInt(modeStr, 8);
  if (user === "root") return true;
  if (user === fileOwner) return Boolean((mode >> 6) & bit);
  if (userGroups.includes(fileGroup)) return Boolean((mode >> 3) & bit);
  return Boolean(mode & bit);
}

// 1. Verificar carpeta compartida SGID 2770 con usuarios normales y externo
const sf = data.sharedFolder;
assert.equal(sf.mode, "2770");
assert.ok(parseInt(sf.mode, 8) & 0o2000, "Debe tener bit SGID activo");
for (const c of sf.checksByUser) {
  assert.equal(canAccess(sf.mode, sf.owner, sf.group, c.user, c.groups, 4), c.canRead, `read ${c.user}`);
  assert.equal(canAccess(sf.mode, sf.owner, sf.group, c.user, c.groups, 2), c.canWrite, `write ${c.user}`);
  assert.equal(canAccess(sf.mode, sf.owner, sf.group, c.user, c.groups, 1), c.canEnter, `enter ${c.user}`);
}

// 2. Verificar que 0640 permite leer al grupo nexo y bloquea a otros (0777 y 0644 fallan política)
assert.equal(canAccess("0640", "root", "nexo", "nexo", ["nexo"], 4), true);
assert.equal(canAccess("0640", "root", "nexo", "nexo", ["nexo"], 2), false);
assert.equal(canAccess("0640", "root", "nexo", "invitado", ["invitado"], 4), false);
assert.equal(canAccess("0644", "root", "nexo", "invitado", ["invitado"], 4), true, "0644 expone a otros");

// 3. Verificar directivas obligatorias en la unidad systemd
const u = data.systemdUnit.content;
for (const req of ["User=nexo", "Group=nexo", "WorkingDirectory=/srv/nexo", "ExecStart=/usr/bin/node /srv/nexo/server.js", "Restart=on-failure", "NoNewPrivileges=true", "ProtectSystem=strict"]) {
  assert.ok(u.includes(req), `Falta directiva systemd: ${req}`);
}

// 4. Comandos con y sin privilegios explícitos
assert.ok(data.operations.some((o) => o.requiresRoot === false));
assert.ok(data.operations.some((o) => o.requiresRoot === true));

console.log("✅ test-linux-w3-permisos-systemd OK (SGID 2770, 0640 root:nexo, directivas systemd y separación root/normal verificadas).");
