#!/usr/bin/env node
/**
 * Verifica los 5 proyectos guiados en los 4 temas (paper, light, coal, ayu)
 * a 1280 px y 390 px en Chromium real:
 * - Detecta combinaciones inválidas (fondo claro + texto claro / fondo oscuro + texto oscuro)
 * - Verifica contraste WCAG AA (>= 4.5:1 texto normal, >= 3.0:1 bordes/botones grandes/estados)
 * - Cambia de tema con el proyecto abierto comprobando actualización de superficies y conservación del borrador
 * - Guarda capturas de Cierre de caja en los 4 temas (1280 px) y en Oscuro (390 px)
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const SHOT_DIR = path.join(ROOT, "test-results/proy-temas");
fs.mkdirSync(SHOT_DIR, { recursive: true });

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".zip": "application/zip",
  ".whl": "application/octet-stream",
};

const PROJECTS = [
  "proy-cierre-caja",
  "proy-inventario-tienda",
  "proy-ordenes-servicio",
  "proy-conciliacion-pagos",
  "proy-reservas-sqlite",
];
const THEMES = ["paper", "light", "coal", "ayu"];

const server = http.createServer((req, res) => {
  const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
  const fp = path.join(ROOT, urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, ""));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404);
    res.end("Not found");
    return;
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(fp).toLowerCase()] || "application/octet-stream" });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const baseUrl = `http://127.0.0.1:${server.address().port}/index.html`;

async function auditTheme(page, projectId, theme) {
  return page.evaluate(({ projectId, theme }) => {
    function parseRgb(str) {
      const m = String(str || "").match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
      if (!m) return null;
      return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
    }
    function relLum([r, g, b]) {
      const f = (v) => {
        const s = v / 255;
        return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
      };
      return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
    }
    function effectiveBg(el) {
      let cur = el;
      while (cur && cur.nodeType === 1) {
        const c = parseRgb(getComputedStyle(cur).backgroundColor);
        if (c && c[3] > 0.85) return c;
        cur = cur.parentElement;
      }
      return parseRgb(getComputedStyle(document.body).backgroundColor) || [255, 255, 255, 1];
    }
    function contrast(fg, bg) {
      const l1 = relLum(fg);
      const l2 = relLum(bg);
      return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
    }

    const selectors = [
      ".proy-hero",
      ".proy-hero h1",
      ".proy-card",
      ".proy-kicker",
      ".proy-pill",
      ".proy-step",
      ".proy-step summary",
      ".proy-btn",
      ".proy-btn-primary",
      ".proy-editor",
      ".proy-pre",
      "#proy-stdout",
      ".proy-panel-sub",
      ".proy-table th",
      ".proy-table td",
      ".proy-status-skip",
    ];
    const issues = [];
    const checked = [];
    const bodyBg = effectiveBg(document.body);
    const bodyLum = relLum(bodyBg);
    for (const sel of selectors) {
      const el = document.querySelector(sel);
      if (!el) continue;
      const cs = getComputedStyle(el);
      const fg = parseRgb(cs.color);
      const bg = effectiveBg(el);
      if (!fg || !bg) continue;
      const lFg = relLum(fg);
      const lBg = relLum(bg);
      const ratio = contrast(fg, bg);
      checked.push({ sel, ratio: Number(ratio.toFixed(2)), lBg: Number(lBg.toFixed(2)), lFg: Number(lFg.toFixed(2)) });

      if (lBg > 0.5 && lFg > 0.5) {
        issues.push(`${projectId}/${theme} ${sel}: fondo claro + texto claro (bg=${cs.backgroundColor}, fg=${cs.color}, ratio=${ratio.toFixed(2)})`);
      }
      if (lBg < 0.2 && lFg < 0.2) {
        issues.push(`${projectId}/${theme} ${sel}: fondo oscuro + texto oscuro (bg=${cs.backgroundColor}, fg=${cs.color}, ratio=${ratio.toFixed(2)})`);
      }
      if (ratio < 4.5) {
        issues.push(`${projectId}/${theme} ${sel}: contraste insuficiente ${ratio.toFixed(2)}:1 < 4.5:1 (bg=${cs.backgroundColor}, fg=${cs.color})`);
      }
      // En temas oscuros, hero/card/step no deben quedar en blanco puro
      if ((theme === "coal" || theme === "ayu") && [".proy-hero", ".proy-card", ".proy-step"].includes(sel) && lBg > 0.25) {
        issues.push(`${projectId}/${theme} ${sel}: superficie demasiado clara en tema oscuro (lBg=${lBg.toFixed(2)}, bodyLum=${bodyLum.toFixed(2)})`);
      }
      // En temas claros, hero/card/step deben conservar fondo claro
      if ((theme === "paper" || theme === "light") && [".proy-hero", ".proy-card", ".proy-step"].includes(sel) && lBg < 0.65) {
        issues.push(`${projectId}/${theme} ${sel}: superficie demasiado oscura en tema claro (lBg=${lBg.toFixed(2)})`);
      }
    }
    const overflow = document.documentElement.scrollWidth - window.innerWidth;
    return { issues, checked, overflow, heroBg: getComputedStyle(document.querySelector(".proy-hero")).backgroundColor };
  }, { projectId, theme });
}

const browser = await chromium.launch({ headless: true });
const errors = [];
try {
  // Desktop 1280 px
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(`pageerror: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error") errors.push(`console.error: ${m.text()}`); });

  for (const pid of PROJECTS) {
    await page.goto(`${baseUrl}#${pid}`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".proy-hero h1");
    await page.waitForSelector('link[data-proy-css="css/proyecto-guiado.css"]', { state: "attached" });
    await page.waitForTimeout(120);

    // Abrir pista y respuesta en paso 1 para revisar .proy-panel-sub y .proy-pre
    await page.locator("#det-paso-1 button", { hasText: "Ver pista" }).click();
    await page.locator("#det-paso-1 button", { hasText: "Ver respuesta" }).click();

    // Escribir borrador y comprobar que se conserva al cambiar entre los 4 temas
    const original = await page.inputValue("#proy-editor");
    const draft = `${original}\n# borrador-tema-${pid}`;
    await page.fill("#proy-editor", draft);

    // Simular estado de error en #proy-stdout para auditar legibilidad del error en los 4 temas
    const heroBgs = new Set();
    for (const theme of THEMES) {
      await page.evaluate((t) => {
        document.documentElement.setAttribute("data-theme", t);
        const out = document.querySelector("#proy-stdout");
        if (out) { out.classList.add("is-error"); out.textContent = "SyntaxError: error simulado de prueba"; }
      }, theme);
      await page.waitForTimeout(60);

      const res = await auditTheme(page, pid, theme);
      assert.deepEqual(res.issues, [], `Problemas de contraste en ${pid} (${theme}):\n${res.issues.join("\n")}`);
      assert.ok(res.overflow <= 1, `Overflow 1280px en ${pid} (${theme}): ${res.overflow}`);
      heroBgs.add(res.heroBg);
      assert.equal(await page.inputValue("#proy-editor"), draft, `El borrador debe conservarse al cambiar a ${theme}`);

      // Comprobar también contraste explícito de #proy-stdout.is-error
      const errContrast = await page.evaluate(() => {
        const parse = (s) => { const m = s.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/); return [Number(m[1]), Number(m[2]), Number(m[3])]; };
        const lum = ([r,g,b]) => { const f=(v)=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);}; return 0.2126*f(r)+0.7152*f(g)+0.0722*f(b); };
        const el = document.querySelector("#proy-stdout.is-error");
        const cs = getComputedStyle(el);
        const l1 = lum(parse(cs.color)), l2 = lum(parse(cs.backgroundColor));
        return (Math.max(l1,l2)+0.05)/(Math.min(l1,l2)+0.05);
      });
      assert.ok(errContrast >= 4.5, `Contraste insuficiente en #proy-stdout.is-error (${pid}/${theme}): ${errContrast.toFixed(2)}`);

      if (pid === "proy-cierre-caja") {
        // Restaurar salida neutra en captura o dejar muestra limpia
        await page.evaluate(() => {
          const out = document.querySelector("#proy-stdout");
          if (out) { out.classList.remove("is-error"); out.textContent = "Cantidad: 4\nTotal: 20000\nPromedio: 5000.00"; }
        });
        await page.screenshot({ path: path.join(SHOT_DIR, `cierre-caja-${theme}-1280.png`), fullPage: true });
      }
    }
    assert.ok(heroBgs.size >= 4, `Las superficies de ${pid} deben cambiar en los 4 temas (bgs: ${[...heroBgs].join(", ")})`);
  }
  await ctx.close();

  // Móvil 390 px en los 5 proyectos en Oscuro (coal) y Noche (ayu)
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mCtx.newPage();
  for (const pid of PROJECTS) {
    await mPage.goto(`${baseUrl}#${pid}`, { waitUntil: "domcontentloaded" });
    await mPage.waitForSelector(".proy-hero h1");
    await mPage.waitForTimeout(100);
    for (const theme of THEMES) {
      await mPage.evaluate((t) => document.documentElement.setAttribute("data-theme", t), theme);
      const res = await auditTheme(mPage, `${pid}-390`, theme);
      assert.deepEqual(res.issues, [], `Problemas móviles en ${pid} (${theme}):\n${res.issues.join("\n")}`);
      assert.ok(res.overflow <= 1, `Overflow 390px en ${pid} (${theme}): ${res.overflow}`);
    }
    if (pid === "proy-cierre-caja") {
      await mPage.evaluate(() => document.documentElement.setAttribute("data-theme", "coal"));
      await mPage.screenshot({ path: path.join(SHOT_DIR, "cierre-caja-coal-390.png"), fullPage: true });
    }
  }
  await mCtx.close();

  assert.deepEqual(errors, [], `Errores reales: ${errors.join("; ")}`);
  console.log("✅ test-proyectos-temas OK (5 proyectos × 4 temas en 1280 px y 390 px, contraste >= 4.5:1, cero fondo claro + texto claro, borrador conservado, 0 errores).");
} finally {
  await browser.close();
  server.closeAllConnections?.();
  server.close();
}
