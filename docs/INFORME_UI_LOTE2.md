# Informe de UI · Lote 2 (desde `e5a6568`)

Rama de trabajo: `main` (sin ramas nuevas, sin push).  
Cambio local ajeno preservado fuera de commits: `docs/AUDITORIA_M1_M12.md`.

## 1. Estado por encargo

| Encargo | Estado | Rutas | Cambio concreto | Sustento / prueba |
| --- | --- | --- | --- | --- |
| 1. Cuatro recorridos reales + portada de Aplicación web | **implementado** | `#tel335-bienvenida`, `#tel335-m02-l1`, `#ingles-a1-u1-l1`, `#opt-o0-1`, `#m0-leccion-1` | Portada con 14 módulos agrupados, botones `Expandir todos` / `Contraer todos`, acción principal dinámica (`Comenzar` → `Retomar`), reducción de 4→2 acciones hero, topbar en 1 fila con truncado en escritorio, eliminación de tarjeta vacía `#study-goal-root:empty`, eliminación de badge duplicado `Repaso previo`, y ocultación del `tldr-box` duplicado sobre `lesson-meta`. | Commit `325d9d1`; capturas antes/después en `test-results/ui-lote2/`; `npm run test:ui` OK (`test-ui-lote2.mjs`). |
| 2. Criterio de figuras y legibilidad a 390 px | **implementado** | Mismas 5 rutas | Revisión explícita de cada figura SVG/visualización en las rutas editadas, ajuste de ancho mínimo del diagrama DNS en móvil (`560 px`) y pista visual de desplazamiento horizontal en `≤ 720 px`. | Detalle en sección 2; `after-tel335-m02-l1-390.png`; `overflow: false` y `mobileOverflow: false` en las 5 rutas. |
| 3. Certamen + Anki/dictado en Chromium + `npm run test:ui` | **implementado** | `#tel335-m01-certamen`, `#ingles-anki` | Nuevo script `tools/test-ui-lote2.mjs` integrado en `package.json` (`test:ui`) junto a `test-ui-shell.mjs` y `test-ui-regressions.mjs`, preservando las pruebas previas. Verifica iniciar → responder → recargar → reanudar → entregar en certamen; revelar/calificar tarjeta en Anki; y reproducir, repetir y velocidad `0.75×/1×` en dictado (2 llamadas TTS verificadas con doble de prueba). | Commit `38e4761`; `npm run test:ui` OK (0 errores JS). |
| 4. Motor Rust/WASM (`redes-rust-wasm`, encargo 03+) | **pendiente** (bloqueado por entorno) | `rust/redes-wasm` | No se implementaron cambios ni se adaptaron certámenes. Verificación en este host Windows confirmó ausencia de toolchain Rust (`rustc=MISSING`, `cargo=MISSING`, `wasm-pack=MISSING`, `rustup=MISSING`). No se ejecutaron `cargo test` ni compilaciones `.wasm` locales. | Requiere instalar Rust + `wasm-pack` en el host para avanzar al hito: crear y cablear 2 equipos en navegador, ejecutar ARP/ICMP y demostrar ejecución en WASM. |

## 2. Decisiones sobre figuras y diagramas por ruta editada

| Ruta | Figuras presentes (`<img>` / `<svg>`) | Decisión | Motivo y lectura a 390 px |
| --- | --- | --- | --- |
| `#tel335-bienvenida` | 0 / 0 | **mantenida sin figuras** | Portada orientada a elegir módulo o retomar clase; agregar gráficos decorativos duplicaría el mapa de módulos. Sin overflow a 390 px. |
| `#tel335-m02-l1` | 0 / 1 (secuencia DNS de 5 pasos) | **cambiada** | Responde «¿cómo se resuelve un nombre y dónde actúa el TTL?». Se conserva el SVG interactivo y se añade pista visible solo en `≤ 720 px` (`Desliza el diagrama horizontalmente para ver todos los pasos →`) bajando `min-width` de `680 px` a `560 px` para mantener etiquetas legibles sin achicar el texto ni causar overflow de página. |
| `#ingles-a1-u1-l1` | 0 / 0 | **mantenida (se retiró contenedor vacío)** | No tiene figuras decorativas; se retiró visualmente el recuadro vacío `#study-goal-root:empty` que interrumpía la lectura antes del calentamiento Leitner. Legible a 390 px. |
| `#opt-o0-1` | 0 / 0 (stepper y tablas HTML/CSS interactivas) | **mantenida (se retiró badge duplicado)** | Las visualizaciones interactivas del stepper explican eliminación/pivoteo sin relleno. Se eliminó el segundo badge idéntico `Repaso previo` en `js/optimizacion-templates.js`. Legible a 390 px. |
| `#m0-leccion-1` | 0 / 0 | **mantenida (se ocultó callout redundante)** | Se ocultó `.tldr-box:has(+ .lesson-meta)` en `css/ui-shell.css` porque repetía el encabezado y los objetivos situados inmediatamente debajo, sin alterar `content/mod-0/m0-leccion-1.html` (evita tocar el CRLF ajeno en `content/mod-2/m2-leccion-1.html`). Legible a 390 px. |

## 3. Separación estricta: vistas editadas, acciones probadas y vistas solo abiertas

- **Vistas editadas en este lote (`325d9d1`):**
  - `#tel335-bienvenida` (`js/tel335-route.js`, `css/ui-shell.css`)
  - `#tel335-m02-l1` (`js/tel335-route.js`, `css/ui-shell.css`)
  - `#ingles-a1-u1-l1` (`css/ui-shell.css` vía `#study-goal-root:empty`)
  - `#opt-o0-1` (`js/optimizacion-templates.js`, regla general para lecciones sin `officialIds`)
  - `#m0-leccion-1` (`css/ui-shell.css` vía `.tldr-box:has(+ .lesson-meta)`)
  - Artefactos de caché actualizados: `index.html`, `sw.js` (`v=02397a4421`).
- **Acciones probadas en Chromium (`tools/test-ui-lote2.mjs`, `38e4761`):**
  - `#tel335-bienvenida`: conteo de 14 módulos agrupados, `Expandir todos` / `Contraer todos`, transición de `Comenzar M01 · C1` → `Retomar M01 · C2` tras completar `#tel335-m01-l1`.
  - `#tel335-m02-l1`: topbar de 1 fila en `1280 px`, 2 chips en encabezado, selección de paso 2 en stepper DNS, respuesta en quiz con feedback textual `✓`/`✗`, pista de scroll visible y sin overflow en `390 px`.
  - `#ingles-a1-u1-l1`: `#study-goal-root` con altura `0 px`, botón `#toggle-clean-reading-btn` y apertura de glosa `.gloss-btn`.
  - `#opt-o0-1`: un solo badge `Repaso previo`, clic en `Observar` / stepper y comprobación `#o01-check-btn`.
  - `#m0-leccion-1`: `.tldr-box` oculto junto a `.lesson-meta`, apertura de `.predict-box` y botón completar lección.
  - `#tel335-m01-certamen`: iniciar (`#t35-start-exam`), verificar reloj `MM:SS`, responder opción radio, recargar página, verificar `Reanudar certamen` y conservación del borrador, entregar (`#t35-submit-exam`) y confirmar marca `✓`/`✗` y `1/3 intentos`.
  - `#ingles-anki`: abrir `deck:a1-vocab-100`, revelar (`#anki-reveal-btn`), calificar (`.anki-rate-btn[data-rate="3"]`), volver a mazos, abrir `deck:a1-listening-40`, alternar `#anki-listen-slow` (`0.75×`/`1×`), pulsar `#anki-listen-play` y `#anki-listen-replay` (2 llamadas TTS verificadas con doble de prueba).
- **Vistas que solo se abrieron (sin edición ni aserción de interacción profunda en este lote):**
  - En `tools/test-ui-regressions.mjs` (verificación transversal de render/overflow en escritorio `1280 px`, móvil `390 px`, zoom `200 %` y 4 temas): las 7 rutas de humo (`portada`, lecciones representativas de los 5 cursos, Anki y Redes).

## 4. Capturas antes / después

Generadas con `node tools/capture-ui-lote2.mjs` y `node tools/capture-ui-lote2.mjs --after` en `test-results/ui-lote2/` (archivos locales no versionados):
- `before-tel335-bienvenida-{1280,390}.png` / `after-tel335-bienvenida-{1280,390}.png`
- `before-tel335-m02-l1-{1280,390}.png` / `after-tel335-m02-l1-{1280,390}.png`
- `before-ingles-a1-u1-l1-{1280,390}.png` / `after-ingles-a1-u1-l1-{1280,390}.png`
- `before-opt-o0-1-{1280,390}.png` / `after-opt-o0-1-{1280,390}.png`
- `before-m0-leccion-1-{1280,390}.png` / `after-m0-leccion-1-{1280,390}.png`

## 5. Resultados de verificación

| Comando | Resultado | Notas |
| --- | --- | --- |
| `npm run stamp && npm run build:sw` | ✅ OK | `sw.js` `v=02397a4421` (`shell=73`, `ingles=431`, `data=150`). |
| `npm run test:budget` | ✅ OK | `shell=1441.8 KB / 1536 KB`, núcleo JS `119.7 KB / 120 KB`. |
| `npm run test:sw` | ✅ OK | `1,498,807 bytes` (≤ `1,500,000` bytes). |
| `npm run test:stamp` | ✅ OK | 20 referencias en `index.html` y 150 en `assetHashes`. |
| `npm run test:aplicacion-web` | ✅ OK | 14 módulos, 56 clases, 14 certámenes A/B y chequeo de sesgo. |
| `npm run test:optimizacion` | ✅ OK | Fases y plantillas verificadas. |
| `npm run test:ui` | ✅ OK | `test-ui-shell`, `test-ui-regressions` (7 rutas 1280/390, `openBookMs=185`, `openLessonMs=76`) y `test-ui-lote2` (7 recorridos + móvil 390 px, 0 errores JS). Conectada al job `browser` de `.github/workflows/validate.yml` (`+15.2 s` medidos en local). |
| `npm run test:a11y` | ✅ OK | `165` capítulos y `172` escrituras HTML (`61` propias) revisadas. |
| `npm run test:xss` | ✅ OK | Saneamiento XSS verificado. |
| `npm run check:links` | ✅ OK | `165` capítulos y `43` términos de glosario, 0 enlaces rotos. |

> **Nota explícita sobre audio en dictado (`#ingles-anki`):** la prueba automatizada `tools/test-ui-lote2.mjs` comprueba la **interacción en Chromium** (estados `aria-pressed`, botones `Reproducir`/`Repetir`/`Velocidad lenta 0.75×` y 2 invocaciones a un doble simulado de `speechSynthesis` con `rate: 0.75`). **No comprueba audio audible real ni voces reales del sistema operativo.**

> **Capturas versionadas:** `npm run test:ui` no reescribe capturas versionadas (`test-ui-shell.mjs` solo escribe PNG en `test-results/ui-shots/` con `--shots` o `UI_SHOTS=1`; `test-ui-regressions.mjs` y `test-ui-lote2.mjs` no escriben capturas).

Nota sobre `css/ui-shell.css`: al compactar comentarios y espacios en blanco (`13,360 → 10,716 B`) se mantuvo el precache del SW dentro del límite estricto de `1,500,000` bytes sin modificar ningún umbral ni eliminar reglas CSS.
