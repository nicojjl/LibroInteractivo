# Muestreo A1–C2 · Listening, Speaking y Anki (Inglés)

Muestreo ejecutado sobre `ingles/listening/*/u1-l1.html`, `ingles/speaking/*/u1-l1.html` y `ingles/data/anki-{a1..c2}-{vocab,listening}.json`.

## 1. Matriz de hallazgos

| Nivel | Listening (`u1-l1.html`) | Speaking (`u1-l1.html`) | Anki (vocab / listening) |
| --- | --- | --- | --- |
| A1 | Detalle + guion tras intento + velocidad | Rúbrica/autoeval + ASR | 100 / 40 (`hello`, `goodbye`, `please`) |
| A2 | Detalle + guion tras intento + velocidad | Rúbrica/autoeval + ASR | 100 / 40 (`airport`, `flight`, `luggage`) |
| B1 | Propósito inicial («idea general») + detalle + guion tras intento + velocidad | ASR presente → **añadida guía que separa cumplimiento/claridad/vocabulario de lo observable por ASR** | 100 / 40 (`achieve`, `ambition`, `application`) |
| B2 | Propósito inicial («idea general») + detalle + guion tras intento + velocidad | ASR presente → **añadida guía que separa cumplimiento/claridad/vocabulario de lo observable por ASR** | 100 / 40 (`acknowledge`, `advocate`, `allocate`) |
| C1 | Idea general + detalle + guion + velocidad *(revisión humana editorial de pasajes C1 sigue pendiente)* | ASR presente → **añadida guía que separa cumplimiento/claridad/vocabulario de lo observable por ASR** | 100 / 40 (`alleviate`, `amass`, `anomaly`) |
| C2 | Idea general + detalle + guion + velocidad | ASR presente → **añadida guía que separa cumplimiento/claridad/vocabulario de lo observable por ASR** | 100 / 40 (`aberration`, `acrimonious`, `admonish`) |

## 2. Qué evidencia aporta cada destreza

- **Listening:** comprensión auditiva (idea general y detalle) con guion diferido para revisión; controles de reproducción, repetición y velocidad verificados por suite automatizada (`validate-listening.mjs` + `test-anki-listening.mjs`). *Limitación:* las pruebas automatizadas usan un doble de `speechSynthesis` y no reemplazan una escucha humana audible en el navegador.
- **Speaking:** el reconocimiento de voz (ASR) solo observa coincidencia aproximada de palabras transcritas; el cumplimiento de la tarea, la claridad comunicativa, el registro y la riqueza léxica requieren autoevaluación con rúbrica humana.
- **Anki:** 600 tarjetas de vocabulario + 240 de listening (840 en total), con FSRS, reproducción, repetición y cambio de velocidad validados por `test:ingles:anki`.

## 3. Verificación ejecutada

- `npm run test:ingles:listening` → OK (62 lecciones A1–C2, WCAG AA).
- `npm run test:ingles:speaking` → OK (62 lecciones, 64/64 `speaking-score`, 2572 palabras `speaking-lexicon`).
- `npm run test:ingles:speech` → OK (7/7 `speech-recognition`).
- *Pendiente honesto:* revisión editorial por una persona competente de los pasajes C1 marcados (sin reemplazar por validación automática) y comprobación audible humana del TTS en navegador real.
