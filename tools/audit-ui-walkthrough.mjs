import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const SHOTS = path.join(ROOT, "test-results", "ui-shots");
fs.mkdirSync(SHOTS, { recursive: true });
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

const ROUTES = [
  { id: "portada", name: "Portada" },
  { id: "m0-leccion-1", name: "Python M0 L1" },
  { id: "ingles-bienvenida", name: "Inglés" },
  { id: "opt-bienvenida", name: "Optimización" },
  { id: "tel335-bienvenida", name: "Aplicación web" },
  { id: "m1-certamen-prep", name: "Certamen Python prep" },
  { id: "ingles-anki", name: "Anki" },
  { id: "redes-laboratorio", name: "Redes lab libre" },
];

const { server, base } = await startServer();
const browser = await chromium.launch({ headless: true });
const report = { desktop: [], mobile: [], shell: null };

try {
  // Desktop 1280x800
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push(e.message));

  await page.goto(`${base}/#portada`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#chapter-nav .nav-course-root");
  await page.waitForTimeout(300);

  report.shell = await page.evaluate(() => {
    const sb = document.querySelector(".sidebar-header");
    const stats = document.querySelector(".sidebar-course-stats");
    const topRight = [...document.querySelectorAll(".topbar-right button, .topbar-right a")].map((el) => el.getAttribute("aria-label") || el.title || el.id);
    const topLeft = [...document.querySelectorAll(".topbar-left button")].map((el) => el.getAttribute("aria-label") || el.title || el.id);
    const tools = [...document.querySelectorAll(".sidebar-tools-content .tool-tile")].map((el) => el.innerText.trim());
    return {
      sidebarHeaderHeightPx: sb ? Math.round(sb.getBoundingClientRect().height) : 0,
      statsHeightPx: stats ? Math.round(stats.getBoundingClientRect().height) : 0,
      topbarLeftButtons: topLeft,
      topbarRightButtons: topRight,
      sidebarToolsCount: tools.length,
      sidebarTools: tools,
    };
  });
  await page.screenshot({ path: path.join(SHOTS, "before-portada-1280.png") });

  for (const r of ROUTES) {
    await page.goto(`${base}/#${r.id}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(450);
    const m = await page.evaluate(() => ({
      h1: document.querySelector("#chapter-article h1")?.innerText?.trim()?.slice(0, 70) || "(sin h1)",
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
      btnCount: document.querySelectorAll("#chapter-article button").length,
      linkCount: document.querySelectorAll("#chapter-article a").length,
    }));
    report.desktop.push({ route: `#${r.id}`, name: r.name, ...m });
    if (r.id === "m0-leccion-1") await page.screenshot({ path: path.join(SHOTS, "before-python-1280.png") });
  }
  await ctx.close();

  // Mobile 390x844
  const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const mPage = await mCtx.newPage();
  for (const r of ROUTES) {
    await mPage.goto(`${base}/#${r.id}`, { waitUntil: "domcontentloaded" });
    await mPage.waitForTimeout(400);
    const m = await mPage.evaluate(() => ({
      overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
      scrollWidth: document.documentElement.scrollWidth,
      innerWidth: window.innerWidth,
    }));
    report.mobile.push({ route: `#${r.id}`, name: r.name, ...m });
  }
  await mPage.goto(`${base}/#portada`, { waitUntil: "domcontentloaded" });
  await mPage.waitForTimeout(250);
  await mPage.click("#sidebar-toggle");
  await mPage.waitForTimeout(250);
  await mPage.screenshot({ path: path.join(SHOTS, "before-sidebar-390.png") });
  await mCtx.close();

  report.pageErrors = errs;
  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  server.close();
}
