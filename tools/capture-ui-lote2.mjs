import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const PHASE = process.argv.includes("--after") ? "after" : "before";
const SHOTS = path.join(ROOT, "test-results", "ui-lote2");
fs.mkdirSync(SHOTS, { recursive: true });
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

const VIEWS = [
  { id: "tel335-bienvenida", wait: ".tel335-welcome" },
  { id: "tel335-m02-l1", wait: ".tel335-lesson, #chapter-article h1" },
  { id: "ingles-a1-u1-l1", wait: "#chapter-article .reading-article, #chapter-article h1, #chapter-article" },
  { id: "opt-o0-1", wait: "#chapter-article h1" },
  { id: "m0-leccion-1", wait: ".exercise-card, #chapter-article h1" },
];

const { server, base } = await startServer();
const browser = await chromium.launch({ headless: true });
const info = [];
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  for (const v of VIEWS) {
    await page.goto(`${base}/#${v.id}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(700);
    const meta = await page.evaluate(() => ({
      h1: document.querySelector("#chapter-article h1")?.innerText?.trim() || "(sin h1)",
      imgs: document.querySelectorAll("#chapter-article img").length,
      svgs: document.querySelectorAll("#chapter-article svg").length,
      detailsCount: document.querySelectorAll("#chapter-article details").length,
      heroActions: document.querySelectorAll("#chapter-article .opt-hero-actions a, #chapter-article .opt-hero-actions button").length,
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
    }));
    info.push({ id: v.id, phase: PHASE, ...meta });
    if (v.id === "m0-leccion-1") {
      await page.locator(".exercise-card").first().scrollIntoViewIfNeeded().catch(() => {});
      await page.waitForTimeout(150);
    }
    await page.screenshot({ path: path.join(SHOTS, `${PHASE}-${v.id}-1280.png`) });
  }
  await ctx.close();

  // Mobile 390 px
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mCtx.newPage();
  for (const v of VIEWS) {
    await mPage.goto(`${base}/#${v.id}`, { waitUntil: "domcontentloaded" });
    await mPage.waitForTimeout(700);
    const ov = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    const rec = info.find((x) => x.id === v.id);
    if (rec) rec.mobileOverflow = ov;
    if (v.id === "tel335-m02-l1" || v.id === "opt-o0-1") {
      await mPage.locator("#chapter-article svg, #chapter-article figure").first().scrollIntoViewIfNeeded().catch(() => {});
      await mPage.waitForTimeout(100);
    }
    await mPage.screenshot({ path: path.join(SHOTS, `${PHASE}-${v.id}-390.png`) });
  }
  await mCtx.close();
  console.log(JSON.stringify(info, null, 2));
} finally {
  await browser.close();
  server.close();
}
