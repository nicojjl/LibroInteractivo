"""Variante autónoma de Cierre de caja (sin pasos guiados).

Reglas:
- `ventas`: lista de montos enteros en pesos (>= 0). Si hay un monto negativo, lanzar ValueError.
- Lista vacía: devuelve cantidad=0, total_bruto=0, descuento=0, total_neto=0, promedio=0.0, propina=0.
- Descuento escalonado: 10 % (división entera // 10) solo si total_bruto >= 30000 (inclusive).
- Si `incluir_propina=True`, calcula 10 % (// 10) sobre total_neto; en caso contrario 0.
- `promedio`: total_bruto / cantidad (float, 0.0 si cantidad == 0).
"""


def cierre_turno_autonomo(ventas, incluir_propina=False):
    for monto in ventas:
        if not isinstance(monto, int) or isinstance(monto, bool) or monto < 0:
            raise ValueError(f"Monto inválido: {monto!r}")

    cantidad = len(ventas)
    if cantidad == 0:
        return {
            "cantidad": 0,
            "total_bruto": 0,
            "descuento": 0,
            "total_neto": 0,
            "promedio": 0.0,
            "propina": 0,
        }

    total_bruto = sum(ventas)
    descuento = total_bruto // 10 if total_bruto >= 30000 else 0
    total_neto = total_bruto - descuento
    propina = total_neto // 10 if incluir_propina else 0
    return {
        "cantidad": cantidad,
        "total_bruto": total_bruto,
        "descuento": descuento,
        "total_neto": total_neto,
        "promedio": total_bruto / cantidad,
        "propina": propina,
    }
