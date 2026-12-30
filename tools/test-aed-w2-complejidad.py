#!/usr/bin/env python3
"""
Verifica AED W2 (cotas O/Omega/Theta, conteo de operaciones, arbol de recurrencia
y contraejemplo real de inferir complejidad por cronometro) con Python 3.12.
"""
import math
import time

# 1. Testigos acotados para f(n) = 3n^2 + 5n + 2 in Theta(n^2)
def f(n: int) -> int:
    return 3 * n * n + 5 * n + 2

c1, c2, n0 = 3, 10, 1
assert f(0) > c2 * (0 ** 2), "n=0 debe violar la cota superior (exige n0 >= 1)"
for n in [1, 2, 5, 10, 100, 10_000]:
    assert c1 * n * n <= f(n) <= c2 * n * n, f"Falla cota en n={n}"

# 2. Arbol de recurrencia T(n) = 2T(n/2) + n, T(1) = 1
def T_rec(n: int) -> int:
    if n == 1:
        return 1
    assert n % 2 == 0
    return 2 * T_rec(n // 2) + n

for k in range(0, 11):
    n = 1 << k
    expected = n * (k + 1)
    assert T_rec(n) == expected, f"T({n}) != {expected}"

# 3. Conteo real de comparaciones al duplicar n (insercion/bucle cuadratico vs lineal)
def count_pairs(n: int) -> int:
    ops = 0
    for i in range(n):
        for j in range(i + 1, n):
            ops += 1
    return ops

assert count_pairs(0) == 0
assert count_pairs(1) == 0
assert count_pairs(20) == 20 * 19 // 2
assert count_pairs(40) == 40 * 39 // 2
ratio = count_pairs(400) / count_pairs(200)
assert 3.9 < ratio < 4.1, f"Al duplicar n el conteo cuadratico debe ~4x (obtenido {ratio:.2f})"

# 4. Contraejemplo de cronometro: constante alta O(n log n) pierde contra O(n^2) en n pequeno
def algo_n2_low_const(n: int) -> int:
    s = 0
    for i in range(n):
        for j in range(n):
            s += i + j
    return s

def algo_nlogn_high_const(n: int) -> int:
    # Misma cota O(n log n) con overhead constante realista (ej. conversiones/diccionarios)
    s = 0
    steps = max(1, int(math.log2(n)) + 1) if n > 1 else 1
    for _ in range(steps):
        for i in range(n):
            for _pad in range(25):
                s += i
    return s

def bench_min(fn, n: int, reps: int = 5) -> float:
    best = float("inf")
    for _ in range(reps):
        t0 = time.perf_counter()
        fn(n)
        best = min(best, (time.perf_counter() - t0) * 1000.0)
    return best

n2_small = bench_min(algo_n2_low_const, 20)
nl_small = bench_min(algo_nlogn_high_const, 20)
n2_large = bench_min(algo_n2_low_const, 600)
nl_large = bench_min(algo_nlogn_high_const, 600)

assert n2_small < nl_small, f"Esperaba O(n^2) mas rapido en n=20 ({n2_small:.3f} vs {nl_small:.3f} ms)"
assert nl_large < n2_large, f"Esperaba O(n log n) mas rapido en n=600 ({nl_large:.3f} vs {n2_large:.3f} ms)"

print(
    f"OK test-aed-w2-complejidad (Theta n0=1 verificado; T(1024)={T_rec(1024)}; "
    f"ratio 2x={ratio:.2f}; n=20: n2={n2_small:.3f}ms < nlogn={nl_small:.3f}ms; "
    f"n=600: nlogn={nl_large:.3f}ms < n2={n2_large:.3f}ms)"
)
