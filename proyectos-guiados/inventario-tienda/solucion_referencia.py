"""Solución oficial alternativa para Inventario de una tienda (stdlib, sin try/except)."""

STOCK_BASE = {"TAZA": 5, "VASO": 0}


def normalizar_sku(texto):
    return str(texto).strip().upper()


def leer_entero_positivo(texto):
    s = str(texto).strip()
    return int(s) if s and s.isascii() and s.isdigit() and int(s) > 0 else None


def aplicar_operacion(inventario, opcion, sku_raw, cantidad_raw=None):
    sku = normalizar_sku(sku_raw)
    if sku not in inventario:
        return f"No existe el SKU {sku or '(vacío)'}."
    if opcion == "1":
        return f"{sku} -> {inventario[sku]}"

    cantidad = leer_entero_positivo(cantidad_raw)
    if cantidad is None:
        return "Cantidad inválida: debe ser un entero positivo."

    if opcion == "2":
        inventario[sku] += cantidad
        return f"Ingreso aplicado. {sku}: {inventario[sku]}"

    if cantidad <= inventario[sku]:
        inventario[sku] -= cantidad
        return f"Venta aplicada. {sku}: {inventario[sku]}"
    return f"Venta rechazada por falta de stock. {sku}: {inventario[sku]}"


def main():
    inventario = dict(STOCK_BASE)
    while True:
        print("1. Consultar | 2. Ingresar | 3. Vender | 4. Salir")
        op = input("Opción: ").strip()
        if op == "4":
            print("Sesión finalizada.")
            return
        if op not in ("1", "2", "3"):
            print("Opción inválida.")
            continue
        sku = input("SKU: ")
        cant = None if op == "1" else input("Cantidad: ")
        print(aplicar_operacion(inventario, op, sku, cant))


if __name__ == "__main__":
    main()
