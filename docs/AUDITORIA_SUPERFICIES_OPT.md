# Auditoría de superficies de Optimización (Encargo 03)

Fecha: 2026-12-28 · Base: `ia/reconstruccion-notaclave` (`d5638b7`) · **58 rutas auditadas** en Chromium real (`1280×800` y `390×844`, tema `coal`).  
Datos crudos: `test-results/opt-redesign/audit-before.json`. Capturas base: `test-results/opt-redesign/before/`.

## 1. Inventario de rutas por renderizador

| Tipo | Cantidad | Rutas | Renderizador principal |
| --- | ---: | --- | --- |
| Portada / utilidades | 6 | `optimizacion-bienvenida`, `opt-o0-diagnostico`, `opt-glosario`, `opt-encargos`, `opt-caso-telematico`, `opt-certamen-final` | `js/optimizacion-route.js`, `js/optimizacion-o0.js`, `js/optimizacion-proyectos.js`, `js/optimizacion-certamen.js` |
| Clases (`O0–O12`) | 29 | `opt-o0-1..2`, `opt-o1-1..3`, `opt-o2-1..3`, `opt-o3-1..2`, `opt-o4-1..3`, `opt-o5-1..2`, `opt-o6-1..2`, `opt-o7-1..2`, `opt-o8-1..2`, `opt-o9-1..2`, `opt-o10-1..2`, `opt-o11-1..2`, `opt-o12-1..2` | `js/optimizacion-templates.js` + `js/optimizacion-o*.js` |
| Preparaciones / bancos | 13 | `opt-o0-prep` … `opt-o12-prep` | `js/optimizacion-prep.js` |
| Controles | 7 | `opt-c1` … `opt-c7` | `js/optimizacion-controles.js` |
| Proyectos | 3 | `opt-p1` … `opt-p3` | `js/optimizacion-proyectos.js` |
| **Total** | **58** | — | CSS compartido: `css/lecciones.css` + `css/widgets.css` |

## 2. Hallazgos reproducidos (síntoma → componente responsable → alcance)

| Ruta(s) | Síntoma medido | Componente / selector responsable | Origen |
| --- | --- | --- | --- |
| **Todas las 29 clases** (`opt-o0-1`…`opt-o12-2`) | **Enunciado de «Situación problema» sobredimensionado:** `26.4 px` frente a cuerpo de `16 px` (`1.65×`). | `css/lecciones.css:3050` — `.opt-question-prompt { font-size: clamp(1.2rem, 2.1vw, 1.65rem); }` | Componente compartido |
| **Todas las 29 clases** | **Franja oscura excesiva (`62 px`) entre «Error común» y «Resumen y cierre»** (y `41 px` entre todos los demás bloques). | `css/lecciones.css:2358` — `.opt-sections-flow { gap: 2.55rem; }` + márgenes de `.callout` / `.opt-block-resumen` | Componente compartido |
| **Animaciones (`pb-stepper` / `opt-stepper`)** | **Título de animación desproporcionado:** hasta `34.4 px` (`2.15rem`), mayor que `h2`. | `css/widgets.css:1172` — `.pb-stepper > h3 { font-size: clamp(1.5rem, 3.2vw, 2.15rem); }` | Componente compartido |
| **Figuras / lienzos (`opt-graph-canvas`)** | Altura mínima fija (`240 px`) aun cuando el SVG o el resumen es compacto. | `css/lecciones.css:2383` — `.opt-graph-canvas { min-height: 240px; }` | Componente compartido |
| **`opt-o1-1` (GPU/FPGA)** | Datos del caso (consumos, topes, cuota y aporte) presentados en un párrafo denso difícil de consultar. | `js/optimizacion-o1-1.js` — `preguntaInicial.context` | Contenido (piloto) |
| **`opt-o1-2`** (`390 px`) | **Overflow horizontal:** `scrollW=435 px` (`+45 px`). Tabla de traducción desborda su contenedor grid/flex. | `.opt-table-wrap` / `.opt-meta-card` (`min-width: 0` faltante en padres) | Componente compartido |
| **`opt-c3`, `opt-c4`, `opt-c5`, `opt-c6`, `opt-c7`** (`390 px`) | **Overflow horizontal:** `406 px`, `426 px`, `478 px`, `436 px`, `466 px`. Columnas `Puntaje`/`Acumulada` exceden `390 px`. | `css/lecciones.css` — falta `min-width: 0; max-width: 100%;` en contenedores de tablas de controles | Componente compartido |
| **`opt-p3`** (`390 px`) | **Overflow horizontal:** `413 px`. Etiqueta `.opt-tag` con `white-space: nowrap` en texto largo + tabla de rúbrica. | `css/lecciones.css:2335` — `.opt-tag { white-space: nowrap; }` + tabla | Componente compartido |
| **`opt-o1-1` (introducción piloto)** | 3 bloques densos de prosa sin glosario lateral interactivo, sin correspondencia interactiva relato→variables, sin constructor visual de restricción ni comparador de objetivo. | `js/optimizacion-templates.js` + `js/optimizacion-o1-1.js` | Piloto compartido + contenido |

## 3. Plan de corrección derivado

1. **Encargos 04, 06, 07, 08 (CSS compartido):** normalizar `.opt-question-prompt`, `.pb-stepper > h3`, `.opt-sections-flow` + márgenes/paddings de cierre, `.opt-graph-canvas`, `.opt-tag` y `min-width: 0` en contenedores para eliminar los 7 overflows a `390 px`.
2. **Encargo 05 (contenido GPU/FPGA):** tabla consultable recurso × tecnología en `opt-o1-1` (sin revelar modelo ni óptimo).
3. **Encargos 09–15 (piloto `opt-o1-1`):** estructura de libro por tramos, glosario lateral reutilizable (popover/panel en escritorio, inline en móvil), mapa relato→variables, constructor interactivo de restricción, comparador de objetivo, animaciones con diff de paso y recuperación activa.
4. **Encargo 16 (rollout `O0–O12`):** extender el patrón visual y las comprobaciones activas a las demás introducciones y repasos, preservando exactitud, enlaces y LaTeX.
5. **Encargos 17–19:** ajustar bloques de cierre, revisar ejercicios/controles/certámenes y cerrar la verificación visual completa (Papel, Claro, Oscuro, Noche; `390 px`, `1280 px`, `1.25×` y zoom `200 %`).
