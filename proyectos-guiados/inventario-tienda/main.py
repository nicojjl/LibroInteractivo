"""Inventario de una tienda (Básico · M4–M6).

Gestiona un diccionario SKU -> cantidad con menú interactivo:
  1) Consultar  2) Ingresar  3) Vender  4) Salir
Sin exigir excepciones (try/except): valida cadenas de dígitos ASCII > 0.
"""

INVENTARIO_INICIAL = {
    "TAZA": 5,
    "VASO": 0,
}


def normalizar_sku(texto):
    """Normaliza un SKU a mayúsculas sin espacios exteriores."""
    return texto.strip().upper()


def parsear_cantidad_positiva(texto):
    """Devuelve int > 0 si el texto representa un entero positivo; si no, None."""
    limpio = texto.strip()
    if not limpio or not limpio.isascii() or not limpio.isdigit():
        return None
    cantidad = int(limpio)
    if cantidad <= 0:
        return None
    return cantidad


def consultar_stock(inventario, sku_raw):
    sku = normalizar_sku(sku_raw)
    if sku not in inventario:
        return False, f"SKU no existe: {sku or '(vacío)'}"
    return True, f"Stock de {sku}: {inventario[sku]}"


def ingresar_stock(inventario, sku_raw, cantidad_raw):
    sku = normalizar_sku(sku_raw)
    if sku not in inventario:
        return False, f"SKU no existe: {sku or '(vacío)'}"
    cantidad = parsear_cantidad_positiva(cantidad_raw)
    if cantidad is None:
        return False, "Cantidad inválida: ingresa un entero positivo."
    # Solo se muta el diccionario después de validar SKU y cantidad.
    inventario[sku] += cantidad
    return True, f"Ingreso OK. {sku}: {inventario[sku]}"


def vender_stock(inventario, sku_raw, cantidad_raw):
    sku = normalizar_sku(sku_raw)
    if sku not in inventario:
        return False, f"SKU no existe: {sku or '(vacío)'}"
    cantidad = parsear_cantidad_positiva(cantidad_raw)
    if cantidad is None:
        return False, "Cantidad inválida: ingresa un entero positivo."
    stock_actual = inventario[sku]
    if cantidad > stock_actual:
        return False, f"Venta rechazada: stock insuficiente de {sku} (actual: {stock_actual})."
    # La mutación ocurre únicamente cuando todas las validaciones pasan.
    inventario[sku] = stock_actual - cantidad
    return True, f"Venta OK. {sku}: {inventario[sku]}"


def ejecutar_menu(inventario):
    while True:
        print("\n=== Menú Inventario ===")
        print("1) Consultar  2) Ingresar  3) Vender  4) Salir")
        opcion = input("Opción: ").strip()

        if opcion == "1":
            _, mensaje = consultar_stock(inventario, input("SKU: "))
            print(mensaje)
        elif opcion == "2":
            sku_raw = input("SKU: ")
            cantidad_raw = input("Cantidad a ingresar: ")
            _, mensaje = ingresar_stock(inventario, sku_raw, cantidad_raw)
            print(mensaje)
        elif opcion == "3":
            sku_raw = input("SKU: ")
            cantidad_raw = input("Cantidad a vender: ")
            _, mensaje = vender_stock(inventario, sku_raw, cantidad_raw)
            print(mensaje)
        elif opcion == "4":
            print("Saliendo del inventario.")
            break
        else:
            print("Opción inválida. Elige 1, 2, 3 o 4.")


if __name__ == "__main__":
    ejecutar_menu(dict(INVENTARIO_INICIAL))
