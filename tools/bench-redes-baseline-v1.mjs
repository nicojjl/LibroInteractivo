import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const MIME = { ".html": "text/html;charset=utf-8", ".js": "text/javascript;charset=utf-8", ".css": "text/css;charset=utf-8", ".json": "application/json;charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };

function buildClassLan() {
  return {
    version: 2,
    topologyRev: 1,
    nextNodeSeq: 10,
    nextLinkSeq: 10,
    nodes: [
      { id: "pc-1", type: "pc", label: "PC-1", ip: "192.168.10.10", prefix: 24, gateway: "", mac: "02:AA:00:00:00:01", x: 18, y: 50 },
      { id: "sw-0", type: "switch", label: "Switch-0", ports: 24, mac: "02:AA:00:00:00:64", x: 50, y: 50 },
      { id: "pc-2", type: "pc", label: "PC-2", ip: "192.168.10.20", prefix: 24, gateway: "", mac: "02:AA:00:00:00:02", x: 82, y: 50 },
    ],
    links: [
      { id: "lnk-1", from: "pc-1", to: "sw-0", fromPort: "Fa0/1", toPort: "Fa0/1", mode: "access", vlan: 1 },
      { id: "lnk-2", from: "sw-0", to: "pc-2", fromPort: "Fa0/2", toPort: "Fa0/1", mode: "access", vlan: 1 },
    ],
    arpCache: {}, ndpCache: {}, macTables: {}, consoleHistory: {}, eventLog: [], evidenceLog: [],
  };
}

function buildMediumTopology() {
  const nodes = [];
  const links = [];
  let seq = 1;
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
    nodes.push({ id: swId, type: "switch", label: `SW-Acc${k}`, ports: 24, mac: `02:CC:00:00:02:${(k + 1).toString(16).padStart(2, "0")}`, x: 10 + (k % 10) * 8.5, y: k < 10 ? 54 : 68 });
    links.push({ id: `lk-aa-${k}`, from: parent, to: swId, fromPort: `Gi0/${Math.floor(k / 4) + 2}`, toPort: "Gi0/1", mode: "trunk", allowedVlans: [1, 10, 20] });
  }
  for (let h = 0; h < 60; h++) {
    const swId = accessIds[h % accessIds.length];
    const vlan = h % 2 === 0 ? 10 : 20;
    nodes.push({ id: `pc-${h}`, type: "pc", label: `PC-${h}`, ip: `10.50.${vlan}.${10 + Math.floor(h / 2)}`, prefix: 24, gateway: "", mac: `02:CD:00:00:${vlan.toString(16).padStart(2, "0")}:${(seq++).toString(16).padStart(2, "0")}`, x: 10 + (h % 12) * 7, y: 82 });
    links.push({ id: `lk-h-${h}`, from: `pc-${h}`, to: swId, fromPort: "Fa0/1", toPort: `Fa0/${Math.floor(h / accessIds.length) + 1}`, mode: "access", vlan });
  }
  return { version: 2, topologyRev: 1, nextNodeSeq: 200, nextLinkSeq: 200, nodes, links, arpCache: {}, ndpCache: {}, macTables: {}, consoleHistory: {}, eventLog: [], evidenceLog: [] };
}

function stats(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const pick = (q) => s[Math.min(s.length - 1, Math.floor(q * (s.length - 1)))];
  return { n: s.length, median: Number(pick(0.5).toFixed(3)), p95: Number(pick(0.95).toFixed(3)), max: Number(s[s.length - 1].toFixed(3)) };
}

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

async function measureScenario(page, base, { name, topo, srcId, dstId, dragNodeId, reps = 10 }) {
  // Sembrar escenario y recargar
  await page.goto(`${base}/#redes-m01-lab`, { waitUntil: "domcontentloaded" });
  await page.evaluate((t) => {
    localStorage.setItem("pybook_redes_labs_v1", JSON.stringify({
      "redes-m01-lab": { variantId: "A", topology: t, evidence: {}, freeReport: "", submitted: false, lastResult: null, updatedAt: Date.now() },
    }));
  }, topo);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector('button:has-text("+ PC")');
  await page.waitForSelector(`.rlab-node[data-node-id="${dragNodeId}"]`);

  // Menú de puertos (reps)
  const portMenuSamples = [];
  for (let i = 0; i < reps; i++) {
    await page.click('button[data-cable-tool="ethernet"]');
    const dt = await page.evaluate((sel) => new Promise((resolve) => {
      const btn = document.querySelector(sel);
      const t0 = performance.now();
      btn.click();
      requestAnimationFrame(() => resolve(performance.now() - t0));
    }), `.rlab-node[data-node-id="${dragNodeId}"]`);
    portMenuSamples.push(dt);
    await page.keyboard.press("Escape");
  }

  // Arrastre con enlaces (25 pointermove)
  const cBox = await page.locator(".rlab-canvas").boundingBox();
  const nBox = await page.locator(`.rlab-node[data-node-id="${dragNodeId}"]`).boundingBox();
  const dragSamples = await page.evaluate(async ({ sel, sx, sy, dxStep, dyStep }) => {
    const btn = document.querySelector(sel);
    btn.dispatchEvent(new PointerEvent("pointerdown", { button: 0, clientX: sx, clientY: sy, bubbles: true, pointerId: 1 }));
    const times = [];
    for (let i = 1; i <= 25; i++) {
      const t0 = performance.now();
      btn.dispatchEvent(new PointerEvent("pointermove", { button: 0, clientX: sx + i * dxStep, clientY: sy + i * dyStep, bubbles: true, pointerId: 1 }));
      times.push(performance.now() - t0);
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    btn.dispatchEvent(new PointerEvent("pointerup", { button: 0, clientX: sx + 25 * dxStep, clientY: sy + 25 * dyStep, bubbles: true, pointerId: 1 }));
    return times;
  }, { sel: `.rlab-node[data-node-id="${dragNodeId}"]`, sx: nBox.x + nBox.width / 2, sy: nBox.y + nBox.height / 2, dxStep: Math.min(3.5, cBox.width * 0.005), dyStep: 1 });

  // Ping completo separando: simular vs. serializar vs. dibujar (reps)
  const pingBreakdown = await page.evaluate(({ t, src, dst, n }) => {
    const E = window.RedesEngine;
    const sim = []; const ser = []; const draw = [];
    const host = document.createElement("div");
    host.style.cssText = "position:fixed;left:-9999px;top:0;width:800px;height:360px;";
    document.body.appendChild(host);
    for (let i = 0; i < n; i++) {
      const baseState = E.createState(t);
      const t0 = performance.now();
      const traced = E.tracePing(baseState, src, dst);
      const done = E.runAll(traced.state);
      const t1 = performance.now();
      const json = JSON.stringify({ events: done.simulation.events, summary: done.simulation.summary, rev: done.topologyRev });
      const t2 = performance.now();
      const ul = document.createElement("ul");
      for (const ev of JSON.parse(json).events) {
        const li = document.createElement("li");
        li.textContent = `[${ev.protocol}] ${ev.label}: ${ev.sent}`;
        ul.appendChild(li);
      }
      host.replaceChildren(ul);
      const t3 = performance.now();
      sim.push(t1 - t0);
      ser.push(t2 - t1);
      draw.push(t3 - t2);
    }
    host.remove();
    return { sim, ser, draw };
  }, { t: topo, src: srcId, dst: dstId, n: reps });

  return {
    name,
    nodes: topo.nodes.length,
    links: topo.links.length,
    reps,
    portMenuMs: stats(portMenuSamples),
    dragMoveMs: stats(dragSamples),
    pingSimulateMs: stats(pingBreakdown.sim),
    pingSerializeMs: stats(pingBreakdown.ser),
    pingDrawMs: stats(pingBreakdown.draw),
  };
}

const { server, base } = await startServer();
const browser = await chromium.launch({ headless: true });
try {
  // Apertura en frío (nuevo contexto)
  const coldCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const coldPage = await coldCtx.newPage();
  const tCold0 = Date.now();
  await coldPage.goto(`${base}/#redes-laboratorio`, { waitUntil: "domcontentloaded" });
  await coldPage.waitForSelector('button:has-text("+ PC")');
  const coldOpenMs = Date.now() - tCold0;
  const placeFirstPcMs = await coldPage.evaluate(() => new Promise((resolve) => {
    const btn = [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "+ PC");
    const t0 = performance.now();
    btn.click();
    requestAnimationFrame(() => resolve(Number((performance.now() - t0).toFixed(3))));
  }));
  await coldCtx.close();

  // Aperturas posteriores (en caliente, mismo contexto)
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(`${base}/#redes-bienvenida`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".redes-grid");
  const warmSamples = [];
  for (let i = 0; i < 6; i++) {
    const t0 = Date.now();
    await page.goto(`${base}/#redes-laboratorio`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('button:has-text("+ PC")');
    warmSamples.push(Date.now() - t0);
    await page.goto(`${base}/#redes-bienvenida`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".redes-grid");
  }

  const classLan = await measureScenario(page, base, {
    name: "LAN de clase (PC-1 ↔ Switch-0 ↔ PC-2)",
    topo: buildClassLan(),
    srcId: "pc-1",
    dstId: "pc-2",
    dragNodeId: "sw-0",
    reps: 15,
  });

  const mediumTopo = await measureScenario(page, base, {
    name: "Topología mediana (24 sw, 60 hosts, 83 enlaces)",
    topo: buildMediumTopology(),
    srcId: "pc-0",
    dstId: "pc-58",
    dragNodeId: "sw-core",
    reps: 10,
  });

  await ctx.close();
  console.log(JSON.stringify({
    capturedAt: new Date().toISOString(),
    device: {
      platform: `${os.platform()} ${os.release()} (${os.arch()})`,
      cpu: `${os.cpus()[0]?.model} (${os.cpus().length} hilos)`,
      ramGB: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
      chromium: browser.version(),
    },
    freeLabOpen: {
      coldOpenToPlaceReadyMs: coldOpenMs,
      firstPlacePcMs: placeFirstPcMs,
      warmOpenToPlaceReadyMs: stats(warmSamples),
    },
    scenarios: [classLan, mediumTopo],
  }, null, 2));
} finally {
  await browser.close();
  server.close();
}
