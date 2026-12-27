# Benchmark de referencia v1 — Laboratorio actual antes del port Rust/WASM

Medición reproducible capturada el `2026-12-26T20:05:10Z` sobre el commit `3ad05a0` (`redes-rust-wasm`) usando `node tools/bench-redes-baseline-v1.mjs`.

## 1. Equipo y navegador

| Parámetro | Valor |
| --- | --- |
| Sistema operativo | `win32 10.0.26300 (x64)` |
| CPU | `11th Gen Intel(R) Core(TM) i5-11400 @ 2.60GHz (12 hilos)` |
| RAM | `15.9 GB` |
| Chromium (Playwright) | `141.0.7390.37` |

## 2. Apertura del laboratorio libre (`#redes-laboratorio`)

| Acción observable | Repeticiones | Mediana | p95 | Máx |
| --- | ---: | ---: | ---: | ---: |
| Apertura inicial (frío) hasta botón `+ PC` listo | 1 | `210.0 ms` | — | `210.0 ms` |
| Colocar primer `PC` (clic → frame DOM) | 1 | `23.4 ms` | — | `23.4 ms` |
| Aperturas posteriores (caliente) hasta `+ PC` listo | 6 | `25.0 ms` | `27.0 ms` | `53.0 ms` |

## 3. Escenarios de referencia (separando simular, serializar y dibujar)

### LAN de clase (`PC-1 ↔ Switch-0 ↔ PC-2` · 3 nodos, 2 enlaces, 15 repeticiones)

| Operación | n | Mediana | p95 | Máx |
| --- | ---: | ---: | ---: | ---: |
| Respuesta menú de puertos (`Ethernet`) | 15 | `9.8 ms` | `10.9 ms` | `11.0 ms` |
| Arrastre con enlaces (`pointermove` agrupado con `rAF`) | 25 | `0.0 ms` | `0.0 ms` | `0.1 ms` |
| Ping completo — **simular** | 15 | `0.3 ms` | `0.5 ms` | `1.2 ms` |
| Ping completo — **serializar** (JSON eventos + resumen) | 15 | `0.0 ms` | `0.0 ms` | `0.1 ms` |
| Ping completo — **dibujar** (lista DOM de eventos) | 15 | `0.0 ms` | `0.1 ms` | `0.1 ms` |

### Topología mediana (24 switches, 60 hosts, 83 enlaces, 10 repeticiones)

| Operación | n | Mediana | p95 | Máx |
| --- | ---: | ---: | ---: | ---: |
| Respuesta menú de puertos (`Ethernet` en `SW-Core`) | 10 | `6.0 ms` | `7.7 ms` | `8.9 ms` |
| Arrastre con enlaces (`SW-Core`, `pointermove` + `rAF`) | 25 | `0.0 ms` | `0.0 ms` | `0.1 ms` |
| Ping completo (`pc-0 → pc-58`) — **simular** | 10 | `5.1 ms` | `6.9 ms` | `6.9 ms` |
| Ping completo — **serializar** | 10 | `0.0 ms` | `0.1 ms` | `0.1 ms` |
| Ping completo — **dibujar** | 10 | `0.0 ms` | `0.1 ms` | `0.2 ms` |

## 4. Lectura técnica para el port Rust/WASM

- En la **LAN de clase**, todo el recorrido (simular + serializar + dibujar) suma **~0.3 ms**; la apertura en frío domina (`210 ms`).
- En la **topología mediana** (`84` nodos, `83` enlaces), el costo medible está en **simular (`5.1 ms` mediana / `6.9 ms` p95)**, causado principalmente por la clonación JSON en cada paso de `runAll()`; serializar y dibujar eventos quedan en `≤ 0.2 ms`.
- La fluidez de arrastre (`≤ 0.1 ms` por evento) ya está resuelta en el lienzo tras `5e71152`.
