# Ingeniería con IA · W3: Contexto, búsqueda y evidencias

**Base:** `9e87f72` → W2 (`main`). **Archivos:** [m02.json](file:///d:/----/opt-auditoria-0f1b6c6/ia/data/modules/m02.json) · [w3-rag-versiones-evidencia.json](file:///d:/----/opt-auditoria-0f1b6c6/ia/data/laboratorios/w3-rag-versiones-evidencia.json) · [test-ia-w3-rag-versiones.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-ia-w3-rag-versiones.mjs).

## Contenido agregado

- **Comparación de enfoques:** documentación completa (`14.800` tokens) vs. recuperación dirigida (`1.350` tokens, ahorro **`91 %`**).
- **Fallo realista por versión obsoleta:** `docs/exportar-v1.md` (`v1.0`, `2024-03-10`, obsoleta: `10 MB CSV`) vs. `docs/exportar-v2.md` (`v2.4`, `2026-08-18`, vigente: `25 MB JSON UTF-8`). Exige rastrear fuente, versión, fecha y vigencia.
- **Referencias a archivos locales verificadas** (`ia/data/modules/m01.json`, `ia/data/modules/m02.json`, `tools/test-ia-w3-rag-versiones.mjs`).
- **3 preguntas de control** que separan exactamente fallos de **recuperación**, **generación** y **verificación**.

## Verificación

- `node tools/test-ia-w3-rag-versiones.mjs`: **PASS**.
