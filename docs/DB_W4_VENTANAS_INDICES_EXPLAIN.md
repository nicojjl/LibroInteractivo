# Bases de datos · W4: Ventanas, índices y EXPLAIN

**Base:** `9f96216` (`main`). **Archivos:** [m09.json](file:///d:/----/opt-auditoria-0f1b6c6/db/data/modules/m09.json) · [w4-ventanas-indices-explain.json](file:///d:/----/opt-auditoria-0f1b6c6/db/data/laboratorios/w4-ventanas-indices-explain.json) · [test-db-w4-ventanas-explain.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-db-w4-ventanas-explain.mjs).

## 1. Informe de historial con empates y acumulados

Sobre `ventas_hist` (excluyendo `ANULADA`), en `'Norte'` hay un empate en `monto = 500` (`id = 1` e `id = 2`):
- `ROW_NUMBER()` (desempate por `id ASC`): `1, 2, 3`
- `RANK()`: `1, 1, 3`
- `DENSE_RANK()`: `1, 1, 2`
- `SUM(monto) OVER (... ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW)`: `500, 1000, 1300` (y `200, 400` en `'Sur'`).

## 2. Planes y medición real observada (no extrapolada)

Entorno observado: `sql-wasm.js` (SQLite 3.45.2 en memoria), `20.000` filas en `ventas_perf`, `66` filas devueltas para `cliente = 'cliente-042' AND estado = 'PAGADA'`, **10 ejecuciones consecutivas**:

| Escenario | Plan reportado por `EXPLAIN QUERY PLAN` | Tiempo observado (10 ejecuciones) |
| --- | --- | ---: |
| Sin índice | `SCAN ventas_perf` | **`19.6 ms`** |
| Con `idx_vp_cliente_estado(cliente, estado)` | `SEARCH ventas_perf USING INDEX idx_vp_cliente_estado (cliente=? AND estado=?)` | **`4.32 ms`** |
| `WHERE LOWER(estado) = 'pagada'` | `SCAN ventas_perf` (la función impide usar el índice simple) | — |

- **Resultado lógico idéntico:** `assert.deepEqual(rowsAfter, rowsBefore)` confirmó exactamente las mismas `66` filas. El índice cambia la ruta física de acceso, nunca el significado del predicado `WHERE`.
- **Nota de alcance:** los milisegundos dependen de CPU, tamaño de tabla y caché; lo invariante es la transición `SCAN` → `SEARCH USING INDEX` y el mantenimiento del resultado lógico.

## 3. Diferencias clave SQLite vs. PostgreSQL

- **Plan:** `EXPLAIN QUERY PLAN` (SQLite) vs. `EXPLAIN (ANALYZE, BUFFERS)` (PostgreSQL).
- **PK entera:** alias directo de `rowid` vs. `GENERATED ALWAYS AS IDENTITY` con secuencia e índice explícito.
- **Índices:** expresiones/parciales en ambos; PostgreSQL añade `GIN`/`GiST`/`BRIN` y estadísticas por columna.
- **Escritores:** `1` escritor simultáneo por archivo (`WAL` permite lectores concurrentes) vs. `MVCC` con múltiples escritores por fila.

## Verificación

- `node tools/test-db-w4-ventanas-explain.mjs`: **PASS**.
