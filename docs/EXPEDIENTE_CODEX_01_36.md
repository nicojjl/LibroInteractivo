# Expediente para revisión en solo lectura (Codex) · Encargos 01–36

- **Rama local:** `ia/reconstruccion-notaclave` (sin push ni merge a `main`).
- **Base de esta tanda:** `d5638b7` (precedida por los 24 commits de la tanda anterior).
- **Cambios locales ajenos preservados fuera de todos los commits:** `css/ui-shell.css`, `docs/AUDITORIA_M1_M12.md`, `index.html`, `js/ui-shell.js`, `robots.txt`, `sw.js`, `tools/test-ui-shell.mjs`.

## 1. Índice de commits (1 commit por cambio verificable)

| Enc. | SHA | Ruta de reproducción | Resumen |
| --- | --- | --- | --- |
| 01 | *(ajeno preservado)* | `#portada` → Personalizar | `#ui-hide-github` oculta `#github-link`, mantiene «Repositorio GitHub», conserva foco/Escape y persiste tras recarga (`test-ui-shell.mjs` OK) |
| 02 | *(verificado sin cambios)* | `#opt-o1-1` → `#opt-o1-2` → `#opt-o1-3`, `#m2-leccion-1` → `#next-chapter` | `scrollY` reinicia a `0` al cambiar por temario/Continuar; salto directo a sección llega a `top=116` |
| 03 | `9fb6214` | [AUDITORIA_SUPERFICIES_OPT.md](AUDITORIA_SUPERFICIES_OPT.md) | Auditoría de las **58 rutas** de Optimización (7 overflows a `390 px`, `gap=62 px`, `promptFs=26.4 px`) |
| 04 | `b9174db` | `#opt-o1-1` | Jerarquía de «Situación problema» (`26.4 px → 16 px`, variables inline `nowrap`) |
| 05 | `2845d14` | `#opt-o1-1` | Tabla GPU/FPGA consultable (recurso × tecnología, sin revelar modelo ni óptimo, tarjetas en móvil) |
| 06 | `3c7ca0b` | `#opt-o1-1`, `#opt-o3-1` | Tipografía de animaciones (`.pb-stepper > h3` `34.4 px → 17.9 px`) |
| 07 | `418d31f` | `#opt-c3..c7`, `#opt-p3` | Espaciado unificado (`gap: 1.25rem`, `62 px → 20 px`), `min-width: 0` y wrap en `.opt-tag` |
| 08 | `d5a9237` | `#opt-o0-2`, `#opt-o2-1` | Figuras/animaciones alineadas al ancho útil (sin `min-height: 240px`) |
| 09 | `c4f849b` | `#opt-o1-1` | Introducción piloto en 3 tramos de libro y ancho completo por defecto |
| 10 | `e3eafc2` | `#opt-o1-1` | Glosario lateral en escritorio (`687→401→687 px`) e inline en `390 px`, `Escape` devuelve foco |
| 11 | `0c6cc04` | `#opt-o1-1` | Mapa interactivo relato → decisiones/datos/unidades + comprobación + alternativa textual |
| 12 | `6bbcde6` | `#opt-o1-1` | Constructor interactivo de restricción energética (interior, borde, excedido, barra y LaTeX) |
| 13 | `34a30a6` | `#opt-o1-1` | Comparador de objetivo (Plan A/B factibles vs Plan C infactible) + transferencia CPU/RAM |
| 14 | `1a5d049` | `#opt-o1-1`, `#opt-o3-1` | `stepper.js`: caja «Cambio respecto al paso anterior» |
| 15 | `a17a42c` | `#opt-o1-1` | Recuperación activa con pista y pauta separadas (`mountRetrieval`) |
| 16 | `96c02f2` | `#opt-o0-1..#opt-o12-2`, `#opt-o1-2` | Recuperación activa específica en las 28 clases restantes + fix `math` inline `opt-o1-2` (`435→390 px`) |
| 17 | `bebb722` | `#opt-o1-1` | `.opt-closing-pair` agrupa «Problema nuevo» y «Error común» sobre «Resumen y cierre» |
| 18 | `49ac560` | `#opt-c1..c7`, `#opt-certamen-final` | Tipografía, foco `:focus-within` y remontaje `optMath` al cambiar forma/vista |
| 19 | `1da0a85` | [CIERRE_VISUAL_OPT_01_19.md](CIERRE_VISUAL_OPT_01_19.md) | Pasada visual 58 rutas (`0` overflows, `0` errores JS) y botón «Cerrar» móvil en 1 línea (`44 px`) |
| 20–21 | `0ae5130` | `#tel335-m01-l2` | Reproducción (`512/310` y `463/310` en `<pre>`) y fix del renderizador de evidencia (prosa sin scroll lateral) |
| 22 | `7348fa1` | `#tel335-m01-l2` | Métricas (`409`, `p95 < 400 ms`, `50 req/s`, `>= 44 px`) destacadas en `tabular-nums` |
| 23 | `c12095a` | [AUDITORIA_EVIDENCIA_TEL335.md](AUDITORIA_EVIDENCIA_TEL335.md) | Barrido 56 clases TEL-335: `PAGE_OV=0`, `CARD_OV=0`, 10 `<pre>` de código real documentados |
| 24 | `a02351a` | [INVENTARIO_TIEMPOS_VISIBLES.md](INVENTARIO_TIEMPOS_VISIBLES.md) | Inventario tiempos editoriales vs temporizadores y datos funcionales |
| 25 | `d44436f` | `#tel335-bienvenida`, `#tel335-m01-l1` | Retirados minutos editoriales y «Estudio activo» de Aplicación web (certamen `90 min` conservado) |
| 26 | `84fe6df` | `#db-m01-l1`, `#ia-m01-l1`, `#redes-m01-l1` | Retiradas duraciones editoriales en BD, IA y Redes |
| 27 | `956187c` | [INVENTARIO_LAB_DB.md](INVENTARIO_LAB_DB.md) | Inventario completo de referencias y contenido reutilizable de `#db-laboratorio` |
| 28 | `fc6a65e` | `#db-laboratorio`, `#db-bienvenida` | Retiro de `#db-laboratorio` con aviso útil, preservando progreso, intentos y SQLite de Anki |
| 29 | `196b572` | `db/data/ejercicios-recuperados.json` | 3 ejercicios recuperados (JOIN/NULL, agregados 1:N, transacciones) verificados en SQLite real (2 datasets borde) |
| 30 | `6085bcf` | `#db-m01-l2`, `#db-m02-l1`, `#db-m02-l2` | Modelado, cardinalidades, claves candidatas, invariantes y filas válidas/rechazadas |
| 31 | `9178484` | `#db-m04-l2`, `#db-m05-l2` | JOIN antes/después, `NULL`, fan-out `1:N`, `WHERE` vs `HAVING`, `WITH` y cliente sin pedidos |
| 32 | `57fc4f1` | `#db-m07-l2` | Álgebra relacional ↔ SQL, unión sin pérdida, preservación de DFs y caso BCNF vs 3FN |
| 33 | `a2544f2` | `#db-m08-l2`, `#db-m09-l2` | Concurrencia (2 sesiones ejecutado vs simulado) e índices con contraejemplos (`LOWER`, `LIKE '%…'`) |
| 34 | `d8f800a` | `db/data/exams.json` | Rúbrica de crédito parcial (`0/50/100`), equivalencias aceptadas y enunciados autónomos en los 11 exámenes |
| 35 | `245d9b3` | [DISENO_LAB_DB_FUTURO.md](DISENO_LAB_DB_FUTURO.md) | Especificación del futuro laboratorio BD (sin implementar ni reactivar ruta) |
| 36 | *(este commit)* | Este documento | Expediente consolidado para revisión de Codex en solo lectura |

## 2. Capturas de referencia (no versionadas, en `test-results/opt-redesign/`)

1. **Configuración de GitHub:** `after/github-config-desktop.png`
2. **Planteamiento GPU/FPGA (`opt-o1-1`):** `before/opt-o1-1-{desktop,mobile}-coal.png` vs `after/opt-o1-1-{desktop,mobile}-coal.png`
3. **Separación entre bloques / cierre y exámenes:** `before/{opt-o0-2,opt-o3-1,opt-o9-2,opt-o1-prep,opt-certamen-final}-{desktop,mobile}-coal.png` vs `after/…`
4. **Introducción con glosario abierto (`opt-o1-1`):** `after/opt-o1-1-glossary-{desktop,mobile}-coal.png`
5. **Tarjeta de evidencia web (`#tel335-m01-l2`):** `before/tel335-m01-l2-evidence-{desktop,mobile}.png` vs `after/tel335-m01-l2-evidence-{desktop,mobile}.png`

## 3. Verificaciones ejecutadas (12/12 en verde, `exit 0`)

- `npm run test:css` (`6` parciales sincronizados en `styles.css`, `144.1 KB`)
- `npm run test:budget` (`shell=907.8 KB / 1536 KB`, núcleo JS `119.8 KB / 120 KB`)
- `npm run test:a11y` (`test-a11y-static` + `test-html-sinks`: `172` escrituras, `61` revisadas)
- `npm run test:contrast` (WCAG 2.2 AA en `paper`, `light`, `coal`, `ayu`)
- `npm run check:links` (`165` capítulos, `0` enlaces rotos; `43` términos glosario)
- `npm run test:anim` (`48` animaciones, carga diferida)
- `node tools/test-ui-shell.mjs` (OK, `0` errores)
- `node tools/test-db.mjs --unit` (`3` escenarios, `11` exámenes SQLite real)
- `node tools/test-db-profundizacion.mjs` (`SCAN` → `SEARCH USING INDEX`)
- `node tools/test-db-recuperados.mjs` (JOIN/NULL, agregados 1:N, CHECK/ROLLBACK/COMMIT)
- `npm run test:redes:unit` (`8` módulos, `32` clases, `26` guías)
- `npm run test:aplicacion-web` (`56` clases, `14` certámenes, sesgo bajo umbral `<40%`)
- `npm run test:optimizacion` (`24` fases completas, ejecutado en commit `49ac560`)

## 4. Comprobado vs. pendiente

- **Comprobado:** las 58 rutas de Optimización (`0` overflows, `0` errores JS), las 56 clases de Aplicación web (`0` overflows de página y `0` en tarjetas de evidencia), retiro y redirección de `#db-laboratorio` sin afectar Anki, SQL real en `db/data/ejercicios-recuperados.json` y `db/data/profundizacion-lab.json`.
- **Pendiente honesto:**
  1. Al integrar en `main` junto con el arreglo local de `#github-link`, ejecutar `npm run stamp && npm run build:sw` para actualizar `?v=` de `styles.css` en `index.html` y `sw.js`.
  2. La captura de Optimización con `localStorage.setItem("pybook-theme", "coal")` mostró tema **Papel** porque el selector del libro lee otra clave; los 4 temas se validaron por `npm run test:contrast` y sin overflow en `opt-o1-1`.
  3. Queda pendiente la revisión estática/reproducción de los 14 certámenes de Aplicación web en `evaluaciones.json` (solo se barrieron automáticamente las 56 clases) y la decisión futura sobre implementar el diseño de `DISENO_LAB_DB_FUTURO.md`.
  4. `tools/test-db-wasm.mjs` y `tools/bench-baseline.mjs` aún contienen pruebas del antiguo `#db-laboratorio` activo; no se alteraron para preservar las referencias históricas hasta definir el nuevo laboratorio.
