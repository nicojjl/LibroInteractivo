# Matriz consolidada de revisión · Encargos 01–24

Rama local de revisión: **`ia/reconstruccion-notaclave`** (partida desde `main` en `f2d54f7`). Sin push ni merge.  
Archivos preexistentes ajenos preservados fuera de todos los commits: `css/ui-shell.css`, `docs/AUDITORIA_M1_M12.md`, `index.html`, `js/ui-shell.js`, `robots.txt`, `sw.js`, `tools/test-ui-shell.mjs`.

## 1. Matriz por curso y encargo

| Enc. | Curso / área | Hallazgo | Severidad | Evidencia | Resolución | SHA |
| --- | --- | --- | --- | --- | --- | --- |
| 01 | Transversal | Faltaba guía operativa local de diseño didáctico | Media | No existía `.agents/skills/diseno-didactico/` | Skill local creada con criterios de texto, tabla, diagrama, stepper, teclado y movimiento reducido | `777b437` |
| 02 | IA / Preguntas | Patrón A-B-C y longitud en bancos de preguntas | Alta | `audit-question-banks.mjs` confirmó ciclos estrictos en varios cursos | `js/quiz-shuffle.js` (mezcla determinista por semilla + corrección por ID estable), auditoría y distractores IA M01 | `4a16224` |
| 03 | IA (`M01·C1`) | Tokens y ventana de contexto sin práctica manipulable | Alta | Faltaba triaje de presupuesto de contexto y reserva de salida | `js/ia-widgets.js`, `css/ia.css` (4 temas, 390 px, `reduced-motion`), stepper manual y triaje NotaClave `ERR-42` | `9ce3b69` |
| 04 | IA (`M01·C2` + Ex.) | Afirmaciones sin verificación por evidencia | Alta | Faltaba distinguir afirmación sustentada / inventada / no verificable | `evidence-check` con fuentes ficticias rotuladas (R1/D1/T1) y examen `ia-m01-examen` 70/100 | `51ffabc` |
| 05 | IA (`M02`) | RAG/MCP sin práctica de recuperación ni permisos | Alta | M02 carecía de contraste entre puntaje simulado y alcance | `rag-lab` simulado, flujo MCP solo lectura `notas:read` y examen `ia-m02-examen` 70/100 | `00b46d9` |
| 06 | IA (`M03`) | Agentes e inyección de prompts sin límites de parada | Alta | Faltaba bucle manual y tratamiento de texto inyectado como datos | Stepper con criterio de parada, inyección como datos y examen `ia-m03-examen` 70/100 | `0061005` |
| 07 | IA (`M04`) | Requisitos ambiguos sin partición ni cambio de alcance | Media | Sin ejercicio de especificación verificable ni restricción `tags` | Comparativa plan A/B, cambio de alcance legacy `tags` y examen `ia-m04-examen` 70/100 | `e18931e` |
| 08 | IA (`M05`) | Revisión de diff difícil en móvil y sin hipótesis | Media | Faltaba inspección de SQLi + bug legacy `tags` legible a 390 px | `diff-review` adaptado a móvil, depuración por hipótesis y examen `ia-m05-examen` 70/100 | `814438e` |
| 09 | IA (`M06`) | Evaluaciones sin sesgo de muestra ni abstención | Media | Solo métricas globales sin separar casos críticos/latencia | `eval-compare` V1 vs V2, `latency-p95` y examen `ia-m06-examen` 70/100 | `1b58264` |
| 10 | IA (`M07`) | Seguridad y minimización de datos insuficientes | Alta | Faltaba auditoría de logs y permisos excesivos | Límites defensivos, auditoría de logs, minimización y examen `ia-m07-examen` 70/100 | `3b80990` |
| 11 | IA (`M08` + Balance) | Cierre sin gate de evidencia y sesgo inicial 59.4% | Alta | `audit-question-banks.mjs --check-ia` detectó pista de longitud | Pipeline con rollback, `finalProject` NotaClave y ajuste sin relleno: `IA · práctica` **`0/32 (0%)`** única más larga | `3c2ddbc` |
| 12 | Python (Certámenes) | 42 preguntas repetidas en preparación de 21 certámenes | Alta | Conteo reproducido: `total=120, unique=78, repetitions=42` | Reemplazados los 42 duplicados por trazas, depuración y diseño (`total=120, unique=120, repetitions=0`) | `31ee005` |
| 13 | Python (Transferencia) | Faltaban ejercicios combinados sin nombrar la herramienta | Media | Sin banco de transferencia M1–M18 con pistas graduadas | `data/python-transfer.json` + `tools/test-python-transfer.mjs` (18 módulos, 32 casos borde en Python real) | `f2654a1` |
| 14 | Optimización (`O1-1`) | Modelación mostraba solución sin producción previa | Media | Faltaba etapa de formulación de variables, unidades y restricciones | Cuotas de respaldo `y1, y2`, equivalencias, Python `scipy.optimize.linprog` y verificación `(15,10), Z*=65` | `25925c1` |
| 15 | Optimización (`O3-1`) | Pivoteo sin explicar qué fila cambia ni chequeo original | Media | Faltaba comprobación previa del cociente `LD` | `rowOps` por fila, chequeo `16/2 = 8` y verificación `(6,4), Z*=560` con fracciones exactas | `233cc0f` |
| 16 | Inglés (`B2`/`C1` Reading) | Distractores débiles y sin evidencia literal/Writing | Media | Pasajes B2/C1 sin cita de evidencia ni tarea de escritura | Distractores plausibles, cita literal, Writing breve con rúbrica y marca de revisión de naturalidad C1 | `7cf3b8c` |
| 17 | Inglés (`A1–C2` L/S) | Faltaba muestreo global y separación rúbrica vs ASR | Media | Speaking B2/C1 no explicitaba límite entre rúbrica humana y ASR | `docs/MUESTREO_INGLES_A1_C2.md` y nota explícita en Speaking B2/C1 | `ffb386d` |
| 18 | Redes (VLSM) | Sin progresión reproducible por semilla | Media | Faltaban variantes verificadas sin solapamiento | `redes/data/vlsm-practica.json` + `tools/test-redes-vlsm.mjs` (3 semillas: 0 solapamientos, alineación CIDR) | `5660a33` |
| 19 | Redes (TCP/retardo) | Falta separar handshake/datos y observado/inferido | Media | Sin SVG TCP ni diagnóstico de retardo calculado | `redes/figuras/tcp-handshake.svg`, `tcp-retardo-diagnostico.json` (`tx=1.2ms, prop=1.0ms, ACK=301`) | `f3b537b` |
| 20 | Aplicación web (TEL-335) | Sin entregas pequeñas verificables por módulo | Media | Faltaba contrato API ejecutable piloto | `tel335/data/entregas-pequenas.json` + `tools/test-tel335-entregas.mjs` (14 módulos + `POST /api/notas`) | `c751544` |
| 21 | Bases de datos | Sin profundización en SQLite/WASM real | Media | Faltaban casos JOIN+NULL, fan-out 1:N, FK, 2 sesiones y `EXPLAIN` | `db/data/profundizacion-lab.json` + `tools/test-db-profundizacion.mjs` (SQLite 3.45.2 WASM real) | `1976c98` |
| 22 | Algoritmos y datos | Faltaba cola circular en C y progresión estructural | Media | Sin implementación C compilada ni trazas de wrap-around | `aed/data/cola-circular-c.json` + `tools/test-aed-cola.mjs` (**compilado y ejecutado con `gcc -std=c11 -Wall -Wextra -Werror`**) | `e90ce42` |
| 23 | Linux / Electrónica | Laboratorio sin marca de simulación; `elec/` sin plan | Media | Sin lab reproducible POSIX ni inventario actualizado de `elec/` | `linux/data/lab-permisos-servicios.json` (simulado explícito) + `docs/PLAN_ELECTRONICA_RETIRADA.md` | `d4e5dd5` |
| 24 | Transversal | Consolidación de verificación y recorrido de alumno | Baja | Pendiente cerrar tabla y comprobación final integrada | Suites ejecutadas, recorrido Chromium 24/24 (escritorio + 390 px) y esta matriz | *(este commit)* |

## 2. Resultados de verificación consolidada (última corrida)

| Comprobación | Resultado |
| --- | --- |
| `node tools/audit-question-banks.mjs --check-ia` | OK (`IA · práctica`: `0/32` única +larga, `18.8%` ciclo; `IA · exámenes`: `2/8` única +larga, `25%` ciclo) |
| `node tools/test-quiz-shuffle.mjs` | OK (determinista, 6 órdenes en 30 semillas, corrección por ID estable) |
| `node tools/test-python-transfer.mjs` | OK (18 módulos, 32 casos borde verificados en Python real) |
| `npm run test:budget` | OK (`shell=897.2 KB / 1536 KB`, núcleo JS `119.8 KB / 120 KB`) |
| `npm run test:a11y` | OK (`test-a11y-static` + `test-html-sinks`: 172 escrituras, 61 revisadas) |
| `node tools/test-redes-vlsm.mjs` | OK (3 variantes con semillas, 0 solapamientos) |
| `node tools/test-redes-tcp.mjs` | OK (`tx=1.2ms, prop=1ms, oneWay=2.2ms, ACK=301`, 3 hipótesis válidas) |
| `node tools/test-tel335-entregas.mjs` | OK (14 módulos, `POST /api/notas` verificado en 3 casos) |
| `node tools/test-db-profundizacion.mjs` | OK (`SCAN ordenes` → `SEARCH ordenes USING INDEX idx_ordenes_estado`) |
| `node tools/test-aed-cola.mjs` | OK (`gcc -std=c11 -Wall -Wextra -Werror`, traza 10 pasos, 3 temas de progresión) |
| `node tools/test-linux-lab.mjs` | OK (modo simulado declarado, log inicial, POSIX `640`, ruta absoluta) |
| Recorrido Chromium (`1280×800` y `390×844`) | **`WALKTHROUGH_OK=24 ISSUES=0`** en `#ia-m01-l1`, `#ia-m05-l1`, `#ia-m08-examen`, `#m0-leccion-2`, `#opt-o1-1`, `#opt-o3-1`, `#ingles-b2-u1-l1`, `#redes-m01-l1`, `#tel335-m01-l1`, `#db-m01-l1`, `#aed-m02-l1`, `#linux-m01-l1` |

Capturas de referencia generadas durante la revisión de IA (no versionadas): `test-results/ia-shots/m0{1..8}-l{1,2}-{desktop,mobile}.png`.

## 3. Pendientes reales (sin ocultar)

- **Ciclo A-B-C fuera de IA** (`audit-question-banks.mjs`):
  - `BD · práctica` (40): ciclo estricto `100%`, única +larga `20%`.
  - `Linux · práctica` (12): ciclo estricto `100%`, única +larga `16.7%`.
  - `Elec · práctica` (12): ciclo estricto `100%`, única +larga `0%` (empatada `41.7%`).
  - `AED · práctica` (13): ciclo `84.6%`, única +larga `23.1%`.
- **Inglés A1–C2** (`docs/MUESTREO_INGLES_A1_C2.md`):
  - Listening `A1–B2` carecen de etiqueta explícita «idea general» (presente en `C1–C2`).
  - Speaking `B1` y `C2` aún no incorporan la nota visible de separación rúbrica humana vs ASR añadida en `B2`/`C1`.
  - Revisión de naturalidad por hablante competente en pasajes `C1` marcados.
- **Límites honestos de simulación en navegador**:
  - Embeddings/RAG en IA, terminal Linux (`linux/data/lab-permisos-servicios.json`), audio/voz en tests de dictado/Speaking y sesiones SQLite `:memory:` aisladas (`sql-wasm.js`, sin archivo compartido ni bloqueo WAL) están explícitamente rotulados como simulados o acotados.
- **Electrónica digital (`elec/`)**: permanece fuera del menú lateral y sin ampliación de contenido; decisión pendiente entre Opción A (retomar con mezcla estable) y Opción B (retirada completa) en `docs/PLAN_ELECTRONICA_RETIRADA.md`.
- **Publicación**: rama local `ia/reconstruccion-notaclave` pendiente de revisión antes de cualquier merge o push a `main`.
