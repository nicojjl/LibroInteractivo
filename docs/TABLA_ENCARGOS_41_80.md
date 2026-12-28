# Tabla de seguimiento — Encargos 41–80

- **Rama:** `cursos-bd-ia` (commits locales únicamente; `M docs/AUDITORIA_M1_M12.md` intacto y fuera de todos los commits).
- **Base de esta tanda:** `bd56075` (cierre previo de encargos 01–40).

| Bloque | Encargos | Estado | Evidencia principal | Commit |
|---|---|---|---|---|
| Infra + TEL-335 | Regresión `test-tel335.mjs:107` + gancho diferido `aed-` | Cerrado | `test:budget` `119.9 KB / 120 KB`, `test:aplicacion-web` OK | `7382d7a` |
| Inglés por destreza | **41–50** (auditoría A1–C2, unidad integrada B1 *Rescheduling an Appointment*, verificación audio mock vs real) | Cerrado | [AUDITORIA_INGLES_A1_C2.md](file:///d:/----/opt-auditoria-0f1b6c6/docs/AUDITORIA_INGLES_A1_C2.md), [unidad-integrada-referencia.json](file:///d:/----/opt-auditoria-0f1b6c6/ingles/data/unidad-integrada-referencia.json), validadores Reading/Listening/Speaking/Writing/Exams/Anki verdes | `94a0563` |
| Python y mini proyectos | **51–59** (ruta semanal, 6 mini proyectos verificados en Python 3, auditoría 23 certámenes / 901 casos) | Cerrado | [RUTA_ESTUDIO_PYTHON.md](file:///d:/----/opt-auditoria-0f1b6c6/docs/RUTA_ESTUDIO_PYTHON.md), [python-mini-proyectos.json](file:///d:/----/opt-auditoria-0f1b6c6/data/python-mini-proyectos.json), `test:certamenes` OK | `eff4fca` |
| Algoritmos y Estructuras | **60–67** (curso `aed/` M01–M06, widget pila/cola, grafo BFS/DFS Telemática, Dijkstra/DP verificados en Python, certamen final de trade-offs) | Cerrado | `test-aed.mjs` (unit + Python escala + Chromium 390 px), `test:html-sinks` OK | `05244f4` + pulido SVG |
| Optimización | **68–74** (auditoría INF30625 v1.0.0: 13 unidades, 29 clases, 104 banco, 56 controles A/B, 6 simulacros, 3 proyectos) | Cerrado | [AUDITORIA_OPTIMIZACION_68_74.md](file:///d:/----/opt-auditoria-0f1b6c6/docs/AUDITORIA_OPTIMIZACION_68_74.md), `test:optimizacion` OK (`longest <= 30 %`) | commit final 41–80 |
| Aplicación web | **75–80** (proyecto continuo «Pulso», 14 módulos / 56 clases / 14 certámenes A/B) | Cerrado | [AUDITORIA_APLICACION_WEB_75_80.md](file:///d:/----/opt-auditoria-0f1b6c6/docs/AUDITORIA_APLICACION_WEB_75_80.md), [proyecto-continuo.json](file:///d:/----/opt-auditoria-0f1b6c6/tel335/data/proyecto-continuo.json), `test:aplicacion-web` OK | commit final 41–80 |
