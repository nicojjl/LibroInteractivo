# Verificación de lectura · 14 certámenes de Aplicación web (`200 %` zoom y `390 px`)

Verificación ejecutada en Chromium sobre los 14 certámenes de `tel335/data/evaluaciones.json` (`M01–M14`).

## 1. Cobertura automatizada (viewport estrecho y equivalente)

- **Móvil (`390×844`, `dpr=1`)**: `0` desbordamientos de documento ni de tarjetas (`.tel335-card`, `.quiz-question`, `fieldset`, `.tel335-evidence`).
- **Viewport equivalente a 200 % (`640×360`, `dpr=2`, **28 intentos**: `14 × Forma A + 14 × Forma B`)**: `0` desbordamientos y temporizador real visible en todos los intentos.

## 2. Zoom efectivo al 200 % en Chromium headless (limitación documentada)

- `Emulation.setPageScaleFactor({ pageScaleFactor: 2 })` sobre `tel335-m01-certamen`, `tel335-m05-certamen` y `tel335-m14-certamen` reportó `visualViewport.scale = 1` (`docOv = 0`, `badCards = 0`): **no aplica el reflow de `Ctrl + +`**.
- `document.documentElement.style.zoom = "2"` (a `1280×720`) reportó **`badCards = 0`** (la prosa y consignas envuelven bien), pero **`docOv = 87 px`** en `M01`, `M05` y `M14` (desbordamiento global fuera de las tarjetas).

## 3. Procedimiento manual pendiente para zoom real de navegador

1. Abrir Chrome/Edge en escritorio (`1280×720`) con ventana normal (sin DevTools docked).
2. Visitar `#tel335-m01-certamen`, `#tel335-m05-certamen` y `#tel335-m14-certamen` (portada, Forma A y Forma B iniciadas).
3. Aplicar zoom real del navegador con `Ctrl + +` hasta **200 %**.
4. Confirmar que no aparece barra horizontal en el documento (`scrollWidth <= innerWidth`) y que el reloj, opciones y consignas se leen sin recortes.
