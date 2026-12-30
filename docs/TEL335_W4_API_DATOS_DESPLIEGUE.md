# Aplicación web (TEL335) · W4: API, datos y despliegue

**Base:** `4da30c2` (`main`). **Archivos:** [api-reservas-simulador.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tel335/laboratorios/api-reservas-simulador.mjs) · [api-datos-despliegue.json](file:///d:/----/opt-auditoria-0f1b6c6/tel335/data/api-datos-despliegue.json) · [test-tel335-api-concurrencia.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-tel335-api-concurrencia.mjs).

Implementación local **sin infraestructura obligatoria** que demuestra el contrato completo, la validación, la autorización, los logs estructurados, la verificación post-despliegue y la carrera real de doble reserva concurrente de `ReservaSala`.

## 1. Contrato e invariantes

- **Endpoints:** `GET /api/health`, `POST /api/reservations` (con `Idempotency-Key` opcional), `PATCH /api/reservations/:id/cancel`.
- **Lista blanca:** `roomId`, `date` (fecha ISO real, rechaza `2026-02-30` y salas inactivas `sala-c`), `slot`. Cualquier `userId` o `status` enviado por el cliente se descarta.
- **Sobre de error uniforme:** `{ code, message, fields?, requestId }` con códigos HTTP semánticos (`401`, `403`, `404`, `409`, `422`, `503`).
- **Logs estructurados:** `{ requestId, method, path, status, durationMs, store, note? }` sin contraseñas, tokens ni correos personales.
- **Persistencia (SQL / MongoDB):** Índice único parcial sobre `(room_id, date, slot)` solo cuando `status = 'CONFIRMED'`, permitiendo conservar historial de `CANCELLED` y volver a reservar un bloque liberado.

## 2. Caso de doble reserva concurrente (`Promise.all`)

Se ejecutan 10 solicitudes simultáneas al mismo bloque (`sala-b`, `2026-10-25`, `14:00-15:00`):

- **Versión ingenua (leer-luego-escribir con `await` intermedio):** reproduce la ventana de carrera y acepta **`10×201`** (dobles reservas).
- **Versión atómica (índice único parcial):** acepta exactamente **`1×201`** y rechaza las **`9`** restantes con **`409 Conflict`**.

## 3. Alternativas controladas sin nube

1. **Simulador Node en memoria (incluido):** `node tools/test-tel335-api-concurrencia.mjs`.
2. **SQLite local:** probar el DDL e índice único parcial incluido en [api-datos-despliegue.json](file:///d:/----/opt-auditoria-0f1b6c6/tel335/data/api-datos-despliegue.json).
3. **Contenedor opcional (PostgreSQL / MongoDB):** verificar `SQLSTATE 23505` / `E11000` antes de producción.

## 4. Verificación

- `node tools/test-tel335-api-concurrencia.mjs`: **PASS** (`201/200/401/403/404/409/422`, `naive=10x201` vs `atomic=1x201+9x409`, smoke `OK`).
- `node tools/test-tel335-entregas.mjs`: **PASS** (piloto `POST /api/notas` y cobertura M01–M14 intactos).
