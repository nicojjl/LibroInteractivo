#!/usr/bin/env python3
"""
Verifica W5 en SQLite real (archivo temporal con dos conexiones reales):
1. Estado final SIN transacción (inconsistencia 100 + 170 = 270) vs CON transacción (ROLLBACK -> 100 + 20 = 120).
2. Dos sesiones reales en modo WAL:
   - S1 modifica sin COMMIT
   - S2 lee el valor confirmado previo (sin dirty read)
   - S2 intenta escribir y choca con OperationalError ('locked')
   - Tras S1 COMMIT, S2 ve el nuevo valor
3. Respaldo consistente (conn.backup) + PRAGMA integrity_check + restauración tras borrar origen.
"""
import os
import sqlite3
import tempfile

with tempfile.TemporaryDirectory() as tmp:
    db_path = os.path.join(tmp, "nexo.sqlite")
    bak_path = os.path.join(tmp, "nexo.backup.sqlite")

    # --- 1. SIN transacción vs CON transacción ---
    c = sqlite3.connect(db_path, isolation_level=None)
    c.execute("PRAGMA journal_mode = WAL;")
    c.execute("CREATE TABLE cuentas_stock (id INT PRIMARY KEY, nombre TEXT, stock INT CHECK(stock >= 0));")
    c.executemany("INSERT INTO cuentas_stock VALUES (?,?,?)", [(1, "Bodega Central", 100), (2, "Taller Norte", 20)])

    # Sin transacción (autocommit): acredita primero (+150), falla después (-150 < 0)
    c.execute("UPDATE cuentas_stock SET stock = stock + 150 WHERE id = 2;")
    try:
        c.execute("UPDATE cuentas_stock SET stock = stock - 150 WHERE id = 1;")
        raise AssertionError("Debió fallar CHECK stock >= 0")
    except sqlite3.IntegrityError:
        pass
    sin_tx = c.execute("SELECT id, stock FROM cuentas_stock ORDER BY id;").fetchall()
    assert sin_tx == [(1, 100), (2, 170)], f"Sin tx inesperado: {sin_tx}"

    # Restaurar línea base (100, 20) y repetir CON transacción explícita
    c.execute("UPDATE cuentas_stock SET stock = 20 WHERE id = 2;")
    c.execute("BEGIN;")
    c.execute("UPDATE cuentas_stock SET stock = stock + 150 WHERE id = 2;")
    try:
        c.execute("UPDATE cuentas_stock SET stock = stock - 150 WHERE id = 1;")
        raise AssertionError("Debió fallar CHECK stock >= 0")
    except sqlite3.IntegrityError:
        c.execute("ROLLBACK;")
    con_tx = c.execute("SELECT id, stock FROM cuentas_stock ORDER BY id;").fetchall()
    assert con_tx == [(1, 100), (2, 20)], f"Con tx inesperado: {con_tx}"

    # --- 2. Dos sesiones reales en modo WAL (aislamiento + conflicto de escritura) ---
    s1 = sqlite3.connect(db_path, isolation_level=None, timeout=0.2)
    s2 = sqlite3.connect(db_path, isolation_level=None, timeout=0.2)
    s2.execute("PRAGMA busy_timeout = 100;")

    s1.execute("BEGIN IMMEDIATE;")
    s1.execute("UPDATE cuentas_stock SET stock = 55 WHERE id = 1;")

    # S2 lee valor confirmado previo (sin dirty read)
    v_before = s2.execute("SELECT stock FROM cuentas_stock WHERE id = 1;").fetchone()[0]
    assert v_before == 100, f"S2 no debe ver cambio sin confirmar (leyó {v_before})"

    # S2 intenta escribir mientras S1 mantiene bloqueo de escritura
    locked_error = None
    try:
        s2.execute("UPDATE cuentas_stock SET stock = 77 WHERE id = 1;")
    except sqlite3.OperationalError as exc:
        locked_error = str(exc)
    assert locked_error and "locked" in locked_error.lower(), f"Se esperaba bloqueo, obtenido: {locked_error}"

    # S1 confirma y S2 ahora observa 55
    s1.execute("COMMIT;")
    v_after = s2.execute("SELECT stock FROM cuentas_stock WHERE id = 1;").fetchone()[0]
    assert v_after == 55, f"Tras COMMIT, S2 debió leer 55 (leyó {v_after})"

    # --- 3. Respaldo consistente y restauración ---
    bak = sqlite3.connect(bak_path)
    s1.backup(bak)
    check = bak.execute("PRAGMA integrity_check;").fetchone()[0]
    assert check == "ok", f"Integrity check falló: {check}"
    bak.close()
    s1.close()
    s2.close()
    c.close()

    # Simular pérdida del archivo principal y restaurar desde respaldo
    os.remove(db_path)
    restored = sqlite3.connect(bak_path)
    restored_rows = restored.execute("SELECT id, stock FROM cuentas_stock ORDER BY id;").fetchall()
    assert restored_rows == [(1, 55), (2, 20)], f"Restauración inesperada: {restored_rows}"
    restored.close()

print(
    f"OK test-db-w5-sesiones (sin_tx={sin_tx}, con_tx={con_tx}, "
    f"S2_antes={v_before}, lock='{locked_error}', S2_despues={v_after}, restore={restored_rows})"
)
