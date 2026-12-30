# Proyecto guiado · Registro de órdenes de servicio técnico

**Base:** `56533ad` (`main`). **Ubicación:** `Python → Proyectos guiados → Básico alto (M7–M10)` (`#proy-ordenes-servicio`).

## Archivos creados / actualizados

- **Descargable liviano (`5.239 bytes`):** [ordenes-servicio.zip](file:///d:/----/opt-auditoria-0f1b6c6/assets/proyectos/ordenes-servicio.zip) generado desde [proyectos-guiados/ordenes-servicio/](file:///d:/----/opt-auditoria-0f1b6c6/proyectos-guiados/ordenes-servicio/README.md) (`README.md` que enlaza a la guía del primer proyecto `#proy-cierre-caja`, `main.py`, `solucion_referencia.py`, `datos/ordenes_tildes.json`, `datos/ordenes_danadas.json`, `tests/test_ordenes.py`).
- **Vista interactiva:** [js/proyecto-ordenes-servicio.js](file:///d:/----/opt-auditoria-0f1b6c6/js/proyecto-ordenes-servicio.js) (reutiliza `js/pyodide.js` y `css/proyecto-guiado.css`, restaura VFS determinista en cada verificación y usa `tempfile.TemporaryDirectory()`).
- **Despachador y menú:** [js/proyectos-route.js](file:///d:/----/opt-auditoria-0f1b6c6/js/proyectos-route.js) y [js/app/nav.js](file:///d:/----/opt-auditoria-0f1b6c6/js/app/nav.js) (`núcleo JS = 119.6 KB / 120 KB`).
- **Pruebas:** [tools/test-proyecto-ordenes-servicio.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-proyecto-ordenes-servicio.mjs).

## Evidencia ejecutada

1. **Carpeta limpia (Python 3.12):** extracción de `ordenes-servicio.zip`:
   - `python main.py`: imprime `O10 | Estación de soldadura | pendiente` y `O11 | Cámara térmica | cerrada`.
   - `python -m unittest discover -s tests -v`: `main.py` **`Ran 6 tests in 0.010s — OK`** · `solucion_referencia.py` **`Ran 6 tests in 0.015s — OK`** (incluye dos pruebas explícitas con `tempfile.TemporaryDirectory()`).
2. **Chromium real + worker Pyodide local (`vendor/pyodide/`):**
   - `node tools/test-proyecto-ordenes-servicio.mjs`: **PASS** (sidebar `Básico alto (M7–M10)`, formato JSON UTF-8 visible sin abrir ayudas, ZIP `HTTP 200`, `Paso 1` distingue `Orden` de lista JSON + prompt IA, `Ejecutar` con tildes UTF-8, **`6/6 Pasó` → `Proyecto aprobado`**, parcial que silencia `JSONDecodeError` → **`Por corregir`** + enlace `paso-5`, sintaxis → **`No se pudo verificar`** + grupos restantes `No ejecutado`, cancelación conservando borrador, persistencia tras ir a `#m9-leccion-1`, volver y recargar, `390 px / 20 px` sin overflow, `0` errores reales).
3. **Capturas:** [ordenes-aprobado-1280.png](file:///d:/----/opt-auditoria-0f1b6c6/test-results/proy-ordenes-servicio/ordenes-aprobado-1280.png) · [ordenes-390.png](file:///d:/----/opt-auditoria-0f1b6c6/test-results/proy-ordenes-servicio/ordenes-390.png).
