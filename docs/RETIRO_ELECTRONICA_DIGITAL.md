# Retiro diferido de Electrónica digital

**Base:** `a4c22fd` (`main`, tras completar los 4 prompts en cola: BD, IA, AED, Linux e Inglés).

## Inventario exacto: retirado vs. conservado por dependencia

### Retirado (exclusivo de Electrónica digital)
- `elec/data/catalog.json`
- `elec/data/exams.json`
- `elec/data/modules/m01.json` … `m06.json` (**8 archivos** eliminados con `git rm -r elec`; **el historial Git se conserva**)
- Entradas exclusivas de `elec` en:
  - [js/app/progress.js](file:///d:/----/opt-auditoria-0f1b6c6/js/app/progress.js) (`elec` fuera de la lista activa, `pfxMatch` y `markCompleteBtn.hidden`)
  - [js/hub-course.js](file:///d:/----/opt-auditoria-0f1b6c6/js/hub-course.js) (`COURSE_NAMES.elec`, `toggleHubComplete` y `_renderElecOutline`)
  - [tools/audit-question-banks.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/audit-question-banks.mjs)
  - [tools/check-links-and-chain.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/check-links-and-chain.mjs)
  - [tools/test-cursos-hub.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-cursos-hub.mjs)

### Conservado por dependencia compartida
- [js/hub-course.js](file:///d:/----/opt-auditoria-0f1b6c6/js/hub-course.js): motor activo de **Linux y servicios**, y ahora muestra un aviso accesible si alguien abre un enlace antiguo `#elec-*`.
- [css/hub-courses.css](file:///d:/----/opt-auditoria-0f1b6c6/css/hub-courses.css): estilos compartidos usados por **Linux** y por el aviso de retiro.
- [app.js](file:///d:/----/opt-auditoria-0f1b6c6/app.js#L185): conserva el enrutamiento `elec-` → `Hub` para que los enlaces antiguos lleguen al aviso de retiro en lugar de producir un `404` o pantalla rota (y sin sumar bytes al núcleo JS `119.9 / 120 KB`).
- [js/storage.js](file:///d:/----/opt-auditoria-0f1b6c6/js/storage.js) y [js/backup.js](file:///d:/----/opt-auditoria-0f1b6c6/js/backup.js): no tenían código exclusivo de `elec`; **preservan al 100 % la importación/exportación de respaldos antiguos de los demás cursos**.
- `index.html`, portada, SEO, `data/manifest.js`, `data/search-index.json` y `sw.js`: no incluían `elec/` (verificado por búsqueda exhaustiva; regenerados igualmente con `stamp` y `build:sw`).
- [js/optimizacion-route.js](file:///d:/----/opt-auditoria-0f1b6c6/js/optimizacion-route.js#L141): mención textual genérica a la disciplina («aplicaciones en informática, telemática, electrónica...»), no relacionada con el curso retirado.

## Comportamiento ante enlaces antiguos (`#elec-*`)

Al abrir `#elec-m01-l1` (o cualquier `#elec-*`), la app carga [js/hub-course.js](file:///d:/----/opt-auditoria-0f1b6c6/js/hub-course.js) y renderiza **«Electrónica digital fue retirado»** con enlace directo a `#portada`, **`0` respuestas `404`** y **`0` errores de consola/JS** (verificado en Chromium a `390 px`).

## Verificaciones ejecutadas

- `npm run stamp`, `npm run build:sw`, `npm run test:sw`
- `npm run test:search`, `npm run check:links`, `npm run test:backup`, `npm run test:budget`, `npm run test:xss`
- `node tools/test-cursos-hub.mjs` (Linux + aviso `#elec-m01-l1` en Chromium `390 px`, `0` 404, `0` errores)
- `node tools/test-ui-shell.mjs` (confirma ausencia de botón «Electrónica digital» en sidebar)
