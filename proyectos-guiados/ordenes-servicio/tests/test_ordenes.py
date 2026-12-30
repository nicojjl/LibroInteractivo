from pathlib import Path
import shutil
import sys
import tempfile
import unittest

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

import main as app  # noqa: E402


class TestOrdenesServicio(unittest.TestCase):
    def test_tmp_dos_sesiones_registrar_y_cerrar(self):
        """Prueba con directorio temporal: dos sesiones sobre la misma carpeta."""
        with tempfile.TemporaryDirectory() as tmp:
            archivo = Path(tmp) / "ordenes.json"
            # Sesión 1: carpeta sin archivo -> crear O01 Router -> guardar
            ordenes_s1 = app.cargar_ordenes(archivo)
            self.assertEqual(ordenes_s1, [])
            app.registrar_orden(ordenes_s1, "O01", "Router")
            app.guardar_ordenes(ordenes_s1, archivo)

            # Sesión 2: reiniciar carga -> misma orden pendiente -> cerrar -> persistir
            ordenes_s2 = app.cargar_ordenes(archivo)
            self.assertEqual(len(ordenes_s2), 1)
            self.assertEqual((ordenes_s2[0].id, ordenes_s2[0].equipo, ordenes_s2[0].estado), ("O01", "Router", "pendiente"))
            self.assertTrue(app.cerrar_orden(ordenes_s2, "O01"))
            app.guardar_ordenes(ordenes_s2, archivo)

            # Confirmación tras recarga
            ordenes_s3 = app.cargar_ordenes(archivo)
            self.assertEqual(ordenes_s3[0].estado, "cerrada")

    def test_tmp_json_danado_no_se_sobrescribe(self):
        """Prueba con directorio temporal: un JSON inválido permanece intacto."""
        with tempfile.TemporaryDirectory() as tmp:
            destino = Path(tmp) / "ordenes.json"
            shutil.copyfile(BASE_DIR / "datos" / "ordenes_danadas.json", destino)
            antes = destino.read_bytes()
            with self.assertRaises(ValueError):
                app.cargar_ordenes(destino)
            self.assertEqual(destino.read_bytes(), antes)

    def test_duplicado_rechazado_sin_perder_previas(self):
        ordenes = []
        app.registrar_orden(ordenes, "O01", "Router")
        with self.assertRaises(ValueError):
            app.registrar_orden(ordenes, "O01", "Switch")
        self.assertEqual(len(ordenes), 1)
        self.assertEqual(ordenes[0].equipo, "Router")

    def test_cerrar_inexistente_no_altera_datos(self):
        ordenes = []
        app.registrar_orden(ordenes, "O01", "Router")
        self.assertFalse(app.cerrar_orden(ordenes, "O99"))
        self.assertEqual(len(ordenes), 1)
        self.assertEqual(ordenes[0].estado, "pendiente")

    def test_archivo_inexistente_devuelve_lista_vacia(self):
        with tempfile.TemporaryDirectory() as tmp:
            ruta = Path(tmp) / "no_existe.json"
            self.assertEqual(app.cargar_ordenes(ruta), [])
            self.assertFalse(ruta.exists())

    def test_fixture_con_tildes_utf8_roundtrip(self):
        ordenes = app.cargar_ordenes(BASE_DIR / "datos" / "ordenes_tildes.json")
        self.assertEqual(len(ordenes), 2)
        self.assertEqual(ordenes[0].equipo, "Estación de soldadura")
        self.assertEqual(ordenes[1].equipo, "Cámara térmica")
        with tempfile.TemporaryDirectory() as tmp:
            salida = Path(tmp) / "copia.json"
            app.guardar_ordenes(ordenes, salida)
            texto = salida.read_text(encoding="utf-8")
            self.assertIn("Estación de soldadura", texto)
            self.assertIn("Cámara térmica", texto)
            recargadas = app.cargar_ordenes(salida)
            self.assertEqual([(o.id, o.equipo, o.estado) for o in recargadas], [(o.id, o.equipo, o.estado) for o in ordenes])


if __name__ == "__main__":
    unittest.main()
