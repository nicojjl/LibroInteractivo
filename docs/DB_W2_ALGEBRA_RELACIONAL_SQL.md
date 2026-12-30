# Bases de datos · W2: Álgebra relacional y SQL

**Base:** `de0d800` (`main`). **Archivos:** [m04.json](file:///d:/----/opt-auditoria-0f1b6c6/db/data/modules/m04.json) · [w2-algebra-relacional-sql.json](file:///d:/----/opt-auditoria-0f1b6c6/db/data/laboratorios/w2-algebra-relacional-sql.json) · [test-db-w2-algebra.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-db-w2-algebra.mjs).

## Contenido agregado

- **Traducción en ambos sentidos (`σ`, `π`, `∪`, `⟕`, `γ` ↔ SQL)** sobre tablas pequeñas (`tecnicos`, `talleres`, `asignaciones`) con **ejercicios de predicción antes de ejecutar**.
- **Duplicados y `NULL` en pares casi iguales:**
  - `SELECT area` vs. `SELECT DISTINCT area` (`ds-a`: 3 vs. 2 filas).
  - `UNION ALL` vs. `UNION` (`ds-a`: 5 vs. 3 filas, reduciendo las 3 ocurrencias de `'Redes'`).
  - `LEFT JOIN ... WHERE a.estado = 'activa'` vs. `LEFT JOIN ... ON ... AND a.estado = 'activa'` (`ds-a`: 1 vs. 3 filas; `ds-b`: 0 vs. 2 filas).
  - `COUNT(*)` vs. `COUNT(area)` (`ds-a`: `3` vs. `2`; `ds-b`: `2` vs. `1`).
- **Resultados independientes del orden** (`canon(rows)` ordenado) verificados sobre **2 datasets alternativos** (`ds-a` y `ds-b`) con duplicados, `NULL` y filas sin correspondencia.

## Verificación en SQLite real (`sql-wasm.js` 3.45.2)

- `node tools/test-db-w2-algebra.mjs`: **PASS** (`16` verificaciones independientes del orden sobre `ds-a` y `ds-b`).
