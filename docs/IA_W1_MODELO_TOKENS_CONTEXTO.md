# Ingeniería con IA · W1: Modelo, tokens y contexto (NotaClave)

**Base:** `66741cd` (`main`). **Archivos:** [m01.json](file:///d:/----/opt-auditoria-0f1b6c6/ia/data/modules/m01.json) · [test-ia.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-ia.mjs).

## Qué ya existía vs. fallos y mejoras aplicadas

- **Existente:** `ia-m01-l1` ya giraba en torno a `NotaClave` (`ERR-42`), con `token-sample`, `step-flow` (entrada → generación → verificación), `context-budget` manipulable (Incluir / Resumir / Descartar + reserva de salida), verificación de API plausible inventada (`buscar_hibrido()`) y `transfer-task` de exportación JSON.
- **Dos regresiones reales corregidas:**
  1. **Desborde inicial en `m01.json`:** las 5 tarjetas arrancaban en `"include"` (`16.700 + 3.000 = 19.700 / 16.000` tokens). Se cambió `docs` a `"summary"` (`1.100`) y `logs` a `"discard"` (`0`), iniciando en **`7.800 + 3.000 = 10.800 / 16.000` (margen `5.200`)**.
  2. **Aserción desalineada en `tools/test-ia.mjs`:** esperaba `/Dentro del presupuesto/` y seleccionaba `input[type="range"].nth(1)` inexistente, cuando [ia-widgets.js](file:///d:/----/opt-auditoria-0f1b6c6/js/ia-widgets.js) renderiza `Dentro del supuesto:` y un único slider de reserva de salida.
- **Mejora didáctica agregada:** tabla comparativa de **dos presupuestos** (`8.000` ajustado vs. `16.000` estándar) mostrando qué cabe y qué queda fuera, predicción previa y nota explícita de que los límites y truncados dependen del modelo y la integración.

## Verificación en Chromium

- `node tools/test-ia.mjs`: valida estado inicial dentro del supuesto, borde de desborde al incluir docs+logs completos, slider en borde `1000`, `prefers-reduced-motion: reduce`, widgets `context-budget` / `diff-review` / `latency-p95`, rúbrica persistida y `390 px` sin overflow (ver salida de ejecución).
