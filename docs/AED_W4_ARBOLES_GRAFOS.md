# Algoritmos y datos · W4: Árboles y grafos

**Base:** `9faf216` (`main`). **Archivos:** [w4-arboles-grafos.json](file:///d:/----/opt-auditoria-0f1b6c6/aed/data/laboratorios/w4-arboles-grafos.json) · [test-aed-w4-arboles-grafos.py](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-aed-w4-arboles-grafos.py).

## Contenido y verificaciones ejecutadas en Python 3.12

- **BST y AVL con rotaciones trazables:** los 4 casos (`LL`: `[30,20,10]`, `RR`: `[10,20,30]`, `LR`: `[30,10,20]`, `RL`: `[10,30,20]`) devuelven raíz `20`, inorden `[10,20,30]`, factor de equilibrio `|bf| <= 1` y traza exacta (`1` rotación en `LL`/`RR`, `2` en `LR`/`RL`).
- **Grafo como datos con empate de pesos y desconexión:** `A-B=3`, `B-C=3`, `A-C=5`, componente aislada `D-E=2`.
  - **BFS/DFS desde `A`:** recorren `['A','B','C']`; `D` y `E` quedan fuera (desconectados).
  - **Bosque de expansión mínima (Kruskal):** `[('D','E',2), ('A','B',3), ('B','C',3)]` → dentro del MST la ruta `A → C` cuesta **`6`**.
  - **Camino mínimo (Dijkstra desde `A`):** `A → C` cuesta **`5 < 6`**, demostrando explícitamente dónde divergen MST y camino mínimo. `D` y `E` permanecen inalcanzables.
