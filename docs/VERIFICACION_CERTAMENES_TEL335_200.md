# Verificación de lectura · 14 certámenes de Aplicación web (`200 %` zoom y `390 px`)

Verificación ejecutada en Chromium sobre los 14 certámenes de `tel335/data/evaluaciones.json` (`M01–M14`), en portada, selección de forma y **28 intentos activos** (`14 × Forma A + 14 × Forma B`).

## Cobertura y metodología

- **Móvil (`390×844`, `dpr=1`)**: comprobación de `documentElement.scrollWidth - innerWidth <= 1` y de tarjetas/fieldsets (`.tel335-card`, `.quiz-question`, `fieldset`, `.tel335-evidence`) sin `scrollWidth > clientWidth + 2`.
- **Zoom real 200 % (`640×360`, `dpr=2`)**: equivalente a `1280×720` con zoom del navegador al 200 %. Comprobación de documento, tarjetas/prosa y presencia del temporizador real (`\b\d{1,2}:\d{2}\b`).

## Resultados

- **Total evaluaciones:** `14`
- **Intentos verificados Forma A:** `14/14`
- **Intentos verificados Forma B:** `14/14`
- **Problemas de desbordamiento o reloj ausente:** **`0`**
- **Persistencia de orden mezclado y respuesta tras recarga:** verificada por separado en Encargo 09 (`d8eeae3`, orden `["b","c","a"]` idéntico y opción `"c"` preservada).
