# Optimización · W1: Formulación desde una hoja en blanco (piloto `O1-1`)

- **SHA de partida:** `513c6f2` (`main`)
- **Archivos:** `optimizacion/data/piloto-hoja-blanca.json`, `js/optimizacion-o1-1.js`

## 1. Enunciado sin variables dadas (taller de kits)

> Un taller arma dos tipos de kits (Básico y Pro) cada semana. Básico requiere 2 h de ensamblaje y 45 min de prueba; se vende a \$50 mil con costo variable de \$38 mil y tiene demanda mínima de 4 kits. Pro requiere 3 h de ensamblaje y 30 min de prueba; se vende a \$42 mil con costo variable de \$22 mil y tiene demanda mínima de 2 kits. Se dispone de 36 h de ensamblaje y 12 h de prueba semanales. Formula el modelo completo desde cero para maximizar la ganancia semanal.

## 2. Solución exacta verificada (Python 3.12 · `fractions.Fraction`)

- **Conjuntos:** $I = \{\text{Básico}, \text{Pro}\}$.
- **Variables:** $x_i \ge 0$ [kits/sem] (continuas en el caso base).
- **Objetivo correcto (margen neto, miles CLP):** $\max Z = 12x_B + 20x_P$.
- **Restricciones:** $2x_B + 3x_P \le 36$ [h], $45x_B + 30x_P \le 720$ [min] (equiv. $0{,}75x_B + 0{,}5x_P \le 12$ [h]), $x_B \ge 4$, $x_P \ge 2$.
- **Óptimo:** $(x_B, x_P) = (4,\, 28/3)$, **$Z^* = 704/3 \approx 234{,}67$ mil CLP/sem**.
- **Unidades en el óptimo:** ensamblaje $= 36\text{ h} \le 36\text{ h}$; prueba $= 460\text{ min} \le 720\text{ min}$ ($7{,}67\text{ h} \le 12\text{ h}$).

## 3. Contraste: modelo factible con objetivo mal planteado

Maximizar **ingresos brutos** ($\max Z_{\text{err}} = 50x_B + 42x_P$) cumple todas las restricciones, pero elige $(72/5,\, 12/5) = (14{,}4,\, 2{,}4)$ con ingreso $820{,}8$ mil CLP y **margen real de solo $220{,}8$ mil CLP** (pérdida de **$13{,}87$ mil CLP/sem** frente al óptimo real).

## 4. Variante con cambio de supuesto (MILP)

Si se agregan costos fijos de arranque $F = (30, 40)$ mil CLP, producción entera y demanda mínima solo cuando la línea se activa, se requieren binarias $y_i \in \{0, 1\}$, $x_i \le M_i y_i$ ($M = (18, 12)$) y $x_i \ge d_i y_i$:

- Activando ambas líneas: mejor en $(6, 8)$ → **$\$162$ mil CLP**.
- Apagando Básico: $(x_B = 0, x_P = 12, y_B = 0, y_P = 1)$ → **$\$200$ mil CLP** (óptimo global).

## 5. Rúbrica que separa error de modelo de error aritmético (100 pts)

| Criterio | Pts | Equivalencia / separación de errores |
| --- | ---: | --- |
| Conjuntos, parámetros y unidades | 20 | Acepta minutos u horas si ambos lados coinciden |
| Variables, dominio y unidades | 20 | Acepta nombres equivalentes (`x₁/x₂`, `x_B/x_P`, `x[i]`) |
| Objetivo (margen neto) | 25 | Error de modelo si maximiza ingresos sin descontar costos |
| Restricciones y sentido | 25 | Error de modelo si omite cota o invierte `≤/≥` |
| Cálculo y verificación | 10 | Error aritmético descuenta aquí sin invalidar un modelo correcto |
