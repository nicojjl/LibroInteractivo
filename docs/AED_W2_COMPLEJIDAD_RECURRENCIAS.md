# Algoritmos y datos · W2: Complejidad y recurrencias

**Base:** `d599634` (`main`). **Archivos:** [w2-complejidad-recurrencias.json](file:///d:/----/opt-auditoria-0f1b6c6/aed/data/laboratorios/w2-complejidad-recurrencias.json) · [test-aed-w2-complejidad.py](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-aed-w2-complejidad.py).

## Contenido y resultados ejecutados

1. **Testigos acotados de `O`, `Ω` y `Θ`:** `f(n) = 3n² + 5n + 2 ∈ Θ(n²)` con `c₁ = 3`, `c₂ = 10`, `n₀ = 1`. Se comprueba explícitamente que `n = 0` **viola** la cota (`f(0) = 2 > 0`), justificando por qué `n₀ ≥ 1` es parte esencial de la prueba.
2. **Árbol de recurrencia antes del atajo:** `T(n) = 2·T(n/2) + n`, `T(1) = 1` → suma exacta `n·(log₂(n) + 1)` verificada para `n = 1..1024` (`T(1024) = 11264`).
3. **Conteo de operaciones:** `count_pairs(0)=0`, `count_pairs(1)=0`, razón `count_pairs(400)/count_pairs(200) ≈ 4.00`.
4. **Contraejemplo al cronómetro:** ejecutado en Python 3.12 comparando `O(n²)` de constante baja vs. `O(n log n)` de constante alta (ver salida exacta al correr el script: en `n = 20` gana `O(n²)`; en `n = 600` gana `O(n log n)`).
5. **Rúbrica de justificación (`40 + 35 + 25 = 100 pts`):** evalúa testigos `(c₁, c₂, n₀)`, árbol expandido y explicación del contraejemplo, no solo la etiqueta asintótica.
