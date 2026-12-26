# Informe de limpieza visual por componentes compartidos (Bloque 2)

Rama: `main` (sin push). Parte de `35b0727`. Cambio local ajeno preservado: `docs/AUDITORIA_M1_M12.md`.

## 1. Componente compartido más repetido y 2 clases revisadas por curso

| Curso | Componente compartido (alcance) | Clases revisadas (normal + larga) | Cambio aplicado (antes → después) | Acción real probada con teclado a `390 px` |
| --- | --- | --- | --- | --- |
| **Aplicación web** (`js/tel335-route.js`) | `renderLessonView` (56 clases) | `#tel335-m01-l1` (normal) y `#tel335-m11-l4` (más larga) | Eyebrow `M01 · De la idea al sistema · M01 · C1` → `M01 · De la idea al sistema · C1`. Retirado párrafo genérico duplicado `"Compara las alternativas del caso y explica qué evidencia usarías para decidir entre ellas."` bajo `<h3>` de análisis (conserva tabla, snippet y ejemplo guiado). | `#tel335-m11-l4`: `Enter` sobre paso 2 del stepper SVG → `aria-pressed="true"`. |
| **Optimización** (`js/optimizacion-templates.js`) | `renderLesson` (29 clases) | `#opt-o0-2` (con `semiplano.svg`) y `#opt-o9-2` (más larga, `5,219` chars) | Kicker de introducción `Clase O0-2 · Introducción` → `CLASE O0-2` (no repite `<h2>Introducción</h2>`). Kicker de cierre `Conclusión · O0-2` → `O0-2` (no repite `<h2>Resumen y cierre</h2>`). | `#opt-o9-2`: `Enter` sobre `<summary>` del primer desplegable → `open=true`. |
| **Inglés** (`css/ui-shell.css`, `ingles/js/lectura-glosas.js`) | `.stage-card` + `.reading-controls` (192 lecciones HTML de lectura) | `#ingles-a1-u1-l2` (normal) y `#ingles-c2-u4-l2` (más larga, `85.7 KB`) | Generalizado `#study-goal-root:empty` a `#study-goal-root:empty, .stage-card:empty { display: none; }` para ocultar cualquier tarjeta de etapa vacía. Verificado que `.reading-controls` se inserta justo antes de `.microtext-card` (junto al texto que modifica). | `#ingles-a1-u1-l2`: `Enter` sobre `#toggle-clean-reading-btn` → `aria-pressed="true"`. |
| **Python** (`css/ui-shell.css`) | `.tldr-box` + `.lesson-meta` (141/165 lecciones) | `#m0-leccion-2` (`13.2 KB`) y `#m2-leccion-1` (más larga, `23.6 KB`, con `<svg>`) | Regla compartida `#chapter-article .tldr-box:has(+ .lesson-meta) { display: none; }` verificada en ambas lecciones (sin tocar `content/mod-2/m2-leccion-1.html` ni su CRLF ajeno). | `#m2-leccion-1`: `Enter` sobre `.predict-box summary` → `open=true`. |

## 2. Decisiones sobre figuras en las clases revisadas

| Ruta | Figura | Decisión | Pregunta que responde / motivo |
| --- | --- | --- | --- |
| `#tel335-m01-l1` | SVG interactivo de flujo | **mantenida** | ¿Cómo se transforma la entrevista con contradicciones en requisitos y criterios de aceptación? Colocada junto a la alternativa textual y stepper. |
| `#tel335-m11-l4` | SVG interactivo de proceso | **mantenida** | ¿En qué secuencia se contiene, documenta y cierra un incidente sin exponer datos? Sin overflow a `390 px` (pista de scroll heredada del lote 2). |
| `#opt-o0-2` | `optimizacion/semiplano.svg` | **mantenida** | ¿Qué puntos del primer cuadrante cumplen la restricción de capacidad y cuáles quedan en la frontera o fuera? |
| `#m2-leccion-1` | SVG «Lista `pedidos` como arreglo dinámico de referencias» | **mantenida** | ¿Cómo apunta la variable `pedidos` a 4 casillas numeradas `0..3` y sus textos en memoria? Sin overflow a `390 px`. |
| `#opt-o9-2`, `#ingles-a1-u1-l2`, `#ingles-c2-u4-l2`, `#m0-leccion-2` | Sin figuras (`0`) | **sin cambios** | No requieren diagrama decorativo; el texto y controles interactivos cubren el objetivo. |

## 3. Verificación (`390 px`, teclado y presupuestos)

- Las **8 rutas** arrojaron `ov: false`, `tldrVis: false`, `emptyCards: 0` y **0 errores JS** en Chromium headless (`390×844`).
- `npm run stamp && npm run build:sw`: `sw.js` `v=ddd1124f68`.
- `npm run test:budget`: `shell=1441.7 KB / 1536 KB`, núcleo JS `119.7 KB / 120 KB`.
- `npm run test:sw`: **`1,498,733 bytes`** (≤ `1,500,000` bytes; redujo `74 bytes` frente a `35b0727`).
- `npm run test:stamp`, `npm run test:aplicacion-web`, `npm run test:optimizacion` y `npm run test:ui`: **OK**.
