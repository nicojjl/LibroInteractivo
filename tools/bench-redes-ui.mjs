import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const MIME = { ".html": "text/html;charset=utf-8", ".js": "text/javascript;charset=utf-8", ".css": "text/css;charset=utf-8", ".json": "application/json;charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };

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

async function benchScenario(page, base, { label, seedTopo, dragNodeId }) {
  await page.goto(`${base}/#redes-m01-lab`, { waitUntil: "domcontentloaded" });
  if (seedTopo) {
    await page.evaluate((topo) => {
      const payload = { "redes-m01-lab": { variantId: "A", topology: topo, evidence: {}, freeReport: "", submitted: false, lastResult: null, updatedAt: Date.now() } };
      localStorage.setItem("pybook_redes_labs_v1", JSON.stringify(payload));
    }, seedTopo);
    await page.reload({ waitUntil: "domcontentloaded" });
  } else {
    await page.evaluate(() => localStorage.removeItem("pybook_redes_labs_v1"));
    await page.reload({ waitUntil: "domcontentloaded" });
  }
  await page.waitForSelector(`.rlab-node[data-node-id="${dragNodeId}"]`);
  await page.waitForTimeout(120);

  // 1. Medir arrastre con enlaces (25 eventos pointermove + conteo de mutaciones SVG)
  const canvasBox = await page.locator(".rlab-canvas").boundingBox();
  const nodeBox = await page.locator(`.rlab-node[data-node-id="${dragNodeId}"]`).boundingBox();
  const dragResult = await page.evaluate(async ({ sel, sx, sy, steps, dxStep, dyStep }) => {
    const svg = document.querySelector(".rlab-links-svg");
    const btn = document.querySelector(sel);
    let svgChildMutations = 0;
    let svgAttrMutations = 0;
    const obs = new MutationObserver((recs) => {
      for (const r of recs) {
        if (r.type === "childList") svgChildMutations += r.addedNodes.length + r.removedNodes.length;
        else if (r.type === "attributes") svgAttrMutations++;
      }
    });
    obs.observe(svg, { childList: true, attributes: true, subtree: true });

    btn.dispatchEvent(new PointerEvent("pointerdown", { button: 0, clientX: sx, clientY: sy, bubbles: true, pointerId: 1 }));
    const moveTimes = [];
    for (let i = 1; i <= steps; i++) {
      const t0 = performance.now();
      btn.dispatchEvent(new PointerEvent("pointermove", { button: 0, clientX: sx + i * dxStep, clientY: sy + i * dyStep, bubbles: true, pointerId: 1 }));
      moveTimes.push(performance.now() - t0);
    }
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    btn.dispatchEvent(new PointerEvent("pointerup", { button: 0, clientX: sx + steps * dxStep, clientY: sy + steps * dyStep, bubbles: true, pointerId: 1 }));
    obs.disconnect();
    return { moveTimes, svgChildMutations, svgAttrMutations };
  }, {
    sel: `.rlab-node[data-node-id="${dragNodeId}"]`,
    sx: nodeBox.x + nodeBox.width / 2,
    sy: nodeBox.y + nodeBox.height / 2,
    steps: 25,
    dxStep: Math.min(4, canvasBox.width * 0.006),
    dyStep: 1.5,
  });

  // 2. Medir apertura del selector de puertos (y si reconstruye el lienzo)
  await page.click('button[data-cable-tool="ethernet"]');
  await page.waitForTimeout(80);
  const portMenuBench = await page.evaluate((sel) => new Promise((resolve) => {
    const canvasBefore = document.querySelector(".rlab-canvas");
    const node = document.querySelector(sel);
    const t0 = performance.now();
    node.click();
    requestAnimationFrame(() => {
      const dt = performance.now() - t0;
      const open = Boolean(document.querySelector(".pt-port-menu"));
      const canvasSame = document.querySelector(".rlab-canvas") === canvasBefore;
      resolve({ dt, open, canvasSame });
    });
  }), `.rlab-node[data-node-id="${dragNodeId}"]`);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(60);

  // 3. Medir apertura del inspector lateral (y si reconstruye el lienzo)
  const inspBench = await page.evaluate((sel) => new Promise((resolve) => {
    const canvasBefore = document.querySelector(".rlab-canvas");
    const node = document.querySelector(sel);
    const t0 = performance.now();
    node.click();
    requestAnimationFrame(() => {
      const dt = performance.now() - t0;
      const open = Boolean(document.querySelector(".pt-inspector"));
      const canvasSame = document.querySelector(".rlab-canvas") === canvasBefore;
      resolve({ dt, open, canvasSame });
    });
  }), `.rlab-node[data-node-id="${dragNodeId}"]`);

  // Verificar que los cables quedaron alineados (existe al menos 1 línea conectada al nodo movido)
  const linesCount = await page.locator("line.rlab-link").count();
  return {
    label,
    linesCount,
    dragMoveMs: stats(dragResult.moveTimes),
    svgChildMutations: dragResult.svgChildMutations,
    svgAttrMutations: dragResult.svgAttrMutations,
    portMenuMs: Number(portMenuBench.dt.toFixed(3)),
    portMenuRebuiltCanvas: !portMenuBench.canvasSame,
    inspectorMs: Number(inspBench.dt.toFixed(3)),
    inspectorRebuiltCanvas: !inspBench.canvasSame,
  };
}

const { server, base } = await startServer();
const browser = await chromium.launch({ headless: true });
try {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  const small = await benchScenario(page, base, { label: "LAN pequeña (4 nodos, 2 enlaces)", seedTopo: null, dragNodeId: "sw-0" });
  const med = await benchScenario(page, base, { label: "Topología mediana (24 sw, 60 hosts, 83 enlaces)", seedTopo: buildMediumTopology(), dragNodeId: "sw-core" });
  await ctx.close();
  console.log(JSON.stringify({
    device: { platform: `${os.platform()} ${os.release()}`, cpu: os.cpus()[0]?.model, ramGB: Number((os.totalmem() / 1024 ** 3).toFixed(1)), chromium: browser.version() },
    small,
    med,
  }, null, 2));
} finally {
  await browser.close();
  server.close();
}
