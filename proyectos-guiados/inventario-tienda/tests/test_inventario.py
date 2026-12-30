import json
from pathlib import Path
import re
import subprocess
import sys
import unittest

BASE_DIR = Path(__file__).resolve().parent.parent
MAIN_PY = BASE_DIR / "main.py"
DEMO_JSON = BASE_DIR / "datos" / "inventario_demo.json"


def has_stock(output, sku, qty):
    """Comprueba que el SKU y su stock final aparezcan en la salida sin depender del formato."""
    return bool(re.search(rf"\b{re.escape(sku.upper())}\b\s*(?:[:=]|->|ACTUAL:?|STOCK:?|\s)*\b{qty}\b", output.upper()))


def run_cli(inputs):
    """Ejecuta main.py con una secuencia terminada en salida ('4') y timeout."""
    assert inputs and inputs[-1] == "4", "Cada prueba debe terminar con entrada de salida '4'."
    payload = "\n".join(inputs) + "\n"
    return subprocess.run(
        [sys.executable, str(MAIN_PY)],
        input=payload,
        text=True,
        capture_output=True,
        timeout=5,
        cwd=str(BASE_DIR),
    )


class TestInventarioTienda(unittest.TestCase):
    def test_ejemplo_publico_y_normalizacion(self):
        proc = run_cli([
            "3", "  taza  ", "2",   # TAZA: 5 -> 3
            "3", "TAZA", "4",       # rechaza -> sigue 3
            "2", " vaso ", "3",     # VASO: 0 -> 3
            "1", "taza",
            "1", "vaso",
            "4",
        ])
        self.assertEqual(proc.returncode, 0, proc.stderr)
        out = proc.stdout.upper()
        self.assertIn("RECHAZ", out)
        self.assertTrue(has_stock(out, "TAZA", 3), proc.stdout)
        self.assertTrue(has_stock(out, "VASO", 3), proc.stdout)

    def test_sku_inexistente_no_muta(self):
        proc = run_cli([
            "1", "plato",
            "2", "PLATO", "5",
            "3", "plato", "1",
            "1", "TAZA",
            "4",
        ])
        self.assertEqual(proc.returncode, 0, proc.stderr)
        out = proc.stdout.upper()
        self.assertGreaterEqual(out.count("NO EXISTE"), 3)
        self.assertTrue(has_stock(out, "TAZA", 5), proc.stdout)

    def test_opcion_invalida_continua_hasta_salir(self):
        proc = run_cli(["9", "x", "", "1", "TAZA", "4"])
        self.assertEqual(proc.returncode, 0, proc.stderr)
        out = proc.stdout.upper()
        self.assertGreaterEqual(out.count("INV"), 3)
        self.assertTrue(has_stock(out, "TAZA", 5), proc.stdout)

    def test_cantidades_invalidas_en_ingreso_y_venta(self):
        proc = run_cli([
            "2", "TAZA", "",
            "2", "TAZA", "abc",
            "2", "TAZA", "0",
            "2", "TAZA", "-3",
            "3", "TAZA", "",
            "3", "TAZA", "dos",
            "3", "TAZA", "0",
            "3", "TAZA", "-1",
            "1", "TAZA",
            "1", "VASO",
            "4",
        ])
        self.assertEqual(proc.returncode, 0, proc.stderr)
        out = proc.stdout.upper()
        self.assertGreaterEqual(out.count("INV"), 8)
        self.assertTrue(has_stock(out, "TAZA", 5), proc.stdout)
        self.assertTrue(has_stock(out, "VASO", 0), proc.stdout)

    def test_venta_exacta_del_saldo(self):
        proc = run_cli(["3", "TAZA", "5", "1", "TAZA", "4"])
        self.assertEqual(proc.returncode, 0, proc.stderr)
        out = proc.stdout.upper()
        self.assertTrue(has_stock(out, "TAZA", 0), proc.stdout)
        self.assertNotIn("RECHAZ", out)

    def test_venta_sin_stock(self):
        proc = run_cli(["3", "VASO", "1", "1", "VASO", "4"])
        self.assertEqual(proc.returncode, 0, proc.stderr)
        out = proc.stdout.upper()
        self.assertIn("RECHAZ", out)
        self.assertTrue(has_stock(out, "VASO", 0), proc.stdout)

    def test_fixture_demo_json(self):
        data = json.loads(DEMO_JSON.read_text(encoding="utf-8"))
        self.assertEqual(data["inventario_inicial"], {"TAZA": 5, "VASO": 0})
        self.assertEqual(data["secuencia_publica"][-1], "4")
        proc = run_cli(data["secuencia_publica"])
        self.assertEqual(proc.returncode, 0, proc.stderr)
        out = proc.stdout.upper()
        self.assertTrue(has_stock(out, "TAZA", 3), proc.stdout)
        self.assertTrue(has_stock(out, "VASO", 3), proc.stdout)

    def test_salida_limpia_inmediata(self):
        proc = run_cli(["4"])
        self.assertEqual(proc.returncode, 0, proc.stderr)
        self.assertTrue(proc.stdout.strip())


if __name__ == "__main__":
    unittest.main()
