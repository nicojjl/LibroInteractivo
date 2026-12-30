# Bases de datos · W1: ER y modelado lógico (Taller Nexo)

**Base:** `56debdb` (`main`). **Archivos:** [m01.json](file:///d:/----/opt-auditoria-0f1b6c6/db/data/modules/m01.json) · [w1-er-taller-nexo.json](file:///d:/----/opt-auditoria-0f1b6c6/db/data/laboratorios/w1-er-taller-nexo.json) · [test-db-w1-er.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-db-w1-er.mjs).

## Qué ya existía vs. qué se completó

- **Existente:** `M01` ya distinguía 1:N vs. N:M, `orden_id NULL` y claves candidatas `id`/`sku` (`db-m01-l1`, `db-m01-l2`).
- **Pendiente completado:**
  1. Tres **requisitos contradictorios** resueltos explícitamente (`CHECK` condicional en `movimientos`, tabla de unión `asignaciones_orden` N:M con `rol`, entidad débil `orden_items` con `(orden_id, nro_linea)` y `precio_unitario_historico`).
  2. Diagrama ER textual de cardinalidades y opcionalidad (`1`, `0..1`, `0..N`, `1..N`).
  3. Contraste entre **modelo válido** vs. **modelo con pérdida** (`ordenes(id, tecnico_principal, sku_principal)`).
  4. DDL ejecutable, datos semilla y **7 inserciones inválidas** comprobadas en SQLite real con `PRAGMA foreign_keys = ON`.
  5. Sin reintroducir el laboratorio global `#db-laboratorio` (se mantiene retirado por decisión de producto).

## Verificación en SQLite real (`sql-wasm.js` 3.45.2)

- `node tools/test-db-w1-er.mjs`: **PASS** (`7` inserciones inválidas rechazadas: `UNIQUE`, `CHECK` stock, `FK` categoría, `FK` entidad débil sin padre, `PK` compuesta duplicada, `CHECK` condicional `SALIDA` sin orden, `CHECK` rol; `UPDATE productos SET precio = 80000` conserva `precio_unitario_historico = 65000` en `OT-001` línea `1`; `2` técnicos en `asignaciones_orden`).
