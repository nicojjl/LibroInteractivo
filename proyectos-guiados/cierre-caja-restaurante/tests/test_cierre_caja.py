import json
import pathlib
import unittest

import main

FIXTURE_PATH = pathlib.Path(__file__).resolve().parent.parent / "datos" / "ventas_demo.json"


class TestCierreCaja(unittest.TestCase):
    def test_ejemplo_publico(self):
        c, t, p = main.calcular_cierre([4500, 3200, 8800, 3500])
        self.assertEqual((c, t), (4, 20000))
        self.assertAlmostEqual(p, 5000.0)
        self.assertEqual(
            main.formatear_resumen(c, t, p),
            "Cantidad: 4\nTotal: 20000\nPromedio: 5000.00",
        )

    def test_lista_vacia(self):
        self.assertEqual(main.calcular_cierre([]), (0, 0, 0.0))
        self.assertEqual(
            main.formatear_resumen(0, 0, 0.0),
            "Cantidad: 0\nTotal: 0\nPromedio: 0.00",
        )

    def test_una_venta(self):
        self.assertEqual(main.calcular_cierre([7500]), (1, 7500, 7500.0))

    def test_montos_repetidos_y_orden_distinto(self):
        r1 = main.calcular_cierre([2000, 5000, 2000, 3000])
        r2 = main.calcular_cierre([5000, 3000, 2000, 2000])
        self.assertEqual(r1, (4, 12000, 3000.0))
        self.assertEqual(r1, r2)

    def test_venta_con_valor_cero(self):
        self.assertEqual(main.calcular_cierre([4000, 0, 2000]), (3, 6000, 2000.0))

    def test_bloque_editable_y_fixture_externo(self):
        data = json.loads(FIXTURE_PATH.read_text(encoding="utf-8"))
        self.assertEqual(main.calcular_cierre(main.VENTAS_DEMO), (4, 20000, 5000.0))
        self.assertEqual(main.calcular_cierre(data["fixture_verificador"]), (4, 20000, 5000.0))

    def test_extension_descuento_umbrales(self):
        # 19990: sin descuento
        self.assertEqual(main.calcular_cierre_con_descuento([10000, 9990]), (2, 19990, 0, 19990, 9995.0))
        # 20000: 10% inclusive -> 2000 descuento, 18000 final
        self.assertEqual(main.calcular_cierre_con_descuento([12000, 8000]), (2, 20000, 2000, 18000, 10000.0))
        # 20010: 10% -> 2001 descuento, 18009 final
        self.assertEqual(main.calcular_cierre_con_descuento([15000, 5010]), (2, 20010, 2001, 18009, 10005.0))


if __name__ == "__main__":
    unittest.main()
