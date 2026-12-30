# Linux y servicios · W3: Usuarios, permisos y servicios

**Base:** `e9dec95` (`main`). **Archivos:** [w3-usuarios-permisos-systemd.json](file:///d:/----/opt-auditoria-0f1b6c6/linux/data/laboratorios/w3-usuarios-permisos-systemd.json) · [test-linux-w3-permisos-systemd.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-linux-w3-permisos-systemd.mjs).

## Contenido verificado (complementa `lab-permisos-servicios.json`)

- **Carpeta compartida `/srv/nexo-compartido` (`2770 root:nexo-ops`):** bit SGID para herencia de grupo; acceso `rwx` para `ana` y `nexo` (`nexo-ops`), denegado para `invitado`.
- **Archivo `/etc/nexo/nexo.env` (`0640 root:nexo`):** solo lectura para `nexo`, escritura bloqueada, `0` acceso para otros (rechaza `0644` y `0777`).
- **Unidad `nexoapi.service` endurecida:** `User=nexo`, `Group=nexo`, `WorkingDirectory=/srv/nexo`, ruta absoluta en `ExecStart`, `Restart=on-failure`, `NoNewPrivileges=true`, `ProtectSystem=strict`.
- **Privilegios explícitos:** `systemctl status` / `journalctl` (sin root en grupo `systemd-journal`) vs. `chown` / `daemon-reload` / `restart` (`sudo`).
- **Verificación:** `node tools/test-linux-w3-permisos-systemd.mjs`: **PASS** (evaluador lógico POSIX + contrato de unidad; la ejecución viva de `systemd` requiere VM/Linux).
