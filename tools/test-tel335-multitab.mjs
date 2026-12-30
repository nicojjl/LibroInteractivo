import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { chromium } from "@playwright/test";

const ROOT = path.resolve(process.cwd());
const CERTAMEN_KEY = "pybook_tel335_certamen_v1";
const EXAM_ID = "tel335-m01-certamen";
const EXAM_URL = (base) => `${base}/#${EXAM_ID}`;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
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

async function readAttempts(page) {
  return page.evaluate(
    ([key, id]) => {
      const all = JSON.parse(localStorage.getItem(key) || "{}");
      return all[id] || [];
    },
    [CERTAMEN_KEY, EXAM_ID]
  );
}

function attachErrorGuards(page, label, errors) {
  page.on("pageerror", (err) => errors.push(`[${label} pageerror] ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() === "error") {
      errors.push(`[${label} console.error] ${msg.text()}`);
    }
  });
}

async function main() {
  const { server, base } = await startServer();
  const browser = await chromium.launch({ headless: true });
  const errors = [];

  try {
    // =========================================================================
    // ESCENARIO 1, 2 y 3: Inicio simultáneo, edición cruzada y entrega simultánea
    // =========================================================================
    const ctx = await browser.newContext();
    const tab1 = await ctx.newPage();
    const tab2 = await ctx.newPage();
    attachErrorGuards(tab1, "tab1", errors);
    attachErrorGuards(tab2, "tab2", errors);

    await Promise.all([
      tab1.goto(EXAM_URL(base), { waitUntil: "domcontentloaded" }),
      tab2.goto(EXAM_URL(base), { waitUntil: "domcontentloaded" }),
    ]);
    await Promise.all([
      tab1.waitForSelector("#t35-start-exam"),
      tab2.waitForSelector("#t35-start-exam"),
    ]);

    // 1. Iniciar casi al mismo tiempo en ambas pestañas (incluso eligiendo Forma B en tab2)
    await tab2.click('button[data-t35-ver="B"]');
    await Promise.all([
      tab1.click("#t35-start-exam"),
      tab2.click("#t35-start-exam"),
    ]);
    await Promise.all([
      tab1.waitForSelector("#t35-submit-exam"),
      tab2.waitForSelector("#t35-submit-exam"),
    ]);

    const afterStart = await readAttempts(tab1);
    assert.equal(afterStart.length, 1, "Debe existir un único intento tras inicio simultáneo");
    assert.equal(afterStart[0].estado, "en_curso");
    const activeId = afterStart[0].id;
    const activeDeadline = afterStart[0].fin_absoluto;

    const afterStartT2 = await readAttempts(tab2);
    assert.equal(afterStartT2.length, 1);
    assert.equal(afterStartT2[0].id, activeId, "Ambas pestañas deben compartir el mismo ID de intento");
    assert.equal(afterStartT2[0].fin_absoluto, activeDeadline, "Ambas pestañas deben compartir fin_absoluto");
    console.log("  ✅ 1. Inicio simultáneo conserva un único intento, mismo ID y mismo fin_absoluto");

    // 2. Guardar respuesta en tab1 (MC slot 0) y luego en tab2 (textarea slot 4) sin borrar slot 0
    await tab1.locator('input[data-t35-mc="0"]').first().check();
    await tab1.waitForTimeout(100);
    const chosenVal = await tab1.locator('input[data-t35-mc="0"]:checked').inputValue();

    const devText = "Respuesta escrita en pestaña 2 para problema de desarrollo.";
    await tab2.locator('textarea[data-t35-dev="4"]').fill(devText);
    await tab2.waitForTimeout(150);

    const midState = await readAttempts(tab1);
    const slot0 = JSON.parse(midState[0].codigos[0]);
    const slot4 = JSON.parse(midState[0].codigos[4]);
    assert.equal(slot0.choice, chosenVal, "Pestaña 2 NO debe borrar la selección guardada en pestaña 1");
    assert.equal(slot4.text, devText, "El borrador de pestaña 2 debe persistir");

    // Recargar ambas pestañas y comprobar que ambas ven el estado fusionado
    await Promise.all([tab1.reload(), tab2.reload()]);
    await Promise.all([
      tab1.waitForSelector('input[data-t35-mc="0"]:checked'),
      tab2.waitForSelector('textarea[data-t35-dev="4"]'),
    ]);
    assert.equal(await tab1.locator('input[data-t35-mc="0"]:checked').inputValue(), chosenVal);
    assert.equal(await tab2.locator('input[data-t35-mc="0"]:checked').inputValue(), chosenVal);
    assert.equal(await tab1.locator('textarea[data-t35-dev="4"]').inputValue(), devText);
    assert.equal(await tab2.locator('textarea[data-t35-dev="4"]').inputValue(), devText);
    console.log("  ✅ 2. Edición cruzada preserva ambas respuestas y sobrevive a la recarga");

    // 3. Entregar casi al mismo tiempo en ambas pestañas
    await Promise.all([
      tab1.click("#t35-submit-exam"),
      tab2.click("#t35-submit-exam"),
    ]);
    await Promise.all([
      tab1.waitForSelector('section[role="status"]:has-text("Resultado del intento")'),
      tab2.waitForSelector('section[role="status"]:has-text("Resultado del intento")'),
    ]);

    const afterSubmit = await readAttempts(tab1);
    assert.equal(afterSubmit.length, 1, "Entrega simultánea debe consumir un solo intento");
    assert.equal(afterSubmit[0].estado, "entregado");
    const winningForm = afterSubmit[0].revision === 2 ? "B" : "A";
    const evData = JSON.parse(fs.readFileSync(path.join(ROOT, "tel335/data/evaluaciones.json"), "utf8"));
    const m01Exam = evData.evaluations.find((e) => e.id === EXAM_ID);
    const slot0CorrectId = m01Exam.versions[winningForm].mcQuestions[0].options.find((o) => o.ok).id;
    const expectedScore = chosenVal === slot0CorrectId ? 10 : 0;
    const finalTotal = afterSubmit[0].total;
    assert.equal(finalTotal, expectedScore, `Puntaje esperado para Forma ${winningForm} con opción '${chosenVal}' es ${expectedScore}/40`);
    assert.equal(JSON.parse(afterSubmit[0].codigos[4]).text, devText, "El texto guardado en pestaña 2 debe quedar congelado en el intento entregado");

    await Promise.all([tab1.reload(), tab2.reload()]);
    await Promise.all([
      tab1.waitForSelector('section[role="status"]:has-text("Resultado del intento")'),
      tab2.waitForSelector('section[role="status"]:has-text("Resultado del intento")'),
    ]);
    const txt1 = await tab1.locator('section[role="status"]:has-text("Resultado del intento")').innerText();
    const txt2 = await tab2.locator('section[role="status"]:has-text("Resultado del intento")').innerText();
    assert.equal(txt1, txt2, "Ambas pestañas deben mostrar el mismo resultado tras recargar");
    assert.ok(txt1.includes(`${finalTotal}/40`), `El puntaje mostrado debe coincidir con ${finalTotal}/40`);
    console.log(`  ✅ 3. Entrega simultánea deja 1 resultado (Forma ${winningForm}), conserva texto y coincide (${finalTotal}/40)`);

    // =========================================================================
    // ESCENARIO 4: Vencimiento del reloj con ambas pestañas abiertas (sin espera larga)
    // =========================================================================
    await tab1.click("#t35-start-exam");
    await tab1.waitForSelector("#t35-submit-exam");
    await tab2.reload();
    await tab2.waitForSelector("#t35-submit-exam");

    // Forzar vencimiento manipulando fin_absoluto a -3s en localStorage (control de reloj)
    await tab1.evaluate(([key, id]) => {
      const all = JSON.parse(localStorage.getItem(key) || "{}");
      const list = all[id] || [];
      const active = list.find((a) => a.estado === "en_curso");
      if (active) active.fin_absoluto = Date.now() - 3000;
      localStorage.setItem(key, JSON.stringify(all));
    }, [CERTAMEN_KEY, EXAM_ID]);

    // Esperar a que los intervalos de 1s de ambas pestañas disparen la auto-entrega
    await Promise.all([
      tab1.waitForSelector('section[role="status"]:has-text("Resultado del intento")', { timeout: 6000 }),
      tab2.waitForSelector('section[role="status"]:has-text("Resultado del intento")', { timeout: 6000 }),
    ]);
    await tab1.waitForTimeout(300);

    const afterExpire = await readAttempts(tab1);
    assert.equal(afterExpire.length, 2, "Vencimiento en dos pestañas NO debe duplicar la entrega (total debe ser 2/3)");
    assert.equal(afterExpire.filter((a) => a.estado === "entregado").length, 2);
    console.log("  ✅ 4. Vencimiento con ambas pestañas abiertas entrega una sola vez (2/3 intentos)");

    // =========================================================================
    // ESCENARIO 5: Historial y límite de 3 intentos
    // =========================================================================
    await tab1.click("#t35-start-exam");
    await tab1.waitForSelector("#t35-submit-exam");
    await tab1.click("#t35-submit-exam");
    await tab1.waitForSelector('button#t35-start-exam[disabled]');
    const afterLimit = await readAttempts(tab1);
    assert.equal(afterLimit.length, 3, "Debe alcanzar exactamente 3/3 intentos");
    const histBtns = await tab1.locator("button[data-t35-attempt]").count();
    assert.equal(histBtns, 3, "El historial debe listar los 3 intentos");
    assert.equal(await tab1.locator("#t35-start-exam").isDisabled(), true, "Botón Iniciar debe deshabilitarse en 3/3");
    console.log("  ✅ 5. Historial (3 intentos) y límite máximo 3/3 verificados");

    await ctx.close();
    assert.equal(errors.length, 0, `Errores detectados:\n${errors.join("\n")}`);
    console.log("\n✅ test-tel335-multitab OK (0 errores JS/consola).");
  } finally {
    await browser.close();
    server.close();
  }
}

main().catch((err) => {
  console.error("❌ test-tel335-multitab FALLÓ:", err);
  process.exit(1);
});
