import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest

BASE_DIR = Path(__file__).resolve().parent.parent
if str(BASE_DIR) not in sys.path:
    sys.path.insert(0, str(BASE_DIR))

import main as app  # noqa: E402

EQUIPOS = json.loads((BASE_DIR / "datos" / "equipos_demo.json").read_text(encoding="utf-8"))


class TestReservasSQLite(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.db_path = Path(self.tmp.name) / "reservas.db"
        self.conn = app.conectar(self.db_path)
        app.inicializar_base(self.conn, EQUIPOS)

    def tearDown(self):
        self.conn.close()
        self.tmp.cleanup()

    def test_unicidad_mismo_equipo_y_otro_equipo_mismo_dia(self):
        r1 = app.registrar_reserva(self.conn, "EQ01", "2026-05-10", "Camila")
        r2 = app.registrar_reserva(self.conn, "EQ01", "2026-05-10", "Diego")
        r3 = app.registrar_reserva(self.conn, "EQ02", "2026-05-10", "Diego")
        self.assertEqual(r1["estado"], "ok")
        self.assertEqual(r2["estado"], "ocupado")
        self.assertEqual(r3["estado"], "ok")
        count = self.conn.execute("SELECT COUNT(*) FROM reservas").fetchone()[0]
        self.assertEqual(count, 2)

    def test_equipo_ausente_y_fk_activada(self):
        fk = self.conn.execute("PRAGMA foreign_keys").fetchone()[0]
        self.assertEqual(fk, 1)
        r = app.registrar_reserva(self.conn, "EQ99", "2026-05-10", "Camila")
        self.assertEqual(r["estado"], "equipo_inexistente")
        with self.assertRaises(sqlite3.IntegrityError):
            self.conn.execute(
                "INSERT INTO reservas (equipo_id, fecha, solicitante) VALUES ('NO_EXISTE', '2026-05-10', 'X')"
            )
        count = self.conn.execute("SELECT COUNT(*) FROM reservas").fetchone()[0]
        self.assertEqual(count, 0)

    def test_fecha_invalida(self):
        for mala in ("2026-13-40", "10/05/2026", ""):
            self.assertEqual(app.registrar_reserva(self.conn, "EQ01", mala, "Camila")["estado"], "fecha_invalida")
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM reservas").fetchone()[0], 0)

    def test_cancelacion_repetida(self):
        r = app.registrar_reserva(self.conn, "EQ01", "2026-05-11", "Sofía")
        self.assertTrue(app.cancelar_reserva(self.conn, r["id"]))
        self.assertFalse(app.cancelar_reserva(self.conn, r["id"]))
        self.assertEqual(self.conn.execute("SELECT COUNT(*) FROM reservas").fetchone()[0], 0)

    def test_entrada_con_comillas_sin_inyeccion(self):
        peligrosa = "Ana O'Brien'; DROP TABLE reservas; --"
        r = app.registrar_reserva(self.conn, "EQ01", "2026-05-12", peligrosa)
        self.assertEqual(r["estado"], "ok")
        fila = self.conn.execute("SELECT solicitante FROM reservas WHERE id = ?", (r["id"],)).fetchone()
        self.assertEqual(fila[0], peligrosa)

    def test_reapertura_y_rollback_sin_reserva_a_medias(self):
        r = app.registrar_reserva(self.conn, "EQ01", "2026-05-15", "Camila")
        self.assertEqual(r["estado"], "ok")
        # Simular transacción fallida que no debe dejar fila parcial
        try:
            with self.conn:
                self.conn.execute(
                    "INSERT INTO reservas (equipo_id, fecha, solicitante) VALUES (?, ?, ?)",
                    ("EQ02", "2026-05-15", "Parcial"),
                )
                raise RuntimeError("fallo simulado antes de commit")
        except RuntimeError:
            pass
        self.conn.close()

        self.conn = app.conectar(self.db_path)
        filas = self.conn.execute("SELECT equipo_id, fecha, solicitante FROM reservas").fetchall()
        self.assertEqual(len(filas), 1)
        self.assertEqual(tuple(filas[0]), ("EQ01", "2026-05-15", "Camila"))


if __name__ == "__main__":
    unittest.main()
