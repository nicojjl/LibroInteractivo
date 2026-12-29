# Optimización · W3: Dualidad, holgura complementaria y sensibilidad

- **SHA de partida:** `b442c2b` (`main`)
- **Alcance verificado en el programa real:** según `optimizacion/curriculum.json:85`, dualidad y sensibilidad son temas complementarios fuera del núcleo mínimo INF30625; se integran como extensión sobre `O2-1` (`advancedNote.id = "dualidad"`) y se enlazan con `O12-1`.
- **Verificación:** Python 3.12.10 con `fractions.Fraction` exacto.

## 1. Modelo económico con 3 recursos (2 activos + 1 con holgura)

Una planta produce dos resinas ($x_1, x_2 \ge 0$ en `ton/sem`) con márgenes de $\$4$ y $\$3$ mil USD/ton:

- **Primal:** $\max Z = 4x_1 + 3x_2$ [mil USD/sem] s.a.:
  - Reactor: $2x_1 + x_2 \le 8$ [h/sem]
  - Filtrado: $x_1 + x_2 \le 5$ [h/sem]
  - Materia prima: $x_1 + 2x_2 \le 10$ [ton/sem]
- **Óptimo primal:** $(x_1^*, x_2^*) = (3,\, 2)$ ton/sem, **$Z^* = 18$ mil USD/sem**.
- **Holguras:** $s_1 = 0$ h, $s_2 = 0$ h, **$s_3 = 3$ ton** (sobra materia prima).

## 2. Dual, reconciliación fuerte y holgura complementaria

- **Dual:** $\min W = 8y_1 + 5y_2 + 10y_3$ [mil USD/sem] s.a. $2y_1 + y_2 + y_3 \ge 4$ [mil USD/ton], $y_1 + y_2 + 2y_3 \ge 3$ [mil USD/ton], $y_i \ge 0$.
- **Condiciones de holgura complementaria (sin mezclar con sensibilidad):**
  - $s_3 = 3 > 0 \implies y_3 = 0$ [mil USD/ton] (si sobra un recurso, pagar por una unidad extra aporta $0).
  - $x_1 = 3 > 0 \implies 2y_1 + y_2 = 4$; $x_2 = 2 > 0 \implies y_1 + y_2 = 3$.
  - Solución dual: **$y_1 = 1$ mil USD/h reactor**, **$y_2 = 2$ mil USD/h filtrado**, **$y_3 = 0$ mil USD/ton MP**.
- **Reconciliación:** $W^* = 8(1) + 5(2) + 10(0) = \mathbf{18} = Z^*$.
- Productos de holgura complementaria verificados: $y_1s_1 = y_2s_2 = y_3s_3 = 0$ y holguras duales $= 0$.

## 3. Sensibilidad del lado derecho y fallo al extrapolar

### Variación individual de $b_1$ (reactor, base `8 h`, $y_1 = 1$ mil USD/h, rango válido `[5, 10]` h)

| $b_1$ [h] | $\Delta_1$ | Óptimo real $(x_1, x_2)$ | $Z_{\text{real}}$ [mil USD] | Predicción lineal $18 + 1\cdot\Delta_1$ | Error de extrapolación |
| ---: | ---: | --- | ---: | ---: | ---: |
| 5 | −3 | `(0, 5)` | 15 | 15 | 0 |
| 6 | −2 | `(1, 4)` | 16 | 16 | 0 |
| 8 | 0 | `(3, 2)` | 18 | 18 | 0 |
| 10 | +2 | `(5, 0)` | 20 | 20 | 0 |
| **11** | **+3** | `(5, 0)` | **20** | **21** | **+1 (errónea)** |
| **12** | **+4** | `(5, 0)` | **20** | **22** | **+2 (errónea)** |

### Variación individual de $b_2$ (filtrado, base `5 h`, $y_2 = 2$ mil USD/h, rango válido `[4, 6]` h)

La tercera restricción (materia prima, $s_3 = 3 - 3\Delta_2 \ge 0$) se **activa** en $b_2 = 6$ h, acortando el rango de validez:

| $b_2$ [h] | $\Delta_2$ | Óptimo real $(x_1, x_2)$ | $s_3$ [ton] | $Z_{\text{real}}$ [mil USD] | Predicción lineal $18 + 2\cdot\Delta_2$ | Error |
| ---: | ---: | --- | ---: | ---: | ---: | ---: |
| 4 | −1 | `(4, 0)` | 6 | 16 | 16 | 0 |
| 5 | 0 | `(3, 2)` | 3 | 18 | 18 | 0 |
| 6 | +1 | `(2, 4)` | 0 | 20 | 20 | 0 |
| **7** | **+2** | `(2, 4)` | 0 | **20** | **22** | **+2 (errónea)** |
| **8** | **+3** | `(2, 4)` | 0 | **20** | **24** | **+4 (errónea)** |

*Nota:* los rangos son **individuales** (un solo parámetro a la vez); cambios simultáneos exigen recalcular la factibilidad de la base o volver a resolver.
