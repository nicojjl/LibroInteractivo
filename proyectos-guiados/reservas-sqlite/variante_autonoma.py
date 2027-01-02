"""Variante autónoma de Reservas con SQLite (Intermedio · sin pasos guiados).

Contrato:
- `procesar_lote_reservas(conn, solicitudes)` recibe una conexión sqlite3 con tablas
  `equipos(id PRIMARY KEY)` y `reservas(equipo_id FK, fecha, UNIQUE(equipo_id, fecha))`.
- Devuelve una lista de estados en el mismo orden:
  - "ok" si se insertó
  - "ocupado" si viola unicidad (equipo_id, fecha)
  - "equipo_ausente" si no existe el equipo
  - "fecha_invalida" si fecha no cumple YYYY-MM-DD real
- Usa consultas parametrizadas (sin concatenación SQL).
"""
import datetime
import sqlite3


def _fecha_valida(texto):
    try:
        datetime.date.fromisoformat(str(texto))
        return True
    except Exception:
        return False


def procesar_lote_reservas(conn, solicitudes):
    conn.execute("PRAGMA foreign_keys = ON;")
    resultados = []
    for eq, fecha in solicitudes:
        if not _fecha_valida(fecha):
            resultados.append("fecha_invalida")
            continue
        existe = conn.execute("SELECT 1 FROM equipos WHERE id = ?", (eq,)).fetchone()
        if not existe:
            resultados.append("equipo_ausente")
            continue
        try:
            with conn:
                conn.execute("INSERT INTO reservas (equipo_id, fecha) VALUES (?, ?)", (eq, fecha))
            resultados.append("ok")
        except sqlite3.IntegrityError:
            resultados.append("ocupado")
    return resultados
