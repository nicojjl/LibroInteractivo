# Aplicación web (TEL335) · W5: Evaluación de desarrollo

**Base:** `95be330` (`main`). **Archivos:** [evaluaciones.json](file:///d:/----/opt-auditoria-0f1b6c6/tel335/data/evaluaciones.json) · [tel335-route.js](file:///d:/----/opt-auditoria-0f1b6c6/js/tel335-route.js) · [test-tel335-rubricas.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-tel335-rubricas.mjs).

Se sustituyó la pista léxica por palabras clave (`countKeywordHits` sobre `minKeywords`) en el renderizador de certámenes por un esquema de **evidencia observable** (`observable-evidence-v1`) en las **56 tareas de desarrollo** (`M01–M14`, Formas A y B), conservando la estructura `3×10 = 30 pts` por tarea y la compatibilidad con autoevaluaciones guardadas.

## Cambios aplicados

1. **Separación explícita de evaluación en las 56 tareas (`evidenceSpec`):**
   - **Artefacto verificable** (`diff`, capturas `390 px / 1280 px`, traza HTTP/TLS, contrato/salida de pruebas o resultado de `Promise.all` según módulo).
   - **Comprobación automática:** qué verifica una máquina (códigos HTTP, `scrollWidth`, `<label for>`, `0` errores, unicidad parcial, ausencia de secretos).
   - **Revisión humana:** qué exige criterio profesional (causalidad, trade-offs, separación evidencia/supuestos, claridad para el dominio).
   - **Implementaciones equivalentes aceptadas:** crédito completo a soluciones válidas distintas (ej. PostgreSQL/SQLite vs. MongoDB, Flexbox vs. Grid, `node:test`/Jest/Vitest/Playwright, Java vs. Kotlin).
2. **Ejemplos calibrados parcialmente correctos (`calibratedPartial`):**
   - **`m01a-d1` (`15/30 pts`):** desglose criterio a criterio (`5 + 5 + 5`) + cómo alcanzar `30/30` (3.er actor, regla `409`, umbral verificable y disparador de revisión).
   - **`m06a-d1` (`15/30 pts`):** desglose (`5 + 5 + 5`) explicando por qué leer-luego-escribir con índice no único falla bajo concurrencia y cómo llegar a `30/30` con índice único parcial y `Promise.all`.
3. **Eliminación de pista por palabras clave en UI:** se retiró `countKeywordHits` de [tel335-route.js](file:///d:/----/opt-auditoria-0f1b6c6/js/tel335-route.js) y se reemplazó con el bloque seguro (`html` / `PyBook.setSafeHtml`) de evidencia observable y ejemplo calibrado.

## Verificación

- `node tools/test-tel335-rubricas.mjs`: **PASS** (`56/56` tareas, `2` ejemplos calibrados, `0` referencias a `countKeywordHits`).
- `npm run test:aplicacion-web`, `node tools/test-tel335-multitab.mjs`, `npm run stamp`, `npm run build:sw`, `npm run test:budget`, `npm run test:xss`: ejecutados en el cierre.
