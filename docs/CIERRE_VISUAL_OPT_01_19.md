# Cierre de revisión visual y pedagógica de Optimización (Encargos 01–19)

Rama local: **`ia/reconstruccion-notaclave`** (desde `d5638b7`). Sin push ni merge.  
Archivos preexistentes ajenos preservados fuera de todos los commits: `css/ui-shell.css`, `docs/AUDITORIA_M1_M12.md`, `index.html`, `js/ui-shell.js`, `robots.txt`, `sw.js`, `tools/test-ui-shell.mjs`.

## 1. Métricas antes vs. después (58 rutas en Chromium real)

| Métrica | Antes (Encargo 03) | Después (Encargo 19) |
| --- | ---: | ---: |
| Rutas auditadas | 58 | **58** |
| Overflow horizontal en escritorio (`1280×800`) | 0 | **0** |
| Overflow horizontal en móvil (`390×844`) | **7** (`opt-o1-2`, `opt-c3..c7`, `opt-p3`) | **0** |
| Separación máxima entre bloques (`MAX_GAP`) | **62 px** (`errorComun→resumen`) | **20 px** (`1.25rem`) |
| Tamaño de `.opt-question-prompt` | **26.4 px** | **16 px** (escala de cuerpo) |
| Tamaño máximo de `.pb-stepper > h3` | **34.4 px** (`2.15rem`) | **17.9 px** |
| Errores JS en consola (`pageerror`) | — | **0** |
| Temas `paper`, `light`, `coal`, `ayu` (`opt-o1-1`) | — | **0 overflows** |
| Zoom `200 %` (`640×400` @2×) + lectura `1.25×` | — | **`scrollW=640 / innerW=640`, 0 overflow** |

## 2. Registro de encargos (01–19)

| Enc. | Resultado / SHA | Evidencia principal |
| --- | --- | --- |
| 01 | Verificado (arreglo local preservado) | `#ui-hide-github` oculta `#github-link`, conserva «Repositorio GitHub» en panel, retiene foco para `Escape`, persiste al recargar en escritorio y móvil; `test-ui-shell.mjs` OK |
| 02 | Verificado (sin cambios de código) | `opt-o1-1` (`y=6264`) → TOC `opt-o1-2` (`y=0`); `opt-o1-2` (`y=5840`) → «Continuar» `opt-o1-3` (`y=0`); Python `m2-leccion-1` (`y=4408`) → `#next-chapter` (`y=0`); salto directo `sec-m2-leccion-1-6` (`y=5878, top=116`) |
| 03 | `9fb6214` | [AUDITORIA_SUPERFICIES_OPT.md](AUDITORIA_SUPERFICIES_OPT.md) — 58 rutas, 7 overflows a `390 px`, gap `62 px`, prompt `26.4 px` |
| 04 | `b9174db` | `.opt-question-prompt` normalizado (`26.4 px` → `16 px`), `white-space: nowrap` en variables inline |
| 05 | `2845d14` | Tabla GPU/FPGA en `opt-o1-1` (recurso × tecnología, sin revelar modelo ni óptimo, tarjetas en móvil) |
| 06 | `3c7ca0b` | `.pb-stepper > h3` (`34.4 px` → `17.9 px`), paneles y estados de animación normalizados |
| 07 | `418d31f` | `.opt-sections-flow` `gap: 1.25rem` (`62 px` → `20 px`), `min-width: 0` y wrap en `.opt-tag` (elimina 6/7 overflows) |
| 08 | `d5a9237` | `.opt-graph-canvas` sin `min-height: 240px`, alineación de SVGs y tablas al ancho útil |
| 09 | `c4f849b` | Introducción piloto `opt-o1-1` en 3 tramos con pregunta guía, idea clave y ancho completo por defecto |
| 10 | `e3eafc2` | Glosario lateral en escritorio (`687 px → 401 px → 687 px`) e inline en `390 px`, `Escape` devuelve foco, todas las repeticiones activas |
| 11 | `0c6cc04` | Mapa interactivo relato → decisiones/datos/unidades + comprobación + alternativa textual en `opt-o1-1` |
| 12 | `6bbcde6` | Constructor interactivo de restricción energética (interior, borde, excedido, barra y LaTeX) en `opt-o1-1` |
| 13 | `34a30a6` | Comparador de objetivo (Plan A/B factibles vs Plan C infactible) + transferencia CPU/RAM en `opt-o1-1` |
| 14 | `1a5d049` | `stepper.js`: caja `Cambio respecto al paso anterior` en componente compartido y `opt-o1-1` (`test:anim` OK: 48 animaciones) |
| 15 | `a17a42c` | Recuperación activa con pista y pauta separadas en `opt-o1-1` y motor compartido `mountRetrieval` |
| 16 | `96c02f2` | Recuperación activa específica por tema en las **28 clases restantes `O0–O12`** + fix de `math` inline en `opt-o1-2` (elimina último overflow `435 px → 390 px`) |
| 17 | `bebb722` | `.opt-closing-pair` agrupa «Problema nuevo» y «Error común» sobre «Resumen y cierre» sin franjas oscuras |
| 18 | `49ac560` | Tipografía, espaciado y `:focus-within` en ejercicios/controles/certámenes + remontaje de `optMath` al cambiar vista/forma |
| 19 | *(este commit)* | Pasada visual completa en 58 rutas (`0` overflows, `0` errores JS), 4 temas, `1.25×` y zoom `200 %` |

## 3. Capturas antes / después (no versionadas, en `test-results/opt-redesign/`)

Pares en tema `coal` (`before/` vs `after/`):
- `opt-o1-1-desktop-coal.png`, `opt-o1-1-mobile-coal.png`
- `opt-o0-2-desktop-coal.png`, `opt-o0-2-mobile-coal.png`
- `opt-o3-1-desktop-coal.png`, `opt-o3-1-mobile-coal.png`
- `opt-o9-2-desktop-coal.png`, `opt-o9-2-mobile-coal.png`
- `opt-o1-prep-desktop-coal.png`, `opt-o1-prep-mobile-coal.png`
- `opt-certamen-final-desktop-coal.png`, `opt-certamen-final-mobile-coal.png`
- Extra glosario abierto (`after/`): `opt-o1-1-glossary-desktop-coal.png`, `opt-o1-1-glossary-mobile-coal.png`

## 4. Notas y pendientes honestos

- `index.html` y `sw.js` conservan los cambios locales previos del usuario (arreglo `#github-link`); al integrar esta rama convendrá ejecutar `npm run stamp && npm run build:sw` en el commit de integración para actualizar el `?v=` de `styles.css`.
- La verificación de las 58 rutas se realizó en modo estático `coal`; los 4 temas, `1.25×` y zoom `200 %` se verificaron sobre `opt-o1-1`.
- El arreglo local del **Encargo 01** (`#github-link`) no fue commiteado en esta rama para preservar el trabajo ajeno tal como fue solicitado.
