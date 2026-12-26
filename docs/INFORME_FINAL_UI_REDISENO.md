# Informe final — Rediseño de interfaz de LibroInteractivo (`ui-rediseno`)

Rama de trabajo: **`ui-rediseno`** (creada desde `5e71152`, preservando `redes-curso-completo`, `redes-rust-wasm` y `M docs/AUDITORIA_M1_M12.md` fuera de todos los commits).

## 1. Resumen de commits locales

| SHA | Alcance | Qué entrega |
| --- | --- | --- |
| `2071fed` | Encargo 01 | Auditoría real en Chromium (`1280×800` y `390×844`) por todos los cursos ([AUDITORIA_UI_LIBRO_01.md](AUDITORIA_UI_LIBRO_01.md)). |
| `34c6120` | Encargo 02 | Jerarquía de información por pantalla y definición piloto ([JERARQUIA_INFORMACION_PILOTO_02.md](JERARQUIA_INFORMACION_PILOTO_02.md)). |
| `c472149` | Encargo 03 | Fila compacta **`Progreso ▸`** bajo `LibroInteractivo`, plegada por defecto (**`95 px` vs. `247 px`, −61.5 %**), `%` alineados a la derecha, enlace a `#mi-progreso`, persistencia y actualización dinámica (`MutationObserver`). |
| `f6a9cf0` | Encargo 04 | Navegación del índice con fila clicable completa, indicador activo sin saltos (`box-shadow: inset`), foco visible y soporte de densidad `comfortable` / `compact`. |
| `db9304f` | Encargos 05–06 | Botón y diálogo único **`Personalizar`** (`Perfiles rápidos`: `Lectura` y `Compacto`, `Apariencia`, `Lectura`, `Índice`, ocultar `Pomodoro`/`GitHub` con acceso desde el panel, **`Restaurar apariencia`** preservando progreso e intentos). |
| `25cf33a` | Lote A (07–10) | Compatibilidad ancho/zoom 200 %/tipografía (`72ch` en prosa, overflow aislado a tablas/código/SVG/lienzos), scrollbars consistentes, respeto a `prefers-reduced-motion` y 3 propuestas estructurales ([PROPUESTAS_ESTRUCTURA_UI_09.md](PROPUESTAS_ESTRUCTURA_UI_09.md)). |
| `a42c1f1` | Lote B (11–15) | Portada simplificada (retiro del recuadro redundante `"En 30 segundos"`), hash de baseline actualizado y auditoría de clases/diagramas ([AUDITORIA_DIAGRAMAS_Y_CLASES_13_14.md](AUDITORIA_DIAGRAMAS_Y_CLASES_13_14.md)). |
| _último_ | Lotes C–D (16–30) | Suite de regresiones reales por curso (`tools/test-ui-regressions.mjs`), métricas de costo visual y este informe final. |

## 2. Medición real de costo visual en Chromium (`1280×800` / `i5-11400`, Chromium `141.0.7390.37`)

| Operación observable | Resultado |
| --- | ---: |
| Apertura inicial del libro (`#portada`) | `197 ms` |
| Desplegar `Progreso ▸` | `2.0 ms` |
| Abrir panel `Personalizar` | `8.4 ms` |
| Cambio entre los 4 temas (máx.) | `12.5 ms` |
| Abrir clase (`#m0-leccion-1`) | `87 ms` |
| Altura encabezado lateral (plegado vs. antes) | `95 px` vs. `247 px` (−61.5 %) |
| Rutas verificadas sin overflow (`1280 px` y `390 px`) | 7 / 7 |
| Texto ampliado al `200 %` sin overflow de página | OK |
| Errores JS / consola | `0` |

## 3. Rutas para revisar

- Portada simplificada: `#portada`
- Clase Python (progreso dinámico `1%`): `#m0-leccion-1`
- Inglés diagnóstico: `#ingles-diagnostico`
- Anki: `#ingles-anki`
- Optimización: `#optimizacion-bienvenida`
- Aplicación web: `#tel335-bienvenida`
- Redes (laboratorio libre): `#redes-laboratorio`

## 4. Capturas antes y después (`test-results/ui-shots/`)

- Escritorio antes (`247 px`) vs. después plegado (`95 px`): `before-portada-1280.png` / `after-collapsed-1280.png`
- Escritorio desplegado (`1%` alineado) + panel **`Personalizar`**: `after-customize-1280.png`
- Móvil (`390 px`) antes vs. después: `before-sidebar-390.png` / `after-sidebar-390.png`

## 5. Qué queda pendiente (con registro honesto)

- **Edición editorial profunda por curso (Encargos 13, 16–20):** reescritura individual de introducciones/recuadros en lecciones internas de Python, Optimización, Inglés, Anki y Aplicación web (agrupar 74 enlaces de `#tel335-bienvenida`), fuera del alcance seguro de una sola pasada de shell.
- **Migración completa del motor Redes a Rust/WASM (rama `redes-rust-wasm`, encargos 03–32):** bloqueada en este host Windows porque `rustc`, `cargo`, `rustup` y `wasm-pack` no están instalados (Encargos 01–02 ya completados en `ffc18b9`).
- **CRLF preexistente en `content/mod-2/m2-leccion-1.html`:** fuera de alcance (`test:content` señala esa diferencia heredada).
- **Publicación (`push`):** pendiente de autorización explícita.
