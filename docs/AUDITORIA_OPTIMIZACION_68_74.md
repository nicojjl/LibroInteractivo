# Auditoría de Optimización · INF30625 (Encargos 68–74)

- **Estado verificado por `npm run test:optimizacion`:** Matriz **INF30625 v1.0.0** — 14/14 contenidos oficiales, **13 unidades (`O0`–`O12`)**, **29 clases**, 17 semanas, **104 ejercicios de banco**, **56 ítems de controles (`C1`–`C7`, formas A/B)**, **6 simulacros de certamen final** y **3 proyectos** (`p1-andescircuits`, `p2-telered`, `p3-servitec`).
- **Calidad psicométrica medida en `C1`–`C7` (A/B):** sesgo `longest` entre **0 % y 30 %** (muy por debajo del límite de 40 %); estrategia de azar **25 %–31.5 %**; dominio esperado **70 %–72.6 %**.

## Mapa de cumplimiento (68–74)

| # | Encargo | Evidencia verificada en el repositorio | Estado |
|---|---|---|---|
| 68 | Reestructurar clases alrededor del problema | Referencias editoriales `opt-o0-2` y `opt-o9-2` ya reordenadas con «Situación problema → Desarrollo del ejemplo → Comprobación», diferenciando prosa, código y LaTeX (`test-optimizacion` + `test-ui-lote2`). | Cubierto |
| 69 | Derivar cada modelo desde su enunciado | `optimizacion/data/catalog.json` + `ejercicios-bank.json` (104 ítems) con conjuntos, parámetros, variables, unidades y restricciones explícitas en `O0`–`O4`. | Cubierto |
| 70 | Gráficos que permitan predecir | `optimizacion/semiplano.svg` junto a la derivación en `#opt-o0-2` y visualizaciones interactivas (`js/optimizacion-visualizaciones.js`) con alternativa textual y lectura comprobada a 390 px. | Cubierto |
| 71 | Factibilidad, optimalidad y casos especiales | `O1`–`O3` y `js/optimizacion-solver.js` distinguen solución única, óptimos múltiples e infactibilidad; `O4`–`O5` cubren PLE/binarias y Branch & Bound con árbol interactivo. | Cubierto |
| 72 | Modelo multiperíodo | `proyectos.json` (`p1`–`p3`) y `O7`–`O9` tratan balances de inventario/flujo entre períodos con tablas verificables. | Cubierto |
| 73 | Conectar formulación con cálculo reproducible | `blood/optimizacion/kernels.mjs`, `assets/optimizacion-blood.wasm` y `mini-labs.json` conectan formulación y solución reproducible con validación de unidades y casos límite. | Cubierto |
| 74 | Reforzar certámenes de Optimización | `controles.json` (7 controles × A/B) y `certamen-final.json` (6 simulacros) preservan reglas de intento y evalúan traducción, interpretación, verificación e infactibilidad (`longest <= 30 %`). | Cubierto |

## Observación pendiente para una siguiente iteración editorial
- Revisar en lotes futuros si alguna clase intermedia de `O6`–`O8` (fuera de los pilotos `O0-2` y `O9-2`) conserva rótulos repetidos heredados antes de ampliar nuevos gráficos.
