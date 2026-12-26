# Fluidez de interfaz en Chromium — Simulador de Redes

Este informe mide **la fluidez de la interfaz (DOM/SVG)** por separado del benchmark de cómputo del motor JS/WASM documentado en [BENCHMARK_REDES_JS_WASM.md](BENCHMARK_REDES_JS_WASM.md).

## 1. Entorno de medición

| Parámetro | Valor |
| --- | --- |
| Sistema operativo | `win32 10.0.26300` |
| CPU | `11th Gen Intel(R) Core(TM) i5-11400 @ 2.60GHz` |
| RAM | `15.9 GB` |
| Chromium (Playwright) | `141.0.7390.37` |
| Herramienta | `node tools/bench-redes-ui.mjs` |

## 2. Causas medidas antes de optimizar (`77ccf3e`)

- En `js/redes-lab-view.js`, `pointermove` invocaba `syncLinkGeometry()` directamente en cada evento sin agrupar por `requestAnimationFrame`.
- `syncLinkGeometry()` ejecutaba `svg.replaceChildren()` y recreaba los **83 enlaces × 4 elementos SVG** incluso al mover un nodo conectado a solo 4 enlaces (**12 390 mutaciones `childList`** en 25 movimientos).
- Abrir o cerrar el inspector lateral llamaba a `render()`, reconstruyendo todos los nodos y enlaces del lienzo (**27.3 ms** en la topología mediana).

## 3. Cambios aplicados

1. **Caché de elementos SVG por enlace (`activeLinkCache`)** y función `updateLinksForNode(nodeId, posMap)` que solo actualiza coordenadas (`x1/y1/x2/y2` y `points`) de los enlaces conectados al nodo arrastrado o movido por teclado.
2. **Agrupación de `pointermove` con `requestAnimationFrame`** (`dragRafId`), persistiendo coordenadas (`E.moveNode` + `persist()`) únicamente en `pointerup`.
3. **Actualización incremental del inspector (`refreshInspectorOnly`)** al abrir, cerrar o cambiar el equipo seleccionado en modo selección, evitando reconstruir el lienzo y preservando el foco de teclado.
4. **Movimiento por teclado** leyendo la posición vigente (`E.findNode(state, n.id)`) y actualizando solo los cables del nodo sin destruir el botón enfocado.

## 4. Comparación real antes vs. después

| Escenario | Métrica | Antes (`77ccf3e`) | Después | Mejora |
| --- | --- | ---: | ---: | --- |
| **LAN pequeña** (4 nodos, 2 enlaces) | `pointermove` mediana / p95 / máx | `0.7 / 0.9 / 1.4 ms` | `0.0 / 0.1 / 0.1 ms` | −90 % |
| | Mutaciones `childList` en SVG | `384` | `0` | −100 % |
| | Mutaciones `attributes` en SVG | `48` | `20` | −58 % |
| | Apertura menú de puertos | `6.3 ms` (lienzo intacto) | `6.0 ms` (lienzo intacto) | −5 % |
| | Apertura inspector lateral | `11.3 ms` (reconstruía lienzo) | `10.2 ms` (lienzo intacto) | Sin rebuild |
| **Topología mediana** (24 sw, 60 hosts, 83 enlaces) | `pointermove` mediana / p95 / máx | `3.4 / 5.1 / 12.1 ms` | `0.0 / 0.0 / 0.1 ms` | −99 % |
| | Mutaciones `childList` en SVG | `12 390` | `0` | −100 % |
| | Mutaciones `attributes` en SVG | `48` | `44` | −8 % |
| | Apertura menú de puertos | `11.5 ms` (lienzo intacto) | `4.6 ms` (lienzo intacto) | −60 % |
| | Apertura inspector lateral | `27.3 ms` (reconstruía lienzo) | `6.3 ms` (lienzo intacto) | −77 % |

## 5. Nota de separación frente al benchmark del motor JS/WASM

- Este reporte mide latencia de **renderizado, eventos de puntero, mutaciones SVG y apertura de controles en Chromium**.
- El benchmark de **cómputo puro (simulación/corrección)** y el estado del candidato Rust/WASM viven aparte en [BENCHMARK_REDES_JS_WASM.md](BENCHMARK_REDES_JS_WASM.md).
