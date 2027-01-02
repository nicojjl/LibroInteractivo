import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from variante_autonoma import conciliar_pares


class TestVarianteConciliacion(unittest.TestCase):
    def test_vacio(self):
        self.assertEqual(
            conciliar_pares([], []),
            {"coincidencias": [], "diferencias": {}, "solo_ventas": [], "solo_pagos": [], "ambiguos": [], "invalidos": []},
        )

    def test_nominal_diferencia_y_duplicados(self):
        res = conciliar_pares(
            [("v01", 1200), ("V02", 500), ("V03", 100), ("V03", 100)],
            [("V01", 1100), ("V02", 500), ("V04", 900), ("V03", 100), ("", 10)],
        )
        self.assertEqual(res["coincidencias"], ["V02"])
        self.assertEqual(res["diferencias"], {"V01": -100})
        self.assertEqual(res["solo_ventas"], [])
        self.assertEqual(res["solo_pagos"], ["V04"])
        self.assertEqual(res["ambiguos"], ["V03"])
        self.assertEqual(len(res["invalidos"]), 1)


if __name__ == "__main__":
    unittest.main()
