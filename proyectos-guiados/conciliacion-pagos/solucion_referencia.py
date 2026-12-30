"""Solución oficial alternativa usando conjuntos (&, -) y csv.DictReader."""

import csv
import json
from pathlib import Path


def _cargar(ruta, fuente):
    p = Path(ruta)
    with p.open("r", encoding="utf-8", newline="") as fh:
        lector = csv.DictReader(fh)
        if not lector.fieldnames:
            raise ValueError(f"Archivo '{fuente}' sin encabezado.")
        campos = {c.strip().lower(): c for c in lector.fieldnames if c}
        if "id" not in campos or "monto" not in campos:
            raise ValueError(f"Faltan columnas id,monto en '{fuente}'.")

        valores = {}
        lineas = {}
        invalidas = []
        for idx, row in enumerate(lector, start=2):
            raw_id = (row.get(campos["id"]) or "").strip().upper()
            raw_m = (row.get(campos["monto"]) or "").strip()
            crudo = f"{(row.get(campos['id']) or '').strip()},{(row.get(campos['monto']) or '').strip()}"
            if not raw_id:
                invalidas.append({"fuente": fuente, "linea": idx, "motivo": "id vacío", "crudo": crudo})
                continue
            try:
                monto = int(raw_m)
                if monto < 0:
                    raise ValueError("negativo")
            except ValueError:
                invalidas.append({"fuente": fuente, "linea": idx, "motivo": "monto inválido", "crudo": crudo})
                continue
            lineas.setdefault(raw_id, []).append(idx)
            valores[raw_id] = monto

    dups = [
        {"fuente": fuente, "id": k, "lineas": v}
        for k, v in sorted(lineas.items())
        if len(v) > 1
    ]
    for d in dups:
        valores.pop(d["id"], None)
    return valores, dups, invalidas


def conciliar_archivos(ruta_ventas, ruta_pagos):
    v, dv, iv = _cargar(ruta_ventas, "ventas")
    p, dp, ip = _cargar(ruta_pagos, "pagos")
    dups = sorted(dv + dp, key=lambda d: (d["fuente"], d["id"]))
    amb = {d["id"] for d in dups}
    v = {k: val for k, val in v.items() if k not in amb}
    p = {k: val for k, val in p.items() if k not in amb}

    comunes = sorted(set(v) & set(p))
    return {
        "coincidencias": [{"id": k, "monto": v[k]} for k in comunes if p[k] == v[k]],
        "ventas_sin_pago": [{"id": k, "monto": v[k]} for k in sorted(set(v) - set(p))],
        "pagos_sin_venta": [{"id": k, "monto": p[k]} for k in sorted(set(p) - set(v))],
        "diferencias": [
            {"id": k, "venta": v[k], "pago": p[k], "diferencia": p[k] - v[k]}
            for k in comunes if p[k] != v[k]
        ],
        "duplicados": dups,
        "filas_invalidas": sorted(iv + ip, key=lambda r: (r["fuente"], r["linea"])),
    }


def formatear_informe(informe):
    return json.dumps(informe, ensure_ascii=False, indent=2)


if __name__ == "__main__":
    print(formatear_informe(conciliar_archivos("datos/ventas.csv", "datos/pagos.csv")))
