"""Variante autónoma de Inventario de tienda (Básico · sin pasos guiados).

Contrato:
- `aplicar_lote_movimientos(stock_inicial, movimientos)` no muta `stock_inicial`.
- Cada movimiento es una tupla/lista `(tipo, sku, cantidad)` donde tipo ∈ {"ingreso", "venta"}.
- Normaliza `sku` con `.strip().upper()`. Rechaza bool o cantidades <= 0, SKUs ausentes o
  ventas que superen el stock disponible, agregándolos a `rechazados` con motivo.
- Devuelve `(nuevo_stock, rechazados)`.
"""


def aplicar_lote_movimientos(stock_inicial, movimientos):
    nuevo = {k.strip().upper(): int(v) for k, v in stock_inicial.items()}
    rechazados = []
    for mov in movimientos:
        if len(mov) != 3:
            rechazados.append((mov, "formato_invalido"))
            continue
        tipo, sku_raw, cant = mov
        sku = str(sku_raw).strip().upper()
        if sku not in nuevo:
            rechazados.append((sku, "sku_ausente"))
            continue
        if not isinstance(cant, int) or isinstance(cant, bool) or cant <= 0:
            rechazados.append((sku, "cantidad_invalida"))
            continue
        if tipo == "ingreso":
            nuevo[sku] += cant
        elif tipo == "venta":
            if cant > nuevo[sku]:
                rechazados.append((sku, "stock_insuficiente"))
            else:
                nuevo[sku] -= cant
        else:
            rechazados.append((sku, "tipo_invalido"))
    return nuevo, rechazados
