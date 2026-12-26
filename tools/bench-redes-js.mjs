import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import zlib from "node:zlib";
import { performance } from "node:perf_hooks";
import { createRequire } from "node:module";
import { chromium } from "@playwright/test";

const require = createRequire(import.meta.url);
const E = require("../js/redes-engine.js");
const G = require("../js/redes-grader.js");

const ROOT = path.resolve(process.cwd());
const labsDoc = JSON.parse(fs.readFileSync(path.join(ROOT, "redes/data/labs.json"), "utf8"));
const pracDoc = JSON.parse(fs.readFileSync(path.join(ROOT, "redes/data/practice-scenarios.json"), "utf8"));

function stats(samples) {
  const s = [...samples].sort((a, b) => a - b);
  const pick = (q) => s[Math.min(s.length - 1, Math.floor(q * (s.length - 1)))];
  return { n: s.length, median: pick(0.5), p95: pick(0.95), min: s[0], max: s[s.length - 1] };
}

function measure(fn, iters = 200, warmup = 25) {
  for (let i = 0; i < warmup; i++) fn();
  const out = [];
  for (let i = 0; i < iters; i++) {
    const t0 = performance.now();
    fn();
    out.push(performance.now() - t0);
  }
  return stats(out);
}

// Topología sintética mediana reproducible: 24 switches (árbol de 4 agregación + 20 acceso) y 60 hosts
function buildMediumTopology() {
  const nodes = [];
  const links = [];
  let seq = 1;
  // Switch raíz + 4 de agregación + 19 de acceso = 24 switches
  nodes.push({ id: "sw-core", type: "switch", label: "SW-Core", ports: 24, mac: "02:CC:00:00:00:01", x: 50, y: 12 });
  for (let a = 0; a < 4; a++) {
    const aid = `sw-agg-${a}`;
    nodes.push({ id: aid, type: "switch", label: `SW-Agg${a}`, ports: 24, mac: `02:CC:00:00:01:${(a + 1).toString(16).padStart(2, "0")}`, x: 20 + a * 20, y: 34 });
    links.push({ id: `lk-ca-${a}`, from: "sw-core", to: aid, fromPort: `Gi0/${a + 1}`, toPort: "Gi0/1", mode: "trunk", allowedVlans: [1, 10, 20] });
  }
  const accessIds = [];
  for (let k = 0; k < 19; k++) {
    const swId = `sw-acc-${k}`;
    const parent = `sw-agg-${k % 4}`;
    accessIds.push(swId);
    nodes.push({ id: swId, type: "switch", label: `SW-Acc${k}`, ports: 24, mac: `02:CC:00:00:02:${(k + 1).toString(16).padStart(2, "0")}`, x: 10 + (k % 10) * 8.5, y: k < 10 ? 56 : 70 });
    links.push({ id: `lk-aa-${k}`, from: parent, to: swId, fromPort: `Gi0/${Math.floor(k / 4) + 2}`, toPort: "Gi0/1", mode: "trunk", allowedVlans: [1, 10, 20] });
  }
  // 60 hosts repartidos entre los 19 switches de acceso
  for (let h = 0; h < 60; h++) {
    const swId = accessIds[h % accessIds.length];
    const vlan = h % 2 === 0 ? 10 : 20;
    const ip = `10.50.${vlan}.${10 + Math.floor(h / 2)}`;
    nodes.push({ id: `pc-${h}`, type: "pc", label: `PC-${h}`, ip, prefix: 24, gateway: "", mac: `02:CD:00:00:${vlan.toString(16).padStart(2, "0")}:${(seq++).toString(16).padStart(2, "0")}`, x: 10 + (h % 12) * 7, y: 84 });
    links.push({ id: `lk-h-${h}`, from: `pc-${h}`, to: swId, fromPort: "Fa0/1", toPort: `Fa0/${Math.floor(h / accessIds.length) + 1}`, mode: "access", vlan });
  }
  return E.createState({ nodes, links });
}

function fileSizes(rel) {
  const buf = fs.readFileSync(path.join(ROOT, rel));
  return { raw: buf.byteLength, gzip: zlib.gzipSync(buf).byteLength };
}

function fmt(x) {
  return `${x.toFixed(3)} ms`;
}

// 1. Tamaños
const engineSz = fileSizes("js/redes-engine.js");
const graderSz = fileSizes("js/redes-grader.js");
const viewSz = fileSizes("js/redes-lab-view.js");
const cssSz = fileSizes("css/redes.css");
const labsSz = fileSizes("redes/data/labs.json");

// 2. Benchmarks Node (simulación y corrección)
const pracM08 = pracDoc.scenarios.find((s) => s.id === "prac-m08-taller");
const pracM08State = E.createState(pracM08.initialTopology);
const m08Lab = labsDoc.labs.find((l) => l.id === "redes-m08-lab");
let m08A = E.createState(m08Lab.variants[0].initialTopology);
m08A = E.updateLink(m08A, "lnk-trunk", { mode: "trunk", allowedVlans: [10, 20] }).state;
m08A = E.updateNode(m08A, "srv-ofi", { dhcp: { ...E.findNode(m08A, "srv-ofi").dhcp, enabled: true }, dnsConfig: { enabled: true, records: { "intranet.oficina.example": "192.168.10.5" } } }).state;
m08A = E.runDhcpLease(m08A, "pc-adm2").state;
m08A = E.runAll(E.tracePing(m08A, "pc-adm1", "pc-adm2").state);
m08A = E.runAll(E.tracePing(m08A, "pc-adm1", "pc-vis1").state);
m08A = E.resolveDns(m08A, "pc-adm1", "intranet.oficina.example").state;

let m08B = E.createState(m08Lab.variants[1].initialTopology);
m08B = E.updateLink(m08B, "l-a2", { mode: "access", vlan: 10 }).state;
m08B = E.updateNode(m08B, "pc-adm1", { dns: "192.168.10.5" }).state;
m08B = E.updateNode(m08B, "srv-ofi", { dnsConfig: { enabled: true, records: { "intranet.oficina.example": "192.168.10.5" } } }).state;
m08B = E.runDhcpLease(m08B, "pc-adm2").state;
m08B = E.runAll(E.tracePing(m08B, "pc-adm1", "pc-adm2").state);
m08B = E.runAll(E.tracePing(m08B, "pc-adm2", "pc-vis1").state);
m08B = E.resolveDns(m08B, "pc-adm1", "intranet.oficina.example").state;

const medState = buildMediumTopology();

const nodeResults = {
  pracM08Ping: measure(() => E.runAll(E.tracePing(pracM08State, "caja-1", "caja-2").state)),
  m08AGrade: measure(() => G.gradeLab(m08Lab, m08A, { "m08-ev1": "a", "m08-ev2": "b" })),
  m08BGrade: measure(() => G.gradeLab(m08Lab, m08B, { "m08-ev1": "a", "m08-ev2": "b" })),
  medPingSameVlan: measure(() => E.runAll(E.tracePing(medState, "pc-0", "pc-58").state), 100, 15),
  medPingIsolated: measure(() => E.runAll(E.tracePing(medState, "pc-0", "pc-59").state), 100, 15),
  medBroadcast: measure(() => E.broadcastDomain(medState, "pc-0"), 150, 20),
};

// 3. Benchmarks Chromium (cold/warm start, TTI y latencia de clic -> actualización DOM)
const MIME = { ".html": "text/html;charset=utf-8", ".js": "text/javascript;charset=utf-8", ".css": "text/css;charset=utf-8", ".json": "application/json;charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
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

async function runBrowserBench() {
  const { server, base } = await startServer();
  const browser = await chromium.launch({ headless: true });
  const browserVersion = browser.version();
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();

    // Cold start hasta TTI (.rlab-canvas interactivo)
    const tCold = performance.now();
    await page.goto(`${base}/#redes-m08-lab`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#rlab-ping-btn");
    const coldTti = performance.now() - tCold;

    // Warm start (reutilizando caché HTTP del mismo contexto)
    const warmSamples = [];
    for (let i = 0; i < 5; i++) {
      const tW = performance.now();
      await page.goto(`${base}/#redes-bienvenida`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector(".redes-grid");
      await page.goto(`${base}/#redes-m08-lab`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector("#rlab-ping-btn");
      warmSamples.push(performance.now() - tW);
    }

    // Latencia botón Enviar ping -> DOM actualizado
    const pingUiSamples = [];
    for (let i = 0; i < 15; i++) {
      const dt = await page.evaluate(() => new Promise((resolve) => {
        const btn = document.getElementById("rlab-ping-btn");
        const t0 = performance.now();
        btn.click();
        requestAnimationFrame(() => resolve(performance.now() - t0));
      }));
      pingUiSamples.push(dt);
    }

    // Latencia Corregir certamen -> tabla de rúbrica renderizada
    const gradeUiSamples = [];
    await page.click('button[data-rlab-tab="rubric"]');
    await page.waitForSelector("#rlab-grade-btn");
    for (let i = 0; i < 10; i++) {
      const dt = await page.evaluate(() => new Promise((resolve) => {
        const btn = document.getElementById("rlab-grade-btn");
        const t0 = performance.now();
        btn.click();
        requestAnimationFrame(() => resolve(performance.now() - t0));
      }));
      gradeUiSamples.push(dt);
    }

    await ctx.close();
    return {
      browserVersion,
      coldTti,
      warmTti: stats(warmSamples),
      pingUi: stats(pingUiSamples),
      gradeUi: stats(gradeUiSamples),
    };
  } finally {
    await browser.close();
    server.close();
  }
}

const br = await runBrowserBench();
const cpu = os.cpus()[0];
const out = {
  device: {
    platform: `${os.platform()} ${os.release()} (${os.arch()})`,
    cpu: cpu ? `${cpu.model} (${os.cpus().length} hilos)` : "desconocido",
    ramGB: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
    node: process.version,
    chromium: br.browserVersion,
  },
  sizes: { engine: engineSz, grader: graderSz, view: viewSz, css: cssSz, labs: labsSz },
  node: nodeResults,
  browser: {
    coldTtiMs: br.coldTti,
    warmTti: br.warmTti,
    pingUi: br.pingUi,
    gradeUi: br.gradeUi,
  },
};

console.log(JSON.stringify(out, null, 2));
console.log("\nResumen:");
console.log(`  Engine+Grader: ${engineSz.raw + graderSz.raw} B raw (${engineSz.gzip + graderSz.gzip} B gzip)`);
console.log(`  Cold TTI: ${fmt(br.coldTti)} | Warm TTI mediana: ${fmt(br.warmTti.median)} (p95 ${fmt(br.warmTti.p95)})`);
console.log(`  UI Enviar ping mediana: ${fmt(br.pingUi.median)} (p95 ${fmt(br.pingUi.p95)})`);
console.log(`  UI Corregir certamen mediana: ${fmt(br.gradeUi.median)} (p95 ${fmt(br.gradeUi.p95)})`);
console.log(`  Node M08-A grade mediana: ${fmt(nodeResults.m08AGrade.median)} (p95 ${fmt(nodeResults.m08AGrade.p95)})`);
console.log(`  Node Topología mediana (24sw/60h) ping VLAN 10 mediana: ${fmt(nodeResults.medPingSameVlan.median)} (p95 ${fmt(nodeResults.medPingSameVlan.p95)})`);
