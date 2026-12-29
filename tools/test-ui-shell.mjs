import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const SHOTS = path.join(ROOT, "test-results", "ui-shots");
const WRITE_SHOTS = process.argv.includes("--shots") || process.env.UI_SHOTS === "1";
if (WRITE_SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { ".html": "text/html;charset=utf-8", ".js": "text/javascript;charset=utf-8", ".css": "text/css;charset=utf-8", ".json": "application/json;charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const u = decodeURIComponent((req.url || "/").split("?")[0]);
      const fp = path.join(ROOT, u === "/" ? "index.html" : u.replace(/^\/+/, ""));
      if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { "Content-Type": MIME[path.extname(fp).toLowerCase()] || "application/octet-stream" });
      fs.createReadStream(fp).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` }));
  });
}

const { server, base } = await startServer();
const browser = await chromium.launch({ headless: true });
const errs = [];

try {
  // Desktop 1280x800
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errs.push(`[pageerror] ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errs.push(`[console.error] ${m.text()}`); });

  // 1. Primera visita: Progreso debe iniciar PLEGADO
  await page.goto(`${base}/#portada`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#sidebar-progress-toggle");
  await page.waitForTimeout(200);
  assert.equal(await page.locator("#sidebar-progress-toggle").getAttribute("aria-expanded"), "false", "Primera visita debe iniciar con Progreso plegado");
  assert.equal(await page.locator("#sidebar-progress-panel").isVisible(), false);
  const headerCollapsedPx = await page.locator(".sidebar-header").evaluate((el) => Math.round(el.getBoundingClientRect().height));
  assert.ok(headerCollapsedPx < 130, `Header plegado debe ser compacto (fue ${headerCollapsedPx} px)`);
  if (WRITE_SHOTS) await page.screenshot({ path: path.join(SHOTS, "after-collapsed-1280.png") });

  const sidebar = page.locator("#sidebar");
  const python = page.getByRole("button", { name: "Python", exact: true });
  const coursePanel = page.locator("#nav-children-course-python");
  assert.equal(await sidebar.evaluate((node) => getComputedStyle(node).borderRadius), "0px");
  assert.equal(await page.getByRole("button", { name: "Electrónica digital", exact: true }).count(), 0);
  await python.click();
  await coursePanel.waitFor({ state: "visible" });
  const sidebarBox = await sidebar.boundingBox();
  const panelBox = await coursePanel.boundingBox();
  assert.ok(Math.abs(panelBox.x - (sidebarBox.x + sidebarBox.width)) <= 1);
  assert.ok(Math.abs(panelBox.width - sidebarBox.width) <= 1);
  assert.ok(Math.abs(panelBox.y - sidebarBox.y) <= 1 && Math.abs(panelBox.height - sidebarBox.height) <= 1);
  assert.equal(await coursePanel.evaluate((node) => getComputedStyle(node).borderRadius), "0px 16px 16px 0px");
  const basicTrack = coursePanel.getByRole("button", { name: "Python - Básico", exact: true });
  if (await basicTrack.getAttribute("aria-expanded") !== "true") await basicTrack.click();
  const module = coursePanel.locator('[data-node-id="mod-0"] > .nav-row > .nav-module-btn');
  await module.waitFor();
  if (await module.getAttribute("aria-expanded") !== "true") await module.click();
  await coursePanel.locator('a.nav-label[href="#m0-leccion-1"]').waitFor();
  await page.keyboard.press("Escape");
  await coursePanel.waitFor({ state: "hidden" });
  assert.equal(await python.evaluate((node) => document.activeElement === node), true);

  // 2. Desplegar Progreso por teclado (Enter), verificar porcentajes alineados y enlace detallado
  await page.locator("#sidebar-progress-toggle").focus();
  await page.keyboard.press("Enter");
  assert.equal(await page.locator("#sidebar-progress-toggle").getAttribute("aria-expanded"), "true");
  assert.equal(await page.locator("#sidebar-progress-panel").isVisible(), true);
  assert.equal(await page.locator("#progress-pct").innerText(), "0%");
  assert.ok(await page.locator('a.sidebar-progress-detail-link[href="#mi-progreso"]').isVisible());

  // 3. Completar una lección y comprobar actualización dinámica del porcentaje
  await page.goto(`${base}/#m0-leccion-1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#mark-complete-btn");
  await page.click("#mark-complete-btn");
  await page.waitForTimeout(150);
  const pyPctAfter = await page.locator("#progress-pct").innerText();
  assert.equal(pyPctAfter, "1%", `Porcentaje Python debe actualizarse tras completar 1/165 (salió ${pyPctAfter})`);
  if (WRITE_SHOTS) await page.screenshot({ path: path.join(SHOTS, "after-expanded-1280.png") });

  // 4. Recargar y comprobar persistencia del estado abierto de Progreso
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#sidebar-progress-toggle");
  assert.equal(await page.locator("#sidebar-progress-toggle").getAttribute("aria-expanded"), "true", "Estado abierto debe persistir tras recargar");
  assert.equal(await page.locator("#progress-pct").innerText(), "1%");

  // 5. Panel único Personalizar + teclado Escape devuelve foco
  await page.click("#ui-custom-trigger");
  await page.waitForSelector("#ui-custom-panel");
  const githubLink = page.locator("#github-link");
  const hideGithub = page.locator("#ui-hide-github");
  assert.equal(await githubLink.isVisible(), true);
  await hideGithub.check();
  assert.equal(await githubLink.isVisible(), false);
  assert.equal(await page.getByRole("link", { name: "Repositorio GitHub", exact: true }).isVisible(), true);
  await hideGithub.uncheck();
  assert.equal(await githubLink.isVisible(), true);
  if (WRITE_SHOTS) await page.screenshot({ path: path.join(SHOTS, "after-customize-1280.png") });
  await page.keyboard.press("Escape");
  assert.equal(await page.locator("#ui-custom-panel").isVisible(), false);
  assert.equal(await page.evaluate(() => document.activeElement?.id), "ui-custom-trigger", "Esc debe devolver el foco al botón Personalizar");

  // 6. Perfil Compacto: cambia densidad, oculta herramientas secundarias, preserva scroll y sección al alternar Lectura/Compacto
  await page.evaluate(() => window.scrollTo({ top: 220, behavior: "instant" }));
  const scrollBefore = await page.evaluate(() => window.scrollY);
  await page.click("#ui-custom-trigger");
  await page.click('button[data-ui-profile="compacto"]');
  await page.waitForTimeout(100);
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-sidebar-density")), "compact");
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-hide-pomodoro")), "1");
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-hide-github")), "1");
  assert.equal(await page.evaluate((sb) => Math.abs(window.scrollY - sb) <= 2, scrollBefore), true, "Cambiar perfil no debe perder el lugar de lectura");

  // Comprobar anclaje a la misma sección incluso al cambiar ancho/tipografía entre Compacto y Lectura
  const h2TopBefore = await page.evaluate(() => {
    const h2 = [...document.querySelectorAll("#chapter-article h2")][1];
    h2.scrollIntoView({ block: "start", behavior: "instant" });
    return h2.getBoundingClientRect().top;
  });
  await page.click('button[data-ui-profile="lectura"]');
  await page.waitForTimeout(100);
  const h2TopLectura = await page.evaluate(() => [...document.querySelectorAll("#chapter-article h2")][1].getBoundingClientRect().top);
  assert.ok(Math.abs(h2TopLectura - h2TopBefore) <= 4, `Alternar a Lectura desplazó la sección: ${h2TopBefore} -> ${h2TopLectura}`);
  await page.click('button[data-ui-profile="compacto"]');
  await page.waitForTimeout(100);
  const h2TopCompacto = await page.evaluate(() => [...document.querySelectorAll("#chapter-article h2")][1].getBoundingClientRect().top);
  assert.ok(Math.abs(h2TopCompacto - h2TopBefore) <= 4, `Alternar a Compacto desplazó la sección: ${h2TopBefore} -> ${h2TopCompacto}`);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#ui-custom-trigger");
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-sidebar-density")), "compact", "Densidad compacta debe persistir tras recargar");

  // 7. Preferencias antiguas/malformadas no rompen la carga
  await page.evaluate(() => localStorage.setItem("pybook_ui_shell_prefs_v1", "{malformed"));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#ui-custom-trigger");
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-sidebar-density")), "comfortable");

  // 8. Restaurar apariencia: revierte tema/densidad/animaciones pero CONSERVA progreso guardado
  await page.click("#ui-custom-trigger");
  await page.click('button[data-ui-theme="coal"]');
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-theme")), "coal");
  await page.locator("#ui-hide-pomodoro").check();
  assert.equal(await page.locator("#pomodoro-toggle").isVisible(), false);
  await page.getByRole("button", { name: "Abrir Pomodoro" }).click();
  await page.locator("#pomodoro-menu").waitFor();
  await page.locator("#pomo-start-btn").click();
  await page.locator("#pomo-close-btn").click();
  await page.locator("#ui-custom-trigger").click();
  await page.locator("#ui-hide-pomodoro").uncheck();
  const checkboxMatchesPanel = await page.locator("#ui-hide-pomodoro").evaluate((input) =>
    getComputedStyle(input).backgroundColor === getComputedStyle(input.closest(".ui-custom-panel")).backgroundColor);
  assert.ok(checkboxMatchesPanel, "Una casilla sin marcar debe usar el fondo del panel");
  const timerButton = page.locator("#pomodoro-toggle");
  const timerText = timerButton.locator("#pomodoro-pill");
  await timerText.waitFor();
  assert.match(await timerText.innerText(), /^\d{2}:\d{2}$/);
  const buttonBox = await timerButton.boundingBox();
  const timeBox = await timerText.boundingBox();
  const timerIcon = await timerButton.locator("svg").boundingBox();
  assert.ok(timeBox.y >= timerIcon.y + timerIcon.height);
  assert.ok(timeBox.y + timeBox.height <= buttonBox.y + buttonBox.height);
  await timerButton.locator("#pomodoro-status-dot").waitFor();
  if (WRITE_SHOTS) await page.screenshot({ path: path.join(SHOTS, "personalizar-oscuro.png") });
  await page.click("#ui-restore-appearance");
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-theme")), "paper");
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-sidebar-density")), "comfortable");
  const savedProg = await page.evaluate(() => JSON.parse(localStorage.getItem("pybook_progress") || "[]"));
  assert.ok(savedProg.includes("m0-leccion-1"), "Restaurar apariencia NO debe borrar el progreso");
  await ctx.close();

  // 9. Móvil 390 px con Progreso plegado y sin overflow
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mCtx.newPage();
  mPage.on("pageerror", (e) => errs.push(`[mobile pageerror] ${e.message}`));
  await mPage.goto(`${base}/#portada`, { waitUntil: "domcontentloaded" });
  await mPage.waitForSelector("#sidebar-toggle");
  await mPage.click("#sidebar-toggle");
  await mPage.waitForTimeout(220);
  const mOverflow = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  assert.equal(mOverflow, false, "Móvil 390 px no debe tener overflow horizontal");
  assert.equal(await mPage.locator("#sidebar-progress-toggle").getAttribute("aria-expanded"), "false");
  if (WRITE_SHOTS) await mPage.screenshot({ path: path.join(SHOTS, "after-sidebar-390.png") });
  await mPage.keyboard.press("Escape");
  await mPage.locator("#ui-custom-trigger").click();
  const mobilePanel = mPage.locator("#ui-custom-panel");
  await mobilePanel.waitFor();
  const panelBounds = await mobilePanel.boundingBox();
  assert.ok(panelBounds.x >= 0 && panelBounds.x + panelBounds.width <= 390);
  await mobilePanel.locator("#ui-restore-appearance").scrollIntoViewIfNeeded();
  if (WRITE_SHOTS) await mPage.screenshot({ path: path.join(SHOTS, "personalizar-movil.png") });
  await mCtx.close();

  assert.equal(errs.length, 0, `Errores detectados:\n${errs.join("\n")}`);
  console.log(`✅ test-ui-shell OK (header plegado ${headerCollapsedPx} px vs. 247 px antes, % dinámico, perfiles, Restaurar apariencia preserva progreso, móvil 390 px, 0 errores)`);
} finally {
  await browser.close();
  server.close();
}
