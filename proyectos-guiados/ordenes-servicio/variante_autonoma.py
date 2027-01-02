"""Variante autónoma de Órdenes de servicio (Básico alto · sin pasos guiados).

Contrato:
- `resumir_ordenes(ordenes)` recibe una lista de dicts `{id, equipo, estado}`.
- Estados válidos: "pendiente" y "cerrada". Cualquier otro valor lanza ValueError.
- IDs repetidos (tras `.strip().upper()`) lanzan ValueError.
- Lista vacía devuelve `{"total": 0, "pendientes": [], "cerradas": []}`.
- Listas de IDs devueltas ordenadas alfabéticamente.
"""

ESTADOS_VALIDOS = {"pendiente", "cerrada"}


def resumir_ordenes(ordenes):
    vistos = set()
    pendientes = []
    cerradas = []
    for o in ordenes:
        oid = str(o.get("id", "")).strip().upper()
        if not oid:
            raise ValueError("ID vacío")
        if oid in vistos:
            raise ValueError(f"ID duplicado: {oid}")
        vistos.add(oid)
        estado = o.get("estado")
        if estado not in ESTADOS_VALIDOS:
            raise ValueError(f"Estado inválido: {estado!r}")
        if estado == "pendiente":
            pendientes.append(oid)
        else:
            cerradas.append(oid)
    return {
        "total": len(vistos),
        "pendientes": sorted(pendientes),
        "cerradas": sorted(cerradas),
    }
