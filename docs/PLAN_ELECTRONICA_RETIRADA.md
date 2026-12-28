# Electrónica digital (`elec/`) — Inventario y plan de alcance acotado

Estado actual en `ia/reconstruccion-notaclave`: **fuera del menú lateral** (verificado por `tools/test-ui-shell.mjs:51`) y **sin ampliación de contenido** en este lote.

## 1. Inventario de datos existentes

Ubicación: `elec/data/` (`catalog.json`, `exams.json`, `modules/m01.json`–`m06.json`).

| Módulo | Título | Clases | Examen |
| --- | --- | --- | --- |
| M01 | Binario, hex y complemento a dos | `elec-m01-l1`, `elec-m01-l2` | `elec-m01-examen` |
| M02 | Puertas y tablas de verdad | `elec-m02-l1`, `elec-m02-l2` | `elec-m02-examen` |
| M03 | Álgebra booleana y Karnaugh | `elec-m03-l1`, `elec-m03-l2` | `elec-m03-examen` |
| M04 | Circuitos combinacionales | `elec-m04-l1`, `elec-m04-l2` | `elec-m04-examen` |
| M05 | Memoria y temporización | `elec-m05-l1`, `elec-m05-l2` | `elec-m05-examen` |
| M06 | Contadores y FSM | `elec-m06-l1`, `elec-m06-l2` | `elec-m06-examen` |

Total: **6 módulos, 12 clases, 6 exámenes de módulo + 1 examen final (`elec-examen-final`)**.

Auditoría de preguntas actual (`node tools/audit-question-banks.mjs`):
- `Elec · práctica` (12 preguntas): ciclo A-B-C estricto `100%`, correcta única más larga `0%`, empatada como más larga `41.7%`.

## 2. Referencias activas en código y pruebas

| Archivo | Línea(s) | Uso |
| --- | --- | --- |
| `app.js` | `185` | Mapeo de prefijo `elec-` a cargador `Hub` |
| `js/app/progress.js` | `91`, `98`, `100` | Registro de progreso y ocultación de «Marcar completada» en exámenes |
| `js/hub-course.js` | `3`, `12`, `288`, `319`, `332` | Renderizador compartido con `linux` (`_renderElecOutline`) |
| `tools/audit-question-banks.mjs` | `144` | Incluye `Elec · práctica` en el informe de bancos |
| `tools/check-links-and-chain.mjs` | `25` | Comprueba rutas `elec` junto a `db`, `ia`, `aed`, `linux` |
| `tools/test-cursos-hub.mjs` | `25`, `76–87` | Pruebas unitarias y captura móvil 390 px de `elec-m01-l1` y `elec-m05-l2` |
| `tools/test-ui-shell.mjs` | `51` | Aserción explícita: el botón `Electrónica digital` no aparece en el menú lateral (`count() === 0`) |

## 3. Plan para decidir su futuro

### Opción A · Retomar más adelante (recomendado si vuelve al plan)
1. Romper el ciclo A-B-C (`100%`) usando `js/quiz-shuffle.js` (ya implementado en Encargo 02).
2. Revisar `m01`–`m06` contra el estándar didáctico (`.agents/skills/diseno-didactico/SKILL.md`), añadiendo tablas de verdad interactivas y verificador manual de K-map / FSM.
3. Volver a exponer el botón en el menú lateral solo cuando un módulo completo esté validado en escritorio y 390 px, y actualizar `tools/test-ui-shell.mjs:51`.

### Opción B · Retirar completamente en un encargo dedicado
1. Respaldar o documentar migración de claves `localStorage` asociadas a `elec-` si existieran datos de usuarios.
2. Quitar `elec/` y las referencias listadas en la tabla de la sección 2 (respetando `linux/` dentro de `js/hub-course.js`).
3. Ejecutar `npm run test:links`, `npm run test:sw`, `npm run test:budget` y `tools/test-cursos-hub.mjs` (solo `linux`).
