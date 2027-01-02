# ReservaSala · Proyecto ejecutable (H1–H6)

Aplicación web real de referencia con **interfaz HTML/CSS/JS, API REST (`node:http`) y persistencia atómica en disco (`reservas.json`)**. Usa exclusivamente datos sintéticos y **cero dependencias externas** (`node >= 18`).

## Arranque reproducible

```bash
node tel335/reservasala-app/server.mjs --port 4175 --data /tmp/reservasala.json --allow-fault-fixture
```

Abre `http://127.0.0.1:4175`.

## Endpoints

- `GET /api/health`
- `GET /api/rooms`
- `GET /api/reservations`
- `POST /api/reservations` (cabeceras `X-Demo-User`, opcional `Idempotency-Key`, `X-Simulate-Fault: 500` solo con `--allow-fault-fixture`)
- `PATCH /api/reservations/:id/cancel`

## Pruebas E2E con Chromium

```bash
node tools/test-tel335-reservasala-e2e.mjs
```

Verifica alta 201, recarga, reinicio real del proceso del servidor, conflicto 409 sin duplicados, fallo controlado 500 con recuperación, validación 422 y móvil 390 px.

> Nota: los escenarios interactivos dentro de las lecciones estáticas del libro están etiquetados como **simulados** porque no dependen de un backend en vivo. Este directorio `tel335/reservasala-app/` es el proyecto ejecutable completo con persistencia real.
