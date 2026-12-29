# Optimización · W4: Certámenes parciales por bloque (Formas A/B)

- **SHA de partida:** `9180305` (`main`)
- **Archivos:** `optimizacion/data/certamenes-bloques.json` *(se preservan intactos `controles.json` `C1–C7` y el simulacro integrador `certamen-final.json` de 90 min)*

## 1. Práctica 0 · Cómo documentar el desarrollo (antes de rendir)

Todo certamen parcial se califica siguiendo esta pauta de 5 pasos:

1. **Supuestos y unidades:** declarar qué valores son fijos, qué se asume continuo/entero y qué unidad rige por fila.
2. **Conjuntos y variables:** nombrar índices, variables, unidad y dominio ($\ge 0$, $\mathbb{Z}_{\ge 0}$, $\{0, 1\}$).
3. **Modelo completo:** función objetivo con sentido (`max`/`min`) y restricciones homogéneas en unidades.
4. **Desarrollo auditable:** vértices/pivotes (Bloque I), árbol B&B/balances (Bloque II) o permutaciones/eliminación de subciclos (Bloque III).
5. **Verificación e interpretación:** sustituir el óptimo en cada cota, reportar holguras y responder la pregunta de negocio.

## 2. Tabla de aprendizaje evaluado, puntaje y pauta

| Bloque | Unidades / Controles base | Semana | Formulación | Cálculo | Explicación | Total | Aprendizajes evaluados |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- |
| **I** | `O0–O3` (`C1–C3`) | 6 | 35 pts | 40 pts | 25 pts | 100 | Formular con unidades, PL 2D / Simplex, holguras y sensibilidad básica |
| **II** | `O4–O7` (`C4–C5`) | 11 | 35 pts | 40 pts | 25 pts | 100 | Integralidad/binarias, árbol B&B + podas, transporte balanceado |
| **III** | `O8–O12` (`C6–C7`) | 17 | 35 pts | 40 pts | 25 pts | 100 | Asignación 1-a-1, detección/eliminación de subciclos TSP, defensa técnica |

*Integrador:* se conserva el simulacro final de 90 min (`optimizacion/data/certamen-final.json`) con 2 versiones y rúbrica completa.

## 3. Soluciones independientes verificadas (Python 3.12 · `Fraction` + enumeración)

| Bloque | Forma A | Forma B | Comparabilidad |
| --- | --- | --- | --- |
| **I** | `(20, 60)`, $Z^* = 1800$, holguras `(0, 0, 20)` | `(40, 20)`, $Z^* = 2200$, holguras `(0, 0, 15)` | 2 cotas activas + 1 con holgura |
| **II · B&B** | LP `(15/4, 5/4) Z=95/4` → IP **`(3, 2) Z*=23`** | LP `(7/4, 13/4) Z=107/4` → IP **`(1, 4) Z*=26`** | Raíz fraccionaria, poda y cambio de incumbente |
| **II · Transp.** | Costo **`$91`**, `[[10, 0], [2, 13]]` | Costo **`$146`**, `[[14, 0], [4, 12]]` | Red 2×2 balanceada, 1 ruta en cero |
| **III · Asig.** | Costo **`$9`**, `(1, 0, 2)` | Costo **`$9`**, `(1, 0, 2)` | Matriz 3×3, costo óptimo idéntico |
| **III · TSP** | Tour `(0, 1, 3, 2)`, costo **`18`** *(vs `10` con 2 subciclos)* | Tour `(0, 1, 2, 3)`, costo **`18`** *(vs `10` con 2 subciclos)* | 4 nodos, costo óptimo y subciclo trampa idénticos |
