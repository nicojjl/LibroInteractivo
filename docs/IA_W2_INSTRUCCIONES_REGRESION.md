# Ingeniería con IA · W2: Instrucciones, criterios y regresión benigna

**Base:** `9e87f72` (`main`). **Archivos:** [m04.json](file:///d:/----/opt-auditoria-0f1b6c6/ia/data/modules/m04.json) · [w2-ticket-regresion.json](file:///d:/----/opt-auditoria-0f1b6c6/ia/data/laboratorios/w2-ticket-regresion.json) · [test-ia-w2-regresion.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-ia-w2-regresion.mjs) · [test-ia.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-ia.mjs).

## Contenido agregado

- **Ticket ambiguo realista de NotaClave** (*«soporta códigos como ERR-42 y deja el código más limpio»*) con lista obligatoria de **comportamiento a preservar**, casos borde y evidencia esperada antes de pedir código.
- **3 estados ejecutables** de `buscarNotas(notas, q)`:
  1. **`inicial`:** preserva tildes (`'cafe'→['N-01']`) y consulta vacía (`3` notas), pero **pierde el guion** y confunde `'ERR 42'` con `'ERR-42'` (`['C-1', 'C-2']`).
  2. **`incorrecto` (diff convincente):** más breve y acierta `'ERR-42'→['C-2']`, pero **introduce dos regresiones funcionales** (`'cafe'→[]` y `''→[]`).
  3. **`corregido`:** conserva guion en códigos, normaliza tildes/mayúsculas, devuelve copia completa con `''` y no muta el arreglo original.
- **Rúbrica (`25 + 45 + 30 = 100 pts`):** otorga el mayor peso (`45 pts`) a detectar la regresión oculta aunque el diff parezca convincente.
- **Alineación de `test-ia.mjs`:** corregida la aserción de `diff-review` (`M05·C1`) para seleccionar ambas líneas con fallo (`nth(2)` y `nth(5)`).

## Verificación

- `node tools/test-ia-w2-regresion.mjs`: **PASS**.
- `node tools/test-ia.mjs`: **PASS** (widgets contexto/diff/p95, rúbrica persistida, `390 px` sin overflow, `0` errores).
