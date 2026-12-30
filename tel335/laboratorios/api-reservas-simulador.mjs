/**
 * Simulador local (sin infraestructura externa) del contrato API y persistencia
 * de ReservaSala. Permite reproducir la carrera de doble reserva concurrente
 * (leer-luego-escribir) frente a una restricción única parcial atómica.
 */
import crypto from "node:crypto";

const VALID_SLOTS = new Set(["09:00-10:00", "10:00-11:00", "11:00-12:00", "14:00-15:00", "15:00-16:00"]);
const ACTIVE_ROOMS = new Set(["sala-a", "sala-b"]);
const ALL_ROOMS = new Set(["sala-a", "sala-b", "sala-c"]);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidIsoDate(val) {
  if (typeof val !== "string" || !ISO_DATE_RE.test(val)) return false;
  const [y, m, d] = val.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function makeError(status, code, message, requestId, fields) {
  const body = { code, message, requestId };
  if (fields && Object.keys(fields).length > 0) body.fields = fields;
  return { status, body };
}

function validateCreateBody(body) {
  const fields = {};
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, fields: { body: "Debe ser un objeto JSON válido." } };
  }
  const { roomId, date, slot } = body;
  if (!ALL_ROOMS.has(roomId)) fields.roomId = "Sala inexistente.";
  else if (!ACTIVE_ROOMS.has(roomId)) fields.roomId = "La sala seleccionada está inactiva.";

  if (!isValidIsoDate(date)) fields.date = "Usa una fecha real en formato AAAA-MM-DD.";
  if (!VALID_SLOTS.has(slot)) fields.slot = "Bloque horario no permitido.";

  if (Object.keys(fields).length > 0) return { ok: false, fields };
  // Lista blanca estricta: ignora cualquier status/userId/total enviados por el cliente.
  return { ok: true, data: { roomId, date, slot } };
}

function slotKey(r) {
  return `${r.roomId}|${r.date}|${r.slot}`;
}

export function createNaiveStore() {
  const rows = new Map();
  const idempotency = new Map();
  let seq = 1001;

  return {
    mode: "naive",
    async ping() { return true; },
    async insertConfirmed(input, userId, idemKey) {
      if (idemKey && idempotency.has(idemKey)) return { duplicateIdem: true, record: idempotency.get(idemKey) };
      const key = slotKey(input);
      const exists = [...rows.values()].some((r) => r.status === "CONFIRMED" && slotKey(r) === key);
      // Simula latencia de I/O entre lectura y escritura (ventana de carrera).
      await new Promise((resolve) => setTimeout(resolve, 15));
      if (exists) return { conflict: true };
      const record = {
        id: `res-${seq++}`,
        ...input,
        userId,
        status: "CONFIRMED",
        createdAt: new Date().toISOString(),
      };
      rows.set(record.id, record);
      if (idemKey) idempotency.set(idemKey, record);
      return { conflict: false, record };
    },
    async findById(id) { return rows.get(id) || null; },
    async cancel(id) {
      const r = rows.get(id);
      if (!r) return null;
      const updated = { ...r, status: "CANCELLED" };
      rows.set(id, updated);
      return updated;
    },
    async list() { return [...rows.values()]; },
  };
}

export function createAtomicStore() {
  const rows = new Map();
  const activeUniqueIndex = new Set(); // Equivale a UNIQUE(room_id, date, slot) WHERE status = 'CONFIRMED'
  const idempotency = new Map();
  let seq = 1001;

  return {
    mode: "atomic",
    async ping() { return true; },
    async insertConfirmed(input, userId, idemKey) {
      // Simula latencia previa al commit; la verificación de unicidad es atómica dentro de la transacción.
      await new Promise((resolve) => setTimeout(resolve, 15));
      if (idemKey && idempotency.has(idemKey)) {
        return { duplicateIdem: true, record: idempotency.get(idemKey) };
      }
      const key = slotKey(input);
      if (activeUniqueIndex.has(key)) return { conflict: true };
      activeUniqueIndex.add(key);
      const record = {
        id: `res-${seq++}`,
        ...input,
        userId,
        status: "CONFIRMED",
        createdAt: new Date().toISOString(),
      };
      rows.set(record.id, record);
      if (idemKey) idempotency.set(idemKey, record);
      return { conflict: false, record };
    },
    async findById(id) { return rows.get(id) || null; },
    async cancel(id) {
      const r = rows.get(id);
      if (!r) return null;
      if (r.status === "CONFIRMED") activeUniqueIndex.delete(slotKey(r));
      const updated = { ...r, status: "CANCELLED" };
      rows.set(id, updated);
      return updated;
    },
    async list() { return [...rows.values()]; },
  };
}

export function createReservationService(store) {
  const logs = [];

  function log(requestId, method, path, status, startedAt, note) {
    const entry = {
      requestId,
      method,
      path,
      status,
      durationMs: Date.now() - startedAt,
      store: store.mode,
    };
    if (note) entry.note = note;
    logs.push(entry);
  }

  return {
    logs,
    async health() {
      const requestId = crypto.randomUUID();
      const t0 = Date.now();
      const ok = await store.ping();
      const status = ok ? 200 : 503;
      log(requestId, "GET", "/api/health", status, t0);
      return { status, body: { ok, db: ok ? "ok" : "down", requestId } };
    },
    async createReservation({ user, body, idempotencyKey }) {
      const requestId = crypto.randomUUID();
      const t0 = Date.now();
      if (!user?.id) {
        log(requestId, "POST", "/api/reservations", 401, t0, "unauthenticated");
        return makeError(401, "UNAUTHORIZED", "Debes iniciar sesión para reservar.", requestId);
      }
      const valid = validateCreateBody(body);
      if (!valid.ok) {
        log(requestId, "POST", "/api/reservations", 422, t0, "validation_error");
        return makeError(422, "VALIDATION_ERROR", "Revisa los campos enviados.", requestId, valid.fields);
      }
      const res = await store.insertConfirmed(valid.data, user.id, idempotencyKey || null);
      if (res.conflict) {
        log(requestId, "POST", "/api/reservations", 409, t0, "slot_conflict");
        return makeError(409, "SLOT_CONFLICT", "Ese bloque ya está confirmado para la sala.", requestId);
      }
      const status = res.duplicateIdem ? 200 : 201;
      log(requestId, "POST", "/api/reservations", status, t0, res.duplicateIdem ? "idempotent_replay" : "created");
      return { status, body: { ...res.record, requestId } };
    },
    async cancelReservation({ user, id }) {
      const requestId = crypto.randomUUID();
      const t0 = Date.now();
      if (!user?.id) {
        log(requestId, "PATCH", `/api/reservations/${id}/cancel`, 401, t0, "unauthenticated");
        return makeError(401, "UNAUTHORIZED", "Debes iniciar sesión.", requestId);
      }
      const existing = await store.findById(id);
      if (!existing) {
        log(requestId, "PATCH", `/api/reservations/${id}/cancel`, 404, t0, "not_found");
        return makeError(404, "NOT_FOUND", "Reserva no encontrada.", requestId);
      }
      if (existing.userId !== user.id && user.role !== "admin") {
        log(requestId, "PATCH", `/api/reservations/${id}/cancel`, 403, t0, "forbidden");
        return makeError(403, "FORBIDDEN", "No tienes permiso para cancelar esta reserva.", requestId);
      }
      const updated = await store.cancel(id);
      log(requestId, "PATCH", `/api/reservations/${id}/cancel`, 200, t0, "cancelled");
      return { status: 200, body: { ...updated, requestId } };
    },
    async listReservations() {
      return store.list();
    },
  };
}

export async function runPostDeploySmoke(service) {
  const ana = { id: "u-ana", role: "student" };
  const bruno = { id: "u-bruno", role: "student" };
  const h = await service.health();
  const c1 = await service.createReservation({
    user: ana,
    body: { roomId: "sala-a", date: "2026-10-20", slot: "10:00-11:00" },
    idempotencyKey: "smoke-key-1",
  });
  const cDup = await service.createReservation({
    user: bruno,
    body: { roomId: "sala-a", date: "2026-10-20", slot: "10:00-11:00" },
  });
  const f403 = await service.cancelReservation({ user: bruno, id: c1.body.id });
  const cCancel = await service.cancelReservation({ user: ana, id: c1.body.id });
  const cReuse = await service.createReservation({
    user: bruno,
    body: { roomId: "sala-a", date: "2026-10-20", slot: "10:00-11:00" },
  });
  return {
    health: h.status,
    create: c1.status,
    conflict: cDup.status,
    forbidden: f403.status,
    cancel: cCancel.status,
    reuseCancelled: cReuse.status,
  };
}
