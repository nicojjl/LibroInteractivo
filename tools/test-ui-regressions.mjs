import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const MIME = { ".html": "text/html;charset=utf-8", ".js": "text/javascript;charset=utf-8", ".mjs": "text/javascript;charset=utf-8", ".wasm": "application/wasm", ".css": "text/css;charset=utf-8", ".json": "application/json;charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };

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

const ROUTES = [
  "portada",
  "m0-leccion-1",
  "ingles-diagnostico",
  "ingles-anki",
  "optimizacion-bienvenida",
  "tel335-bienvenida",
  "redes-laboratorio",
];

const { server, base } = await startServer();
const browser = await chromium.launch({ headless: true });
const errs = [];
const timings = {};

try {
  // Escritorio 1280x800
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errs.push(`[pageerror] ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errs.push(`[console.error] ${m.text()}`); });

  const tOpen0 = Date.now();
  await page.goto(`${base}/#portada`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".welcome-course");
  timings.openBookMs = Date.now() - tOpen0;

  // La portada muestra todos los cursos vigentes.
  assert.equal(await page.locator(".tldr-box").count(), 0, "Portada no debe repetir el recuadro 'En 30 segundos'");
  assert.deepEqual(
    await page.locator(".welcome-course").evaluateAll(cards => cards.map(card => card.getAttribute("href"))),
    ["#m0-leccion-1", "#ingles-diagnostico", "#optimizacion-bienvenida", "#tel335-bienvenida",
      "#redes-bienvenida", "#db-bienvenida", "#ia-bienvenida", "#aed-bienvenida", "#linux-bienvenida"],
    "Portada debe enlazar a los nueve cursos vigentes en el orden del índice",
  );

  // Medir desplegar Progreso
  timings.expandProgressMs = await page.evaluate(() => new Promise((resolve) => {
    const btn = document.getElementById("sidebar-progress-toggle");
    const t0 = performance.now();
    btn.click();
    requestAnimationFrame(() => resolve(Number((performance.now() - t0).toFixed(2))));
  }));
  assert.equal(await page.locator("#sidebar-progress-toggle").getAttribute("aria-expanded"), "true");

  // Medir abrir Personalizar y cambiar tema en los 4 temas
  timings.openCustomizeMs = await page.evaluate(() => new Promise((resolve) => {
    const btn = document.getElementById("ui-custom-trigger");
    const t0 = performance.now();
    btn.click();
    requestAnimationFrame(() => resolve(Number((performance.now() - t0).toFixed(2))));
  }));
  const themeSw = [];
  for (const th of ["light", "coal", "ayu", "paper"]) {
    const dt = await page.evaluate((t) => new Promise((resolve) => {
      const b = document.querySelector(`button[data-ui-theme="${t}"]`);
      const t0 = performance.now();
      b.click();
      requestAnimationFrame(() => resolve(Number((performance.now() - t0).toFixed(2))));
    }), th);
    themeSw.push(dt);
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-theme")), th);
  }
  timings.themeSwitchMaxMs = Math.max(...themeSw);
  await page.keyboard.press("Escape");

  // Completar M0-L1 y verificar 1% persistente tras recarga
  const tLesson0 = Date.now();
  await page.goto(`${base}/#m0-leccion-1`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#mark-complete-btn");
  timings.openLessonMs = Date.now() - tLesson0;
  await page.click("#mark-complete-btn");
  await page.waitForTimeout(120);
  assert.equal(await page.locator("#progress-pct").innerText(), "1%");

  // Comprobar texto ampliado al 200% (sin overflow de página)
  await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
  await page.waitForTimeout(100);
  const zoomOverflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 2);
  assert.equal(zoomOverflow, false, "Texto al 200% no debe desbordar horizontalmente la página");
  await page.evaluate(() => { document.documentElement.style.fontSize = ""; });

  // Recorrer los 7 destinos representativos en escritorio
  for (const r of ROUTES) {
    await page.goto(`${base}/#${r}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(300);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(ov, false, `Escritorio 1280 px en #${r} no debe tener overflow horizontal`);
  }

  // Restaurar apariencia preserva progreso 1%
  await page.click("#ui-custom-trigger");
  await page.click("#ui-restore-appearance");
  const prog = await page.evaluate(() => JSON.parse(localStorage.getItem("pybook_progress") || "[]"));
  assert.ok(prog.includes("m0-leccion-1"));
  await ctx.close();

  // Móvil 390 px: todas las rutas representativas + abrir índice
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mCtx.newPage();
  mPage.on("pageerror", (e) => errs.push(`[mobile pageerror] ${e.message}`));
  for (const r of ROUTES) {
    await mPage.goto(`${base}/#${r}`, { waitUntil: "domcontentloaded" });
    await mPage.waitForTimeout(280);
    const ov = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(ov, false, `Móvil 390 px en #${r} no debe tener overflow horizontal`);
  }
  await mCtx.close();

  // Continuar entre cursos: Python -> Aplicación web -> Inglés -> recarga -> referencia inválida
  const cCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const cPage = await cCtx.newPage();
  cPage.on("pageerror", (e) => errs.push(`[continuar pageerror] ${e.message}`));
  const steps = [
    { hash: "#m0-leccion-1", course: "python", ready: () => Boolean(document.getElementById("mark-complete-btn")) },
    { hash: "#tel335-m01-l1", course: "tel335", ready: () => Boolean(document.querySelector(".tel335-lesson h1")) },
    { hash: "#ingles-a1-u1-l1", course: "ingles", ready: () => document.body.dataset.level === "A1" && /U1-L1|Primer contacto|Hello/i.test(document.title + " " + (document.querySelector("#chapter-content h1, article h1")?.textContent || "")) },
  ];
  let prevTitle = "";
  for (const s of steps) {
    await cPage.goto(`${base}/${s.hash}`, { waitUntil: "domcontentloaded" });
    await cPage.waitForFunction(s.ready);
    await cPage.waitForFunction((h) => {
      try { return JSON.parse(localStorage.getItem("pybook_last_chapter_v1") || '""') === h.slice(1); }
      catch { return false; }
    }, s.hash);
    await cPage.goto(`${base}/#portada`, { waitUntil: "domcontentloaded" });
    const title = await cPage.waitForFunction(
      ({ h, c, prev }) => {
        const cta = document.getElementById("portada-primary-cta");
        const titleEl = cta?.querySelector(".welcome-cta-title");
        const recentCards = document.querySelectorAll('.welcome-course[data-recent="true"]');
        const card = document.querySelector(`.welcome-course[data-course-key="${c}"]`);
        const t = (titleEl?.innerText || "").trim();
        if (
          cta?.classList.contains("has-recent")
          && cta.getAttribute("href") === h
          && recentCards.length === 1
          && card?.getAttribute("data-recent") === "true"
          && t.length > 0
          && t !== prev
        ) return t;
        return false;
      },
      { h: s.hash, c: s.course, prev: prevTitle }
    ).then((handle) => handle.jsonValue());
    assert.ok(title.length > 0 && title !== prevTitle, `El título de Continuar debe cambiar en ${s.course}: '${title}'`);
    assert.equal(await cPage.locator('.welcome-course[data-recent="true"]').count(), 1, `Solo una tarjeta reciente (${s.course})`);
    assert.match(await cPage.locator(`.welcome-course[data-course-key="${s.course}"] .welcome-recent-tag`).innerText(), /Reciente/i);
    prevTitle = title;
  }

  // Último destino (Inglés) se conserva tras recargar
  await cPage.reload({ waitUntil: "domcontentloaded" });
  await cPage.waitForFunction(() => {
    const cta = document.getElementById("portada-primary-cta");
    return cta?.classList.contains("has-recent") && cta.getAttribute("href") === "#ingles-a1-u1-l1";
  });
  assert.equal((await cPage.locator(".welcome-cta-title").innerText()).trim(), prevTitle);
  assert.equal(await cPage.locator('.welcome-course[data-course-key="ingles"]').getAttribute("data-recent"), "true");

  // Referencia inválida -> vuelve a Explorar cursos sin tarjeta reciente
  for (const bad of ["capitulo-que-no-existe", "tel335-m99-l99"]) {
    await cPage.evaluate((b) => localStorage.setItem("pybook_last_chapter_v1", JSON.stringify(b)), bad);
    await cPage.reload({ waitUntil: "domcontentloaded" });
    await cPage.waitForSelector("#portada-primary-cta");
    await cPage.waitForTimeout(250);
    assert.match(await cPage.locator("#portada-primary-cta").innerText(), /Explorar cursos/);
    assert.equal(await cPage.locator('.welcome-course[data-recent="true"]').count(), 0);
  }
  await cCtx.close();

  assert.equal(errs.length, 0, `Errores detectados:\n${errs.join("\n")}`);
  console.log(JSON.stringify({
    device: { platform: `${os.platform()} ${os.release()}`, cpu: os.cpus()[0]?.model, ramGB: Number((os.totalmem() / 1024 ** 3).toFixed(1)), chromium: browser.version() },
    timings,
    checkedRoutesDesktop: ROUTES.length,
    checkedRoutesMobile: ROUTES.length,
    pageErrors: 0,
  }, null, 2));
  console.log("✅ test-ui-regressions OK (rutas de cursos, Anki y Redes en 1280 px y 390 px, zoom 200%, 4 temas, progreso 1% persistente, 0 errores)");
} finally {
  await browser.close();
  server.close();
}
