#!/usr/bin/env node
/**
 * Prueba E2E real de ReservaSala (interfaz + API REST + persistencia en disco tras reinicio).
 * Comprueba en Chromium a 390 px:
 *  - validación 422 en entrada vacía/inválida
 *  - alta 201 + recarga conserva el registro
 *  - detención y reinicio real de server.mjs conserva el registro en disco
 *  - repetición del mismo bloque devuelve 409 sin duplicados
 *  - fixture controlado 500 preserva borrador y permite recuperación 201
 *  - 0 overflow horizontal a 390 px
 */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SERVER_PATH = path.join(ROOT, "tel335/reservasala-app/server.mjs");

function startServer(dataFile) {
  return new Promise((resolve, reject) => {
    const proc = spawn(process.execPath, [SERVER_PATH, "--port", "0", "--data", dataFile, "--allow-fault-fixture"], {
      stdio: ["ignore", "pipe", "pipe"],
    });
    let out = "";
    const timer = setTimeout(() => { proc.kill(); reject(new Error("Timeout iniciando server.mjs")); }, 8000);
    proc.stdout.on("data", (chunk) => {
      out += chunk.toString();
      const m = /RESERVASALA_READY\s+(http:\/\/127\.0\.0\.1:\d+)/.exec(out);
      if (m) {
        clearTimeout(timer);
        resolve({ proc, url: m[1] });
      }
    });
    proc.on("exit", (code) => {
      clearTimeout(timer);
      if (!out.includes("RESERVASALA_READY")) reject(new Error(`server.mjs salió con ${code}`));
    });
  });
}

function stopServer(proc) {
  return new Promise((resolve) => {
    if (!proc || proc.exitCode !== null) return resolve();
    proc.once("exit", () => resolve());
    proc.kill();
  });
}

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "reservasala-e2e-"));
const dataFile = path.join(tmpDir, "reservas.json");
const { chromium } = await import("@playwright/test");
let srv = null;
let browser = null;
try {
  srv = await startServer(dataFile);
  browser = await chromium.launch({ headless: true });
  const page = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  const pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(String(e)));

  await page.goto(srv.url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#rs-list li");
  assert.match(await page.textContent("#health-pill"), /Servicio activo/);

  // 1. Entrada vacía (fecha vacía) => HTTP 422
  await page.fill("#rs-date", "");
  await page.click("#rs-submit");
  await page.waitForFunction(() => /422/.test(document.querySelector("#rs-status")?.textContent || ""));

  // 2. Alta válida => HTTP 201 + recarga
  await page.selectOption("#rs-room", "sala-b");
  await page.fill("#rs-date", "2026-10-20");
  await page.selectOption("#rs-slot", "14:00-15:00");
  await page.fill("#rs-note", "Defensa H6");
  await page.click("#rs-submit");
  await page.waitForFunction(() => /HTTP 201/.test(document.querySelector("#rs-status")?.textContent || ""));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#rs-list li");
  assert.match(await page.textContent("#rs-list"), /Defensa H6/);

  // 3. Reiniciar proceso real del servidor y verificar persistencia en disco
  await stopServer(srv.proc);
  srv = await startServer(dataFile);
  await page.goto(srv.url, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#rs-list li");
  assert.match(await page.textContent("#rs-list"), /Defensa H6/, "El registro debe sobrevivir al reinicio del servidor");

  // 4. Repetir misma sala/fecha/bloque => HTTP 409 sin duplicados
  await page.selectOption("#rs-room", "sala-b");
  await page.fill("#rs-date", "2026-10-20");
  await page.selectOption("#rs-slot", "14:00-15:00");
  await page.click("#rs-submit");
  await page.waitForFunction(() => /HTTP 409/.test(document.querySelector("#rs-status")?.textContent || ""));
  const storedAfter409 = JSON.parse(fs.readFileSync(dataFile, "utf8")).reservations;
  const dupCount = storedAfter409.filter((r) => r.roomId === "sala-b" && r.date === "2026-10-20" && r.slot === "14:00-15:00" && r.status === "CONFIRMED").length;
  assert.equal(dupCount, 1, "409 no debe crear duplicados en reservas.json");

  // 5. Fixture controlado 500 => borrador intacto, luego recuperación 201 en otro bloque
  await page.selectOption("#rs-slot", "15:00-16:00");
  await page.fill("#rs-note", "Recuperación post-500");
  await page.check("#rs-fault-500");
  await page.click("#rs-submit");
  await page.waitForFunction(() => /HTTP 500/.test(document.querySelector("#rs-status")?.textContent || ""));
  assert.equal(await page.inputValue("#rs-note"), "Recuperación post-500", "Error 500 debe conservar el borrador");
  assert.equal(await page.isVisible("#rs-retry"), true, "Debe ofrecer botón Reintentar");

  await page.uncheck("#rs-fault-500");
  await page.click("#rs-retry");
  await page.waitForFunction(() => /HTTP 201/.test(document.querySelector("#rs-status")?.textContent || ""));
  assert.match(await page.textContent("#rs-list"), /Recuperación post-500/);

  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1), false, "Overflow horizontal en ReservaSala a 390px");
  assert.deepEqual(pageErrors, [], pageErrors.join("\n"));
  console.log("✅ test-tel335-reservasala-e2e OK (422, 201, recarga, reinicio real, 409 sin duplicados, 500 con recuperación y 390px sin overflow).");
} finally {
  if (browser) await browser.close();
  await stopServer(srv?.proc);
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
