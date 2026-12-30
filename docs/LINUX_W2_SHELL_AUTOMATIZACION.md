# Linux y servicios · W2: Shell y automatización

**Base:** `45189ec` (`main`). **Archivos:** [generar-informe-logs.sh](file:///d:/----/opt-auditoria-0f1b6c6/linux/scripts/generar-informe-logs.sh) · [test-linux-w2-shell.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-linux-w2-shell.mjs).

## Qué demuestra el script real

- **Tuberías y redirección segura:** `find ... -print0 | LC_ALL=C sort -z` + `while IFS= read -r -d '' f` + redirección a `stderr` en errores.
- **Comillas, variables y códigos de salida:** `set -euo pipefail`, expansiones `"$var"` entrecomilladas, código `2` (uso inválido), código `3` (directorio inexistente) con mensaje claro en `stderr`.
- **Reejecución segura:** construye salida en `mktemp` y reemplaza con `mv -f` (limpieza con `trap EXIT`).

## Verificación real en Git Bash

- `node tools/test-linux-w2-shell.mjs`: **PASS** (normal `api.log`, espacios `respaldo nocturno.log`, archivo vacío `vacio.log`, carpeta vacía `FILES=0`, ausente `exit=3`, reejecución idéntica byte a byte).
