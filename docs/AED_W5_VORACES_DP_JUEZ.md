# Algoritmos y datos · W5: Voraces, DP y juez

**Base:** `d7ba32e` (`main`). **Archivos:** [w5-voraces-dp.json](file:///d:/----/opt-auditoria-0f1b6c6/aed/data/laboratorios/w5-voraces-dp.json) · [test-aed-w5-voraces-dp.py](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-aed-w5-voraces-dp.py) · [exams.json](file:///d:/----/opt-auditoria-0f1b6c6/aed/data/exams.json).

## Contenido y verificaciones en Python 3.12

1. **Elección local (voraz) éxito vs. fallo:**
   - Éxito: `[1, 5, 10, 25]`, `target = 30` → `[25, 5]` (`2` monedas = óptimo).
   - Fallo: `[1, 3, 4]`, `target = 6` → voraz `[4, 1, 1]` (**`3` monedas**) vs. DP óptimo **`[3, 3]` (`2` monedas)**.
2. **DP con reconstrucción:** estado `dp[x]`, base `dp[0]=0`, transición `min(dp[x-c]+1)` y vector `choice[x]` para reconstruir las monedas exactas.
3. **Oráculo independiente y presupuesto:**
   - **57 casos pequeños** (`[1,3,4]`, `[2,5,7]`, `[3,5]` × `target = 0..18`, incluyendo imposibles como `7` con `[3,5]`) validados contra `oraculo_bfs`.
   - **Caso grande** (`target = 5000`) verificado bajo presupuesto explícito de **`200 ms`** (ver tiempo real en salida del script).
4. **Reutilización del juez Python (`js/judge.js`):** el formato sigue la convención de pruebas ocultas, retorno de función y límites del curso de Python sin duplicar infraestructura.
5. **Exámenes mixtos (`exams.json`):** los **7 exámenes** (`aed-m01-examen`..`aed-m06-examen` y `aed-examen-final`) dejan de ser solo 1 pregunta de alternativa y agregan `traceTask`, `justificationTask` e `implementationTask`, preservando IDs y claves previas.
