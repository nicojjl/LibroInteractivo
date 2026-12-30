# Linux y servicios · W4: Redes y contenedores

**Base:** `0ce92f7` (`main`). **Archivos:** [w4-redes-contenedores.json](file:///d:/----/opt-auditoria-0f1b6c6/linux/data/laboratorios/w4-redes-contenedores.json) · [test-linux-w4-redes-contenedores.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-linux-w4-redes-contenedores.mjs).

## Tres incidentes diagnosticados por capas

1. **Solo escucha en loopback (`L4 bind`):** `ss -tlnp` muestra `127.0.0.1:8080` → responde local pero rechaza remoto. Corrección: `HOST=0.0.0.0` (o IP interna) detrás de firewall/proxy.
2. **Nombre no resuelve (`DNS`):** `ping 203.0.113.25` OK, `getent hosts api.nexo.example` vacío (`exit 2`). Corrección: registro DNS interno.
3. **Puerto no publicado en contenedor (`docker`):** `docker ps` muestra `8080/tcp` sin `->` → recrear preservando volumen con `-p 127.0.0.1:8080:8080` y verificar con `docker port`.

## Verificación ejecutada

- `node tools/test-linux-w4-redes-contenedores.mjs`: **PASS** (estructura de 3 casos y rúbrica `100 pts`, socket real Node en `127.0.0.1` devolviendo `200`, y fallo real DNS sobre `.invalid`).
- **Alcance:** Docker/systemd/`ss`/`ip` no están presentes en este host Windows; las salidas se verifican contra el contrato por capas y datos ficticios `.example`/RFC 5737.
