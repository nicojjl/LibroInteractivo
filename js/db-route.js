/* Enrutador, laboratorio SQLite/WASM y evaluador del curso "Bases de datos y diseño de datos".
 * Carga diferida de catálogo, módulos, escenarios, exámenes y Web Worker Pyodide/sqlite3.
 * Estado aislado en pybook_db_lab_v1 y progreso en pybook_db_progress_v1.
 */
(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const PROGRESS_KEY = "pybook_db_progress_v1";
  const LAB_KEY = "pybook_db_lab_v1";
  const WELCOME_ID = "db-bienvenida";
  const LAB_ID = "db-laboratorio";
  const LABS_GUIDE_ID = "db-laboratorios";
  const FINAL_EXAM_ID = "db-examen-final";
  const MAX_ROWS = 200;
  const DEFAULT_TIMEOUT_MS = 15000;

  const moduleCache = new Map();
  let scenariosCache = null;
  let examsCache = null;
  let activeUnmount = null;

  // --- Worker manager with cancel + timeout + clean restart ---
  let worker = null;
  let reqSeq = 0;
  const pending = new Map();

  function getWorker() {
    if (!worker) {
      worker = new Worker("js/db-sqlite-worker.js");
      worker.onmessage = (ev) => {
        const msg = ev.data || {};
        const entry = pending.get(msg.id);
        if (!entry) return;
        pending.delete(msg.id);
        clearTimeout(entry.timer);
        if (msg.ok) entry.resolve(msg.data);
        else entry.reject(new Error(msg.error || "Error del worker SQLite."));
      };
      worker.onerror = (err) => {
        const error = new Error(err?.message || "Fallo en el worker SQLite.");
        for (const [, entry] of pending) {
          clearTimeout(entry.timer);
          entry.reject(error);
        }
        pending.clear();
        resetWorkerInstance();
      };
    }
    return worker;
  }

  function resetWorkerInstance() {
    if (worker) {
      try { worker.terminate(); } catch {}
      worker = null;
    }
  }

  function cancelPending(reason = "Consulta cancelada por el usuario.") {
    for (const [, entry] of pending) {
      clearTimeout(entry.timer);
      entry.reject(new Error(reason));
    }
    pending.clear();
    resetWorkerInstance();
  }

  function callWorker(payload, timeoutMs) {
    const ms = Number(timeoutMs || window.__DB_SQL_TIMEOUT_MS || DEFAULT_TIMEOUT_MS);
    const w = getWorker();
    const id = ++reqSeq;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        if (!pending.has(id)) return;
        pending.delete(id);
        resetWorkerInstance();
        reject(new Error(`Tiempo límite excedido (${Math.round(ms / 1000)} s). Se reinició el motor SQLite.`));
      }, ms);
      pending.set(id, { resolve, reject, timer });
      w.postMessage({ ...payload, id });
    });
  }

  // --- Storage helpers (strictly isolated) ---
  function getDoneSet() {
    const raw = PyBook.storage?.get(PROGRESS_KEY, []);
    return new Set(Array.isArray(raw) ? raw : []);
  }
  function saveDoneSet(set) {
    PyBook.storage?.set(PROGRESS_KEY, [...set]);
  }
  function getLabState() {
    const raw = PyBook.storage?.get(LAB_KEY, null);
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      return {
        scenarioId: typeof raw.scenarioId === "string" ? raw.scenarioId : "taller-base",
        drafts: raw.drafts && typeof raw.drafts === "object" ? raw.drafts : {},
        history: raw.history && typeof raw.history === "object" ? raw.history : {},
        examResults: raw.examResults && typeof raw.examResults === "object" ? raw.examResults : {},
        examDrafts: raw.examDrafts && typeof raw.examDrafts === "object" ? raw.examDrafts : {},
        practiceDrafts: raw.practiceDrafts && typeof raw.practiceDrafts === "object" ? raw.practiceDrafts : {},
      };
    }
    return { scenarioId: "taller-base", drafts: {}, history: {}, examResults: {}, examDrafts: {}, practiceDrafts: {} };
  }
  function saveLabState(state) {
    PyBook.storage?.set(LAB_KEY, state);
  }

  function loadCss(rel) {
    return new Promise((resolve) => {
      if (document.querySelector(`link[data-db-css="${rel}"]`)) return resolve();
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = rel;
      l.dataset.dbCss = rel;
      l.onload = resolve;
      l.onerror = resolve;
      document.head.appendChild(l);
    });
  }

  async function ensureDbCatalog() {
    const ctx = PyBook._ctx;
    if (ctx?.dbCatalog) return ctx.dbCatalog;
    const res = await fetch("db/data/catalog.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar db/data/catalog.json`);
    const catalog = await res.json();
    if (ctx) {
      ctx.dbCatalog = catalog;
      ctx.dbLessons = (catalog.modules || []).flatMap((m) => m.lessons || []);
    }
    return catalog;
  }

  async function ensureModuleData(mod) {
    if (moduleCache.has(mod.id)) return moduleCache.get(mod.id);
    const res = await fetch(mod.dataFile);
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ${mod.dataFile}`);
    const data = await res.json();
    moduleCache.set(mod.id, data);
    return data;
  }

  async function ensureScenarios() {
    if (scenariosCache) return scenariosCache;
    const res = await fetch("db/data/scenarios.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar db/data/scenarios.json`);
    scenariosCache = await res.json();
    return scenariosCache;
  }

  async function ensureExams() {
    if (examsCache) return examsCache;
    const res = await fetch("db/data/exams.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar db/data/exams.json`);
    examsCache = await res.json();
    return examsCache;
  }

  function clearActive() {
    if (typeof activeUnmount === "function") {
      activeUnmount();
      activeUnmount = null;
    }
  }

  function setPrevNext(prev, next) {
    const els = PyBook._ctx?.els;
    if (!els) return;
    if (els.prevLink) {
      els.prevLink.href = prev ? `#${prev.id}` : "#";
      els.prevLink.classList.toggle("hidden", !prev);
    }
    if (els.nextLink) {
      els.nextLink.href = next ? `#${next.id}` : "#";
      els.nextLink.classList.toggle("hidden", !next);
    }
    const prevT = els.prevLink?.querySelector(".page-nav-title");
    const nextT = els.nextLink?.querySelector(".page-nav-title");
    if (prevT) prevT.textContent = prev ? prev.title : "";
    if (nextT) nextT.textContent = next ? next.title : "";
  }

  function setTopbar(title) {
    const t = document.getElementById("chapter-title-topbar") || PyBook._ctx?.els?.topbarTitle;
    if (t) t.textContent = title;
    document.title = `${title} · LibroInteractivo`;
  }

  function updateSidebarStats(catalog) {
    const lessons = (catalog?.modules || []).flatMap((m) => m.lessons || []);
    const total = lessons.length || 20;
    const done = getDoneSet();
    const count = lessons.filter((l) => done.has(l.id)).length;
    const sum = document.getElementById("db-progress-summary");
    const bar = document.getElementById("db-progress-bar");
    if (sum) sum.textContent = `Bases de datos: ${count}/${total}`;
    if (bar) bar.style.width = `${total ? Math.round((count * 100) / total) : 0}%`;
  }

  function flatRoutes(catalog) {
    const list = [];
    for (const mod of catalog?.modules || []) {
      for (const l of mod.lessons || []) {
        list.push({ kind: "lesson", id: l.id, title: `${l.code} · ${l.title}`, mod });
      }
      if (mod.examId) list.push({ kind: "exam", id: mod.examId, title: `Examen ${mod.code}`, mod });
    }
    list.push({ kind: "final", id: FINAL_EXAM_ID, title: "Examen final SQL" });
    return list;
  }

  function isMutatingSql(sql) {
    return /^\s*(insert|update|delete|create|alter|drop|replace|begin|commit|rollback|pragma)\b/i.test(sql || "");
  }

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") node.className = v;
      else if (k === "text") node.textContent = v;
      else if (k.startsWith("on") && typeof v === "function") node.addEventListener(k.slice(2), v);
      else if (v !== null && v !== undefined && v !== false) node.setAttribute(k, v === true ? "" : String(v));
    }
    for (const ch of children) {
      if (ch === null || ch === undefined || ch === false) continue;
      node.appendChild(typeof ch === "string" ? document.createTextNode(ch) : ch);
    }
    return node;
  }

  function renderResultsTable(container, res) {
    container.textContent = "";
    if (!res.ok) return;
    if (!res.columns || !res.columns.length) {
      const msg = res.rowsAffected > 0
        ? `Sentencia aplicada (${res.rowsAffected} fila(s) afectada(s), ${res.elapsedMs} ms).`
        : `Sentencia ejecutada (${res.elapsedMs} ms).${res.inTransaction ? " Transacción abierta (BEGIN activo)." : ""}`;
      container.appendChild(el("p", { class: "db-status is-ok", text: msg }));
      return;
    }
    const wrap = el("div", { class: "db-table-wrap" });
    const table = el("table", { class: "db-table" });
    const thead = el("thead");
    const hr = el("tr");
    for (const c of res.columns) hr.appendChild(el("th", { text: c }));
    thead.appendChild(hr);
    table.appendChild(thead);
    const tbody = el("tbody");
    if (!res.rows.length) {
      const tr = el("tr");
      tr.appendChild(el("td", { colspan: String(res.columns.length), text: "(0 filas devueltas)" }));
      tbody.appendChild(tr);
    } else {
      for (const r of res.rows) {
        const tr = el("tr");
        for (const v of r) {
          tr.appendChild(el("td", { text: v === null ? "NULL" : String(v) }));
        }
        tbody.appendChild(tr);
      }
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    container.appendChild(wrap);
    if (res.truncated) {
      container.appendChild(el("p", {
        class: "db-status is-error-syntax",
        text: `Resultado truncado a ${MAX_ROWS} filas para proteger el navegador. Añade WHERE o LIMIT.`,
      }));
    }
  }

  function renderSchemaInspector(container, schema) {
    container.textContent = "";
    if (!Array.isArray(schema) || !schema.length) return;
    const details = el("details", { class: "db-schema-details" });
    details.appendChild(el("summary", { text: `Esquema actual (${schema.length} tablas)` }));
    const grid = el("div", { class: "db-schema-list" });
    for (const t of schema) {
      const box = el("div", { class: "db-schema-box" });
      box.appendChild(el("strong", { text: `${t.name} (${t.rowCount} filas)` }));
      const ul = el("div");
      for (const c of t.columns) {
        const flags = [c.pk ? "PK" : "", c.notnull ? "NOT NULL" : ""].filter(Boolean).join(" ");
        ul.appendChild(el("div", { text: `• ${c.name}: ${c.type || "ANY"}${flags ? ` [${flags}]` : ""}` }));
      }
      for (const fk of t.foreignKeys || []) {
        ul.appendChild(el("div", { text: `↳ FK ${fk.from} → ${fk.table}.${fk.to}` }));
      }
      box.appendChild(ul);
      grid.appendChild(box);
    }
    details.appendChild(grid);
    container.appendChild(details);
  }

  // --- SVG Diagram helper (structured, theme-aware, readable at 390 px) ---
  function renderDiagramFigure(diag) {
    if (!diag) return null;
    const { html } = PyBook;
    const fig = el("figure", { class: "db-figure" });
    if (diag.type === "er-taller") {
      PyBook.setSafeHtml(fig, html`
        <svg viewBox="0 0 680 230" role="img" aria-label="${diag.alt || "Diagrama entidad-relación del Taller Nexo"}">
          <defs><style>.dbe-box{fill:var(--bg);stroke:var(--accent);stroke-width:1.6}.dbe-h{fill:var(--callout-bg);stroke:var(--accent);stroke-width:1.2}.dbe-t{fill:var(--fg);font:12px ui-monospace,monospace}.dbe-b{fill:var(--fg);font:700 12px system-ui,sans-serif}.dbe-l{stroke:var(--fg-muted);stroke-width:1.5;fill:none}.dbe-c{fill:var(--accent);font:700 11px system-ui,sans-serif}</style></defs>
          <path d="M165 65 H240 M400 65 H475 M320 110 V140 M165 180 H240" class="dbe-l"/>
          <text x="195" y="57" class="dbe-c">1 : N</text><text x="430" y="57" class="dbe-c">1 : N</text>
          <text x="328" y="130" class="dbe-c">1 : N</text><text x="195" y="172" class="dbe-c">1 : N</text>
          <rect x="15" y="25" width="150" height="80" rx="6" class="dbe-box"/><rect x="15" y="25" width="150" height="24" rx="6" class="dbe-h"/>
          <text x="90" y="42" text-anchor="middle" class="dbe-b">categorias</text>
          <text x="25" y="68" class="dbe-t">PK id</text><text x="25" y="88" class="dbe-t">nombre UNIQUE</text>
          <rect x="240" y="20" width="160" height="90" rx="6" class="dbe-box"/><rect x="240" y="20" width="160" height="24" rx="6" class="dbe-h"/>
          <text x="320" y="37" text-anchor="middle" class="dbe-b">productos</text>
          <text x="250" y="62" class="dbe-t">PK id · sku UNIQUE</text><text x="250" y="80" class="dbe-t">FK categoria_id</text><text x="250" y="98" class="dbe-t">FK proveedor_id</text>
          <rect x="475" y="25" width="190" height="80" rx="6" class="dbe-box"/><rect x="475" y="25" width="190" height="24" rx="6" class="dbe-h"/>
          <text x="570" y="42" text-anchor="middle" class="dbe-b">proveedores</text>
          <text x="485" y="68" class="dbe-t">PK id</text><text x="485" y="88" class="dbe-t">nombre · correo</text>
          <rect x="15" y="140" width="150" height="75" rx="6" class="dbe-box"/><rect x="15" y="140" width="150" height="24" rx="6" class="dbe-h"/>
          <text x="90" y="157" text-anchor="middle" class="dbe-b">ordenes</text>
          <text x="25" y="182" class="dbe-t">PK id · codigo</text><text x="25" y="200" class="dbe-t">estado CHECK</text>
          <rect x="240" y="140" width="190" height="75" rx="6" class="dbe-box"/><rect x="240" y="140" width="190" height="24" rx="6" class="dbe-h"/>
          <text x="335" y="157" text-anchor="middle" class="dbe-b">movimientos</text>
          <text x="250" y="182" class="dbe-t">PK id · FK producto_id</text><text x="250" y="200" class="dbe-t">FK orden_id? · tipo</text>
        </svg>
        <figcaption>${diag.caption || ""}</figcaption>
      `);
      return fig;
    }
    if (diag.type === "flow" && Array.isArray(diag.steps)) {
      const n = diag.steps.length;
      const w = 660;
      const gap = 14;
      const bw = Math.floor((w - 20 - gap * (n - 1)) / n);
      const boxes = diag.steps.map((s, i) => {
        const x = 10 + i * (bw + gap);
        return html`
          <rect x="${x}" y="18" width="${bw}" height="68" rx="8" fill="var(--bg)" stroke="var(--accent)" stroke-width="1.5"/>
          <text x="${x + bw / 2}" y="44" text-anchor="middle" fill="var(--fg)" font-size="12" font-weight="700">${s.title}</text>
          <text x="${x + bw / 2}" y="66" text-anchor="middle" fill="var(--fg-muted)" font-size="10.5">${s.detail}</text>
          ${i < n - 1 ? html`<path d="M${x + bw + 2} 52 L${x + bw + gap - 2} 52" stroke="var(--accent)" stroke-width="2" marker-end="url(#db-arr)"/>` : ""}
        `;
      });
      PyBook.setSafeHtml(fig, html`
        <svg viewBox="0 0 ${w} 102" role="img" aria-label="${diag.alt || "Diagrama de flujo SQL"}">
          <defs><marker id="db-arr" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="var(--accent)"/></marker></defs>
          ${boxes}
        </svg>
        <figcaption>${diag.caption || ""}</figcaption>
      `);
      return fig;
    }
    return null;
  }

  function renderOutline(catalog) {
    const { html, raw } = PyBook;
    if (!catalog?.modules) return raw("");
    const done = getDoneSet();
    const cur = PyBook._ctx?.currentChapterId;
    const examResults = getLabState().examResults;
    const welcomeRow = html`<li class="nav-chapter-row ${cur === WELCOME_ID ? "active" : ""}"><div class="nav-row"><a href="#${WELCOME_ID}" class="nav-label" data-id="${WELCOME_ID}">Inicio y proyecto Taller Nexo</a></div></li>`;
    const mods = catalog.modules.map((mod) => {
      const lessons = (mod.lessons || []).map((l) => html`<li class="nav-chapter-row ${cur === l.id ? "active" : ""} ${done.has(l.id) ? "done" : ""}"><div class="nav-row"><a href="#${l.id}" class="nav-label" data-id="${l.id}">${l.code} · ${l.title}</a></div></li>`);
      const examPassed = examResults[mod.examId]?.passed;
      const examRow = mod.examId
        ? html`<li class="nav-chapter-row ${cur === mod.examId ? "active" : ""} ${examPassed ? "done" : ""}"><div class="nav-row"><a href="#${mod.examId}" class="nav-label" data-id="${mod.examId}">Examen ${mod.code}${examPassed ? " ✓" : ""}</a></div></li>`
        : "";
      return html`<li class="nav-group is-expanded" data-node-id="db-group-${mod.id}"><div class="nav-row is-module"><span class="nav-label"><strong>${mod.code} · ${mod.title}</strong></span></div><ul class="nav-list nav-children">${lessons}${examRow}</ul></li>`;
    });
    const finalPassed = examResults[FINAL_EXAM_ID]?.passed;
    const finalRow = html`<li class="nav-chapter-row ${cur === FINAL_EXAM_ID ? "active" : ""} ${finalPassed ? "done" : ""}"><div class="nav-row"><a href="#${FINAL_EXAM_ID}" class="nav-label" data-id="${FINAL_EXAM_ID}">Examen final SQL${finalPassed ? " ✓" : ""}</a></div></li>`;
    const labsRow = html`<li class="nav-chapter-row ${cur === LABS_GUIDE_ID ? "active" : ""}"><div class="nav-row"><a href="#${LABS_GUIDE_ID}" class="nav-label" data-id="${LABS_GUIDE_ID}">Laboratorios (2 datasets)</a></div></li>`;
    return html`${welcomeRow}${labsRow}${mods}${finalRow}`;
  }

  function renderWelcome(article, catalog) {
    const done = getDoneSet();
    const lessons = (catalog.modules || []).flatMap((m) => m.lessons || []);
    const count = lessons.filter((l) => done.has(l.id)).length;
    const examResults = getLabState().examResults;
    const examsPassed = (catalog.modules || []).filter((m) => examResults[m.examId]?.passed).length;

    const shell = el("div", { class: "db-course-shell" });
    const hero = el("section", { class: "db-hero" }, [
      el("p", { class: "db-hero-kicker", text: "Curso práctico · Proyecto Taller Nexo" }),
      el("h1", { text: "Bases de datos y diseño de datos" }),
      el("p", { text: "Aprende modelado relacional, consultas SQL, normalización, transacciones ACID, índices y uso seguro desde Python con esquemas pequeños, trazas verificadas y ejercicios con pauta (el laboratorio interactivo en navegador fue retirado; tu progreso e intentos se conservan)." }),
      el("div", { class: "db-hero-actions" }, [
        el("a", { href: `#${catalog.modules[0].lessons[0].id}`, class: "db-btn db-btn-primary", text: "Empezar M01 · C1" }),
        el("a", { href: `#${LABS_GUIDE_ID}`, class: "db-btn", text: "Laboratorios (2 datasets)" }),
        el("a", { href: `#${FINAL_EXAM_ID}`, class: "db-btn", text: "Examen final" }),
      ]),
      el("div", { class: "db-meta-row" }, [
        el("span", { class: "db-pill", text: `${count}/${lessons.length} clases completadas` }),
        el("span", { class: "db-pill", text: `${examsPassed}/${catalog.modules.length} exámenes aprobados` }),
        el("span", { class: "db-pill", text: "PRAGMA foreign_keys = ON" }),
      ]),
    ]);
    shell.appendChild(hero);

    const er = renderDiagramFigure({
      type: "er-taller",
      alt: "Diagrama ER del proyecto Taller Nexo: categorias, productos, proveedores, ordenes y movimientos",
      caption: "Modelo evolutivo «Taller Nexo»: se construye paso a paso de M01 a M10.",
    });
    if (er) shell.appendChild(er);

    const grid = el("div", { class: "db-module-grid" });
    for (const mod of catalog.modules) {
      const mDone = (mod.lessons || []).filter((l) => done.has(l.id)).length;
      const card = el("article", { class: "db-module-card" }, [
        el("h3", { text: `${mod.code} · ${mod.title}` }),
        el("p", { text: mod.summary }),
        el("div", { class: "db-meta-row" }, [
          el("span", { class: "db-pill", text: `${mDone}/${mod.lessons.length} clases` }),
          examResults[mod.examId]?.passed ? el("span", { class: "db-pill", text: "Examen ✓" }) : null,
        ]),
        el("div", { class: "db-module-links" }, [
          ...(mod.lessons || []).map((l) => el("a", { href: `#${l.id}`, text: l.code })),
          el("a", { href: `#${mod.examId}`, text: "Examen" }),
        ]),
      ]);
      grid.appendChild(card);
    }
    shell.appendChild(grid);
    article.textContent = "";
    article.appendChild(shell);
  }

  async function renderLab(article) {
    const data = await ensureScenarios();
    const scenarios = data.scenarios || [];
    const state = getLabState();
    let current = scenarios.find((s) => s.id === state.scenarioId) || scenarios[0];

    const shell = el("div", { class: "db-course-shell" });
    shell.appendChild(el("section", { class: "db-hero" }, [
      el("p", { class: "db-hero-kicker", text: "SQLite real en Web Worker (WASM)" }),
      el("h1", { text: "Laboratorio SQL · Taller Nexo" }),
      el("p", { text: "Ejecuta consultas y transacciones reales con claves foráneas activas, límite de 200 filas, cancelación segura y persistencia aislada en tu navegador (pybook_db_lab_v1)." }),
    ]));

    const lab = el("section", { class: "db-lab", id: "db-sql-lab" });
    const select = el("select", { class: "db-select", id: "db-scenario-select", "aria-label": "Escenario SQL" });
    for (const sc of scenarios) {
      const opt = el("option", { value: sc.id, text: sc.title });
      if (sc.id === current.id) opt.selected = true;
      select.appendChild(opt);
    }
    const toolbar = el("div", { class: "db-lab-toolbar" }, [
      el("div", {}, [el("label", { for: "db-scenario-select", text: "Escenario: " }), select]),
      el("span", { class: "db-pill", id: "db-engine-pill", text: "Motor en espera" }),
    ]);
    lab.appendChild(toolbar);

    const descEl = el("p", { text: current.description, style: "margin:0;font-size:0.88rem;color:var(--fg-muted);" });
    lab.appendChild(descEl);

    const examplesRow = el("div", { class: "db-btn-row", id: "db-example-btns" });
    lab.appendChild(examplesRow);

    const editor = el("textarea", {
      class: "db-sql-editor",
      id: "db-sql-editor",
      spellcheck: "false",
      "aria-label": "Editor SQL",
    });
    editor.value = state.drafts[current.id] ?? current.defaultSql;
    lab.appendChild(editor);

    const runBtn = el("button", { type: "button", class: "db-btn db-btn-primary", id: "db-run-btn", text: "Ejecutar SQL" });
    const cancelBtn = el("button", { type: "button", class: "db-btn", id: "db-cancel-btn", text: "Cancelar", disabled: true });
    const resetBtn = el("button", { type: "button", class: "db-btn", id: "db-reset-btn", text: "Reiniciar escenario" });
    const btnRow = el("div", { class: "db-btn-row" }, [runBtn, cancelBtn, resetBtn]);
    lab.appendChild(btnRow);

    const statusEl = el("div", { class: "db-status", id: "db-lab-status", role: "status", "aria-live": "polite", text: "Listo. Pulsa «Ejecutar SQL» (Ctrl+Enter) para iniciar SQLite/WASM." });
    const resultEl = el("div", { id: "db-lab-result" });
    const schemaEl = el("div", { id: "db-lab-schema" });
    const histWrap = el("details", { class: "db-schema-details" }, [
      el("summary", { text: "Historial guardado en pybook_db_lab_v1" }),
      el("ol", { class: "db-history-list", id: "db-lab-history" }),
    ]);
    lab.append(statusEl, resultEl, schemaEl, histWrap);
    shell.appendChild(lab);

    article.textContent = "";
    article.appendChild(shell);

    const enginePill = lab.querySelector("#db-engine-pill");
    const histList = lab.querySelector("#db-lab-history");
    let busy = false;
    let sessionOpened = new Set();

    function renderExamples() {
      examplesRow.textContent = "";
      for (const ex of current.examples || []) {
        examplesRow.appendChild(el("button", {
          type: "button",
          class: "db-btn",
          text: ex.label,
          onclick: () => {
            editor.value = ex.sql;
            const st = getLabState();
            st.drafts[current.id] = ex.sql;
            saveLabState(st);
            editor.focus();
          },
        }));
      }
    }

    function renderHistory() {
      const st = getLabState();
      const items = st.history[current.id] || [];
      histList.textContent = "";
      if (!items.length) {
        histList.appendChild(el("li", { text: "Sin sentencias registradas en este escenario." }));
        return;
      }
      for (const item of items.slice(-10).reverse()) {
        histList.appendChild(el("li", { text: item.replace(/\s+/g, " ").slice(0, 120) }));
      }
    }

    async function ensureSession() {
      if (sessionOpened.has(current.id)) return;
      const st = getLabState();
      const replay = (st.history[current.id] || []).filter(isMutatingSql);
      const dataOpen = await callWorker({
        type: "open",
        sessionId: current.id,
        setupSql: current.setupSql,
        replay,
      });
      sessionOpened.add(current.id);
      enginePill.textContent = `SQLite ${dataOpen.sqliteVersion} · WASM`;
      renderSchemaInspector(schemaEl, dataOpen.schema);
    }

    async function runSql() {
      if (busy) return;
      const sql = editor.value.trim();
      const st = getLabState();
      st.drafts[current.id] = editor.value;
      saveLabState(st);

      busy = true;
      runBtn.disabled = true;
      cancelBtn.disabled = false;
      statusEl.className = "db-status";
      statusEl.textContent = sessionOpened.has(current.id) ? "Ejecutando en SQLite/WASM…" : "Cargando SQLite/WASM (primera ejecución)…";
      resultEl.textContent = "";
      try {
        await ensureSession();
        const res = await callWorker({
          type: "exec",
          sessionId: current.id,
          setupSql: current.setupSql,
          sql,
          maxRows: MAX_ROWS,
        });
        renderSchemaInspector(schemaEl, res.schema);
        if (!res.ok) {
          const label = res.errorKind === "constraint"
            ? "Violación de restricción (IntegrityError)"
            : res.errorKind === "syntax"
              ? "Error de sintaxis o consulta (OperationalError)"
              : `Error (${res.errorType})`;
          statusEl.className = `db-status ${res.errorKind === "constraint" ? "is-error-constraint" : "is-error-syntax"}`;
          statusEl.textContent = `${label}: ${res.error}`;
        } else {
          statusEl.className = "db-status is-ok";
          statusEl.textContent = res.columns?.length
            ? `OK · ${res.rows.length}${res.truncated ? "+" : ""} fila(s) en ${res.elapsedMs} ms${res.inTransaction ? " · Transacción abierta" : ""}.`
            : `OK · Ejecutado en ${res.elapsedMs} ms${res.inTransaction ? " · Transacción abierta" : ""}.`;
          renderResultsTable(resultEl, res);
          const nextSt = getLabState();
          const list = nextSt.history[current.id] || [];
          list.push(sql);
          nextSt.history[current.id] = list.slice(-40);
          saveLabState(nextSt);
          renderHistory();
        }
      } catch (err) {
        statusEl.className = "db-status is-error-syntax";
        statusEl.textContent = err?.message || String(err);
        sessionOpened.clear();
      } finally {
        busy = false;
        runBtn.disabled = false;
        cancelBtn.disabled = true;
      }
    }

    runBtn.addEventListener("click", runSql);
    cancelBtn.addEventListener("click", () => {
      cancelPending("Ejecución cancelada. Worker SQLite reiniciado.");
      sessionOpened.clear();
      statusEl.className = "db-status is-error-syntax";
      statusEl.textContent = "Ejecución cancelada. Worker SQLite reiniciado.";
      busy = false;
      runBtn.disabled = false;
      cancelBtn.disabled = true;
    });
    resetBtn.addEventListener("click", async () => {
      if (busy) cancelPending();
      const st = getLabState();
      st.history[current.id] = [];
      st.drafts[current.id] = current.defaultSql;
      saveLabState(st);
      editor.value = current.defaultSql;
      resultEl.textContent = "";
      renderHistory();
      try {
        if (sessionOpened.has(current.id)) {
          const r = await callWorker({ type: "reset", sessionId: current.id, setupSql: current.setupSql });
          renderSchemaInspector(schemaEl, r.schema);
        }
        statusEl.className = "db-status is-ok";
        statusEl.textContent = "Escenario restaurado a su estado inicial.";
      } catch (err) {
        sessionOpened.clear();
        statusEl.className = "db-status";
        statusEl.textContent = "Historial limpiado; se reiniciará el escenario al ejecutar.";
      }
    });
    editor.addEventListener("input", () => {
      const st = getLabState();
      st.drafts[current.id] = editor.value;
      saveLabState(st);
    });
    editor.addEventListener("keydown", (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") {
        ev.preventDefault();
        runSql();
      }
    });
    select.addEventListener("change", () => {
      current = scenarios.find((s) => s.id === select.value) || scenarios[0];
      const st = getLabState();
      st.scenarioId = current.id;
      saveLabState(st);
      descEl.textContent = current.description;
      editor.value = st.drafts[current.id] ?? current.defaultSql;
      resultEl.textContent = "";
      schemaEl.textContent = "";
      statusEl.className = "db-status";
      statusEl.textContent = "Escenario cambiado. Pulsa «Ejecutar SQL» para consultar.";
      renderExamples();
      renderHistory();
    });

    renderExamples();
    renderHistory();

    activeUnmount = () => {
      if (busy) cancelPending("Se cerró el laboratorio.");
    };
  }

  function renderLesson(article, mod, lesson, prev, next) {
    const shell = el("div", { class: "db-course-shell" });
    const head = el("header", { class: "db-lesson-header" }, [
      el("div", { class: "db-lesson-meta" }, [
        el("span", { class: "db-pill", text: `${mod.code} · ${mod.title}` }),
        el("span", { class: "db-pill", text: lesson.code }),
      ]),
      el("h1", { text: lesson.title }),
      el("p", { style: "margin:0;color:var(--fg-muted);", text: lesson.objective || "" }),
    ]);
    shell.appendChild(head);

    for (const sec of lesson.sections || []) {
      const sEl = el("section", { class: "db-section" }, [el("h2", { text: sec.heading })]);
      for (const p of sec.paragraphs || []) sEl.appendChild(el("p", { text: p, style: "margin:0;" }));
      if (sec.callout) sEl.appendChild(el("div", { class: "db-callout", text: sec.callout }));
      if (sec.code) {
        sEl.appendChild(el("pre", { class: "db-code-block", text: sec.code }));
        if (sec.tryInLab) {
          const statusNote = el("span", { class: "db-muted", role: "status", "aria-live": "polite" });
          sEl.appendChild(el("div", { class: "db-btn-row" }, [
            el("button", {
              type: "button",
              class: "db-btn",
              text: "Copiar consulta (práctica local)",
              onclick: async () => {
                try {
                  await navigator.clipboard?.writeText(sec.code);
                  statusNote.textContent = "Consulta copiada para ejecutarla en SQLite local o comparar con la pauta.";
                } catch {
                  statusNote.textContent = "Selecciona y copia el bloque SQL de arriba para probarlo en tu SQLite local.";
                }
              },
            }),
            statusNote,
          ]));
        }
      }
      if (sec.table && Array.isArray(sec.table.headers)) {
        const wrap = el("div", { class: "db-table-wrap" });
        const tbl = el("table", { class: "db-table" });
        const trH = el("tr");
        for (const h of sec.table.headers) trH.appendChild(el("th", { text: h }));
        tbl.appendChild(el("thead", {}, [trH]));
        const tb = el("tbody");
        for (const row of sec.table.rows || []) {
          const tr = el("tr");
          for (const cell of row) tr.appendChild(el("td", { text: cell }));
          tb.appendChild(tr);
        }
        tbl.appendChild(tb);
        wrap.appendChild(tbl);
        sEl.appendChild(wrap);
      }
      if (sec.diagram) {
        const fig = renderDiagramFigure(sec.diagram);
        if (fig) sEl.appendChild(fig);
      }
      shell.appendChild(sEl);
    }

    if (lesson.quiz?.length) {
      const dbSt = getLabState();
      dbSt.practiceDrafts = dbSt.practiceDrafts && typeof dbSt.practiceDrafts === "object" ? dbSt.practiceDrafts : {};
      const curDraft = dbSt.practiceDrafts[lesson.id];
      const practiceSeed = curDraft && typeof curDraft.seed === "string" && curDraft.seed
        ? curDraft.seed
        : ((typeof crypto !== "undefined" && crypto.getRandomValues) ? String(crypto.getRandomValues(new Uint32Array(1))[0]) : `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`);
      const practiceAnswers = curDraft?.answers && typeof curDraft.answers === "object" ? { ...curDraft.answers } : {};
      if (!curDraft?.seed) {
        dbSt.practiceDrafts[lesson.id] = { seed: practiceSeed, answers: practiceAnswers };
        saveLabState(dbSt);
      }

      const qSec = el("section", { class: "db-section" }, [el("h2", { text: "Comprobación rápida" })]);
      for (const [qi, q] of lesson.quiz.entries()) {
        const qKey = q.id || String(qi);
        const card = el("div", { class: "db-quiz-card", "data-db-quiz": `${lesson.id}-${qi}` });
        card.appendChild(el("p", { style: "margin:0;font-weight:600;", text: `${qi + 1}. ${q.prompt}` }));
        const optsWrap = el("div", { class: "db-quiz-options" });
        const fb = el("div", { class: "db-feedback", hidden: true });
        const orderedOpts = PyBook.shuffleOptionsSeeded
          ? PyBook.shuffleOptionsSeeded(q.options, `${lesson.id}:${qKey}:${practiceSeed}`)
          : q.options;
        const savedOptId = practiceAnswers[qKey];
        for (const opt of orderedOpts) {
          const isPicked = savedOptId === opt.id;
          const okInit = opt.id === q.answer;
          const btn = el("button", {
            type: "button",
            class: `db-quiz-opt${isPicked ? (okInit ? " is-correct" : " is-wrong") : ""}`,
            "data-opt-id": opt.id,
            "aria-pressed": String(isPicked),
            text: opt.text,
            onclick: () => {
              optsWrap.querySelectorAll(".db-quiz-opt").forEach((b) => {
                b.classList.remove("is-selected", "is-correct", "is-wrong");
                b.setAttribute("aria-pressed", "false");
              });
              const ok = opt.id === q.answer;
              btn.classList.add(ok ? "is-correct" : "is-wrong");
              btn.setAttribute("aria-pressed", "true");
              fb.hidden = false;
              fb.textContent = `${ok ? "✓ Correcto. " : "✗ Revisa esto. "}${opt.feedback || q.explanation || ""}`;
              practiceAnswers[qKey] = opt.id;
              const nextSt = getLabState();
              nextSt.practiceDrafts = nextSt.practiceDrafts && typeof nextSt.practiceDrafts === "object" ? nextSt.practiceDrafts : {};
              nextSt.practiceDrafts[lesson.id] = { seed: practiceSeed, answers: { ...practiceAnswers } };
              saveLabState(nextSt);
            },
          });
          if (isPicked) {
            fb.hidden = false;
            fb.textContent = `${okInit ? "✓ Correcto. " : "✗ Revisa esto. "}${opt.feedback || q.explanation || ""}`;
          }
          optsWrap.appendChild(btn);
        }
        card.append(optsWrap, fb);
        qSec.appendChild(card);
      }
      shell.appendChild(qSec);
    }

    const doneSet = getDoneSet();
    const foot = el("div", { class: "db-nav-footer" }, [
      prev ? el("a", { href: `#${prev.id}`, text: `← ${prev.title}` }) : el("a", { href: `#${WELCOME_ID}`, text: "← Portada BD" }),
      el("button", {
        type: "button",
        class: "db-btn db-btn-primary",
        text: doneSet.has(lesson.id) ? "Completada ✓ (desmarcar)" : "Marcar clase como completada",
        onclick: () => {
          PyBook._toggleDbComplete();
          renderLesson(article, mod, lesson, prev, next);
        },
      }),
      next ? el("a", { href: `#${next.id}`, text: `${next.title} →` }) : el("a", { href: `#${FINAL_EXAM_ID}`, text: "Examen final →" }),
    ]);
    shell.appendChild(foot);
    article.textContent = "";
    article.appendChild(shell);

    const recMap = {
      "db-m04-l1": "rec-join-null",
      "db-m05-l2": "rec-agregados-1n",
      "db-m08-l1": "rec-transaccion-stock",
    };
    if (recMap[lesson.id]) {
      mountRecoveredExercise(shell, recMap[lesson.id]);
    }
  }

  let recoveredCache = null;
  async function mountRecoveredExercise(shell, exId) {
    shell.querySelector(`[data-db-offline='${exId}']`)?.remove();
    if (!recoveredCache) {
      try {
        const r = await fetch("db/data/ejercicios-recuperados.json");
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        recoveredCache = await r.json();
      } catch {
        const box = el("section", { class: "db-section", "data-db-offline": exId, role: "alert" }, [
          el("p", { style: "margin:0;", text: "Este ejercicio recuperado aún no está disponible sin conexión. Descarga el paquete offline o conéctate para reintentar." }),
          el("button", { type: "button", class: "db-btn", text: "Reintentar", onclick: () => mountRecoveredExercise(shell, exId) }),
        ]);
        const ft = shell.querySelector(".db-footer") || shell.lastElementChild;
        if (ft && ft.parentNode === shell) shell.insertBefore(box, ft); else shell.appendChild(box);
        return;
      }
    }
    const item = (recoveredCache.exercises || []).find((e) => e.id === exId);
    if (!item) return;

    const sec = el("section", { class: "db-section", "data-db-recovered": exId });
    sec.appendChild(el("h2", { text: `Ejercicio recuperado · ${item.topic}` }));
    sec.appendChild(el("p", {
      style: "margin:0;color:var(--fg-muted);font-size:0.9rem;",
      text: "Modalidad: ejercicio en papel o comprobación con SQLite local (el laboratorio antiguo en navegador permanece archivado).",
    }));
    sec.appendChild(el("p", { style: "margin:0.45rem 0 0;", text: item.prompt }));

    if (item.schemaSql) {
      sec.appendChild(el("h3", { style: "margin:0.75rem 0 0.25rem;font-size:0.98rem;", text: "Esquema" }));
      sec.appendChild(el("pre", { class: "db-code-block", text: item.schemaSql }));
    }

    if (item.datasets?.length) {
      sec.appendChild(el("h3", { style: "margin:0.75rem 0 0.25rem;font-size:0.98rem;", text: "Datasets de prueba" }));
      item.datasets.forEach((ds) => {
        const box = el("div", { style: "margin:0.4rem 0;padding:0.65rem 0.8rem;border:1px solid var(--border);border-radius:8px;background:var(--surface);" });
        box.appendChild(el("strong", { text: ds.name }));
        if (typeof ds.buggyTotal === "number") {
          box.appendChild(el("span", { style: "color:var(--fg-muted);font-size:0.86rem;", text: ` · Total inflado erróneo: ${ds.buggyTotal}` }));
        }
        box.appendChild(el("pre", { class: "db-code-block", style: "margin:0.4rem 0 0;", text: ds.seedSql }));
        sec.appendChild(box);
      });
    }

    if (item.txSteps?.length) {
      sec.appendChild(el("h3", { style: "margin:0.75rem 0 0.25rem;font-size:0.98rem;", text: "Secuencia de transacción" }));
      sec.appendChild(el("pre", { class: "db-code-block", text: item.txSteps.join("\n") }));
    }

    const attempt = el("textarea", {
      class: "db-sql-editor",
      rows: "3",
      placeholder: "Escribe tu consulta SQL o tu predicción antes de abrir la pauta…",
      "aria-label": `Tu intento para ${item.topic}`,
    });
    sec.appendChild(el("label", { style: "display:block;font-weight:600;margin:0.75rem 0 0.25rem;", text: "Tu intento (en papel o borrador aquí):" }));
    sec.appendChild(attempt);

    const localCmd = [
      "sqlite3 :memory:",
      item.schemaSql || "",
      item.datasets?.[0]?.seedSql || "",
      item.txSteps ? item.txSteps.join(" ") : "-- pega aquí tu consulta SELECT",
    ].filter(Boolean).join("\n");
    sec.appendChild(el("details", { class: "db-details", style: "margin-top:0.6rem;" }, [
      el("summary", { text: "Cómo probarlo en papel o con SQLite local" }),
      el("p", { style: "margin:0.4rem 0;", text: "En papel: dibuja cada tabla como filas y aplica paso a paso el JOIN/GROUP BY o el UPDATE antes de comprobar si queda un NULL o si se duplica una fila." }),
      el("p", { style: "margin:0.4rem 0 0.25rem;", text: "En terminal con SQLite local:" }),
      el("pre", { class: "db-code-block", text: localCmd }),
    ]));

    const solChildren = [el("summary", { text: "Ver solución, salida esperada y rúbrica" })];
    if (item.solutionSql) solChildren.push(el("pre", { class: "db-code-block", style: "margin:0.45rem 0;", text: item.solutionSql }));
    if (item.datasets?.length) {
      item.datasets.forEach((ds) => {
        solChildren.push(el("p", { style: "margin:0.25rem 0;font-size:0.9rem;", text: `${ds.name} → ${JSON.stringify(ds.expected)}` }));
      });
    }
    if (item.expectedAfterRollback) {
      solChildren.push(el("p", { style: "margin:0.25rem 0;font-size:0.9rem;", text: `Tras ROLLBACK: ${JSON.stringify(item.expectedAfterRollback)} · Si se hiciera COMMIT válido: ${JSON.stringify(item.expectedAfterCommit)}` }));
    }
    solChildren.push(el("p", { style: "margin:0.4rem 0 0;color:var(--fg-muted);font-size:0.9rem;", text: `Rúbrica: ${item.rubric}` }));
    sec.appendChild(el("details", { class: "db-details", style: "margin-top:0.5rem;" }, solChildren));

    const foot = shell.querySelector(".db-footer") || shell.lastElementChild;
    if (foot && foot.parentNode === shell) shell.insertBefore(sec, foot);
    else shell.appendChild(sec);
  }

  function stripSqlCommentsAndStrings(sql) {
    let out = "";
    let i = 0;
    const s = String(sql || "");
    while (i < s.length) {
      const ch = s[i];
      const next = s[i + 1];
      if (ch === "-" && next === "-") {
        while (i < s.length && s[i] !== "\n") i++;
        out += " ";
      } else if (ch === "/" && next === "*") {
        i += 2;
        while (i < s.length && !(s[i] === "*" && s[i + 1] === "/")) i++;
        i += 2;
        out += " ";
      } else if (ch === "'") {
        i++;
        while (i < s.length) {
          if (s[i] === "'" && s[i + 1] === "'") { i += 2; continue; }
          if (s[i] === "'") { i++; break; }
          i++;
        }
        out += "''";
      } else if (ch === '"') {
        i++;
        while (i < s.length) {
          if (s[i] === '"' && s[i + 1] === '"') { i += 2; continue; }
          if (s[i] === '"') { i++; break; }
          i++;
        }
        out += '""';
      } else {
        out += ch;
        i++;
      }
    }
    return out;
  }

  function hasWrappingTransaction(sql) {
    const cleaned = stripSqlCommentsAndStrings(sql);
    const stmts = cleaned.split(";").map((part) => part.replace(/\s+/g, " ").trim()).filter(Boolean);
    const isBegin = (st) => /^BEGIN(?:\s+(?:DEFERRED|IMMEDIATE|EXCLUSIVE))?(?:\s+TRANSACTION)?$/i.test(st);
    const isCommit = (st) => /^(?:COMMIT|END)(?:\s+TRANSACTION)?$/i.test(st);
    const isRollback = (st) => /^ROLLBACK(?:\s+TRANSACTION)?$/i.test(st);
    const isUpdate = (st) => /^UPDATE\b/i.test(st);
    const updateIdxs = stmts.map((st, idx) => (isUpdate(st) ? idx : -1)).filter((idx) => idx >= 0);
    if (!updateIdxs.length) return false;
    let openBegin = -1;
    const txRanges = [];
    for (let i = 0; i < stmts.length; i++) {
      if (isBegin(stmts[i])) openBegin = i;
      else if (isRollback(stmts[i])) openBegin = -1;
      else if (isCommit(stmts[i]) && openBegin >= 0) {
        txRanges.push([openBegin, i]);
        openBegin = -1;
      }
    }
    return txRanges.some(([b, c]) => updateIdxs.every((u) => u > b && u < c));
  }

  function hasExplicitRollback(sql) {
    const cleaned = stripSqlCommentsAndStrings(sql);
    const stmts = cleaned.split(";").map((part) => part.replace(/\s+/g, " ").trim()).filter(Boolean);
    const isBegin = (st) => /^BEGIN(?:\s+(?:DEFERRED|IMMEDIATE|EXCLUSIVE))?(?:\s+TRANSACTION)?$/i.test(st);
    const isCommit = (st) => /^(?:COMMIT|END)(?:\s+TRANSACTION)?$/i.test(st);
    const isRollback = (st) => /^ROLLBACK(?:\s+TRANSACTION)?$/i.test(st);
    let openBegin = -1;
    for (let i = 0; i < stmts.length; i++) {
      if (isBegin(stmts[i])) openBegin = i;
      else if (isRollback(stmts[i]) && openBegin >= 0) return true;
      else if (isCommit(stmts[i])) openBegin = -1;
    }
    return false;
  }

  async function renderExam(article, examId, catalog) {
    const examsData = await ensureExams();
    const exam = (examsData.exams || []).find((e) => e.id === examId);
    if (!exam) {
      article.textContent = "No se encontró este examen.";
      return;
    }
    const st = getLabState();
    const prevRes = st.examResults[examId] || { passed: false, taskOk: {} };
    const taskResults = { ...(prevRes.taskOk || {}) };
    const taskScores = {};
    const taskMeta = { ...(prevRes.taskMeta || {}) };
    for (const t of exam.tasks) {
      if (typeof prevRes.taskScores?.[t.id] === "number") taskScores[t.id] = prevRes.taskScores[t.id];
      else if (typeof prevRes.taskOk?.[t.id] === "boolean") taskScores[t.id] = prevRes.taskOk[t.id] ? 100 : 0;
    }
    const isLegacyResult = Object.keys(prevRes.taskOk || {}).length > 0 && !prevRes.taskScores;
    const calcTotal = () => Math.round(exam.tasks.reduce((sum, t) => sum + (taskScores[t.id] ?? 0), 0) / Math.max(1, exam.tasks.length));
    const rub = exam.partialCreditRubric || null;

    const shell = el("div", { class: "db-course-shell" });
    shell.appendChild(el("section", { class: "db-hero" }, [
      el("p", { class: "db-hero-kicker", text: exam.isFinal ? "Evaluación final práctica" : `Examen de módulo · ${exam.moduleCode}` }),
      el("h1", { text: exam.title }),
      el("p", { text: exam.description }),
      el("div", { class: "db-meta-row" }, [
        el("span", { class: "db-pill", text: "Evaluado en SQLite/WASM con 2 datasets" }),
        el("span", { class: "db-pill", id: "db-exam-score", text: `Puntaje: ${calcTotal()}/100 · ${prevRes.passed ? "Aprobado ✓" : isLegacyResult ? "Registro previo" : "Pendiente"}` }),
      ]),
    ]));

    if (rub || exam.equivalentsAccepted) {
      const rubChildren = [el("h2", { style: "margin:0 0 0.4rem;font-size:1rem;", text: "Rúbrica de crédito parcial y equivalencias" })];
      if (rub) {
        rubChildren.push(el("ul", { style: "margin:0.25rem 0 0.45rem;padding-left:1.25rem;font-size:0.9rem;" }, [
          el("li", { text: rub.full || "100%: cumple todos los criterios en ambos datasets." }),
          el("li", { text: rub.mid || "50%: crédito parcial verificable." }),
          el("li", { text: rub.zero || "0%: no cumple criterios mínimos." }),
        ]));
      }
      if (exam.equivalentsAccepted) {
        rubChildren.push(el("p", { style: "margin:0.25rem 0 0;font-size:0.88rem;color:var(--fg-muted);", text: `Equivalencias aceptadas: ${exam.equivalentsAccepted}` }));
      }
      rubChildren.push(el("p", { style: "margin:0.35rem 0 0;font-size:0.84rem;color:var(--fg-muted);", text: "Nota: el puntaje automático evalúa sintaxis, datasets principal/alternativo, columnas y orden. Los criterios de diseño o intención sin ejecución válida requieren revisión humana según esta pauta." }));
      shell.appendChild(el("section", { class: "db-section", "data-db-rubric-panel": examId }, rubChildren));
    }

    const scorePill = shell.querySelector("#db-exam-score");

    function renderCriteriaList(container, meta, score) {
      container.textContent = "";
      if (!meta || !Array.isArray(meta.criteria) || !meta.criteria.length) {
        if (typeof score === "number") {
          container.appendChild(el("p", { style: "margin:0.25rem 0 0;font-size:0.85rem;color:var(--fg-muted);", text: `Puntaje registrado: ${score}/100${meta?.legacy ? " (resultado previo binario)" : ""}.` }));
        }
        return;
      }
      const ul = el("ul", { style: "margin:0.35rem 0 0;padding-left:1.2rem;font-size:0.86rem;" });
      meta.criteria.forEach((c) => {
        ul.appendChild(el("li", { text: `${c.ok ? "✓" : "✗"} ${c.label}${c.note ? ` — ${c.note}` : ""}` }));
      });
      container.appendChild(ul);
      if (meta.humanReviewNote) {
        container.appendChild(el("p", { style: "margin:0.3rem 0 0;font-size:0.84rem;color:var(--fg-muted);", text: `Pauta de revisión humana: ${meta.humanReviewNote}` }));
      }
    }

    for (const [ti, task] of exam.tasks.entries()) {
      const key = `${examId}:${task.id}`;
      const card = el("section", { class: "db-exam-task", "data-db-task": task.id });
      card.appendChild(el("h2", { style: "margin:0;font-size:1.08rem;", text: `Tarea ${ti + 1} · ${task.title}` }));
      card.appendChild(el("p", { style: "margin:0;", text: task.prompt }));
      if (task.schemaHint) {
        card.appendChild(el("pre", { class: "db-code-block", text: task.schemaHint }));
      }
      const editor = el("textarea", {
        class: "db-sql-editor",
        spellcheck: "false",
        "aria-label": `SQL para ${task.title}`,
      });
      editor.value = st.examDrafts[key] ?? task.starterSql ?? "";
      editor.addEventListener("input", () => {
        const curSt = getLabState();
        curSt.examDrafts[key] = editor.value;
        saveLabState(curSt);
      });

      const initScore = taskScores[task.id];
      const statusText = typeof initScore === "number"
        ? (initScore === 100
          ? `✓ 100/100 · Aprobada en ambos datasets.${isLegacyResult ? " (registro previo)" : ""}`
          : initScore === 50
            ? "◐ 50/100 · Crédito parcial verificable."
            : `✗ 0/100 · Aún no cumple criterios.${isLegacyResult ? " (registro previo)" : ""}`)
        : "Sin evaluar todavía.";
      const status = el("div", {
        class: `db-exam-status ${initScore === 100 ? "is-pass" : initScore === 50 ? "is-partial" : ""}`,
        "data-db-task-score": typeof initScore === "number" ? String(initScore) : "",
        text: statusText,
      });
      const criteriaBox = el("div", { "data-db-task-criteria": task.id });
      renderCriteriaList(criteriaBox, taskMeta[task.id] || (isLegacyResult && typeof initScore === "number" ? { legacy: true } : null), initScore);
      const detail = el("div", { class: "db-status", hidden: !taskMeta[task.id]?.reason, text: taskMeta[task.id]?.reason || "" });
      const checkBtn = el("button", {
        type: "button",
        class: "db-btn db-btn-primary",
        text: "Comprobar consulta",
        onclick: async () => {
          checkBtn.disabled = true;
          detail.hidden = false;
          detail.className = "db-status";
          detail.textContent = "Evaluando contra dataset principal y alternativo…";
          try {
            const sql = editor.value;
            const strict = await callWorker({
              type: "grade",
              setupPrimary: exam.primaryDataset,
              setupAlt: exam.alternateDataset,
              studentSql: sql,
              refSql: task.referenceSql || "",
              orderMatters: Boolean(task.orderMatters),
              checkColumns: Boolean(task.checkColumns),
              expectConstraintError: Boolean(task.expectConstraintError),
            });

            let score = 0;
            let level = "zero";
            let reason = strict.reason || "";
            let criteria = [];
            let humanReviewNote = "";
            const isSyntaxErr = /OperationalError|syntax error|no such table|no such column/i.test(strict.reason || "");

            const needsTx = Boolean(task.requireTransaction || (exam.id === "db-m08-examen" && !task.requireRollback));
            const needsRollback = Boolean(task.requireRollback);
            const hasTx = !needsTx || hasWrappingTransaction(sql);
            const hasRb = !needsRollback || hasExplicitRollback(sql);

            if (!String(sql || "").trim()) {
              score = 0;
              level = "zero";
              reason = "Entrega vacía: escribe una consulta SQL antes de comprobar.";
              criteria = [{ label: "Consulta SQL no vacía", ok: false, note: "Editor vacío" }];
            } else if (strict.ok && hasTx && hasRb) {
              score = 100;
              level = "full";
              criteria = [
                { label: "Sintaxis SQL válida", ok: true },
                { label: task.expectConstraintError ? "Dispara la restricción esperada (IntegrityError)" : "Dataset principal", ok: true },
                { label: task.expectConstraintError ? "Verificado en ambos datasets" : "Dataset alternativo", ok: true },
                { label: task.orderMatters ? "Columnas/alias y orden exigidos" : "Columnas/valores (orden no exigido)", ok: true },
                ...(needsTx ? [{ label: "Transacción explícita BEGIN ... COMMIT envolviendo los UPDATE", ok: true }] : []),
                ...(needsRollback ? [{ label: "Transacción revertida con BEGIN ... ROLLBACK y estado final intacto", ok: true }] : []),
              ];
            } else if (strict.ok && needsRollback && !hasRb) {
              score = 50;
              level = "mid";
              reason = "Crédito parcial (50%): el estado final coincide en ambos datasets, pero falta una secuencia real BEGIN ... ROLLBACK (comentarios o cadenas no cuentan).";
              criteria = [
                { label: "Sintaxis SQL válida", ok: true },
                { label: "Estado final intacto en ambos datasets", ok: true },
                { label: "Secuencia real BEGIN ... ROLLBACK", ok: false, note: "Falta BEGIN o ROLLBACK real" },
              ];
              if (rub?.mid) humanReviewNote = rub.mid;
            } else if (strict.ok && !hasTx) {
              score = 50;
              level = "mid";
              reason = "Crédito parcial (50%): los saldos finales son correctos en ambos datasets, pero falta envolver los dos UPDATE dentro de una transacción real BEGIN ... COMMIT (los comentarios y cadenas de texto no cuentan).";
              criteria = [
                { label: "Sintaxis SQL válida", ok: true },
                { label: "Dataset principal y alternativo (saldos finales)", ok: true },
                { label: "Transacción explícita BEGIN ... COMMIT envolviendo los UPDATE", ok: false, note: "Falta BEGIN antes o COMMIT después de los UPDATE (o solo aparecen en comentarios/cadenas)" },
              ];
              if (rub?.mid) humanReviewNote = rub.mid;
            } else if (task.expectConstraintError) {
              score = 0;
              level = "zero";
              criteria = [
                { label: "Sintaxis SQL válida", ok: !isSyntaxErr, note: isSyntaxErr ? "Error de sintaxis" : "" },
                { label: "Dispara IntegrityError esperado", ok: false },
              ];
              if (isSyntaxErr && rub?.mid) humanReviewNote = rub.mid;
            } else if (isSyntaxErr) {
              score = 0;
              level = "zero";
              criteria = [
                { label: "Sintaxis SQL válida", ok: false, note: "OperationalError / consulta no ejecutable" },
                { label: "Dataset principal y alternativo", ok: false },
                { label: "Columnas/alias y orden exigidos", ok: false },
              ];
            } else {
              const relaxed = await callWorker({
                type: "grade",
                setupPrimary: exam.primaryDataset,
                setupAlt: exam.alternateDataset,
                studentSql: sql,
                refSql: task.referenceSql || "",
                orderMatters: false,
                checkColumns: false,
                expectConstraintError: false,
              });
              const valuesBoth = Boolean(relaxed.ok);
              const primaryOnly = Boolean(strict.primaryOk && !strict.alternateOk);
              const txMissing = needsTx && !hasTx;
              if (valuesBoth) {
                score = 50;
                level = "mid";
                reason = `Crédito parcial (50%): resultados correctos en ambos datasets, pero faltan alias/columnas exactas u ORDER BY. Detalle estricto: ${strict.reason}`;
                criteria = [
                  { label: "Sintaxis SQL válida", ok: true },
                  { label: "Dataset principal y alternativo (valores)", ok: true },
                  { label: "Columnas/alias y orden exigidos", ok: false, note: "Diferencia de alias, columnas u orden" },
                ];
              } else if (primaryOnly) {
                score = 50;
                level = "mid";
                reason = `Crédito parcial (50%): pasa el dataset principal, pero falla en el alternativo. ${strict.reason}`;
                criteria = [
                  { label: "Sintaxis SQL válida", ok: true },
                  { label: "Dataset principal", ok: true },
                  { label: "Dataset alternativo (generalización / casos borde)", ok: false },
                ];
              } else {
                score = 0;
                level = "zero";
                criteria = [
                  { label: "Sintaxis SQL válida", ok: true },
                  { label: "Dataset principal", ok: Boolean(strict.primaryOk) },
                  { label: "Dataset alternativo", ok: Boolean(strict.alternateOk) },
                ];
              }
              if (txMissing && rub?.mid) humanReviewNote = rub.mid;
            }

            taskResults[task.id] = score === 100;
            taskScores[task.id] = score;
            taskMeta[task.id] = { level, reason, criteria, humanReviewNote, legacy: false };
            const totalScore = calcTotal();
            const curSt = getLabState();
            const allPassed = exam.tasks.every((t) => Boolean(taskResults[t.id]));
            curSt.examResults[examId] = {
              passed: allPassed,
              score: totalScore,
              taskOk: taskResults,
              taskScores,
              taskMeta,
              updatedAt: new Date().toISOString(),
            };
            curSt.examDrafts[key] = sql;
            saveLabState(curSt);

            status.className = `db-exam-status ${score === 100 ? "is-pass" : score === 50 ? "is-partial" : "is-fail"}`;
            status.dataset.dbTaskScore = String(score);
            status.textContent = score === 100
              ? "✓ 100/100 · Aprobada (dataset principal + alternativo)."
              : score === 50
                ? "◐ 50/100 · Crédito parcial verificable."
                : "✗ 0/100 · Aún no cumple los criterios.";
            detail.className = `db-status ${score === 100 ? "is-ok" : "is-error-syntax"}`;
            detail.textContent = reason;
            renderCriteriaList(criteriaBox, taskMeta[task.id], score);
            scorePill.textContent = `Puntaje: ${totalScore}/100 · ${allPassed ? "Aprobado ✓" : "En progreso"}`;
            PyBook.nav?.renderSidebar?.();
          } catch (err) {
            detail.className = "db-status is-error-syntax";
            detail.textContent = err?.message || String(err);
          } finally {
            checkBtn.disabled = false;
          }
        },
      });
      const solDetails = el("details", { class: "db-schema-details" }, [
        el("summary", { text: "Ver solución de referencia y criterio" }),
        el("p", { style: "margin:0.4rem 0;font-size:0.86rem;color:var(--fg-muted);", text: task.explanation || "" }),
        el("pre", { class: "db-code-block", text: task.referenceSql || "" }),
      ]);
      card.append(editor, el("div", { class: "db-btn-row" }, [checkBtn]), status, criteriaBox, detail);
      if (task.designJustificationPrompt) {
        const dKey = `${key}:design`;
        const dArea = el("textarea", {
          class: "db-sql-editor",
          rows: 3,
          "data-db-design-input": task.id,
          placeholder: "Justifica tu decisión de diseño (este feedback es independiente del puntaje SQL automático)...",
        });
        dArea.value = String(st.examDrafts[dKey] || "");
        const dStatus = el("p", {
          style: "margin:0.25rem 0 0;font-size:0.84rem;color:var(--fg-muted);",
          "data-db-design-status": task.id,
          text: dArea.value.trim().length >= 15
            ? "Justificación guardada (feedback separado: pendiente de revisión humana)."
            : "Justificación pendiente (no se mezcla con el puntaje SQL automático).",
        });
        dArea.addEventListener("input", () => {
          const curSt = getLabState();
          curSt.examDrafts[dKey] = dArea.value;
          saveLabState(curSt);
          dStatus.textContent = dArea.value.trim().length >= 15
            ? "Justificación guardada (feedback separado: pendiente de revisión humana)."
            : "Justificación pendiente (no se mezcla con el puntaje SQL automático).";
        });
        const dWrap = el("div", { style: "margin-top:0.65rem;padding-top:0.55rem;border-top:1px solid var(--border);" }, [
          el("label", { style: "font-weight:700;font-size:0.88rem;", text: "Justificación de diseño (feedback separado)" }),
          el("p", { style: "margin:0.2rem 0 0.35rem;font-size:0.84rem;color:var(--fg-muted);", text: task.designJustificationPrompt }),
          dArea,
          dStatus,
        ]);
        if (task.designReferenceNote) {
          dWrap.appendChild(el("details", { class: "db-schema-details", style: "margin-top:0.3rem;" }, [
            el("summary", { text: "Ver pauta de referencia para la justificación" }),
            el("p", { style: "margin:0.3rem 0 0;font-size:0.84rem;", text: task.designReferenceNote }),
          ]));
        }
        card.appendChild(dWrap);
      }
      card.appendChild(solDetails);
      shell.appendChild(card);
    }

    const eqNote = exam.equivalentsAccepted
      ? (Array.isArray(exam.equivalentsAccepted) ? exam.equivalentsAccepted.join(" · ") : String(exam.equivalentsAccepted))
      : "Se aceptan consultas SQL equivalentes verificadas por multiconjunto en ambos datasets (salvo que se pida ORDER BY explícito).";
    const jKey = `${examId}:justif`;
    const jCard = el("section", { class: "db-module-card", "data-db-exam-justif": examId }, [
      el("h2", { style: "margin:0;font-size:1.05rem;", text: "Justificación de modelado y diagnóstico (revisión humana)" }),
      el("p", { style: "margin:0;font-size:0.86rem;color:var(--fg-muted);", text: `Equivalencias aceptadas: ${eqNote}` }),
    ]);
    const jInput = el("textarea", {
      class: "db-editor",
      rows: 3,
      "data-db-justif-input": examId,
      placeholder: "Explica por qué tu consulta/transacción preserva integridad, maneja NULL/duplicados y qué plan EXPLAIN esperarías en SQLite...",
    });
    jInput.value = String(st.examDrafts[jKey] || "");
    jInput.addEventListener("input", () => {
      const curSt = getLabState();
      curSt.examDrafts[jKey] = jInput.value;
      saveLabState(curSt);
    });
    jCard.append(el("label", { style: "font-weight:700;font-size:0.85rem;", text: "Tu explicación (complementa la verificación SQL automática)" }), jInput);
    shell.appendChild(jCard);

    article.textContent = "";
    article.appendChild(shell);
  }

  async function renderDbLabs(article) {
    const [w1, w2, w3, w4, w5] = await Promise.all([
      fetch("db/data/laboratorios/w1-er-taller-nexo.json").then((r) => r.json()),
      fetch("db/data/laboratorios/w2-algebra-relacional-sql.json").then((r) => r.json()),
      fetch("db/data/laboratorios/w3-dependencias-normalizacion.json").then((r) => r.json()),
      fetch("db/data/laboratorios/w4-ventanas-indices-explain.json").then((r) => r.json()),
      fetch("db/data/laboratorios/w5-aislamiento-bloqueos-nosql.json").then((r) => r.json()),
    ]);
    const shell = el("div", { class: "db-course-shell" });
    shell.appendChild(el("section", { class: "db-hero", "data-db-labs": "6.2" }, [
      el("p", { class: "db-hero-kicker", text: "Datasets sintéticos verificados en SQLite 3.45.2 WASM" }),
      el("h1", { text: "Laboratorios de Bases de datos · Modelado y SQL" }),
      el("p", { text: "Compara dos datasets sintéticos con duplicados, NULL y filas sin pareja (LEFT JOIN), practica integridad referencial en Taller Nexo y normalización A/B. Las consultas equivalentes se comparan por multiconjunto salvo que el enunciado exija orden." }),
    ]));

    // W2: Álgebra relacional ↔ SQL (2 datasets)
    const w2Card = el("section", { class: "db-module-card", "data-db-lab": w2.id }, [
      el("h2", { style: "margin:0;", text: w2.title }),
      el("pre", { class: "db-code-block", text: `${w2.schemaSql}\n\n${(w2.datasets || []).map((ds) => `-- ${ds.name}\n${ds.seedSql}`).join("\n\n")}` }),
    ]);
    (w2.translations || []).forEach((tr) => {
      const box = el("div", { class: "db-quiz-card", style: "margin-top:0.5rem;" }, [
        el("h3", { style: "margin:0;", text: tr.op }),
        el("p", { style: "margin:0;", text: `Álgebra: ${tr.algebra}` }),
        el("p", { style: "margin:0;color:var(--fg-muted);", text: tr.prediction || "" }),
        el("details", { class: "db-details" }, [
          el("summary", { text: "Ver SQL correcto, error común y resultados en ambos datasets" }),
          el("pre", { class: "db-code-block", text: tr.sql || tr.sqlFixed || tr.sqlDistinct || tr.sqlSet || "" }),
          tr.sqlBuggy ? el("p", { style: "margin:0.3rem 0;", text: `Error común (convierte LEFT JOIN en INNER JOIN): ${tr.sqlBuggy}` }) : null,
          tr.expectedByDataset ? el("p", { style: "margin:0.3rem 0;", text: `ds-a: ${JSON.stringify(tr.expectedByDataset["ds-a"])} | ds-b: ${JSON.stringify(tr.expectedByDataset["ds-b"])}` }) : null,
          tr.expectedFixedByDataset ? el("p", { style: "margin:0.3rem 0;", text: `Corregido ds-a: ${JSON.stringify(tr.expectedFixedByDataset["ds-a"])} | ds-b: ${JSON.stringify(tr.expectedFixedByDataset["ds-b"])}` }) : null,
        ]),
      ]);
      w2Card.appendChild(box);
    });
    shell.appendChild(w2Card);

    // W1: ER Taller Nexo y restricciones inválidas
    const w1Card = el("section", { class: "db-module-card", "data-db-lab": w1.id }, [
      el("h2", { style: "margin:0;", text: w1.title || "ER Taller Nexo y restricciones" }),
      el("p", { style: "margin:0;", text: `Incluye ${(w1.invalidInserts || []).length} inserciones inválidas que SQLite debe rechazar con PRAGMA foreign_keys = ON y restricciones CHECK/UNIQUE.` }),
      el("details", { class: "db-details" }, [
        el("summary", { text: "Ver casos inválidos y esquema de verificación" }),
        el("pre", { class: "db-code-block", text: (w1.invalidInserts || []).map((x) => typeof x === "string" ? x : `${x.label || x.id || ""}: ${x.sql || ""}`).join("\n") }),
      ]),
    ]);
    shell.appendChild(w1Card);

    // W3: Dependencias funcionales y normalización
    const w3Card = el("section", { class: "db-module-card", "data-db-lab": w3.id }, [
      el("h2", { style: "margin:0;", text: w3.title || "Dependencias funcionales y normalización" }),
      el("p", { style: "margin:0;", text: "Formas A y B con esquemas distintos para practicar cierre de atributos, claves candidatas y eliminación de anomalías de actualización." }),
    ]);
    shell.appendChild(w3Card);

    // W4: Funciones de ventana, índices y EXPLAIN QUERY PLAN específico de SQLite
    const w4Card = el("section", { class: "db-module-card", "data-db-lab": w4.id }, [
      el("h2", { style: "margin:0;", text: w4.title }),
      el("p", { style: "margin:0;", text: w4.indexComparison?.whyResultIdentical || "" }),
      el("pre", { class: "db-code-block", text: `${w4.indexComparison?.planSql || ""}\n\n${w4.indexComparison?.indexSql || ""}\n\n-- No sargable (sigue en SCAN):\n${w4.indexComparison?.nonSargablePlanSql || ""}` }),
      el("p", { style: "margin:0.4rem 0;", text: w4.windowReport?.tieExplanation || "" }),
    ]);
    if (Array.isArray(w4.sqliteVsPostgres) && w4.sqliteVsPostgres.length) {
      const wrap = el("div", { class: "db-table-wrap" }), tbl = el("table", { class: "db-table" });
      tbl.appendChild(el("thead", {}, [el("tr", {}, ["Aspecto", "SQLite (específico)", "PostgreSQL"].map((h) => el("th", { text: h })))]));
      const tb = el("tbody");
      w4.sqliteVsPostgres.forEach((row) => tb.appendChild(el("tr", {}, [row.aspect, row.sqlite, row.postgres].map((v) => el("td", { text: v })))));
      tbl.appendChild(tb); wrap.appendChild(tbl); w4Card.appendChild(wrap);
    }
    shell.appendChild(w4Card);

    // W5: Transacciones (ROLLBACK/COMMIT), dos sesiones WAL y Relacional vs Documento
    const w5Card = el("section", { class: "db-module-card", "data-db-lab": w5.id }, [
      el("h2", { style: "margin:0;", text: w5.title }),
      el("p", { style: "margin:0;", text: `Escenario de fallo parcial: ${w5.withVsWithoutTransaction?.scenario || ""}` }),
      el("p", { style: "margin:0.3rem 0;", text: `Sin transacción (50/100 en M08): ${w5.withVsWithoutTransaction?.withoutTransactionResult || ""}` }),
      el("p", { style: "margin:0.3rem 0;", text: `Con BEGIN ... COMMIT/ROLLBACK (100/100 en M08): ${w5.withVsWithoutTransaction?.withTransactionResult || ""}` }),
      el("details", { class: "db-details" }, [
        el("summary", { text: "Ver secuencia de dos sesiones WAL, respaldo en caliente y Relacional vs Documento" }),
        el("ol", {}, (w5.twoSessionsWal?.steps || []).map((s) => el("li", { text: s }))),
        el("p", { style: "margin:0.35rem 0;", text: w5.backupRestore?.method || "" }),
        el("p", { style: "margin:0.35rem 0;", text: `Relacional: ${w5.relationalVsDocument?.relational?.strengths || ""} · Documento: ${w5.relationalVsDocument?.document?.tradeoffs || ""}` }),
      ]),
    ]);
    shell.appendChild(w5Card);

    article.replaceChildren(shell);
  }

  async function renderDbRoute(id, token) {
    clearActive();
    await loadCss("css/db.css");
    const catalog = await ensureDbCatalog();
    const ctx = PyBook._ctx;
    const article = ctx?.els?.article;
    if (!article || (token !== undefined && token !== ctx.activeRenderToken)) return;

    ctx.currentChapterId = id;
    ctx.expandedNodes?.add("course-db");
    updateSidebarStats(catalog);
    const routes = flatRoutes(catalog);

    if (id === WELCOME_ID) {
      setTopbar("Bases de datos y diseño de datos");
      setPrevNext(null, routes[0]);
      renderWelcome(article, catalog);
    } else if (id === LABS_GUIDE_ID) {
      setTopbar("Laboratorios SQL · Bases de datos");
      setPrevNext({ id: WELCOME_ID, title: "Portada BD" }, routes[0]);
      await renderDbLabs(article);
    } else if (id === LAB_ID) {
      setTopbar("Laboratorio SQLite retirado · Bases de datos");
      setPrevNext({ id: WELCOME_ID, title: "Portada BD" }, routes[0]);
      article.replaceChildren(
        el("section", { class: "db-course-shell" }, [
          el("div", { class: "db-hero" }, [
            el("p", { class: "db-hero-kicker", text: "Aviso de ruta archivada" }),
            el("h1", { text: "El laboratorio en navegador fue retirado" }),
            el("p", { text: "Tu progreso, los resultados de exámenes y tus borradores guardados en este navegador permanecen intactos. Anki conserva su propio motor SQLite." }),
            el("p", { text: "Continúa con los esquemas, ejemplos verificados y ejercicios con pauta directamente en las clases:" }),
            el("div", { class: "db-hero-actions" }, [
              el("a", { href: `#${WELCOME_ID}`, class: "db-btn db-btn-primary", text: "Ir a la portada de Bases de datos" }),
              el("a", { href: `#${catalog.modules[0].lessons[0].id}`, class: "db-btn", text: "Empezar M01 · C1" }),
              el("a", { href: "#db-m04-l1", class: "db-btn", text: "Práctica de JOIN (M04)" }),
              el("a", { href: "#db-m08-l1", class: "db-btn", text: "Transacciones (M08)" }),
              el("a", { href: `#${FINAL_EXAM_ID}`, class: "db-btn", text: "Examen final SQL" }),
            ]),
          ]),
        ])
      );
    } else if (id === FINAL_EXAM_ID || /^db-m\d+-examen$/.test(id)) {
      setTopbar(id === FINAL_EXAM_ID ? "Examen final SQL" : `Examen ${id.match(/m\d+/)[0].toUpperCase()} · BD`);
      const idx = routes.findIndex((r) => r.id === id);
      setPrevNext(routes[idx - 1] || null, routes[idx + 1] || null);
      await renderExam(article, id, catalog);
    } else {
      const idx = routes.findIndex((r) => r.id === id);
      const entry = routes[idx];
      if (!entry || entry.kind !== "lesson") {
        setTopbar("Bases de datos y diseño de datos");
        setPrevNext(null, routes[0]);
        renderWelcome(article, catalog);
      } else {
        const modData = await ensureModuleData(entry.mod);
        if (token !== undefined && token !== ctx.activeRenderToken) return;
        const lesson = (modData.lessons || []).find((l) => l.id === id);
        if (!lesson) {
          renderWelcome(article, catalog);
        } else {
          setTopbar(`${lesson.code} · ${lesson.title}`);
          setPrevNext(routes[idx - 1] || null, routes[idx + 1] || null);
          renderLesson(article, entry.mod, lesson, routes[idx - 1] || null, routes[idx + 1] || null);
        }
      }
    }

    PyBook.nav?.renderSidebar?.();
    PyBook.progress?.updateProgressUI?.();
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function toggleDbComplete() {
    const id = PyBook._ctx?.currentChapterId;
    if (typeof id !== "string" || !/^db-m\d+-l\d+$/.test(id)) return false;
    const set = getDoneSet();
    const added = !set.has(id);
    if (added) set.add(id);
    else set.delete(id);
    saveDoneSet(set);
    PyBook.nav?.renderSidebar?.();
    PyBook.progress?.updateProgressUI?.();
    PyBook.announce?.(added ? "Clase de Bases de datos completada" : "Clase desmarcada");
    return true;
  }

  PyBook._renderDbRoute = renderDbRoute;
  PyBook._renderDbOutline = renderOutline;
  PyBook._ensureDbCatalog = ensureDbCatalog;
  PyBook._toggleDbComplete = toggleDbComplete;
})();
