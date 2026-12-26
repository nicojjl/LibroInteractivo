# Benchmark del simulador de Redes: JavaScript actual vs. candidato Rust/WASM

**Decisión actual:** **JavaScript permanece como motor activo principal.**

Motivo transparente: en este equipo Windows no está instalado el toolchain de Rust (`rustc`, `cargo`, `wasm-pack`, `rustup` ausentes). Por lo tanto, **no se ejecutó `cargo test` ni se publican mediciones WASM inventadas**. Además, los números reales medidos sobre el motor JavaScript actual muestran latencias interactivas de un solo fotograma (~15 ms) y tamaño comprimido muy reducido (~20.3 KB gzip bajo demanda).

## 1. Entorno real de medición

| Parámetro | Valor |
| --- | --- |
| Sistema operativo | `win32 10.0.26300 (x64)` |
| CPU | `11th Gen Intel(R) Core(TM) i5-11400 @ 2.60GHz (12 hilos)` |
| RAM | `15.9 GB` |
| Node.js | `v24.20.0` |
| Chromium (Playwright) | `141.0.7390.37` |
| Herramienta | `node tools/bench-redes-js.mjs` |
| Toolchain Rust local | `MISSING` (`rustc`, `cargo`, `wasm-pack`, `rustup` no instalados) |

## 2. Tamaños transferidos (carga diferida, 0 B en núcleo JS / precache SW)

| Recurso | Raw (bytes) | Gzip (bytes) |
| --- | ---: | ---: |
| `js/redes-engine.js` | 59 644 B | 14 469 B |
| `js/redes-grader.js` | 21 464 B | 5 857 B |
| **Subtotal motor + corrector** | **81 108 B** | **20 326 B** |
| `js/redes-lab-view.js` | 56 044 B | 14 720 B |
| `css/redes.css` | 11 128 B | 2 614 B |
| `redes/data/labs.json` | 46 250 B | 7 366 B |

## 3. JavaScript actual vs. candidato Rust/WASM

| Métrica | JS mediana | JS p95 | Rust/WASM | Estado |
| --- | ---: | ---: | --- | --- |
| Cold start TTI (`#redes-m08-lab`) | `207.593 ms` | — | _no medido_ | Pendiente de toolchain Rust |
| Warm start TTI (5 muestras) | `55.745 ms` | `56.255 ms` | _no medido_ | Pendiente de toolchain Rust |
| UI `Enviar ping` → frame DOM (15 muestras) | `15.200 ms` | `15.600 ms` | _no medido_ | Pendiente de toolchain Rust |
| UI `Corregir certamen` → rúbrica (10 muestras) | `15.100 ms` | `16.400 ms` | _no medido_ | Pendiente de toolchain Rust |
| Node `prac-m08-taller` ping (200 iter.) | `0.025 ms` | `0.041 ms` | _no medido_ | Pendiente de toolchain Rust |
| Node `M08 Variante A` calificación (200 iter.) | `1.617 ms` | `2.825 ms` | _no medido_ | Pendiente de toolchain Rust |
| Node `M08 Variante B` calificación (200 iter.) | `1.557 ms` | `1.947 ms` | _no medido_ | Pendiente de toolchain Rust |
| Node Topología mediana (24 sw / 60 hosts) ping VLAN 10 | `6.684 ms` | `7.458 ms` | _no medido_ | Pendiente de toolchain Rust |
| Node Topología mediana (24 sw / 60 hosts) ping aislado | `0.383 ms` | `0.520 ms` | _no medido_ | Pendiente de toolchain Rust |
| Node Topología mediana (24 sw / 60 hosts) broadcast | `0.049 ms` | `0.077 ms` | _no medido_ | Pendiente de toolchain Rust |

## 4. Hallazgo principal de rendimiento

El costo de `6.684 ms` en la topología mediana (24 switches / 60 hosts) **no** proviene del BFS ni de la lógica de red (`medBroadcast = 0.049 ms`), sino de `clone = (x) => JSON.parse(JSON.stringify(x))` ejecutado en cada llamada de `stepSimulation()` dentro de `runAll()`. En los escenarios reales de clase y certamen (≤ 6 equipos), JavaScript ya opera en **0.025 ms – 1.617 ms**.

## 5. Candidato Rust/WASM incluido y cómo activarlo en el futuro

Se dejó preparado el crate candidato en `rust/redes-wasm/`:
- `rust/redes-wasm/rust-toolchain.toml` (toolchain fijada `1.82.0`, target `wasm32-unknown-unknown`)
- `rust/redes-wasm/Cargo.toml` (sin dependencias pesadas, perfil release optimizado por tamaño)
- `rust/redes-wasm/src/lib.rs` (contrato versionado `SCHEMA_VERSION = 1`, paridad IPv4/VLSM/IPv6 y pruebas unitarias)
- `.github/workflows/redes-wasm.yml` (workflow para ejecutar `cargo test` y compilar `.wasm` en CI)

### Criterio para promover WASM a motor principal

1. Ejecutar en un entorno con Rust `1.82.0` (`cargo test` y `cargo build --release --target wasm32-unknown-unknown`).
2. Completar el port de BFS L2/VLAN, L3, DHCP, DNS y los 8 evaluadores con tests de paridad exacta frente a `js/redes-engine.js` y `js/redes-grader.js`.
3. Verificar tamaño comprimido, carga bajo demanda sin entrar en `PRECACHE_SHELL`, versionado en SW y **ventaja medible** en mediana/p95 respecto a JS (incluyendo una versión JS sin serialización redundante en `runAll`).
4. Evaluar Web Worker solo si la latencia real supera un frame (16 ms) en topologías grandes.
