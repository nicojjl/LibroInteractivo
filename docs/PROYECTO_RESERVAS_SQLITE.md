# Proyecto guiado · Reservas de equipos con SQLite

**Base:** `33652e5` (`main`). **Ubicación:** `Python → Proyectos guiados → Intermedio` (`#proy-reservas-sqlite`).

## Alcance transparente del comprobador web

Al probar `import sqlite3` dentro del motor empaquetado del libro (`vendor/pyodide/`), Pyodide devolvió:
`ModuleNotFoundError: No module named 'sqlite3' (The module 'sqlite3' is unvendored from the Python standard library in the Pyodide distribution)`.

Siguiendo la especificación del encargo (*«Si falta soporte, documenta una verificación local real y marca el alcance del comprobador web»*), **no se duplicó el runtime ni se simuló `sqlite3` con respuestas falsas**:
- En la web se comprueban con Pyodide: sintaxis Python (`ast.parse`), contrato SQL (`PRAGMA foreign_keys = ON`, `UNIQUE (equipo_id, fecha)`, `FOREIGN KEY / REFERENCES equipos` y parámetros `(?, ?, ?)`), y ejecución real de `fecha_iso_valida`.
- La sonda `importlib.util.find_spec('sqlite3')` detecta que falta el wheel y marca honestamente la ejecución real SQLite como **`No ejecutado`**, mostrando **`Resumen: No se pudo verificar`** y el comando local verificable (`python -m unittest discover -s tests -v`).
- Si en el futuro `vendor/pyodide/` añade `sqlite3`, el verificador ejecuta automáticamente la suite real en navegador.

## Archivos creados / actualizados

- **Descargable liviano (`5.600 bytes`):** [reservas-sqlite.zip](file:///d:/----/opt-auditoria-0f1b6c6/assets/proyectos/reservas-sqlite.zip) generado desde [proyectos-guiados/reservas-sqlite/](file:///d:/----/opt-auditoria-0f1b6c6/proyectos-guiados/reservas-sqlite/README.md) (`README.md`, `main.py`, `solucion_referencia.py`, `datos/equipos_demo.json`, `tests/test_reservas.py`).
- **Vista interactiva:** [js/proyecto-reservas-sqlite.js](file:///d:/----/opt-auditoria-0f1b6c6/js/proyecto-reservas-sqlite.js) (prerrequisito `#db-m02-l1` y `#db-m03-l1` enlazados).
- **Despachador y menú:** [js/proyectos-route.js](file:///d:/----/opt-auditoria-0f1b6c6/js/proyectos-route.js) y [js/app/nav.js](file:///d:/----/opt-auditoria-0f1b6c6/js/app/nav.js) (`núcleo JS = 119.8 KB / 120 KB`).
- **Pruebas:** [tools/test-proyecto-reservas-sqlite.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-proyecto-reservas-sqlite.mjs).

## Evidencia ejecutada

1. **Verificación real `sqlite3` en carpeta limpia (Python 3.12):** extracción de `reservas-sqlite.zip` → `python -m unittest discover -s tests -v`:
   - `main.py`: **`Ran 6 tests in 0.107s — OK`** (unicidad + `ocupado` + `COUNT(*) == 2`, `PRAGMA foreign_keys == 1` + `IntegrityError` directo, fechas inválidas, cancelación repetida, entrada con comillas `Ana O'Brien'; DROP TABLE reservas; --`, reapertura + rollback sin fila parcial).
   - `solucion_referencia.py`: **`Ran 6 tests in 0.109s — OK`**.
2. **Chromium real + worker Pyodide local:** `node tools/test-proyecto-reservas-sqlite.mjs` — **PASS** (sidebar, `#db-m02-l1`, aviso explícito de `vendor/pyodide/`, ZIP `200`, `Paso 1` explica restricción vs `SELECT` previo + prompt IA, `3/3` web `Pasó` + `sqlite3` `No ejecutado` → `No se pudo verificar`, parcial `PRAGMA foreign_keys = OFF` → `Por corregir` + enlace `paso-2`, sintaxis → `No se pudo verificar` + `4` en `No ejecutado`, cancelación conservando borrador, persistencia tras ir a `#db-m02-l1`, volver y recargar, `390 px / 20 px` sin overflow).
3. **Capturas:** [reservas-alcance-1280.png](file:///d:/----/opt-auditoria-0f1b6c6/test-results/proy-reservas-sqlite/reservas-alcance-1280.png) · [reservas-390.png](file:///d:/----/opt-auditoria-0f1b6c6/test-results/proy-reservas-sqlite/reservas-390.png).
