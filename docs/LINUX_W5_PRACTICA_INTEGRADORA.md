# Linux y servicios · W5: Práctica laboral integradora

**Base:** `2f1cafa` (`main`). **Archivos:** [practica-integradora.json](file:///d:/----/opt-auditoria-0f1b6c6/linux/data/practica-integradora.json) · [exams.json](file:///d:/----/opt-auditoria-0f1b6c6/linux/data/exams.json) · [test-linux-w5-practica.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-linux-w5-practica.mjs).

## Qué se entregó

- **Módulo final integrador (`NexoAPI`):** exige configuración mínima (`0640 root:nexo`), usuario de servicio (`nexo`), informe de logs, respaldo/restauración y **runbook** de 1 página con evidencia de recuperación.
- **3 formas alternativas con incidentes distintos:**
  - **Forma A:** permiso erróneo (`0600 root:root` → `EACCES`).
  - **Forma B:** disco simulado lleno por logs sin rotación (`ENOSPC`, `df -h` / `du -sh` sin borrar datos).
  - **Forma C:** servicio detenido tras actualización con variable `NEXO_PORT` ausente (`rollback` / restauración de config).
- **7 exámenes actualizados a `practica-con-rubrica`:** preservan IDs y preguntas previas en [exams.json](file:///d:/----/opt-auditoria-0f1b6c6/linux/data/exams.json) y suman `practiceTask` + rúbrica `100 pts`.

## Verificación

- `node tools/test-linux-w5-practica.mjs`: **PASS** (3 formas distintas, 7 exámenes con práctica+rúbrica, respaldo → corrupción simulada → restauración SHA-256 idéntica).
- `node tools/test-linux-lab.mjs`: **PASS**.
- `npm run stamp`, `npm run build:sw`, `npm run test:sw`, `npm run test:budget`, `npm run test:xss`: **PASS**.
