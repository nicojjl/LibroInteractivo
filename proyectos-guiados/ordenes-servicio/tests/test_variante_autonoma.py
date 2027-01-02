import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from variante_autonoma import resumir_ordenes


class TestVarianteOrdenes(unittest.TestCase):
    def test_vacio(self):
        self.assertEqual(resumir_ordenes([]), {"total": 0, "pendientes": [], "cerradas": []})

    def test_nominal_ordenado(self):
        data = [
            {"id": "o02", "equipo": "Switch", "estado": "cerrada"},
            {"id": "O01", "equipo": "Router", "estado": "pendiente"},
        ]
        self.assertEqual(resumir_ordenes(data), {"total": 2, "pendientes": ["O01"], "cerradas": ["O02"]})

    def test_duplicado_y_estado_invalido(self):
        with self.assertRaises(ValueError):
            resumir_ordenes([{"id": "O01", "estado": "pendiente"}, {"id": "o01", "estado": "cerrada"}])
        with self.assertRaises(ValueError):
            resumir_ordenes([{"id": "O09", "estado": "cancelada"}])


if __name__ == "__main__":
    unittest.main()
