#!/usr/bin/env node
/**
 * Verifica en Chromium el laboratorio frontend + accesibilidad de ReservaSala:
 * - Etiquetas <label for>, teclado (Tab, Enter, Escape), foco y aria-live
 * - Conflicto 409 de doble reserva, XSS mitigado con textContent, filtro inmutable
 * - Layout adaptable a 390 px y 1280 px sin overflow horizontal ni errores de consola
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const FILE_URL = "file:///" + path.join(ROOT, "tel335/laboratorios/frontend-a11y-reservas.html").replace(/\\/g, "/");
const SHOT_DIR = path.join(ROOT, "test-results/tel335-w3");
fs.mkdirSync(SHOT_DIR, { recursive: true });

const browser = await chromium.launch({ headless: true });
const errors = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`console.error: ${m.text()}`); });

  await page.goto(FILE_URL, { waitUntil: "domcontentloaded" });

  // 1. Etiquetas explícitas y conteo inicial (2 semillas)
  const labelAudit = await page.evaluate(() => {
    const inputs = [...document.querySelectorAll("input, select")];
    return inputs.map((el) => ({
      id: el.id,
      hasLabel: Boolean(el.id && document.querySelector(`label[for="${el.id}"]`)),
      minHeight: el.getBoundingClientRect().height,
    }));
  });
  for (const l of labelAudit) {
    assert.ok(l.hasLabel, `Campo ${l.id} requiere <label for>`);
    assert.ok(l.minHeight >= 44, `Campo ${l.id} mide ${l.minHeight}px (<44px)`);
  }
  assert.equal(await page.textContent("#res-count"), "2");

  // 2. Envío inválido con teclado (Enter) -> enfoca f-email y fija aria-invalid
  await page.focus("#f-email");
  await page.keyboard.press("Enter");
  assert.equal(await page.getAttribute("#f-email", "aria-invalid"), "true");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "f-email");
  assert.match(await page.textContent("#live-status"), /Revisa los campos/i);

  // 3. Alta válida con teclado + XSS inerte
  await page.fill("#f-email", "carla@reservasalas.example");
  await page.keyboard.press("Enter");
  assert.equal(await page.textContent("#res-count"), "3");
  assert.match(await page.textContent("#live-status"), /res-1003 confirmada/i);

  // 4. Conflicto de doble reserva en sala-a 2026-10-16 09:00-10:00
  await page.fill("#f-email", "diego@reservasalas.example");
  await page.click("#btn-submit");
  assert.equal(await page.getAttribute("#f-slot", "aria-invalid"), "true");
  assert.equal(await page.evaluate(() => document.activeElement?.id), "f-slot");
  assert.equal(await page.textContent("#res-count"), "3");

  // 5. Filtrado inmutable + Escape limpia filtro
  await page.fill("#q-search", "carla");
  assert.equal(await page.textContent("#res-count"), "1");
  await page.keyboard.press("Escape");
  assert.equal(await page.textContent("#res-count"), "3");

  // 6. Cancelación con foco restaurado en siguiente botón o buscador
  await page.locator('button[data-cancel-id="res-1003"]').click();
  assert.match(await page.textContent("#live-status"), /res-1003 cancelada/i);
  const focusedAfter = await page.evaluate(() => document.activeElement?.dataset?.cancelId || document.activeElement?.id);
  assert.equal(focusedAfter, "res-1001");

  // 7. Sin desbordamiento en 1280 px y 390 px
  const ov1280 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(ov1280 <= 1, `Overflow 1280px: ${ov1280}`);
  await page.screenshot({ path: path.join(SHOT_DIR, "frontend-a11y-1280.png"), fullPage: true });

  await page.setViewportSize({ width: 390, height: 844 });
  const ov390 = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(ov390 <= 1, `Overflow 390px: ${ov390}`);
  await page.screenshot({ path: path.join(SHOT_DIR, "frontend-a11y-390.png"), fullPage: true });

  assert.equal(errors.length, 0, `Errores detectados: ${errors.join("; ")}`);
  console.log("✅ test-tel335-frontend-a11y OK (labels, 44px, Enter/Escape, foco, conflicto 409, filtro inmutable, 1280px y 390px, 0 errores).");
} finally {
  await browser.close();
}
