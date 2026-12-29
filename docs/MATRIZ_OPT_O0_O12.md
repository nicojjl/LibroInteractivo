# Matriz de extensión de Optimización (`O0–O12`, Encargo 05)

| Ruta | Concepto difícil | Apoyo disponible tras Enc. 05 | Apoyo pendiente / futuro |
| --- | --- | --- | --- |
| `opt-o0-1` | Eliminación gaussiana y verificación en ambas ecuaciones | Stepper pivoteo + recuperación activa + glosario contextual (`intersección`) | Widget editable 2×2 opcional |
| `opt-o0-2` | Semiplano y pertenencia de frontera | SVG `semiplano.svg` + predicción + glosario contextual (`semiplano`) | Ninguno |
| `opt-o1-1` | Relato → variables, unidades y objetivo | **Piloto completo:** tabla GPU/FPGA, mapa interactivo, constructor de restricción, comparador A/B/C, stepper con diff, glosario lateral | Referencia del curso |
| `opt-o1-2` | Balance multiperíodo `Iₜ = Iₜ₋₁ + xₜ − dₜ` y CSP vs COP | Tabla de traducción + recuperación activa + glosario contextual (`holgura`, `conjunto factible`) | Flujo visual animado entre períodos |
| `opt-o1-3` | Óptimo local vs global | Autoexplicación con contraste + recuperación activa + glosario contextual | Mini-curva SVG no convexa |
| `opt-o2-1` | Recta de nivel y vértice óptimo | Gráfico PL interactivo + recuperación activa + glosario contextual (`recta de nivel`, `vértice`) | Resaltar región eliminada por cada cota |
| `opt-o2-2` | Múltiples óptimos e infactibilidad | Gráfico interactivo + stepper + glosario contextual | Comparador de pendientes |
| `opt-o2-3` | Región no acotada con óptimo finito | Gráfico interactivo + recuperación activa + glosario contextual | Ninguno |
| `opt-o3-1` | Pivoteo Simplex y razón mínima | Tabla interactiva con `rowOps` y chequeo `16/2 = 8` + glosario contextual (`holgura`, `pivote`) | Resaltar operación `Fᵢ − k·Fₚ` animada |
| `opt-o3-2` | Parada, degeneración y Fase I | Stepper + recuperación activa + glosario contextual | Tabla ejemplo de ciclaje / regla de Bland |
| `opt-o4-1` | Integralidad y fallo de redondeo | Gráfico de retícula entera + recuperación activa + glosario contextual (`relajación`, `integralidad`) | Ninguno |
| `opt-o4-2` | Activación Big-M (`x ≤ My`) | Stepper + recuperación activa + glosario contextual | Toggle interactivo `y=0/1` |
| `opt-o4-3` | Turnos e implicación con binarias | Tabla y ejercicios + recuperación activa + glosario contextual | Constructor de exclusión/implicación |
| `opt-o5-1` | Branch & Bound: incumbente y cota | Árbol B&B interactivo + recuperación activa + glosario contextual (`incumbente`, `cota`) | Animar caída de brecha |
| `opt-o5-2` | Criterio de poda y optimalidad global | Comparativa de ramas + recuperación activa + glosario contextual | Ninguno |
| `opt-o6-1` | `AllDifferent` y propagación de dominios | Tablero interactivo de dominios + recuperación activa + glosario contextual (`propagación`, `dominio`) | Ninguno |
| `opt-o6-2` | No solapamiento y disyunción | Recuperación activa + glosario contextual | Diagrama de intervalos editable |
| `opt-o7-1` | Red de transporte y balances fila/columna | Red sincronizada con tabla + recuperación activa + glosario contextual (`balance`) | Ninguno |
| `opt-o7-2` | Desbalance, arcos prohibidos y capacidad | Demo interactiva de arco cerrado `O1→D3` + tope `O2→D3` (`INFACTIBLE` vs `Factible`) + recuperación activa + glosario contextual | Ninguno |
| `opt-o8-1` | Conservación en nodo hub | Explorador editable de salidas `H1→C1` / `H1→C2` (balance neto `0` vs desbalance) + recuperación activa + glosario contextual | Ninguno |
| `opt-o8-2` | Caso telemático con tráfico agregado | Recuperación activa + glosario contextual | Ninguno |
| `opt-o9-1` | Voraz vs óptimo global en asignación | Matriz interactiva (`$58` vs `$52`) + recuperación activa + glosario contextual (`asignación`, `cota`) | Ninguno |
| `opt-o9-2` | Matriz rectangular e incompatibilidades | Recuperación activa + glosario contextual | Extensión Húngaro opcional |
| `opt-o10-1` | Subciclos vs tour único en TSP | Comparativa visual + recuperación activa + glosario contextual (`subciclo`) | Ninguno |
| `opt-o10-2` | Cortes DFJ/MTZ y brecha | Recuperación activa + glosario contextual (`cota`) | Ninguno |
| `opt-o11-1` | `linprog`/`milp` con HiGHS en Pyodide | Laboratorio HiGHS + recuperación activa + glosario contextual (`relajación`) | Ninguno |
| `opt-o11-2` | Verificación independiente de residuos | Recuperación activa + glosario contextual (`residuo`) | Ninguno |
| `opt-o12-1` | Sensibilidad marginal y saturación | Curva SVG `Z(D)` con quiebre de pendiente (`$20→$35/kW` al saturar Nodo 1) + recuperación activa + glosario contextual | Ninguno |
| `opt-o12-2` | Defensa técnica y supuestos | Guía de defensa + recuperación activa + glosario contextual (`cota`) | Ninguno |
