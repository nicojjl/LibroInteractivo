import json
from pathlib import Path
import sys
import tempfile
import unittest

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

import main as app  # noqa: E402


class TestConciliacionPagos(unittest.TestCase):
    def test_ejemplo_publico_exacto(self):
        esperado = json.loads((BASE_DIR / "datos" / "informe_publico_esperado.json").read_text(encoding="utf-8"))
        obtenido = app.conciliar_archivos(BASE_DIR / "datos" / "ventas.csv", BASE_DIR / "datos" / "pagos.csv")
        self.assertEqual(obtenido, esperado)

    def test_duplicado_excluido_de_ambos_lados(self):
        obtenido = app.conciliar_archivos(BASE_DIR / "datos" / "ventas.csv", BASE_DIR / "datos" / "pagos.csv")
        ids_conciliados = (
            {x["id"] for x in obtenido["coincidencias"]}
            | {x["id"] for x in obtenido["ventas_sin_pago"]}
            | {x["id"] for x in obtenido["pagos_sin_venta"]}
            | {x["id"] for x in obtenido["diferencias"]}
        )
        self.assertNotIn("V04", ids_conciliados)
        self.assertEqual(obtenido["duplicados"], [{"fuente": "ventas", "id": "V04", "lineas": [5, 6]}])

    def test_archivo_sin_encabezado_lanza_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            v = Path(tmp) / "v.csv"
            p = Path(tmp) / "p.csv"
            v.write_text("", encoding="utf-8")
            p.write_text("id,monto\nP1,100\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                app.conciliar_archivos(v, p)

    def test_encabezado_invalido_lanza_error(self):
        with tempfile.TemporaryDirectory() as tmp:
            v = Path(tmp) / "v.csv"
            p = Path(tmp) / "p.csv"
            v.write_text("codigo,valor\nV1,100\n", encoding="utf-8")
            p.write_text("id,monto\nV1,100\n", encoding="utf-8")
            with self.assertRaises(ValueError):
                app.conciliar_archivos(v, p)

    def test_estabilidad_al_reordenar_entradas_validas(self):
        with tempfile.TemporaryDirectory() as tmp:
            v1, p1 = Path(tmp) / "v1.csv", Path(tmp) / "p1.csv"
            v2, p2 = Path(tmp) / "v2.csv", Path(tmp) / "p2.csv"
            v1.write_text("id,monto\nA,100\nB,200\nC,300\n", encoding="utf-8")
            p1.write_text("id,monto\nA,100\nB,250\nD,50\n", encoding="utf-8")
            v2.write_text("id,monto\nC,300\nA,100\nB,200\n", encoding="utf-8")
            p2.write_text("id,monto\nD,50\nB,250\nA,100\n", encoding="utf-8")
            self.assertEqual(app.conciliar_archivos(v1, p1), app.conciliar_archivos(v2, p2))

    def test_muestra_sintetica_20_registros(self):
        r = app.conciliar_archivos(BASE_DIR / "datos" / "eval_ventas.csv", BASE_DIR / "datos" / "eval_pagos.csv")
        self.assertEqual(len(r["coincidencias"]), 15)
        self.assertEqual([d["id"] for d in r["diferencias"]], ["S02", "S05", "S12"])
        self.assertEqual([d["diferencia"] for d in r["diferencias"]], [-100, 150, -50])
        self.assertEqual([x["id"] for x in r["ventas_sin_pago"]], ["S08", "S20"])
        self.assertEqual([x["id"] for x in r["pagos_sin_venta"]], ["S21", "S22"])
        self.assertEqual(r["duplicados"], [])
        self.assertEqual(r["filas_invalidas"], [])


if __name__ == "__main__":
    unittest.main()
