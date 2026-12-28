# Tabla de seguimiento — Encargos 01–40

- **Rama de trabajo:** `cursos-bd-ia` (creada desde `main` en `0c159eb`, SHA `0c159eb11064e4682fcfb659fe730b647b4d84d7`).
- **Archivo ajeno preservado fuera de commits:** `M docs/AUDITORIA_M1_M12.md`.
- **Estado de publicación:** `cursos-bd-ia` mantiene commits locales únicamente (sin `push` ni `merge` hasta autorización).
- **Cierre base en `main` (`0c159eb`):** CI [Validar libro #52218108155](https://github.com/nicojjl/LibroInteractivo/actions/runs/52218108155) (`validate: success`, `Prueba de navegador (Chromium): success`) y [pages-build-deployment #52218106660](https://github.com/nicojjl/LibroInteractivo/actions/runs/52218106660) (`success`).

## Bloque A · Cierre de Redes (Encargos 01–08)

| # | Encargo | Estado | Rutas principales | Commit | Evidencia |
|---|---|---|---|---|---|
| 01 | Comprobar punto de partida de `a88b093` | Cerrado | `#redes-laboratorio`, `#redes-m01-lab`, `#redes-m08-lab`, `#tel335-simulador-red` | `a88b093` / `f2c08db` | Rutas antiguas muestran aviso de retiro; modelo vigente: casos de mesa y guías prácticas. |
| 02 | Retiro técnico del simulador y WASM | Cerrado | `js/redes-route.js`, `package.json`, `.github/workflows/validate.yml` | `f2c08db`, `ee1c3fa` | −15 265 líneas eliminadas (crate Rust, `.wasm`, motor, escenarios, CSS y workflow obsoleto); 0 descargas WASM al abrir clases. |
| 03 | Sustituir cobertura de rutas retiradas | Cerrado | `tools/test-redes.mjs`, `tools/test-ui-lote2.mjs` | `f2c08db`, `0c159eb` | Suite unit + Chromium cubre clase, caso de mesa, feedback, progreso, recarga y ruta archivada; CI #52218108155 verde. |
| 04 | Enlazar cada módulo con su caso integrador | Cerrado | `#redes-integrador-m01..m08`, `js/redes-route.js` | `f2c08db` | Deep-links estables con `.is-target` y retorno a la lección. |
| 05 | Corregir certamen final de diagnóstico A/B | Cerrado | `redes/data/` (certamen final A/B) | `fdb32ba`, `f2c08db` | `R-Borde` + `172.16.0.0/30` (A) y `R-Edge` + `172.30.0.0/30` (B) consistentes entre plano, inventario y tablas; 0 pistas reveladoras. |
| 06 | Reestructurar figuras densas a 390 px | Cerrado | `redes/figuras/*.svg`, `.redes-flow-steps` | `118b5be`, `f2c08db` | Encapsulación, VLSM, ACL, DHCP y NDP legibles a 390 px en tema claro (`paper`) y oscuro (`coal`). |
| 07 | Ampliar temas de mayor salto conceptual | Cerrado | `redes/data/modules/m01..m08.json`, `docs/AUDITORIA_PROFUNDIDAD_REDES.md` | `fa460a3`, `f2c08db` | OSI/TCP-IP, VLSM, ida/retorno, VLAN y doble pila con mecanismo, caso resuelto y caso transferido. |
| 08 | Cerrar revisión didáctica de las 32 clases | Cerrado | `docs/AUDITORIA_CLASES_REDES.md`, `docs/MATRIZ_AUTOAPRENDIZAJE_REDES.md`, `redes/data/guias*.json` | `fa460a3`, `fdb32ba`, `f2c08db` | 32 clases auditadas, 26/26 guías con `lessonRef` y distractores equilibrados (`a:8, b:11, c:7`, `uL=34.6%`). |

## Bloque B · Bases de Datos y Diseño de Datos (Encargos 09–22)

| # | Encargo | Estado | Rutas principales | Commit | Evidencia |
|---|---|---|---|---|---|
| 09 | Integrar curso independiente `Bases de datos` (carga diferida) | Implementado | `index.html`, `app.js`, `js/loader.js`, `js/app/nav.js`, `js/app/progress.js` | `aec856a` | Núcleo JS `119.9 KB / 120 KB`, `shell=1434.2 KB / 1536 KB`. |
| 10 | Laboratorio SQLite/WASM en Web Worker (timeout, límite filas, cancelación) | Implementado | `js/db-sqlite-worker.js`, `js/db-route.js`, `css/db.css` | `ea94b0e` | Worker Pyodide/SQLite3 con `worker.terminate()`, límite 200 filas y `PRAGMA foreign_keys = ON`. |
| 11 | Persistencia aislada `pybook_db_lab_v1` y errores sintaxis vs restricción | Implementado | `js/db-route.js`, `db/data/scenarios.json` | `ea94b0e` | Probado borrador y cambio de escenario en Chromium; `OperationalError` vs `IntegrityError`. |
| 12 | M01 · Modelado de datos y proyecto inventario | Implementado | `db/data/modules/m01.json` | pendiente SHA local | ER Taller Nexo + 2 clases + 2 quizzes equilibrados. |
| 13 | M02 · Esquema, claves y restricciones (`PRAGMA foreign_keys = ON`) | Implementado | `db/data/modules/m02.json` | pendiente SHA local | PK, UNIQUE, CHECK, FK y `ON DELETE`. |
| 14 | M03 · Consultas `SELECT`, `WHERE`, `ORDER BY` y `NULL` | Implementado | `db/data/modules/m03.json` | pendiente SHA local | Orden lógico SVG + lógica trivaluada de `NULL`. |
| 15 | M04 · `JOIN` y cardinalidad (1:N, N:M, fan-out) | Implementado | `db/data/modules/m04.json` | pendiente SHA local | `LEFT JOIN` en `ON` vs `WHERE` y multiplicación de filas. |
| 16 | M05 · Agregación `GROUP BY` y `HAVING` | Implementado | `db/data/modules/m05.json` | pendiente SHA local | `COUNT(*)` vs `COUNT(col)` y `WHERE` vs `HAVING`. |
| 17 | M06 · Subconsultas y `WITH` (CTE) | Implementado | `db/data/modules/m06.json` | pendiente SHA local | `NOT EXISTS` vs `NOT IN` con `NULL` y CTE sin fan-out. |
| 18 | M07 · Normalización (1FN, 2FN, 3FN y anomalías) | Implementado | `db/data/modules/m07.json` | pendiente SHA local | Anomalías, descomposición sin pérdida y excepción histórica. |
| 19 | M08 · Transacciones ACID (`BEGIN`, `COMMIT`, `ROLLBACK`) | Implementado | `db/data/modules/m08.json` | pendiente SHA local | Escenario `transacciones-stock` + flujo SVG. |
| 20 | M09 · Concurrencia e índices (`EXPLAIN QUERY PLAN`) | Implementado | `db/data/modules/m09.json` | pendiente SHA local | Escenario `indices-rendimiento` (600 filas CTE) + WAL. |
| 21 | M10 · Integración desde Python (`sqlite3`, consultas parametrizadas) | Implementado | `db/data/modules/m10.json` | pendiente SHA local | Placeholders `?`, `with conn:` y pruebas `:memory:`. |
| 22 | Exámenes por módulo + examen final con datasets alternativos | Implementado | `db/data/exams.json`, `tools/test-db.mjs` | pendiente SHA local | 11 exámenes validados en SQLite real (`primary+alternate` + anti-hardcode); quiz `a:14 b:13 c:13`, `uL=15.0%`. |

## Bloque C · Ingeniería de Software con IA (Encargos 23–40)

| # | Encargo | Estado | Rutas principales | Commit | Evidencia |
|---|---|---|---|---|---|
| 23 | Integrar curso independiente `Ingeniería con IA` (carga diferida) | Pendiente | `js/ia-route.js`, `css/ia.css`, `ia/data/catalog.json` | — | — |
| 24 | M01 · Qué es un LLM, tokens y salida plausible vs verificada | Pendiente | `ia/data/modules/m01.json` | — | — |
| 25 | M01 · Ventana de contexto y presupuesto de entrada/salida | Pendiente | `ia/data/modules/m01.json`, `js/ia-route.js` | — | — |
| 26 | M01 · Verificación de afirmaciones y citas | Pendiente | `ia/data/modules/m01.json`, `js/ia-route.js` | — | — |
| 27 | M02 · Embeddings, similitud y límites léxicos vs semánticos | Pendiente | `ia/data/modules/m02.json` | — | — |
| 28 | M02 · RAG: recuperación, fragmentos y grounding | Pendiente | `ia/data/modules/m02.json` | — | — |
| 29 | M02 · Llamadas a herramientas y MCP (contratos e idempotencia) | Pendiente | `ia/data/modules/m02.json` | — | — |
| 30 | M03 · Agentes, límites operativos y guardrails | Pendiente | `ia/data/modules/m03.json` | — | — |
| 31 | M03 · Leer un repositorio antes de delegar | Pendiente | `ia/data/modules/m03.json` | — | — |
| 32 | M04 · Encargos ambiguos → requisitos y criterios de aceptación | Pendiente | `ia/data/modules/m04.json` | — | — |
| 33 | M04 · Particionar tareas y acotar diffs | Pendiente | `ia/data/modules/m04.json` | — | — |
| 34 | M05 · Revisión crítica de diffs generados por IA | Pendiente | `ia/data/modules/m05.json`, `js/ia-route.js` | — | — |
| 35 | M05 · Depuración basada en hipótesis | Pendiente | `ia/data/modules/m05.json` | — | — |
| 36 | M06 · Evals de prompts y agentes (regresión y casos borde) | Pendiente | `ia/data/modules/m06.json` | — | — |
| 37 | M06 · Medición de rendimiento (mediana y p95) | Pendiente | `ia/data/modules/m06.json` | — | — |
| 38 | M07 · Seguridad, privacidad, inyección de prompts y secretos | Pendiente | `ia/data/modules/m07.json` | — | — |
| 39 | M08 · CI, revisión independiente, despliegue y recuperación | Pendiente | `ia/data/modules/m08.json` | — | — |
| 40 | Exámenes por módulo + proyecto final con rúbrica y decisiones justificadas | Pendiente | `ia/data/exams.json`, `tools/test-ia.mjs` | — | — |
