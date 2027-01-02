import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from variante_autonoma import aplicar_lote_movimientos


class TestVarianteInventario(unittest.TestCase):
    def test_vacio_no_muta(self):
        base = {"TAZA": 5}
        nuevo, rech = aplicar_lote_movimientos(base, [])
        self.assertEqual(nuevo, {"TAZA": 5})
        self.assertEqual(rech, [])
        nuevo["TAZA"] = 99
        self.assertEqual(base["TAZA"], 5)

    def test_nominal_y_normalizacion(self):
        nuevo, rech = aplicar_lote_movimientos(
            {"taza": 5, "vaso": 0},
            [("venta", " taza ", 2), ("ingreso", "VASO", 3)],
        )
        self.assertEqual(nuevo, {"TAZA": 3, "VASO": 3})
        self.assertEqual(rech, [])

    def test_rechaza_bordes(self):
        nuevo, rech = aplicar_lote_movimientos(
            {"TAZA": 2},
            [("venta", "TAZA", 5), ("ingreso", "TAZA", True), ("ingreso", "NOEX", 1), ("ingreso", "TAZA", -1)],
        )
        self.assertEqual(nuevo, {"TAZA": 2})
        self.assertEqual([r[1] for r in rech], ["stock_insuficiente", "cantidad_invalida", "sku_ausente", "cantidad_invalida"])


if __name__ == "__main__":
    unittest.main()
