#!/usr/bin/env node
/**
 * Verifica el simulador API/persistencia de ReservaSala:
 * - Solicitudes válidas (201), inválidas (422), sin sesión (401), ajenas (403) y mass assignment
 * - Idempotency-Key (reintento sin duplicar)
 * - Carrera concurrente Promise.all: ingenua duplica (>1), atómica = 1×201 y 9×409
 * - Logs estructurados sin datos sensibles y verificación post-despliegue (smoke)
 */
import assert from "node:assert/strict";
import {
  createNaiveStore,
  createAtomicStore,
  createReservationService,
  runPostDeploySmoke,
} from "../tel335/laboratorios/api-reservas-simulador.mjs";

const ana = { id: "u-ana", role: "student" };
const bruno = { id: "u-bruno", role: "student" };

// 1. Contrato válido/inválido + mass assignment + autorización
const svc = createReservationService(createAtomicStore());
const r401 = await svc.createReservation({ user: null, body: { roomId: "sala-a", date: "2026-10-16", slot: "09:00-10:00" } });
assert.equal(r401.status, 401);

const r422 = await svc.createReservation({ user: ana, body: { roomId: "sala-c", date: "2026-02-30", slot: "99:00-99:99" } });
assert.equal(r422.status, 422);
assert.ok(r422.body.fields.roomId && r422.body.fields.date && r422.body.fields.slot);
assert.ok(r422.body.requestId);

const r201 = await svc.createReservation({
  user: ana,
  body: { roomId: "sala-a", date: "2026-10-16", slot: "09:00-10:00", userId: "u-admin", status: "ADMIN_BYPASS" },
  idempotencyKey: "k-1",
});
assert.equal(r201.status, 201);
assert.equal(r201.body.userId, "u-ana", "El servidor debe ignorar userId enviado por cliente");
assert.equal(r201.body.status, "CONFIRMED", "El servidor debe fijar el estado");

const rReplay = await svc.createReservation({
  user: ana,
  body: { roomId: "sala-a", date: "2026-10-16", slot: "09:00-10:00" },
  idempotencyKey: "k-1",
});
assert.equal(rReplay.status, 200);
assert.equal(rReplay.body.id, r201.body.id, "Idempotency-Key debe devolver el mismo ID");

const r403 = await svc.cancelReservation({ user: bruno, id: r201.body.id });
assert.equal(r403.status, 403);
const r404 = await svc.cancelReservation({ user: ana, id: "res-inexistente" });
assert.equal(r404.status, 404);

// Logs sin secretos / correos
for (const entry of svc.logs) {
  assert.ok(entry.requestId && entry.method && entry.status);
  assert.doesNotMatch(JSON.stringify(entry), /password|token|@reservasalas/i);
}

// 2. Carrera concurrente (10 POST simultáneos con Promise.all)
const payload = { roomId: "sala-b", date: "2026-10-25", slot: "14:00-15:00" };
const naiveSvc = createReservationService(createNaiveStore());
const naiveRes = await Promise.all(
  Array.from({ length: 10 }, (_, i) => naiveSvc.createReservation({ user: { id: `u-${i}`, role: "student" }, body: payload }))
);
const naiveCreated = naiveRes.filter((r) => r.status === 201).length;
assert.ok(naiveCreated > 1, `La versión ingenua debe reproducir la carrera (obtenido: ${naiveCreated})`);

const atomicSvc = createReservationService(createAtomicStore());
const atomicRes = await Promise.all(
  Array.from({ length: 10 }, (_, i) => atomicSvc.createReservation({ user: { id: `u-${i}`, role: "student" }, body: payload }))
);
const atomicCreated = atomicRes.filter((r) => r.status === 201).length;
const atomicConflicts = atomicRes.filter((r) => r.status === 409).length;
assert.equal(atomicCreated, 1, "La versión atómica debe aceptar exactamente 1 reserva");
assert.equal(atomicConflicts, 9, "La versión atómica debe rechazar con 409 las otras 9");

// 3. Smoke test post-despliegue
const smoke = await runPostDeploySmoke(createReservationService(createAtomicStore()));
assert.deepEqual(smoke, { health: 200, create: 201, conflict: 409, forbidden: 403, cancel: 200, reuseCancelled: 201 });

console.log(`✅ test-tel335-api-concurrencia OK (contratos 201/200/401/403/404/409/422, naive=${naiveCreated}x201 vs atomic=1x201+9x409, smoke=OK).`);
