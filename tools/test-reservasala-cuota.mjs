#!/usr/bin/env node
/**
 * Prueba de la regla inédita de ReservaSala: máximo 2 reservas CONFIRMED por usuario y día.
 * Verifica explícitamente que:
 *   1) El servidor base (server.mjs) FALLA la regla (permite la 3.ª reserva -> 201).
 *   2) La solución de referencia (server-referencia.mjs) PASA la regla:
 *      - rechaza la 3.ª reserva con 409 USER_DAILY_QUOTA_EXCEEDED sin crear registro
 *      - otro usuario y otro día conservan su propio cupo
 *      - una reserva CANCELLED no consume cupo
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createReservaSalaServer } from "../tel335/reservasala-app/server.mjs";
import { createReservaSalaRefServer } from "../tel335/reservasala-app/server-referencia.mjs";

async function start(factory) {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "reservasala-cuota-"));
  const dataFile = path.join(tmpDir, "reservas.json");
  const srv = factory({ dataFile, allowFaultFixture: true });
  await new Promise((r) => srv.listen(0, "127.0.0.1", r));
  const base = `http://127.0.0.1:${srv.address().port}`;
  return {
    base,
    dataFile,
    close: async () => {
      await new Promise((r) => srv.close(r));
      fs.rmSync(tmpDir, { recursive: true, force: true });
    },
  };
}

async function postRes(base, user, payload) {
  const res = await fetch(`${base}/api/reservations`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-demo-user": user },
    body: JSON.stringify(payload),
  });
  return { status: res.status, body: await res.json() };
}

async function listRes(base) {
  const res = await fetch(`${base}/api/reservations`);
  return (await res.json()).reservations;
}

// 1) Contra servidor base: debe FALLAR la regla (acepta la 3.ª reserva el mismo día)
const starter = await start(createReservaSalaServer);
try {
  const r1 = await postRes(starter.base, "u-ana", { roomId: "sala-a", date: "2026-11-10", slot: "09:00-10:00" });
  const r2 = await postRes(starter.base, "u-ana", { roomId: "sala-a", date: "2026-11-10", slot: "10:00-11:00" });
  const r3 = await postRes(starter.base, "u-ana", { roomId: "sala-a", date: "2026-11-10", slot: "11:00-12:00" });
  assert.equal(r1.status, 201);
  assert.equal(r2.status, 201);
  assert.equal(r3.status, 201, "El servidor base aún no implementa el límite de 2 reservas/día (fallo esperado)");
  const anaDay = (await listRes(starter.base)).filter((r) => r.userId === "u-ana" && r.date === "2026-11-10" && r.status === "CONFIRMED");
  assert.equal(anaDay.length, 3);
  console.log("  ✓ Servidor base falla la regla inédita (aceptó 3/2 reservas confirmadas para u-ana en 2026-11-10).");
} finally {
  await starter.close();
}

// 2) Contra solución de referencia: debe PASAR todos los casos
const ref = await start(createReservaSalaRefServer);
try {
  const r1 = await postRes(ref.base, "u-ana", { roomId: "sala-a", date: "2026-11-10", slot: "09:00-10:00" });
  const r2 = await postRes(ref.base, "u-ana", { roomId: "sala-a", date: "2026-11-10", slot: "10:00-11:00" });
  assert.equal(r1.status, 201);
  assert.equal(r2.status, 201);

  const beforeReject = (await listRes(ref.base)).length;
  const r3 = await postRes(ref.base, "u-ana", { roomId: "sala-a", date: "2026-11-10", slot: "11:00-12:00" });
  assert.equal(r3.status, 409);
  assert.equal(r3.body.code, "USER_DAILY_QUOTA_EXCEEDED");
  const afterReject = await listRes(ref.base);
  assert.equal(afterReject.length, beforeReject, "El rechazo no debe crear ninguna reserva");
  assert.equal(afterReject.filter((r) => r.userId === "u-ana" && r.date === "2026-11-10" && r.status === "CONFIRMED").length, 2);

  // Otro usuario mantiene su cupo el mismo día
  const b1 = await postRes(ref.base, "u-bruno", { roomId: "sala-b", date: "2026-11-10", slot: "14:00-15:00" });
  assert.equal(b1.status, 201);

  // Mismo usuario mantiene su cupo otro día
  const aNext = await postRes(ref.base, "u-ana", { roomId: "sala-a", date: "2026-11-11", slot: "09:00-10:00" });
  assert.equal(aNext.status, 201);

  // Cancelar una reserva libera el cupo
  const cancelRes = await fetch(`${ref.base}/api/reservations/${r1.body.id}/cancel`, {
    method: "PATCH",
    headers: { "x-demo-user": "u-ana" },
  });
  assert.equal(cancelRes.status, 200);
  const r4 = await postRes(ref.base, "u-ana", { roomId: "sala-a", date: "2026-11-10", slot: "11:00-12:00" });
  assert.equal(r4.status, 201);

  console.log("✅ test-reservasala-cuota OK (base falla como se esperaba; referencia bloquea 3.ª sin crear registro, aísla usuario/día y libera al cancelar).");
} finally {
  await ref.close();
}
