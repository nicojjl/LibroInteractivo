"""Contrato de evaluación de Funciones (diseño limpio y casos borde)."""


def resumir_notas(notas, aprobacion=4.0, pesos=None):
    """Calcula estadísticas sin mutar `notas` ni `pesos`.

    - Si `notas` está vacía devuelve None.
    - Rechaza bool, None o valores fuera de [1.0, 7.0] con ValueError.
    - Si se entrega `pesos`, debe tener el mismo largo y suma > 0.
    """
    if not notas:
        return None
    limpias = []
    for x in notas:
        if isinstance(x, bool) or not isinstance(x, (int, float)):
            raise ValueError(f"Nota inválida: {x!r}")
        if x < 1.0 or x > 7.0:
            raise ValueError(f"Nota fuera de rango: {x}")
        limpias.append(float(x))

    if pesos is not None:
        if len(pesos) != len(limpias):
            raise ValueError("Largo de pesos no coincide con notas")
        if any(isinstance(w, bool) or not isinstance(w, (int, float)) or w < 0 for w in pesos):
            raise ValueError("Pesos inválidos")
        suma_w = sum(pesos)
        if suma_w <= 0:
            raise ValueError("La suma de pesos debe ser positiva")
        promedio = sum(n * w for n, w in zip(limpias, pesos)) / suma_w
    else:
        promedio = sum(limpias) / len(limpias)

    aprobadas = sum(1 for n in limpias if n >= aprobacion)
    return {
        "cantidad": len(limpias),
        "promedio": round(promedio, 2),
        "minimo": min(limpias),
        "maximo": max(limpias),
        "aprobadas": aprobadas,
    }
