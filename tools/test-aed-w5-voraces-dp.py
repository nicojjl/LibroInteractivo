#!/usr/bin/env python3
"""
Verifica AED W5 en Python 3.12:
- Voraz funciona ([1,5,10,25], target=30 -> 2 monedas) y falla ([1,3,4], target=6 -> 3 vs optimo 2)
- DP bottom-up con reconstruccion exacta de monedas (estado, transicion, base, choice[])
- Oraculo independiente (BFS por capas) validando todos los casos pequenos target=0..18
- Caso grande target=5000 dentro del presupuesto de 200 ms
"""
import time
from collections import deque

def cambio_voraz(coins, target):
    rem = target
    used = []
    for c in sorted(coins, reverse=True):
        while rem >= c:
            rem -= c
            used.append(c)
    return used if rem == 0 else None

def cambio_dp(coins, target):
    INF = target + 1
    dp = [INF] * (target + 1)
    choice = [-1] * (target + 1)
    dp[0] = 0
    for x in range(1, target + 1):
        for c in coins:
            if c <= x and dp[x - c] + 1 < dp[x]:
                dp[x] = dp[x - c] + 1
                choice[x] = c
    if dp[target] >= INF:
        return None
    used = []
    cur = target
    while cur > 0:
        c = choice[cur]
        used.append(c)
        cur -= c
    return used

def oraculo_bfs(coins, target):
    """Oraculo independiente por niveles (camino minimo en cantidad de monedas)."""
    if target == 0:
        return 0
    vis = {0}
    q = deque([(0, 0)])
    while q:
        s, d = q.popleft()
        for c in coins:
            ns = s + c
            if ns == target:
                return d + 1
            if ns < target and ns not in vis:
                vis.add(ns)
                q.append((ns, d + 1))
    return None

# 1. Comparacion voraz: exito vs fallo
g_ok = cambio_voraz([1, 5, 10, 25], 30)
d_ok = cambio_dp([1, 5, 10, 25], 30)
assert len(g_ok) == 2 and len(d_ok) == 2 and sum(g_ok) == 30

g_fail = cambio_voraz([1, 3, 4], 6)
d_opt = cambio_dp([1, 3, 4], 6)
assert len(g_fail) == 3 and g_fail == [4, 1, 1], g_fail
assert len(d_opt) == 2 and d_opt == [3, 3], d_opt

# 2. Oraculo independiente para todos los casos pequenos 0..18 (incluye caso imposible [3,5]->7)
for coins in ([1, 3, 4], [2, 5, 7], [3, 5]):
    for target in range(0, 19):
        opt_len = oraculo_bfs(coins, target)
        got = cambio_dp(coins, target)
        if opt_len is None:
            assert got is None, f"coins={coins}, target={target}: debio ser imposible"
        else:
            assert got is not None and len(got) == opt_len and sum(got) == target

# 3. Caso grande con presupuesto claro (target=5000 < 200 ms)
t0 = time.perf_counter()
big = cambio_dp([1, 3, 4, 10, 25], 5000)
elapsed_ms = (time.perf_counter() - t0) * 1000.0
assert big is not None and sum(big) == 5000 and len(big) == 200  # 5000 / 25 = 200
assert elapsed_ms < 200.0, f"Excedio presupuesto de 200 ms: {elapsed_ms:.2f} ms"

print(
    f"OK test-aed-w5-voraces-dp (voraz ok=2/fail=3 vs DP=2; "
    f"oraculo BFS 57 casos ok; target=5000 -> {len(big)} monedas en {elapsed_ms:.2f} ms < 200 ms)"
)
