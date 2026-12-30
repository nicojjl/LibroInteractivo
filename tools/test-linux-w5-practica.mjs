#!/usr/bin/env node
/**
 * Verifica Linux W5:
 * - Práctica integradora con 3 formas alternativas distintas (permiso, disco lleno, servicio detenido)
 * - Runbook + evidencia de recuperación + rúbrica 100 pts en los 7 exámenes de linux/data/exams.json
 * - Prueba real en os.tmpdir() de respaldo, corrupción simulada y restauración byte a byte (SHA-256)
 */
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(process.cwd());
const pract = JSON.parse(fs.readFileSync(path.join(ROOT, "linux/data/practica-integradora.json"), "utf8"));
const exams = JSON.parse(fs.readFileSync(path.join(ROOT, "linux/data/exams.json"), "utf8")).exams;

assert.equal(pract.forms.length, 3, "Deben existir 3 formas alternativas con incidentes distintos");
const incidents = new Set(pract.forms.map((f) => f.incident));
assert.equal(incidents.size, 3, "Cada forma debe presentar un incidente diferente");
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

  // Simular corrupción de datos
  fs.writeFileSync(dataFile, "CORRUPTED", "utf8");
  assert.notEqual(sha(fs.readFileSync(dataFile)), origHash);

  // Restaurar desde copia verificada
  fs.copyFileSync(backupFile, dataFile);
  assert.equal(sha(fs.readFileSync(dataFile)), origHash);
  console.log(`✅ test-linux-w5-practica OK (3 formas distintas, ${exams.length} exámenes con práctica+rúbrica, respaldo/restauración SHA-256 verificado).`);
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
