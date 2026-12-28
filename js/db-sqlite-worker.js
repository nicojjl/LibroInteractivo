/* Web Worker aislado para SQLite real en WASM (reutiliza ingles/js/vendor/sql-wasm.js).
 * Soporta cancelación (worker.terminate()), límite de filas, PRAGMA foreign_keys = ON,
 * transacciones (BEGIN/COMMIT/ROLLBACK), distinción de errores de sintaxis vs restricción,
 * sesiones independientes y evaluación sobre múltiples datasets.
 */
"use strict";

const SQL_WASM_BASE = "../ingles/js/vendor/";
let sqlJsImportError = null;
let sqlModule = null;
let sqlReadyPromise = null;

// Sesiones activas en memoria: Map<sessionId, { db, inTransaction }>
const SESSIONS = new Map();

function ensureSqlJsLoaded() {
  if (typeof self.initSqlJs === "function") return;
  if (sqlJsImportError) throw sqlJsImportError;
  try {
    importScripts(`${SQL_WASM_BASE}sql-wasm.js`);
  } catch (err) {
    sqlJsImportError = new Error(
      `No se pudo cargar el motor SQLite/WASM (sql-wasm.js): ${err?.message || err}`
    );
    throw sqlJsImportError;
  }
}

async function getSql() {
  ensureSqlJsLoaded();
  if (sqlModule) return sqlModule;
  if (!sqlReadyPromise) {
    sqlReadyPromise = self.initSqlJs({
      locateFile: (file) => `${SQL_WASM_BASE}${file}`,
    }).then((mod) => {
      sqlModule = mod;
      return mod;
    }).catch((err) => {
      sqlReadyPromise = null;
      throw new Error(
        `No se pudo inicializar SQLite/WASM (${SQL_WASM_BASE}sql-wasm.wasm): ${err?.message || err}`
      );
    });
  }
  return sqlReadyPromise;
}

function getSqliteVersion(db) {
  const res = db.exec("SELECT sqlite_version()");
  return res?.[0]?.values?.[0]?.[0] || "unknown";
}

function classifyError(err) {
  const msg = String(err?.message || err || "Error SQL desconocido");
  if (
    /\b(UNIQUE|NOT NULL|CHECK|FOREIGN KEY|PRIMARY KEY)\s+constraint failed\b/i.test(msg) ||
    /\bconstraint failed\b/i.test(msg) ||
    /\bdatatype mismatch\b/i.test(msg)
  ) {
    return { kind: "constraint", type: "IntegrityError", message: msg };
  }
  if (
    /\b(syntax error|no such table|no such column|no such function|no such view|no such index|ambiguous column|has no column|wrong number of arguments|already exists|cannot start a transaction|cannot rollback|cannot commit|incomplete input|misuse|unable to|too many|near ")/i.test(msg)
  ) {
    return { kind: "syntax", type: "OperationalError", message: msg };
  }
  return { kind: "syntax", type: "OperationalError", message: msg };
}

function stripLeadingComments(sql) {
  let i = 0;
  const n = sql.length;
  while (i < n) {
    const ch = sql[i];
    if (ch === " " || ch === "\t" || ch === "\r" || ch === "\n") {
      i++;
      continue;
    }
    if (ch === "-" && sql[i + 1] === "-") {
      i += 2;
      while (i < n && sql[i] !== "\n") i++;
      continue;
    }
    if (ch === "/" && sql[i + 1] === "*") {
      i += 2;
      while (i < n && !(sql[i] === "*" && sql[i + 1] === "/")) i++;
      i += 2;
      continue;
    }
    break;
  }
  return sql.slice(i);
}

function splitSql(sqlText) {
  const src = String(sqlText || "");
  const stmts = [];
  let start = 0;
  let i = 0;
  const n = src.length;
  let inSingle = false;
  let inDouble = false;
  let inBacktick = false;
  let inBracket = false;
  let inLineComment = false;
  let inBlockComment = false;
  let triggerDepth = 0;

  function maybePush(endIdx) {
    const raw = src.slice(start, endIdx).trim();
    if (raw && stripLeadingComments(raw).length > 0) {
      stmts.push(raw);
    }
  }

  function isTriggerStart(chunk) {
    const clean = stripLeadingComments(chunk);
    return /^CREATE\s+(TEMP\s+|TEMPORARY\s+)?TRIGGER\b/i.test(clean);
  }

  function readWord(pos) {
    let j = pos;
    while (j < n && /[A-Za-z0-9_]/.test(src[j])) j++;
    return src.slice(pos, j).toUpperCase();
  }

  while (i < n) {
    const ch = src[i];
    const next = src[i + 1];

    if (inLineComment) {
      if (ch === "\n") inLineComment = false;
      i++;
      continue;
    }
    if (inBlockComment) {
      if (ch === "*" && next === "/") {
        inBlockComment = false;
        i += 2;
      } else {
        i++;
      }
      continue;
    }
    if (inSingle) {
      if (ch === "'") {
        if (next === "'") i += 2;
        else { inSingle = false; i++; }
      } else i++;
      continue;
    }
    if (inDouble) {
      if (ch === '"') {
        if (next === '"') i += 2;
        else { inDouble = false; i++; }
      } else i++;
      continue;
    }
    if (inBacktick) {
      if (ch === "`") {
        if (next === "`") i += 2;
        else { inBacktick = false; i++; }
      } else i++;
      continue;
    }
    if (inBracket) {
      if (ch === "]") inBracket = false;
      i++;
      continue;
    }

    if (ch === "-" && next === "-") { inLineComment = true; i += 2; continue; }
    if (ch === "/" && next === "*") { inBlockComment = true; i += 2; continue; }
    if (ch === "'") { inSingle = true; i++; continue; }
    if (ch === '"') { inDouble = true; i++; continue; }
    if (ch === "`") { inBacktick = true; i++; continue; }
    if (ch === "[") { inBracket = true; i++; continue; }

    if (/[A-Za-z]/.test(ch) && (i === 0 || !/[A-Za-z0-9_]/.test(src[i - 1]))) {
      const word = readWord(i);
      if (word === "BEGIN" && isTriggerStart(src.slice(start, i))) {
        triggerDepth++;
        i += word.length;
        continue;
      }
      if (word === "END" && triggerDepth > 0) {
        triggerDepth--;
        i += word.length;
        continue;
      }
      if (word === "CASE" && triggerDepth > 0) {
        triggerDepth++;
        i += word.length;
        continue;
      }
    }

    if (ch === ";" && triggerDepth === 0) {
      maybePush(i);
      start = i + 1;
    }
    i++;
  }

  maybePush(n);
  return stmts;
}

function isDmlStatement(stmt) {
  const clean = stripLeadingComments(stmt);
  if (/^(INSERT|UPDATE|DELETE|REPLACE)\b/i.test(clean)) return true;
  if (/^WITH\b/i.test(clean) && /\b(INSERT|UPDATE|DELETE|REPLACE)\b/i.test(clean)) return true;
  return false;
}

function updateTxState(session, stmt) {
  const clean = stripLeadingComments(stmt).replace(/;+\s*$/, "").trim();
  if (/^BEGIN(\s+(DEFERRED|IMMEDIATE|EXCLUSIVE))?(\s+TRANSACTION)?$/i.test(clean)) {
    session.inTransaction = true;
    session.savepoints = 0;
  } else if (/^(COMMIT|END)(\s+TRANSACTION)?$/i.test(clean)) {
    session.inTransaction = false;
    session.savepoints = 0;
  } else if (/^ROLLBACK(\s+TRANSACTION)?$/i.test(clean)) {
    session.inTransaction = false;
    session.savepoints = 0;
  } else if (/^SAVEPOINT\b/i.test(clean)) {
    if (!session.inTransaction) session.implicitSavepointTx = true;
    session.inTransaction = true;
    session.savepoints = (session.savepoints || 0) + 1;
  } else if (/^RELEASE(\s+SAVEPOINT)?\b/i.test(clean)) {
    session.savepoints = Math.max(0, (session.savepoints || 0) - 1);
    if (session.savepoints === 0 && session.implicitSavepointTx) {
      session.inTransaction = false;
      session.implicitSavepointTx = false;
    }
  }
}

function toJsonValue(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === "number" || typeof v === "string") return v;
  if (v instanceof Uint8Array) {
    let hex = "";
    for (let i = 0; i < v.length; i++) hex += v[i].toString(16).padStart(2, "0");
    return `X'${hex}'`;
  }
  return String(v);
}

function queryRows(db, sql) {
  const stmt = db.prepare(sql);
  try {
    const out = [];
    while (stmt.step()) out.push(stmt.get());
    return out;
  } finally {
    stmt.free();
  }
}

function schemaInfo(db) {
  const tableRows = queryRows(
    db,
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
  );
  const tables = [];
  for (const [tname] of tableRows) {
    const safeName = String(tname).replace(/"/g, '""');
    const cols = queryRows(db, `PRAGMA table_info("${safeName}")`).map((r) => ({
      name: r[1],
      type: r[2],
      notnull: Boolean(r[3]),
      pk: Boolean(r[5]),
    }));
    const fks = queryRows(db, `PRAGMA foreign_key_list("${safeName}")`).map((r) => ({
      from: r[3],
      table: r[2],
      to: r[4],
    }));
    const cntRows = queryRows(db, `SELECT COUNT(*) FROM "${safeName}"`);
    const cnt = cntRows?.[0]?.[0] ?? 0;
    tables.push({ name: tname, columns: cols, foreignKeys: fks, rowCount: cnt });
  }
  return tables;
}

function execOnSession(session, sqlText, maxRows = 200) {
  const db = session.db;
  const t0 = performance.now();
  const stmts = splitSql(sqlText || "");
  if (!stmts.length) {
    return {
      ok: false,
      errorKind: "syntax",
      errorType: "EmptyQuery",
      error: "Escribe una sentencia SQL antes de ejecutar.",
    };
  }

  let columns = [];
  let rows = [];
  let truncated = false;
  let totalRows = 0;
  let rowsAffected = 0;

  for (const stmtText of stmts) {
    let prepared = null;
    try {
      prepared = db.prepare(stmtText);
      const colNames = prepared.getColumnNames();
      if (colNames.length > 0) {
        const fetched = [];
        while (prepared.step()) {
          fetched.push(prepared.get().map(toJsonValue));
          if (fetched.length > maxRows) break;
        }
        columns = colNames;
        if (fetched.length > maxRows) {
          truncated = true;
          rows = fetched.slice(0, maxRows);
          totalRows = maxRows + 1;
        } else {
          truncated = false;
          rows = fetched;
          totalRows = fetched.length;
        }
      } else {
        prepared.step();
        columns = [];
        rows = [];
        truncated = false;
        totalRows = 0;
        if (isDmlStatement(stmtText)) {
          const mod = db.getRowsModified();
          if (mod > 0) rowsAffected += mod;
        }
      }
      updateTxState(session, stmtText);
    } catch (err) {
      const cls = classifyError(err);
      return {
        ok: false,
        errorKind: cls.kind,
        errorType: cls.type,
        error: cls.message,
        statement: stmtText.slice(0, 240),
        elapsedMs: Math.round((performance.now() - t0) * 100) / 100,
        schema: schemaInfo(db),
      };
    } finally {
      if (prepared) {
        try { prepared.free(); } catch {}
      }
    }
  }

  return {
    ok: true,
    columns,
    rows,
    truncated,
    totalRows,
    rowsAffected,
    statements: stmts.length,
    elapsedMs: Math.round((performance.now() - t0) * 100) / 100,
    inTransaction: Boolean(session.inTransaction),
    schema: schemaInfo(db),
  };
}

function createFreshSession(SQL, setupSql, replay = []) {
  const db = new SQL.Database();
  db.run("PRAGMA foreign_keys = ON;");
  const session = { db, inTransaction: false, savepoints: 0, implicitSavepointTx: false };
  if (setupSql && String(setupSql).trim()) {
    for (const stmt of splitSql(setupSql)) {
      db.run(stmt);
      updateTxState(session, stmt);
    }
    db.run("PRAGMA foreign_keys = ON;");
  }
  for (const sql of Array.isArray(replay) ? replay : []) {
    try {
      for (const stmt of splitSql(sql)) {
        db.run(stmt);
        updateTxState(session, stmt);
      }
    } catch {
      // Mismo comportamiento que el worker anterior: ignora errores al reproducir historial.
    }
  }
  return session;
}

function normVal(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === "number") {
    return Number.isInteger(v) ? v : Math.round(v * 10000) / 10000;
  }
  return String(v).trim();
}

function normRowKey(row) {
  return JSON.stringify(
    row.map((x) => {
      if (x === null) return "";
      const tag = typeof x === "number" ? (Number.isInteger(x) ? "int" : "float") : "str";
      return `${tag}:${x}`;
    })
  );
}

function normRows(rows, orderMatters = false) {
  const out = rows.map((r) => r.map(normVal));
  if (!orderMatters) {
    out.sort((a, b) => {
      const ka = normRowKey(a);
      const kb = normRowKey(b);
      return ka < kb ? -1 : ka > kb ? 1 : 0;
    });
  }
  return out;
}

function rowsEqual(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) {
    if (a[i].length !== b[i].length) return false;
    for (let j = 0; j < a[i].length; j++) {
      if (a[i][j] !== b[i][j]) return false;
    }
  }
  return true;
}

function runFreshDataset(SQL, setupSql, querySql, maxRows = 500) {
  const session = createFreshSession(SQL, setupSql, []);
  try {
    return execOnSession(session, querySql, maxRows);
  } finally {
    try { session.db.close(); } catch {}
  }
}

function gradeQuery(
  SQL,
  setupPrimary,
  setupAlt,
  studentSql,
  refSql,
  orderMatters = false,
  checkColumns = false,
  expectConstraintError = false
) {
  if (expectConstraintError) {
    const resP = runFreshDataset(SQL, setupPrimary, studentSql);
    const resA = runFreshDataset(SQL, setupAlt, studentSql);
    const okP = !resP.ok && resP.errorKind === "constraint";
    const okA = !resA.ok && resA.errorKind === "constraint";
    return {
      ok: okP && okA,
      primaryOk: okP,
      alternateOk: okA,
      reason: okP && okA
        ? "Ambos datasets rechazaron la operación con error de integridad (IntegrityError)."
        : "Se esperaba un error de restricción (IntegrityError), no una ejecución válida ni error de sintaxis.",
      studentPrimary: resP,
    };
  }

  const refP = runFreshDataset(SQL, setupPrimary, refSql);
  const refA = runFreshDataset(SQL, setupAlt, refSql);
  const stuP = runFreshDataset(SQL, setupPrimary, studentSql);
  const stuA = runFreshDataset(SQL, setupAlt, studentSql);

  if (!stuP.ok) {
    return {
      ok: false,
      primaryOk: false,
      alternateOk: false,
      reason: `Error (${stuP.errorKind}): ${stuP.error}`,
      studentPrimary: stuP,
    };
  }

  const colsOk = !checkColumns || (
    stuP.columns.length === refP.columns.length &&
    stuP.columns.every((c, idx) => c.toLowerCase() === refP.columns[idx].toLowerCase())
  );
  const pOk = colsOk && rowsEqual(normRows(stuP.rows, orderMatters), normRows(refP.rows, orderMatters));
  const aOk = stuA.ok && colsOk && rowsEqual(normRows(stuA.rows, orderMatters), normRows(refA.rows, orderMatters));

  let reason;
  if (pOk && aOk) {
    reason = "Correcto: tu consulta produjo el resultado esperado tanto en el dataset principal como en el dataset alternativo.";
  } else if (pOk && !aOk) {
    reason = "Coincide en el dataset principal, pero falla en el dataset alternativo. Evita valores fijos y revisa filtros o agregaciones.";
  } else if (!colsOk) {
    reason = `Las columnas devueltas (${JSON.stringify(stuP.columns)}) no coinciden con las esperadas (${JSON.stringify(refP.columns)}).`;
  } else {
    reason = `El resultado no coincide (obtuviste ${stuP.rows.length} filas; se esperaban ${refP.rows.length} filas en el dataset principal).`;
  }

  return {
    ok: pOk && aOk,
    primaryOk: pOk,
    alternateOk: aOk,
    reason,
    studentPrimary: stuP,
    expectedRowCountPrimary: refP.rows.length,
    expectedColumns: refP.columns,
  };
}

self.addEventListener("message", async (ev) => {
  const msg = ev.data || {};
  const { id, type } = msg;
  try {
    const SQL = await getSql();
    let data;
    if (type === "init") {
      const tmp = new SQL.Database();
      try {
        data = { ok: true, sqliteVersion: getSqliteVersion(tmp) };
      } finally {
        tmp.close();
      }
    } else if (type === "open") {
      const sid = String(msg.sessionId || "default");
      const prev = SESSIONS.get(sid);
      if (prev) {
        try { prev.db.close(); } catch {}
      }
      const session = createFreshSession(SQL, msg.setupSql || "", msg.replay || []);
      SESSIONS.set(sid, session);
      data = {
        ok: true,
        sqliteVersion: getSqliteVersion(session.db),
        inTransaction: Boolean(session.inTransaction),
        schema: schemaInfo(session.db),
      };
    } else if (type === "exec") {
      const sid = String(msg.sessionId || "default");
      let session = SESSIONS.get(sid);
      if (!session) {
        session = createFreshSession(SQL, msg.setupSql || "", []);
        SESSIONS.set(sid, session);
      }
      data = execOnSession(session, String(msg.sql || ""), Number(msg.maxRows || 200));
    } else if (type === "reset") {
      const sid = String(msg.sessionId || "default");
      const prev = SESSIONS.get(sid);
      if (prev) {
        try { prev.db.close(); } catch {}
        SESSIONS.delete(sid);
      }
      const session = createFreshSession(SQL, msg.setupSql || "", []);
      SESSIONS.set(sid, session);
      data = {
        ok: true,
        sqliteVersion: getSqliteVersion(session.db),
        inTransaction: Boolean(session.inTransaction),
        schema: schemaInfo(session.db),
      };
    } else if (type === "grade") {
      data = gradeQuery(
        SQL,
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
    self.postMessage({ id, ok: true, data });
  } catch (err) {
    self.postMessage({
      id,
      ok: false,
      error: err?.message || String(err),
    });
  }
});
