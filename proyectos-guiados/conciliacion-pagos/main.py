"""Conciliación de pagos de un negocio (Intermedio).

Lee ventas.csv y pagos.csv (encabezado id,monto; pesos enteros >= 0).
Diferencia = pago - venta. Un ID duplicado en cualquier fuente se reporta y se
excluye de la conciliación. Las filas inválidas no cancelan el resto.
"""

import csv
import json
from pathlib import Path

COLUMNAS_REQUERIDAS = ("id", "monto")


def leer_fuente_csv(ruta, fuente):
    """Devuelve (validos_dict, duplicados_lista, invalidas_lista)."""
    path = Path(ruta)
    if not path.exists():
        raise FileNotFoundError(f"No existe el archivo '{path}'.")

    validos = {}
    lineas_por_id = {}
    invalidas = []

    with path.open("r", encoding="utf-8", newline="") as fh:
        lector = csv.reader(fh)
        encabezado = next(lector, None)
        if not encabezado:
            raise ValueError(f"El archivo '{fuente}' no tiene encabezado.")
        cols = [c.strip().lower() for c in encabezado]
        if any(req not in cols for req in COLUMNAS_REQUERIDAS):
            raise ValueError(
                f"Encabezado inválido en '{fuente}': se requieren columnas id,monto."
            )
        idx_id = cols.index("id")
        idx_monto = cols.index("monto")

        for num_linea, fila in enumerate(lector, start=2):
            crudo = ",".join(fila)
            if len(fila) <= max(idx_id, idx_monto):
                invalidas.append({
                    "fuente": fuente,
                    "linea": num_linea,
                    "motivo": "columnas incompletas",
                    "crudo": crudo,
                })
                continue

            rid = fila[idx_id].strip().upper()
            monto_raw = fila[idx_monto].strip()
            if not rid:
                invalidas.append({
                    "fuente": fuente,
                    "linea": num_linea,
                    "motivo": "id vacío",
                    "crudo": crudo,
                })
                continue

            try:
                monto = int(monto_raw)
            except ValueError:
                invalidas.append({
                    "fuente": fuente,
                    "linea": num_linea,
                    "motivo": "monto inválido",
                    "crudo": crudo,
                })
                continue

            if monto < 0:
                invalidas.append({
                    "fuente": fuente,
                    "linea": num_linea,
                    "motivo": "monto inválido",
                    "crudo": crudo,
                })
                continue

            lineas_por_id.setdefault(rid, []).append(num_linea)
            validos[rid] = monto

    duplicados = []
    for rid in sorted(lineas_por_id):
        lineas = lineas_por_id[rid]
        if len(lineas) > 1:
            duplicados.append({"fuente": fuente, "id": rid, "lineas": lineas})
            validos.pop(rid, None)

    return validos, duplicados, invalidas


def conciliar_archivos(ruta_ventas, ruta_pagos):
    ventas, dup_v, inv_v = leer_fuente_csv(ruta_ventas, "ventas")
    pagos, dup_p, inv_p = leer_fuente_csv(ruta_pagos, "pagos")

    duplicados = sorted(dup_v + dup_p, key=lambda d: (d["fuente"], d["id"]))
    ids_ambiguos = {d["id"] for d in duplicados}

    # Excluir IDs ambiguos de ambos lados antes de conciliar.
    ventas_limpias = {k: v for k, v in ventas.items() if k not in ids_ambiguos}
    pagos_limpios = {k: v for k, v in pagos.items() if k not in ids_ambiguos}

    coincidencias = []
    ventas_sin_pago = []
    pagos_sin_venta = []
    diferencias = []

    for rid in sorted(set(ventas_limpias) | set(pagos_limpios)):
        en_v = rid in ventas_limpias
        en_p = rid in pagos_limpios
        if en_v and en_p:
            mv = ventas_limpias[rid]
            mp = pagos_limpios[rid]
            if mp == mv:
                coincidencias.append({"id": rid, "monto": mv})
            else:
                diferencias.append({
                    "id": rid,
                    "venta": mv,
                    "pago": mp,
                    "diferencia": mp - mv,
                })
        elif en_v:
            ventas_sin_pago.append({"id": rid, "monto": ventas_limpias[rid]})
        else:
            pagos_sin_venta.append({"id": rid, "monto": pagos_limpios[rid]})

    filas_invalidas = sorted(inv_v + inv_p, key=lambda r: (r["fuente"], r["linea"]))
    return {
        "coincidencias": coincidencias,
        "ventas_sin_pago": ventas_sin_pago,
        "pagos_sin_venta": pagos_sin_venta,
        "diferencias": diferencias,
        "duplicados": duplicados,
        "filas_invalidas": filas_invalidas,
    }


def formatear_informe(informe):
    return json.dumps(informe, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    resultado = conciliar_archivos(Path("datos/ventas.csv"), Path("datos/pagos.csv"))
    print(formatear_informe(resultado))
