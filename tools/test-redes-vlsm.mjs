#!/usr/bin/env node
/**
 * Verifica aritmética, alineación CIDR, capacidad, cero solapamientos
 * y espacio libre de las variantes VLSM reproducibles (redes/data/vlsm-practica.json).
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "redes/data/vlsm-practica.json"), "utf8"));

function ipToInt(ip) {
  return ip.split(".").reduce((acc, o) => (acc << 8) + Number(o), 0) >>> 0;
}

for (const v of data.variants) {
  const [baseIp, basePfxStr] = v.baseCidr.split("/");
  const baseStart = ipToInt(baseIp);
  const baseSize = 2 ** (32 - Number(basePfxStr));
  assert.equal(baseSize, v.totalAddresses);
  const baseEnd = baseStart + baseSize - 1;
  let prevEnd = baseStart - 1;
  let used = 0;

  for (let i = 0; i < v.allocation.length; i++) {
    const a = v.allocation[i];
    const need = v.needs.find((n) => n.name === a.name);
    assert.ok(need, `Falta necesidad ${a.name}`);
    const expectedSize = 2 ** (32 - a.prefix);
    assert.equal(a.size, expectedSize);
    assert.equal(a.usable, expectedSize - 2);
    assert.ok(a.usable >= need.hosts, `${v.seed}:${a.name} insuficiente`);
    const net = ipToInt(a.network);
    const bc = ipToInt(a.broadcast);
    assert.equal(net % expectedSize, 0, `${v.seed}:${a.name} desalineada`);
    assert.equal(bc - net + 1, expectedSize);
    assert.equal(ipToInt(a.firstUsable), net + 1);
    assert.equal(ipToInt(a.lastUsable), bc - 1);
    assert.ok(net > prevEnd, `${v.seed}:${a.name} solapada`);
    assert.ok(bc <= baseEnd, `${v.seed}:${a.name} fuera de bloque`);
    prevEnd = bc;
    used += expectedSize;
  }
  assert.equal(v.totalAddresses - used, v.leftoverAddresses, `${v.seed} sobrante incorrecto`);
}
console.log(`✅ test-redes-vlsm OK (${data.variants.length} variantes con semillas verificadas: 0 solapamientos, alineación y sobrantes exactos).`);
