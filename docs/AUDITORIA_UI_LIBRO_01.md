# Auditoría real de recorrido — Interfaz de LibroInteractivo (Encargo 01)

Rama de interfaz: `ui-rediseno` (creada desde `5e71152`, independiente de `redes-rust-wasm`).
Conserva intacto `docs/AUDITORIA_M1_M12.md` y deja los archivos de simulación de Redes sin tocar.

## 1. Recorrido ejecutado (`node tools/audit-ui-walkthrough.mjs`)

Escritorio (`1280×800`) y móvil (`390×844`) en Chromium `141.0.7390.37`. **0 errores de consola/página (`pageErrors: []`)** y **0 desbordamiento horizontal** en las 8 rutas medidas.

| Ruta | Pantalla | Escritorio `overflow` | Móvil `overflow` | Evidencia observada |
| --- | --- | --- | --- | --- |
| `#portada` | Portada | No (`1280`) | No (`390`) | `h1: LibroInteractivo`; 5 tarjetas de curso y recuadro `"En 30 segundos"`. |
| `#m0-leccion-1` | Python M0 L1 | No (`1280`) | No (`390`) | `100` botones dentro del artículo por controles de ejercicios/pistas/ejecución. |
| `#ingles-bienvenida` | Inglés | No (`1280`) | No (`390`) | Carga diferida (`h1` ausente a los 450 ms). |
| `#opt-bienvenida` | Optimización | No (`1280`) | No (`390`) | Carga diferida (`h1` ausente a los 450 ms). |
| `#tel335-bienvenida` | Aplicación web | No (`1280`) | No (`390`) | 74 enlaces de índice inline visibles en la bienvenida. |
| `#m1-certamen-prep` | Certamen Python | No (`1280`) | No (`390`) | Redirigió a portada (el slug real de certamen Python usa otro identificador). |
| `#ingles-anki` | Anki | No (`1280`) | No (`390`) | Carga diferida (`h1` ausente a los 450 ms). |
| `#redes-laboratorio` | Redes (solo lectura) | No (`1280`) | No (`390`) | `16` botones en cabecera/paleta; se deja fuera de cambios en paralelo. |

## 2. Hallazgos observados (problemas reproducidos)

1. **Encabezado lateral sobredimensionado (todos los cursos, escritorio y móvil)**
   - **Evidencia:** `.sidebar-header = 247 px`, `.sidebar-course-stats = 188 px` (5 barras permanentemente abiertas).
   - **Efecto:** en `390×844` y `1280×800`, el progreso ocupa casi 1/3 de la altura antes de ver los cursos; además el formato es inconsistente (`Python: 0 / 165` vs. `Inglés: 0/343`) y no muestra porcentajes alineados.
   - **Alcance del arreglo:** Encargo 03 (`Progreso` plegable, cerrado en primera visita, estado persistente y `%` alineado).

2. **Preferencias fragmentadas en la barra superior (todos los cursos)**
   - **Evidencia:** `Cambiar tema` en `.topbar-left`, `Lectura y enfoque` en `.topbar-right`, `Animaciones` en botón aparte, además de `Pomodoro` y `GitHub` siempre fijos.
   - **Efecto:** cuesta saber dónde ajustar la lectura; dos botones de apariencia compiten en extremos opuestos de la barra.
   - **Alcance del arreglo:** Encargos 05 y 06 (panel único **Personalizar** con `Apariencia`, `Lectura`, `Índice`, perfiles `Lectura`/`Compacto`, ocultar herramientas secundarias y `Restaurar apariencia` sin tocar progreso).

3. **Distinción y ergonomía del índice lateral**
   - **Evidencia:** `.nav-row` mezcla filas de curso, módulo y lección con sangrías variables; en móvil (`before-sidebar-390.png`) `Herramientas del curso` abierto + 5 barras de progreso comprimen la lista navegable.
   - **Efecto:** menos espacio útil para recorrer cursos largos.
   - **Alcance del arreglo:** Encargo 04 (sangría y tipografía claras, toda la fila clicable cuando hay un único destino, altura estable al seleccionar activo, densidad configurable en Encargo 06).

4. **Carga diferida de módulos sin esqueleto único**
   - **Evidencia:** `#ingles-bienvenida`, `#opt-bienvenida` e `#ingles-anki` aún no renderizaban `<h1>` a los 450 ms; en el índice lateral se muestran mensajes de texto sueltos (`Cargando temario...`).
   - **Alcance:** documentado para Encargo 08 (estado de carga unificado) y Encargo 04 (único estado de carga en el temario).

## 3. Propuestas editoriales (no bloqueantes para 03–06)

- **Portada (`#portada`):** el recuadro `"En 30 segundos"` duplica lo que ya comunica el subtítulo y la fila de tarjetas (Encargo 11).
- **Aplicación web (`#tel335-bienvenida`):** 74 enlaces simultáneos en la bienvenida pueden agruparse por módulos colapsables (Encargo 20).
- **Python (`#m0-leccion-1`):** revisar agrupación visual de los 100 botones de clase/ejercicios (Encargo 16).

## 4. Capturas de referencia (`test-results/ui-shots/`)

- `before-portada-1280.png` — encabezado lateral de `247 px` y botones dispersos en la barra superior.
- `before-sidebar-390.png` — índice en móvil con las 5 barras abiertas comprimiendo la lista de cursos.
