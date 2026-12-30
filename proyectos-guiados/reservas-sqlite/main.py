"""Reservas de equipos con SQLite (Intermedio).

Tablas:
  equipos(id TEXT PRIMARY KEY, nombre TEXT NOT NULL)
  reservas(id INTEGER PRIMARY KEY AUTOINCREMENT, equipo_id TEXT NOT NULL,
           fecha TEXT NOT NULL, solicitante TEXT NOT NULL,
           FOREIGN KEY (equipo_id) REFERENCES equipos(id),
           UNIQUE (equipo_id, fecha))
"""

from datetime import date
import json
from pathlib import Path
import sqlite3

DB_DEFAULT = Path("reservas.db")


def conectar(ruta_db=DB_DEFAULT):
    conn = sqlite3.connect(str(ruta_db))
    conn.row_factory = sqlite3.Row
    # SQLite exige activar claves foráneas en CADA conexión.
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def inicializar_base(conn, equipos_demo=None):
    conn.executescript(
        """
        CREATE TABLE IF NOT EXISTS equipos (
            id TEXT PRIMARY KEY,
            nombre TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS reservas (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            equipo_id TEXT NOT NULL,
            fecha TEXT NOT NULL,
            solicitante TEXT NOT NULL,
            FOREIGN KEY (equipo_id) REFERENCES equipos(id),
            UNIQUE (equipo_id, fecha)
        );
        """
    )
    if equipos_demo:
        conn.executemany(
            "INSERT OR IGNORE INTO equipos (id, nombre) VALUES (?, ?)",
            [(e["id"], e["nombre"]) for e in equipos_demo],
        )
    conn.commit()


def fecha_iso_valida(texto):
    if not isinstance(texto, str) or len(texto) != 10:
        return False
    try:
        date.fromisoformat(texto)
        return True
    except ValueError:
        return False


def listar_disponibles(conn, fecha):
    if not fecha_iso_valida(fecha):
        return {"estado": "fecha_invalida", "equipos": []}
    filas = conn.execute(
        """
        SELECT e.id, e.nombre
        FROM equipos e
        WHERE e.id NOT IN (
            SELECT r.equipo_id FROM reservas r WHERE r.fecha = ?
        )
        ORDER BY e.id
        """,
        (fecha,),
    ).fetchall()
    return {
        "estado": "ok",
        "equipos": [{"id": f["id"], "nombre": f["nombre"]} for f in filas],
    }


def registrar_reserva(conn, equipo_id, fecha, solicitante):
    equipo_id = str(equipo_id).strip()
    solicitante = str(solicitante).strip()
    if not fecha_iso_valida(fecha):
        return {"estado": "fecha_invalida", "mensaje": f"Fecha inválida: {fecha}"}
    if not solicitante:
        return {"estado": "solicitante_invalido", "mensaje": "El solicitante es obligatorio."}

    try:
        with conn:
            cur = conn.execute(
                "INSERT INTO reservas (equipo_id, fecha, solicitante) VALUES (?, ?, ?)",
                (equipo_id, fecha, solicitante),
            )
        return {
            "estado": "ok",
            "id": cur.lastrowid,
            "mensaje": f"Reserva #{cur.lastrowid} registrada para {equipo_id} el {fecha}.",
        }
    except sqlite3.IntegrityError as exc:
        msg = str(exc).upper()
        if "UNIQUE" in msg:
            return {"estado": "ocupado", "mensaje": f"ocupado: {equipo_id} ya reservado el {fecha}."}
        if "FOREIGN KEY" in msg:
            return {"estado": "equipo_inexistente", "mensaje": f"Equipo inexistente: {equipo_id}."}
        raise


def cancelar_reserva(conn, reserva_id):
    with conn:
        cur = conn.execute("DELETE FROM reservas WHERE id = ?", (reserva_id,))
    return cur.rowcount == 1


if __name__ == "__main__":
    equipos = json.loads(Path("datos/equipos_demo.json").read_text(encoding="utf-8"))
    conn = conectar(":memory:")
    inicializar_base(conn, equipos)
    print("Disponibles 2026-05-10:", listar_disponibles(conn, "2026-05-10"))
    print("Reserva 1:", registrar_reserva(conn, "EQ01", "2026-05-10", "Camila"))
    print("Reserva 2 (mismo día):", registrar_reserva(conn, "EQ01", "2026-05-10", "Diego"))
    print("Disponibles tras reserva:", listar_disponibles(conn, "2026-05-10"))
    conn.close()
