#!/usr/bin/env node
/**
 * Verifica Linux W4:
 * - Valida los 3 escenarios por capas (loopback, DNS, puerto de contenedor) y su rúbrica (100 pts)
 * - Ejecuta una prueba real en Node http sobre loopback (127.0.0.1:puerto efímero) confirmando respuesta 200
 *   y fallo ENOTFOUND al resolver un dominio ficticio inexistente.
 */
import assert from "node:assert/strict";
import dns from "node:dns/promises";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "linux/data/laboratorios/w4-redes-contenedores.json"), "utf8"));

assert.equal(data.cases.length, 3);
assert.equal(data.rubric.reduce((s, r) => s + r.points, 0), 100);
for (const c of data.cases) {
  assert.ok(c.layer && c.symptom && c.observationCmd && c.sampleOutput && c.rootCause && c.fix && c.verifyCmd);
}

// 1. Prueba real de bind en loopback (127.0.0.1)
const server = http.createServer((req, res) => {
  res.writeHead(200, { "Content-Type": "application/json" });
  res.end(JSON.stringify({ ok: true }));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
try {
  const { address, port } = server.address();
  assert.equal(address, "127.0.0.1", "El socket de prueba solo enlaza a loopback");
  const resp = await fetch(`http://127.0.0.1:${port}/health`);
  assert.equal(resp.status, 200);
  const body = await resp.json();
  assert.equal(body.ok, true);
} finally {
  server.close();
}

// 2. Prueba real de fallo de resolución DNS con dominio ficticio .invalid (RFC 2606)
await assert.rejects(
  () => dns.lookup("api.nexo-no-existe.invalid"),
  (err) => err.code === "ENOTFOUND" || err.code === "EAI_AGAIN"
);

console.log("✅ test-linux-w4-redes-contenedores OK (3 casos por capas, socket loopback 200 OK y DNS .invalid rechazado con ENOTFOUND/EAI_AGAIN).");
