# Auditoría reproducible de bancos de preguntas (patrón A–B–C y sesgo de longitud)

Generado con `node tools/audit-question-banks.mjs` (comprobado sobre el estado inicial de la rama `ia/reconstruccion-notaclave`).

## 1. Mapa de renderizadores

| Curso | Renderizador | Tipo de control | ¿Comparte `.quiz-option`? | Mezcla estable con semilla |
| --- | --- | --- | --- | --- |
| Python (lecciones, mexam, certamen-access) | `js/widgets/core.js`, `js/mexam.js`, `js/certamen-access.js` | `<input type="radio">` en `.quiz-option` | Sí | No (pendiente de extensión) |
| Redes (lecciones y guías) | `js/redes-route.js` | `<input type="radio">` en `.quiz-option` | Sí | No (pendiente de extensión) |
| Aplicación web (TEL-335) | `js/tel335-route.js` | `<input type="radio">` en `.quiz-option` | Sí | No (pendiente de extensión) |
| **Ingeniería con IA** | `js/ia-route.js` + **`js/quiz-shuffle.js`** | `<button>` `.ia-quiz-opt` con `aria-pressed` y `data-opt-id` | Propio | **Sí (desde Encargo 02)** |
| Bases de datos | `js/db-route.js` | `<button>` `.db-quiz-opt` | Propio | Pendiente |
| Algoritmos (AED) | `js/aed-route.js` | `<button>` `.aed-quiz-opt` | Propio | Pendiente |
| Linux / Electrónica | `js/hub-course.js` | `<button>` compartido del hub | Propio (hub) | Pendiente |

## 2. Resultados iniciales (antes de reescribir distractores)

| Banco | Tipo | Total | Claves | Azar esperado | Siempre A | Ciclo A–B–C | Única más larga | Empate más larga | Ciclo estricto |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | --- |
| IA · práctica | practica-leccion | 32 | `{"a":11,"b":11,"c":10}` | 33.3 % | 34.4 % | **100 %** | 9/32 (28.1 %) | 0/32 (0 %) | ⚠️ SÍ |
| IA · exámenes | certamen | 8 | `{"a":3,"b":3,"c":2}` | 33.3 % | 37.5 % | **100 %** | **6/8 (75 %)** | 0/8 (0 %) | ⚠️ SÍ |
| BD · práctica | practica-leccion | 40 | `{"a":14,"b":13,"c":13}` | 33.3 % | 35.0 % | **100 %** | 8/40 (20.0 %) | 5/40 (12.5 %) | ⚠️ SÍ |
| AED · práctica | practica-leccion | 13 | `{"a":5,"b":4,"c":4}` | 33.3 % | 38.5 % | 84.6 % | 3/13 (23.1 %) | 0/13 (0 %) | no |
| Linux · práctica | practica-leccion | 12 | `{"a":4,"b":4,"c":4}` | 33.3 % | 33.3 % | **100 %** | 2/12 (16.7 %) | 0/12 (0 %) | ⚠️ SÍ |
| Elec · práctica | practica-leccion | 12 | `{"a":4,"b":4,"c":4}` | 33.3 % | 33.3 % | **100 %** | 0/12 (0 %) | 5/12 (41.7 %) | ⚠️ SÍ |

## 3. Resultados tras reconstrucción de Ingeniería con IA (Encargos 02–11)

| Banco | Tipo | Total | Claves | Azar esperado | Siempre A | Ciclo A–B–C | Única más larga | Empate más larga | Ciclo estricto |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: | --- |
| IA · práctica | practica-leccion | 32 | `{"a":14,"b":12,"c":6}` | 33.3 % | 43.8 % | **18.8 %** (antes 100 %) | **0/32 (0 %)** (antes 28.1 %) | 3/32 (9.4 %) | no |
| IA · exámenes | certamen | 8 | `{"a":2,"c":3,"b":3}` | 33.3 % | **25.0 %** (antes 37.5 %) | **25.0 %** (antes 100 %) | **2/8 (25.0 %)** (antes 75 %) | 1/8 (12.5 %) | no |

Además, las 8 evaluaciones de Ingeniería con IA ahora reservan **70/100 pts** para un caso nuevo evaluado con rúbrica independiente (y 30/100 pts en alternativas mezcladas por semilla).

## 4. Criterio aplicado

1. Se creó `js/quiz-shuffle.js` (cargado bajo demanda en `js/loader.js` para no aumentar el núcleo de 120 KB): mezcla determinista con semilla (`mulberry32` + `hashSeed`) y corrección estricta por ID estable (`gradeByStableId`), nunca por índice visual.
2. En `js/ia-route.js`, tanto **práctica de lección** como **exámenes** persisten `quizSeeds`, `quizAnswers` y `exams[id].orderSeed` / `chosenById` en `pybook_ia_state_v1`, manteniendo compatibilidad con intentos previos guardados solo con `{ passed, hits, total, updatedAt }`.
3. Verificación: `node tools/test-quiz-shuffle.mjs` y `node tools/audit-question-banks.mjs --check-ia`.

## 5. Pendientes reales fuera de IA

- `BD · práctica`, `Linux · práctica`, `Elec · práctica` (ciclo estricto 100 % en fuente) y `AED · práctica` (84.6 %) quedan identificados para una futura extensión de `js/quiz-shuffle.js` y reescritura de distractores.
- Los renderizadores compartidos `.quiz-option` (Python, Redes y Aplicación web) no fueron modificados en esta cola centrada en Ingeniería con IA.
