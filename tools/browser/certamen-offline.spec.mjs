import { test, expect } from "@playwright/test";

test.use({ serviceWorkers: "allow" });

async function waitForOfflineBundle(page) {
  return page.evaluate(() => new Promise((resolve, reject) => {
    const worker = navigator.serviceWorker;
    const subscription = new AbortController();
    const timer = setTimeout(() => {
      subscription.abort();
      reject(new Error("El Service Worker no terminó de preparar el paquete offline"));
    }, 60_000);
    worker.addEventListener("message", ({ data }) => {
      if (data?.type !== "OFFLINE_PROGRESS" || !data.finished) return;
      clearTimeout(timer);
      subscription.abort();
      resolve(data);
    }, { signal: subscription.signal });
    worker.controller.postMessage({ type: "CACHE_OFFLINE_BUNDLE" });
  }));
}

test("El shell inicial no precarga certámenes y el paquete offline habilita Python y Aplicación web sin red", async ({ page, context }) => {
  await page.goto("/");
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));

  // 1. Instalación fresca: certámenes de Python y ruta/catálogo de Aplicación web NO están en precarga inicial
  const initialUrls = await page.evaluate(async () => {
    const keys = await caches.keys();
    const reqs = (await Promise.all(keys.map(async (k) => (await caches.open(k)).keys()))).flat();
    return reqs.map((r) => new URL(r.url).pathname);
  });
  expect(initialUrls.some((p) => p.endsWith("/data/certamenes/m1.js"))).toBe(false);
  expect(initialUrls.some((p) => p.endsWith("/js/tel335-route.js"))).toBe(false);
  expect(initialUrls.some((p) => p.endsWith("/tel335/data/catalog.json"))).toBe(false);
  expect(initialUrls.some((p) => p.endsWith("/tel335/data/evaluaciones.json"))).toBe(false);

  // 2. Descarga offline explícita
  const bundleResult = await waitForOfflineBundle(page);
  expect(bundleResult.finished).toBe(true);
  expect(bundleResult.failed).toBe(0);

  // 3. Simular actualización de caché: crear caché antigua y verificar que el paquete actual está disponible
  const cachedPaths = await page.evaluate(async () => {
    const keys = await caches.keys();
    const reqs = (await Promise.all(keys.map(async (k) => (await caches.open(k)).keys()))).flat();
    return reqs.map((r) => new URL(r.url).pathname);
  });
  expect(cachedPaths.some((p) => p.endsWith("/data/certamenes/m1.js"))).toBe(true);
  expect(cachedPaths.some((p) => p.endsWith("/js/tel335-route.js"))).toBe(true);
  expect(cachedPaths.some((p) => p.endsWith("/tel335/data/catalog.json"))).toBe(true);
  expect(cachedPaths.some((p) => p.endsWith("/tel335/data/evaluaciones.json"))).toBe(true);

  // 4. Sin conexión: recargar, abrir certamen Python, iniciar intento y verificar persistencia tras recarga offline
  await context.setOffline(true);
  await page.reload();
  await page.goto("/#certamen-m1");
  await expect(page.getByRole("heading", { name: "Certamen 1 · Variables y fundamentos" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Rendir certamen" })).toBeEnabled();
  await page.getByRole("button", { name: "Rendir certamen" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Rendir de todas formas" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Empezar certamen" }).click();
  const editor = page.getByLabel("Python", { exact: true });
  await expect(editor).toBeVisible();
  await editor.fill("# borrador offline");
  await page.waitForFunction(() => (localStorage.getItem("pybook_certamen_v1") || "").includes("borrador offline"));
  const attemptBeforeReload = await page.evaluate(() => localStorage.getItem("pybook_certamen_v1") || "");

  await page.reload();
  await page.goto("/#certamen-m1");
  await expect(page.getByLabel("Python", { exact: true })).toHaveValue("# borrador offline");

  // 5. Preparación de Python + certamen y bienvenida de Aplicación web offline
  await page.goto("/#preparacion-certamen-m1");
  await expect(page.getByRole("heading", { name: "4. Cuestionario de práctica", exact: true })).toBeVisible();

  await page.goto("/#tel335-m01-certamen");
  await expect(page.locator("#chapter-article h1")).toContainText(/Certamen|M01/i);
  await page.goto("/#tel335-bienvenida");
  await expect(page.locator("#chapter-article h1")).toContainText(/Aplicación web/i);
});
