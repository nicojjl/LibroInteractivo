#!/usr/bin/env node
/**
 * Verifica las 12 fichas prácticas de Redes (#redes-practica-final):
 * - Topología, puertos, evidencia sintética y comprobación verificable en las 12 fichas
 * - 2 soluciones equivalentes válidas + 2 fallos categorizados (mascara, gateway, ruta, lectura-evidencia)
 * - Chromium 390px: válida, alternativa válida, fallo categorizado, persistencia + recarga,
 *   distinción autoevaluación vs revisión, cero peticiones al simulador retirado y 0 overflow.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pf = JSON.parse(fs.readFileSync(path.join(ROOT, "redes/data/practica-final.json"), "utf8"));
assert.equal(pf.cases.length, 12, "Deben existir las 12 fichas publicadas");
const errKinds = new Set();
for (const c of pf.cases) {
  assert.ok(c.figure && fs.existsSync(path.join(ROOT, c.figure)), `Falta figura en ${c.id}`);
  assert.ok(Array.isArray(c.ports) && c.ports.length >= 3, `Faltan puertos en ${c.id}`);
  assert.ok(c.syntheticEvidence && c.syntheticEvidence.length > 20, `Falta evidencia sintética en ${c.id}`);
  assert.ok(c.verifiableCheck?.question, `Falta pregunta en ${c.id}`);
  const opts = c.verifiableCheck.options || [];
  assert.equal(opts.filter((o) => o.ok).length, 2, `${c.id} debe aceptar 2 soluciones equivalentes válidas`);
  assert.equal(opts.filter((o) => !o.ok).length, 2, `${c.id} debe incluir 2 fallos categorizados`);
  for (const o of opts.filter((x) => !x.ok)) errKinds.add(o.errorKind);
}
for (const k of ["mascara", "gateway", "ruta", "lectura-evidencia"]) {
  assert.ok(errKinds.has(k), `Falta categoría de error: ${k}`);
}

const MIME = { ".html":"text/html; charset=utf-8", ".js":"application/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".json":"application/json; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png", ".webp":"image/webp", ".woff2":"font/woff2", ".wasm":"application/wasm" };
const requests = [];
const srv = await new Promise((res) => {
  const s = http.createServer((req, resp) => {
    const raw = (req.url || "/").split("?")[0];
    requests.push(raw);
    const p = path.join(ROOT, decodeURIComponent(raw).replace(/^\/$/, "/index.html"));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { resp.writeHead(404); resp.end(); return; }
    resp.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
    fs.createReadStream(p).pipe(resp);
  });
  s.listen(0, "127.0.0.1", () => res(s));
});

let browser;
try {
  browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html#redes-practica-final`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-redes-pf-case="rp-12"]');
  assert.equal(await page.locator("[data-redes-pf-case]").count(), 12);

  // rp-09 (sucursal sin salida): fallo de máscara, válida primaria y alternativa válida
  await page.click('[data-redes-pf-opt="rp-09:c"]');
  assert.match(await page.textContent('[data-redes-pf-check-fb="rp-09"]'), /\[mascara\]/);
  await page.click('[data-redes-pf-opt="rp-09:a"]');
  assert.match(await page.textContent('[data-redes-pf-check-fb="rp-09"]'), /Solución válida aceptada/);
  await page.click('[data-redes-pf-opt="rp-09:b"]');
  assert.match(await page.textContent('[data-redes-pf-check-fb="rp-09"]'), /Alternativa válida aceptada/);

  // Entrega abierta + autoevaluación separada de revisión + recarga
  await page.fill('[data-redes-pf-field="rp-09:symptom"]', "Ping Sede A -> ERP Sede B falla.");
  await page.fill('[data-redes-pf-field="rp-09:hypothesis"]', "Falta ruta de retorno en R-SedeB.");
  await page.fill('[data-redes-pf-field="rp-09:evidence"]', "show ip route en R-SedeB solo tiene default ISP.");
  await page.fill('[data-redes-pf-field="rp-09:closure"]', "Agregar ruta 10.10.0.0/24 via tun0 y validar TCP/443.");
  await page.check('[data-redes-pf-selfeval="rp-09"]');
  assert.match(await page.textContent('[data-redes-pf-status="rp-09"]'), /autoevaluada con pauta \(revisión humana pendiente\)/i);

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-redes-pf-check-fb="rp-09"]');
  assert.match(await page.textContent('[data-redes-pf-check-fb="rp-09"]'), /Alternativa válida aceptada/);
  assert.match(await page.textContent('[data-redes-pf-status="rp-09"]'), /autoevaluada con pauta/i);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow en #redes-practica-final a 390px");
  assert.equal(requests.some((r) => /redes.*wasm|simulador/i.test(r)), false, "No debe solicitar WASM del simulador retirado");
  assert.deepEqual(errors, [], errors.join("\n"));
  console.log("✅ test-redes-fichas OK (12 fichas verificables, 2 soluciones equivalentes, 4 tipos de error, recarga, 0 WASM retirado, 390px sin overflow).");
} finally {
  if (browser) await browser.close();
  srv.close();
}
