"""Variante autónoma de Conciliación de pagos (Intermedio · sin pasos guiados).

Contrato:
- `conciliar_pares(ventas, pagos)` recibe listas de tuplas `(id_raw, monto)`.
- Ignora IDs vacíos o montos negativos/no enteros/bool registrándolos en `invalidos`.
- Si un ID aparece más de una vez en ventas o en pagos, lo marca en `ambiguos` y lo excluye.
- Calcula `diferencias = {id: pago - venta}` cuando pago != venta.
"""


def _indexar(filas):
    conteo = {}
    mapa = {}
    invalidos = []
    for raw_id, monto in filas:
        fid = str(raw_id or "").strip().upper()
        if not fid or not isinstance(monto, int) or isinstance(monto, bool) or monto < 0:
            invalidos.append((raw_id, monto))
            continue
        conteo[fid] = conteo.get(fid, 0) + 1
        mapa[fid] = monto
    ambiguos = sorted(k for k, n in conteo.items() if n > 1)
    for k in ambiguos:
        mapa.pop(k, None)
    return mapa, set(ambiguos), invalidos


def conciliar_pares(ventas, pagos):
    v_map, v_amb, v_inv = _indexar(ventas)
    p_map, p_amb, p_inv = _indexar(pagos)
    ambiguos = sorted(v_amb | p_amb)
    for k in ambiguos:
        v_map.pop(k, None)
        p_map.pop(k, None)
    comunes = sorted(set(v_map) & set(p_map))
    coincidencias = [k for k in comunes if v_map[k] == p_map[k]]
    diferencias = {k: p_map[k] - v_map[k] for k in comunes if v_map[k] != p_map[k]}
    return {
        "coincidencias": coincidencias,
        "diferencias": diferencias,
        "solo_ventas": sorted(set(v_map) - set(p_map)),
        "solo_pagos": sorted(set(p_map) - set(v_map)),
        "ambiguos": ambiguos,
        "invalidos": v_inv + p_inv,
    }
