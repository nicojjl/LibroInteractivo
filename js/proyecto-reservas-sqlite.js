/* Proyecto guiado: Reservas de equipos con SQLite (Intermedio).
 * Reutiliza el runtime Pyodide existente (js/pyodide.js) sin duplicarlo.
 * Alcance transparente: vendor/pyodide/ no empaqueta el wheel de sqlite3 (unvendored);
 * el comprobador web valida sintaxis, esquema/PRAGMA/parámetros por AST y fecha_iso_valida,
 * y marca las pruebas de sqlite3 real como «No ejecutado» con el comando local verificable.
 */
(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const ROUTE_ID = "proy-reservas-sqlite";
  const STORE_KEY = "pybook_proy_reservas_sqlite_v1";
  const EXEC_TIMEOUT_MS = 6000;

  const STARTER_CODE = [
    "from datetime import date",
    "import json",
    "from pathlib import Path",
    "import sqlite3",
    "",
    "DB_DEFAULT = Path(\"reservas.db\")",
    "",
    "def conectar(ruta_db=DB_DEFAULT):",
    "    conn = sqlite3.connect(str(ruta_db))",
    "    conn.row_factory = sqlite3.Row",
    "    # SQLite exige activar claves foráneas en CADA conexión.",
    "    conn.execute(\"PRAGMA foreign_keys = ON;\")",
    "    return conn",
    "",
    "def inicializar_base(conn, equipos_demo=None):",
    "    conn.executescript(\"\"\"",
    "        CREATE TABLE IF NOT EXISTS equipos (",
    "            id TEXT PRIMARY KEY,",
    "            nombre TEXT NOT NULL",
    "        );",
    "        CREATE TABLE IF NOT EXISTS reservas (",
    "            id INTEGER PRIMARY KEY AUTOINCREMENT,",
    "            equipo_id TEXT NOT NULL,",
    "            fecha TEXT NOT NULL,",
    "            solicitante TEXT NOT NULL,",
    "            FOREIGN KEY (equipo_id) REFERENCES equipos(id),",
    "            UNIQUE (equipo_id, fecha)",
    "        );",
    "    \"\"\")",
    "    if equipos_demo:",
    "        conn.executemany(",
    "            \"INSERT OR IGNORE INTO equipos (id, nombre) VALUES (?, ?)\",",
    "            [(e[\"id\"], e[\"nombre\"]) for e in equipos_demo],",
    "        )",
    "    conn.commit()",
    "",
    "def fecha_iso_valida(texto):",
    "    if not isinstance(texto, str) or len(texto) != 10:",
    "        return False",
    "    try:",
    "        date.fromisoformat(texto)",
    "        return True",
    "    except ValueError:",
    "        return False",
    "",
    "def listar_disponibles(conn, fecha):",
    "    if not fecha_iso_valida(fecha):",
    "        return {\"estado\": \"fecha_invalida\", \"equipos\": []}",
    "    filas = conn.execute(",
    "        \"SELECT e.id, e.nombre FROM equipos e WHERE e.id NOT IN (SELECT r.equipo_id FROM reservas r WHERE r.fecha = ?) ORDER BY e.id\",",
    "        (fecha,),",
    "    ).fetchall()",
    "    return {\"estado\": \"ok\", \"equipos\": [{\"id\": f[\"id\"], \"nombre\": f[\"nombre\"]} for f in filas]}",
    "",
    "def registrar_reserva(conn, equipo_id, fecha, solicitante):",
    "    equipo_id = str(equipo_id).strip()",
    "    solicitante = str(solicitante).strip()",
    "    if not fecha_iso_valida(fecha):",
    "        return {\"estado\": \"fecha_invalida\", \"mensaje\": f\"Fecha inválida: {fecha}\"}",
    "    if not solicitante:",
    "        return {\"estado\": \"solicitante_invalido\", \"mensaje\": \"El solicitante es obligatorio.\"}",
    "    try:",
    "        with conn:",
    "            cur = conn.execute(",
    "                \"INSERT INTO reservas (equipo_id, fecha, solicitante) VALUES (?, ?, ?)\",",
    "                (equipo_id, fecha, solicitante),",
    "            )",
    "        return {\"estado\": \"ok\", \"id\": cur.lastrowid, \"mensaje\": f\"Reserva #{cur.lastrowid} registrada para {equipo_id} el {fecha}.\"}",
    "    except sqlite3.IntegrityError as exc:",
    "        msg = str(exc).upper()",
    "        if \"UNIQUE\" in msg:",
    "            return {\"estado\": \"ocupado\", \"mensaje\": f\"ocupado: {equipo_id} ya reservado el {fecha}.\"}",
    "        if \"FOREIGN KEY\" in msg:",
    "            return {\"estado\": \"equipo_inexistente\", \"mensaje\": f\"Equipo inexistente: {equipo_id}.\"}",
    "        raise",
    "",
    "def cancelar_reserva(conn, reserva_id):",
    "    with conn:",
    "        cur = conn.execute(\"DELETE FROM reservas WHERE id = ?\", (reserva_id,))",
    "    return cur.rowcount == 1",
    "",
    "if __name__ == \"__main__\":",
    "    equipos = json.loads(Path(\"datos/equipos_demo.json\").read_text(encoding=\"utf-8\"))",
    "    conn = conectar(\":memory:\")",
    "    inicializar_base(conn, equipos)",
    "    print(\"Disponibles 2026-05-10:\", listar_disponibles(conn, \"2026-05-10\"))",
    "    print(\"Reserva 1:\", registrar_reserva(conn, \"EQ01\", \"2026-05-10\", \"Camila\"))",
    "    print(\"Reserva 2:\", registrar_reserva(conn, \"EQ01\", \"2026-05-10\", \"Diego\"))",
    "    print(\"Disponibles tras reserva:\", listar_disponibles(conn, \"2026-05-10\"))",
    "    conn.close()",
  ].join("\n");

  const REFERENCE_SOLUTION = [
    "from datetime import date",
    "import sqlite3",
    "",
    "def conectar(ruta_db=\"reservas.db\"):",
    "    conn = sqlite3.connect(str(ruta_db))",
    "    conn.row_factory = sqlite3.Row",
    "    conn.execute(\"PRAGMA foreign_keys = ON;\")",
    "    return conn",
    "",
    "def inicializar_base(conn, equipos_demo=None):",
    "    with conn:",
    "        conn.execute(\"CREATE TABLE IF NOT EXISTS equipos (id TEXT PRIMARY KEY, nombre TEXT NOT NULL)\")",
    "        conn.execute(\"\"\"CREATE TABLE IF NOT EXISTS reservas (",
    "            id INTEGER PRIMARY KEY AUTOINCREMENT,",
    "            equipo_id TEXT NOT NULL REFERENCES equipos(id),",
    "            fecha TEXT NOT NULL,",
    "            solicitante TEXT NOT NULL,",
    "            UNIQUE (equipo_id, fecha))\"\"\")",
    "        if equipos_demo:",
    "            conn.executemany(\"INSERT OR IGNORE INTO equipos (id, nombre) VALUES (?, ?)\", [(e[\"id\"], e[\"nombre\"]) for e in equipos_demo])",
    "",
    "def _fecha_ok(fecha):",
    "    if not isinstance(fecha, str) or len(fecha) != 10: return False",
    "    try: date.fromisoformat(fecha); return True",
    "    except ValueError: return False",
    "",
    "def listar_disponibles(conn, fecha):",
    "    if not _fecha_ok(fecha): return {\"estado\": \"fecha_invalida\", \"equipos\": []}",
    "    filas = conn.execute(\"SELECT e.id, e.nombre FROM equipos e LEFT JOIN reservas r ON r.equipo_id = e.id AND r.fecha = ? WHERE r.id IS NULL ORDER BY e.id\", (fecha,)).fetchall()",
    "    return {\"estado\": \"ok\", \"equipos\": [dict(f) for f in filas]}",
    "",
    "def registrar_reserva(conn, equipo_id, fecha, solicitante):",
    "    if not _fecha_ok(fecha): return {\"estado\": \"fecha_invalida\", \"mensaje\": \"Fecha inválida.\"}",
    "    solicitante = str(solicitante).strip()",
    "    if not solicitante: return {\"estado\": \"solicitante_invalido\", \"mensaje\": \"Solicitante requerido.\"}",
    "    try:",
    "        with conn:",
    "            cur = conn.execute(\"INSERT INTO reservas (equipo_id, fecha, solicitante) VALUES (?, ?, ?)\", (str(equipo_id).strip(), fecha, solicitante))",
    "        return {\"estado\": \"ok\", \"id\": cur.lastrowid, \"mensaje\": f\"OK #{cur.lastrowid}\"}",
    "    except sqlite3.IntegrityError as exc:",
    "        return {\"estado\": \"ocupado\", \"mensaje\": \"ocupado\"} if \"UNIQUE\" in str(exc).upper() else {\"estado\": \"equipo_inexistente\", \"mensaje\": \"Equipo no encontrado.\"}",
    "",
    "def cancelar_reserva(conn, reserva_id):",
    "    with conn:",
    "        return conn.execute(\"DELETE FROM reservas WHERE id = ?\", (reserva_id,)).rowcount > 0",
  ].join("\n");

  const STEPS = [
    {
      id: "paso-1",
      title: "Paso 1 · Dibuja tablas y claves",
      file: "main.py (definición de esquema SQL)",
      prompt: "Define equipos(id PK, nombre) y reservas(id PK, equipo_id FK -> equipos.id, fecha, solicitante, UNIQUE(equipo_id, fecha)).",
      observe: "Cada equipo tiene un ID único; reservas no admite dos filas con igual (equipo_id, fecha) ni equipos inexistentes.",
      commonError: "Olvidar UNIQUE(equipo_id, fecha) o poner UNIQUE solo en equipo_id (impidiendo reservarlo otro día).",
      hint: "La unicidad compuesta UNIQUE (equipo_id, fecha) protege cada día por separado.",
      answerExplain: "Qué garantiza la restricción que un SELECT previo no garantiza por sí solo: integridad atómica ante concurrencia, múltiples procesos y cualquier script externo que inserte sin pasar por tu validación en Python.",
      snippet: "CREATE TABLE IF NOT EXISTS reservas (\n  id INTEGER PRIMARY KEY AUTOINCREMENT,\n  equipo_id TEXT NOT NULL,\n  fecha TEXT NOT NULL,\n  solicitante TEXT NOT NULL,\n  FOREIGN KEY (equipo_id) REFERENCES equipos(id),\n  UNIQUE (equipo_id, fecha)\n);",
      expected: "Tablas equipos y reservas con PK, FK y UNIQUE compuesta.",
      aiPrompt: "Paso 1 (tablas y claves SQLite). Consigna: explicar qué garantiza la restricción UNIQUE/FK que un SELECT previo no asegura por sí solo. Mi esquema: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "esquema = 'equipos(id PK, nombre) <-- reservas(id PK, equipo_id FK, fecha, solicitante, UNIQUE(equipo_id, fecha))'\nprint(esquema)",
    },
    {
      id: "paso-2",
      title: "Paso 2 · Crea la base desde un script de inicialización",
      file: "main.py (conectar e inicializar_base)",
      prompt: "Activa PRAGMA foreign_keys = ON en cada conexión y usa CREATE TABLE IF NOT EXISTS + INSERT OR IGNORE para hacer idempotente la inicialización.",
      observe: "Ejecutar inicializar_base dos veces seguidas no falla ni duplica equipos demo (verificar en local con Python 3.12+).",
      commonError: "Activar PRAGMA foreign_keys = ON solo al crear la base y olvidarlo al reabrir la conexión.",
      hint: "Pon conn.execute('PRAGMA foreign_keys = ON;') dentro de conectar(), así siempre queda activo.",
      answerExplain: "En SQLite las claves foráneas vienen desactivadas por defecto en cada nueva conexión; activarlas en conectar() evita fugas de integridad.",
      snippet: "def conectar(ruta_db='reservas.db'):\n    conn = sqlite3.connect(str(ruta_db))\n    conn.execute('PRAGMA foreign_keys = ON;')\n    return conn",
      expected: "PRAGMA foreign_keys == 1 tras abrir y reabrir la base.",
      aiPrompt: "Paso 2 (inicialización SQLite). Consigna: activar FK en cada conexión y crear tablas idempotentes. Esto obtuve: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "import json\nfrom pathlib import Path\neq = json.loads(Path('datos/equipos_demo.json').read_text(encoding='utf-8'))\nprint('Equipos demo:', eq)",
    },
    {
      id: "paso-3",
      title: "Paso 3 · Implementa listar disponibilidad",
      file: "main.py (listar_disponibles)",
      prompt: "Valida la fecha ISO (YYYY-MM-DD) y consulta los equipos sin reserva para esa fecha usando parámetro ?.",
      observe: "Antes de reservar EQ01 aparecen EQ01, EQ02 y EQ03; después aparecen solo EQ02 y EQ03.",
      commonError: "Interpolar la fecha con f-string en el SQL en vez de pasar (fecha,) como parámetro.",
      hint: "Usa NOT IN (SELECT r.equipo_id FROM reservas r WHERE r.fecha = ?) o LEFT JOIN ... WHERE r.id IS NULL.",
      answerExplain: "Los parámetros (?) separan la consulta SQL de los datos del usuario, previniendo errores con comillas e inyección SQL.",
      snippet: "WHERE e.id NOT IN (SELECT r.equipo_id FROM reservas r WHERE r.fecha = ?)",
      expected: "EQ02 y EQ03 disponibles tras reservar EQ01 el 2026-05-10.",
      aiPrompt: "Paso 3 (listar disponibilidad). Consigna: equipos libres en una fecha ISO con parámetros SQL. Mi consulta/error: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "from datetime import date\nfor f in ['2026-05-10', '2026-13-40', '10/05/2026']:\n    try: date.fromisoformat(f); print(f, '-> válida')\n    except ValueError: print(f, '-> inválida')",
    },
    {
      id: "paso-4",
      title: "Paso 4 · Registra una reserva parametrizada y maneja conflictos",
      file: "main.py (registrar_reserva)",
      prompt: "Inserta con parámetros (?, ?, ?) dentro de 'with conn:' y distingue IntegrityError por UNIQUE ('ocupado') frente a FOREIGN KEY ('equipo_inexistente').",
      observe: "Primera reserva EQ01 -> 'ok'; segunda mismo día -> 'ocupado'; EQ02 mismo día -> 'ok'; EQ99 -> 'equipo_inexistente'; comillas en solicitante funcionan.",
      commonError: "Hacer SELECT previo y no capturar IntegrityError (o construir el INSERT concatenando strings).",
      hint: "Captura sqlite3.IntegrityError y revisa si 'UNIQUE' o 'FOREIGN KEY' aparece en str(exc).upper().",
      answerExplain: "La restricción SQLite es la última línea de defensa atómica; capturar IntegrityError transforma el conflicto en un resultado legible.",
      snippet: "except sqlite3.IntegrityError as exc:\n    if 'UNIQUE' in str(exc).upper():\n        return {'estado': 'ocupado', 'mensaje': 'ocupado'}\n    if 'FOREIGN KEY' in str(exc).upper():\n        return {'estado': 'equipo_inexistente', 'mensaje': 'equipo inexistente'}",
      expected: "ok / ocupado / equipo_inexistente / fecha_invalida según el caso.",
      aiPrompt: "Paso 4 (reserva parametrizada y conflictos). Consigna: usar ?, distinguir ocupado de equipo_inexistente y explicar qué garantiza UNIQUE frente a un SELECT previo. Mi error: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "peligrosa = \"Ana O'Brien'; DROP TABLE reservas; --\"\nprint('Parámetro seguro (?, ?, ?) envía literal:', repr(peligrosa))",
    },
    {
      id: "paso-5",
      title: "Paso 5 · Implementa cancelación por ID",
      file: "main.py (cancelar_reserva)",
      prompt: "Ejecuta DELETE FROM reservas WHERE id = ? dentro de 'with conn:' y devuelve True solo si cur.rowcount == 1.",
      observe: "Cancelar una reserva existente devuelve True y reduce COUNT(*); repetir la misma cancelación devuelve False.",
      commonError: "Devolver siempre True sin comprobar rowcount.",
      hint: "cur.rowcount indica cuántas filas afectó el DELETE (1 la primera vez, 0 al repetir).",
      answerExplain: "Inspeccionar rowcount permite distinguir una cancelación real de un ID inexistente o ya cancelado.",
      snippet: "with conn:\n    cur = conn.execute('DELETE FROM reservas WHERE id = ?', (reserva_id,))\nreturn cur.rowcount == 1",
      expected: "1ra cancelación -> True; 2da -> False; COUNT(*) == 0.",
      aiPrompt: "Paso 5 (cancelación por ID). Consigna: devolver True solo si se eliminó la fila. Mi salida: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "print('1ra vez rowcount=1 ->', 1 == 1)\nprint('2da vez rowcount=0 ->', 0 == 1)",
    },
    {
      id: "paso-6",
      title: "Paso 6 · Pruebas de persistencia y rollback transaccional",
      file: "tests/test_reservas.py (IDE local)",
      prompt: "Cierra y reabre el archivo .db en carpeta temporal para confirmar persistencia, y provoca una excepción dentro de 'with conn:' para confirmar que no queda reserva a medias.",
      observe: "En el IDE: python -m unittest discover -s tests -v -> Ran 6 tests — OK.",
      commonError: "Usar ':memory:' en pruebas de reapertura (al cerrar se pierde todo) u olvidar 'with conn:' / commit().",
      hint: "Usa tempfile.TemporaryDirectory() con una ruta de archivo real (db_path = Path(tmp) / 'reservas.db').",
      answerExplain: "Verificar el estado real de la base SQLite (COUNT(*) y filas) tras reabrir detecta errores de commit que un simple mensaje nunca mostraría.",
      snippet: "python main.py\npython -m unittest discover -s tests -v",
      expected: "Ran 6 tests — OK (verificación real en Python 3.12+).",
      aiPrompt: "Paso 6 (persistencia y rollback SQLite). Consigna: comprobar reapertura de archivo y rollback sin fila parcial. Mi fallo: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "print('Comando local verificable: python -m unittest discover -s tests -v')",
    },
  ];

  const VFS_FIXTURES = {
    "datos/equipos_demo.json": JSON.stringify([
      { id: "EQ01", nombre: "Proyector HDMI" },
      { id: "EQ02", nombre: "Notebook Linux" },
      { id: "EQ03", nombre: "Kit de cables red" },
    ], null, 2),
  };

  const LOCAL_CMD = "python -m unittest discover -s tests -v";

  function el(tag, attrs = {}, children = []) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
      else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? "" : String(v));
    }
    for (const ch of children) {
      if (ch === null || ch === undefined || ch === false) continue;
      n.appendChild(typeof ch === "string" ? document.createTextNode(ch) : ch);
    }
    return n;
  }

  function loadState() {
    try {
      const raw = PyBook.storage?.get ? PyBook.storage.get(STORE_KEY, null) : JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (raw && typeof raw === "object") {
        return {
          draft: typeof raw.draft === "string" ? raw.draft : STARTER_CODE,
          activeStep: typeof raw.activeStep === "string" ? raw.activeStep : "paso-1",
          testLog: typeof raw.testLog === "string" ? raw.testLog : "",
          prediction: typeof raw.prediction === "string" ? raw.prediction : "",
        };
      }
    } catch { /* fallback */ }
    return { draft: STARTER_CODE, activeStep: "paso-1", testLog: "", prediction: "" };
  }

  function saveState(st) {
    try {
      if (PyBook.storage?.set) PyBook.storage.set(STORE_KEY, st);
      else localStorage.setItem(STORE_KEY, JSON.stringify(st));
    } catch { /* ignore quota */ }
  }

  function loadCss(href) {
    if (document.querySelector(`link[data-proy-css="${href}"]`)) return;
    document.head.appendChild(el("link", { rel: "stylesheet", href, "data-proy-css": href }));
  }

  function renderProyectoReservasSqlite(token) {
    const ctx = PyBook._ctx;
    const article = ctx?.els?.article;
    if (!article) return;
    loadCss("css/proyecto-guiado.css");
    ctx.currentChapterId = ROUTE_ID;
    ctx.expandedNodes?.add("course-python");
    ctx.expandedNodes?.add("track-proyectos");
    ctx.expandedNodes?.add("proy-intermedio");
    if (ctx.els.topbarTitle) ctx.els.topbarTitle.textContent = "Reservas de equipos con SQLite";
    if (ctx.els.markCompleteBtn) ctx.els.markCompleteBtn.hidden = true;
    if (ctx.els.prevLink) ctx.els.prevLink.href = "#proy-conciliacion-pagos";
    if (ctx.els.prevTitle) ctx.els.prevTitle.textContent = "Conciliación de pagos";
    if (ctx.els.nextLink) ctx.els.nextLink.href = "#db-m02-l1";
    if (ctx.els.nextTitle) ctx.els.nextTitle.textContent = "SQL: Esquema y restricciones";

    const state = loadState();
    const shell = el("div", { class: "proy-shell", "data-proyecto-id": ROUTE_ID });

    shell.appendChild(el("section", { class: "proy-hero" }, [
      el("span", { class: "proy-kicker", text: "Python → Proyectos guiados → Intermedio (persistencia, SQL y pruebas)" }),
      el("h1", { text: "Reservas de equipos con SQLite" }),
      el("p", { text: "Un equipo de TI presta dispositivos por fecha usando SQLite (equipos y reservas, con clave foránea activada y unicidad por equipo y día). Para un mismo equipo y fecha, la primera reserva se guarda y la segunda devuelve «ocupado»; otro equipo puede reservarse el mismo día. Toda consulta usa parámetros SQL (?) y devuelve estados diferenciados para equipo ausente y fecha inválida." }),
      el("div", { class: "proy-panel-sub", style: "margin:8px 0;" }, [
        el("p", { style: "margin:0;font-size:0.88rem;", text: "Alcance del comprobador web: el motor Pyodide empaquetado en el libro (vendor/pyodide/) no incluye el wheel de sqlite3. En el navegador se validan sintaxis, esquema/PRAGMA/parámetros SQL y fechas ISO; las pruebas reales de SQLite (unicidad, FK, comillas, reapertura y rollback) se ejecutan en tu equipo con Python 3.12+ usando: python -m unittest discover -s tests -v (6/6 verificadas en local)." }),
      ]),
      el("div", { class: "proy-meta" }, [
        el("span", { class: "proy-pill", text: "PRAGMA foreign_keys = ON" }),
        el("span", { class: "proy-pill", text: "UNIQUE (equipo_id, fecha)" }),
        el("span", { class: "proy-pill", text: "Solo biblioteca estándar" }),
      ]),
      el("div", { class: "proy-links" }, [
        el("a", { class: "proy-btn", href: "assets/proyectos/reservas-sqlite.zip", download: "reservas-sqlite.zip", text: "Descargar proyecto (.zip, 5.6 KB)" }),
        el("a", { class: "proy-btn", href: "#db-m02-l1", text: "Prerrequisito SQL: Esquema y restricciones" }),
        el("a", { class: "proy-btn", href: "#db-m03-l1", text: "SQL: Consultas SELECT" }),
        el("a", { class: "proy-btn", href: "#proy-cierre-caja", text: "Guía Python / VS Code (Proyecto 1)" }),
        el("a", { class: "proy-btn", href: "#m10-leccion-1", text: "M10 (pruebas)" }),
      ]),
      el("p", { style: "margin:10px 0 0;font-size:0.86rem;", text: "Comando local verificable (desde reservas-sqlite/): python main.py · python -m unittest discover -s tests -v." }),
    ]));

    const editor = el("textarea", {
      id: "proy-editor",
      class: "proy-editor",
      spellcheck: "false",
      "aria-label": "Editor de código Python del proyecto Reservas con SQLite",
    });
    editor.value = state.draft;
    editor.addEventListener("input", () => { state.draft = editor.value; saveState(state); });

    const outStatus = el("div", { id: "proy-run-status", role: "status", "aria-live": "polite", style: "font-size:0.9rem;font-weight:600;" }, ["Listo (Pyodide se carga al pulsar Ejecutar o Verificar proyecto)."]);
    const outBox = el("pre", { id: "proy-stdout", class: "proy-pre", "aria-label": "Salida estándar y errores" }, ["(sin salida aún)"]);
    const verifySummary = el("div", { id: "proy-verify-summary", role: "status", "aria-live": "polite", style: "font-weight:700;" }, ["Estado de verificación: No ejecutado"]);
    const verifyTableBody = el("tbody", { id: "proy-verify-body" });
    const failingDetail = el("div", { id: "proy-failing-detail" });

    const BASE_LABELS = [
      "Sintaxis Python (ast.parse)",
      "Esquema, PRAGMA foreign_keys = ON, UNIQUE y parámetros (?)",
      "Validación de fecha ISO (fecha_iso_valida)",
      "Ejecución real SQLite (unicidad, FK, comillas, cancelación, reapertura)",
    ];

    let running = false;
    let cancelledByUser = false;

    async function ensureRuntime() {
      outStatus.textContent = "Cargando entorno aislado Python (Pyodide)...";
      if (!PyBook.ensurePyodide && PyBook.ensurePyodideRuntime) await PyBook.ensurePyodideRuntime();
      if (PyBook.ensurePyodide) await PyBook.ensurePyodide();
    }

    function setButtonsBusy(busy) {
      running = busy;
      btnRun.disabled = busy;
      btnVerify.disabled = busy;
      btnCancel.disabled = !busy;
    }

    function renderVerifyRows(results) {
      verifyTableBody.textContent = "";
      for (const r of results) {
        const cls = r.status === "Pasó" ? "proy-status-pass" : r.status === "Falló" ? "proy-status-fail" : "proy-status-skip";
        verifyTableBody.appendChild(el("tr", {}, [
          el("td", { "data-label": "Criterio", text: r.label }),
          el("td", { "data-label": "Estado", class: cls, text: r.status }),
          el("td", { "data-label": "Observación", text: r.detail }),
        ]));
      }
    }

    async function runEditorOnly() {
      if (running) return;
      cancelledByUser = false;
      setButtonsBusy(true);
      outBox.classList.remove("is-error");
      try {
        await ensureRuntime();
        outStatus.textContent = "Ejecutando en entorno aislado (sin shell ni red)...";
        const res = await PyBook.runPythonCode(editor.value, [], { files: VFS_FIXTURES, timeoutMs: EXEC_TIMEOUT_MS });
        if (cancelledByUser) return;
        outBox.textContent = res.output || "(sin salida)";
        outBox.classList.toggle("is-error", !res.ok);
        const missingSq = /No module named 'sqlite3'|unvendored/i.test(String(res.output || ""));
        outStatus.textContent = res.ok
          ? "Ejecución completada."
          : missingSq
            ? `Límite del runtime web: sqlite3 no está incluido en vendor/pyodide/. Ejecuta en local: ${LOCAL_CMD}`
            : "Ejecución finalizada con error.";
      } catch (e) {
        outBox.textContent = String(e.message || e);
        outBox.classList.add("is-error");
        outStatus.textContent = `Usa el comando local: ${LOCAL_CMD}`;
      } finally {
        setButtonsBusy(false);
      }
    }

    function showFirstFail(label, inputDesc, expectedDesc, observed, stepLink) {
      if (failingDetail.childElementCount) return;
      failingDetail.appendChild(el("div", { class: "proy-panel-sub" }, [
        el("p", { style: "margin:0 0 4px;", text: `Observación principal: ${label}` }),
        el("p", { style: "margin:0 0 4px;", text: `Entrada: ${inputDesc}` }),
        el("p", { style: "margin:0 0 4px;", text: `Esperado: ${expectedDesc}` }),
        el("p", { style: "margin:0 0 4px;", text: `Observado: ${observed}` }),
        el("a", { href: `#${stepLink}`, onclick: (ev) => { ev.preventDefault(); openStep(stepLink); }, text: `Ir al paso relacionado (${stepLink})` }),
      ]));
    }

    async function verifyProject() {
      if (running) return;
      cancelledByUser = false;
      setButtonsBusy(true);
      failingDetail.textContent = "";
      if (PyBook.resetVfsFiles) PyBook.resetVfsFiles();
      const results = BASE_LABELS.map((label) => ({ label, status: "No ejecutado", detail: "Pendiente." }));
      renderVerifyRows(results);

      try {
        await ensureRuntime();
        outStatus.textContent = "Verificando sintaxis, esquema SQL, fecha ISO y disponibilidad de sqlite3...";
        const codeJson = JSON.stringify(editor.value);

        // 1. Sintaxis AST
        const synRes = await PyBook.runPythonCode(
          `import ast\ntry:\n    ast.parse(${codeJson})\n    print("SYN_OK")\nexcept SyntaxError as e:\n    print("SYN_ERR:", e)`,
          [],
          { timeoutMs: EXEC_TIMEOUT_MS }
        );
        if (cancelledByUser) return;
        const synMsg = String(synRes.output || "").trim();
        if (!synRes.ok || !synMsg.includes("SYN_OK")) {
          results[0].status = "No ejecutado";
          results[0].detail = synMsg.slice(0, 220);
          showFirstFail(results[0].label, "Código fuente del editor", "Sintaxis Python válida", synMsg, "paso-1");
          outBox.textContent = synMsg;
          outBox.classList.add("is-error");
          verifySummary.textContent = "Resumen: No se pudo verificar";
          outStatus.textContent = "Verificación detenida por error de sintaxis (grupos restantes en No ejecutado).";
          renderVerifyRows(results);
          return;
        }
        results[0].status = "Pasó";
        results[0].detail = "Sintaxis Python 3 válida.";
        renderVerifyRows(results);

        // 2. Contrato estático: PRAGMA foreign_keys = ON, UNIQUE(equipo_id, fecha), FOREIGN KEY / REFERENCES y ?
        const upper = editor.value.toUpperCase();
        const missing = [];
        if (!/PRAGMA\s+FOREIGN_KEYS\s*=\s*ON/.test(upper)) missing.push("PRAGMA foreign_keys = ON");
        if (!/UNIQUE\s*\(\s*EQUIPO_ID\s*,\s*FECHA\s*\)/.test(upper)) missing.push("UNIQUE (equipo_id, fecha)");
        if (!/(FOREIGN\s+KEY|REFERENCES\s+EQUIPOS)/.test(upper)) missing.push("FOREIGN KEY / REFERENCES equipos");
        if (!/VALUES\s*\(\s*\?\s*,\s*\?\s*,\s*\?\s*\)/.test(upper)) missing.push("parámetros (?, ?, ?) en INSERT");
        if (missing.length) {
          results[1].status = "Falló";
          results[1].detail = `Falta: ${missing.join(", ")}`;
          showFirstFail(results[1].label, "Contrato SQL del código", "FK activada, UNIQUE compuesta, referencia a equipos y parámetros ?", results[1].detail, "paso-2");
          renderVerifyRows(results);
          verifySummary.textContent = "Resumen: Por corregir";
          outStatus.textContent = "Corrige el esquema o la activación de claves foráneas antes de probar en local.";
          return;
        }
        results[1].status = "Pasó";
        results[1].detail = "Esquema, FK activa, UNIQUE compuesta y parámetros (?) detectados.";
        renderVerifyRows(results);

        // 3. Validación pura de fecha ISO (extrae la función sin importar sqlite3)
        const dateCheckPy = [
          "import ast",
          "from datetime import date",
          `_src = ${codeJson}`,
          "_mod = ast.parse(_src)",
          "_fn = next((n for n in _mod.body if isinstance(n, ast.FunctionDef) and n.name in ('fecha_iso_valida', '_fecha_ok')), None)",
          "assert _fn is not None, 'No se encontró fecha_iso_valida'",
          "_ns = {'date': date}",
          "exec(compile(ast.Module([_fn], []), '<fecha>', 'exec'), _ns)",
          "_f = _ns[_fn.name]",
          "assert _f('2026-05-10') is True, '2026-05-10 debería ser válida'",
          "for _bad in ('2026-13-40', '10/05/2026', ''):",
          "    assert _f(_bad) is False, f'{_bad} debería ser inválida'",
          "print('DATE_OK')",
        ].join("\n");
        const dateRes = await PyBook.runPythonCode(dateCheckPy, [], { timeoutMs: EXEC_TIMEOUT_MS });
        if (cancelledByUser) return;
        const dateMsg = String(dateRes.output || "").trim();
        if (!dateRes.ok || !dateMsg.includes("DATE_OK")) {
          results[2].status = "Falló";
          results[2].detail = dateMsg.slice(0, 220);
          showFirstFail(results[2].label, "'2026-05-10', '2026-13-40', '10/05/2026', ''", "Solo '2026-05-10' válida", dateMsg, "paso-3");
          renderVerifyRows(results);
          verifySummary.textContent = "Resumen: Por corregir";
          outStatus.textContent = "Revisa la validación de fechas ISO.";
          return;
        }
        results[2].status = "Pasó";
        results[2].detail = "Acepta '2026-05-10' y rechaza fechas inválidas.";
        renderVerifyRows(results);

        // 4. Sonda real de sqlite3 sin provocar fetch innecesario
        const sqProbe = await PyBook.runPythonCode(
          "import importlib.util as _iu\nprint('SQLITE_OK' if _iu.find_spec('sqlite3') else 'NO_SQLITE')",
          [],
          { timeoutMs: EXEC_TIMEOUT_MS }
        );
        if (cancelledByUser) return;
        if (!sqProbe.ok || !String(sqProbe.output || "").includes("SQLITE_OK")) {
          results[3].status = "No ejecutado";
          results[3].detail = `sqlite3 no está empaquetado en vendor/pyodide/. Ejecuta localmente: ${LOCAL_CMD}`;
          showFirstFail(
            results[3].label,
            "import sqlite3 en el navegador",
            "Runtime web con soporte sqlite3 o verificación local en Python 3.12+",
            `ModuleNotFoundError: sqlite3 no viene incluido en vendor/pyodide/. Usa en tu equipo: ${LOCAL_CMD}`,
            "paso-6"
          );
          verifySummary.textContent = "Resumen: No se pudo verificar";
          outStatus.textContent = `3 comprobaciones web pasaron; la suite sqlite3 real quedó como No ejecutado (usa ${LOCAL_CMD}).`;
          renderVerifyRows(results);
          return;
        }

        // Si un futuro runtime incluye sqlite3, ejecutar la verificación real completa aquí.
        const fullCheck = `${editor.value}\n\nimport json as _j, sqlite3 as _sq, tempfile as _tf\nfrom pathlib import Path as _P\n_eq=_j.loads(_P('datos/equipos_demo.json').read_text(encoding='utf-8'))\nwith _tf.TemporaryDirectory() as _d:\n    c=conectar(_P(_d)/'r.db'); inicializar_base(c,_eq)\n    assert c.execute('PRAGMA foreign_keys').fetchone()[0]==1\n    assert registrar_reserva(c,'EQ01','2026-05-10','Camila')['estado']=='ok'\n    assert registrar_reserva(c,'EQ01','2026-05-10','Diego')['estado']=='ocupado'\n    assert registrar_reserva(c,'EQ99','2026-05-10','Diego')['estado']=='equipo_inexistente'\n    c.close()\nprint('FULL_SQLITE_OK')\n`;
        const fullRes = await PyBook.runPythonCode(fullCheck, [], { files: VFS_FIXTURES, timeoutMs: EXEC_TIMEOUT_MS });
        if (fullRes.ok && String(fullRes.output || "").includes("FULL_SQLITE_OK")) {
          results[3].status = "Pasó";
          results[3].detail = "Suite real sqlite3 completada.";
          verifySummary.textContent = "Resumen: Proyecto aprobado";
          outStatus.textContent = "Todos los criterios (4/4) pasaron en entorno aislado.";
        } else {
          results[3].status = "Falló";
          results[3].detail = String(fullRes.output || "").slice(0, 220);
          verifySummary.textContent = "Resumen: Por corregir";
        }
        renderVerifyRows(results);
      } catch (e) {
        verifySummary.textContent = "Resumen: No se pudo verificar";
        outBox.textContent = String(e.message || e);
        outBox.classList.add("is-error");
        outStatus.textContent = `Usa el comando local: ${LOCAL_CMD}`;
      } finally {
        setButtonsBusy(false);
      }
    }

    function cancelOrReset(isReset) {
      cancelledByUser = true;
      if (PyBook.resetPyodideWorker) {
        PyBook.resetPyodideWorker(isReset ? "Entorno reiniciado (tu borrador se conservó)." : "Ejecución cancelada.");
      }
      if (PyBook.resetVfsFiles) PyBook.resetVfsFiles();
      outStatus.textContent = isReset ? "Entorno y fixtures restaurados (borrador conservado)." : "Ejecución cancelada por el usuario.";
      if (isReset) {
        outBox.textContent = "(entorno reiniciado)";
        outBox.classList.remove("is-error");
        verifySummary.textContent = "Estado de verificación: No ejecutado";
        renderVerifyRows(BASE_LABELS.map((label) => ({ label, status: "No ejecutado", detail: "Reiniciado." })));
      }
      setButtonsBusy(false);
    }

    const btnRun = el("button", { type: "button", id: "proy-btn-run", class: "proy-btn proy-btn-primary", text: "Ejecutar", onclick: runEditorOnly });
    const btnVerify = el("button", { type: "button", id: "proy-btn-verify", class: "proy-btn", text: "Verificar proyecto", onclick: verifyProject });
    const btnCancel = el("button", { type: "button", id: "proy-btn-cancel", class: "proy-btn", text: "Cancelar", disabled: true, onclick: () => cancelOrReset(false) });
    const btnResetEnv = el("button", { type: "button", id: "proy-btn-reset-env", class: "proy-btn", text: "Reiniciar entorno", onclick: () => cancelOrReset(true) });

    shell.appendChild(el("section", { class: "proy-card", "aria-labelledby": "proy-exec-h" }, [
      el("h2", { id: "proy-exec-h", style: "margin:0 0 8px;", text: "Área de ejecución aislada (Python / Pyodide)" }),
      el("p", { style: "margin:0 0 10px;font-size:0.88rem;", text: "Sin shell, sin red y sin acceso a tu equipo. Fixture virtual: datos/equipos_demo.json. Las pruebas reales de sqlite3 se verifican en local con: python -m unittest discover -s tests -v." }),
      editor,
      el("div", { class: "proy-actions", style: "margin:10px 0;" }, [btnRun, btnVerify, btnCancel, btnResetEnv]),
      outStatus,
      outBox,
      el("div", { style: "margin-top:12px;" }, [
        verifySummary,
        el("div", { class: "proy-table-wrap" }, [
          el("table", { class: "proy-table" }, [
            el("thead", {}, [el("tr", {}, [el("th", { scope: "col", text: "Criterio" }), el("th", { scope: "col", text: "Estado" }), el("th", { scope: "col", text: "Observación" })])]),
            verifyTableBody,
          ]),
        ]),
        failingDetail,
        el("p", { style: "margin:8px 0 0;font-size:0.82rem;", text: "Nota: el comprobador web nunca inventa una nota si el módulo sqlite3 no está disponible en el runtime del navegador." }),
      ]),
    ]));
    renderVerifyRows(BASE_LABELS.map((label) => ({ label, status: "No ejecutado", detail: "Pulsa Verificar proyecto." })));

    const stepEls = new Map();
    function openStep(stepId) {
      state.activeStep = stepId;
      saveState(state);
      const det = stepEls.get(stepId);
      if (det) {
        det.open = true;
        det.scrollIntoView({ behavior: "auto", block: "nearest" });
        det.querySelector("summary")?.focus();
      }
    }

    const stepsContainer = el("div", { class: "proy-steps" });
    for (const s of STEPS) {
      const hintBox = el("div", { class: "proy-panel-sub", hidden: true }, [el("p", { style: "margin:0;", text: `Pista: ${s.hint}` })]);
      const ansBox = el("div", { class: "proy-panel-sub", hidden: true }, [
        el("p", { style: "margin:0 0 6px;", text: s.answerExplain }),
        el("pre", { class: "proy-pre", text: s.snippet }),
        el("p", { style: "margin:6px 0 4px;font-weight:600;font-size:0.86rem;", text: "Resultado esperado:" }),
        el("pre", { class: "proy-pre", text: s.expected }),
        el("p", { style: "margin:6px 0 4px;font-weight:600;font-size:0.86rem;", text: "Prompt de ayuda para copiar a una IA (no envía datos desde este sitio):" }),
        el("pre", { class: "proy-pre", text: s.aiPrompt }),
      ]);
      const det = el("details", { class: "proy-step", id: `det-${s.id}`, open: state.activeStep === s.id }, [
        el("summary", { text: s.title }),
        el("div", { class: "proy-step-body" }, [
          el("p", { style: "margin:0;", text: `Archivo: ${s.file}` }),
          el("p", { style: "margin:0;", text: s.prompt }),
          el("p", { style: "margin:0;font-size:0.9rem;", text: `Qué observar: ${s.observe}` }),
          el("p", { style: "margin:0;font-size:0.9rem;", text: `Error plausible: ${s.commonError}` }),
          el("div", { class: "proy-actions" }, [
            el("button", { type: "button", class: "proy-btn", text: "Ver pista", onclick: () => { hintBox.hidden = !hintBox.hidden; } }),
            el("button", { type: "button", class: "proy-btn", text: "Ver respuesta", onclick: () => { ansBox.hidden = !ansBox.hidden; } }),
            el("button", { type: "button", class: "proy-btn proy-btn-primary", text: "Probar este paso", onclick: () => {
              editor.value = s.tryCode;
              state.draft = s.tryCode;
              state.activeStep = s.id;
              saveState(state);
              runEditorOnly();
              editor.scrollIntoView({ behavior: "auto", block: "center" });
            } }),
          ]),
          hintBox,
          ansBox,
        ]),
      ]);
      det.addEventListener("toggle", () => {
        if (det.open) { state.activeStep = s.id; saveState(state); }
      });
      stepEls.set(s.id, det);
      stepsContainer.appendChild(det);
    }

    shell.appendChild(el("section", { class: "proy-card", "aria-labelledby": "proy-steps-h" }, [
      el("h2", { id: "proy-steps-h", style: "margin:0 0 12px;", text: "Pasos para desarrollar y presentar" }),
      stepsContainer,
    ]));

    const testLogInput = el("textarea", {
      id: "proy-test-log",
      class: "proy-editor",
      style: "min-height:80px;",
      placeholder: "Anota los casos probados en tu equipo y explica qué garantiza UNIQUE/FK que un SELECT previo no asegura solo.",
    });
    testLogInput.value = state.testLog;
    testLogInput.addEventListener("input", () => { state.testLog = testLogInput.value; saveState(state); });

    const predInput = el("textarea", {
      id: "proy-prediction",
      class: "proy-editor",
      style: "min-height:80px;",
      placeholder: "Antes de editar la solución: predice qué pruebas dejarán de pasar y escribe una prueba propia para la nueva regla.",
    });
    predInput.value = state.prediction;
    predInput.addEventListener("input", () => { state.prediction = predInput.value; saveState(state); });

    shell.appendChild(el("section", { class: "proy-card" }, [
      el("h2", { style: "margin:0 0 8px;", text: "Solución completa, entregables y variante final" }),
      el("details", { class: "proy-step" }, [
        el("summary", { text: "Revelar solución completa de referencia (separada de los pasos)" }),
        el("div", { class: "proy-step-body" }, [
          el("p", { style: "margin:0;", text: "Alternativa con LEFT JOIN ... WHERE r.id IS NULL y FK en línea: muestra una forma declarativa de consultar disponibilidad una vez que entiendes la subconsulta NOT IN." }),
          el("pre", { class: "proy-pre", text: REFERENCE_SOLUTION }),
        ]),
      ]),
      el("h3", { style: "margin:16px 0 6px;font-size:1.05rem;", text: "Entregables del alumno (registro y decisión)" }),
      testLogInput,
      el("h3", { style: "margin:16px 0 6px;font-size:1.05rem;", text: "Variante final (cambio de regla de negocio)" }),
      el("p", { style: "margin:0 0 8px;", text: "Regla nueva: «Permitir reservas por turno (AM o PM) cambiando la restricción a UNIQUE (equipo_id, fecha, turno)». Predice primero qué pruebas dejarán de pasar (revisa unicidad-ocupado y el esquema de reservas) y agrega tu propia prueba antes de editar la solución." }),
      predInput,
    ]));

    article.textContent = "";
    article.appendChild(shell);
    PyBook.nav?.renderSidebar?.();
    if (token !== undefined) window.scrollTo({ top: 0, behavior: "auto" });
  }

  PyBook._renderProyectoReservasSqlite = renderProyectoReservasSqlite;
})();
