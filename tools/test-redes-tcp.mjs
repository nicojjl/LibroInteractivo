#!/usr/bin/env node
/**
 * Verifica cálculos de retardo/transmisión/propagación, secuencia ACK de TCP
 * y existencia de la figura SVG en redes/data/tcp-retardo-diagnostico.json.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const data = JSON.parse(fs.readFileSync(path.join(ROOT, "redes/data/tcp-retardo-diagnostico.json"), "utf8"));
assert.ok(fs.existsSync(path.join(ROOT, data.figure)), "Falta figura TCP SVG");

const dp = data.delayProblem;
const txMs = (dp.packetBits / dp.bandwidthBps) * 1000;
const propMs = (dp.distanceMeters / dp.propagationSpeedMps) * 1000;
assert.equal(Math.round(txMs * 100) / 100, dp.expectedTransmissionMs);
assert.equal(Math.round(propMs * 100) / 100, dp.expectedPropagationMs);
assert.equal(Math.round((txMs + propMs) * 100) / 100, dp.expectedOneWayMs);
assert.equal(Math.round(propMs * 2 * 100) / 100, dp.expectedMinRttMs);

// Verificar avance de secuencia en PSH/ACK -> ACK
const psh = data.trace.find((e) => e.flags === "PSH/ACK");
const ack = data.trace.at(-1);
assert.equal(ack.ack, psh.seq + psh.lenBytes, "ACK final debe igualar seq + bytes recibidos");
assert.ok(data.diagnosticCase.acceptedHypotheses.length >= 2);
console.log(`✅ test-redes-tcp OK (tx=${txMs}ms, prop=${propMs}ms, oneWay=${txMs + propMs}ms, ACK=${ack.ack}, ${data.diagnosticCase.acceptedHypotheses.length} hipótesis válidas).`);
