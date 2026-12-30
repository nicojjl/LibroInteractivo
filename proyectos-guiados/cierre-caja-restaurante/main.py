"""Cierre de caja de un restaurante (Básico · M0–M3 + extensión M4).

Directorio de trabajo: cierre-caja-restaurante/
Ejecución: python main.py
"""

# Bloque editable de datos de prueba (pesos enteros)
VENTAS_DEMO = [4500, 3200, 8800, 3500]


def calcular_cierre(ventas):
    """Devuelve (cantidad, total, promedio) para una lista de ventas enteras.

    Reglas:
    - Lista vacía -> (0, 0, 0.0)
    - total en pesos enteros
    - promedio en float (se formatea con 2 decimales al imprimir)
    """
    cantidad = 0
    total = 0
    for monto in ventas:
        cantidad += 1
        total += monto
    promedio = 0.0 if cantidad == 0 else total / cantidad
    return cantidad, total, promedio


def calcular_cierre_con_descuento(ventas, umbral=20000, porcentaje=10):
    """Extensión M4: aplica descuento porcentual entero desde `umbral` inclusive."""
    cantidad, total, promedio = calcular_cierre(ventas)
    if total >= umbral:
        descuento = (total * porcentaje) // 100
    else:
        descuento = 0
    total_final = total - descuento
    return cantidad, total, descuento, total_final, promedio


def formatear_resumen(cantidad, total, promedio):
    """Presenta el resumen base en exactamente tres líneas."""
    return (
        f"Cantidad: {cantidad}\n"
        f"Total: {total}\n"
        f"Promedio: {promedio:.2f}"
    )


if __name__ == "__main__":
    c, t, p = calcular_cierre(VENTAS_DEMO)
    print(formatear_resumen(c, t, p))
