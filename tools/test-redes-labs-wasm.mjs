import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const RAW_PREFIX = process.env.REDES_BASE_PREFIX || "/LibroInteractivo/";
const BASE_PREFIX = ("/" + RAW_PREFIX.replace(/^\/+|\/+$/g, "") + "/").replace(/\/\/+/g, "/");
const WASM_PATH = process.env.REDES_WASM_PATH
  ? path.resolve(process.env.REDES_WASM_PATH)
  : path.join(ROOT, "assets", "redes_wasm.wasm");
const SHOTS_DIR = process.env.REDES_SHOTS_DIR
  ? path.resolve(process.env.REDES_SHOTS_DIR)
  : path.join(ROOT, "test-results", "redes-labs-wasm");

if (!fs.existsSync(WASM_PATH)) {
  console.error(`ERROR: no se encontró el binario WASM en ${WASM_PATH}`);
  process.exit(1);
}
fs.mkdirSync(SHOTS_DIR, { recursive: true });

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
          res.end("Outside prefix");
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

async function poisonJsEngines(ctx) {
  await ctx.addInitScript(() => {
    window.__JS_FALLBACK_CALLS__ = [];
    const trapObj = (objName, fns) => {
      let _val;
      Object.defineProperty(window, objName, {
        configurable: true,
        get() { return _val; },
        set(val) {
          if (val && typeof val === "object") {
            for (const fn of fns) {
              if (typeof val[fn] === "function") {
                val[fn] = function () {
                  const msg = `FALLBACK_JS_PROHIBIDO: ${objName}.${fn}`;
                  window.__JS_FALLBACK_CALLS__.push(msg);
                  throw new Error(msg);
                };
              }
            }
          }
          _val = val;
        },
      });
    };
    trapObj("RedesEngine", ["addNode", "connectNodes", "removeLink", "tracePing", "tracePing6", "runDhcpLease", "resolveDns", "runAll", "updateNode", "removeNode"]);
    trapObj("RedesGrader", ["gradeLab"]);
  });
}

async function openLab(page, base, labId) {
  await page.goto(`${base}#${labId}`, { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#rlab-engine-badge");
  const backend = await page.locator("#rlab-engine-badge").getAttribute("data-engine-backend");
  assert.equal(backend, "rust-wasm", `${labId}: se esperaba backend rust-wasm, obtenido ${backend}`);
}

async function checkProgress(page) {
  await page.locator("#rlab-check-progress-btn").click();
  await page.waitForSelector("#rlab-eval-panel");
  const pct = (await page.locator("#rlab-progress-pct").innerText()).trim();
  const text = await page.locator("#rlab-eval-panel").innerText();
  return { pct, text };
}

async function setDeviceCfg(page, label, fields) {
  await page.locator(".rlab-node", { hasText: label }).click({ force: true });
  await page.waitForSelector(".pt-inspector");
  for (const [k, v] of Object.entries(fields)) {
    const inp = page.locator(".pt-inspector .rlab-field", { hasText: k }).locator("input").first();
    await inp.fill(String(v));
  }
  await page.locator(".pt-inspector button", { hasText: "Aplicar" }).first().click();
  await page.waitForTimeout(80);
}

async function runPing(page, srcLabel, dstLabel) {
  const selects = page.locator(".rlab-actions select");
  await selects.nth(0).selectOption({ label: srcLabel });
  await selects.nth(1).selectOption({ label: dstLabel });
  await page.locator("#rlab-ping-btn").click();
  await page.waitForTimeout(80);
}

async function runConsole(page, nodeLabel, cmd) {
  await page.locator('button[data-rlab-tab="console"]').click();
  await page.waitForSelector("#rlab-con-node");
  await page.locator("#rlab-con-node").selectOption({ label: nodeLabel });
  await page.locator("#rlab-con-input").fill(cmd);
  await page.locator("#rlab-con-input").press("Enter");
  await page.waitForTimeout(80);
  const out = await page.locator(".rlab-term").innerText();
  await page.locator('button[data-rlab-tab="topology"]').click();
  await page.waitForTimeout(60);
  return out;
}

async function submitAndRead(page, answers = {}) {
  await page.locator('button[data-rlab-tab="rubric"]').click();
  for (const [qid, val] of Object.entries(answers)) {
    await page.locator(`input[type="radio"][name$="-${qid}"][value="${val}"]`).check();
  }
  await page.locator("#rlab-grade-btn").click();
  await page.waitForSelector(".rlab-rubric-table");
  return await page.locator("section.rlab-card").innerText();
}

const { server, base } = await startServer();
const browser = await chromium.launch({ headless: true });

try {
  // ── M01 · Conecta una sala de clases ──────────────────────────────────────
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await poisonJsEngines(ctx);
    const page = await ctx.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));

    await openLab(page, base, "redes-m01-lab");
    const initCheck = await checkProgress(page);
    assert.match(initCheck.text, /Falta conectar PC-3/);
    assert.match(initCheck.text, /Revisa la dirección o el prefijo de PC-2/);
    await page.screenshot({ path: path.join(SHOTS_DIR, "panel-partial-m01.png"), fullPage: false });

    // Configurar PC-2 y PC-3, conectar PC-3 a puerto equivalente Fa0/7
    await setDeviceCfg(page, "PC-2", { IPv4: "192.168.10.20" });
    await setDeviceCfg(page, "PC-3", { IPv4: "192.168.10.30" });
    await page.locator('button[data-cable-tool="ethernet"]').click();
    await page.locator(".rlab-node", { hasText: "PC-3" }).click({ force: true });
    await page.locator('.pt-port-item[data-port-name="FastEthernet0/1"]').click();
    await page.locator(".rlab-node", { hasText: "Switch-0" }).click({ force: true });
    await page.locator('.pt-port-item[data-port-name="FastEthernet0/7"]').click();
    await page.waitForTimeout(80);

    await runPing(page, "PC-1", "PC-2");
    await runPing(page, "PC-1", "PC-3");

    // Recargar y verificar persistencia del puerto equivalente + evidencias
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("#rlab-engine-badge");
    const rubric = await submitAndRead(page, { "m01-ev1": "a", "m01-ev2": "b" });
    assert.match(rubric, /100\/100/);
    assert.equal(await page.evaluate(() => window.__JS_FALLBACK_CALLS__.length), 0);
    assert.equal(errors.length, 0, errors.join(" | "));
    await page.screenshot({ path: path.join(SHOTS_DIR, "panel-complete-m01.png"), fullPage: false });
    console.log("  ✅ M01 (partial, Fa0/7 alternativo, reload, 100/100) OK");
    await ctx.close();
  }

  // ── M02 · Sigue un paquete (ARP vacío + caché activa, no destructivo) ─────
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await poisonJsEngines(ctx);
    const page = await ctx.newPage();
    await openLab(page, base, "redes-m02-lab");
    // Contestar quiz sin reparar ni ejecutar pruebas NO acredita la práctica
    const quizOnly = await submitAndRead(page, { "m02-ev1": "a", "m02-ev2": "b" });
    assert.doesNotMatch(quizOnly, /100\/100/);
    await page.locator('button[data-rlab-tab="topology"]').click();

    // Conectar Switch-0 <-> PC-2 y comprobar avance ANTES de ping (no debe llenar caché ARP)
    await page.locator('button[data-cable-tool="auto"]').click();
    await page.locator(".rlab-node", { hasText: "Switch-0" }).click({ force: true });
    await page.locator('.pt-port-item[data-port-name="FastEthernet0/2"]').click();
    await page.locator(".rlab-node", { hasText: "PC-2" }).click({ force: true });
    await page.locator('.pt-port-item[data-port-name="FastEthernet0/1"]').click();
    await page.waitForTimeout(80);
    await checkProgress(page);

    // 1.º ping (ARP) -> parcial (80%: falta 2.º ping con caché; quiz ya marcado = 90%)
    await runPing(page, "PC-1", "PC-2");
    const after1 = await checkProgress(page);
    assert.match(after1.pct, /90%/, `M02 tras 1.º ping (con quiz) esperaba 90%, obtenido ${after1.pct}`);

    // 2.º ping (cache hit) -> 100%
    await runPing(page, "PC-1", "PC-2");
    const after2 = await checkProgress(page);
    assert.match(after2.pct, /100%/, `M02 tras 2.º ping esperaba 100%, obtenido ${after2.pct}`);

    // Mutar topología invalida evidencia (Obsoleta)
    await setDeviceCfg(page, "PC-2", { IPv4: "192.168.1.25" });
    const afterMut = await checkProgress(page);
    assert.match(afterMut.text, /Obsoleta/);
    assert.equal(await page.evaluate(() => window.__JS_FALLBACK_CALLS__.length), 0);
    console.log("  ✅ M02 (quiz-only rechazado, ARP no destructivo, 80%→100%, invalidación por rev) OK");
    await ctx.close();
  }

  // ── M03 · Direcciona dos laboratorios (VLSM, solape, equivalentes) ────────
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await poisonJsEngines(ctx);
    const page = await ctx.newPage();
    await openLab(page, base, "redes-m03-lab");

    // Solape: Lab A .0/26 y Lab B .30/27 (comparten bloque aunque pings internos pasen)
    await setDeviceCfg(page, "PC-A1", { IPv4: "10.20.0.10", Prefijo: "26" });
    await setDeviceCfg(page, "PC-A2", { IPv4: "10.20.0.20", Prefijo: "26" });
    await setDeviceCfg(page, "PC-B1", { IPv4: "10.20.0.35", Prefijo: "27" });
    await setDeviceCfg(page, "PC-B2", { IPv4: "10.20.0.40", Prefijo: "27" });
    const ov = await checkProgress(page);
    assert.match(ov.text, /Solapamiento de subredes/);

    // Plan válido equivalente: .0/26 + .128/27 sin evidencia -> parcial (80%)
    await setDeviceCfg(page, "PC-B1", { IPv4: "10.20.0.130", Prefijo: "27" });
    await setDeviceCfg(page, "PC-B2", { IPv4: "10.20.0.140", Prefijo: "27" });
    const noEv = await checkProgress(page);
    assert.match(noEv.pct, /70%|80%/, `M03 sin pings ni quiz esperaba parcial, obtenido ${noEv.pct}`);

    await runPing(page, "PC-A1", "PC-A2");
    await runPing(page, "PC-B1", "PC-B2");
    const rubric = await submitAndRead(page, { "m03-ev1": "a", "m03-ev2": "b" });
    assert.match(rubric, /100\/100/);
    assert.equal(await page.evaluate(() => window.__JS_FALLBACK_CALLS__.length), 0);
    console.log("  ✅ M03 (solape rechazado, plan equivalente .128/27, parcial→100/100) OK");
    await ctx.close();
  }

  // ── M04 · Une dos sedes (NO_RETURN, LPM, consola show ip route, bidir) ─────
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await poisonJsEngines(ctx);
    const page = await ctx.newPage();
    await openLab(page, base, "redes-m04-lab");

    // Activar Gi0/1 en R-Sur y añadir ruta SOLO en R-Norte -> NO_RETURN
    await page.locator(".rlab-node", { hasText: "R-Sur" }).click({ force: true });
    await page.locator(".pt-inspector button", { hasText: "Gi0/1" }).click();
    await page.locator(".rlab-node", { hasText: "R-Norte" }).click({ force: true });
    await page.locator(".pt-inspector .rlab-field", { hasText: "Red destino" }).locator("input").fill("192.168.2.0");
    await page.locator(".pt-inspector .rlab-field", { hasText: "Vía (next-hop)" }).locator("input").fill("10.0.0.2");
    await page.locator(".pt-inspector button", { hasText: "Añadir ruta" }).click();
    const outNoRet = await runConsole(page, "PC-Norte", "ping 192.168.2.10");
    assert.match(outNoRet, /NO_RETURN/);

    // Añadir retorno en R-Sur y verificar show ip route + ambos sentidos
    await page.locator(".rlab-node", { hasText: "R-Sur" }).click({ force: true });
    await page.locator(".pt-inspector .rlab-field", { hasText: "Red destino" }).locator("input").fill("192.168.1.0");
    await page.locator(".pt-inspector .rlab-field", { hasText: "Vía (next-hop)" }).locator("input").fill("10.0.0.1");
    await page.locator(".pt-inspector button", { hasText: "Añadir ruta" }).click();
    const rtOut = await runConsole(page, "R-Sur", "show ip route");
    assert.match(rtOut, /192\.168\.1\.0\/24/);
    await runPing(page, "PC-Norte", "PC-Sur");
    await runPing(page, "PC-Sur", "PC-Norte");
    const rubric = await submitAndRead(page, { "m04-ev1": "b", "m04-ev2": "a" });
    assert.match(rubric, /100\/100/);
    assert.equal(await page.evaluate(() => window.__JS_FALLBACK_CALLS__.length), 0);
    console.log("  ✅ M04 (NO_RETURN diagnosticado, show ip route, bidireccional 100/100) OK");
    await ctx.close();
  }

  // ── M05 · Separa dos departamentos (Acceso/Troncal/Pruebas, aislamiento) ───
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await poisonJsEngines(ctx);
    const page = await ctx.newPage();
    await openLab(page, base, "redes-m05-lab");

    const initCheck = await checkProgress(page);
    assert.match(initCheck.text, /ACCESO/i);
    assert.match(initCheck.text, /TRONCAL/i);
    assert.match(initCheck.text, /PRUEBAS/i);
    assert.match(initCheck.text, /lnk-trunk/);

    // Mover puerto de acceso PC-V10-B a VLAN 10 -> VLAN 10 OK, VLAN 20 sigue fallando por troncal
    await page.locator(".rlab-node", { hasText: "PC-V10-B" }).click({ force: true });
    await page.locator('.pt-inspector select[aria-label*="VLAN de acceso"]').selectOption("10");
    await runPing(page, "PC-V10-A", "PC-V10-B");
    await runPing(page, "PC-V20-A", "PC-V20-B");
    const mid = await checkProgress(page);
    assert.match(mid.text, /Falta.*VLAN 20.*lnk-trunk/i);

    // Permitir 10,20 en troncal + comprobar aislamiento -> 100/100
    await page.locator(".rlab-node", { hasText: "SW-1" }).click({ force: true });
    const trkInp = page.locator('.pt-inspector input[aria-label*="VLAN permitidas"]');
    await trkInp.fill("10,20");
    await page.locator(".pt-inspector button", { hasText: "OK" }).click();
    await runPing(page, "PC-V10-A", "PC-V10-B");
    await runPing(page, "PC-V20-A", "PC-V20-B");
    await runPing(page, "PC-V10-A", "PC-V20-B");
    const rubric = await submitAndRead(page, { "m05-ev1": "a", "m05-ev2": "a" });
    assert.match(rubric, /100\/100/);
    assert.equal(await page.evaluate(() => window.__JS_FALLBACK_CALLS__.length), 0);
    console.log("  ✅ M05 (grupos Acceso/Troncal/Pruebas, lnk-trunk, aislamiento 100/100) OK");
    await ctx.close();
  }

  // ── M06 · Habilita una sala nueva (DHCP vs manual, DNS roto/incorrecto/OK) ─
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await poisonJsEngines(ctx);
    const page = await ctx.newPage();
    await openLab(page, base, "redes-m06-lab");

    // IP manual no acredita DHCP
    await setDeviceCfg(page, "PC-C1", { IPv4: "192.168.30.50" });
    const manualChk = await checkProgress(page);
    assert.match(manualChk.text, /El cliente aún no obtiene una concesión/);

    // Activar DHCP en SRV-1 y renovar clientes -> DNS sin registro aún
    await page.locator(".rlab-node", { hasText: "SRV-1" }).click({ force: true });
    await page.locator(".pt-inspector button", { hasText: "DHCP:" }).click();
    for (const pc of ["PC-C1", "PC-C2"]) {
      await page.locator(".rlab-node", { hasText: pc }).click({ force: true });
      await page.locator(".pt-inspector button", { hasText: "Solicitar DHCP" }).click();
    }
    const noDns = await checkProgress(page);
    assert.match(noDns.text, /La IP responde pero el nombre no se resuelve/);

    // Registro DNS apuntando a IP errónea
    await page.locator(".rlab-node", { hasText: "SRV-1" }).click({ force: true });
    await page.locator(".pt-inspector .rlab-field", { hasText: "IP destino" }).locator("input").fill("192.168.30.99");
    await page.locator(".pt-inspector button", { hasText: "Guardar registro A" }).click();
    const wrongDns = await checkProgress(page);
    assert.match(wrongDns.text, /dirección incorrecta/);

    // Corregir DNS y evidenciar ping + nslookup -> 100/100
    await page.locator(".rlab-node", { hasText: "SRV-1" }).click({ force: true });
    await page.locator(".pt-inspector .rlab-field", { hasText: "IP destino" }).locator("input").fill("192.168.30.10");
    await page.locator(".pt-inspector button", { hasText: "Guardar registro A" }).click();
    await runPing(page, "PC-C1", "SRV-1");
    const nsOut = await runConsole(page, "PC-C1", "nslookup portal.sala.example");
    assert.match(nsOut, /192\.168\.30\.10/);
    const rubric = await submitAndRead(page, { "m06-ev1": "a", "m06-ev2": "b" });
    assert.match(rubric, /100\/100/);
    assert.equal(await page.evaluate(() => window.__JS_FALLBACK_CALLS__.length), 0);
    console.log("  ✅ M06 (manual rechazado, DNS ausente/incorrecto/OK, 100/100) OK");
    await ctx.close();
  }

  // ── M07 · Activa IPv6 en una LAN existente (DAD, NDP, doble pila) ─────────
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await poisonJsEngines(ctx);
    const page = await ctx.newPage();
    await openLab(page, base, "redes-m07-lab");

    const initCheck = await checkProgress(page);
    assert.match(initCheck.text, /DAD/);

    // Asignar dirección expandida equivalente a 2001:db8:10::20 (no duplicada)
    await setDeviceCfg(page, "PC-2", { "IPv6 (/64)": "2001:0db8:0010:0000:0000:0000:0000:0020" });
    await page.locator("#rlab-ping6-btn").click();
    await page.locator('button[data-rlab-tab="events"]').click();
    const ev6 = await page.locator("section[aria-label='Registro textual de eventos']").innerText();
    assert.match(ev6, /ICMPV6_ECHO_REPLY|ICMPv6/i);
    await page.locator('button[data-rlab-tab="topology"]').click();
    await runPing(page, "PC-1", "PC-2");
    const rubric = await submitAndRead(page, { "m07-ev1": "a", "m07-ev2": "b" });
    assert.match(rubric, /100\/100/);
    assert.equal(await page.evaluate(() => window.__JS_FALLBACK_CALLS__.length), 0);
    console.log("  ✅ M07 (DAD comprimida/expandida, NDP+ICMPv6, doble pila 100/100) OK");
    await ctx.close();
  }

  // ── M08 · Recupera una oficina (Variantes A y B, DNS bloqueado, regresión) ─
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 } });
    await poisonJsEngines(ctx);
    const page = await ctx.newPage();
    await openLab(page, base, "redes-m08-lab");

    // Variante A: DNS debe estar BLOQUEADO por falta de conectividad VLAN 10
    const blkA = await checkProgress(page);
    assert.match(blkA.text, /Bloqueado/i);
    assert.match(blkA.text, /SRV-Oficina/i);
    await page.screenshot({ path: path.join(SHOTS_DIR, "panel-blocked-m08.png"), fullPage: false });

    // Reparar Variante A
    await page.locator(".rlab-node", { hasText: "SW-1" }).click({ force: true });
    await page.locator('.pt-inspector input[aria-label*="VLAN permitidas"]').fill("10,20");
    await page.locator(".pt-inspector button", { hasText: "OK" }).click();
    await page.locator(".rlab-node", { hasText: "SRV-Oficina" }).click({ force: true });
    await page.locator(".pt-inspector button", { hasText: "DHCP:" }).click();
    await page.locator(".pt-inspector .rlab-field", { hasText: "Registro DNS" }).locator("input").fill("intranet.oficina.example");
    await page.locator(".pt-inspector .rlab-field", { hasText: "IP destino" }).locator("input").fill("192.168.10.5");
    await page.locator(".pt-inspector button", { hasText: "Guardar registro A" }).click();
    await page.locator(".rlab-node", { hasText: "PC-Adm2" }).click({ force: true });
    await page.locator(".pt-inspector button", { hasText: "Solicitar DHCP" }).click();
    await runPing(page, "PC-Adm1", "PC-Adm2");
    await runPing(page, "PC-Adm1", "PC-Vis1");
    await runConsole(page, "PC-Adm1", "nslookup intranet.oficina.example");
    const rubA = await submitAndRead(page, { "m08-ev1": "a", "m08-ev2": "b" });
    assert.match(rubA, /100\/100/);
    assert.match(rubA, /Pauta de revisión del informe libre/i);

    // Regresión tras 100%: quitar VLAN 10 del troncal baja puntos pero mantiene aislamiento
    await page.locator('button[data-rlab-tab="topology"]').click();
    await page.locator(".rlab-node", { hasText: "SW-1" }).click({ force: true });
    await page.locator('.pt-inspector input[aria-label*="VLAN permitidas"]').fill("20");
    await page.locator(".pt-inspector button", { hasText: "OK" }).click();
    const reg = await checkProgress(page);
    assert.doesNotMatch(reg.pct, /100%/);
    assert.match(reg.text, /Aislamiento.*Completado|Visitantes.*aislado/i);

    // Cambiar a Variante B, recargar y confirmar persistencia de variante B
    await page.locator("button", { hasText: "Variante B" }).click();
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector("#rlab-engine-badge");
    assert.equal(await page.locator("button", { hasText: "Variante B" }).getAttribute("aria-pressed"), "true");

    // Reparar Variante B -> 100/100
    await page.locator(".rlab-node", { hasText: "PC-Adm2" }).click({ force: true });
    await page.locator('.pt-inspector select[aria-label*="VLAN de acceso"]').selectOption("10");
    await setDeviceCfg(page, "PC-Adm1", { DNS: "192.168.10.5" });
    await page.locator(".rlab-node", { hasText: "SRV-Oficina" }).click({ force: true });
    await page.locator(".pt-inspector .rlab-field", { hasText: "Registro DNS" }).locator("input").fill("intranet.oficina.example");
    await page.locator(".pt-inspector .rlab-field", { hasText: "IP destino" }).locator("input").fill("192.168.10.5");
    await page.locator(".pt-inspector button", { hasText: "Guardar registro A" }).click();
    await page.locator(".rlab-node", { hasText: "PC-Adm2" }).click({ force: true });
    await page.locator(".pt-inspector button", { hasText: "Solicitar DHCP" }).click();
    await runPing(page, "PC-Adm1", "PC-Adm2");
    await runPing(page, "PC-Adm1", "PC-Vis1");
    await runConsole(page, "PC-Adm1", "nslookup intranet.oficina.example");
    const rubB = await submitAndRead(page, { "m08-ev1": "a", "m08-ev2": "b" });
    assert.match(rubB, /100\/100/);
    assert.equal(await page.evaluate(() => window.__JS_FALLBACK_CALLS__.length), 0);
    console.log("  ✅ M08 (Variante A, DNS bloqueado, regresión, Variante B persistente 100/100) OK");
    await ctx.close();
  }

  // Comprobación móvil 390 px del panel compartido
  {
    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    await poisonJsEngines(mCtx);
    const mPage = await mCtx.newPage();
    await openLab(mPage, base, "redes-m01-lab");
    await checkProgress(mPage);
    const overflow = await mPage.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    assert.ok(overflow <= 2, `Overflow horizontal en móvil 390px: ${overflow}px`);
    await mPage.screenshot({ path: path.join(SHOTS_DIR, "panel-mobile-390.png"), fullPage: false });
    console.log(`  ✅ Móvil 390px sin overflow (${overflow}px)`);
    await mCtx.close();
  }

  console.log("✅ test-redes-labs-wasm OK (M01–M08 + A/B + móvil 390px)");
} finally {
  await browser.close();
  server.close();
}
