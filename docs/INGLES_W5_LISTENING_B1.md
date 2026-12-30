# Inglés · W5: Listening y contraste con certámenes

**Base:** `1b017db` (`main`). **Archivos:** [listening-interrupciones-b1.json](file:///d:/----/opt-auditoria-0f1b6c6/ingles/data/listening-interrupciones-b1.json) · [test-listening-interrupciones-b1.mjs](file:///d:/----/opt-auditoria-0f1b6c6/ingles/tools/test-listening-interrupciones-b1.mjs).

## Qué se agregó y qué se verificó (sin reabrir Anki ni Cambridge)

- **Tres ítems nuevos (`isTts: true`, variantes `en-GB` / `en-US`, transcripción accesible oculta hasta responder):**
  1. `dialogo` (`B1`): cambio de andén y hora (`Platform 6 at 10:25`).
  2. `anuncio` (`B1`): retraso aritmético + sustitución de dársena (`15:00 from Bay 3`).
  3. `interrupcion-controlada` (`B2`): corrección de hora del respaldo de viernes tras interrupción (`03:00`).
- **Procedencia de audio verificada:** `ingles/data/audio-manifest.json` registra **`38` pistas** generadas con **Piper TTS (MIT) + ffmpeg**, descargadas bajo demanda (fuera del shell inicial en `sw.js`).
- **Cobertura B1 oficial intacta (solo lectura):** `ingles/data/b1-preliminary.json` (`consultedAt: 2026-12-29`, fuente oficial Cambridge, **`2` simulacros originales**, `partPractice` y descargo explícito).
- **Frontera clara:** diagnóstico interno orientativo ≠ certificación oficial Cambridge.

## Verificaciones ejecutadas

- `node ingles/tools/test-listening-interrupciones-b1.mjs`: **PASS**.
- `node ingles/tools/validate-listening.mjs`: **PASS** (`62` lecciones).
- `npm run test:ingles:exams` y `npm run test:ingles:anki`: ejecutados en el cierre (ver salida).
