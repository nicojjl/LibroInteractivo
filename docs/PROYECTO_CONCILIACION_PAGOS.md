# Proyecto guiado · Conciliación de pagos de un negocio

**Base:** `276ad17` (`main`). **Ubicación:** `Python → Proyectos guiados → Intermedio` (`#proy-conciliacion-pagos`).

## Archivos creados / actualizados

- **Descargable liviano (`6.664 bytes`):** [conciliacion-pagos.zip](file:///d:/----/opt-auditoria-0f1b6c6/assets/proyectos/conciliacion-pagos.zip) generado desde [proyectos-guiados/conciliacion-pagos/](file:///d:/----/opt-auditoria-0f1b6c6/proyectos-guiados/conciliacion-pagos/README.md) (`README.md` que enlaza a `#proy-cierre-caja`, `main.py`, `solucion_referencia.py`, `datos/ventas.csv`, `datos/pagos.csv`, `datos/informe_publico_esperado.json`, `datos/eval_ventas.csv`, `datos/eval_pagos.csv` y `tests/test_conciliacion.py`).
- **Vista interactiva:** [js/proyecto-conciliacion-pagos.js](file:///d:/----/opt-auditoria-0f1b6c6/js/proyecto-conciliacion-pagos.js) (reutiliza `js/pyodide.js` y `css/proyecto-guiado.css`).
- **Despachador y menú:** [js/proyectos-route.js](file:///d:/----/opt-auditoria-0f1b6c6/js/proyectos-route.js) y [js/app/nav.js](file:///d:/----/opt-auditoria-0f1b6c6/js/app/nav.js) (`núcleo JS = 119.7 KB / 120 KB`).
- **Pruebas:** [tools/test-proyecto-conciliacion-pagos.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-proyecto-conciliacion-pagos.mjs).

## Evidencia ejecutada

1. **Carpeta limpia (Python 3.12):** extracción de `conciliacion-pagos.zip` → `python -m unittest discover -s tests -v`:
   - `main.py`: **`Ran 6 tests in 0.013s — OK`**.
   - `solucion_referencia.py`: **`Ran 6 tests in 0.011s — OK`**.
2. **Chromium real + worker Pyodide local (`vendor/pyodide/`):**
   - `node tools/test-proyecto-conciliacion-pagos.mjs`: **PASS** (sidebar `Intermedio`, ejemplo `V01=-100` visible sin abrir ayudas, ZIP `HTTP 200`, `Paso 2` explica separar filas inválidas + prompt IA, `Ejecutar` muestra informe JSON con `V01` `-100` y duplicado `V04`, **`6/6 Pasó` → `Proyecto aprobado`**, parcial signo invertido `mv - mp` → **`Por corregir`** + enlace `paso-4`, sintaxis → **`No se pudo verificar`** + grupos restantes `No ejecutado`, cancelación conservando borrador, persistencia tras ir a `#m11-leccion-1`, volver y recargar, `390 px / 20 px` sin overflow, `0` errores reales).
3. **Capturas:** [conciliacion-aprobado-1280.png](file:///d:/----/opt-auditoria-0f1b6c6/test-results/proy-conciliacion-pagos/conciliacion-aprobado-1280.png) · [conciliacion-390.png](file:///d:/----/opt-auditoria-0f1b6c6/test-results/proy-conciliacion-pagos/conciliacion-390.png).
