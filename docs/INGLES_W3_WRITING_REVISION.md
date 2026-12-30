# Inglés · W3: Writing con revisión

**Base:** `8cc6cc1` (`main`). **Archivos:** [writing-revision-graduada.json](file:///d:/----/opt-auditoria-0f1b6c6/ingles/data/writing-revision-graduada.json) · [test-writing-revision.mjs](file:///d:/----/opt-auditoria-0f1b6c6/ingles/tools/test-writing-revision.mjs).

## Qué ya existía vs. qué se agregó

- **Existente:** `ingles/js/writing-course.js` ya implementa plan, borrador `v1`, rúbrica `0–5`, reescritura `v2`, comparación palabra por palabra y guardado en `localStorage` (`21` tareas en total).
- **Agregado:** **3 tareas graduadas (`A2`, `B1`, `B2`)** con propósito y destinatario explícitos, flujo **`draft_v1 → criteria_review → partial_example_comments → rewrite_v2 → full_model`** (ejemplo parcial con 3 comentarios específicos **antes** del modelo completo) y etiquetado explícito de **comprobación automática orientativa vs. revisión humana**.

## Verificación

- `node ingles/tools/test-writing-revision.mjs`: **PASS** (persistencia de `Borrador v1` tras recargar comprobada en Chromium sobre `ingles/writing/index.html`).
- `node ingles/tools/test-writing-course.mjs`: **PASS**.
