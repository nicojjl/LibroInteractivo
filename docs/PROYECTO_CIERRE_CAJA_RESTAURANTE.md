# Proyecto guiado · Cierre de caja de un restaurante

**Base:** `52a0ea6` (`main`). **Ubicación:** `Python → Proyectos guiados → Básico (M0–M3)` (`#proy-cierre-caja`).

## Archivos creados / actualizados

- **Descargable liviano (`3.760 bytes`):** [cierre-caja-restaurante.zip](file:///d:/----/opt-auditoria-0f1b6c6/assets/proyectos/cierre-caja-restaurante.zip) generado desde [proyectos-guiados/cierre-caja-restaurante/](file:///d:/----/opt-auditoria-0f1b6c6/proyectos-guiados/cierre-caja-restaurante/README.md) (`README.md` con enlaces oficiales de Python y VS Code, `main.py`, `solucion_referencia.py`, `datos/ventas_demo.json`, `tests/test_cierre_caja.py`).
- **Vista interactiva (reutiliza `js/pyodide.js` sin duplicar runtime):** [js/proyecto-cierre-caja.js](file:///d:/----/opt-auditoria-0f1b6c6/js/proyecto-cierre-caja.js), [css/proyecto-guiado.css](file:///d:/----/opt-auditoria-0f1b6c6/css/proyecto-guiado.css), exportación de `PyBook.resetPyodideWorker` en [js/pyodide.js](file:///d:/----/opt-auditoria-0f1b6c6/js/pyodide.js).
- **Enrutamiento y menú:** [js/app/nav.js](file:///d:/----/opt-auditoria-0f1b6c6/js/app/nav.js), [js/loader.js](file:///d:/----/opt-auditoria-0f1b6c6/js/loader.js), [app.js](file:///d:/----/opt-auditoria-0f1b6c6/app.js) (presupuesto `núcleo JS = 120.0 KB / 120 KB`).
- **Pruebas:** [tools/test-proyecto-cierre-caja.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-proyecto-cierre-caja.mjs).

## Evidencia ejecutada

1. **Carpeta limpia (Python 3.12):** extracción de `cierre-caja-restaurante.zip` → `python main.py` produce `Cantidad: 4 / Total: 20000 / Promedio: 5000.00` (coincide con `solucion_referencia.py`) y `python -m unittest discover -s tests -v`: **`Ran 7 tests in 0.001s — OK`**.
2. **Chromium real + worker Pyodide local (`vendor/pyodide/`):**
   - Sidebar `Python → Proyectos guiados → Básico (M0–M3) → Cierre de caja de un restaurante` visible.
   - Enunciado y ejemplo público visibles sin abrir ayudas; ZIP `HTTP 200`.
   - **Solución correcta:** `Proyecto aprobado` (`7/7 Pasó`).
   - **Solución parcialmente correcta (`>` en vez de `>=`):** `Por corregir`, fallo `fallo 20000` con enlace directo a `paso-6`.
   - **Error de sintaxis:** `No se pudo verificar`, grupos restantes en `No ejecutado`.
   - **Ejecución cancelada (bucle infinito → `Cancelar`):** detiene worker y conserva borrador.
   - **Guardado al navegar/recargar:** borrador y paso activo (`paso-3`) restaurados tras ir a `#m3-leccion-1`, volver y recargar.
   - **Móvil `390 px` / texto ampliado (`20 px`):** tabla apilada sin recorte ni overflow horizontal (`0` errores reales).
3. **Capturas:** [cierre-caja-aprobado-1280.png](file:///d:/----/opt-auditoria-0f1b6c6/test-results/proy-cierre-caja/cierre-caja-aprobado-1280.png) · [cierre-caja-390.png](file:///d:/----/opt-auditoria-0f1b6c6/test-results/proy-cierre-caja/cierre-caja-390.png).
