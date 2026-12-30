#!/usr/bin/env python3
"""
Verifica AED W3 desde cero en Python 3.12:
Pila, Cola circular con crecimiento, MinHeap con desempate FIFO y TablaHash con colisiones y resize.
Cubre: vacio, duplicados, crecimiento, desempate y trazas de mutacion.
"""

class Pila:
    def __init__(self):
        self._d = []
    def push(self, x):
        self._d.append(x)
    def pop(self):
        if not self._d:
            raise IndexError("pila vacia")
        return self._d.pop()
    def __len__(self):
        return len(self._d)

class ColaCircular:
    def __init__(self, cap=2):
        self._buf = [None] * cap
        self._head = 0
        self._size = 0
    def _grow(self):
        new_buf = [None] * (len(self._buf) * 2)
        for i in range(self._size):
            new_buf[i] = self._buf[(self._head + i) % len(self._buf)]
        self._buf = new_buf
        self._head = 0
    def enqueue(self, x):
        if self._size == len(self._buf):
            self._grow()
        idx = (self._head + self._size) % len(self._buf)
        self._buf[idx] = x
        self._size += 1
    def dequeue(self):
        if self._size == 0:
            raise IndexError("cola vacia")
        val = self._buf[self._head]
        self._buf[self._head] = None
        self._head = (self._head + 1) % len(self._buf)
        self._size -= 1
        return val
    def __len__(self):
        return self._size

class MinHeapEstable:
    def __init__(self):
        self._h = []
        self._seq = 0
    def push(self, prio, val):
        self._h.append((prio, self._seq, val))
        self._seq += 1
        i = len(self._h) - 1
        while i > 0:
            p = (i - 1) // 2
            if self._h[i][:2] < self._h[p][:2]:
                self._h[i], self._h[p] = self._h[p], self._h[i]
                i = p
            else:
                break
    def pop(self):
        if not self._h:
            raise IndexError("heap vacio")
        top = self._h[0]
        last = self._h.pop()
        if self._h:
            self._h[0] = last
            i, n = 0, len(self._h)
            while True:
                l, r, m = 2 * i + 1, 2 * i + 2, i
                if l < n and self._h[l][:2] < self._h[m][:2]:
                    m = l
                if r < n and self._h[r][:2] < self._h[m][:2]:
                    m = r
                if m == i:
                    break
                self._h[i], self._h[m] = self._h[m], self._h[i]
                i = m
        return top[0], top[2]
    def __len__(self):
        return len(self._h)

class TablaHash:
    def __init__(self, cap=4, hash_fn=None):
        self._buckets = [[] for _ in range(cap)]
        self._size = 0
        self._hash = hash_fn or (lambda k: hash(k))
        self.collisions = 0
    def _idx(self, k):
        return self._hash(k) % len(self._buckets)
    def _resize(self):
        old = self._buckets
        self._buckets = [[] for _ in range(len(old) * 2)]
        self._size = 0
        for bucket in old:
            for k, v in bucket:
                self.put(k, v, allow_resize=False)
    def put(self, k, v, allow_resize=True):
        idx = self._idx(k)
        bucket = self._buckets[idx]
        for i, (ek, _) in enumerate(bucket):
            if ek == k:
                bucket[i] = (k, v)
                return
        if bucket:
            self.collisions += 1
        bucket.append((k, v))
        self._size += 1
        if allow_resize and self._size / len(self._buckets) > 0.75:
            self._resize()
    def get(self, k, default=None):
        for ek, ev in self._buckets[self._idx(k)]:
            if ek == k:
                return ev
        return default
    @property
    def capacity(self):
        return len(self._buckets)
    def __len__(self):
        return self._size

# 1. Pila: vacio y LIFO
st = Pila()
try:
    st.pop()
    raise AssertionError("debe fallar vacia")
except IndexError:
    pass
for x in ["A", "B", "A"]:  # incluye duplicado
    st.push(x)
assert [st.pop(), st.pop(), st.pop()] == ["A", "B", "A"]

# 2. Cola circular: vacio, wrap-around y crecimiento
q = ColaCircular(cap=2)
try:
    q.dequeue()
    raise AssertionError("debe fallar vacia")
except IndexError:
    pass
q.enqueue("T1"); q.enqueue("T2")
assert q.dequeue() == "T1"
q.enqueue("T3")  # wrap-around en indice 0
q.enqueue("T4")  # dispara _grow() -> cap=4 preservando orden T2,T3,T4
q.enqueue("T5")
assert [q.dequeue() for _ in range(4)] == ["T2", "T3", "T4", "T5"]

# 3. MinHeap: vacio, prioridades duplicadas y desempate FIFO
hp = MinHeapEstable()
try:
    hp.pop()
    raise AssertionError("debe fallar vacio")
except IndexError:
    pass
hp.push(2, "media-1"); hp.push(1, "alta-1"); hp.push(1, "alta-2"); hp.push(2, "media-2")
assert [hp.pop() for _ in range(4)] == [(1, "alta-1"), (1, "alta-2"), (2, "media-1"), (2, "media-2")]

# 4. TablaHash: colision forzada, duplicado (sobrescritura) y resize automatico
th = TablaHash(cap=4, hash_fn=lambda k: ord(k[0]) % 4)  # A(65%4=1), E(69%4=1), I(73%4=1) colisionan!
th.put("A", 1)
th.put("E", 2)
th.put("I", 3)
assert th.collisions >= 2, f"Esperaba colisiones forzadas, obtuvo {th.collisions}"
th.put("A", 99)  # duplicado actualiza sin incrementar tamano
assert len(th) == 3 and th.get("A") == 99
th.put("M", 4)  # 4/4 > 0.75 dispara resize -> cap=8
assert th.capacity == 8 and th.get("E") == 2 and th.get("I") == 3 and th.get("M") == 4
assert th.get("Z") is None

print(
    f"OK test-aed-w3-estructuras (Pila/Cola growth/MinHeap desempate FIFO/"
    f"TablaHash colisiones={th.collisions} cap_final={th.capacity})"
)
