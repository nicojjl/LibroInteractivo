"""Solución oficial de referencia: Cierre de caja de un restaurante.

Alternativa equivalente usando sum()/len() en lugar de contador y acumulador manuales:
- Manual (for): enseña cómo cambian `cantidad` y `total` paso a paso en cada iteración.
- Con sum()/len(): más concisa e idiomática en Python una vez dominado el bucle.
"""

VENTAS_DEMO = [4500, 3200, 8800, 3500]


def calcular_cierre(ventas):
    cantidad = len(ventas)
    total = sum(ventas)
    promedio = total / cantidad if cantidad else 0.0
    return cantidad, total, promedio


def calcular_cierre_con_descuento(ventas, umbral=20000, porcentaje=10):
    cantidad, total, promedio = calcular_cierre(ventas)
    descuento = (total * porcentaje) // 100 if total >= umbral else 0
    return cantidad, total, descuento, total - descuento, promedio


def formatear_resumen(cantidad, total, promedio):
    return f"Cantidad: {cantidad}\nTotal: {total}\nPromedio: {promedio:.2f}"


if __name__ == "__main__":
    print(formatear_resumen(*calcular_cierre(VENTAS_DEMO)))
