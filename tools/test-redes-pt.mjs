import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const MIME = { ".html": "text/html;charset=utf-8", ".js": "text/javascript;charset=utf-8", ".css": "text/css;charset=utf-8", ".json": "application/json;charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
const WRITE_SHOTS = process.argv.includes("--shots") || process.env.REDES_SHOTS === "1";
const SHOT_DIR = path.join(ROOT, "test-results", "redes-shots");
if (WRITE_SHOTS) fs.mkdirSync(SHOT_DIR, { recursive: true });

const srv = http.createServer((req, res) => {
  const u = decodeURIComponent((req.url || "/").split("?")[0]);
  const fp = path.join(ROOT, u === "/" ? "index.html" : u.replace(/^\/+/, ""));
  if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { "Content-Type": MIME[path.extname(fp).toLowerCase()] || "application/octet-stream" });
  fs.createReadStream(fp).pipe(res);
});

srv.listen(0, "127.0.0.1", async () => {
  const base = `http://127.0.0.1:${srv.address().port}`;
  const br = await chromium.launch({ headless: true });
  const errs = [];
  try {
    const ctx = await br.newContext({ viewport: { width: 1280, height: 800 } });
    const p = await ctx.newPage();
    p.on("pageerror", (e) => errs.push(e.message));
    p.on("console", (m) => { if (m.type() === "error") errs.push(m.text()); });

    await p.goto(`${base}/#redes-laboratorio`, { waitUntil: "domcontentloaded" });
    await p.waitForSelector(".pt-empty-hint");
    assert.equal(await p.locator(".rlab-node").count(), 0, "Modo libre debe iniciar vacío");

    await p.click('button:has-text("+ PC")');
    await p.click('button:has-text("+ Router")');
    await p.click('button:has-text("+ Nube")');
    await p.click('button:has-text("+ Switch")');
    assert.equal(await p.locator(".rlab-node").count(), 4);

    // Deseleccionar antes de arrastrar para vista limpia
    const nodes = await p.locator(".rlab-node").evaluateAll((els) => els.map((e) => e.dataset.nodeId));
    const dragTo = async (sel, tx, ty) => {
      const box = await p.locator(".rlab-canvas").boundingBox();
      const nb = await p.locator(sel).boundingBox();
      await p.mouse.move(nb.x + nb.width / 2, nb.y + nb.height / 2);
      await p.mouse.down();
      await p.mouse.move(box.x + box.width * tx, box.y + box.height * ty, { steps: 6 });
      await p.mouse.up();
      await p.waitForTimeout(80);
    };

    await dragTo(`[data-node-id="${nodes[0]}"]`, 0.18, 0.65); // PC-PT
    await dragTo(`[data-node-id="${nodes[1]}"]`, 0.50, 0.65); // PT8200
    await dragTo(`[data-node-id="${nodes[2]}"]`, 0.50, 0.24); // Cloud-PT
    await dragTo(`[data-node-id="${nodes[3]}"]`, 0.82, 0.65); // 2960-24TT

    // Verificar que arrastrar movió efectivamente el nodo PC
    const pcLeft = await p.locator(`[data-node-id="${nodes[0]}"]`).evaluate((el) => parseFloat(el.style.left));
    assert.ok(pcLeft < 24, `PC debería estar cerca de 18%, quedó en ${pcLeft}%`);

    // Clic derecho en Router para enlazar con PC, Cloud y Switch
    await p.click(`[data-node-id="${nodes[1]}"]`, { button: "right" });
    await p.waitForSelector(".pt-ctx-menu");
    await p.click('.pt-ctx-menu button:has-text("Conectar con PC")');

    await p.click(`[data-node-id="${nodes[1]}"]`, { button: "right" });
    await p.click('.pt-ctx-menu button:has-text("Conectar con Cloud")');

    await p.click(`[data-node-id="${nodes[1]}"]`, { button: "right" });
    await p.click('.pt-ctx-menu button:has-text("Conectar con Switch")');

    assert.equal(await p.locator("line.rlab-link").count(), 3, "3 cables conectados desde el menú contextual");

    // Deseleccionar para ver las líneas, iconos exactos y triángulos de estado limpios (como la 3.ª imagen)
    await p.locator(".rlab-canvas").click({ position: { x: 16, y: 16 } });
    await p.waitForTimeout(120);
    await p.locator(".rlab-canvas").scrollIntoViewIfNeeded();
    // Verificar que los triángulos SVG existen (2 por enlace = 6)
    const triCount = await p.locator(".rlab-links-svg polygon[data-tri]").count();
    assert.equal(triCount, 6, `Se esperaban 6 triángulos de estado (2 por enlace), hay ${triCount}`);
    if (WRITE_SHOTS) await p.screenshot({ path: path.join(SHOT_DIR, "redes-libre-paper-1280.png") });

    // Confirmar que los 4 temas cambian la paleta --pt-arrow y capturar en Oscuro (coal)
    const colors = {};
    for (const t of ["paper", "light", "coal", "ayu"]) {
      await p.evaluate((th) => document.documentElement.setAttribute("data-theme", th), t);
      colors[t] = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--pt-arrow").trim());
    }
    console.log("THEME_COLORS:", colors);
    assert.equal(new Set(Object.values(colors)).size, 4, "Los 4 temas deben tener colores distintos");

    await p.evaluate(() => document.documentElement.setAttribute("data-theme", "coal"));
    if (WRITE_SHOTS) await p.screenshot({ path: path.join(SHOT_DIR, "redes-libre-coal-1280.png") });

    assert.equal(errs.length, 0, `Errores: ${errs.join(" | ")}`);
    console.log("✅ test-redes-pt OK (lienzo vacío, drag libre en vivo, menú clic derecho, 4 temas, 0 errores)");
  } finally {
    await br.close();
    srv.close();
  }
});
