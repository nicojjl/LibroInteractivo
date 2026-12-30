# Proyecto guiado · Inventario de una tienda

**Base:** `7495668` (`main`). **Ubicación:** `Python → Proyectos guiados → Básico (M4–M6)` (`#proy-inventario-tienda`).

## Archivos creados / actualizados

- **Descargable liviano (`4.756 bytes`):** [inventario-tienda.zip](file:///d:/----/opt-auditoria-0f1b6c6/assets/proyectos/inventario-tienda.zip) generado desde [proyectos-guiados/inventario-tienda/](file:///d:/----/opt-auditoria-0f1b6c6/proyectos-guiados/inventario-tienda/README.md) (`README.md` que enlaza a la guía oficial del primer proyecto `#proy-cierre-caja`, `main.py`, `solucion_referencia.py`, `datos/inventario_demo.json`, `tests/test_inventario.py`).
- **Despachador reutilizable de proyectos (sin crecer núcleo JS):** [js/proyectos-route.js](file:///d:/----/opt-auditoria-0f1b6c6/js/proyectos-route.js), [js/proyecto-cierre-caja.js](file:///d:/----/opt-auditoria-0f1b6c6/js/proyecto-cierre-caja.js) (`_renderProyectoCierreCaja`).
- **Vista interactiva:** [js/proyecto-inventario-tienda.js](file:///d:/----/opt-auditoria-0f1b6c6/js/proyecto-inventario-tienda.js) (reutiliza `js/pyodide.js` y `css/proyecto-guiado.css`, añade campo `#proy-stdin` de entradas de menú, entregables persistentes y variante final).
- **Enrutamiento y menú:** [js/loader.js](file:///d:/----/opt-auditoria-0f1b6c6/js/loader.js) y [js/app/nav.js](file:///d:/----/opt-auditoria-0f1b6c6/js/app/nav.js) (compactado para bajar `núcleo JS` a **`119.5 KB / 120 KB`**, `546 bytes` libres).
- **Pruebas:** [tools/test-proyecto-inventario-tienda.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-proyecto-inventario-tienda.mjs).

## Evidencia ejecutada

1. **Carpeta limpia (Python 3.12):** extracción de `inventario-tienda.zip` → `python -m unittest discover -s tests -v`:
   - `main.py`: **`Ran 8 tests in 0.233s — OK`**.
   - `solucion_referencia.py` (copiado sobre `main.py`): **`Ran 8 tests in 0.244s — OK`**.
2. **Chromium real + worker Pyodide local (`vendor/pyodide/`):**
   - `node tools/test-proyecto-inventario-tienda.mjs`: **PASS** (transición `#proy-cierre-caja` → `#proy-inventario-tienda`, sidebar `Básico (M4–M6)`, ZIP `HTTP 200`, teclado `Enter` en `paso-4`, `Ver pista`/`Ver respuesta`/prompt IA, `Ejecutar` con `#proy-stdin`, `8/8 Pasó` → `Proyecto aprobado`, parcial `cantidad >= stock_actual` → `Por corregir` + enlace `paso-4`, error de sintaxis → `No se pudo verificar` + `>= 7` en `No ejecutado`, cancelación de bucle infinito conservando borrador, persistencia de borrador/stdin/entregables/predicción/paso tras ir a `#m5-leccion-1`, volver y recargar, `390 px / 20 px` sin overflow, `0` errores reales).
   - `node tools/test-proyecto-cierre-caja.mjs`: **PASS** (regresión completa OK).
3. **Capturas:** [inventario-aprobado-1280.png](file:///d:/----/opt-auditoria-0f1b6c6/test-results/proy-inventario-tienda/inventario-aprobado-1280.png) · [inventario-390.png](file:///d:/----/opt-auditoria-0f1b6c6/test-results/proy-inventario-tienda/inventario-390.png).
