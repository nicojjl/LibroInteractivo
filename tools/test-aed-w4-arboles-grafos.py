#!/usr/bin/env python3
"""
Verifica AED W4 en Python 3.12:
- BST ordenado (inorden) y AVL con las 4 rotaciones (LL, RR, LR, RL) + traza e invariante |bf| <= 1
- BFS y DFS sobre grafo representado como datos con componente desconectada
- Kruskal (bosque de expansion minima) vs Dijkstra (camino minimo) con empate de pesos y divergencia
"""
import heapq
from collections import deque

# 1. AVL con traza de rotaciones
class Nodo:
    def __init__(self, k):
        self.k = k
        self.l = None
        self.r = None
        self.h = 1

def h(n): return n.h if n else 0
def upd(n): n.h = 1 + max(h(n.l), h(n.r)); return n
def bf(n): return h(n.l) - h(n.r) if n else 0

def rot_r(y, trace):
    trace.append(f"rotR({y.k})")
    x = y.l; t2 = x.r
    x.r = y; y.l = t2
    upd(y); upd(x)
    return x

def rot_l(x, trace):
    trace.append(f"rotL({x.k})")
    y = x.r; t2 = y.l
    y.l = x; x.r = t2
    upd(x); upd(y)
    return y

def avl_insert(node, k, trace):
    if not node:
        return Nodo(k)
    if k < node.k:
        node.l = avl_insert(node.l, k, trace)
    elif k > node.k:
        node.r = avl_insert(node.r, k, trace)
    else:
        return node  # duplicado ignorado
    upd(node)
    b = bf(node)
    if b > 1 and k < node.l.k:   # LL
        return rot_r(node, trace)
    if b < -1 and k > node.r.k:  # RR
        return rot_l(node, trace)
    if b > 1 and k > node.l.k:   # LR
        node.l = rot_l(node.l, trace)
        return rot_r(node, trace)
    if b < -1 and k < node.r.k:  # RL
        node.r = rot_r(node.r, trace)
        return rot_l(node, trace)
    return node

def inorden(n):
    return inorden(n.l) + [n.k] + inorden(n.r) if n else []

def assert_avl_inv(n):
    if not n:
        return
    assert abs(bf(n)) <= 1, f"AVL desbalanceado en {n.k}: bf={bf(n)}"
    assert_avl_inv(n.l)
    assert_avl_inv(n.r)

for case, seq, exp_len in [("LL", [30, 20, 10], 1), ("RR", [10, 20, 30], 1), ("LR", [30, 10, 20], 2), ("RL", [10, 30, 20], 2)]:
    root, trace = None, []
    for k in seq:
        root = avl_insert(root, k, trace)
    assert root.k == 20, f"{case}: raiz esperada 20, obtuvo {root.k}"
    assert len(trace) == exp_len, f"{case}: traza esperada {exp_len}, obtuvo {trace}"
    assert inorden(root) == [10, 20, 30]
    assert_avl_inv(root)

# 2. Grafo con empate de pesos (A-B=3, B-C=3) y componente desconectada {D, E}
nodes = ["A", "B", "C", "D", "E"]
edges = [("A", "B", 3), ("B", "C", 3), ("A", "C", 5), ("D", "E", 2)]
adj = {u: [] for u in nodes}
for u, v, w in edges:
    adj[u].append((v, w))
    adj[v].append((u, w))
for u in adj:
    adj[u].sort()

# BFS y DFS desde A (solo alcanzan componente {A, B, C})
def bfs(start):
    vis, q, order = {start}, deque([start]), []
    while q:
        u = q.popleft()
        order.append(u)
        for v, _ in adj[u]:
            if v not in vis:
                vis.add(v); q.append(v)
    return order

def dfs(start):
    vis, st, order = set(), [start], []
    while st:
        u = st.pop()
        if u in vis:
            continue
        vis.add(u); order.append(u)
        for v, _ in reversed(adj[u]):
            if v not in vis:
                st.append(v)
    return order

assert bfs("A") == ["A", "B", "C"]
assert dfs("A") == ["A", "B", "C"]
assert "D" not in bfs("A") and "E" not in dfs("A")

# 3. Kruskal (MST / bosque de expansion minima) con desempate determinista
parent = {u: u for u in nodes}
def find(x):
    while parent[x] != x:
        parent[x] = parent[parent[x]]
        x = parent[x]
    return x

mst = []
for u, v, w in sorted(edges, key=lambda e: (e[2], e[0], e[1])):
    ru, rv = find(u), find(v)
    if ru != rv:
        parent[ru] = rv
        mst.append((u, v, w))

# Bosque tiene 2 componentes: {D,E} (2) y {A,B,C} (A-B:3, B-C:3 -> suma 6)
assert mst == [("D", "E", 2), ("A", "B", 3), ("B", "C", 3)], mst
mst_dist_AC = 3 + 3  # 6

# 4. Dijkstra desde A: D y E quedan inalcanzables; A->C cuesta 5 (< 6 del MST!)
dist = {"A": 0}
pq = [(0, "A")]
while pq:
    d, u = heapq.heappop(pq)
    if d > dist.get(u, float("inf")):
        continue
    for v, w in adj[u]:
        nd = d + w
        if nd < dist.get(v, float("inf")):
            dist[v] = nd
            heapq.heappush(pq, (nd, v))

assert dist["C"] == 5 and dist["C"] < mst_dist_AC, "Camino minimo A->C (5) debe divergir del MST (6)"
assert "D" not in dist and "E" not in dist

print(f"OK test-aed-w4-arboles-grafos (AVL LL/RR/LR/RL ok; BFS/DFS componente A..C; MST A..C={mst_dist_AC} vs Dijkstra A->C={dist['C']}; D,E desconectados)")
