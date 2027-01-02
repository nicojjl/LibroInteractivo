import sqlite3
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
from variante_autonoma import procesar_lote_reservas


class TestVarianteReservas(unittest.TestCase):
    def setUp(self):
        self.conn = sqlite3.connect(":memory:")
        self.conn.execute("PRAGMA foreign_keys = ON;")
        self.conn.execute("CREATE TABLE equipos (id TEXT PRIMARY KEY)")
        self.conn.execute("CREATE TABLE reservas (equipo_id TEXT NOT NULL REFERENCES equipos(id), fecha TEXT NOT NULL, UNIQUE(equipo_id, fecha))")
        self.conn.executemany("INSERT INTO equipos VALUES (?)", [("EQ-1",), ("EQ-2",)])

    def tearDown(self):
        self.conn.close()

    def test_vacio(self):
        self.assertEqual(procesar_lote_reservas(self.conn, []), [])

    def test_nominal_y_bordes(self):
        res = procesar_lote_reservas(
            self.conn,
            [("EQ-1", "2026-10-10"), ("EQ-1", "2026-10-10"), ("EQ-2", "2026-10-10"), ("NO", "2026-10-10"), ("EQ-1", "2026-02-30")],
        )
        self.assertEqual(res, ["ok", "ocupado", "ok", "equipo_ausente", "fecha_invalida"])


if __name__ == "__main__":
    unittest.main()
