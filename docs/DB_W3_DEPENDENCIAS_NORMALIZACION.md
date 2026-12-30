# Bases de datos · W3: Dependencias y normalización

**Base:** `68d15e5` (`main`). **Archivos:** [m07.json](file:///d:/----/opt-auditoria-0f1b6c6/db/data/modules/m07.json) · [w3-dependencias-normalizacion.json](file:///d:/----/opt-auditoria-0f1b6c6/db/data/laboratorios/w3-dependencias-normalizacion.json) · [test-db-w3-normalizacion.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-db-w3-normalizacion.mjs).

## Contenido agregado

1. **Anomalía de actualización reproducible en SQLite:** `pedidos_plano` permite que `UPDATE ... WHERE linea_id = 1` deje **`2` correos distintos** para `cliente_id = 10`; al descomponer en `clientes` + `lineas_norm` (`FK` activa), un único `UPDATE clientes` actualiza todas las líneas al reconstruir con `JOIN`.
2. **Verificación algorítmica de cierres paso a paso y claves candidatas:**
   - **Forma A (`inscripciones`, `A,R,D`):** `F = { (A,R)→D, D→R }`. **2 claves candidatas solapadas** (`(A,R)` y `(A,D)`). Está en **3FN pero no BCNF**. Descomposición `(D,R)` y `(A,D)`: reunión sin pérdida (`{D}` superclave de `R1`), pero **pierde preservación directa de `(A,R)→D`**.
   - **Forma B (`turnos de sede`, `P,S,H,Z`):** estructura distinta (no simples nombres reciclados): `F = { P→S, S→Z }`. **1 sola clave candidata** (`(H,P)`). Viola **2FN** (`P→S`) y **3FN** (`S→Z`). Descomposición `(P,S)`, `(S,Z)`, `(H,P)`: **sin pérdida y preserva el 100 % de las DF**.

## Verificación

- `node tools/test-db-w3-normalizacion.mjs`: **PASS** (cierres paso a paso, claves candidatas, DF perdidas/preservadas y anomalía de actualización reproducida y resuelta en SQLite real).
