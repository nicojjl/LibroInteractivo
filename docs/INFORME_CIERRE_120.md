# Informe de cierre — Encargos 01–120 (`cursos-bd-ia`)

- **Rama local:** `cursos-bd-ia` (creada desde `main` en `0c159eb`, sin `push` ni `merge`).
- **Archivo ajeno preservado fuera de todos los commits:** `M docs/AUDITORIA_M1_M12.md`.

## Cursos completos / integrados en LibroInteractivo

| Curso | Ruta | Estado | Módulos / Clases / Evaluaciones | Clave de progreso aislada |
|---|---|---|---|---|
| **Python** | `#m0-leccion-1` | Completo | 165 cap., 376 ej., 23 certámenes (901 casos Python) + 6 mini proyectos | `pybook_progress` |
| **Inglés (A1–C2)** | `#ingles-a1-u1-l1` | Completo | Reading 218, Listening 62, Speaking 62, Writing 21, Anki 840, 18 exámenes + unidad integrada B1 | `readbook_*` |
| **Optimización (INF30625)** | `#opt-o0-1` | Completo | 13 u., 29 clases, 104 banco, 56 controles A/B, 6 simulacros, 3 proyectos | `pybook_opt_progress_v1` |
| **Aplicación web (TEL-335)** | `#tel335-bienvenida` | Completo | 14 m., 56 clases, 14 certámenes 90 min A/B + proyecto continuo «Pulso» | `pybook_tel335_progress_v1` |
| **Redes de computadoras** | `#redes-bienvenida` | Cerrado | 8 m., 32 clases, 26 guías, 8 integradores, certamen A/B (simulador/WASM retirado) | `pybook_redes_progress_v1` |
| **Bases de datos** | `#db-bienvenida`, `#db-laboratorio` | Nuevo (09–22) | 10 m., 20 clases, lab SQLite/WASM en Worker, 11 exámenes dual-dataset | `pybook_db_progress_v1` + `pybook_db_lab_v1` |
| **Ingeniería con IA** | `#ia-bienvenida` | Nuevo (23–40) | 8 m., 16 clases, widgets contexto/diff/p95, 8 exámenes + proyecto final con rúbrica | `pybook_ia_progress_v1` + `pybook_ia_state_v1` |
| **Algoritmos y datos** | `#aed-bienvenida` | Nuevo (60–67) | 6 m., 12 clases, simulador pila/cola, grafo BFS/DFS Telemática, 7 exámenes | `pybook_aed_progress_v1` + `pybook_aed_state_v1` |
| **Linux y servicios** | `#linux-bienvenida` | Nuevo (81–88) | 6 m., 12 clases (*NexoAPI*), pistas graduadas, 7 exámenes | `pybook_linux_progress_v1` + `pybook_linux_state_v1` |
| **Electrónica digital** | `#elec-bienvenida` | Nuevo (89–96) | 6 m., 12 clases, conversor Bin/Hex/C2, diagrama temporal SVG, 7 exámenes | `pybook_elec_progress_v1` + `pybook_elec_state_v1` |
| **Matemática aplicada** | `#mat-bienvenida` | Nuevo (97–102) | 4 m., 8 clases, muestreo/aliasing SVG interactivo, 5 exámenes | `pybook_mat_progress_v1` + `pybook_mat_state_v1` |

## Criterios transversales (103–120)

- **103 · Plantilla comprobada:** cursos nuevos comparten encabezado (curso + módulo + objetivo), bloques de prosa/código/tabla/figura, práctica con pista desplegable y cierre de navegación + progreso (`js/hub-course.js`, `js/db-route.js`, `js/ia-route.js`, `js/aed-route.js`).
- **104 · Figuras por propósito:** cada figura responde una pregunta verificable (ER *Taller Nexo*, diff *NotaClave*, grafo `R1`–`R6` BFS/DFS opaco y completo en 390 px, `CLK/D/RST/Q` en Electrónica con trazo discontinuo + etiqueta, y muestreo/aliasing plano en 4 muestras en Matemática).
- **105 · Patrón con pistas:** `details` «Ver pista» previo a responder + feedback textual ✓/✗ explicando evidencia y error en cada distractor.
- **106–108 · Certámenes y soluciones equivalentes:** Python (901 casos, salida fija máx. `16.67/50`), BD (11 exámenes SQLite `primary+alternate` anti-hardcode), TEL-335 (A/B inéditos), Optimización (`longest <= 30 %`), Inglés (18 versiones).
- **109–111 · Progreso, accesibilidad e índice:** todas las claves de progreso aisladas por curso; resumen de progreso plegable y Personalizar preservados; `test:a11y`, `test:html-sinks` (`172`/`61`) y `test:ui` (`shell`, `regressions`, `lote2`) en verde en `1280 px` y `390 px` (4 temas, zoom `200 %`).
- **112–115 · Peso, rutas, datos legados y build:** carga diferida total para `db`, `ia`, `aed`, `linux`, `elec`, `mat` (**núcleo JS `119.8 KB / 120 KB`**, **`shell=1436.8 KB / 1536 KB`**, `test:sw` `v=4db19bdb4e`, `test:baseline` OK con 165 cap / 376 ej / 85 vars / 1767 selectores CSS intactos, `check:links` 0 rotos, `test:storage` 6/6, `test:backup` 9/9).
- **116–117 · Piloto de estudio (planificado vs observado):** los tiempos y guías en cada curso son **estimaciones planificadas**; las mediciones con estudiantes reales (minutos observados, errores típicos, puntos de ayuda) y la prueba humana de audio audible en Inglés quedan explícitamente **pendientes**.
- **118 · Revisión editorial ejecutada:** durante esta sesión se corrigieron en origen tres problemas reales detectados por las pruebas y capturas: (a) `starterSql` resueltos por accidente en 5 exámenes de BD, (b) backticks literales y sesgo inverso en quizzes de IA/BD, (c) líneas del grafo `R1`–`R6` cruzando `R1` por relleno semitransparente + recorte en 390 px + archivos faltantes `ia/m07.json` y `linux/m05.json`.
- **119–120 · Siguiente tarea exacta al retomar:** ejecutar la primera prueba humana de audio real en Inglés y el piloto de duración con estudiantes reales (todos los cursos nuevos `db`, `ia`, `aed`, `linux`, `elec` y `mat` ya quedaron equilibrados con `uL <= 30 %` y `uS <= 39 %`).
