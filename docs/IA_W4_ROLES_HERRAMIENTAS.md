# Ingeniería con IA · W4: Herramientas y revisión de agentes

**Base:** `fe5117a` (`main`). **Archivos:** [m03.json](file:///d:/----/opt-auditoria-0f1b6c6/ia/data/modules/m03.json) · [w4-roles-herramientas.json](file:///d:/----/opt-auditoria-0f1b6c6/ia/data/laboratorios/w4-roles-herramientas.json) · [test-ia-w4-roles-repo.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-ia-w4-roles-repo.mjs).

## Qué se implementó y demostró

- **Separación propuesta vs. ejecución:** el modelo propone `{ tool, args }`; el runtime anfitrión aplica lista blanca de permisos y confinamiento de rutas antes de tocar el sistema de archivos o ejecutar procesos.
- **Roles controlados:**
  - `escritor`: `readFile`, `writeFile`, `gitDiff`, `runTests` (denegado `gitPush`, secretos, borrado).
  - `revisor` (solo lectura): `readFile`, `gitDiff`, `runTests` (denegado `writeFile` y rutas fuera del repo `../fuera.txt`).
- **Repositorio desechable local (`os.tmpdir()`):** sin cuentas, remotos ni claves reales; se limpia automáticamente en `finally`.
- **Verificación:** `node tools/test-ia-w4-roles-repo.mjs`: **PASS** (`escritor` aplica parche y pasa test; `revisor` recibe `PERMISSION_DENIED` al escribir y `PATH_DENIED` al escapar; verifica `git diff` + `TEST_OK` citando `buscar.js#L1`).
