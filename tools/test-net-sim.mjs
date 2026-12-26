import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { chromium } from "@playwright/test";

const require = createRequire(import.meta.url);
const engine = require("../js/net-sim-engine.js");
const ROOT = path.resolve(process.cwd());
const WRITE_SHOTS = process.argv.includes("--shots") || process.env.NETSIM_SHOTS === "1" || process.env.REDES_SHOTS === "1";
const SHOT_DIR = process.env.NETSIM_SHOT_DIR || path.join(ROOT, "test-results", "redes-shots");
if (WRITE_SHOTS) fs.mkdirSync(SHOT_DIR, { recursive: true });

// =========================================================================
// 1. Pruebas unitarias del motor puro (sin DOM, portable a Rust/WASM)
// =========================================================================
function runEngineTests() {
  let st = engine.createDefaultState();
  assert.equal(st.nodes.length, 3);
  assert.equal(st.links.length, 2);
  assert.equal(engine.addNode(st, "router").ok, false, "Router debe estar bloqueado en esta versión");

  // Ping válido: ARP Request -> ARP Reply -> ICMP Echo Request -> ICMP Echo Reply
  st = engine.preparePing(st, "pc-1", "pc-2").state;
  const protos = st.simulation.events.map((e) => e.kind);
  assert.deepEqual(protos, [
    "ARP_REQUEST", "ARP_REQUEST",
    "ARP_REPLY", "ARP_REPLY",
    "ICMP_ECHO_REQUEST", "ICMP_ECHO_REQUEST",
    "ICMP_ECHO_REPLY", "ICMP_ECHO_REPLY",
  ]);
  for (const ev of st.simulation.events) {
    assert.ok(ev.sent && ev.received && ev.reason, "Cada evento debe explicar qué salió, quién recibió y por qué");
  }
  while (st.simulation.cursor < st.simulation.events.length - 1) {
    st = engine.stepSimulation(st).state;
  }
  assert.equal(st.simulation.status, "done");
  assert.equal(st.arpCache["pc-1"]["192.168.1.20"], "02:AA:00:00:00:02");

  // Cable desconectado
  let disc = engine.removeLink(engine.createDefaultState(), "lnk-2").state;
  disc = engine.preparePing(disc, "pc-1", "pc-2").state;
  assert.equal(disc.simulation.events[0].kind, "ARP_REQUEST");
  assert.equal(disc.simulation.events[1].kind, "ERROR_NO_LINK");
  disc = engine.stepSimulation(disc).state;
  disc = engine.stepSimulation(disc).state;
  assert.equal(disc.simulation.status, "error");
  // Reiniciar conserva la topología editada
  disc = engine.resetSimulation(disc).state;
  assert.equal(disc.links.length, 1, "Reiniciar debe conservar la topología editada");
  assert.equal(disc.simulation.status, "idle");

  // Subred distinta sin puerta de enlace
  let sub = engine.updateNodeConfig(engine.createDefaultState(), "pc-2", { ip: "192.168.2.20", prefix: 24 }).state;
  sub = engine.preparePing(sub, "pc-1", "pc-2").state;
  assert.equal(sub.simulation.events[0].kind, "ERROR_NO_GATEWAY");
  sub = engine.stepSimulation(sub).state;
  assert.equal(sub.simulation.status, "error");
  assert.equal(sub.simulation.lastStopNodeId, "pc-1");

  // Eliminar equipo limpia enlaces dependientes
  let del = engine.addNode(engine.createDefaultState(), "pc").state;
  const newPcId = del.nodes[del.nodes.length - 1].id;
  del = engine.connectNodes(del, newPcId, "sw-0").state;
  assert.equal(del.links.length, 3);
  del = engine.removeNode(del, newPcId).state;
  assert.equal(del.links.length, 2, "Eliminar un nodo debe limpiar los cables dependientes");

  // Consola compartida
  let con = engine.runConsoleCommand(engine.createDefaultState(), "pc-1", "ping 192.168.1.20").state;
  assert.equal(con.simulation.status, "done");
  assert.ok(con.consoleHistory["pc-1"].some((l) => l.kind === "ok"));

  console.log("  ✅ Motor NetSimEngine OK (ARP/ICMP, cable roto, subred sin gateway, borrado en cascada, consola)");
}

// =========================================================================
// 2. Servidor estático + pruebas Chromium (1280 px y 390 px)
// =========================================================================
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const fp = path.join(ROOT, rel);
      if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      const ext = path.extname(fp).toLowerCase();
      res.writeHead(200, { "Content-Type": MIME[ext] || "application/octet-stream" });
      fs.createReadStream(fp).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      resolve({ server, base: `http://127.0.0.1:${port}` });
    });
  });
}

async function runBrowserTests() {
  const { server, base } = await startServer();
  const browser = await chromium.launch({ headless: true });
  const errors = [];

  try {
    // --- Escritorio 1280x800 ---
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`[desktop pageerror] ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") errors.push(`[desktop console.error] ${m.text()}`); });

    await page.goto(`${base}/#tel335-simulador-red`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".netsim-card");
    await page.waitForSelector('.netsim-node[data-node-id="pc-1"]');

    // Verificar estado inicial y Router deshabilitado
    const routerDisabled = await page.locator('button.netsim-tool-btn:has-text("Router")').isDisabled();
    assert.equal(routerDisabled, true, "El botón Router debe aparecer deshabilitado");
    assert.ok(await page.locator('.netsim-node[data-node-id="pc-1"]').innerText().then((t) => t.includes("192.168.1.10")));
    assert.ok(await page.locator('.netsim-node[data-node-id="pc-2"]').innerText().then((t) => t.includes("192.168.1.20")));

    // Enviar ping y avanzar eventos ARP -> ICMP
    await page.click("#netsim-ping-btn");
    const step1Txt = await page.locator(".netsim-log").innerText();
    assert.ok(step1Txt.includes("ARP") && step1Txt.includes("ARP Request"), "El primer evento debe ser ARP Request");

    // Avanzar 4 pasos hasta llegar a ICMP Echo Request (paso 5 de 8) para captura fiel a la referencia
    for (let i = 0; i < 4; i++) {
      await page.click("#netsim-step-btn");
    }
    const midTxt = await page.locator(".netsim-log").innerText();
    assert.ok(midTxt.includes("ICMP Echo Request"), `Se esperaba ICMP Echo Request, salió: ${midTxt}`);
    await page.waitForTimeout(200);

    // Captura opcional de escritorio (1280 px) con ICMP Echo Request activo
    if (WRITE_SHOTS) await page.screenshot({ path: path.join(SHOT_DIR, "simulador-red-1280.png"), fullPage: false });

    // Terminar la secuencia
    for (let i = 0; i < 3; i++) await page.click("#netsim-step-btn");
    assert.ok((await page.locator(".netsim-status-pill").innerText()).includes("Ping completado"));

    // Verificar pestaña Simulación de paquetes
    await page.click('button[data-netsim-tab="simulation"]');
    const logItems = await page.locator(".netsim-log-item").count();
    assert.equal(logItems, 8, "La pestaña Simulación debe mostrar los 8 eventos");

    // Verificar pestaña Consola compartiendo el mismo estado
    await page.click('button[data-netsim-tab="console"]');
    await page.fill("#netsim-console-input", "ping 192.168.1.20");
    await page.click('.netsim-console-form button[type="submit"]');
    const termTxt = await page.locator(".netsim-terminal").innerText();
    assert.ok(termTxt.includes("Respuesta desde 192.168.1.20"), "La consola debe ejecutar ping y mostrar respuesta");

    // Volver a Topología y probar subred distinta sin gateway
    await page.click('button[data-netsim-tab="topology"]');
    await page.click('.netsim-node[data-node-id="pc-2"]');
    await page.fill("#netsim-edit-ip", "192.168.2.20");
    await page.click('button:has-text("Aplicar")');
    await page.click("#netsim-ping-btn");
    const subErr = await page.locator(".netsim-log").innerText();
    assert.ok(subErr.includes("Subred distinta"), "Debe detectar subred distinta sin gateway");

    // Restaurar ejemplo, desconectar cable y comprobar fallo + Reiniciar conserva edición
    await page.click("#netsim-restore-btn");
    await page.click('button.netsim-tool-btn:has-text("Eliminar")');
    // Clic en cable lnk-2 mediante el botón del inspector alternativo (o hit line)
    await page.click('button.netsim-tool-btn:has-text("Eliminar")');
    await page.click('.netsim-node[data-node-id="pc-2"]');
    await page.click('button:has-text("Quitar cable")');
    assert.ok((await page.locator(".netsim-conn-summary").innerText()).includes("Conexiones (1)"));

    // Seleccionar PC-1 como origen para ver ARP Request -> Switch-0 -> Cable desconectado (2 pasos)
    await page.click('.netsim-node[data-node-id="pc-1"]');
    await page.click("#netsim-ping-btn");
    await page.click("#netsim-step-btn");
    const discErr = await page.locator(".netsim-log").innerText();
    assert.ok(discErr.includes("Cable desconectado"), "Debe mostrar el error Cable desconectado");

    await page.click("#netsim-reset-btn");
    assert.ok((await page.locator(".netsim-conn-summary").innerText()).includes("Conexiones (1)"), "Reiniciar no debe restaurar cables borrados");
    assert.ok((await page.locator(".netsim-status-pill").innerText()).includes("Listo"));

    // Restaurar ejemplo y verificar teclado + foco + sin overflow horizontal
    await page.click("#netsim-restore-btn");
    await page.keyboard.press("Tab");
    const hasOverflowDesktop = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(hasOverflowDesktop, false, "Escritorio 1280 px no debe tener overflow horizontal");
    await ctx.close();

    // --- Móvil 390x844 con movimiento reducido ---
    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" });
    const mPage = await mCtx.newPage();
    mPage.on("pageerror", (e) => errors.push(`[mobile pageerror] ${e.message}`));
    mPage.on("console", (m) => { if (m.type() === "error") errors.push(`[mobile console.error] ${m.text()}`); });

    await mPage.goto(`${base}/#tel335-simulador-red`, { waitUntil: "domcontentloaded" });
    await mPage.waitForSelector(".netsim-card");
    await mPage.click("#netsim-ping-btn");
    await mPage.evaluate(() => window.scrollTo(0, 0));
    await mPage.waitForTimeout(150);
    const hasOverflowMobile = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    assert.equal(hasOverflowMobile, false, "Móvil 390 px no debe tener overflow horizontal");
    if (WRITE_SHOTS) await mPage.screenshot({ path: path.join(SHOT_DIR, "simulador-red-390.png"), fullPage: false });
    await mCtx.close();

    assert.equal(errors.length, 0, `Errores detectados:\n${errors.join("\n")}`);
    console.log(`  ✅ Chromium 1280 px y 390 px OK (0 errores JS/consola, sin overflow, movimiento reducido OK)`);
    if (WRITE_SHOTS) console.log(`  ✅ Capturas guardadas en ${SHOT_DIR}`);
  } finally {
    await browser.close();
    server.close();
  }
}

runEngineTests();
runBrowserTests().catch((err) => {
  console.error("❌ test-net-sim FALLÓ:", err);
  process.exit(1);
});
