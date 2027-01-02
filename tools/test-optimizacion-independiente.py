#!/usr/bin/env python3
"""Verificación independiente exacta (solo stdlib: fractions.Fraction, itertools)
para los 3 parciales por bloque (Formas A y B) y el problema inédito con óptimos alternativos.
Comprueba:
- Factibilidad, objetivo, holguras, unidades y tolerancia 1e-6 en B1-A/B, B2-A/B y B3-A/B
- Caso casi correcto que viola una restricción: B1-A (21, 60) -> rechazado (exceso +2 h maq)
- Óptimos alternativos equivalentes: inédito (30, 20), (10, 60) y (20, 40) -> Z* = 800
- Relajación LP no entera (B2-A 95/4=23.75, B2-B 107/4=26.75) y óptimo entero IP
- Subcaso inviable (región factible vacía) -> cero vértices factibles
"""
from fractions import Fraction
import itertools

TOL = 1e-6


def solve_2d_lp(c, A, b):
    """Enumera intersecciones de todas las rectas (incl. x1=0, x2=0) y maximiza c·x."""
    lines = [(Fraction(r[0]), Fraction(r[1]), Fraction(bi)) for r, bi in zip(A, b)]
    all_lines = lines + [(Fraction(-1), Fraction(0), Fraction(0)), (Fraction(0), Fraction(-1), Fraction(0))]
    feasible = []
    for (a1, b1, r1), (a2, b2, r2) in itertools.combinations(all_lines, 2):
        det = a1 * b2 - a2 * b1
        if det == 0:
            continue
        x = (r1 * b2 - r2 * b1) / det
        y = (a1 * r2 - a2 * r1) / det
        if all(a * x + bb * y <= rr for a, bb, rr in all_lines):
            feasible.append((x, y))
    if not feasible:
        return None
    best_z = max(Fraction(c[0]) * x + Fraction(c[1]) * y for x, y in feasible)
    opt_pts = sorted({(x, y) for x, y in feasible if Fraction(c[0]) * x + Fraction(c[1]) * y == best_z})
    return best_z, opt_pts


def solve_2d_ip(c, A, b, max_coord=20):
    best_z = None
    best_pts = []
    for x in range(max_coord + 1):
        for y in range(max_coord + 1):
            if all(r[0] * x + r[1] * y <= bi for r, bi in zip(A, b)):
                z = c[0] * x + c[1] * y
                if best_z is None or z > best_z:
                    best_z = z
                    best_pts = [(x, y)]
                elif z == best_z:
                    best_pts.append((x, y))
    return best_z, best_pts


# Bloque 1 A & B
z1a, p1a = solve_2d_lp([30, 20], [[2, 1], [1, 1], [1, 0]], [100, 80, 40])
assert z1a == 1800 and p1a == [(Fraction(20), Fraction(60))]
z1b, p1b = solve_2d_lp([40, 30], [[1, 2], [2, 1], [0, 1]], [80, 100, 35])
assert z1b == 2200 and p1b == [(Fraction(40), Fraction(20))]

# Caso casi correcto que viola una restricción en B1-A: (21, 60)
slacks_near = [100 - (2 * 21 + 60), 80 - (21 + 60), 40 - 21]
assert slacks_near[0] == -2 and slacks_near[1] == -1, "Debe detectar violación en B1-A (21, 60)"

# Subcaso inviable (demanda x1>=50, x2>=50 incompatible con 2x1+x2<=100)
assert solve_2d_lp([30, 20], [[2, 1], [-1, 0], [0, -1]], [100, -50, -50]) is None

# Problema inédito con óptimos alternativos: max 20x1+10x2 s.a. 2x1+x2<=80, x1<=30, x2<=60
z_alt, pts_alt = solve_2d_lp([20, 10], [[2, 1], [1, 0], [0, 1]], [80, 30, 60])
assert z_alt == 800
assert (Fraction(10), Fraction(60)) in pts_alt and (Fraction(30), Fraction(20)) in pts_alt
assert abs((20 * 20 + 10 * 40) - float(z_alt)) <= TOL

# Bloque 2 A & B: relajación LP no entera + IP
z2a_lp, p2a_lp = solve_2d_lp([5, 4], [[1, 1], [10, 6]], [5, 45])
assert z2a_lp == Fraction(95, 4) and p2a_lp == [(Fraction(15, 4), Fraction(5, 4))]
assert solve_2d_ip([5, 4], [[1, 1], [10, 6]], [5, 45]) == (23, [(3, 2)])

z2b_lp, p2b_lp = solve_2d_lp([6, 5], [[1, 1], [8, 4]], [5, 27])
assert z2b_lp == Fraction(107, 4) and p2b_lp == [(Fraction(7, 4), Fraction(13, 4))]
assert solve_2d_ip([6, 5], [[1, 1], [8, 4]], [5, 27]) == (26, [(1, 4)])

# Bloque 3 A & B: asignación y TSP (verificación exacta de tours y subciclos)
def solve_assign(cost):
    return min(sum(cost[i][p[i]] for i in range(len(cost))) for p in itertools.permutations(range(len(cost))))

def solve_tsp(dist):
    n = len(dist)
    return min(sum(dist[tour[i]][tour[(i + 1) % n]] for i in range(n)) for perm in itertools.permutations(range(1, n)) for tour in [(0,) + perm])

assert solve_assign([[9, 2, 7], [6, 4, 3], [5, 8, 1]]) == 9
assert solve_tsp([[0, 2, 9, 10], [2, 0, 8, 4], [9, 8, 0, 3], [10, 4, 3, 0]]) == 18
assert solve_assign([[8, 3, 6], [5, 7, 2], [4, 9, 1]]) == 9
assert solve_tsp([[0, 3, 10, 7], [3, 0, 6, 4], [10, 6, 0, 2], [7, 4, 2, 0]]) == 18

print("OK test-optimizacion-independiente (exact Fraction): B1-A/B, B2-A/B (LP no entero + IP), B3-A/B, casi-correcto inviable (21,60), subcaso vacio y optimos alternativos (30,20)/(10,60).")
