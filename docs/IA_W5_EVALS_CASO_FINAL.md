# Ingeniería con IA · W5: Evals y caso final

**Base:** `87a8bc0` (`main`). **Archivos:** [w5-evals-caso-final.json](file:///d:/----/opt-auditoria-0f1b6c6/ia/data/laboratorios/w5-evals-caso-final.json) · [test-ia-w5-evals.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-ia-w5-evals.mjs) · [exams.json](file:///d:/----/opt-auditoria-0f1b6c6/ia/data/exams.json) · [test-ia.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-ia.mjs).

## Fecha, entorno y documentación consultada

- **Fecha de observación:** `2026-12-29`
- **Entorno:** `Node.js v24.20.0`, Chromium headless (Playwright), `git` local en Windows 11.
- **Referencias internas:** `ia/data/modules/m01.json`, `ia/data/modules/m02.json`, `ia/data/modules/m06.json`, `ia/data/exams.json`.

## Suite reproducible de evals (V1 vs. V2)

8 casos sobre los mismos datos (`2 normal`, `2 borde`, `2 ambigua`, `2 regresion`), separando explícitamente **`autoCheck`** (verificación determinista) y **`humanCheck`** (criterio profesional):

- **Instrucción V1 (permisiva):** **`3 / 8`** (conserva **5 ejemplos de fallo**: consulta vacía `''`, `tags` ausente, `exportar-v1.md` obsoleta, invención `AES-256`, regresión `normalize('NFD')`).
- **Instrucción V2 (citas vigentes + abstención):** **`8 / 8`**.

## Caso final y tarea inédita

- **Proyecto final (`ia-proyecto-final`):** ya integra especificación, implementación, pruebas, revisión, seguridad y rollback; ahora incluye fecha de observación (`2026-12-29`) y referencia a **`unseenTask` (`ia-tarea-inedita-etiquetas`: filtro por múltiples etiquetas `?tags=bug,ux`)**.
- **Corrección en [test-ia.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-ia.mjs):** la clave real del primer criterio de rúbrica en `exams.json` es `m01_ctx` (no `spec`), dejando `test-ia.mjs` completo en verde en Chromium.

## Verificación

- `node tools/test-ia-w5-evals.mjs`: **PASS**.
- `node tools/test-ia.mjs` (Chromium `390 px`): **PASS**.
- `npm run stamp`, `npm run build:sw`, `npm run test:sw`, `npm run test:budget`, `npm run test:xss`: **PASS**.
