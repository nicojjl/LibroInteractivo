# Bases de datos · W5: Aislamiento, bloqueos y NoSQL

**Base:** `98125aa` (`main`). **Archivos:** [m08.json](file:///d:/----/opt-auditoria-0f1b6c6/db/data/modules/m08.json) · [w5-aislamiento-bloqueos-nosql.json](file:///d:/----/opt-auditoria-0f1b6c6/db/data/laboratorios/w5-aislamiento-bloqueos-nosql.json) · [test-db-w5-sesiones.py](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-db-w5-sesiones.py) · [test-db.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-db.mjs).

## 1. Vínculo con M08 existente y política de laboratorio retirado

- Se conservan y vinculan `db/data/modules/m08.json` (`db-m08-l1`, `db-m08-l2`), `db-m08-examen`, `rec-transaccion-stock` en [ejercicios-recuperados.json](file:///d:/----/opt-auditoria-0f1b6c6/db/data/ejercicios-recuperados.json), `tools/test-db-profundizacion.mjs` y `tools/test-db-recuperados.mjs`.
- **No se reintroduce `#db-laboratorio`:** el aviso de retiro en [js/db-route.js](file:///d:/----/opt-auditoria-0f1b6c6/js/db-route.js) permanece intacto y ahora está cubierto por [test-db.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-db.mjs) (verificando `0` instancias de `#db-sql-editor` y preservación de `pybook_db_progress_v1`).

## 2. Evidencia ejecutada con dos sesiones reales en SQLite 3.49.1 (WAL)

`python tools/test-db-w5-sesiones.py`:

- **Sin transacción (autocommit):** acreditar `+150` a Taller Norte y luego fallar `CHECK(stock >= 0)` en Bodega Central deja **`[(1, 100), (2, 170)]`** (total `270`, stock inventado).
- **Con transacción (`BEGIN` ... `ROLLBACK`):** revierte todo al fallar `CHECK` y deja **`[(1, 100), (2, 20)]`** (total `120`).
- **Dos conexiones reales en modo `WAL`:**
  - `S1` ejecuta `BEGIN IMMEDIATE; UPDATE stock = 55 WHERE id = 1;` (sin confirmar).
  - `S2` lee la instantánea confirmada previa (**`100`**, sin *dirty read*).
  - `S2` intenta `UPDATE` y recibe **`OperationalError: database is locked`**.
  - Tras `S1: COMMIT`, `S2` observa **`55`**.
- **Respaldo y restauración:** `s1.backup(bak)` → `PRAGMA integrity_check = 'ok'` → se elimina el archivo principal → la copia restaurada devuelve **`[(1, 55), (2, 20)]`**.

## 3. Comparación Relacional vs. Documento (mismo requisito)

Requisito: orden de Taller Nexo con ítems y precio histórico, consultas por código y por producto, y actualización de correo del proveedor.
- **Relacional:** `ordenes` + `orden_items` + `productos` + `proveedores` (FK nativa, actualización de correo en 1 fila, agregados sin arreglos embebidos, ACID multi-tabla; requiere `JOIN`).
- **Documento:** orden embebida con `items[]` (lectura completa en 1 acceso sin `JOIN`, snapshot natural; duplicar datos mutables como correo exige reescritura masiva e índices únicos parciales o transacciones multi-documento).

## 4. Verificaciones

- `tools/test-db-w5-sesiones.py`: **PASS**.
- `tools/test-db-profundizacion.mjs` y `tools/test-db-recuperados.mjs`: **PASS**.
- `tools/test-db.mjs`: actualizado para el aviso retirado de `#db-laboratorio` y la selección por texto tras barajado determinista (ver salida de ejecución).
- `npm run stamp`, `npm run build:sw`, `npm run test:sw`, `npm run test:budget`: **PASS**.
