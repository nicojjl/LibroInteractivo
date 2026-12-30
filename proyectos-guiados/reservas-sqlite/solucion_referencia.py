"""Solución oficial alternativa con transacciones explícitas y LEFT JOIN."""

from datetime import date
import json
from pathlib import Path
import sqlite3


def conectar(ruta_db="reservas.db"):
    conn = sqlite3.connect(str(ruta_db))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def inicializar_base(conn, equipos_demo=None):
    with conn:
        conn.execute(
            "CREATE TABLE IF NOT EXISTS equipos (id TEXT PRIMARY KEY, nombre TEXT NOT NULL)"
        )
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS reservas (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                equipo_id TEXT NOT NULL REFERENCES equipos(id),
                fecha TEXT NOT NULL,
                solicitante TEXT NOT NULL,
                UNIQUE (equipo_id, fecha)
            )
            """
        )
        if equipos_demo:
            conn.executemany(
                "INSERT OR IGNORE INTO equipos (id, nombre) VALUES (?, ?)",
                [(e["id"], e["nombre"]) for e in equipos_demo],
            )


def _fecha_ok(fecha):
    if not isinstance(fecha, str) or len(fecha) != 10:
        return False
    try:
        date.fromisoformat(fecha)
        return True
    except ValueError:
        return False


def listar_disponibles(conn, fecha):
    if not _fecha_ok(fecha):
        return {"estado": "fecha_invalida", "equipos": []}
    filas = conn.execute(
        """
        SELECT e.id, e.nombre
        FROM equipos e
        LEFT JOIN reservas r ON r.equipo_id = e.id AND r.fecha = ?
        WHERE r.id IS NULL
        ORDER BY e.id
        """,
        (fecha,),
    ).fetchall()
    return {"estado": "ok", "equipos": [dict(f) for f in filas]}


def registrar_reserva(conn, equipo_id, fecha, solicitante):
    if not _fecha_ok(fecha):
        return {"estado": "fecha_invalida", "mensaje": "Fecha inválida."}
    solicitante = str(solicitante).strip()
    if not solicitante:
        return {"estado": "solicitante_invalido", "mensaje": "Solicitante requerido."}
    try:
        with conn:
            cur = conn.execute(
                "INSERT INTO reservas (equipo_id, fecha, solicitante) VALUES (?, ?, ?)",
                (str(equipo_id).strip(), fecha, solicitante),
            )
        return {"estado": "ok", "id": cur.lastrowid, "mensaje": f"OK #{cur.lastrowid}"}
    except sqlite3.IntegrityError as exc:
        if "UNIQUE" in str(exc).upper():
            return {"estado": "ocupado", "mensaje": "ocupado"}
        return {"estado": "equipo_inexistente", "mensaje": "Equipo no encontrado."}


def cancelar_reserva(conn, reserva_id):
    with conn:
        return conn.execute("DELETE FROM reservas WHERE id = ?", (reserva_id,)).rowcount > 0


if __name__ == "__main__":
    eq = json.loads(Path("datos/equipos_demo.json").read_text(encoding="utf-8"))
    c = conectar(":memory:")
    inicializar_base(c, eq)
    print(listar_disponibles(c, "2026-05-10"))
    print(registrar_reserva(c, "EQ01", "2026-05-10", "Camila"))
    print(registrar_reserva(c, "EQ01", "2026-05-10", "Diego"))
    c.close()
