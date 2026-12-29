# Optimización · W2: Simplex y Branch & Bound a mano (exacto en `Fraction`)

- **SHA de partida:** `0ce2873` (`main`)
- **Verificación independiente:** Python 3.12.10 con aritmética racional exacta (`fractions.Fraction`) y enumeración entera por fuerza bruta para todos los árboles Branch & Bound.

## 1. Cuatro casos diferenciados de Simplex (pivote, razón y actualización)

### Caso A · Degeneración y regla de Bland
$\max Z = 3x_1 + 2x_2$ s.a. $x_1 + x_2 \le 4,\; x_1 \le 2,\; x_2 \le 2,\; x_1, x_2 \ge 0$.

- **Base inicial:** $[s_1, s_2, s_3]$, $Z = 0$.
- **Iteración 1:** entra $x_1$; razones $[s_2: 2/1=2,\; s_1: 4/1=4]$ → sale $s_2$ ($\theta = 2$). Ops: `F2 ← F2/1`, `F1 ← F1 - F2`, `FZ ← FZ + 3·F2`. Base $[s_1, x_1, s_3]$, $Z = 6$.
- **Iteración 2 (empate → Bland):** entra $x_2$; razones $[s_1: 2,\; s_3: 2]$ → **empate**; la regla de Bland elige el menor índice básico ($s_1$). Ops: `F1 ← F1/1`, `F3 ← F3 - F1`, `FZ ← FZ + 2·F1`. Base $[x_2, x_1, s_3]$, **$Z = 10$** en $(2, 2)$ con variable básica $s_3 = 0$ (vértice degenerado).
- **Parada:** todos los costos reducidos $\ge 0$ → **Óptimo $Z^* = 10$ en $(2, 2)$**.

### Caso B · No acotación
$\max Z = 2x_1 + 3x_2$ s.a. $x_1 - x_2 \le 2,\; x_1 - 2x_2 \le 0,\; x_1, x_2 \ge 0$.

- **Iteración 1 (paso degenerado $\theta = 0$):** entra $x_1$; razones $[s_2: 0,\; s_1: 2]$ → sale $s_2$ ($\theta = 0$). $Z$ permanece en $0$, base $[s_1, x_1]$.
- **Iteración 2:** entra $x_2$; única razón $[s_1: 2]$ → sale $s_1$ ($\theta = 2$). Base $[x_2, x_1]$, $Z = 14$.
- **Iteración 3 (parada):** columna entrante $s_2$ tiene costo reducido negativo y **ninguna entrada $> 0$** → **NO ACOTADO** (el rayo extremo hace crecer $Z \to +\infty$).

### Caso C · Inviabilidad (Fase I termina con $W^* > 0$)
$\max Z = x_1 + x_2$ s.a. $x_1 + x_2 \le 2,\; x_1 + x_2 \ge 5,\; x_1, x_2 \ge 0$.

- **Fase I ($\max -a_2$):** base inicial $[s_1, a_2]$, $Z_I = -5$.
- **Iteración 1:** entra $x_1$; razones $[s_1: 2,\; a_2: 5]$ → sale $s_1$ ($\theta = 2$). Base $[x_1, a_2]$, $Z_I = -3$.
- **Parada:** todos los costos reducidos $\ge 0$, pero **$W^* = -Z_I = 3 > 0$** → **INFACTIBLE** (no existe solución que satisfaga simultáneamente $\le 2$ y $\ge 5$).

### Caso D · Dos Fases factible completo
$\min C = 2x_1 + 3x_2$ s.a. $x_1 + x_2 \ge 4,\; x_1 + 2x_2 \ge 6,\; x_1, x_2 \ge 0$.

- **Fase I ($\max -a_1 - a_2$):** base inicial $[a_1, a_2]$, $Z_I = -10$.
  - Iter. 1: entra $x_1$, sale $a_1$ ($\theta=4$) → base $[x_1, a_2]$, $Z_I = -2$.
  - Iter. 2: entra $x_2$, sale $a_2$ ($\theta=2$) → base $[x_1, x_2]$, $Z_I = 0$ (**$W^* = 0$**, factible!).
- **Fase II (se eliminan $a_1, a_2$):** filas reducidas exactas `F1: x1 - 2e1 + e2 = 2`, `F2: x2 + e1 - e2 = 2`.
  - Sustituyendo en el objetivo: $C = 2(2 + 2e_1 - e_2) + 3(2 - e_1 + e_2) = 10 + e_1 + e_2$.
  - Todos los costos reducidos $\ge 0$ (`[0, 0, 1, 1]`) → **Óptimo $C^* = 10$ en $(x_1, x_2) = (2, 2)$**.

## 2. Branch & Bound a mano (árbol rotulado, cotas y podas)

### Caso guiado (`5a`): $\max Z = 5x_1 + 4x_2$ s.a. $x_1 + x_2 \le 5,\; 10x_1 + 6x_2 \le 45,\; x_1, x_2 \in \mathbb{Z}_{\ge 0}$

```text
N0: LP raíz -> (15/4, 5/4)  Z = 95/4 (23.75)  [RAMIFICAR x1]
├── N1 (x1 >= 4): (4, 5/6)  Z = 70/3 (23.33)  [RAMIFICAR x2]
│   ├── N3 (x2 >= 1): INFACTIBLE              [PODA por infactibilidad]
│   └── N4 (x2 <= 0): (9/2, 0) Z = 45/2 (22.5) [RAMIFICAR x1]
│       ├── N5 (x1 >= 5): INFACTIBLE          [PODA por infactibilidad]
│       └── N6 (x1 <= 4): (4, 0) Z = 20       [ENTERA -> Incumbente = 20]
└── N2 (x1 <= 3): (3, 2) Z = 23               [ENTERA -> Nuevo incumbente = 23]
```

**Verificación por fuerza bruta entera:** `(3, 2)` con **$Z^* = 23$**.

### Ejercicio sin pistas (`5b`)
$\max Z = 4x_1 + 3x_2$ s.a. $x_1 + x_2 \le 4,\; 6x_1 + 2x_2 \le 17,\; x_1, x_2 \in \mathbb{Z}_{\ge 0}$.

*(Resuelve y dibuja el árbol antes de mirar el resultado verificado:)*
- `N0`: `(9/4, 7/4)`, $Z = 57/4$ (14.25) → ramificar `x1`
  - `N1 (x1 >= 3)`: **INFACTIBLE** → poda por infactibilidad
  - `N2 (x1 <= 2)`: `(2, 2)`, $Z = 14$ → entera (**incumbente = óptima global**).

### Versión equivalente de evaluación (`5c`)
$\max Z = 6x_1 + 5x_2$ s.a. $x_1 + x_2 \le 5,\; 8x_1 + 4x_2 \le 27,\; x_1, x_2 \in \mathbb{Z}_{\ge 0}$.

- `N0`: `(7/4, 13/4)`, $Z = 107/4$ (26.75) → ramificar `x1`
- Rama `x1 >= 2`: produce `(3, 0) Z=18` y luego mejora incumbente a `(2, 2) Z=22` (con podas por infactibilidad en `x2>=3`, `x2>=1` y `x1>=4`)
- Rama `x1 <= 1`: `(1, 4)`, **$Z^* = 26$** (nuevo incumbente y óptimo global verificado por fuerza bruta).
