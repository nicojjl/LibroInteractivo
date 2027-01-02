#!/usr/bin/env node
/**
 * Verifica Linux W5 + cierre de evaluación operativa:
 * - 4 formas distintas de NexoAPI (permiso, disco lleno, variable ausente y unidad systemd ruta/permiso)
 * - Entorno reproducible, estado inicial, resultado esperado y rollback en las 4 formas
 * - Prueba real en os.tmpdir() de respaldo, corrupción simulada y restauración byte a byte (SHA-256)
 * - Prueba Chromium a 390px: diagnóstico correcto, servicio que sigue fallando, evidencia incompleta,
 *   chmod 777 rechazado, recarga y carga de revisión humana explícita.
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pract = JSON.parse(fs.readFileSync(path.join(ROOT, "linux/data/practica-integradora.json"), "utf8"));
const exams = JSON.parse(fs.readFileSync(path.join(ROOT, "linux/data/exams.json"), "utf8")).exams;

assert.equal(pract.forms.length, 4, "Deben existir 4 formas distintas (incluyendo incidente systemd forma-d)");
const incidents = new Set(pract.forms.map((f) => f.incident));
assert.equal(incidents.size, 4, "Cada forma debe presentar un incidente diferente");
for (const f of pract.forms) {
  assert.ok(f.environmentSetup && f.initialState?.syntheticLog && f.expectedOperationResult && f.rollbackMethod && f.verifiableChecks, `Falta estructura reproducible en ${f.id}`);
}
assert.equal(pract.rubric.reduce((s, r) => s + r.points, 0), 100);
assert.ok(pract.deliverables.some((d) => /runbook/i.test(d)));
assert.ok(pract.deliverables.some((d) => /restauraci/i.test(d)));

for (const ex of exams) {
  assert.equal(ex.format, "practica-con-rubrica", `${ex.id} debe incluir práctica con rúbrica`);
  assert.ok(ex.practiceTask && ex.practiceTask.length > 20, `${ex.id} requiere practiceTask`);
  assert.equal(ex.rubric.reduce((s, r) => s + r.points, 0), 100, `${ex.id} rúbrica debe sumar 100 pts`);
}

// Prueba real de respaldo -> pérdida/corrupción -> restauración byte a byte (SHA-256)
const sha = (buf) => crypto.createHash("sha256").update(buf).digest("hex");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "nexo-linux-w5-"));
try {
  const dataFile = path.join(tmp, "nexo-data.json");
  const backupFile = path.join(tmp, "backup", "nexo-data.json.bak");
  const payload = JSON.stringify({ service: "NexoAPI", records: [{ id: 1, ok: true }] });
  fs.mkdirSync(path.dirname(backupFile), { recursive: true });
  fs.writeFileSync(dataFile, payload, "utf8");
  const origHash = sha(fs.readFileSync(dataFile));
  fs.copyFileSync(dataFile, backupFile);
  assert.equal(sha(fs.readFileSync(backupFile)), origHash);
  fs.writeFileSync(dataFile, "CORRUPTED", "utf8");
  assert.notEqual(sha(fs.readFileSync(dataFile)), origHash);
  fs.copyFileSync(backupFile, dataFile);
  assert.equal(sha(fs.readFileSync(dataFile)), origHash);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}

// Verificación en Chromium (390 px): #linux-laboratorios
const MIME = { ".html":"text/html; charset=utf-8", ".js":"application/javascript; charset=utf-8", ".mjs":"application/javascript; charset=utf-8", ".css":"text/css; charset=utf-8", ".json":"application/json; charset=utf-8", ".svg":"image/svg+xml", ".png":"image/png", ".woff2":"font/woff2", ".wasm":"application/wasm" };
const srv = await new Promise((res) => {
  const s = http.createServer((req, resp) => {
    const p = path.join(ROOT, decodeURIComponent((req.url || "/").split("?")[0]).replace(/^\/$/, "/index.html"));
    if (!p.startsWith(ROOT) || !fs.existsSync(p) || fs.statSync(p).isDirectory()) { resp.writeHead(404); resp.end(); return; }
    resp.writeHead(200, { "Content-Type": MIME[path.extname(p)] || "application/octet-stream" });
    fs.createReadStream(p).pipe(resp);
  });
  s.listen(0, "127.0.0.1", () => res(s));
});
const { chromium } = await import("@playwright/test");
let browser;
try {
  browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });

  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html#linux-laboratorios`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-linux-form="forma-d"]');
  assert.equal(await page.locator("[data-linux-form]").count(), 4);

  // 1. Evidencia vacía / incompleta => rechazado
  await page.click('[data-linux-eval-btn="forma-d"]');
  assert.match(await page.textContent('[data-linux-eval="forma-d"]'), /0\/4 criterios/);

  // 2. Antipatrón chmod 777 + servicio aún fallando => rechazado
  await page.fill('[data-linux-field="forma-d:hypothesis"]', "La unidad falla con status=203/EXEC por ruta relativa.");
  await page.fill('[data-linux-field="forma-d:commands"]', "chmod 777 /srv/nexo/server.js && systemctl daemon-reload");
  await page.fill('[data-linux-field="forma-d:output"]', "status=203/EXEC Cannot find module '/root/srv/nexo/server.js'");
  await page.fill('[data-linux-field="forma-d:recovery"]', "systemctl is-active -> inactive (failed) status=203/EXEC");
  await page.click('[data-linux-eval-btn="forma-d"]');
  const badText = await page.textContent('[data-linux-eval="forma-d"]');
  assert.match(badText, /antipatrón inseguro/i);
  assert.match(badText, /sigue fallando/i);

  // 3. Diagnóstico correcto + fix seguro + servicio active/200 => 4/4 auto OK, interpretativos pendientes
  await page.fill('[data-linux-field="forma-d:commands"]', "ExecStart=/usr/bin/node /srv/nexo/server.js; chown root:nexo /srv/nexo/server.js && chmod 640 /srv/nexo/server.js && systemctl daemon-reload && systemctl restart nexoapi.service");
  await page.fill('[data-linux-field="forma-d:recovery"]', "systemctl is-active nexoapi.service -> active; curl /health -> HTTP 200; READ_OK; OTHERS_DENIED");
  await page.click('[data-linux-eval-btn="forma-d"]');
  assert.match(await page.textContent('[data-linux-eval="forma-d"]'), /4\/4 criterios/);
  assert.match(await page.textContent('[data-linux-status="forma-d"]'), /pendientes de revisión/i);

  // 4. Recarga conserva campos y evaluación
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-linux-status="forma-d"]');
  assert.match(await page.textContent('[data-linux-status="forma-d"]'), /pendientes de revisión/i);
  assert.match(await page.inputValue('[data-linux-field="forma-d:commands"]'), /daemon-reload/);

  // 5. Carga explícita de revisión humana
  await page.locator('[data-linux-form="forma-d"] summary', { hasText: /Cargar revisión humana/ }).click();
  await page.fill('[data-linux-review-input="forma-d"]', JSON.stringify({
    schema: "pybook_linux_review_v1",
    formId: "forma-d",
    reviewer: "Operador Senior (declarado)",
    passed: true,
    notes: "Runbook completo, rollback probado y permiso 640 correcto.",
  }));
  await page.click('[data-linux-apply-review="forma-d"]');
  assert.match(await page.textContent('[data-linux-status="forma-d"]'), /Revisado · Aprobado/i);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-linux-review-box="forma-d"]');
  assert.match(await page.textContent('[data-linux-review-box="forma-d"]'), /Operador Senior/);

  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow en #linux-laboratorios a 390px");
  assert.deepEqual(errors, [], errors.join("\n"));
  console.log(`✅ test-linux-w5-practica OK (4 incidentes NexoAPI incl. systemd forma-d, SHA-256, Chromium 390px correcto/fallando/incompleto/recarga/revisión, 0 errores).`);
} finally {
  if (browser) await browser.close();
  srv.close();
}
