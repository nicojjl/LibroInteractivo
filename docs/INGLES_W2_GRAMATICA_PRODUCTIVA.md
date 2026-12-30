# Inglés · W2: Gramática productiva con feedback

**Base:** `75d5541` (`main`). **Archivos:** [gramatica-productiva.json](file:///d:/----/opt-auditoria-0f1b6c6/ingles/data/gramatica-productiva.json) · [test-gramatica-productiva.mjs](file:///d:/----/opt-auditoria-0f1b6c6/ingles/tools/test-gramatica-productiva.mjs).

## Qué se implementó

- **Tres modos en contexto:** `completar` (`has just arrived` UK / `just arrived` US), `transformar` (registro formal de correo con mayúscula y `?` obligatorios) y `reescribir` (voz pasiva con `cancelled` UK / `canceled` US).
- **Corrección por dimensión:** feedback específico para **estructura**, **registro** y **significado** (sin penalizar mayúsculas o punto final cuando no son el objetivo de la consigna).
- **Verificación:** `node ingles/tools/test-gramatica-productiva.mjs`: **PASS**.
