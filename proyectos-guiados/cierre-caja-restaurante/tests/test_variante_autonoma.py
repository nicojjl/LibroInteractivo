import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from variante_autonoma import cierre_turno_autonomo


class TestVarianteAutonoma(unittest.TestCase):
    def test_lista_vacia(self):
        self.assertEqual(
            cierre_turno_autonomo([]),
            {
                "cantidad": 0,
                "total_bruto": 0,
                "descuento": 0,
                "total_neto": 0,
                "promedio": 0.0,
                "propina": 0,
            },
        )

    def test_borde_sin_descuento(self):
        res = cierre_turno_autonomo([15000, 14999])
        self.assertEqual(res["total_bruto"], 29999)
        self.assertEqual(res["descuento"], 0)
        self.assertEqual(res["total_neto"], 29999)

    def test_borde_con_descuento_y_propina(self):
        res = cierre_turno_autonomo([10000, 20000], incluir_propina=True)
        self.assertEqual(res["descuento"], 3000)
        self.assertEqual(res["total_neto"], 27000)
        self.assertEqual(res["propina"], 2700)
        self.assertEqual(res["promedio"], 15000.0)

    def test_rechaza_negativo_y_bool(self):
        with self.assertRaises(ValueError):
            cierre_turno_autonomo([1000, -50])
        with self.assertRaises(ValueError):
            cierre_turno_autonomo([True])


if __name__ == "__main__":
    unittest.main()
