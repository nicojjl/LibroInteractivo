import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { createRequire } from "node:module";
import { chromium } from "@playwright/test";

const require = createRequire(import.meta.url);
const E = require("../js/redes-engine.js");
const G = require("../js/redes-grader.js");

const ROOT = path.resolve(process.cwd());
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "redes/data/catalog.json"), "utf8"));
const labsDoc = JSON.parse(fs.readFileSync(path.join(ROOT, "redes/data/labs.json"), "utf8"));
const labs = labsDoc.labs;
const practiceDoc = JSON.parse(fs.readFileSync(path.join(ROOT, "redes/data/practice-scenarios.json"), "utf8"));
const practiceById = new Map(practiceDoc.scenarios.map((s) => [s.id, s]));

// 1. Validación estructural: 8 módulos x 4 clases = 32 + 8 laboratorios + escenarios guiados distintos + equilibrio de cierres
assert.equal(catalog.modules.length, 8, "Debe haber 8 módulos");
assert.equal(labs.length, 8, "Debe haber 8 certámenes de laboratorio");
let totalLessons = 0;
const keyCounts = { a: 0, b: 0, c: 0 };
for (const mod of catalog.modules) {
  assert.equal(mod.lessons.length, 4, `${mod.id} debe tener 4 clases`);
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, mod.dataFile), "utf8"));
  assert.equal(data.lessons.length, 4);
  const lab = labs.find((x) => x.id === mod.labId);
  const labNodeIds = new Set((lab?.variants ? lab.variants[0].initialTopology.nodes : lab?.initialTopology?.nodes || []).map((n) => n.id));
  for (const l of data.lessons) {
    totalLessons++;
    assert.ok(l.plannedMinutes >= 25 && l.plannedMinutes <= 30, `${l.id} debe planificar 25-30 min`);
    assert.ok(l.situation && l.visual?.alt && l.demo?.output && l.demo?.lookFor && l.guided?.length && l.challenge?.solution && l.closing?.check, `${l.id} debe contener los 6 bloques`);
    assert.ok(l.practice?.scenarioId && l.practice.predict && l.practice.execute && l.practice.observe && l.practice.explain, `${l.id} debe incluir práctica guiada predecir/ejecutar/observar/explicar`);
    const sc = practiceById.get(l.practice.scenarioId);
    assert.ok(sc, `${l.id} apunta a escenario inexistente: ${l.practice.scenarioId}`);
    assert.ok(sc.id !== mod.labId, `${l.id} no debe apuntar directamente al certamen ${mod.labId}`);
    const overlap = sc.initialTopology.nodes.filter((n) => labNodeIds.has(n.id));
    assert.equal(overlap.length, 0, `${l.id} (${sc.id}) comparte nodos con el certamen ${mod.labId}: ${overlap.map((n) => n.id).join(",")}`);
    const corrects = l.closing.check.options.filter((o) => o.ok);
    assert.equal(corrects.length, 1, `${l.id} debe tener exactamente 1 opción correcta`);
    assert.ok(corrects[0].id in keyCounts, `${l.id} clave inesperada: ${corrects[0].id}`);
    keyCounts[corrects[0].id]++;
  }
}
assert.equal(totalLessons, 32, "Total de clases debe ser 32");
const maxKeyCount = Math.max(keyCounts.a, keyCounts.b, keyCounts.c);
const maxKeyPct = (maxKeyCount / totalLessons) * 100;
assert.ok(maxKeyPct <= 40, `Sesgo en cierres excesivo: ${JSON.stringify(keyCounts)} (máx ${maxKeyPct.toFixed(1)}% > 40%)`);
console.log(`  ✅ Estructura verificada: 8 módulos, 32 clases (prácticas distintas PEOE, cierres ${JSON.stringify(keyCounts)} máx ${maxKeyPct.toFixed(1)}%), 8 certámenes`);

// 2. Matriz completa de los 8 evaluadores (evidencia real del simulador, obsoleta, MC-only, alternativa, legado)
const labById = (id) => labs.find((l) => l.id === id);
const execPing = (s, a, b) => E.runAll(E.tracePing(s, a, b).state);
const execPing6 = (s, a, b) => E.runAll(E.tracePing6(s, a, b).state);

{
  // M01
  const l = labById("redes-m01-lab");
  assert.equal(G.gradeLab(l, E.createState(l.initialTopology), {}).passed, false);
  let s = E.createState(l.initialTopology);
  s = E.updateNode(s, "pc-2", { ip: "192.168.10.20", prefix: 24 }).state;
  s = E.updateNode(s, "pc-3", { ip: "192.168.10.30", prefix: 24 }).state;
  // Parcial sin conectar PC-3
  assert.equal(G.gradeLab(l, s, { "m01-ev1": "a", "m01-ev2": "b" }).passed, false);
  s = E.connectNodes(s, "pc-3", "sw-0").state;
  // Solo marcar respuestas correctas sin ejecutar pruebas en el simulador -> 0/20 práctica (80/100, NO aprueba)
  const mcOnly = G.gradeLab(l, s, { "m01-ev1": "a", "m01-ev2": "b" });
  assert.equal(mcOnly.sections.evidence.practical, 0, "MC sin pruebas prácticas no debe acreditar pts");
  assert.equal(mcOnly.sections.evidence.interpretive, 10);
  assert.equal(mcOnly.passed, false, "No debe aprobar sin evidencia práctica suficiente");
  // Orden inverso alternativo (PC-2 -> PC-1 y PC-3 -> PC-1) también válido
  s = execPing(s, "pc-2", "pc-1");
  s = execPing(s, "pc-3", "pc-1");
  assert.equal(G.gradeLab(l, s, { "m01-ev1": "a", "m01-ev2": "b" }).total, 100);
  // Evidencia obsoleta: editar IP tras ejecutar pruebas invalida la evidencia previa
  const stale = E.updateNode(s, "pc-3", { ip: "192.168.10.31", prefix: 24 }).state;
  const staleRes = G.gradeLab(l, stale, { "m01-ev1": "a", "m01-ev2": "b" });
  assert.equal(staleRes.sections.evidence.practical, 0, "Cambiar topología/config debe invalidar evidencia previa");
  assert.ok(staleRes.checks.some((c) => c.detail.includes("Obsoleta")), "Debe indicar evidencia obsoleta");
  // Compatibilidad con intento legado sin topologyRev ni evidenceLog
  const legacyRaw = JSON.parse(JSON.stringify(s));
  delete legacyRaw.topologyRev;
  delete legacyRaw.evidenceLog;
  const legacyRes = G.gradeLab(l, E.createState(legacyRaw), { "m01-ev1": "a", "m01-ev2": "b" });
  assert.equal(legacyRes.sections.evidence.practical, 0);
  assert.equal(legacyRes.total, 80);
}
{
  // M02 (sin reparar / sin evidencia falla; 1.º ping ARP + 2.º ping caché = 100)
  const l = labById("redes-m02-lab");
  assert.equal(G.gradeLab(l, E.createState(l.initialTopology), {}).passed, false);
  let s = E.connectNodes(E.createState(l.initialTopology), "sw-0", "pc-2").state;
  assert.equal(G.gradeLab(l, s, {}).total, 70); // Sin evidencia pierde 30 pts
  s = execPing(s, "pc-1", "pc-2"); // 1.º ping con caché vacía (ARP)
  const afterFirst = G.gradeLab(l, s, { "m02-ev1": "a", "m02-ev2": "b" });
  assert.equal(afterFirst.sections.evidence.practical, 10, "Solo el 1.º ping ARP debe dar 10/20 práctica");
  s = execPing(s, "pc-1", "pc-2"); // 2.º ping con caché poblada
  assert.equal(G.gradeLab(l, s, { "m02-ev1": "a", "m02-ev2": "b" }).total, 100);
}
{
  // M03 (solapado falla aunque pings pasen; óptimo y alternativo + evidencia = 100)
  const l = labById("redes-m03-lab");
  assert.equal(G.gradeLab(l, E.createState(l.initialTopology), { "m03-ev1": "a", "m03-ev2": "b" }).passed, false);
  let s1 = E.createState(l.initialTopology);
  s1 = E.updateNode(s1, "pc-a1", { ip: "10.20.0.10", prefix: 26 }).state;
  s1 = E.updateNode(s1, "pc-a2", { ip: "10.20.0.20", prefix: 26 }).state;
  s1 = E.updateNode(s1, "pc-b1", { ip: "10.20.0.70", prefix: 27 }).state;
  s1 = E.updateNode(s1, "pc-b2", { ip: "10.20.0.80", prefix: 27 }).state;
  assert.equal(G.gradeLab(l, s1, { "m03-ev1": "a", "m03-ev2": "b" }).sections.evidence.practical, 0);
  s1 = execPing(execPing(s1, "pc-a1", "pc-a2"), "pc-b1", "pc-b2");
  assert.equal(G.gradeLab(l, s1, { "m03-ev1": "a", "m03-ev2": "b" }).total, 100);
  let s2 = E.updateNode(s1, "pc-b1", { ip: "10.20.0.130", prefix: 26 }).state;
  s2 = E.updateNode(s2, "pc-b2", { ip: "10.20.0.140", prefix: 26 }).state;
  s2 = execPing(execPing(s2, "pc-a1", "pc-a2"), "pc-b1", "pc-b2");
  assert.equal(G.gradeLab(l, s2, { "m03-ev1": "a", "m03-ev2": "b" }).total, 100);
}
{
  // M04 (solo ida falla; un solo sentido de evidencia = 10/20; bidireccional = 100)
  const l = labById("redes-m04-lab");
  let s = E.createState(l.initialTopology);
  s = E.updateNode(s, "r-sur", { interfaces: E.findNode(s, "r-sur").interfaces.map((i) => ({ ...i, up: true })) }).state;
  s = E.updateNode(s, "r-norte", { staticRoutes: [{ dst: "192.168.2.0", prefix: 24, nextHop: "10.0.0.2" }] }).state;
  assert.equal(G.gradeLab(l, s, { "m04-ev1": "b", "m04-ev2": "a" }).passed, false);
  s = E.updateNode(s, "r-sur", { staticRoutes: [{ dst: "192.168.1.0", prefix: 24, nextHop: "10.0.0.1" }] }).state;
  s = execPing(s, "pc-norte", "pc-sur");
  assert.equal(G.gradeLab(l, s, { "m04-ev1": "b", "m04-ev2": "a" }).sections.evidence.practical, 10);
  s = execPing(s, "pc-sur", "pc-norte");
  assert.equal(G.gradeLab(l, s, { "m04-ev1": "b", "m04-ev2": "a" }).total, 100);
}
{
  // M05 (troncal sin VLAN 20 falla; desconectar PC falla; completo + aislamiento probado = 100)
  const l = labById("redes-m05-lab");
  let s = E.updateLink(E.createState(l.initialTopology), "l-v10-b", { mode: "access", vlan: 10 }).state;
  assert.equal(G.gradeLab(l, s, { "m05-ev1": "a", "m05-ev2": "a" }).passed, false);
  s = E.updateLink(s, "lnk-trunk", { mode: "trunk", allowedVlans: [10, 20] }).state;
  s = execPing(execPing(s, "pc-v10-a", "pc-v10-b"), "pc-v20-a", "pc-v20-b");
  assert.equal(G.gradeLab(l, s, { "m05-ev1": "a", "m05-ev2": "a" }).sections.evidence.practical, 14);
  s = execPing(s, "pc-v10-b", "pc-v20-a"); // Par alternativo para probar aislamiento
  assert.equal(G.gradeLab(l, s, { "m05-ev1": "a", "m05-ev2": "a" }).total, 100);
  assert.equal(G.gradeLab(l, E.removeLink(s, "l-v20-b").state, { "m05-ev1": "a", "m05-ev2": "a" }).passed, false);
}
{
  // M06 (IP manual falla; solo IP sin DNS falla; DHCP + ping IP + DNS = 100)
  const l = labById("redes-m06-lab");
  let man = E.createState(l.initialTopology);
  man = E.updateNode(man, "pc-c1", { ip: "192.168.30.101", prefix: 24, gateway: "192.168.30.1", dns: "192.168.30.10", ipSource: "static" }).state;
  man = E.updateNode(man, "pc-c2", { ip: "192.168.30.102", prefix: 24, gateway: "192.168.30.1", dns: "192.168.30.10", ipSource: "static" }).state;
  assert.equal(G.gradeLab(l, man, { "m06-ev1": "a", "m06-ev2": "b" }).passed, false);
  let s = E.createState(l.initialTopology);
  s = E.updateNode(s, "srv-1", { dhcp: { ...E.findNode(s, "srv-1").dhcp, enabled: true } }).state;
  s = E.runDhcpLease(s, "pc-c1").state;
  s = E.runDhcpLease(s, "pc-c2").state;
  assert.equal(G.gradeLab(l, s, { "m06-ev1": "a", "m06-ev2": "b" }).passed, false);
  s = E.updateNode(s, "srv-1", { dnsConfig: { enabled: true, records: { "portal.sala.example": "192.168.30.10" } } }).state;
  // Al cambiar DNS config en srv-1 se invalida evidencia previa: volver a solicitar DHCP / probar ping / DNS
  s = E.runDhcpLease(s, "pc-c1").state;
  s = execPing(s, "pc-c1", "srv-1");
  s = E.resolveDns(s, "pc-c1", "portal.sala.example").state;
  assert.equal(G.gradeLab(l, s, { "m06-ev1": "a", "m06-ev2": "b" }).total, 100);
}
{
  // M07 (duplicado DAD falla; equivalente y comprimida + ping6 + ping = 100)
  const l = labById("redes-m07-lab");
  assert.equal(G.gradeLab(l, E.createState(l.initialTopology), { "m07-ev1": "a", "m07-ev2": "b" }).passed, false);
  let s1 = E.updateNode(E.createState(l.initialTopology), "pc-2", { ipv6: "2001:0db8:0010:0:0:0:0:20" }).state;
  s1 = execPing(execPing6(s1, "pc-1", "pc-2"), "pc-1", "pc-2");
  assert.equal(G.gradeLab(l, s1, { "m07-ev1": "a", "m07-ev2": "b" }).total, 100);
  let s2 = E.updateNode(E.createState(l.initialTopology), "pc-2", { ipv6: "2001:db8:10::20" }).state;
  s2 = execPing(execPing6(s2, "pc-1", "pc-2"), "pc-1", "pc-2");
  assert.equal(G.gradeLab(l, s2, { "m07-ev1": "a", "m07-ev2": "b" }).total, 100);
}
{
  // M08 variantes A y B con evidencia completa del simulador
  const l = labById("redes-m08-lab");
  assert.equal(G.gradeLab(l, E.createState(l.variants[0].initialTopology), {}).passed, false);
  let a = E.createState(l.variants[0].initialTopology);
  a = E.updateLink(a, "lnk-trunk", { mode: "trunk", allowedVlans: [10, 20] }).state;
  a = E.updateNode(a, "srv-ofi", { dhcp: { ...E.findNode(a, "srv-ofi").dhcp, enabled: true }, dnsConfig: { enabled: true, records: { "intranet.oficina.example": "192.168.10.5" } } }).state;
  a = E.runDhcpLease(a, "pc-adm2").state;
  a = execPing(execPing(a, "pc-adm1", "pc-adm2"), "pc-adm1", "pc-vis1");
  a = E.resolveDns(a, "pc-adm1", "intranet.oficina.example").state;
  assert.equal(G.gradeLab(l, a, { "m08-ev1": "a", "m08-ev2": "b" }).total, 100);

  assert.equal(G.gradeLab(l, E.createState(l.variants[1].initialTopology), {}).passed, false);
  let b = E.createState(l.variants[1].initialTopology);
  b = E.updateLink(b, "l-a2", { mode: "access", vlan: 10 }).state;
  b = E.updateNode(b, "pc-adm1", { dns: "192.168.10.5" }).state;
  b = E.updateNode(b, "srv-ofi", { dnsConfig: { enabled: true, records: { "intranet.oficina.example": "192.168.10.5" } } }).state;
  b = E.runDhcpLease(b, "pc-adm2").state;
  b = execPing(execPing(b, "pc-adm1", "pc-adm2"), "pc-adm2", "pc-vis1");
  b = E.resolveDns(b, "pc-adm1", "intranet.oficina.example").state;
  assert.equal(G.gradeLab(l, b, { "m08-ev1": "a", "m08-ev2": "b" }).total, 100);
}
{
  // Bloque 1: Validación de cableado por interfaces (PC FastEthernet0 -> Router GigabitEthernet0/0/0, ocupado, incompatible, auto)
  let s = E.createState({ nodes: [], links: [] });
  const rPc = E.addNode(s, "pc", { id: "pc-t", label: "PC-T" }); s = rPc.state;
  const rRt = E.addNode(s, "router", { id: "r-t", label: "R-T" }); s = rRt.state;
  // RS 232 y Console no son compatibles con Ethernet
  const incPc = E.connectNodes(s, "pc-t", "r-t", { cableType: "ethernet", fromPort: "RS 232", toPort: "GigabitEthernet0/0/0" });
  assert.equal(incPc.ok, false);
  assert.ok(incPc.error.toLowerCase().includes("no compatible"));
  const incRt = E.connectNodes(s, "pc-t", "r-t", { cableType: "ethernet", fromPort: "FastEthernet0", toPort: "Console" });
  assert.equal(incRt.ok, false);
  assert.ok(incRt.error.toLowerCase().includes("no compatible"));
  // Conexión explícita PC FastEthernet0 -> Router GigabitEthernet0/0/0
  const okConn = E.connectNodes(s, "pc-t", "r-t", { cableType: "ethernet", fromPort: "FastEthernet0", toPort: "GigabitEthernet0/0/0" });
  assert.equal(okConn.ok, true);
  assert.equal(E.portDisplayName(E.findNode(okConn.state, "pc-t"), okConn.link.fromPort), "FastEthernet0");
  assert.equal(E.portDisplayName(E.findNode(okConn.state, "r-t"), okConn.link.toPort), "GigabitEthernet0/0/0");
  // Verificar puerto ocupado
  const occ = E.canConnectPort(okConn.state, "pc-t", "FastEthernet0", "ethernet");
  assert.equal(occ.ok, false);
  assert.equal(occ.status, "occupied");
  const occR = E.canConnectPort(okConn.state, "r-t", "GigabitEthernet0/0/0", "ethernet");
  assert.equal(occR.ok, false);
  assert.equal(occR.status, "occupied");
  // Verificar modo automático salta puerto ocupado y serie
  const rSw = E.addNode(okConn.state, "switch", { id: "sw-t", label: "SW-T" });
  const autoConn = E.connectNodes(rSw.state, "r-t", "sw-t", { cableType: "auto" });
  assert.equal(autoConn.ok, true);
  assert.equal(E.portDisplayName(E.findNode(autoConn.state, "r-t"), autoConn.link.fromPort), "GigabitEthernet0/0/1");
  assert.equal(E.portDisplayName(E.findNode(autoConn.state, "sw-t"), autoConn.link.toPort), "FastEthernet0/1");
}
console.log("  ✅ Los 8 evaluadores + cableado por interfaces (auto, ethernet, ocupado, incompatible) OK");

// 3. E2E en Chromium: navegación, persistencia, progreso, teclado, tema oscuro, móvil y boceto LAN existente
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2" };
function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
      const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
      const fp = path.join(ROOT, rel);
      if (!fp.startsWith(ROOT) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { "Content-Type": MIME[path.extname(fp).toLowerCase()] || "application/octet-stream" });
      fs.createReadStream(fp).pipe(res);
    });
    server.listen(0, "127.0.0.1", () => resolve({ server, base: `http://127.0.0.1:${server.address().port}` }));
  });
}

async function runBrowser() {
  const { server, base } = await startServer();
  const browser = await chromium.launch({ headless: true });
  const errors = [];
  const WRITE_SHOTS = process.argv.includes("--shots") || process.env.REDES_SHOTS === "1";
  const shotDir = path.join(ROOT, "test-results", "redes-shots");
  if (WRITE_SHOTS) fs.mkdirSync(shotDir, { recursive: true });
  try {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    page.on("pageerror", (e) => errors.push(`[pageerror] ${e.message}`));
    page.on("console", (m) => { if (m.type() === "error") errors.push(`[console.error] ${m.text()}`); });

    // Portada -> Redes -> M01 C1 -> completar -> progreso 1/32
    await page.goto(`${base}/#portada`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('a[href="#redes-bienvenida"]');
    await page.click('a[href="#redes-bienvenida"]');
    await page.waitForSelector(".redes-grid");
    await page.click('.redes-hero a[href="#redes-m01-l1"]');
    await page.waitForSelector("#redes-mark-btn");
    await page.click("#redes-mark-btn");
    assert.ok((await page.locator("#redes-progress-summary").innerText()).includes("1/32"));

    // Probar escenario guiado distinto inline y feedback de cierre en M08 · C1
    await page.goto(`${base}/#redes-m08-l1`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#redes-open-practice");
    assert.ok((await page.locator(".redes-peoe").innerText()).includes("Predecir:"));
    await page.click("#redes-open-practice");
    await page.waitForSelector("#redes-practice-mount .rlab-card");
    assert.equal(await page.locator('#redes-practice-mount button[data-rlab-tab="rubric"]').count(), 0, "Escenario guiado no debe exponer rúbrica de certamen");
    await page.locator('input[name="rq-redes-m08-l1"][value="b"]').check();
    assert.ok((await page.locator('[data-redes-quiz="redes-m08-l1"] .redes-fb').innerText()).startsWith("✓"), "Opción correcta b debe devolver feedback positivo");
    await page.locator('input[name="rq-redes-m08-l1"][value="a"]').check();
    assert.ok((await page.locator('[data-redes-quiz="redes-m08-l1"] .redes-fb').innerText()).startsWith("✗"), "Distractor a debe devolver feedback negativo");

    // Navegar normalmente desde la bienvenida a los 8 certámenes + laboratorio libre + boceto LAN
    for (const l of labs) {
      await page.goto(`${base}/#redes-bienvenida`, { waitUntil: "domcontentloaded" });
      await page.waitForSelector(".redes-grid");
      await page.click(`.redes-grid a[href="#${l.id}"]`);
      await page.waitForSelector(".rlab-card");
      const h1 = await page.locator(".rlab-head h1").innerText();
      assert.ok(h1.includes(l.title), `Certamen ${l.id} debe mostrar su título`);
    }

    // Probar ambas variantes de M08 desde su ruta normal (IP ahora vive en el inspector lateral)
    await page.goto(`${base}/#redes-m08-lab`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('button:has-text("Variante A")');
    await page.click('button:has-text("Variante B")');
    assert.equal(await page.locator('button:has-text("Variante B")').getAttribute("aria-pressed"), "true");
    await page.click('.rlab-node[data-node-id="pc-adm2"]');
    assert.ok((await page.locator(".pt-inspector").innerText()).includes("192.168.10.99"));
    await page.click('button:has-text("Variante A")');
    assert.equal(await page.locator('button:has-text("Variante A")').getAttribute("aria-pressed"), "true");

    // Laboratorio libre: cableado por interfaces (PC FastEthernet0 -> Router GigabitEthernet0/0/0, incompatible, Esc, ocupado, desconectar)
    await page.goto(`${base}/#redes-laboratorio`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".rlab-card");
    await page.click('button:has-text("+ PC")');
    await page.click('button:has-text("+ Router")');
    const freeIds = await page.locator(".rlab-node").evaluateAll((els) => els.map((e) => e.dataset.nodeId));
    const freePc = freeIds.find((id) => id.startsWith("pc-"));
    const freeRt = freeIds.find((id) => id.startsWith("router-") || id.startsWith("r-"));
    await page.click('button[data-cable-tool="ethernet"]');
    await page.click(`.rlab-node[data-node-id="${freePc}"]`);
    await page.waitForSelector(".pt-port-menu");
    // Intentar puerto incompatible (RS 232) por teclado no debe conectar ni cerrar el menú
    const rsBtn = page.locator('.pt-port-menu button[data-port-name="RS 232"]');
    assert.equal(await rsBtn.getAttribute("data-port-status"), "incompatible");
    await rsBtn.focus();
    await page.keyboard.press("Enter");
    assert.ok((await page.locator(".pt-port-msg").innerText()).includes("No compatible"));
    // Elegir FastEthernet0 y comprobar cable provisional + cancelación con Esc
    await page.click('.pt-port-menu button[data-port-name="FastEthernet0"]');
    await page.waitForSelector(`.rlab-node[data-node-id="${freePc}"].is-cable-src`);
    const cBox = await page.locator(".rlab-canvas").boundingBox();
    await page.mouse.move(cBox.x + cBox.width * 0.55, cBox.y + cBox.height * 0.5);
    assert.equal(await page.locator(".rlab-link-preview").count(), 1, "Debe mostrarse el cable provisional al mover el puntero");
    await page.keyboard.press("Escape");
    assert.equal(await page.locator("line.rlab-link").count(), 0, "Esc debe cancelar sin dejar enlaces parciales");
    // Conectar PC FastEthernet0 -> Router GigabitEthernet0/0/0 por teclado y clic
    await page.click('button[data-cable-tool="ethernet"]');
    await page.locator(`.rlab-node[data-node-id="${freePc}"]`).focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector('.pt-port-menu button[data-port-name="FastEthernet0"]');
    await page.keyboard.press("Enter");
    await page.locator(`.rlab-node[data-node-id="${freeRt}"]`).focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector('.pt-port-menu button[data-port-name="GigabitEthernet0/0/0"]');
    await page.click('.pt-port-menu button[data-port-name="GigabitEthernet0/0/0"]');
    assert.equal(await page.locator("line.rlab-link").count(), 1, "Debe crearse el enlace PC -> Router");
    const linkBarTxt = await page.locator(".pt-link-bar").innerText();
    assert.ok(linkBarTxt.includes("FastEthernet0") && linkBarTxt.includes("GigabitEthernet0/0/0"), `Barra de cable debe mostrar ambos extremos: ${linkBarTxt}`);
    // Verificar estado Ocupado al abrir de nuevo el menú del PC
    await page.click('button[data-cable-tool="ethernet"]');
    await page.click(`.rlab-node[data-node-id="${freePc}"]`);
    assert.equal(await page.locator('.pt-port-menu button[data-port-name="FastEthernet0"]').getAttribute("data-port-status"), "occupied");
    await page.keyboard.press("Escape");
    // Abrir menú de puertos del Router (captura opcional) y verificar interfaz GigabitEthernet0/0/0 ocupada
    await page.click('button[data-cable-tool="ethernet"]');
    await page.click(`.rlab-node[data-node-id="${freeRt}"]`);
    await page.waitForSelector('.pt-port-menu button[data-port-name="GigabitEthernet0/0/0"]');
    assert.equal(await page.locator('.pt-port-menu button[data-port-name="GigabitEthernet0/0/0"]').getAttribute("data-port-status"), "occupied");
    if (WRITE_SHOTS) await page.screenshot({ path: path.join(shotDir, "redes-b2-router-ports-1280.png"), fullPage: false });
    await page.keyboard.press("Escape");
    // Inspector lateral del PC: Interfaces (resalta cable) + Configuración + Consola
    await page.click(`.rlab-node[data-node-id="${freePc}"]`);
    await page.waitForSelector(".pt-inspector");
    await page.click('.pt-insp-tab[data-insp-tab="interfaces"]');
    await page.locator(".pt-iface-row[data-highlight-link]").first().click();
    assert.equal(await page.locator("line.rlab-link.is-selected-link").count(), 1, "Elegir puerto conectado debe resaltar su cable");
    if (WRITE_SHOTS) await page.screenshot({ path: path.join(shotDir, "redes-b2-pc-inspector-1280.png"), fullPage: false });
    await page.click('.pt-insp-tab[data-insp-tab="console"]');
    await page.fill("#pt-insp-con-input", "ipconfig");
    await page.click('.pt-inspector form button[type="submit"]');
    assert.ok((await page.locator(".pt-insp-term").innerText()).includes("IPv4"));
    await page.click(".pt-insp-close");
    // El cable sigue resaltado; comprobar barra de cable y desconectar
    assert.equal(await page.locator(".pt-link-bar").count(), 1, "La barra de cable seleccionado debe seguir visible");
    await page.click('.pt-link-bar button:has-text("Desconectar")');
    assert.equal(await page.locator("line.rlab-link").count(), 0, "Desconectar debe eliminar el enlace");

    await page.goto(`${base}/#tel335-simulador-red`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector(".netsim-card");

    // M01: entrega fallida inicial (sin reparar ni evidencia)
    await page.goto(`${base}/#redes-m01-lab`, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('button[data-rlab-tab="rubric"]');
    await page.click('button[data-rlab-tab="rubric"]');
    await page.click("#rlab-grade-btn");
    const failTxt = await page.locator(".rlab-panel").first().innerText();
    assert.ok(/(Pendiente|Bloqueado)/.test(failTxt) && !failTxt.includes("100/100"), "Entrega inicial sin reparar debe fallar");

    // Volver a topología, resolver, probar movimiento por teclado (foco preservado) y ejecutar ambos pings
    await page.click('button[data-rlab-tab="topology"]');
    await page.waitForSelector('.rlab-node[data-node-id="pc-2"]');
    const origLeft = await page.locator('.rlab-node[data-node-id="pc-2"]').evaluate((el) => parseFloat(el.style.left));
    await page.locator('.rlab-node[data-node-id="pc-2"]').focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    const focusedId = await page.evaluate(() => document.activeElement?.dataset?.nodeId || "");
    assert.equal(focusedId, "pc-2", "El teclado debe mantener el foco en PC-2 tras moverlo");
    const movedLeft = await page.locator('.rlab-node[data-node-id="pc-2"]').evaluate((el) => parseFloat(el.style.left));
    assert.ok(movedLeft < origLeft - 3, `Teclado ArrowLeft x2 debe mover PC-2 (${origLeft} -> ${movedLeft})`);
    const lnk2x2 = await page.locator('line.rlab-link[data-link-id="lnk-2"]').getAttribute("x2");
    assert.ok(Number(lnk2x2) > 0, "El cable lnk-2 debe seguir alineado tras mover PC-2");

    await page.click('.rlab-node[data-node-id="pc-2"]');
    await page.fill("#rlab-f-ipv4", "192.168.10.20");
    await page.click('.rlab-panel button:has-text("Aplicar")');
    await page.click('.rlab-node[data-node-id="pc-3"]');
    await page.fill("#rlab-f-ipv4", "192.168.10.30");
    await page.click('.rlab-panel button:has-text("Aplicar")');
    await page.selectOption("#rlab-conn-sel", "sw-0");
    await page.click('.rlab-panel button:has-text("Conectar")');
    const dstSel = page.locator('select[aria-label="Destino de prueba"]');
    await dstSel.selectOption("pc-2");
    await page.click("#rlab-ping-btn");
    await dstSel.selectOption("pc-3");
    await page.click("#rlab-ping-btn");

    // Recargar a mitad de intento: verificar que la topología y evidencia registrada sobreviven
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector('button[data-rlab-tab="rubric"]');
    await page.click('button[data-rlab-tab="rubric"]');
    assert.ok((await page.locator(".rlab-panel").first().innerText()).includes("Acciones registradas en el simulador (2)"), "La evidencia registrada debe sobrevivir a la recarga");

    if (WRITE_SHOTS) {
      await page.click('button[data-rlab-tab="topology"]');
      await page.screenshot({ path: path.join(shotDir, "redes-b2-lan-1280.png"), fullPage: false });
      await page.click('button[data-rlab-tab="rubric"]');
    }

    await page.locator('input[name="rlab-ev-redes-m01-lab-m01-ev1"][value="a"]').check();
    await page.locator('input[name="rlab-ev-redes-m01-lab-m01-ev2"][value="b"]').check();
    await page.click("#rlab-grade-btn");
    assert.ok((await page.locator(".rlab-panel").first().innerText()).includes("100/100"));
    assert.ok((await page.locator(".rlab-panel").first().innerText()).includes("Solución de referencia"));

    // Recargar y comprobar persistencia del resultado 100/100
    await page.reload({ waitUntil: "domcontentloaded" });
    await page.waitForSelector('button[data-rlab-tab="rubric"]');
    await page.click('button[data-rlab-tab="rubric"]');
    assert.ok((await page.locator(".rlab-panel").first().innerText()).includes("100/100"), "El intento debe persistir al recargar");

    // Los 4 temas cambian la paleta --pt-arrow
    const themeArrows = {};
    for (const th of ["paper", "light", "coal", "ayu"]) {
      await page.evaluate((t) => document.documentElement.setAttribute("data-theme", t), th);
      themeArrows[th] = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--pt-arrow").trim());
    }
    assert.equal(new Set(Object.values(themeArrows)).size, 4, "Los 4 temas deben distinguir la paleta PT");
    await page.click('button[data-rlab-tab="topology"]');
    await page.keyboard.press("Tab");
    await ctx.close();

    // Móvil 390 px: M01, M04 (multi-router), M08 y boceto LAN sin overflow
    const mCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mPage = await mCtx.newPage();
    mPage.on("pageerror", (e) => errors.push(`[mobile pageerror] ${e.message}`));
    mPage.on("console", (m) => { if (m.type() === "error") errors.push(`[mobile console.error] ${m.text()}`); });
    for (const route of ["redes-m01-lab", "redes-m04-lab", "redes-m08-lab", "tel335-simulador-red"]) {
      await mPage.goto(`${base}/#${route}`, { waitUntil: "domcontentloaded" });
      await mPage.waitForSelector(route.startsWith("tel335") ? ".netsim-card" : ".rlab-card");
      const overflow = await mPage.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
      assert.equal(overflow, false, `Móvil 390 px en #${route} no debe tener overflow horizontal`);
      if (WRITE_SHOTS && route === "redes-m01-lab") {
        await mPage.locator(".rlab-canvas").scrollIntoViewIfNeeded();
        await mPage.waitForTimeout(100);
        await mPage.screenshot({ path: path.join(shotDir, "redes-b2-lan-390.png"), fullPage: false });
      }
    }
    await mCtx.close();

    assert.equal(errors.length, 0, `Errores detectados:\n${errors.join("\n")}`);
    console.log("  ✅ Chromium OK: 8 certámenes por navegación normal, M08 A/B, entrega fallida, teclado, recarga intermedia y final 100/100, 4 temas, móvil 390 px y boceto LAN");
  } finally {
    await browser.close();
    server.close();
  }
}

if (!process.argv.includes("--unit")) {
  runBrowser().catch((e) => {
    console.error("❌ test-redes FALLÓ:", e);
    process.exit(1);
  });
}
