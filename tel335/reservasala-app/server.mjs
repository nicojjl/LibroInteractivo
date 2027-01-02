#!/usr/bin/env node
/**
 * Servidor HTTP ejecutable de ReservaSala (cero dependencias externas).
 * Sirve la interfaz web, expone la API REST y persiste reservas en disco de forma atómica.
 *
 * Arranque reproducible:
 *   node tel335/reservasala-app/server.mjs
 *   node tel335/reservasala-app/server.mjs --port 4175 --data /tmp/reservas.json --allow-fault-fixture
 */
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.join(HERE, "public");
const VALID_SLOTS = new Set(["09:00-10:00", "10:00-11:00", "11:00-12:00", "14:00-15:00", "15:00-16:00"]);
const ROOMS = [
  { id: "sala-a", name: "Sala A · Pizarra", capacity: 4, floor: 1, active: true },
  { id: "sala-b", name: "Sala B · Proyector", capacity: 6, floor: 2, active: true },
  { id: "sala-c", name: "Sala C · Silenciosa", capacity: 2, floor: 2, active: false },
];
const ROOMS_BY_ID = new Map(ROOMS.map((r) => [r.id, r]));
const DEMO_USERS = new Map([
  ["u-ana", { id: "u-ana", email: "ana@reservasalas.example", role: "student" }],
  ["u-bruno", { id: "u-bruno", email: "bruno@reservasalas.example", role: "student" }],
  ["u-admin", { id: "u-admin", email: "coord@reservasalas.example", role: "admin" }],
]);
const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function parseArgs(argv) {
  const opts = {
    port: Number(process.env.PORT || 4175),
    dataFile: process.env.RESERVASALA_DATA || path.join(HERE, "data/reservas.json"),
    allowFaultFixture: argv.includes("--allow-fault-fixture") || process.env.RESERVASALA_ALLOW_FAULT === "1",
  };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--port" && argv[i + 1]) opts.port = Number(argv[++i]);
    if (argv[i] === "--data" && argv[i + 1]) opts.dataFile = path.resolve(argv[++i]);
  }
  return opts;
}

function defaultSeed() {
  return {
    version: 1,
    seq: 1003,
    idempotency: {},
    reservations: [
      {
        id: "res-1001",
        roomId: "sala-a",
        userId: "u-ana",
        date: "2026-10-15",
        slot: "10:00-11:00",
        status: "CONFIRMED",
        createdAt: "2026-10-10T14:00:00Z",
      },
      {
        id: "res-1002",
        roomId: "sala-b",
        userId: "u-bruno",
        date: "2026-10-15",
        slot: "11:00-12:00",
        status: "CANCELLED",
        createdAt: "2026-10-10T15:30:00Z",
      },
    ],
  };
}

function loadStore(dataFile) {
  if (!fs.existsSync(dataFile)) {
    fs.mkdirSync(path.dirname(dataFile), { recursive: true });
    const seed = defaultSeed();
    saveStoreAtomic(dataFile, seed);
    return seed;
  }
  const raw = JSON.parse(fs.readFileSync(dataFile, "utf8"));
  if (!Array.isArray(raw.reservations)) throw new Error("Archivo de datos inválido.");
  raw.idempotency = raw.idempotency && typeof raw.idempotency === "object" ? raw.idempotency : {};
  raw.seq = Number.isInteger(raw.seq) ? raw.seq : raw.reservations.length + 1001;
  return raw;
}

function saveStoreAtomic(dataFile, state) {
  fs.mkdirSync(path.dirname(dataFile), { recursive: true });
  const tmp = `${dataFile}.${process.pid}.${crypto.randomBytes(4).toString("hex")}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2), "utf8");
  fs.renameSync(tmp, dataFile);
}

function isValidIsoDate(val) {
  if (typeof val !== "string" || !ISO_DATE_RE.test(val)) return false;
  const [y, m, d] = val.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function validateCreateBody(body) {
  const fields = {};
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { ok: false, fields: { body: "Debe ser un objeto JSON válido." } };
  }
  const { roomId, date, slot, note } = body;
  const room = ROOMS_BY_ID.get(roomId);
  if (!room) fields.roomId = "Sala inexistente.";
  else if (!room.active) fields.roomId = "La sala seleccionada está inactiva.";
  if (!isValidIsoDate(date)) fields.date = "Usa una fecha real en formato AAAA-MM-DD.";
  if (!VALID_SLOTS.has(slot)) fields.slot = "Bloque horario no permitido.";
  if (Object.keys(fields).length) return { ok: false, fields };
  return {
    ok: true,
    data: {
      roomId,
      date,
      slot,
      note: typeof note === "string" ? note.trim().slice(0, 140) : "",
    },
  };
}

function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
  });
  res.end(data);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", (chunk) => {
      raw += chunk;
      if (raw.length > 65536) reject(new Error("BODY_TOO_LARGE"));
    });
    req.on("end", () => {
      if (!raw.trim()) return resolve({});
      try { resolve(JSON.parse(raw)); } catch { reject(new Error("INVALID_JSON")); }
    });
    req.on("error", reject);
  });
}

export function createReservaSalaServer({ dataFile, allowFaultFixture = false }) {
  let state = loadStore(dataFile);
  let writeChain = Promise.resolve();
  const runExclusive = (fn) => {
    const next = writeChain.then(fn, fn);
    writeChain = next.catch(() => {});
    return next;
  };

  const server = http.createServer(async (req, res) => {
    const requestId = crypto.randomUUID();
    const urlObj = new URL(req.url || "/", "http://127.0.0.1");
    const pathname = urlObj.pathname;

    try {
      if (pathname === "/api/health" && req.method === "GET") {
        return sendJson(res, 200, {
          ok: true,
          db: "ok",
          persistedCount: state.reservations.length,
          allowFaultFixture,
          requestId,
        });
      }

      if (pathname === "/api/rooms" && req.method === "GET") {
        return sendJson(res, 200, { rooms: ROOMS, requestId });
      }

      if (pathname === "/api/reservations" && req.method === "GET") {
        return sendJson(res, 200, { reservations: state.reservations, requestId });
      }

      if (pathname === "/api/reservations" && req.method === "POST") {
        const userId = String(req.headers["x-demo-user"] || "u-ana");
        const user = DEMO_USERS.get(userId);
        if (!user) {
          return sendJson(res, 401, { code: "UNAUTHORIZED", message: "Usuario sintético no válido.", requestId });
        }
        if (allowFaultFixture && req.headers["x-simulate-fault"] === "500") {
          return sendJson(res, 500, {
            code: "INTERNAL_ERROR",
            message: "Fallo controlado de prueba (fixture 500). No se modificaron datos.",
            requestId,
          });
        }
        let body;
        try { body = await readJsonBody(req); } catch {
          return sendJson(res, 400, { code: "INVALID_JSON", message: "El cuerpo debe ser JSON válido.", requestId });
        }
        const valid = validateCreateBody(body);
        if (!valid.ok) {
          return sendJson(res, 422, { code: "VALIDATION_ERROR", message: "Revisa los campos enviados.", fields: valid.fields, requestId });
        }
        const idemKey = String(req.headers["idempotency-key"] || "").trim();
        const outcome = await runExclusive(async () => {
          if (idemKey && state.idempotency[idemKey]) {
            const existing = state.reservations.find((r) => r.id === state.idempotency[idemKey]);
            if (existing) return { status: 200, body: { ...existing, idempotentReplay: true, requestId } };
          }
          const clash = state.reservations.some(
            (r) => r.status === "CONFIRMED" && r.roomId === valid.data.roomId && r.date === valid.data.date && r.slot === valid.data.slot
          );
          if (clash) {
            return {
              status: 409,
              body: { code: "SLOT_CONFLICT", message: "Ese bloque ya está confirmado para la sala seleccionada.", requestId },
            };
          }
          const record = {
            id: `res-${state.seq++}`,
            roomId: valid.data.roomId,
            date: valid.data.date,
            slot: valid.data.slot,
            note: valid.data.note,
            userId: user.id,
            status: "CONFIRMED",
            createdAt: new Date().toISOString(),
          };
          state.reservations.push(record);
          if (idemKey) state.idempotency[idemKey] = record.id;
          saveStoreAtomic(dataFile, state);
          return { status: 201, body: { ...record, requestId } };
        });
        return sendJson(res, outcome.status, outcome.body);
      }

      const cancelMatch = /^\/api\/reservations\/([^/]+)\/cancel$/.exec(pathname);
      if (cancelMatch && req.method === "PATCH") {
        const userId = String(req.headers["x-demo-user"] || "u-ana");
        const user = DEMO_USERS.get(userId);
        if (!user) return sendJson(res, 401, { code: "UNAUTHORIZED", message: "Usuario sintético no válido.", requestId });
        const targetId = decodeURIComponent(cancelMatch[1]);
        const outcome = await runExclusive(async () => {
          const rec = state.reservations.find((r) => r.id === targetId);
          if (!rec) return { status: 404, body: { code: "NOT_FOUND", message: "Reserva no encontrada.", requestId } };
          if (rec.userId !== user.id && user.role !== "admin") {
            return { status: 403, body: { code: "FORBIDDEN", message: "Solo el dueño o admin puede cancelar.", requestId } };
          }
          rec.status = "CANCELLED";
          saveStoreAtomic(dataFile, state);
          return { status: 200, body: { ...rec, requestId } };
        });
        return sendJson(res, outcome.status, outcome.body);
      }

      if (req.method === "GET") {
        const rel = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
        const filePath = path.join(PUBLIC_DIR, rel);
        if (filePath.startsWith(PUBLIC_DIR) && fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
          res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
          fs.createReadStream(filePath).pipe(res);
          return;
        }
      }
      sendJson(res, 404, { code: "NOT_FOUND", message: "Ruta no encontrada.", requestId });
    } catch {
      sendJson(res, 500, { code: "INTERNAL_ERROR", message: "Error interno del servidor.", requestId });
    }
  });

  return server;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  const srv = createReservaSalaServer(opts);
  srv.listen(opts.port, "127.0.0.1", () => {
    const addr = srv.address();
    console.log(`RESERVASALA_READY http://127.0.0.1:${addr.port} data=${opts.dataFile} faultFixture=${opts.allowFaultFixture}`);
  });
}
