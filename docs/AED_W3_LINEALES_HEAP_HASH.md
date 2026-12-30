# Algoritmos y datos · W3: Estructuras lineales, heaps y tablas hash

**Base:** `6e376dd` (`main`). **Archivos:** [w3-lineales-heap-hash.json](file:///d:/----/opt-auditoria-0f1b6c6/aed/data/laboratorios/w3-lineales-heap-hash.json) · [test-aed-w3-estructuras.py](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-aed-w3-estructuras.py).

## Implementaciones y pruebas verificadas en Python 3.12

- **`Pila` (LIFO):** error explícito en vacío, duplicados y orden inverso (`A, B, A`).
- **`ColaCircular` (FIFO):** error en vacío, *wrap-around* en buffer circular, crecimiento automático (`cap 2 → 4`) preservando orden lógico `T2, T3, T4, T5`.
- **`MinHeapEstable`:** error en vacío, prioridades duplicadas con desempate FIFO mediante `(prioridad, secuencia)` → `[(1,'alta-1'), (1,'alta-2'), (2,'media-1'), (2,'media-2')]`.
- **`TablaHash` (encadenamiento):** colisiones forzadas en `'A'`, `'E'`, `'I'`, sobrescritura de duplicados (`'A'→99` sin aumentar tamaño), redimensionamiento automático al superar factor de carga `0.75` (`cap 4 → 8`) y búsqueda ausente (`None`).
- **Pregunta de elección justificada:** cola de trabajo (`deque`/circular), prioridades con desempate (`heapq` + secuencia), deshacer (`Pila`).
