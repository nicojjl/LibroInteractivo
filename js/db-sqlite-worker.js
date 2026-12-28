/* Web Worker aislado para SQLite real en WASM (vía Pyodide sqlite3).
 * Soporta cancelación (worker.terminate()), límite de filas, PRAGMA foreign_keys = ON,
 * distinción de errores de sintaxis vs restricción, y evaluación sobre múltiples datasets.
 */
const LOCAL_PYODIDE_BASE = "../vendor/pyodide/";
const CDN_PYODIDE_BASE = "https://cdn.jsdelivr.net/pyodide/v0.26.4/full/";
let pyodideIndexURL = CDN_PYODIDE_BASE;
let pyodideImportError = null;

const isOfficialPages = self.location.hostname === "nicojjl.github.io"
  && (self.location.pathname.startsWith("/LibroInteractivo/") || self.location.pathname.startsWith("/python-book-es/"));
const sources = isOfficialPages ? [CDN_PYODIDE_BASE] : [LOCAL_PYODIDE_BASE, CDN_PYODIDE_BASE];

for (const base of sources) {
  try {
    importScripts(`${base}pyodide.js`);
    pyodideIndexURL = base;
    pyodideImportError = null;
    break;
  } catch (err) {
    pyodideImportError = err;
  }
}

let pyodideInstance = null;
let pyodideReadyPromise = null;

async function getPyodide() {
  if (pyodideImportError || typeof self.loadPyodide !== "function") {
    throw new Error("No se pudo cargar el motor SQLite/WASM (Pyodide). Revisa tu conexión o ejecuta 'npm run setup:offline'.");
  }
  if (pyodideInstance) return pyodideInstance;
  if (!pyodideReadyPromise) {
    pyodideReadyPromise = self.loadPyodide({ indexURL: pyodideIndexURL }).then((py) => {
      pyodideInstance = py;
      return py;
    }).catch((err) => {
      pyodideReadyPromise = null;
      throw err;
    });
  }
  return pyodideReadyPromise;
}

const DB_RUNNER_PY = `
import json, sqlite3, time

_SESSIONS = {}

def _classify_error(exc):
    name = type(exc).__name__
    msg = str(exc)
    if isinstance(exc, sqlite3.IntegrityError):
        return "constraint", name, msg
    if isinstance(exc, (sqlite3.OperationalError, sqlite3.ProgrammingError, sqlite3.Warning)):
        return "syntax", name, msg
    return "runtime", name, msg

def _split_sql(sql_text):
    stmts = []
    buf = ""
    for line in sql_text.splitlines(True):
        buf += line
        if sqlite3.complete_statement(buf):
            if buf.strip() and not all(l.strip().startswith("--") or not l.strip() for l in buf.splitlines()):
                stmts.append(buf.strip())
            buf = ""
    if buf.strip():
        if not all(l.strip().startswith("--") or not l.strip() for l in buf.splitlines()):
            stmts.append(buf.strip())
    return stmts

def _schema_info(conn):
    cur = conn.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
    tables = []
    for (tname,) in cur.fetchall():
        safe_name = tname.replace('"', '""')
        cols = [
            {"name": r[1], "type": r[2], "notnull": bool(r[3]), "pk": bool(r[5])}
            for r in conn.execute(f'PRAGMA table_info("{safe_name}")').fetchall()
        ]
        fks = [
            {"from": r[3], "table": r[2], "to": r[4]}
            for r in conn.execute(f'PRAGMA foreign_key_list("{safe_name}")').fetchall()
        ]
        cnt = conn.execute(f'SELECT COUNT(*) FROM "{safe_name}"').fetchone()[0]
        tables.append({"name": tname, "columns": cols, "foreignKeys": fks, "rowCount": cnt})
    return tables

def _exec_on_conn(conn, sql_text, max_rows=200):
    t0 = time.perf_counter()
    stmts = _split_sql(sql_text or "")
    if not stmts:
        return {"ok": False, "errorKind": "syntax", "errorType": "EmptyQuery", "error": "Escribe una sentencia SQL antes de ejecutar."}
    columns = []
    rows = []
    truncated = False
    total_rows = 0
    rows_affected = 0
    last_stmt = ""
    for stmt in stmts:
        last_stmt = stmt
        try:
            cur = conn.execute(stmt)
        except Exception as exc:
            kind, name, msg = _classify_error(exc)
            return {
                "ok": False,
                "errorKind": kind,
                "errorType": name,
                "error": msg,
                "statement": stmt[:240],
                "elapsedMs": round((time.perf_counter() - t0) * 1000, 2),
                "schema": _schema_info(conn),
            }
        if cur.description:
            columns = [d[0] for d in cur.description]
            fetched = cur.fetchmany(max_rows + 1)
            if len(fetched) > max_rows:
                truncated = True
                fetched = fetched[:max_rows]
                # Count capped remaining cheaply? Just flag truncated
                total_rows = max_rows + 1
            else:
                truncated = False
                total_rows = len(fetched)
            rows = [[None if v is None else (v if isinstance(v, (int, float, str)) else str(v)) for v in r] for r in fetched]
        else:
            columns = []
            rows = []
            truncated = False
            total_rows = 0
            if cur.rowcount and cur.rowcount > 0:
                rows_affected += cur.rowcount
    return {
        "ok": True,
        "columns": columns,
        "rows": rows,
        "truncated": truncated,
        "totalRows": total_rows,
        "rowsAffected": rows_affected,
        "statements": len(stmts),
        "elapsedMs": round((time.perf_counter() - t0) * 1000, 2),
        "inTransaction": bool(conn.in_transaction),
        "schema": _schema_info(conn),
    }

def db_init_info():
    return json.dumps({"ok": True, "sqliteVersion": sqlite3.sqlite_version})

def db_open_session(session_id, setup_sql, replay_json="[]"):
    conn = sqlite3.connect(":memory:", isolation_level=None)
    conn.execute("PRAGMA foreign_keys = ON;")
    if setup_sql and setup_sql.strip():
        conn.executescript(setup_sql)
        conn.execute("PRAGMA foreign_keys = ON;")
    replay = json.loads(replay_json or "[]")
    for sql in replay:
        try:
            for stmt in _split_sql(sql):
                conn.execute(stmt)
        except Exception:
            pass
    _SESSIONS[session_id] = conn
    return json.dumps({
        "ok": True,
        "sqliteVersion": sqlite3.sqlite_version,
        "inTransaction": bool(conn.in_transaction),
        "schema": _schema_info(conn),
    })

def db_exec_session(session_id, setup_sql, sql_text, max_rows=200):
    if session_id not in _SESSIONS:
        db_open_session(session_id, setup_sql, "[]")
    conn = _SESSIONS[session_id]
    return json.dumps(_exec_on_conn(conn, sql_text, int(max_rows)))

def db_reset_session(session_id, setup_sql):
    if session_id in _SESSIONS:
        try:
            _SESSIONS[session_id].close()
        except Exception:
            pass
        del _SESSIONS[session_id]
    return db_open_session(session_id, setup_sql, "[]")

def _norm_val(v):
    if v is None:
        return None
    if isinstance(v, float):
        return round(v, 4)
    if isinstance(v, int):
        return v
    return str(v).strip()

def _norm_rows(rows, order_matters=False):
    out = [tuple(_norm_val(v) for v in r) for r in rows]
    if not order_matters:
        out.sort(key=lambda r: tuple("" if x is None else f"{type(x).__name__}:{x}" for x in r))
    return out

def _run_fresh_dataset(setup_sql, query_sql, max_rows=500):
    conn = sqlite3.connect(":memory:", isolation_level=None)
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.executescript(setup_sql)
    conn.execute("PRAGMA foreign_keys = ON;")
    res = _exec_on_conn(conn, query_sql, max_rows)
    conn.close()
    return res

def db_grade_query(setup_primary, setup_alt, student_sql, ref_sql, order_matters=False, check_columns=False, expect_constraint_error=False):
    if expect_constraint_error:
        res_p = _run_fresh_dataset(setup_primary, student_sql)
        res_a = _run_fresh_dataset(setup_alt, student_sql)
        ok_p = (not res_p["ok"]) and res_p.get("errorKind") == "constraint"
        ok_a = (not res_a["ok"]) and res_a.get("errorKind") == "constraint"
        return json.dumps({
            "ok": ok_p and ok_a,
            "primaryOk": ok_p,
            "alternateOk": ok_a,
            "reason": (
                "Ambos datasets rechazaron la operación con error de integridad (IntegrityError)."
                if (ok_p and ok_a)
                else "Se esperaba un error de restricción (IntegrityError), no una ejecución válida ni error de sintaxis."
            ),
            "studentPrimary": res_p,
        })

    ref_p = _run_fresh_dataset(setup_primary, ref_sql)
    ref_a = _run_fresh_dataset(setup_alt, ref_sql)
    stu_p = _run_fresh_dataset(setup_primary, student_sql)
    stu_a = _run_fresh_dataset(setup_alt, student_sql)

    if not stu_p["ok"]:
        return json.dumps({
            "ok": False,
            "primaryOk": False,
            "alternateOk": False,
            "reason": f"Error ({stu_p.get('errorKind')}): {stu_p.get('error')}",
            "studentPrimary": stu_p,
        })

    cols_ok = (not check_columns) or ([c.lower() for c in stu_p["columns"]] == [c.lower() for c in ref_p["columns"]])
    p_ok = cols_ok and (_norm_rows(stu_p["rows"], order_matters) == _norm_rows(ref_p["rows"], order_matters))
    a_ok = stu_a["ok"] and cols_ok and (_norm_rows(stu_a["rows"], order_matters) == _norm_rows(ref_a["rows"], order_matters))

    if p_ok and a_ok:
        reason = "Correcto: tu consulta produjo el resultado esperado tanto en el dataset principal como en el dataset alternativo."
    elif p_ok and not a_ok:
        reason = "Coincide en el dataset principal, pero falla en el dataset alternativo. Evita valores fijos y revisa filtros o agregaciones."
    elif not cols_ok:
        reason = f"Las columnas devueltas ({stu_p['columns']}) no coinciden con las esperadas ({ref_p['columns']})."
    else:
        reason = f"El resultado no coincide (obtuviste {len(stu_p['rows'])} filas; se esperaban {len(ref_p['rows'])} filas en el dataset principal)."

    return json.dumps({
        "ok": p_ok and a_ok,
        "primaryOk": p_ok,
        "alternateOk": a_ok,
        "reason": reason,
        "studentPrimary": stu_p,
        "expectedRowCountPrimary": len(ref_p["rows"]),
        "expectedColumns": ref_p["columns"],
    })
`;

let pyInitialized = false;
async function ensureDbPy() {
  const py = await getPyodide();
  if (!pyInitialized) {
    await py.runPythonAsync(DB_RUNNER_PY);
    pyInitialized = true;
  }
  return py;
}

self.addEventListener("message", async (ev) => {
  const msg = ev.data || {};
  const { id, type } = msg;
  try {
    const py = await ensureDbPy();
    let jsonOut = "";
    if (type === "init") {
      jsonOut = py.globals.get("db_init_info")();
    } else if (type === "open") {
      jsonOut = py.globals.get("db_open_session")(
        String(msg.sessionId || "default"),
        String(msg.setupSql || ""),
        JSON.stringify(Array.isArray(msg.replay) ? msg.replay : [])
      );
    } else if (type === "exec") {
      jsonOut = py.globals.get("db_exec_session")(
        String(msg.sessionId || "default"),
        String(msg.setupSql || ""),
        String(msg.sql || ""),
        Number(msg.maxRows || 200)
      );
    } else if (type === "reset") {
      jsonOut = py.globals.get("db_reset_session")(
        String(msg.sessionId || "default"),
        String(msg.setupSql || "")
      );
    } else if (type === "grade") {
      jsonOut = py.globals.get("db_grade_query")(
        String(msg.setupPrimary || ""),
        String(msg.setupAlt || ""),
        String(msg.studentSql || ""),
        String(msg.refSql || ""),
        Boolean(msg.orderMatters),
        Boolean(msg.checkColumns),
        Boolean(msg.expectConstraintError)
      );
    } else {
      throw new Error(`Operación desconocida: ${type}`);
    }
    self.postMessage({ id, ok: true, data: JSON.parse(String(jsonOut)) });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err?.message || String(err),
    });
  }
});
