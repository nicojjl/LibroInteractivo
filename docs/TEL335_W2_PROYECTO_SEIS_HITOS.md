# Aplicación web (TEL335) · W2: Proyecto continuo por seis hitos

**Base:** `25ea097` (`main`). **Archivos:** [proyecto-continuo.json](file:///d:/----/opt-auditoria-0f1b6c6/tel335/data/proyecto-continuo.json) · [test-tel335-proyecto.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-tel335-proyecto.mjs).

Se reemplazó el esquema previo breve de 9 etapas (*Pulso*) por un **proyecto continuo de seis hitos de una aplicación de reservas (`ReservaSala`)** con datos ficticios (`.example`), mapeando exactamente las **56 clases reales** (`tel335-m01-l1`..`tel335-m14-l4`) de [catalog.json](file:///d:/----/opt-auditoria-0f1b6c6/tel335/data/catalog.json) sin IDs rotos ni duplicados.

## Datos semilla compartidos

- **Salas:** `sala-a` (Pizarra, cap. 4, activa), `sala-b` (Proyector, cap. 6, activa), `sala-c` (Silenciosa, cap. 2, **inactiva**).
- **Usuarios:** `u-ana` (`student`), `u-bruno` (`student`), `u-admin` (`admin`).
- **Reservas iniciales:** `res-1001` (`sala-a`, `2026-10-15`, `10:00-11:00`, `CONFIRMED`) y `res-1002` (`sala-b`, `2026-10-15`, `11:00-12:00`, `CANCELLED`).

## Resumen de los seis hitos

| Hito | Etapa | Módulos (clases) | Entregable pequeño | Prueba feliz / Caso borde |
| --- | --- | --- | --- | --- |
| **H1** | Propuesta, flujos y arquitectura | M01, M02 (8) | Ficha MVP + diagrama de secuencia + criterios Dado/Cuando/Entonces + traza DNS/TLS/HTTP | GET `200` + POST `201` / DNS vs `ERR_CERT_DATE_INVALID` y choque `409` |
| **H2** | HTML semántico y accesibilidad | M03 (4) | `<form>` con `<label for>`, `<fieldset>`, lista semántica y CSS fluido | Recorrido completo solo teclado / `390 px`, zoom `200%` y `prefers-reduced-motion` |
| **H3** | Interacción, estado y offline | M04, M07, M08 (12) | Formulario JS + lista filtrable con `aria-live`, estado local e `Idempotency-Key` | Filtrar sin mutar + recargar / doble clic, payload XSS y timeout/`500` |
| **H4** | API REST, contratos y seguridad | M05, M11 (8) | Contratos `GET`/`POST`/`PATCH` y sobre de error `{ code, message, fields, requestId }` | Alta `201` y cancelación propia `200` / mass assignment, `403`, `422`, `401` |
| **H5** | Persistencia, integridad y calidad | M06, M09, M10 (12) | Esquema SQL + índice único parcial + simulación `Promise.all` + plan Expand–Migrate–Contract | Reuso de bloque `CANCELLED` / 10 POST concurrentes (`1×201`, `9×409`) |
| **H6** | Despliegue, operación e integración | M12, M13, M14 (12) | Integración explícita H1–H5 + `/api/health` + smoke test + respaldo/rollback + demo local | Smoke E2E post-deploy / rollback sin pérdida y plan B sin Wi-Fi |

- **Total de clases mapeadas:** `8 + 4 + 12 + 8 + 12 + 12 = 56 / 56` (únicas, verificadas contra `catalog.json`).
- **Compatibilidad:** Se conserva `stages` en versión resumida de 6 entradas para cualquier lector heredado.

## Verificación

- `node tools/test-tel335-proyecto.mjs`: ver salida al ejecutar.
- `npm run test:aplicacion-web`: ver salida al ejecutar.
