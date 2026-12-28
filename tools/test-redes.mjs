import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const catalog = JSON.parse(fs.readFileSync(path.join(ROOT, "redes/data/catalog.json"), "utf8"));
const guias1 = JSON.parse(fs.readFileSync(path.join(ROOT, "redes/data/guias.json"), "utf8")).guias;
const adv = JSON.parse(fs.readFileSync(path.join(ROOT, "redes/data/guias-avanzadas.json"), "utf8"));
const allGuias = [...guias1, ...adv.guias];

// 1. Validación unitaria del curso sin simulador ni WASM
assert.equal(catalog.modules.length, 8, "Debe haber 8 módulos");
assert.equal(allGuias.length, 26, "Debe haber 26 guías prácticas (19-44)");

let totalLessons = 0;
const keyCounts = { a: 0, b: 0, c: 0 };
const coveredGuides = new Set();

for (const mod of catalog.modules) {
  assert.equal(mod.lessons.length, 4, `${mod.id} debe tener 4 clases`);
  const data = JSON.parse(fs.readFileSync(path.join(ROOT, mod.dataFile), "utf8"));
  assert.equal(data.lessons.length, 4);
  for (const l of data.lessons) {
    totalLessons++;
    assert.ok(l.plannedMinutes >= 25 && l.plannedMinutes <= 30, `${l.id} debe planificar 25-30 min`);
    assert.ok(l.situation && l.studyNotes?.length && l.interleavedReview?.question && l.interleavedReview?.answer, `${l.id} debe incluir desarrollo y repaso intercalado`);
    assert.ok(l.demo?.output && l.demo?.lookFor && l.challenge?.solution && l.closing?.check, `${l.id} debe contener los bloques completos`);
    for (const g of l.relatedGuides || []) coveredGuides.add(g.num);
    const corrects = l.closing.check.options.filter((o) => o.ok);
    assert.equal(corrects.length, 1, `${l.id} debe tener exactamente 1 opción correcta`);
    assert.ok(corrects[0].id in keyCounts, `${l.id} clave inesperada: ${corrects[0].id}`);
    keyCounts[corrects[0].id]++;
  }
}
assert.equal(totalLessons, 32, "Total de clases debe ser 32");
assert.equal(coveredGuides.size, 26, "Las 26 guías (19-44) deben estar enlazadas desde las clases");
const maxLessonPct = (Math.max(...Object.values(keyCounts)) / totalLessons) * 100;
assert.ok(maxLessonPct <= 40, `Sesgo en cierres excesivo: ${JSON.stringify(keyCounts)} (${maxLessonPct.toFixed(1)}%)`);

// 2. Guías 19-44: lessonRef, feedback y sesgo de longitud <= 40%
let uLong = 0;
let uShort = 0;
const gKeys = { a: 0, b: 0, c: 0 };
for (const g of allGuias) {
  assert.ok(g.lessonRef?.id && g.lessonRef?.label, `Guía ${g.num} debe enlazar de vuelta a su clase`);
  const opts = g.exercise?.options || [];
  const ok = opts.filter((o) => o.ok);
  assert.equal(ok.length, 1, `Guía ${g.num} debe tener 1 respuesta correcta`);
  gKeys[ok[0].id]++;
  for (const o of opts) assert.ok(o.fb && o.fb.length > 10, `Guía ${g.num} opción ${o.id} requiere feedback explicativo`);
  const maxL = Math.max(...opts.map((o) => o.text.length));
  const minL = Math.min(...opts.map((o) => o.text.length));
  if (ok[0].text.length === maxL && opts.filter((o) => o.text.length === maxL).length === 1) uLong++;
  if (ok[0].text.length === minL && opts.filter((o) => o.text.length === minL).length === 1) uShort++;
}
assert.ok((uLong / allGuias.length) * 100 <= 40, `Sesgo de longitud (más larga) en guías: ${uLong}/${allGuias.length}`);
assert.ok((uShort / allGuias.length) * 100 <= 40, `Sesgo de longitud (más corta) en guías: ${uShort}/${allGuias.length}`);

// 3. Casos integradores (8) y certamen A/B coherente sin spoilers
assert.equal(adv.integradores.length, 8, "Debe haber 8 casos integradores M01-M08");
for (const item of adv.integradores) {
  assert.ok(item.topology && item.evidence && item.case && item.rubric && item.solution && item.alt, `Integrador ${item.mod} incompleto`);
}
assert.equal(adv.certamenFinal.variants.length, 2, "Certamen final debe tener variantes A y B");
const [vA, vB] = adv.certamenFinal.variants;
assert.ok(vA.plano.includes("R-Borde") && vA.plano.includes("172.16.0.0/30"), "Variante A debe dibujar R-Borde y enlace 172.16.0.0/30");
assert.ok(vB.plano.includes("R-Edge") && vB.plano.includes("172.30.0.0/30"), "Variante B debe dibujar R-Edge y enlace 172.30.0.0/30");
for (const v of [vA, vB]) {
  const pub = `${v.plano}\n${v.inventory}\n${v.outputs}`.toLowerCase();
  for (const s of ["real: .1", "real: .80", "sin ruta de retorno", "fuera de subred"]) {
    assert.ok(!pub.includes(s), `Variante ${v.id} no debe revelar "${s}" en el enunciado`);
  }
}

// 4. Artefactos exclusivos del simulador retirados
for (const removed of [
  "assets/redes_wasm.wasm",
  "js/redes-engine.js",
  "js/redes-grader.js",
  "js/redes-lab-view.js",
  "js/redes-wasm-bridge.js",
  "js/net-sim-engine.js",
  "js/net-sim-view.js",
  "css/net-sim.css",
  "redes/data/labs.json",
  "redes/data/practice-scenarios.json",
]) {
  assert.ok(!fs.existsSync(path.join(ROOT, removed)), `Artefacto de simulador aún existe: ${removed}`);
}

console.log(
  `  ✅ Redes unit OK: 8 módulos, 32 clases (${JSON.stringify(keyCounts)}), 26 guías (uL=${uLong}/26, uS=${uShort}/26), 8 integradores, certamen A/B coherente y 0 artefactos del simulador`
);

if (process.argv.includes("--unit")) process.exit(0);

// 5. Verificación real en Chromium (rutas activas, práctica de mesa, deep-links, rutas archivadas y cero WASM)
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};
const server = http.createServer((req, res) => {
  const rel = (req.url || "/").split("?")[0];
  const fp = path.join(ROOT, rel === "/" ? "index.html" : rel);
  if (!fs.existsSync(fp) || fs.statSync(fp).isDirectory()) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.writeHead(200, { "Content-Type": MIME[path.extname(fp)] || "application/octet-stream" });
  fs.createReadStream(fp).pipe(res);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch();

try {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 } });
  const page = await ctx.newPage();
  const forbidden = /redes_wasm\.wasm|redes-engine\.js|redes-grader\.js|redes-lab-view\.js|redes-wasm-bridge\.js|net-sim/i;
  const badReqs = [];
  const errors = [];
  page.on("request", (req) => { if (forbidden.test(req.url())) badReqs.push(req.url()); });
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto(`${base}/#redes-bienvenida`);
  await page.evaluate(() => {
    localStorage.setItem("pybook_redes_progress_v1", JSON.stringify(["redes-m01-l1"]));
    localStorage.setItem("pybook_redes_labs_v1", JSON.stringify({ "redes-m01-lab": { grade: { total: 90 } } }));
  });

  // Recorrer clase con práctica de mesa, feedback de quiz y repaso intercalado
  await page.evaluate(() => { location.hash = "redes-m01-l3"; });
  await page.waitForSelector(".redes-peoe");
  await page.locator('[data-redes-quiz="redes-m01-l3"] input[value="a"]').check();
  const fbText = await page.locator('[data-redes-quiz="redes-m01-l3"] .redes-fb').innerText();
  assert.ok(fbText.includes("✓"), "El feedback del quiz de mesa debe confirmar la respuesta correcta");
  await page.locator(".redes-interleaved summary").click();
  assert.ok((await page.locator(".redes-interleaved p").last().innerText()).length > 10);

  // Enlace «Caso integrador · M05» abre directamente #redes-integrador-m05
  await page.evaluate(() => { location.hash = "redes-m05-l3"; });
  await page.waitForSelector('.redes-hero a[href="#redes-integrador-m05"]');
  await page.locator('.redes-hero a[href="#redes-integrador-m05"]').first().click();
  await page.waitForSelector("#redes-integrador-m05.is-target");
  assert.ok(await page.locator("#redes-integrador-m05.is-target").isVisible(), "El caso integrador M05 debe quedar resaltado");

  // Guía 22 usa misma-subred.svg con vuelta al tema
  await page.evaluate(() => { location.hash = "redes-guia-22"; });
  await page.waitForSelector('[data-rfig-figure="misma-subred"]');
  assert.ok(await page.locator('#chapter-article a[href="#redes-m03-l3"]').first().isVisible(), "Guía 22 debe enlazar de vuelta a M03 · C3");

  // Rutas antiguas retiradas muestran aviso claro y preservan historial
  for (const oldRoute of ["redes-laboratorio", "redes-m01-lab"]) {
    await page.evaluate((r) => { location.hash = r; }, oldRoute);
    await page.waitForSelector(".redes-retired-history");
    const txt = await page.locator("#chapter-article").innerText();
    assert.ok(txt.includes("retirados") && txt.includes("Ver historial guardado"), `${oldRoute} debe mostrar aviso e historial`);
  }
  await page.evaluate(() => { location.hash = "tel335-simulador-red"; });
  await page.waitForSelector("#chapter-article h1");
  assert.ok((await page.locator("#chapter-article").innerText()).includes("retirado"));

  // Verificar ausencia de overflow horizontal a 390 px en figuras clave y certamen A/B
  for (const r of ["redes-m02-l1", "redes-m03-l1", "redes-m06-l2", "redes-m07-l3", "redes-m08-l2", "redes-certamen-diagnostico"]) {
    await page.evaluate((id) => { location.hash = id; }, r);
    await page.waitForTimeout(200);
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    assert.ok(ov <= 1, `Overflow horizontal en ${r}: ${ov}px`);
  }

  assert.deepEqual(badReqs, [], `No deben hacerse peticiones a WASM/simulador: ${badReqs.join(", ")}`);
  assert.deepEqual(errors, [], `Errores JS inesperados: ${errors.join(", ")}`);
  console.log("  ✅ Redes Chromium OK: práctica de mesa, deep-links integrador, Guía 22, rutas archivadas con historial, 0 overflow 390px y 0 WASM");
} finally {
  await browser.close();
  server.close();
}
