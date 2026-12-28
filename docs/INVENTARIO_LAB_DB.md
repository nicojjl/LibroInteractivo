# Inventario de dependencias de `#db-laboratorio` (Encargo 27)

Fecha: 2026-12-28 · Base: `ia/reconstruccion-notaclave`.

## 1. Entradas visibles y referencias en código

| Origen | Archivo / línea | Rol actual | Acción (Enc. 28) |
| --- | --- | --- | --- |
| Índice lateral | `js/db-route.js:362` | Enlace «Laboratorio SQLite (WASM)» | Retirar entrada visible |
| Portada del curso | `js/db-route.js:389` | Botón «Abrir laboratorio SQLite» | Retirar botón (sustituir por enlace a `#db-m01-l1`) |
| Clases (`m01..m10`) | `js/db-route.js:685–692` | Botón «Probar en el laboratorio SQL» | Sustituir por práctica de lectura/escritura con pauta dentro de la clase (sin salto al lab) |
| Ruta antigua `#db-laboratorio` | `js/db-route.js:889–892` | Renderiza `renderLab(article)` | Redirigir a `#db-bienvenida` con aviso útil de retiro y enlaces al material relacionado (`db/data/scenarios.json` y prácticas en clase) |
| Catálogo | `db/data/catalog.json:4` | `"labId": "db-laboratorio"` | Conservar campo por compatibilidad de `test-db.mjs` / respaldos antiguos |
| Worker / SQLite Anki | `js/db-sqlite-worker.js`, `ingles/js/vendor/sql-wasm.{js,wasm}` | **NO retirar SQLite de Anki** (sigue usado por Anki y `tools/test-db-profundizacion.mjs`) | Preservar intacto |
| Pruebas / benchmarks | `tools/test-db.mjs`, `tools/test-db-wasm.mjs`, `tools/bench-baseline.mjs` | Comprueban navegación y motor WASM | Mantener `--unit` intacto; documentar que `#db-laboratorio` ahora muestra redirección/aviso útil |

## 2. Clasificación del contenido reutilizable

| Material | Fuente | Decisión al retirar el lab |
| --- | --- | --- |
| Escenarios `Taller Nexo` (`3` datasets) | `db/data/scenarios.json` | Conservar como fuente de datos pequeños y pautas para las clases y evaluaciones |
| Ejercicios de `JOIN` + `NULL` | `db/data/profundizacion-lab.json`, `m04` | **Escritura / predicción con pauta** (2 datasets borde verificados en SQLite) |
| Ejercicios de agregación / cardinalidad `1:N` | `db/data/profundizacion-lab.json`, `m05` | **Diagnóstico + escritura con pauta** (`250` vs `150`) |
| Ejercicios de transacciones / concurrencia | `db/data/profundizacion-lab.json`, `m08` | **Traza temporal de 2 sesiones con pauta** (distinguiendo lo ejecutado de lo simulado) |
| Ejercicios de `EXPLAIN QUERY PLAN` | `db/data/profundizacion-lab.json`, `m09` | **Lectura de plan + predicción + contraejemplo** |
| Exámenes `db/data/exams.json` (`11` exámenes) | `db/data/exams.json` | Conservar intentos previos y reescribir preguntas para que sean 100 % resolubles con el esquema y datos incluidos (Enc. 34) |
| Textos de `m01.json:136`, `m02.json:23,86` | `db/data/modules/m01.json`, `m02.json` | Actualizar redacción que remitía al laboratorio interactivo |
