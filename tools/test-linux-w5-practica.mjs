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

  // 6. Certamen #linux-m01-examen: devolución vinculada a examId + attemptId, aislamiento de práctica e intento previo
  await page.goto(`http://127.0.0.1:${srv.address().port}/index.html#linux-m01-examen`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-hub-practice-section="linux-m01-examen"]');

  // Entrega incompleta (solo alternativa) -> no se agrega al historial ni aprueba
  await page.locator('[data-hub-q] button[data-opt-id="a"]').click();
  await page.getByRole("button", { name: "Registrar resultado" }).click();
  assert.match(await page.textContent("#hub-exam-submit-msg"), /Entrega incompleta/i);
  assert.equal(await page.locator("[data-hub-attempt]").count(), 0);

  // Pauta oculta antes de entregar
  assert.equal(await page.locator('[data-hub-pauta="linux-m01-examen"]').isHidden(), true, "La pauta debe estar oculta antes de entregar");

  // Copiar evidencia de la práctica guiada (/tmp/nexo-p1/.env.example) NO satisface el incidente inédito
  await page.fill('[data-hub-evidence="linux-m01-examen"]', "ls -l /tmp/nexo-p1/.env.example -> -rw-r----- root nexo; test -r OK desde /tmp");
  await page.getByRole("button", { name: "Registrar resultado" }).click();
  assert.match(await page.textContent("#hub-exam-submit-msg"), /práctica guiada/i);
  assert.equal(await page.locator("[data-hub-attempt]").count(), 0);

  // Intento #1 completo con evidencia del incidente nuevo (/opt/cobros/tarifas.conf) -> en revisión + pauta visible + export
  await page.fill('[data-hub-evidence="linux-m01-examen"]', "Hipótesis: cron falla por ruta relativa. Evidencia: /opt/cobros/tarifas.conf -rw-rw-rw-. Ajuste: ruta absoluta y chmod 640 root:cobros. Verificación desde /tmp OK.");
  await page.getByRole("button", { name: "Registrar resultado" }).click();
  await page.waitForSelector("[data-hub-attempt]");
  assert.equal(await page.locator('[data-hub-pauta="linux-m01-examen"]').isHidden(), false, "La pauta debe revelarse tras entregar");
  const lxAtt1 = await page.locator("[data-hub-attempt]").first().getAttribute("data-hub-attempt");
  await page.click(`[data-hub-export-btn="${lxAtt1}"]`);
  const lxExp = JSON.parse(await page.inputValue(`[data-hub-export="${lxAtt1}"]`));
  assert.ok(lxExp.prompt?.evidence?.includes("tarifas.conf") && Array.isArray(lxExp.rubric) && lxExp.rubric.length === 3);

  // Rechaza devolución de práctica (schema pybook_linux_review_v1)
  await page.fill('[data-hub-exam-review-input="linux-m01-examen"]', JSON.stringify({
    schema: "pybook_linux_review_v1",
    formId: "forma-a",
    reviewer: "Docente",
    passed: true,
    notes: "Devolución de práctica",
  }));
  await page.click('[data-hub-exam-apply-review="linux-m01-examen"]');
  assert.match(await page.textContent('[data-hub-exam-review-msg="linux-m01-examen"]'), /rechazada/i);
  assert.doesNotMatch(await page.textContent("#hub-exam-status"), /Aprobado/i);

  // Rechaza devolución de otro certamen / otro intento
  await page.fill('[data-hub-exam-review-input="linux-m01-examen"]', JSON.stringify({
    schema: "pybook_linux_exam_review_v1",
    examId: "linux-m02-examen",
    attemptId: lxAtt1,
    reviewer: "Docente",
    passed: true,
    score: 90,
    notes: "Otro certamen",
  }));
  await page.click('[data-hub-exam-apply-review="linux-m01-examen"]');
  assert.match(await page.textContent('[data-hub-exam-review-msg="linux-m01-examen"]'), /no coincide/i);

  // Devolución rechazada (passed:false) al intento #1 + recarga
  await page.fill('[data-hub-exam-review-input="linux-m01-examen"]', JSON.stringify({
    schema: "pybook_linux_exam_review_v1",
    examId: "linux-m01-examen",
    attemptId: lxAtt1,
    reviewer: "Docente Linux (declarado)",
    passed: false,
    score: 45,
    notes: "Falta demostrar fallo de lectura para nobody.",
  }));
  await page.click('[data-hub-exam-apply-review="linux-m01-examen"]');
  assert.match(await page.textContent("#hub-exam-status"), /Requiere ajustes/i);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#hub-exam-status");
  assert.match(await page.textContent("#hub-exam-status"), /Requiere ajustes/i);

  // Segundo intento #2
  await page.getByRole("button", { name: /Nuevo intento/ }).click();
  await page.locator('[data-hub-q] button[data-opt-id="a"]').click();
  await page.fill('[data-hub-evidence="linux-m01-examen"]', "Hipótesis: cwd de cron distinto. Evidencia: /opt/cobros/tarifas.conf 666. Ajuste: chgrp cobros; chmod 640; ruta absoluta. Verificación: sudo -u cobros-svc test -r OK, nobody FAIL.");
  await page.getByRole("button", { name: "Registrar resultado" }).click();
  assert.equal(await page.locator("[data-hub-attempt]").count(), 2);
  const lxAtt2 = await page.locator("[data-hub-attempt]").first().getAttribute("data-hub-attempt");
  assert.notEqual(lxAtt1, lxAtt2);

  // Aislamiento: una devolución APROBADA dirigida al intento #1 NO cambia la nota del intento #2
  await page.fill('[data-hub-exam-review-input="linux-m01-examen"]', JSON.stringify({
    schema: "pybook_linux_exam_review_v1",
    examId: "linux-m01-examen",
    attemptId: lxAtt1,
    reviewer: "Docente Tardío",
    passed: true,
    score: 95,
    notes: "Revisión tardía del intento 1.",
  }));
  await page.click('[data-hub-exam-apply-review="linux-m01-examen"]');
  assert.match(await page.textContent('[data-hub-exam-review-msg="linux-m01-examen"]'), /NO cambió/i);
  assert.match(await page.textContent("#hub-exam-status"), /En revisión/i);
  assert.doesNotMatch(await page.textContent("#hub-exam-status"), /Aprobado/i);

  // Rechaza suma incoherente por criterio
  await page.fill('[data-hub-exam-review-input="linux-m01-examen"]', JSON.stringify({
    schema: "pybook_linux_exam_review_v1",
    examId: "linux-m01-examen",
    attemptId: lxAtt2,
    reviewer: "Docente Linux (declarado)",
    passed: true,
    score: 92,
    notes: "Suma incoherente.",
    criteria: [{ id: "r1", points: 30, comment: "Ruta OK" }],
  }));
  await page.click('[data-hub-exam-apply-review="linux-m01-examen"]');
  assert.match(await page.textContent('[data-hub-exam-review-msg="linux-m01-examen"]'), /no coincide/i);

  // Devolución aprobada por criterio dirigida al intento #2 + identidad declarada + recarga
  await page.fill('[data-hub-exam-review-input="linux-m01-examen"]', JSON.stringify({
    schema: "pybook_linux_exam_review_v1",
    examId: "linux-m01-examen",
    attemptId: lxAtt2,
    reviewer: "Docente Linux (declarado)",
    passed: true,
    score: 92,
    notes: "Evidencia completa y permiso mínimo correcto.",
    criteria: [
      { id: "r1", points: 40, comment: "Ruta absoluta correcta." },
      { id: "r2", points: 32, comment: "Permiso 640 seguro." },
      { id: "r3", points: 20, comment: "Falta exit code literal de cron." },
    ],
  }));
  await page.click('[data-hub-exam-apply-review="linux-m01-examen"]');
  assert.match(await page.textContent("#hub-exam-status"), /Revisado · Aprobado/i);
  assert.match(await page.textContent(`[data-hub-attempt-review="${lxAtt2}"]`), /Identidad declarada/i);
  assert.match(await page.textContent(`[data-hub-attempt-review="${lxAtt2}"]`), /Permiso 640 seguro/i);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#hub-exam-status");
  assert.match(await page.textContent("#hub-exam-status"), /Revisado · Aprobado/i);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow en #linux-m01-examen a 390px");

  assert.deepEqual(errors, [], errors.join("\n"));
  console.log(`✅ test-linux-w5-practica OK (4 incidentes + certamen examId/attemptId + aislamiento + recarga + 390px, 0 errores).`);
} finally {
  if (browser) await browser.close();
  srv.close();
}
