import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from solucion_funciones import resumir_notas


class TestEvaluacionFunciones(unittest.TestCase):
    def test_vacia_y_no_muta(self):
        self.assertIsNone(resumir_notas([]))
        datos = [5.0, 4.0, 6.0]
        pesos = [1, 2, 1]
        res = resumir_notas(datos, pesos=pesos)
        self.assertEqual(res["promedio"], 4.75)
        self.assertEqual(datos, [5.0, 4.0, 6.0])
        self.assertEqual(pesos, [1, 2, 1])

    def test_limite_inclusivo_aprobacion(self):
        res = resumir_notas([3.9, 4.0, 4.1], aprobacion=4.0)
        self.assertEqual(res["aprobadas"], 2)

    def test_rechaza_bool_y_rangos(self):
        with self.assertRaises(ValueError):
            resumir_notas([True, 5.0])
        with self.assertRaises(ValueError):
            resumir_notas([0.5, 5.0])
        with self.assertRaises(ValueError):
            resumir_notas([5.0, 6.0], pesos=[1])
        with self.assertRaises(ValueError):
            resumir_notas([5.0, 6.0], pesos=[0, 0])


if __name__ == "__main__":
    unittest.main()
