#!/usr/bin/env node
/**
 * Comparativa controlada de formatos para el índice de búsqueda:
 *   1. Control actual: data/search-index.json ({"version":1,"gzip":"base64..."})
 *   2. Binario gzip directo: .bin.gz (descomprimido con DecompressionStream("gzip"))
 *   3. JSON plano servido por HTTP con gzip-6 / Brotli-11 (simulando GitHub Pages)
 *   4. Particionado por curso (Python vs Inglés vs Certámenes), medido por separado y global
 *
 * Mide en Chromium real (5 corridas por formato, contexto limpio):
 *   - Bytes transferidos (wire) y decodificados
 *   - Tiempo de descarga, descompresión, parseo + prepareSearchIndex y primera búsqueda ("bucle", "sintesis", "listening")
 *   - Memoria JS heap antes/después (performance.memory)
 *   - Verificación de paridad exacta de resultados entre formatos (con/sin tildes, multicurso, enlaces)
 *
 * Uso: node tools/bench-search.mjs [--runs=5]
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";
import { prepareSearchIndex, searchIndex } from "../js/search.worker.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const RUNS = Math.max(1, Number((process.argv.find((a) => a.startsWith("--runs=")) || "--runs=5").split("=")[1]) || 5);

const controlBuf = fs.readFileSync(path.join(ROOT, "data/search-index.json"));
const controlObj = JSON.parse(controlBuf.toString("utf8"));
const binGzBuf = Buffer.from(controlObj.gzip, "base64");
const plainBuf = zlib.gunzipSync(binGzBuf);
const plainRows = JSON.parse(plainBuf.toString("utf8"));

const controlGz = zlib.gzipSync(controlBuf, { level: 6 });
const controlBr = zlib.brotliCompressSync(controlBuf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } });
const plainGz6 = zlib.gzipSync(plainBuf, { level: 6 });
const plainGz9 = zlib.gzipSync(plainBuf, { level: 9 });
const plainBr11 = zlib.brotliCompressSync(plainBuf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } });
const plainBr5 = zlib.brotliCompressSync(plainBuf, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 5 } });

// Particionado por curso
const parts = { python: [], ingles: [], certamen: [] };
for (const row of plainRows) {
  const id = String(row[0] || "");
  if (id.startsWith("ingles-")) parts.ingles.push(row);
  else if (id.startsWith("certamen-")) parts.certamen.push(row);
  else parts.python.push(row);
}
const partBufs = Object.fromEntries(
  Object.entries(parts).map(([k, rows]) => {
    const raw = Buffer.from(JSON.stringify(rows));
    return [k, {
      entries: rows.length,
      raw,
      gz6: zlib.gzipSync(raw, { level: 6 }),
      br11: zlib.brotliCompressSync(raw, { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 11 } }),
    }];
  })
);

function stats(arr) {
  const s = [...arr].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  const med = s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
  return { median: Math.round(med * 100) / 100, min: Math.round(s[0] * 100) / 100, max: Math.round(s[s.length - 1] * 100) / 100 };
}

const server = http.createServer((req, res) => {
  const u = (req.url || "/").split("?")[0];
  res.setHeader("Cache-Control", "no-store");
  if (u === "/") {
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
    res.end("<!doctype html><html><body>ok</body></html>");
  } else if (u === "/worker.mjs") {
    res.writeHead(200, { "Content-Type": "application/javascript; charset=utf-8" });
    fs.createReadStream(path.join(ROOT, "js/search.worker.mjs")).pipe(res);
  } else if (u === "/idx-control.json") {
    res.writeHead(200, { "Content-Type": "application/json", "Content-Encoding": "gzip", "Content-Length": String(controlGz.length) });
    res.end(controlGz);
  } else if (u === "/idx-control-identity.json") {
    res.writeHead(200, { "Content-Type": "application/json", "Content-Length": String(controlBuf.length) });
    res.end(controlBuf);
  } else if (u === "/idx-bin.gz") {
    res.writeHead(200, { "Content-Type": "application/gzip", "Content-Length": String(binGzBuf.length) });
    res.end(binGzBuf);
  } else if (u === "/idx-plain-gz6.json") {
    res.writeHead(200, { "Content-Type": "application/json", "Content-Encoding": "gzip", "Content-Length": String(plainGz6.length) });
    res.end(plainGz6);
  } else if (u === "/idx-plain-br11.json") {
    res.writeHead(200, { "Content-Type": "application/json", "Content-Encoding": "br", "Content-Length": String(plainBr11.length) });
    res.end(plainBr11);
  } else if (u.startsWith("/part/")) {
    const k = u.slice(6).replace(/\.json$/, "");
    const p = partBufs[k];
    if (!p) { res.writeHead(404); res.end(); return; }
    res.writeHead(200, { "Content-Type": "application/json", "Content-Encoding": "br", "Content-Length": String(p.br11.length) });
    res.end(p.br11);
  } else {
    res.writeHead(404); res.end();
  }
});

await new Promise((r) => server.listen(0, "127.0.0.1", r));
const baseUrl = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ headless: true });

try {
  // Referencia esperada para paridad exacta
  const refIdx = prepareSearchIndex(plainRows);
  const queries = ["bucle", "sintesis", "listening", "present simple", "certamen"];
  const expected = Object.fromEntries(queries.map((q) => [q, searchIndex(refIdx, q).matches.map((m) => m.id)]));

  const variants = [
    { name: "control (base64-in-JSON, HTTP gzip)", mode: "control", url: "/idx-control.json", wireBytes: controlGz.length },
    { name: "control (base64-in-JSON, sin HTTP comp)", mode: "control", url: "/idx-control-identity.json", wireBytes: controlBuf.length },
    { name: "binario .gz + DecompressionStream", mode: "bingz", url: "/idx-bin.gz", wireBytes: binGzBuf.length },
    { name: "JSON plano (HTTP gzip-6)", mode: "plain", url: "/idx-plain-gz6.json", wireBytes: plainGz6.length },
    { name: "JSON plano (HTTP Brotli-11)", mode: "plain", url: "/idx-plain-br11.json", wireBytes: plainBr11.length },
    { name: "Particionado 3 cursos (HTTP Brotli-11)", mode: "split", urls: ["/part/python.json", "/part/ingles.json", "/part/certamen.json"], wireBytes: partBufs.python.br11.length + partBufs.ingles.br11.length + partBufs.certamen.br11.length },
  ];

  const report = {
    sizesBytes: {
      controlRaw: controlBuf.length,
      controlGzip6: controlGz.length,
      controlBrotli11: controlBr.length,
      binaryGz: binGzBuf.length,
      plainRaw: plainBuf.length,
      plainGzip6: plainGz6.length,
      plainGzip9: plainGz9.length,
      plainBrotli5: plainBr5.length,
      plainBrotli11: plainBr11.length,
      partitions: Object.fromEntries(
        Object.entries(partBufs).map(([k, v]) => [k, { entries: v.entries, raw: v.raw.length, gz6: v.gz6.length, br11: v.br11.length }])
      ),
    },
    runsPerVariant: RUNS,
    variants: [],
  };

  for (const v of variants) {
    const runs = [];
    for (let i = 0; i < RUNS; i++) {
      const ctx = await browser.newContext();
      const page = await ctx.newPage();
      await page.goto(baseUrl);
      const res = await page.evaluate(async ({ variant, qs }) => {
        const { prepareSearchIndex, searchIndex } = await import("/worker.mjs");
        const heapBefore = performance.memory ? performance.memory.usedJSHeapSize : 0;
        const t0 = performance.now();
        let rows;
        let tFetch = 0;
        let tDecomp = 0;
        let tParse = 0;

        if (variant.mode === "control") {
          const resp = await fetch(variant.url);
          const payload = await resp.json();
          const t1 = performance.now();
          tFetch = t1 - t0;
          const binary = atob(payload.gzip);
          const bytes = new Uint8Array(binary.length);
          for (let j = 0; j < binary.length; j++) bytes[j] = binary.charCodeAt(j);
          const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
          const text = await new Response(stream).text();
          const t2 = performance.now();
          tDecomp = t2 - t1;
          rows = JSON.parse(text);
          tParse = performance.now() - t2;
        } else if (variant.mode === "bingz") {
          const resp = await fetch(variant.url);
          const buf = await resp.arrayBuffer();
          const t1 = performance.now();
          tFetch = t1 - t0;
          const stream = new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"));
          const text = await new Response(stream).text();
          const t2 = performance.now();
          tDecomp = t2 - t1;
          rows = JSON.parse(text);
          tParse = performance.now() - t2;
        } else if (variant.mode === "plain") {
          const resp = await fetch(variant.url);
          const text = await resp.text();
          const t1 = performance.now();
          tFetch = t1 - t0;
          rows = JSON.parse(text);
          tParse = performance.now() - t1;
        } else if (variant.mode === "split") {
          const texts = await Promise.all(variant.urls.map((u) => fetch(u).then((r) => r.text())));
          const t1 = performance.now();
          tFetch = t1 - t0;
          rows = texts.flatMap((t) => JSON.parse(t));
          tParse = performance.now() - t1;
        }

        const tPrep0 = performance.now();
        const index = prepareSearchIndex(rows);
        const tPrep = performance.now() - tPrep0;

        const tQ0 = performance.now();
        const hits = {};
        for (const q of qs) {
          hits[q] = searchIndex(index, q).matches.map((m) => m.id);
        }
        const tQuery = performance.now() - tQ0;
        const totalMs = performance.now() - t0;
        const heapAfter = performance.memory ? performance.memory.usedJSHeapSize : 0;

        return {
          fetchMs: tFetch,
          decompMs: tDecomp,
          parseMs: tParse,
          prepMs: tPrep,
          queryAllMs: tQuery,
          totalMs,
          heapDeltaMB: (heapAfter - heapBefore) / (1024 * 1024),
          hits,
        };
      }, { variant: v, qs: queries });

      // Paridad exacta de resultados
      for (const q of queries) {
        assert.deepEqual(res.hits[q], expected[q], `Divergencia en ${v.name} para "${q}"`);
      }
      runs.push(res);
      await ctx.close();
    }

    report.variants.push({
      name: v.name,
      wireBytes: v.wireBytes,
      requests: v.mode === "split" ? v.urls.length : 1,
      fetchMs: stats(runs.map((r) => r.fetchMs)),
      decompMs: stats(runs.map((r) => r.decompMs)),
      parseMs: stats(runs.map((r) => r.parseMs)),
      prepMs: stats(runs.map((r) => r.prepMs)),
      queryAllMs: stats(runs.map((r) => r.queryAllMs)),
      totalMs: stats(runs.map((r) => r.totalMs)),
      heapDeltaMB: stats(runs.map((r) => r.heapDeltaMB)),
    });
  }

  console.log(JSON.stringify(report, null, 2));
} finally {
  await browser.close();
  server.close();
}
