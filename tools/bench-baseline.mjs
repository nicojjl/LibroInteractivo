#!/usr/bin/env node
/**
 * Línea base reproducible de rendimiento en Chromium (5+ corridas con contexto limpio).
 * Mide:
 *   1. Portada (#portada)
 *   2. Lección (#m0-leccion-1)
 *   3. Primer resultado del buscador global ("bucle")
 *   4. Primera consulta SQL en #db-laboratorio
 *
 * Uso:
 *   node tools/bench-baseline.mjs [--runs=5] [--out=docs/BASELINE_RENDIMIENTO.json] [--gzip]
 */
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const RUNS = Math.max(1, Number((args.find((a) => a.startsWith("--runs=")) || "--runs=5").split("=")[1]) || 5);
const USE_GZIP = args.includes("--gzip");
const OUT_ARG = args.find((a) => a.startsWith("--out="));
const OUT_PATH = OUT_ARG ? path.resolve(ROOT, OUT_ARG.split("=")[1]) : null;
const SKIP_SQL = args.includes("--skip-sql");
const ONLY = (args.find((a) => a.startsWith("--only=")) || "").split("=")[1] || "";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".wasm": "application/wasm",
  ".webmanifest": "application/manifest+json",
  ".zip": "application/zip",
  ".whl": "application/octet-stream",
};
const COMPRESSIBLE = new Set([".html", ".js", ".mjs", ".css", ".json", ".svg", ".wasm", ".webmanifest"]);

let activeTrace = null;

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const filePath = path.join(ROOT, rel);
      if (!filePath.startsWith(ROOT) || !fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      const raw = fs.readFileSync(filePath);
      const headers = {
        "Content-Type": MIME[ext] || "application/octet-stream",
        "Cache-Control": "no-store",
      };
      let wire = raw;
      if (USE_GZIP && COMPRESSIBLE.has(ext) && /\bgzip\b/i.test(req.headers["accept-encoding"] || "")) {
        wire = zlib.gzipSync(raw, { level: 6 });
        headers["Content-Encoding"] = "gzip";
      }
      headers["Content-Length"] = String(wire.length);
      if (activeTrace) {
        activeTrace.push({
          path: req.url || "/",
          transfer: wire.length,
          decoded: raw.length,
          encoding: headers["Content-Encoding"] || "identity",
        });
      }
      res.writeHead(200, headers);
      res.end(wire);
    });
    server.listen(0, "127.0.0.1", () => resolve(server));
  });
}

function stats(arr) {
  const sorted = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
  return {
    median: Math.round(median * 10) / 10,
    min: Math.round(sorted[0] * 10) / 10,
    max: Math.round(sorted[sorted.length - 1] * 10) / 10,
    values: sorted.map((v) => Math.round(v * 10) / 10),
  };
}

function measureStaticArtifacts() {
  const tmpZip = path.join(os.tmpdir(), `libro-bench-${Date.now()}.zip`);
  let zipBytes = 0;
  try {
    execSync(`git archive --format=zip -o "${tmpZip}" HEAD`, { cwd: ROOT });
    zipBytes = fs.statSync(tmpZip).size;
  } finally {
    if (fs.existsSync(tmpZip)) fs.unlinkSync(tmpZip);
  }

  const swText = fs.readFileSync(path.join(ROOT, "sw.js"), "utf8");
  const precacheMatch = swText.match(/const PRECACHE_SHELL = (\[[\s\S]*?\]);/);
  const precacheList = precacheMatch ? JSON.parse(precacheMatch[1]) : [];
  let swRaw = 0;
  let swGzip = 0;
  const swMissing = [];
  for (const rel of precacheList) {
    if (rel === "./") continue;
    const clean = rel.split("?")[0];
    const fp = path.join(ROOT, clean);
    if (!fs.existsSync(fp)) {
      swMissing.push(clean);
      continue;
    }
    const buf = fs.readFileSync(fp);
    swRaw += buf.length;
    swGzip += zlib.gzipSync(buf, { level: 9 }).length;
  }

  const searchRawBuf = fs.readFileSync(path.join(ROOT, "data/search-index.json"));
  const searchObj = JSON.parse(searchRawBuf.toString("utf8"));
  const searchBinGz = Buffer.from(searchObj.gzip, "base64");
  const searchPlain = zlib.gunzipSync(searchBinGz);
  const searchPlainGzip = zlib.gzipSync(searchPlain, { level: 9 });
  const searchPlainBrotli = zlib.brotliCompressSync(searchPlain, {
    params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 },
  });

  return {
    zipBytes,
    precacheCount: precacheList.filter((x) => x !== "./").length,
    precacheRawBytes: swRaw,
    precacheGzipBytes: swGzip,
    precacheMissing: swMissing,
    searchIndex: {
      base64JsonBytes: searchRawBuf.length,
      base64JsonGzipBytes: zlib.gzipSync(searchRawBuf, { level: 9 }).length,
      binaryGzBytes: searchBinGz.length,
      plainJsonBytes: searchPlain.length,
      plainJsonGzipBytes: searchPlainGzip.length,
      plainJsonBrotli11Bytes: searchPlainBrotli.length,
      entries: JSON.parse(searchPlain.toString("utf8")).length,
    },
  };
}

async function runWithTracking(browser, baseUrl, fn) {
  const ctx = await browser.newContext({ serviceWorkers: "block" });
  const page = await ctx.newPage();
  const trace = [];
  activeTrace = trace;

  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));

  try {
    const metrics = await fn(page, baseUrl, trace);
    await page.waitForTimeout(100);
    const totalTransfer = trace.reduce((s, r) => s + r.transfer, 0);
    const totalDecoded = trace.reduce((s, r) => s + r.decoded, 0);
    const topReqs = [...trace]
      .sort((a, b) => b.transfer - a.transfer)
      .slice(0, 10)
      .map((r) => ({
        path: r.path,
        transfer: r.transfer,
        decoded: r.decoded,
        encoding: r.encoding,
      }));
    return { ...metrics, reqCount: trace.length, totalTransfer, totalDecoded, topReqs, errors };
  } finally {
    activeTrace = null;
    await ctx.close();
  }
}

function summarizeRuns(name, runs, timeKey = "ms") {
  return {
    name,
    runs: runs.length,
    ms: stats(runs.map((r) => r[timeKey])),
    reqCount: stats(runs.map((r) => r.reqCount)),
    transferBytes: stats(runs.map((r) => r.totalTransfer)),
    decodedBytes: stats(runs.map((r) => r.totalDecoded)),
    extra: runs[0].extraKeys
      ? Object.fromEntries(runs[0].extraKeys.map((k) => [k, stats(runs.map((r) => r[k]))]))
      : {},
    sampleTopRequests: runs[0].topReqs,
    errors: runs.flatMap((r) => r.errors),
  };
}

async function main() {
  const server = await startServer();
  const port = server.address().port;
  const baseUrl = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch({ headless: true });

  const env = {
    date: new Date().toISOString(),
    commit: execSync("git rev-parse HEAD", { cwd: ROOT }).toString().trim(),
    branch: execSync("git rev-parse --abbrev-ref HEAD", { cwd: ROOT }).toString().trim(),
    chromiumVersion: browser.version(),
    platform: `${os.platform()} ${os.release()} ${os.arch()}`,
    cpu: `${os.cpus()[0]?.model || "unknown"} (${os.cpus().length} logical cores)`,
    memoryGB: Math.round((os.totalmem() / (1024 ** 3)) * 10) / 10,
    network: `127.0.0.1 loopback (sin throttling), gzip=${USE_GZIP}`,
    cacheState: "Contexto Chromium nuevo por corrida (caché fría, SW bloqueado)",
    runsPerScenario: RUNS,
  };

  const results = {};

  if (!ONLY || ONLY === "portada") {
    const runs = [];
    for (let i = 0; i < RUNS; i++) {
      runs.push(await runWithTracking(browser, baseUrl, async (page, url) => {
        const t0 = performance.now();
        await page.goto(`${url}/#portada`, { waitUntil: "load" });
        await page.locator("#chapter-article h1").waitFor({ state: "visible" });
        const ms = performance.now() - t0;
        const dcl = await page.evaluate(() => {
          const n = performance.getEntriesByType("navigation")[0];
          return n ? Math.round(n.domContentLoadedEventEnd) : 0;
        });
        return { ms, dcl, extraKeys: ["dcl"] };
      }));
    }
    results.portada = summarizeRuns("portada", runs);
  }

  if (!ONLY || ONLY === "leccion") {
    const runs = [];
    for (let i = 0; i < RUNS; i++) {
      runs.push(await runWithTracking(browser, baseUrl, async (page, url) => {
        const t0 = performance.now();
        await page.goto(`${url}/#m0-leccion-1`, { waitUntil: "load" });
        await page.locator("#chapter-article h1").waitFor({ state: "visible" });
        const ms = performance.now() - t0;
        return { ms };
      }));
    }
    results.leccion = summarizeRuns("leccion (#m0-leccion-1)", runs);
  }

  if (!ONLY || ONLY === "search") {
    const runs = [];
    for (let i = 0; i < RUNS; i++) {
      runs.push(await runWithTracking(browser, baseUrl, async (page, url, trace) => {
        await page.goto(`${url}/#portada`, { waitUntil: "load" });
        await page.locator("#chapter-article h1").waitFor({ state: "visible" });
        await page.waitForTimeout(150);
        const beforeTransfer = trace.reduce((s, r) => s + r.transfer, 0);
        const t0 = performance.now();
        await page.locator("#search-toggle").click();
        await page.locator("#search-input").fill("bucle");
        await page.locator("#search-results .search-result-item").first().waitFor({ state: "visible", timeout: 30000 });
        const ms = performance.now() - t0;
        const searchTransfer = trace.reduce((s, r) => s + r.transfer, 0) - beforeTransfer;
        const heapMB = await page.evaluate(() =>
          performance.memory ? Math.round((performance.memory.usedJSHeapSize / (1024 * 1024)) * 100) / 100 : -1
        );
        return {
          ms,
          searchTransfer,
          heapMB,
          searchHits: await page.locator("#search-results .search-result-item").count(),
          extraKeys: ["searchTransfer", "heapMB", "searchHits"],
        };
      }));
    }
    results.search = summarizeRuns('buscador global ("bucle")', runs);
  }

  if (!SKIP_SQL && (!ONLY || ONLY === "sql")) {
    const runs = [];
    for (let i = 0; i < RUNS; i++) {
      runs.push(await runWithTracking(browser, baseUrl, async (page, url, trace) => {
        await page.goto(`${url}/#portada`, { waitUntil: "load" });
        await page.locator("#chapter-article h1").waitFor({ state: "visible" });
        await page.waitForTimeout(150);
        const beforeTransfer = trace.reduce((s, r) => s + r.transfer, 0);
        const tNav = performance.now();
        await page.evaluate(() => { location.hash = "#db-laboratorio"; });
        await page.locator("#db-run-btn").waitFor({ state: "visible", timeout: 60000 });
        await page.waitForTimeout(200);
        const openLabMs = performance.now() - tNav;
        const pyodideOnOpen = trace.filter((r) => /pyodide/i.test(r.path)).length;
        const beforeRunTransfer = trace.reduce((s, r) => s + r.transfer, 0);
        const t0 = performance.now();
        await page.locator("#db-run-btn").click();
        await page.locator("#db-lab-status.is-ok, #db-lab-status.is-error-syntax, #db-lab-status.is-error-constraint").first().waitFor({ state: "visible", timeout: 120000 });
        const queryMs = performance.now() - t0;
        const statusCls = (await page.locator("#db-lab-status").getAttribute("class")) || "";
        const statusText = ((await page.locator("#db-lab-status").textContent()) || "").trim();
        const sqlOk = statusCls.includes("is-ok");
        const sqlTransfer = trace.reduce((s, r) => s + r.transfer, 0) - beforeRunTransfer;
        const pyodideReqs = trace.filter((r) => /pyodide/i.test(r.path)).length;
        const sqlWasmReqs = trace.filter((r) => /sql-wasm\.wasm/i.test(r.path)).length;
        const engineLabel = await page.locator("#db-engine-pill").textContent();
        return {
          ms: queryMs,
          openLabMs,
          sqlTransfer,
          totalLabTransfer: trace.reduce((s, r) => s + r.transfer, 0) - beforeTransfer,
          pyodideOnOpen,
          pyodideReqs,
          sqlWasmReqs,
          sqlOk,
          statusText: statusText.slice(0, 260),
          engineLabel: (engineLabel || "").trim(),
          extraKeys: ["openLabMs", "sqlTransfer", "totalLabTransfer", "pyodideOnOpen", "pyodideReqs", "sqlWasmReqs"],
        };
      }));
    }
    results.sql = summarizeRuns("primera consulta SQL (#db-laboratorio)", runs);
    results.sql.engineLabel = runs[0].engineLabel;
    results.sql.sqlOk = runs.every((r) => r.sqlOk);
    results.sql.sampleStatus = runs[0].statusText;
  }

  await browser.close();
  server.close();

  const staticArtifacts = measureStaticArtifacts();
  const report = { env, staticArtifacts, results };
  if (OUT_PATH) {
    fs.writeFileSync(OUT_PATH, JSON.stringify(report, null, 2) + "\n", "utf8");
  }
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
