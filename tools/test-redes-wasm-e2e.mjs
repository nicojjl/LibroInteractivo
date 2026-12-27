import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const RAW_PREFIX = process.env.REDES_BASE_PREFIX || "/";
const BASE_PREFIX = ("/" + RAW_PREFIX.replace(/^\/+|\/+$/g, "") + "/").replace(/\/\/+/g, "/");
const WASM_PATH = process.env.REDES_WASM_PATH
  ? path.resolve(process.env.REDES_WASM_PATH)
  : path.join(ROOT, "assets", "redes_wasm.wasm");

if (!fs.existsSync(WASM_PATH)) {
  console.error(`ERROR: no se encontró el binario WASM en ${WASM_PATH}`);
  process.exit(1);
}

const MIME = {
  ".html": "text/html;charset=utf-8",
  ".js": "text/javascript;charset=utf-8",
  ".mjs": "text/javascript;charset=utf-8",
  ".wasm": "application/wasm",
  ".css": "text/css;charset=utf-8",
  ".json": "application/json;charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
  ".webmanifest": "application/manifest+json",
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      let u = decodeURIComponent((req.url || "/").split("?")[0]);
      if (BASE_PREFIX !== "/") {
        if (u === BASE_PREFIX.slice(0, -1)) {
          res.writeHead(302, { Location: BASE_PREFIX });
          res.end();
          return;
        }
        if (!u.startsWith(BASE_PREFIX)) {
          res.writeHead(404);
          res.end("Outside Pages prefix");
          return;
        }
        u = "/" + u.slice(BASE_PREFIX.length);
      }
      if (u === "/assets/redes_wasm.wasm") {
        res.writeHead(200, { "Content-Type": "application/wasm" });
        fs.createReadStream(WASM_PATH).pipe(res);
        return;
      }
      const fp = path.join(ROOT, u === "/" ? "index.html" : u.replace(/^\/+/, ""));
      if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      res.writeHead(200, { "Content-Type": MIME[path.extname(fp).toLowerCase()] || "application/octet-stream" });
      fs.createReadStream(fp).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve({ server, base: `http://127.0.0.1:${server.address().port}${BASE_PREFIX}` }));
  });
}

function stats(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const pick = (p) => s[Math.min(s.length - 1, Math.floor((s.length - 1) * p))];
  return {
    medianMs: Number(pick(0.5).toFixed(4)),
    p95Ms: Number(pick(0.95).toFixed(4)),
    minMs: Number(s[0].toFixed(4)),
  };
}

const wasmBytes = fs.statSync(WASM_PATH).size;
const { server, base } = await startServer();
const browser = await chromium.launch({ headless: true });

try {
  // -------------------------------------------------------------------------
  // 1) Recorrido estricto en #redes-laboratorio con fallback JS ENVENENADO
  // -------------------------------------------------------------------------
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
  await ctx.addInitScript(() => {
    window.__JS_FALLBACK_CALLS__ = [];
    const forbidden = ["addNode", "connectNodes", "removeLink", "tracePing", "runAll", "getPortStatuses", "updateNode", "removeNode"];
    let _eng;
    Object.defineProperty(window, "RedesEngine", {
      configurable: true,
      get() { return _eng; },
      set(val) {
        if (val && typeof val === "object") {
          for (const fn of forbidden) {
            if (typeof val[fn] === "function") {
              val[fn] = function () {
                const msg = `FALLBACK_JS_PROHIBIDO: RedesEngine.${fn} fue invocado en lugar de WASM`;
                window.__JS_FALLBACK_CALLS__.push(msg);
                throw new Error(msg);
              };
            }
          }
        }
        _eng = val;
      },
    });
  });

  const page = await ctx.newPage();
  const pageErrors = [];
  const wasmResponses = [];
  page.on("pageerror", (e) => pageErrors.push(e.message));
  page.on("response", (res) => {
    if (res.url().includes("redes_wasm.wasm")) wasmResponses.push({ url: res.url(), status: res.status(), type: res.headers()["content-type"] || "" });
  });

  // 1a) Carga bajo demanda: portada NO debe descargar el .wasm
  await page.goto(`${base}#portada`, { waitUntil: "domcontentloaded" });
  await page.waitForTimeout(250);
  assert.equal(wasmResponses.length, 0, `El .wasm NO debe descargarse en #portada (descargas: ${JSON.stringify(wasmResponses)})`);
  console.log(`  ✅ Carga bajo demanda verificada en ${BASE_PREFIX}#portada (0 descargas .wasm)`);

  // 1b) Abrir #redes-laboratorio bajo el mismo prefijo (ej. /LibroInteractivo/)
  await page.goto(`${base}#redes-laboratorio`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#rlab-engine-badge");
  assert.ok(wasmResponses.length === 1 && wasmResponses[0].status === 200, `Se esperaba 1 descarga 200 de redes_wasm.wasm, recibido: ${JSON.stringify(wasmResponses)}`);
  assert.ok(wasmResponses[0].url.includes(`${BASE_PREFIX}assets/redes_wasm.wasm`), `URL WASM debe respetar prefijo ${BASE_PREFIX}: ${wasmResponses[0].url}`);
  console.log(`  ✅ Descarga WASM confirmada: ${wasmResponses[0].url} (${wasmResponses[0].status} ${wasmResponses[0].type})`);

  // Confirmar que WASM cargó y es el motor activo
  const badgeBackend = await page.locator("#rlab-engine-badge").getAttribute("data-engine-backend");
  const badgeText = (await page.locator("#rlab-engine-badge").innerText()).trim();
  assert.equal(badgeBackend, "rust-wasm", `Motor activo esperado rust-wasm, obtenido: ${badgeBackend} (${badgeText})`);
  console.log(`  ✅ Backend activo confirmado: ${badgeText} (${wasmBytes} bytes .wasm)`);

  // Crear 2 PCs y 1 Switch desde el lienzo vacío
  await page.getByRole("button", { name: "+ PC", exact: true }).click();
  await page.getByRole("button", { name: "+ Switch", exact: true }).click();
  await page.getByRole("button", { name: "+ PC", exact: true }).click();
  assert.equal(await page.locator(".rlab-node").count(), 3, "Deben existir 3 equipos (PC-1, Switch-0, PC-2)");

  // Helper para conectar puertos explícitos con la herramienta Ethernet
  const connectExplicit = async (srcLabel, srcPort, dstLabel, dstPort) => {
    await page.locator('button[data-cable-tool="ethernet"]').click();
    await page.locator(".rlab-node", { hasText: srcLabel }).click({ force: true });
    await page.waitForSelector(".pt-port-menu");
    await page.locator(`.pt-port-item[data-port-name="${srcPort}"]`).click();
    await page.locator(".rlab-node", { hasText: dstLabel }).click({ force: true });
    await page.waitForSelector(".pt-port-menu");
    await page.locator(`.pt-port-item[data-port-name="${dstPort}"]`).click();
    await page.waitForTimeout(80);
  };

  await connectExplicit("PC-1", "FastEthernet0", "Switch-0", "FastEthernet0/1");
  await connectExplicit("PC-2", "FastEthernet0", "Switch-0", "FastEthernet0/2");
  assert.equal(await page.locator("svg line[data-link-id]").count() >= 2, true, "Deben existir ≥2 líneas de enlace");
  console.log("  ✅ 2 PCs + 1 Switch creados y cableados por puertos explícitos en WASM");

  // Comprobar puerto ocupado: abrir Ethernet -> PC-1 -> FastEthernet0 debe mostrar "Ocupado"
  await page.locator('button[data-cable-tool="ethernet"]').click();
  await page.locator(".rlab-node", { hasText: "PC-1" }).click({ force: true });
  await page.waitForSelector(".pt-port-menu");
  const pc1PortRow = page.locator('.pt-port-item[data-port-name="FastEthernet0"]');
  assert.equal(await pc1PortRow.getAttribute("data-port-status"), "occupied", "Puerto Fa0 de PC-1 debe tener status=occupied");
  const busyTxt = await pc1PortRow.innerText();
  assert.match(busyTxt, /Ocupado/i, `Puerto Fa0 de PC-1 debe figurar como Ocupado (obtenido: "${busyTxt}")`);
  await pc1PortRow.click({ force: true });
  assert.equal(await page.locator("svg line[data-link-id]").count(), 2, "Intentar conectar puerto ocupado no debe añadir enlaces");
  await page.keyboard.press("Escape");
  console.log("  ✅ Puerto ocupado rechazado / marcado como Ocupado desde Rust/WASM");

  // Asignar IPv4 en ambos PCs desde el inspector
  const setIp = async (label, ip) => {
    await page.locator(".rlab-node", { hasText: label }).click({ force: true });
    await page.waitForSelector(".pt-inspector");
    const ipInput = page.locator(".pt-inspector .rlab-field", { hasText: "IPv4" }).locator("input").first();
    await ipInput.fill(ip);
    await page.locator(".pt-inspector button", { hasText: "Aplicar" }).first().click();
    await page.waitForTimeout(80);
  };
  await setIp("PC-1", "192.168.1.10");
  await setIp("PC-2", "192.168.1.20");
  console.log("  ✅ IPv4 configuradas en PC-1 (192.168.1.10/24) y PC-2 (192.168.1.20/24) en Rust/WASM");

  // Ping #1 -> abrir "Ver traza" para comprobar ARP Request + MAC Learn + ARP Reply + ICMP Echo Request/Reply
  await page.locator("#rlab-ping-btn").click();
  await page.waitForSelector("#rlab-trace-details summary");
  await page.locator("#rlab-trace-details summary").click();
  const eventsText1 = await page.locator("section[aria-label='Registro textual de eventos']").innerText();
  assert.match(eventsText1, /ARP_REQUEST/, "Ping #1 debe emitir ARP_REQUEST");
  assert.match(eventsText1, /MAC_LEARN/, "Ping #1 debe emitir MAC_LEARN");
  assert.match(eventsText1, /ARP_REPLY/, "Ping #1 debe emitir ARP_REPLY");
  assert.match(eventsText1, /ICMP_ECHO_REQUEST/, "Ping #1 debe emitir ICMP_ECHO_REQUEST");
  assert.match(eventsText1, /ICMP_ECHO_REPLY/, "Ping #1 debe emitir ICMP_ECHO_REPLY");
  console.log("  ✅ Ping #1 exitoso con eventos ARP_REQUEST, MAC_LEARN, ARP_REPLY, ICMP_ECHO_REQUEST, ICMP_ECHO_REPLY desde Rust/WASM");

  // Ping #2 -> ARP cache hit
  await page.locator("#rlab-ping-btn").click();
  await page.waitForSelector("#rlab-trace-details summary");
  await page.locator("#rlab-trace-details summary").click();
  const eventsText2 = await page.locator("section[aria-label='Registro textual de eventos']").innerText();
  assert.match(eventsText2, /ARP_CACHE_HIT/, "Ping #2 debe usar caché ARP");
  assert.doesNotMatch(eventsText2, /ARP_REQUEST/, "Ping #2 no debe repetir broadcast ARP");
  console.log("  ✅ Ping #2 exitoso con ARP_CACHE_HIT (sin broadcast ARP)");

  // Desconectar enlace PC-1 <-> Switch-0 en la misma topología y probar que el ping falla (NO_PATH)
  await page.waitForSelector("svg line[data-link-id]", { state: "attached" });
  await page.evaluate(() => {
    const hit = document.querySelector('svg line.rlab-link-hit') || document.querySelector('svg line[data-link-id]');
    if (hit) hit.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  });
  await page.waitForSelector(".pt-link-bar button");
  await page.locator(".pt-link-bar button", { hasText: "Desconectar" }).click();
  await page.waitForTimeout(100);
  await page.locator("#rlab-ping-btn").click();
  await page.waitForSelector("#rlab-trace-details summary");
  await page.locator("#rlab-trace-details summary").click();
  const eventsText3 = await page.locator("section[aria-label='Registro textual de eventos']").innerText();
  assert.match(eventsText3, /NO_PATH|LINK_DOWN/, `Tras desconectar, ping debe fallar con NO_PATH/LINK_DOWN (obtenido: "${eventsText3}")`);
  console.log("  ✅ Ping tras desconectar enlace falla con NO_PATH desde Rust/WASM");

  // Verificar contadores de exportaciones WASM y CERO fallbacks a JS
  const calls = await page.evaluate(() => window.__REDES_WASM_CALLS__);
  const jsFallbacks = await page.evaluate(() => window.__JS_FALLBACK_CALLS__);
  assert.equal(jsFallbacks.length, 0, `Se detectaron llamadas prohibidas al motor JS: ${jsFallbacks.join(" | ")}`);
  assert.equal(calls.loaded, true);
  assert.ok(calls.createDevice >= 3, `createDevice=${calls.createDevice}`);
  assert.ok(calls.connectPorts >= 2, `connectPorts=${calls.connectPorts}`);
  assert.ok(calls.getPortStatuses >= 4, `getPortStatuses=${calls.getPortStatuses}`);
  assert.ok(calls.setIpv4 >= 2, `setIpv4=${calls.setIpv4}`);
  assert.ok(calls.simulatePing >= 3, `simulatePing=${calls.simulatePing}`);
  assert.ok(calls.disconnectLink >= 1, `disconnectLink=${calls.disconnectLink}`);
  assert.equal(pageErrors.length, 0, `Errores JS en consola: ${pageErrors.join(" | ")}`);
  console.log("  ✅ Contadores WASM verificados:", JSON.stringify(calls));

  // -------------------------------------------------------------------------
  // 2) Benchmark comparable JS vs Rust/WASM (50 repeticiones en Chromium)
  // -------------------------------------------------------------------------
  const benchWasm = await page.evaluate(() => {
    const adapter = window.RedesWasmBridge.getAdapter();
    const cold = [], warm = [], build = [];
    for (let i = 0; i < 50; i++) {
      const t0 = performance.now();
      let s = adapter.createState({ nodes: [], links: [] });
      const a = adapter.addNode(s, "pc", { label: "PC-1", x: 20, y: 40 }); s = a.state;
      const sw = adapter.addNode(s, "switch", { label: "Switch-0", x: 50, y: 40 }); s = sw.state;
      const b = adapter.addNode(s, "pc", { label: "PC-2", x: 80, y: 40 }); s = b.state;
      s = adapter.connectNodes(s, a.nodeId, sw.nodeId, { fromPort: "FastEthernet0", toPort: "FastEthernet0/1", cableType: "ethernet" }).state;
      s = adapter.connectNodes(s, b.nodeId, sw.nodeId, { fromPort: "FastEthernet0", toPort: "FastEthernet0/2", cableType: "ethernet" }).state;
      s = adapter.updateNode(s, a.nodeId, { ip: "192.168.1.10", prefix: 24 }).state;
      s = adapter.updateNode(s, b.nodeId, { ip: "192.168.1.20", prefix: 24 }).state;
      build.push(performance.now() - t0);
      const t1 = performance.now();
      const r1 = adapter.tracePing(s, a.nodeId, b.nodeId);
      cold.push(performance.now() - t1);
      const t2 = performance.now();
      adapter.tracePing(r1.state, a.nodeId, b.nodeId);
      warm.push(performance.now() - t2);
    }
    return { build, cold, warm };
  });
  await ctx.close();

  const jsCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const jsPage = await jsCtx.newPage();
  await jsPage.goto(`${base}#redes-bienvenida`, { waitUntil: "domcontentloaded" });
  await jsPage.waitForFunction(() => Boolean(window.RedesEngine));
  const benchJs = await jsPage.evaluate(() => {
    const E = window.RedesEngine;
    const cold = [], warm = [], build = [];
    for (let i = 0; i < 50; i++) {
      const t0 = performance.now();
      let s = E.createState({ nodes: [], links: [] });
      const a = E.addNode(s, "pc", { x: 20, y: 40 }); s = a.state;
      const sw = E.addNode(s, "switch", { x: 50, y: 40 }); s = sw.state;
      const b = E.addNode(s, "pc", { x: 80, y: 40 }); s = b.state;
      s = E.connectNodes(s, a.nodeId, sw.nodeId, { fromPort: "FastEthernet0", toPort: "Fa0/1", cableType: "ethernet" }).state;
      s = E.connectNodes(s, b.nodeId, sw.nodeId, { fromPort: "FastEthernet0", toPort: "Fa0/2", cableType: "ethernet" }).state;
      s = E.updateNode(s, a.nodeId, { ip: "192.168.1.10", prefix: 24 }).state;
      s = E.updateNode(s, b.nodeId, { ip: "192.168.1.20", prefix: 24 }).state;
      build.push(performance.now() - t0);
      const t1 = performance.now();
      let r1 = E.tracePing(s, a.nodeId, b.nodeId).state;
      r1 = E.runAll(r1);
      cold.push(performance.now() - t1);
      const t2 = performance.now();
      let r2 = E.tracePing(r1, a.nodeId, b.nodeId).state;
      E.runAll(r2);
      warm.push(performance.now() - t2);
    }
    return { build, cold, warm };
  });
  await jsCtx.close();

  const report = {
    device: { platform: `${os.platform()} ${os.release()}`, cpu: os.cpus()[0]?.model, chromium: browser.version() },
    wasmSizeBytes: wasmBytes,
    wasmCalls: calls,
    jsFallbackErrors: jsFallbacks.length,
    benchmark50Runs: {
      wasm: { buildLan: stats(benchWasm.build), pingColdArp: stats(benchWasm.cold), pingWarmCache: stats(benchWasm.warm) },
      js: { buildLan: stats(benchJs.build), pingColdArp: stats(benchJs.cold), pingWarmCache: stats(benchJs.warm) },
    },
  };
  console.log("=== BENCHMARK COMPARABLE JS vs RUST/WASM ===");
  console.log(JSON.stringify(report, null, 2));
  console.log("✅ test-redes-wasm-e2e OK");
} finally {
  await browser.close();
  server.close();
}
