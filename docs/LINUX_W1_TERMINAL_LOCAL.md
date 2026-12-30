# Linux y servicios · W1: Terminal local y diagnóstico inicial

**Base:** `f1b4f6e` (`main`). **Archivos:** [w1-terminal-local.json](file:///d:/----/opt-auditoria-0f1b6c6/linux/data/laboratorios/w1-terminal-local.json) · [test-linux-w1-terminal.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-linux-w1-terminal.mjs).

## Separación clara de modalidad

- **Legible en web (`webReadable`):** árbol ficticio de `NexoAPI`, lectura de permisos y estados esperados (sin terminal en navegador).
- **Requiere entorno (`requiresLocalEnv`):** contenedor desechable (`docker run --rm -it ubuntu:24.04 bash`), `wsl -e bash` o Git Bash (para rutas/ayuda/shell sin `systemd`).
- **Reinicio seguro:** borrar `/tmp/nexo-practica` o salir del contenedor `--rm`.

## Verificación real ejecutada

- `node tools/test-linux-w1-terminal.mjs` (Git Bash real sobre directorio temporal desechable): **PASS** (`pwd`, `ls -la` con `.env.example`, `test -r`, `grep -q NexoAPI`, `ls --help`, limpieza verificada).
- `node tools/test-linux-lab.mjs`: **PASS** (el laboratorio previo en modo simulado sigue intacto).
- **Limitación documentada:** en este host Windows no hay daemon Docker ni `systemd` activo; la comprobación real de shell se ejecutó con Git Bash.
