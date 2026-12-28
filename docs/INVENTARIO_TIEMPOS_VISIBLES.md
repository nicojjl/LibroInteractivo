# Inventario de tiempos visibles para el alumno (Encargo 24)

Fecha: 2026-12-28 · Se distingue entre **estimaciones editoriales** (a retirar de la interfaz) y **temporizadores / datos funcionales** (a conservar).

## 1. Estimaciones editoriales visibles (RETIRAR)

| Curso | Archivo | Línea(s) | Texto renderizado | Acción |
| --- | --- | --- | --- | --- |
| Aplicación web | `js/tel335-route.js` | `275` | `(${lesson.durationMinutes} min)` en listado de módulos | Quitar sufijo `(26 min)` |
| Aplicación web | `js/tel335-route.js` | `305` | `(${catalog.course.totalMinutes} min)` en portada | Quitar total editorial |
| Aplicación web | `js/tel335-route.js` | `637–642` | `Estudio activo: X min (Lect. + Ej. + Res. + Corr.)` / `Meta: X min` | Quitar chip editorial |
| Aplicación web | `js/tel335-route.js` | `677, 683, 694, 707` | `(${ts.planteamiento} min)`, `(${ts.explicacionVisual} min)`, `(${ts.analisisCaso} min)`, `(${ts.practica} min)` | Quitar sufijos `(X min)` de encabezados `h2` |
| Aplicación web | `tel335/data/catalog.json` | `56` `shortTitle` | `C1 · ... (25 min)` … `C4 · ... (25 min)` | Quitar `(25 min)` en render de sidebar/títulos (conservar `durationMinutes` en fuente si `test-tel335.mjs` lo valida) |
| Bases de datos | `js/db-route.js` | `667` | `${lesson.code} · ${lesson.duration \|\| "20 min"}` | Mostrar solo `${lesson.code}` |
| Ingeniería con IA | `js/ia-route.js` | `423` | `${lesson.code} · ${lesson.durationSplit}` / `20 min` | Mostrar solo `${lesson.code}` |
| Redes | `js/redes-route.js` | `407` | `Planificación: ${lesson.plannedMinutes} min (pendiente piloto humano)` | Retirar chip editorial |

## 2. Temporizadores y datos numéricos funcionales (CONSERVAR)

| Tipo | Ubicación | Motivo |
| --- | --- | --- |
| Certámenes cronometrados (`90 min`) | `js/certamen-access.js`, `js/certamen-route.js`, `js/optimizacion-certamen.js`, `js/tel335-route.js` (`1153, 1166, 1203, 1208, 1240, 1351`) | Regla real de examen con reloj absoluto y entrega automática |
| Pomodoro | `js/pomodoro.js` | Herramienta funcional de temporizador del estudiante |
| Speaking / Audio (`~estSeconds`, `turnLabel`) | `ingles/js/exam-workspace.js:1758` | Duración real / pauta de respuesta oral medida sobre audio/transcripción |
| Datos de enunciado | `js/optimizacion-o1-1.js:464` (`90 min` de calibración), `ingles/js/exam-listening.js:2443` (`20 min` de reparación) | Valores numéricos propios del problema planteado |
