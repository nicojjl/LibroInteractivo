/* Enrutador y visualizadores del curso "Algoritmos y estructuras de datos".
 * Carga diferida de catálogo, módulos y exámenes/certámenes de decisión.
 * Progreso en pybook_aed_progress_v1 y estado en pybook_aed_state_v1.
 */
(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const PROGRESS_KEY = "pybook_aed_progress_v1";
  const STATE_KEY = "pybook_aed_state_v1";
  const WELCOME_ID = "aed-bienvenida";
  const PROGRAM_ID = "aed-programa";
  const LABS_ID = "aed-laboratorios";
  const FINAL_EXAM_ID = "aed-examen-final";
  const moduleCache = new Map();
  let examsCache = null;
  let programCache = null;
  let labsCache = null;

  const getDoneSet = () => { const r = PyBook.storage?.get(PROGRESS_KEY, []); return new Set(Array.isArray(r) ? r : []); };
  const saveDoneSet = (s) => PyBook.storage?.set(PROGRESS_KEY, [...s]);
  const getState = () => { const r = PyBook.storage?.get(STATE_KEY, null); return r && typeof r === "object" && !Array.isArray(r) ? r : { exams: {}, examDrafts: {}, practiceDrafts: {} }; };
  const saveState = (s) => PyBook.storage?.set(STATE_KEY, s);
  function makeQuizSeed() {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const a = new Uint32Array(1);
      crypto.getRandomValues(a);
      return String(a[0]);
    }
    return `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  }
  function ensurePracticeSeed(lessonId) {
    const st = getState();
    st.practiceDrafts = st.practiceDrafts && typeof st.practiceDrafts === "object" ? st.practiceDrafts : {};
    if (!st.practiceDrafts[lessonId]?.seed) {
      st.practiceDrafts[lessonId] = { seed: makeQuizSeed() };
      saveState(st);
    }
    return st.practiceDrafts[lessonId].seed;
  }
  function ensureExamDraft(examId) {
    const st = getState();
    st.examDrafts = st.examDrafts && typeof st.examDrafts === "object" ? st.examDrafts : {};
    const cur = st.examDrafts[examId];
    if (cur && typeof cur.seed === "string" && cur.seed) {
      return {
        seed: cur.seed,
        answers: cur.answers && typeof cur.answers === "object" ? { ...cur.answers } : {},
        written: cur.written && typeof cur.written === "object" ? { ...cur.written } : {},
        codeResults: Array.isArray(cur.codeResults) ? cur.codeResults : null,
      };
    }
    const fresh = { seed: makeQuizSeed(), answers: {}, written: {}, codeResults: null };
    st.examDrafts[examId] = fresh;
    saveState(st);
    return { seed: fresh.seed, answers: {}, written: {}, codeResults: null };
  }
  function saveExamDraft(examId, draft) {
    const st = getState();
    st.examDrafts = st.examDrafts && typeof st.examDrafts === "object" ? st.examDrafts : {};
    st.examDrafts[examId] = {
      seed: draft.seed,
      answers: { ...(draft.answers || {}) },
      written: { ...(draft.written || {}) },
      codeResults: Array.isArray(draft.codeResults) ? draft.codeResults : null,
    };
    saveState(st);
  }

  function loadCss(rel) {
    return new Promise((resolve) => {
      if (document.querySelector(`link[data-aed-css="${rel}"]`)) return resolve();
      const l = document.createElement("link");
      l.rel = "stylesheet"; l.href = rel; l.dataset.aedCss = rel;
      l.onload = resolve; l.onerror = resolve; document.head.appendChild(l);
    });
  }

  async function ensureAedCatalog() {
    const ctx = PyBook._ctx;
    if (ctx?.aedCatalog) return ctx.aedCatalog;
    const res = await fetch("aed/data/catalog.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar aed/data/catalog.json`);
    const catalog = await res.json();
    if (ctx) { ctx.aedCatalog = catalog; ctx.aedLessons = (catalog.modules || []).flatMap((m) => m.lessons || []); }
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

  async function ensureExams() {
    if (examsCache) return examsCache;
    const res = await fetch("aed/data/exams.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar aed/data/exams.json`);
    examsCache = await res.json();
    return examsCache;
  }

  async function ensureProgram() {
    if (programCache) return programCache;
    const res = await fetch("aed/data/programa-12-modulos.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar aed/data/programa-12-modulos.json`);
    programCache = await res.json();
    return programCache;
  }

  async function ensureLabs() {
    if (labsCache) return labsCache;
    const files = [
      "aed/data/laboratorios/w2-complejidad-recurrencias.json",
      "aed/data/laboratorios/w3-lineales-heap-hash.json",
      "aed/data/laboratorios/w4-arboles-grafos.json",
      "aed/data/laboratorios/w5-voraces-dp.json",
    ];
    const items = await Promise.all(files.map(async (f) => {
      const r = await fetch(f);
      if (!r.ok) throw new Error(`HTTP ${r.status} al cargar ${f}`);
      return r.json();
    }));
    labsCache = items;
    return labsCache;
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

  function setPrevNext(prev, next) {
    const els = PyBook._ctx?.els;
    if (!els) return;
    if (els.prevLink) { els.prevLink.href = prev ? `#${prev.id}` : "#"; els.prevLink.classList.toggle("hidden", !prev); }
    if (els.nextLink) { els.nextLink.href = next ? `#${next.id}` : "#"; els.nextLink.classList.toggle("hidden", !next); }
    const pt = els.prevLink?.querySelector(".page-nav-title"), nt = els.nextLink?.querySelector(".page-nav-title");
    if (pt) pt.textContent = prev ? prev.title : "";
    if (nt) nt.textContent = next ? next.title : "";
  }

  function setTopbar(title) {
    const t = document.getElementById("chapter-title-topbar") || PyBook._ctx?.els?.topbarTitle;
    if (t) t.textContent = title;
    document.title = `${title} · LibroInteractivo`;
  }

  function updateSidebarStats(catalog) {
    const lessons = (catalog?.modules || []).flatMap((m) => m.lessons || []);
    const total = lessons.length || 12, done = getDoneSet();
    const count = lessons.filter((l) => done.has(l.id)).length;
    const sum = document.getElementById("aed-progress-summary"), bar = document.getElementById("aed-progress-bar");
    if (sum) sum.textContent = `Algoritmos: ${count}/${total}`;
    if (bar) bar.style.width = `${total ? Math.round((count * 100) / total) : 0}%`;
  }

  function flatRoutes(catalog) {
    const list = [];
    for (const mod of catalog?.modules || []) {
      for (const l of mod.lessons || []) list.push({ kind: "lesson", id: l.id, title: `${l.code} · ${l.title}`, mod });
      if (mod.examId) list.push({ kind: "exam", id: mod.examId, title: `Examen ${mod.code}`, mod });
    }
    list.push({ kind: "final", id: FINAL_EXAM_ID, title: "Certamen final AED" });
    return list;
  }

  // --- Widget interactivo: Grafo Telemática (BFS vs DFS) ---
  function renderGraphWidget() {
    const { html } = PyBook;
    const box = el("div", { class: "aed-widget", "data-aed-widget": "graph-bfs-dfs" });
    box.appendChild(el("h3", { style: "margin:0;", text: "Traza visual en red de Telemática: BFS vs DFS (desde R1)" }));
    const modeRow = el("div", { class: "aed-btn-row" });
    const fig = el("figure", { class: "aed-figure" });
    const status = el("div", { class: "aed-status" });
    const bfsOrder = ["R1", "R2", "R3", "R4", "R5", "R6"];
    const dfsOrder = ["R1", "R2", "R4", "R6", "R5", "R3"];
    let mode = "bfs", step = 0;

    function draw() {
      const order = mode === "bfs" ? bfsOrder : dfsOrder;
      const visited = new Set(order.slice(0, step + 1));
      const active = order[step];
      const coords = { R1:[70,90], R2:[210,45], R3:[210,135], R4:[360,45], R5:[360,135], R6:[500,90] };
      const edges = [["R1","R2",2],["R1","R3",5],["R2","R4",3],["R2","R5",4],["R3","R5",1],["R4","R6",2],["R5","R6",6]];
      const edgeSvg = edges.map(([a,b,w]) => {
        const [x1,y1] = coords[a], [x2,y2] = coords[b];
        return html`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--fg-muted)" stroke-width="1.6"/><text x="${(x1+x2)/2}" y="${(y1+y2)/2-5}" text-anchor="middle" fill="var(--fg-muted)" font-size="11">${w}</text>`;
      });
      const nodeSvg = Object.entries(coords).map(([n,[x,y]]) => {
        const fill = n === active ? "var(--accent)" : visited.has(n) ? "var(--accent-soft)" : "var(--bg)";
        const stroke = visited.has(n) ? "var(--accent)" : "var(--control-border)";
        const tfill = n === active ? "var(--bg)" : "var(--fg)";
        return html`<circle cx="${x}" cy="${y}" r="22" fill="var(--bg)"/><circle cx="${x}" cy="${y}" r="22" fill="${fill}" stroke="${stroke}" stroke-width="2"/><text x="${x}" y="${y+4}" text-anchor="middle" fill="${tfill}" font-size="13" font-weight="700">${n}</text>`;
      });
      PyBook.setSafeHtml(fig, html`<svg viewBox="0 0 570 180" role="img" aria-label="Grafo de routers R1 a R6 con pesos de enlace">${edgeSvg}${nodeSvg}</svg><figcaption>Enlace ponderado (pesos no negativos). Nodo activo: ${active}.</figcaption>`);
      status.textContent = `${mode.toUpperCase()} · Paso ${step + 1}/${order.length} · Visitados: ${order.slice(0, step + 1).join(" → ")}`;
    }
    modeRow.append(
      el("button", { type: "button", class: "aed-btn", text: "Modo BFS (cola)", onclick: () => { mode = "bfs"; step = 0; draw(); } }),
      el("button", { type: "button", class: "aed-btn", text: "Modo DFS (pila)", onclick: () => { mode = "dfs"; step = 0; draw(); } }),
      el("button", { type: "button", class: "aed-btn aed-btn-primary", text: "Siguiente nodo", onclick: () => { step = (step + 1) % 6; draw(); } }),
    );
    box.append(modeRow, fig, status);
    draw();
    return box;
  }

  // --- Widget interactivo: Traza de Pila (LIFO) vs Cola (FIFO) ---
  function renderStackQueueWidget() {
    const box = el("div", { class: "aed-widget", "data-aed-widget": "stack-queue" });
    box.appendChild(el("h3", { style: "margin:0;", text: "Simulador LIFO (pila) vs FIFO (cola)" }));
    const stack = ["T1", "T2"], queue = ["T1", "T2"];
    let seq = 3;
    const out = el("div", { class: "aed-status" });
    const show = (msg = "") => { out.textContent = `Pila: [${stack.join(", ")}] · Cola: [${queue.join(", ")}]${msg ? ` · ${msg}` : ""}`; };
    const row = el("div", { class: "aed-btn-row" }, [
      el("button", { type: "button", class: "aed-btn aed-btn-primary", text: "Agregar tarea", onclick: () => { const t = `T${seq++}`; stack.push(t); queue.push(t); show(`Entró ${t}`); } }),
      el("button", { type: "button", class: "aed-btn", text: "Sacar de ambas", onclick: () => { const s = stack.pop() || "vacía", q = queue.shift() || "vacía"; show(`Pila sacó ${s} / Cola sacó ${q}`); } }),
      el("button", { type: "button", class: "aed-btn", text: "Reiniciar", onclick: () => { stack.splice(0, stack.length, "T1", "T2"); queue.splice(0, queue.length, "T1", "T2"); seq = 3; show(); } }),
    ]);
    box.append(row, out);
    show();
    return box;
  }

  function renderOutline(catalog) {
    const { html, raw } = PyBook;
    if (!catalog?.modules) return raw("");
    const done = getDoneSet(), cur = PyBook._ctx?.currentChapterId, st = getState();
    const w = html`<li class="nav-chapter-row ${cur === WELCOME_ID ? "active" : ""}"><div class="nav-row"><a href="#${WELCOME_ID}" class="nav-label" data-id="${WELCOME_ID}">Inicio · Algoritmos y datos</a></div></li>`;
    const mods = catalog.modules.map((m) => {
      const ls = m.lessons.map((l) => html`<li class="nav-chapter-row ${cur === l.id ? "active" : ""} ${done.has(l.id) ? "done" : ""}"><div class="nav-row"><a href="#${l.id}" class="nav-label" data-id="${l.id}">${l.code} · ${l.title}</a></div></li>`);
      const exRec = st.exams?.[m.examId];
      const passed = exRec?.passed === true && (exRec?.status === "reviewed_passed" || exRec?.status === "passed");
      const exLabel = passed
        ? `Examen ${m.code} ✓`
        : exRec?.status === "pending_review"
          ? `Examen ${m.code} (en revisión)`
          : exRec?.status === "reviewed_failed"
            ? `Examen ${m.code} (reentrega)`
            : `Examen ${m.code}`;
      const ex = html`<li class="nav-chapter-row ${cur === m.examId ? "active" : ""} ${passed ? "done" : ""}"><div class="nav-row"><a href="#${m.examId}" class="nav-label" data-id="${m.examId}">${exLabel}</a></div></li>`;
      return html`<li class="nav-group is-expanded" data-node-id="aed-group-${m.id}"><div class="nav-row is-module"><span class="nav-label"><strong>${m.code} · ${m.title}</strong></span></div><ul class="nav-list nav-children">${ls}${ex}</ul></li>`;
    });
    const fin = html`<li class="nav-chapter-row ${cur === FINAL_EXAM_ID ? "active" : ""}"><div class="nav-row"><a href="#${FINAL_EXAM_ID}" class="nav-label" data-id="${FINAL_EXAM_ID}">Certamen final AED</a></div></li>`;
    const prog = html`<li class="nav-chapter-row ${cur === PROGRAM_ID ? "active" : ""}"><div class="nav-row"><a href="#${PROGRAM_ID}" class="nav-label" data-id="${PROGRAM_ID}">Programa 12 módulos</a></div></li>`;
    const labs = html`<li class="nav-chapter-row ${cur === LABS_ID ? "active" : ""}"><div class="nav-row"><a href="#${LABS_ID}" class="nav-label" data-id="${LABS_ID}">Laboratorios (trazas)</a></div></li>`;
    return html`${w}${prog}${mods}${labs}${fin}`;
  }

  function renderWelcome(article, catalog) {
    const done = getDoneSet(), st = getState();
    const lessons = catalog.modules.flatMap((m) => m.lessons);
    const count = lessons.filter((l) => done.has(l.id)).length;
    const shell = el("div", { class: "aed-shell" });
    shell.appendChild(el("section", { class: "aed-hero" }, [
      el("p", { class: "aed-kicker", text: "Curso sobre Python · Trazas, costos y grafos" }),
      el("h1", { text: "Algoritmos y estructuras de datos" }),
      el("p", { text: "De contar operaciones reales en bucles hacia pilas, colas, mapas, árboles, búsqueda binaria, ordenamiento estable, grafos de Telemática y programación dinámica." }),
      el("div", { class: "aed-actions" }, [
        el("a", { href: `#${catalog.modules[0].lessons[0].id}`, class: "aed-btn aed-btn-primary", text: "Empezar M01 · C1" }),
        el("a", { href: `#${PROGRAM_ID}`, class: "aed-btn", text: "Programa 12 módulos" }),
        el("a", { href: `#${LABS_ID}`, class: "aed-btn", text: "Laboratorios de trazas" }),
        el("a", { href: `#${FINAL_EXAM_ID}`, class: "aed-btn", text: "Certamen final" }),
      ]),
      el("div", { class: "aed-meta" }, [el("span", { class: "aed-pill", text: `${count}/${lessons.length} clases completadas` })]),
    ]));
    const grid = el("div", { class: "aed-grid" });
    for (const m of catalog.modules) {
      grid.appendChild(el("article", { class: "aed-card" }, [
        el("h3", { text: `${m.code} · ${m.title}` }),
        el("p", { text: m.summary }),
        el("div", { class: "aed-meta" }, [
          st.exams?.[m.examId]?.status === "pending_review"
            ? el("span", { class: "aed-pill", text: "En revisión" })
            : st.exams?.[m.examId]?.status === "reviewed_failed"
              ? el("span", { class: "aed-pill", text: "Requiere reentrega" })
              : (st.exams?.[m.examId]?.passed === true && (st.exams?.[m.examId]?.status === "reviewed_passed" || st.exams?.[m.examId]?.status === "passed")
                ? el("span", { class: "aed-pill", text: "Revisado ✓" })
                : el("span", { class: "aed-pill", text: `${m.lessons.filter((l) => done.has(l.id)).length}/${m.lessons.length} clases` })),
        ]),
        el("div", { class: "aed-links" }, [...m.lessons.map((l) => el("a", { href: `#${l.id}`, text: l.code })), el("a", { href: `#${m.examId}`, text: "Examen" })]),
      ]));
    }
    shell.appendChild(grid);
    article.textContent = ""; article.appendChild(shell);
  }

  function renderLesson(article, mod, lesson, prev, next) {
    const shell = el("div", { class: "aed-shell" });
    shell.appendChild(el("header", {}, [
      el("div", { class: "aed-meta", style: "margin:0 0 0.45rem;" }, [el("span", { class: "aed-pill", text: `${mod.code} · ${mod.title}` }), el("span", { class: "aed-pill", text: lesson.code })]),
      el("h1", { style: "margin:0 0 0.35rem;", text: lesson.title }),
      el("p", { style: "margin:0;color:var(--fg-muted);", text: lesson.objective || "" }),
    ]));
    for (const sec of lesson.sections || []) {
      const sEl = el("section", { class: "aed-section" }, [el("h2", { text: sec.heading })]);
      (sec.paragraphs || []).forEach((p) => sEl.appendChild(el("p", { text: p, style: "margin:0;" })));
      if (sec.callout) sEl.appendChild(el("div", { class: "aed-callout", text: sec.callout }));
      if (sec.code) sEl.appendChild(el("pre", { class: "aed-code", text: sec.code }));
      if (sec.table) {
        const w = el("div", { class: "aed-table-wrap" }), t = el("table", { class: "aed-table" }), hr = el("tr");
        sec.table.headers.forEach((h) => hr.appendChild(el("th", { text: h })));
        t.appendChild(el("thead", {}, [hr]));
        const tb = el("tbody");
        sec.table.rows.forEach((r) => { const tr = el("tr"); r.forEach((c) => tr.appendChild(el("td", { text: c }))); tb.appendChild(tr); });
        t.appendChild(tb); w.appendChild(t); sEl.appendChild(w);
      }
      if (sec.widget === "graph-bfs-dfs") sEl.appendChild(renderGraphWidget());
      if (sec.widget === "stack-queue") sEl.appendChild(renderStackQueueWidget());
      shell.appendChild(sEl);
    }
    if (lesson.quiz?.length) {
      const pSeed = ensurePracticeSeed(lesson.id);
      const qSec = el("section", { class: "aed-section" }, [
        el("h2", { text: "Decisión y comprobación" }),
        el("div", { class: "aed-btn-row" }, [el("button", { type: "button", class: "aed-btn", text: "Nuevo orden de opciones", onclick: () => {
          const cur = getState();
          cur.practiceDrafts = cur.practiceDrafts && typeof cur.practiceDrafts === "object" ? cur.practiceDrafts : {};
          cur.practiceDrafts[lesson.id] = { seed: makeQuizSeed() };
          saveState(cur);
          renderLesson(article, mod, lesson, prev, next);
        }})]),
      ]);
      lesson.quiz.forEach((q, qi) => {
        const card = el("div", { class: "aed-quiz-card" });
        card.appendChild(el("p", { style: "margin:0;font-weight:600;", text: `${qi + 1}. ${q.prompt}` }));
        const opts = el("div", { class: "aed-quiz-options" }), fb = el("div", { class: "aed-feedback", hidden: true });
        const orderedOpts = PyBook.shuffleOptionsSeeded
          ? PyBook.shuffleOptionsSeeded(q.options, `${lesson.id}:${q.id || qi}:${pSeed}`)
          : q.options;
        orderedOpts.forEach((opt) => {
          const btn = el("button", { type: "button", class: "aed-quiz-opt", text: opt.text, onclick: () => {
            opts.querySelectorAll(".aed-quiz-opt").forEach((b) => b.classList.remove("is-correct", "is-wrong"));
            const ok = opt.id === q.answer;
            btn.classList.add(ok ? "is-correct" : "is-wrong");
            fb.hidden = false; fb.textContent = `${ok ? "✓ Correcto. " : "✗ Revisa esto. "}${opt.feedback || ""}`;
          }});
          opts.appendChild(btn);
        });
        card.append(opts, fb); qSec.appendChild(card);
      });
      shell.appendChild(qSec);
    }
    const done = getDoneSet();
    shell.appendChild(el("div", { class: "aed-footer" }, [
      prev ? el("a", { href: `#${prev.id}`, text: `← ${prev.title}` }) : el("a", { href: `#${WELCOME_ID}`, text: "← Portada AED" }),
      el("button", { type: "button", class: "aed-btn aed-btn-primary", text: done.has(lesson.id) ? "Completada ✓ (desmarcar)" : "Marcar clase como completada", onclick: () => { PyBook._toggleAedComplete(); renderLesson(article, mod, lesson, prev, next); } }),
      next ? el("a", { href: `#${next.id}`, text: `${next.title} →` }) : el("a", { href: `#${FINAL_EXAM_ID}`, text: "Certamen final →" }),
    ]));
    article.textContent = ""; article.appendChild(shell);

    if (lesson.id === "aed-m02-l2") {
      mountColaCircular(shell);
    }
  }

  let colaCache = null;
  async function mountColaCircular(shell) {
    shell.querySelector("[data-aed-offline='cola-circular']")?.remove();
    if (!colaCache) {
      try {
        const r = await fetch("aed/data/cola-circular-c.json");
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        colaCache = await r.json();
      } catch {
        const box = el("section", { class: "aed-section", "data-aed-offline": "cola-circular", role: "alert" }, [
          el("p", { style: "margin:0;", text: "La práctica de cola circular en C aún no está disponible sin conexión. Descarga el paquete offline o conéctate para reintentar." }),
          el("button", { type: "button", class: "aed-btn", text: "Reintentar", onclick: () => mountColaCircular(shell) }),
        ]);
        const ft = shell.querySelector(".aed-footer");
        if (ft) shell.insertBefore(box, ft); else shell.appendChild(box);
        return;
      }
    }
    const sec = el("section", { class: "aed-section", "data-aed-practice": "cola-circular" });
    sec.appendChild(el("h2", { text: colaCache.title || "Cola circular en C" }));
    sec.appendChild(el("p", { style: "margin:0;color:var(--fg-muted);font-size:0.9rem;", text: "Modalidad: traza interactiva en navegador + código C de referencia (verificado localmente con gcc; el navegador no compila C)." }));
    sec.appendChild(el("p", { style: "margin:0.4rem 0;", text: colaCache.memoryModel?.description || "" }));
    sec.appendChild(el("div", { class: "aed-callout", text: `Invariante: ${colaCache.invariant?.statement || ""}` }));

    const trace = colaCache.manualTraceCap4 || [];
    let stepIdx = 0;
    const stepStatus = el("div", { class: "aed-status", role: "status", "aria-live": "polite" });
    const cellsWrap = el("div", { style: "display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:0.5rem;margin:0.6rem 0;" });
    const predInput = el("input", { type: "text", placeholder: "Predice head, tail, count del siguiente paso (ej: 1,0,3)", "aria-label": "Predicción de head, tail, count", style: "flex:1 1 220px;padding:0.45rem 0.65rem;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--fg);" });
    const btnRow = el("div", { class: "aed-btn-row" });

    function drawStep() {
      const s = trace[stepIdx] || trace[0];
      if (!s) return;
      cellsWrap.textContent = "";
      (s.buf || []).forEach((val, idx) => {
        const marks = [];
        if (idx === s.head) marks.push("H");
        if (idx === s.tail) marks.push("T");
        cellsWrap.appendChild(el("div", { style: "padding:0.55rem;border:1px solid var(--border);border-radius:8px;text-align:center;background:var(--bg);" }, [
          el("div", { style: "font-size:0.75rem;color:var(--fg-muted);", text: `buf[${idx}]${marks.length ? ` (${marks.join("/")})` : ""}` }),
          el("div", { style: "font-weight:700;font-family:var(--font-mono,ui-monospace,monospace);", text: String(val) }),
        ]));
      });
      stepStatus.textContent = `Paso ${s.step}/${trace.length - 1} · ${s.op} → head=${s.head}, tail=${s.tail}, count=${s.count}. ${s.note}`;
    }

    btnRow.append(
      predInput,
      el("button", { type: "button", class: "aed-btn", text: "Anterior", onclick: () => { stepIdx = Math.max(0, stepIdx - 1); drawStep(); } }),
      el("button", { type: "button", class: "aed-btn aed-btn-primary", text: "Siguiente paso", onclick: () => { stepIdx = Math.min(trace.length - 1, stepIdx + 1); drawStep(); } }),
      el("button", { type: "button", class: "aed-btn", text: "Reiniciar", onclick: () => { stepIdx = 0; predInput.value = ""; drawStep(); } }),
    );
    sec.append(el("h3", { style: "margin:0.75rem 0 0.35rem;", text: "Traza paso a paso (cap = 4)" }), btnRow, cellsWrap, stepStatus);
    drawStep();

    if (colaCache.cSource) {
      sec.appendChild(el("details", { class: "aed-card aed-details", style: "margin-top:0.75rem;" }, [
        el("summary", { text: "Ver código C completo con aserciones de invariante (cSource)" }),
        el("pre", { class: "aed-code", text: colaCache.cSource }),
      ]));
    }

    if (colaCache.progression?.length) {
      const w = el("div", { class: "aed-table-wrap", style: "margin-top:0.75rem;" });
      const t = el("table", { class: "aed-table" });
      t.appendChild(el("thead", {}, [el("tr", {}, ["Tema", "Invariante", "Costo clave", "Prueba mínima"].map((h) => el("th", { text: h })))]));
      const tb = el("tbody");
      colaCache.progression.forEach((p) => {
        tb.appendChild(el("tr", {}, [
          el("td", { text: p.topic }),
          el("td", { text: p.invariant }),
          el("td", { text: Object.entries(p.costs || {}).map(([k, v]) => `${k}: ${v}`).join(" · ") }),
          el("td", { text: p.keyTest }),
        ]));
      });
      t.appendChild(tb);
      w.appendChild(t);
      sec.append(el("h3", { style: "margin:0.85rem 0 0.35rem;", text: "Progresión: árboles, heaps y grafos" }), w);
    }

    const footer = shell.querySelector(".aed-footer");
    if (footer) shell.insertBefore(sec, footer);
    else shell.appendChild(sec);
  }

  function hasMinimalEvidence(text, isCode = false) {
    const raw = String(text || "").trim();
    if (!raw) return { ok: false, reason: "vacía" };
    if (raw.length < 15) return { ok: false, reason: "evidencia insuficiente (mín. 15 caracteres)" };
    const tokens = raw.toLowerCase().match(/[a-záéíóúüñ0-9_]+/gi) || [];
    const uniqueTokens = new Set(tokens.filter((t) => t.length >= 1));
    if (isCode) {
      const hasStructure = /\b(def|class|return|for|while|if)\b/.test(raw);
      if (!hasStructure || uniqueTokens.size < 3) {
        return { ok: false, reason: "pega código ejecutable con def/class y lógica real" };
      }
      return { ok: true, reason: "" };
    }
    if (uniqueTokens.size < 3) {
      return { ok: false, reason: "evidencia insuficiente (mín. 3 términos distintos)" };
    }
    const trivial = new Set(["ok", "okay", "listo", "hecho", "nada", "nose", "no", "si", "sí", "se", "sé", "bien", "todo", "test", "prueba", "asdf", "xxx"]);
    const substantive = [...uniqueTokens].filter((t) => !trivial.has(t));
    if (substantive.length < 2) {
      return { ok: false, reason: "texto sin evidencia verificable (explica pasos, datos o complejidad)" };
    }
    return { ok: true, reason: "" };
  }

  function buildContractHarness(contract, studentCode) {
    const casesJson = JSON.stringify(contract.cases.map((c) => ({ id: c.id, label: c.label, kind: c.kind, check: c.check })));
    return [
      "import json, traceback",
      `__student_code = ${JSON.stringify(String(studentCode || ""))}`,
      `__cases = json.loads(${JSON.stringify(casesJson)})`,
      "__ns = {}",
      "__results = []",
      "try:",
      "    exec(__student_code, __ns)",
      "except Exception as exc:",
      "    for c in __cases:",
      "        __results.append({'id': c['id'], 'label': c['label'], 'kind': c['kind'], 'ok': False, 'error': f'{type(exc).__name__}: {exc}'})",
      "    print('AED_CONTRACT_JSON:' + json.dumps(__results, ensure_ascii=False))",
      "else:",
      "    for c in __cases:",
      "        try:",
      "            exec(c['check'], __ns)",
      "            __results.append({'id': c['id'], 'label': c['label'], 'kind': c['kind'], 'ok': True, 'error': ''})",
      "        except Exception as exc:",
      "            __results.append({'id': c['id'], 'label': c['label'], 'kind': c['kind'], 'ok': False, 'error': f'{type(exc).__name__}: {exc}'})",
      "    print('AED_CONTRACT_JSON:' + json.dumps(__results, ensure_ascii=False))",
    ].join("\n");
  }

  function parseContractOutput(stdout, cases) {
    const marker = "AED_CONTRACT_JSON:";
    const line = String(stdout || "").split(/\r?\n/).find((l) => l.startsWith(marker));
    if (!line) return null;
    try {
      const parsed = JSON.parse(line.slice(marker.length));
      if (!Array.isArray(parsed)) return null;
      return parsed.map((r, i) => ({
        id: String(r.id || cases[i]?.id || i),
        label: String(r.label || cases[i]?.label || `Caso ${i + 1}`),
        kind: String(r.kind || cases[i]?.kind || "nominal"),
        ok: Boolean(r.ok),
        error: String(r.error || ""),
      }));
    } catch {
      return null;
    }
  }

  function computeAutoScores(exam, mcHits, codeResults) {
    const criteria = Array.isArray(exam.rubricCriteria) ? exam.rubricCriteria : [];
    const mcCrit = criteria.find((c) => c.id === "mc");
    const ctCrit = criteria.find((c) => c.id === "contract");
    const mcTotal = Math.max(1, (exam.questions || []).length);
    const mcMax = mcCrit ? mcCrit.maxPoints : 15;
    const ctMax = ctCrit ? ctCrit.maxPoints : 35;
    const mcScore = Math.round((mcHits / mcTotal) * mcMax * 100) / 100;
    const totalCases = exam.codeContract?.cases?.length || 0;
    const passedCases = Array.isArray(codeResults) ? codeResults.filter((r) => r.ok).length : 0;
    const contractScore = totalCases > 0 ? Math.round((passedCases / totalCases) * ctMax * 100) / 100 : 0;
    const allCasesPassed = totalCases > 0 && passedCases === totalCases && Array.isArray(codeResults) && codeResults.length === totalCases;
    return { mcScore, mcMax, contractScore, ctMax, passedCases, totalCases, allCasesPassed };
  }

  function downloadJsonFile(filename, payload) {
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function getExamHistory(st, examId) {
    const raw = st.examHistory?.[examId];
    return Array.isArray(raw) ? raw : [];
  }

  function saveExamHistory(examId, list) {
    const st = getState();
    st.examHistory = st.examHistory && typeof st.examHistory === "object" ? st.examHistory : {};
    st.examHistory[examId] = list;
    saveState(st);
  }

  function validateAndApplyReview(exam, attempt, rawText) {
    let payload;
    try {
      payload = JSON.parse(rawText);
    } catch {
      return { ok: false, error: "JSON de rúbrica inválido: revisa la sintaxis." };
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
      return { ok: false, error: "La rúbrica revisada debe ser un objeto JSON." };
    }
    if (payload.schema !== "pybook_aed_review_v1") {
      return { ok: false, error: "Schema inválido: se espera \"pybook_aed_review_v1\"." };
    }
    if (payload.examId !== exam.id) {
      return { ok: false, error: `examId no coincide (esperado ${exam.id}, recibido ${payload.examId || "vacío"}).` };
    }
    if (payload.attemptId !== attempt.attemptId) {
      return { ok: false, error: `attemptId no coincide (esperado ${attempt.attemptId}, recibido ${payload.attemptId || "vacío"}).` };
    }
    const reviewer = String(payload.reviewer || "").trim();
    if (!reviewer) {
      return { ok: false, error: "Indica el campo reviewer (identidad declarada del revisor)." };
    }
    const notes = String(payload.notes || "").trim();
    if (!notes) {
      return { ok: false, error: "Incluye observaciones en notes para justificar la devolución." };
    }
    if (!payload.scores || typeof payload.scores !== "object" || Array.isArray(payload.scores)) {
      return { ok: false, error: "Falta el objeto scores con el puntaje por criterio humano." };
    }
    const humanCriteria = (exam.rubricCriteria || []).filter((c) => c.type === "human");
    const humanScores = {};
    let humanTotal = 0;
    let humanMax = 0;
    for (const c of humanCriteria) {
      const val = payload.scores[c.id];
      if (typeof val !== "number" || !Number.isFinite(val) || val < 0 || val > c.maxPoints) {
        return { ok: false, error: `Puntaje inválido para "${c.id}": debe estar entre 0 y ${c.maxPoints}.` };
      }
      humanScores[c.id] = val;
      humanTotal += val;
      humanMax += c.maxPoints;
    }
    const auto = computeAutoScores(exam, attempt.mcHits, attempt.codeResults);
    const totalScore = Math.round((auto.mcScore + auto.contractScore + humanTotal) * 100) / 100;
    const maxTotal = auto.mcMax + auto.ctMax + humanMax;
    const minPass = typeof exam.minPass === "number" ? exam.minPass : 60;
    const passed = totalScore >= minPass && auto.allCasesPassed;
    const review = {
      schema: "pybook_aed_review_v1",
      reviewer,
      identityNote: "Identidad declarada por el revisor; sin verificación criptográfica externa.",
      reviewedAt: String(payload.reviewedAt || new Date().toISOString()),
      notes,
      humanScores,
      autoScores: { mc: auto.mcScore, contract: auto.contractScore },
      autoCasesPassed: auto.passedCases,
      autoCasesTotal: auto.totalCases,
      totalScore,
      maxTotal,
      minPass,
      passed,
    };
    return { ok: true, review };
  }

  async function renderExam(article, id) {
    const data = await ensureExams();
    const exam = data.exams.find((e) => e.id === id);
    if (!exam) { article.textContent = "Examen no encontrado."; return; }
    const st = getState();
    const openTasks = [
      exam.traceTask ? { key: "trace", label: "Traza manual", prompt: exam.traceTask, mono: false, isCode: false } : null,
      exam.justificationTask ? { key: "justification", label: "Justificación", prompt: exam.justificationTask, mono: false, isCode: false } : null,
      exam.implementationTask ? { key: "implementation", label: "Implementación (Python)", prompt: exam.implementationTask, mono: true, isCode: true } : null,
      exam.transferCase ? { key: "transfer", label: exam.transferCase.title || "Caso de transferencia", prompt: exam.transferCase.prompt, mono: false, isCode: false } : null,
    ].filter(Boolean);
    const hasOpenTasks = openTasks.length > 0;
    const history = getExamHistory(st, id);
    const prevRec = st.exams?.[id] || null;
    const mcTotal = exam.questions.length;
    const contract = exam.codeContract || null;

    const getStatusText = (rec) => {
      if (!rec) return "Pendiente";
      if (hasOpenTasks) {
        if (rec.status === "reviewed_passed") return `Revisado · Aprobado ✓ (${rec.review?.totalScore ?? 0}/${rec.review?.maxTotal ?? 100} pts)`;
        if (rec.status === "reviewed_failed") return `Revisado · Requiere nueva entrega (${rec.review?.totalScore ?? 0}/${rec.review?.maxTotal ?? 100} pts)`;
        if (rec.status === "pending_review") return "En revisión · pendiente de revisión humana";
        if (rec.status === "incomplete") return "Desarrollo pendiente (incompleto)";
        return "Desarrollo pendiente (intento previo solo alternativa)";
      }
      return rec.passed ? `Aprobado ✓ (${rec.hits}/${rec.total})` : `${rec.hits}/${rec.total}`;
    };

    const getMcText = (rec) => {
      if (!rec) return null;
      const h = typeof rec.mcHits === "number" ? rec.mcHits : rec.hits;
      const t = typeof rec.mcTotal === "number" ? rec.mcTotal : rec.total;
      if (typeof h !== "number" || typeof t !== "number") return null;
      return `Alternativas (auto): ${h}/${t}`;
    };

    const shell = el("div", { class: "aed-shell" });
    const pill = el("span", { class: "aed-pill", id: "aed-exam-status", text: getStatusText(prevRec) });
    const mcPill = el("span", { class: "aed-pill", id: "aed-exam-mc-status", text: getMcText(prevRec) || "", hidden: !getMcText(prevRec) });
    const contractPill = el("span", { class: "aed-pill", id: "aed-exam-contract-status", text: "", hidden: true });
    shell.appendChild(el("section", { class: "aed-hero" }, [
      el("p", { class: "aed-kicker", text: exam.isFinal ? "Certamen integrador de elección y desarrollo" : `Examen ${exam.moduleCode}` }),
      el("h1", { text: exam.title }),
      el("p", { text: exam.description }),
      el("div", { class: "aed-meta" }, [pill, mcPill, contractPill]),
    ]));
    const draft = ensureExamDraft(id);
    const chosen = draft.answers;
    const written = draft.written || {};
    let draftCodeResults = Array.isArray(draft.codeResults)
      ? draft.codeResults
      : (Array.isArray(prevRec?.codeResults) && prevRec.seed === draft.seed ? prevRec.codeResults : null);

    const refreshContractPill = (resList) => {
      if (!contract || !Array.isArray(resList)) { contractPill.hidden = true; return; }
      const okCount = resList.filter((r) => r.ok).length;
      contractPill.textContent = `Contrato Python (auto): ${okCount}/${resList.length}`;
      contractPill.hidden = false;
    };
    refreshContractPill(draftCodeResults);

    exam.questions.forEach((q, qi) => {
      const qKey = q.id || String(qi);
      const card = el("div", { class: "aed-quiz-card", "data-aed-q": qKey });
      card.appendChild(el("p", { style: "margin:0;font-weight:600;", text: `${qi + 1}. ${q.prompt}` }));
      const opts = el("div", { class: "aed-quiz-options" }), fb = el("div", { class: "aed-feedback", hidden: true });
      const orderedOpts = PyBook.shuffleOptionsSeeded
        ? PyBook.shuffleOptionsSeeded(q.options, `${id}:${qKey}:${draft.seed}`)
        : q.options;
      orderedOpts.forEach((opt) => {
        const isPicked = chosen[qKey] === opt.id;
        const okInit = opt.id === q.answer;
        const btn = el("button", {
          type: "button",
          class: `aed-quiz-opt${isPicked ? (okInit ? " is-correct" : " is-wrong") : ""}`,
          "data-opt-id": opt.id,
          "aria-pressed": String(isPicked),
          text: opt.text,
          onclick: () => {
            chosen[qKey] = opt.id;
            saveExamDraft(id, draft);
            opts.querySelectorAll(".aed-quiz-opt").forEach((b) => { b.classList.remove("is-correct", "is-wrong"); b.setAttribute("aria-pressed", "false"); });
            const ok = opt.id === q.answer;
            btn.classList.add(ok ? "is-correct" : "is-wrong");
            btn.setAttribute("aria-pressed", "true");
            fb.hidden = false; fb.textContent = `${ok ? "✓ Correcto (auto). " : "✗ Revisa esto (auto). "}${opt.feedback || ""}`;
          }
        });
        if (isPicked) {
          fb.hidden = false;
          fb.textContent = `${okInit ? "✓ Correcto (auto). " : "✗ Revisa esto (auto). "}${opt.feedback || ""}`;
        }
        opts.appendChild(btn);
      });
      card.append(opts, fb); shell.appendChild(card);
    });

    const contractBox = el("div", { class: "aed-contract-results", "data-aed-contract-results": id, hidden: true });
    const renderContractResults = (results) => {
      contractBox.textContent = "";
      if (!Array.isArray(results) || !results.length) { contractBox.hidden = true; return; }
      contractBox.hidden = false;
      const okCount = results.filter((r) => r.ok).length;
      contractBox.appendChild(el("p", { style: "margin:0;font-weight:600;", text: `Feedback automático del contrato: ${okCount}/${results.length} casos superados.` }));
      const w = el("div", { class: "aed-table-wrap" });
      const t = el("table", { class: "aed-table" });
      t.appendChild(el("thead", {}, [el("tr", {}, ["Caso", "Tipo", "Resultado", "Detalle"].map((h) => el("th", { text: h })))]));
      const tb = el("tbody");
      results.forEach((r) => {
        tb.appendChild(el("tr", {}, [
          el("td", { text: r.label }),
          el("td", { text: r.kind }),
          el("td", { class: r.ok ? "aed-cell-ok" : "aed-cell-fail", text: r.ok ? "✓ OK" : "✗ Fallo" }),
          el("td", { text: r.ok ? "Cumple contrato" : r.error }),
        ]));
      });
      t.appendChild(tb); w.appendChild(t); contractBox.appendChild(w);
    };
    if (draftCodeResults) renderContractResults(draftCodeResults);

    if (hasOpenTasks) {
      const devSec = el("section", { class: "aed-section", "data-aed-dev-section": id }, [
        el("h2", { text: "Parte de desarrollo, contrato y transferencia" }),
        el("div", { class: "aed-callout", text: "Distinción de evaluación: alternativas y pruebas de contrato Python producen feedback automático. Traza, justificación y transferencia se envían a revisión humana con rúbrica explícita. Acertar alternativas, pegar texto sin evidencia o dejar una tarea incompleta nunca aprueba el examen." }),
      ]);
      openTasks.forEach((task) => {
        const taId = `aed-task-${id}-${task.key}`;
        const ta = el("textarea", {
          id: taId,
          class: `aed-textarea${task.mono ? " is-mono" : ""}`,
          rows: task.mono ? 7 : 4,
          "data-aed-task": task.key,
          placeholder: task.mono ? (contract?.starter || "Escribe tu implementación Python...") : "Escribe tu respuesta paso a paso con evidencia...",
        });
        ta.value = String(written[task.key] || "");
        ta.addEventListener("input", () => {
          written[task.key] = ta.value;
          draft.written = written;
          if (task.key === "implementation") {
            draftCodeResults = null;
            draft.codeResults = null;
            refreshContractPill(null);
            renderContractResults(null);
          }
          saveExamDraft(id, draft);
        });
        const cardChildren = [
          el("label", { for: taId, style: "font-weight:700;", text: task.label }),
          el("p", { style: "margin:0;color:var(--fg-muted);", text: task.prompt }),
        ];
        if (task.key === "implementation" && contract) {
          cardChildren.push(el("pre", { class: "aed-code", text: contract.signature }));
          cardChildren.push(el("p", { style: "margin:0;font-size:0.84rem;color:var(--fg-muted);", text: `Contrato: ${contract.description} (${contract.cases.length} casos nominales y de borde).` }));
        }
        cardChildren.push(ta);
        if (task.key === "implementation" && contract) {
          const runMsg = el("span", { class: "aed-inline-status", role: "status", "aria-live": "polite", text: "" });
          const runBtn = el("button", {
            type: "button",
            class: "aed-btn",
            "data-aed-run-contract": id,
            text: "Ejecutar pruebas del contrato (Python)",
            onclick: async () => {
              const codeText = String(ta.value || "").trim();
              if (!codeText) {
                draftCodeResults = contract.cases.map((c) => ({ id: c.id, label: c.label, kind: c.kind, ok: false, error: "Implementación vacía" }));
                renderContractResults(draftCodeResults);
                refreshContractPill(draftCodeResults);
                runMsg.textContent = "Entrega vacía: 0 pruebas superadas.";
                return;
              }
              runBtn.disabled = true;
              runMsg.textContent = "Ejecutando pruebas en Python local (Pyodide)...";
              try {
                await PyBook.ensurePyodideRuntime?.();
                const init = await PyBook.ensurePyodide?.();
                if (!init?.ok) throw new Error(init?.error || "Pyodide no disponible");
                const harness = buildContractHarness(contract, codeText);
                const res = await PyBook.runPythonCode(harness, [], { timeoutMs: 6000 });
                const parsed = parseContractOutput(res?.rawOutput || res?.output || res?.stdout, contract.cases);
                if (!parsed) {
                  throw new Error(res?.output || res?.stderr || res?.error || "No se pudo leer la salida del contrato");
                }
                draftCodeResults = parsed;
                draft.codeResults = parsed;
                saveExamDraft(id, draft);
                renderContractResults(draftCodeResults);
                refreshContractPill(draftCodeResults);
                const okCount = parsed.filter((r) => r.ok).length;
                runMsg.textContent = `Listo: ${okCount}/${parsed.length} casos superados.`;
              } catch (err) {
                runMsg.textContent = `No se pudo ejecutar Pyodide: ${err.message || err}`;
              } finally {
                runBtn.disabled = false;
              }
            },
          });
          cardChildren.push(el("div", { class: "aed-btn-row" }, [runBtn, runMsg]), contractBox);
        }
        devSec.appendChild(el("div", { class: "aed-quiz-card", "data-aed-task-card": task.key }, cardChildren));
      });
      shell.appendChild(devSec);
    }

    if (Array.isArray(exam.rubricCriteria) && exam.rubricCriteria.length) {
      const rw = el("div", { class: "aed-table-wrap" });
      const rt = el("table", { class: "aed-table" });
      rt.appendChild(el("thead", {}, [el("tr", {}, ["Criterio", "Tipo", "Puntaje máx."].map((h) => el("th", { text: h })))]));
      const tb = el("tbody");
      exam.rubricCriteria.forEach((c) => {
        tb.appendChild(el("tr", {}, [
          el("td", { text: c.label }),
          el("td", { text: c.type === "auto" ? "Automático" : "Revisión humana" }),
          el("td", { text: `${c.maxPoints} pts` }),
        ]));
      });
      rt.appendChild(tb); rw.appendChild(rt);
      shell.appendChild(el("details", { class: "aed-card aed-details" }, [
        el("summary", { text: `Rúbrica explícita (mín. aprobación: ${exam.minPass ?? 60}/100 pts + contrato completo)` }),
        rw,
      ]));
    }
    if (exam.tradeoffNote) {
      shell.appendChild(el("details", { class: "aed-card aed-details" }, [el("summary", { text: "Soluciones alternativas y justificación de costos" }), el("p", { style: "margin:0.4rem 0 0;", text: exam.tradeoffNote })]));
    }

    const submitNote = el("div", { class: "aed-feedback", id: "aed-exam-submit-msg", role: "status", "aria-live": "polite", hidden: true });
    const historySec = el("section", { class: "aed-section", "data-aed-history": id });
    const exportPreview = el("textarea", {
      class: "aed-textarea is-mono",
      rows: 5,
      readonly: true,
      "data-aed-export-json": id,
      "aria-label": "Paquete JSON de la entrega exportada",
      hidden: true,
    });

    const buildSubmissionPacket = (attempt) => ({
      schema: "pybook_aed_submission_v1",
      examId: id,
      moduleCode: exam.moduleCode,
      attemptId: attempt.attemptId,
      attemptNumber: attempt.attemptNumber,
      exportedAt: new Date().toISOString(),
      seed: attempt.seed,
      mcHits: attempt.mcHits,
      mcTotal: attempt.mcTotal,
      answers: attempt.answers,
      codeResults: attempt.codeResults,
      written: attempt.written,
      rubricCriteria: exam.rubricCriteria || [],
    });

    const renderHistory = () => {
      historySec.textContent = "";
      const curSt = getState();
      const hist = getExamHistory(curSt, id);
      if (!hist.length) return;
      historySec.appendChild(el("h2", { text: `Historial de entregas (${hist.length})` }));
      const latestAttempt = hist[hist.length - 1];
      [...hist].reverse().forEach((att) => {
        const rev = att.review;
        const badgeText = att.status === "reviewed_passed"
          ? `Revisado · Aprobado ✓ (${rev.totalScore}/${rev.maxTotal} pts)`
          : att.status === "reviewed_failed"
            ? `Revisado · Requiere nueva entrega (${rev.totalScore}/${rev.maxTotal} pts)`
            : "En revisión (pendiente de rúbrica humana)";
        const card = el("div", { class: "aed-card", "data-aed-attempt": att.attemptId }, [
          el("div", { class: "aed-meta", style: "margin:0;" }, [
            el("strong", { text: `Entrega #${att.attemptNumber}` }),
            el("span", { class: "aed-pill", text: badgeText }),
            el("span", { class: "aed-pill", text: `Auto: alt. ${att.mcHits}/${att.mcTotal}${att.codeResults ? ` · contrato ${att.codeResults.filter((r) => r.ok).length}/${att.codeResults.length}` : " · contrato no ejecutado"}` }),
          ]),
          el("p", { style: "margin:0;font-size:0.82rem;color:var(--fg-muted);", text: `ID intento: ${att.attemptId} · Enviado: ${att.submittedAt}` }),
        ]);
        if (rev) {
          card.appendChild(el("div", { class: "aed-callout" }, [
            el("p", { style: "margin:0 0 0.25rem;font-weight:700;", text: `Devolución revisada · Revisor declarado: ${rev.reviewer}` }),
            el("p", { style: "margin:0 0 0.25rem;font-size:0.8rem;color:var(--fg-muted);", text: rev.identityNote }),
            el("p", { style: "margin:0 0 0.25rem;", text: rev.notes }),
            el("p", { style: "margin:0;font-size:0.84rem;", text: `Auto: alt. ${rev.autoScores.mc} pts + contrato ${rev.autoScores.contract} pts (${rev.autoCasesPassed}/${rev.autoCasesTotal} casos) · Humano: ${Object.entries(rev.humanScores).map(([k, v]) => `${k}=${v}`).join(", ")} · Total: ${rev.totalScore}/${rev.maxTotal} (mín. ${rev.minPass}).` }),
          ]));
        }
        card.appendChild(el("div", { class: "aed-btn-row" }, [
          el("button", {
            type: "button",
            class: "aed-btn",
            "data-aed-export-btn": att.attemptId,
            text: "Exportar entrega (JSON)",
            onclick: () => {
              const pkt = buildSubmissionPacket(att);
              exportPreview.value = JSON.stringify(pkt, null, 2);
              exportPreview.hidden = false;
              downloadJsonFile(`aed-${id}-intento-${att.attemptNumber}.json`, pkt);
            },
          }),
        ]));
        historySec.appendChild(card);
      });

      historySec.appendChild(exportPreview);

      const reviewArea = el("textarea", {
        class: "aed-textarea is-mono",
        rows: 5,
        "data-aed-review-input": id,
        placeholder: `{"schema":"pybook_aed_review_v1","examId":"${id}","attemptId":"${latestAttempt.attemptId}","reviewer":"Nombre declarado","notes":"Observaciones...","scores":{"trace":16,"justification":12,"transfer":12}}`,
      });
      const reviewMsg = el("div", { class: "aed-feedback", "data-aed-review-msg": id, role: "status", "aria-live": "polite", hidden: true });
      const fileInput = el("input", {
        type: "file",
        accept: "application/json,.json",
        "aria-label": "Cargar archivo JSON de rúbrica revisada",
        onchange: async (ev) => {
          const f = ev.target.files?.[0];
          if (!f) return;
          reviewArea.value = await f.text();
        },
      });
      const applyBtn = el("button", {
        type: "button",
        class: "aed-btn aed-btn-primary",
        "data-aed-apply-review": id,
        text: "Cargar rúbrica revisada",
        onclick: () => {
          const curSt2 = getState();
          const hist2 = getExamHistory(curSt2, id);
          let parsedId = null;
          try { parsedId = JSON.parse(reviewArea.value)?.attemptId || null; } catch { parsedId = null; }
          const target = hist2.find((a) => a.attemptId === parsedId) || hist2[hist2.length - 1];
          if (!target) { reviewMsg.hidden = false; reviewMsg.textContent = "No hay entrega registrada para revisar."; return; }
          const res = validateAndApplyReview(exam, target, reviewArea.value);
          reviewMsg.hidden = false;
          if (!res.ok) {
            reviewMsg.textContent = `✗ Rúbrica rechazada: ${res.error}`;
            return;
          }
          target.review = res.review;
          target.status = res.review.passed ? "reviewed_passed" : "reviewed_failed";
          curSt2.examHistory = curSt2.examHistory && typeof curSt2.examHistory === "object" ? curSt2.examHistory : {};
          curSt2.examHistory[id] = hist2;
          curSt2.exams = curSt2.exams || {};
          curSt2.exams[id] = {
            ...(curSt2.exams[id] || {}),
            attemptId: target.attemptId,
            attemptNumber: target.attemptNumber,
            passed: res.review.passed,
            status: target.status,
            review: res.review,
            mcHits: target.mcHits,
            mcTotal: target.mcTotal,
            codeResults: target.codeResults,
            updatedAt: new Date().toISOString(),
          };
          saveState(curSt2);
          pill.textContent = getStatusText(curSt2.exams[id]);
          reviewMsg.textContent = res.review.passed
            ? `✓ Devolución aplicada por ${res.review.reviewer} (identidad declarada): Aprobado (${res.review.totalScore}/${res.review.maxTotal} pts).`
            : `! Devolución aplicada por ${res.review.reviewer} (identidad declarada): Requiere nueva entrega (${res.review.totalScore}/${res.review.maxTotal} pts${res.review.autoCasesPassed < res.review.autoCasesTotal ? `; contrato ${res.review.autoCasesPassed}/${res.review.autoCasesTotal}` : ""}).`;
          renderHistory();
          PyBook.nav?.renderSidebar?.();
        },
      });
      historySec.appendChild(el("div", { class: "aed-card", "data-aed-review-loader": id }, [
        el("h3", { text: "Cargar rúbrica revisada (JSON)" }),
        el("p", { style: "margin:0;font-size:0.82rem;color:var(--fg-muted);", text: "La identidad del revisor es un dato declarado dentro del archivo. Los puntajes automáticos se recalculan desde la verificación del intento." }),
        fileInput,
        reviewArea,
        el("div", { class: "aed-btn-row" }, [applyBtn]),
        reviewMsg,
      ]));
    };

    shell.appendChild(el("div", { class: "aed-btn-row" }, [
      el("button", { type: "button", class: "aed-btn aed-btn-primary", text: "Registrar entrega", onclick: () => {
        const hits = exam.questions.filter((q, qi) => chosen[q.id || String(qi)] === q.answer).length;
        const mcPassed = hits === mcTotal;
        const evidenceIssues = [];
        for (const t of openTasks) {
          const check = hasMinimalEvidence(written[t.key], t.isCode);
          if (!check.ok) evidenceIssues.push(`${t.label}: ${check.reason}`);
        }
        const writtenComplete = evidenceIssues.length === 0;
        const cur = getState();
        const hist = getExamHistory(cur, id);
        if (hasOpenTasks && !writtenComplete) {
          const rec = {
            passed: false,
            status: "incomplete",
            hits,
            total: mcTotal,
            mcHits: hits,
            mcTotal,
            mcPassed,
            writtenComplete: false,
            codeResults: draftCodeResults,
            seed: draft.seed,
            answers: { ...chosen },
            written: { ...written },
            updatedAt: new Date().toISOString(),
          };
          cur.exams = cur.exams || {};
          cur.exams[id] = rec;
          saveState(cur);
          pill.textContent = getStatusText(rec);
          mcPill.textContent = getMcText(rec) || "";
          mcPill.hidden = !mcPill.textContent;
          submitNote.hidden = false;
          submitNote.textContent = `Alternativas (auto): ${hits}/${mcTotal}. Entrega no enviada — falta evidencia verificable en: ${evidenceIssues.join("; ")}. Este examen nunca se aprueba solo con alternativas o texto trivial.`;
          PyBook.nav?.renderSidebar?.();
          return;
        }
        const attemptNumber = hist.length + 1;
        const attemptId = `${id}-int${attemptNumber}-${Date.now().toString(36)}`;
        const attempt = {
          attemptId,
          attemptNumber,
          submittedAt: new Date().toISOString(),
          seed: draft.seed,
          answers: { ...chosen },
          mcHits: hits,
          mcTotal,
          codeResults: draftCodeResults ? draftCodeResults.map((r) => ({ ...r })) : null,
          written: { ...written },
          status: hasOpenTasks ? "pending_review" : (mcPassed ? "passed" : "incomplete"),
          review: null,
        };
        if (hasOpenTasks) {
          hist.push(attempt);
          cur.examHistory = cur.examHistory && typeof cur.examHistory === "object" ? cur.examHistory : {};
          cur.examHistory[id] = hist;
        }
        const rec = {
          passed: !hasOpenTasks && mcPassed,
          status: attempt.status,
          attemptId,
          attemptNumber,
          hits,
          total: mcTotal,
          mcHits: hits,
          mcTotal,
          mcPassed,
          writtenComplete,
          codeResults: attempt.codeResults,
          seed: draft.seed,
          answers: { ...chosen },
          written: { ...written },
          updatedAt: attempt.submittedAt,
        };
        cur.exams = cur.exams || {};
        cur.exams[id] = rec;
        saveState(cur);
        pill.textContent = getStatusText(rec);
        mcPill.textContent = getMcText(rec) || "";
        mcPill.hidden = !mcPill.textContent;
        submitNote.hidden = false;
        if (hasOpenTasks) {
          const ctMsg = draftCodeResults
            ? `contrato Python (auto) ${draftCodeResults.filter((r) => r.ok).length}/${draftCodeResults.length}`
            : "contrato Python pendiente de ejecutar";
          submitNote.textContent = `Entrega #${attemptNumber} (${attemptId}) registrada. Feedback automático: alternativas ${hits}/${mcTotal}, ${ctMsg}. Estado: pendiente de revisión humana (aún no aprobado). Exporta la entrega JSON abajo para revisarla.`;
        } else {
          submitNote.textContent = rec.passed ? `Aprobado (${hits}/${mcTotal}).` : `Resultado: ${hits}/${mcTotal}.`;
        }
        renderHistory();
        PyBook.nav?.renderSidebar?.();
      }}),
      el("button", { type: "button", class: "aed-btn", text: "Nueva entrega (mezclar opciones)", onclick: () => {
        saveExamDraft(id, { seed: makeQuizSeed(), answers: {}, written: {} });
        renderExam(article, id);
      }}),
    ]));
    shell.appendChild(submitNote);
    renderHistory();
    shell.appendChild(historySec);
    article.textContent = ""; article.appendChild(shell);
  }

  async function renderProgram(article) {
    const prog = await ensureProgram();
    const shell = el("div", { class: "aed-shell" });
    shell.appendChild(el("section", { class: "aed-hero" }, [
      el("p", { class: "aed-kicker", text: "Hoja de ruta verificable" }),
      el("h1", { text: prog.title || "Programa AED (12 módulos)" }),
      el("p", { text: prog.orderingRule || "" }),
      el("div", { class: "aed-meta" }, [
        el("span", { class: "aed-pill", text: prog.language || "Python 3.12" }),
        el("a", { href: `#${LABS_ID}`, class: "aed-btn aed-btn-primary", text: "Abrir laboratorios" }),
      ]),
    ]));
    const wrap = el("div", { class: "aed-table-wrap" });
    const table = el("table", { class: "aed-table" });
    table.appendChild(el("thead", {}, [el("tr", {}, ["Unidad", "Tema y resultado verificable", "Prerrequisitos", "Estado"].map((h) => el("th", { text: h })))]));
    const tb = el("tbody");
    for (const m of prog.modules || []) {
      const linksCell = el("td");
      (m.pythonPrereqs || []).forEach((p, idx) => {
        if (idx) linksCell.appendChild(document.createTextNode(" · "));
        linksCell.appendChild(el("a", { href: p, text: p.replace("#", "") }));
      });
      if (m.aedLinks?.length) {
        linksCell.appendChild(document.createElement("br"));
        m.aedLinks.forEach((a, idx) => {
          if (idx) linksCell.appendChild(document.createTextNode(" · "));
          linksCell.appendChild(el("a", { href: `#${a}`, text: a }));
        });
      }
      if (m.labFile) {
        linksCell.appendChild(document.createElement("br"));
        linksCell.appendChild(el("a", { href: `#${LABS_ID}`, text: "Ir al lab" }));
      }
      const statusCell = el("td", {}, [el("span", { class: "aed-pill", text: m.status === "completo" ? "Completo" : "En progreso" })]);
      if (m.pending) statusCell.appendChild(el("div", { style: "font-size:0.78rem;color:var(--fg-muted);margin-top:0.25rem;", text: m.pending }));
      tb.appendChild(el("tr", {}, [
        el("td", {}, [el("strong", { text: m.unit })]),
        el("td", {}, [
          el("strong", { text: m.title }),
          el("div", { style: "font-size:0.82rem;color:var(--fg-muted);", text: m.verifiableOutcome || "" }),
          el("div", { style: "font-size:0.78rem;color:var(--fg-muted);", text: m.examSpec || "" }),
        ]),
        linksCell,
        statusCell,
      ]));
    }
    table.appendChild(tb);
    wrap.appendChild(table);
    shell.appendChild(el("section", { class: "aed-section", "data-aed-program": "12" }, [
      el("h2", { text: `Unidades U01–U${String((prog.modules || []).length).padStart(2, "0")}` }),
      wrap,
    ]));
    article.textContent = ""; article.appendChild(shell);
  }

  async function renderLabs(article) {
    const labs = await ensureLabs();
    const st = getState();
    const labNotes = st.labNotes && typeof st.labNotes === "object" ? { ...st.labNotes } : {};
    const shell = el("div", { class: "aed-shell" });
    shell.appendChild(el("section", { class: "aed-hero" }, [
      el("p", { class: "aed-kicker", text: "Laboratorios reproducibles de desarrollo" }),
      el("h1", { text: "Laboratorios AED · Trazas, complejidad y grafos" }),
      el("p", { text: "Registra tu demostración, traza o justificación de complejidad en cada laboratorio antes de revelar la pauta. Los borradores se guardan localmente en pybook_aed_state_v1." }),
      el("div", { class: "aed-meta" }, [
        el("span", { class: "aed-pill", text: `${labs.length} laboratorios` }),
        el("a", { href: `#${PROGRAM_ID}`, class: "aed-btn", text: "Ver programa 12 módulos" }),
      ]),
    ]));

    for (const lab of labs) {
      const card = el("section", { class: "aed-section aed-card", "data-aed-lab": lab.id });
      card.appendChild(el("h2", { style: "margin:0;border:none;padding:0;", text: lab.title }));
      if (lab.asymptoticProof) {
        card.appendChild(el("p", { style: "margin:0;", text: `Demostración: ${lab.asymptoticProof.function} → ${lab.asymptoticProof.claim}.` }));
      }
      if (lab.recurrenceTree?.levels?.length) {
        const w = el("div", { class: "aed-table-wrap" }), t = el("table", { class: "aed-table" });
        t.appendChild(el("thead", {}, [el("tr", {}, ["Nivel", "Nodos", "Costo/nodo", "Total nivel"].map((h) => el("th", { text: h })))]));
        const tb = el("tbody");
        lab.recurrenceTree.levels.forEach((lv) => tb.appendChild(el("tr", {}, [String(lv.level), String(lv.nodes), String(lv.costPerNode), String(lv.levelTotal)].map((v) => el("td", { text: v })))));
        t.appendChild(tb); w.appendChild(t); card.appendChild(w);
      }
      if (lab.structures?.length) {
        const w = el("div", { class: "aed-table-wrap" }), t = el("table", { class: "aed-table" });
        t.appendChild(el("thead", {}, [el("tr", {}, ["Estructura", "Complejidad", "Invariante"].map((h) => el("th", { text: h })))]));
        const tb = el("tbody");
        lab.structures.forEach((s) => tb.appendChild(el("tr", {}, [s.name, s.ops, s.invariant].map((v) => el("td", { text: v })))));
        t.appendChild(tb); w.appendChild(t); card.appendChild(w);
        if (lab.designChoiceQuestion?.prompt) {
          card.appendChild(el("p", { style: "margin:0;font-weight:600;", text: lab.designChoiceQuestion.prompt }));
        }
      }
      if (lab.avlRotations?.length) {
        const w = el("div", { class: "aed-table-wrap" }), t = el("table", { class: "aed-table" });
        t.appendChild(el("thead", {}, [el("tr", {}, ["Caso", "Inserción", "Raíz esperada", "Rotación"].map((h) => el("th", { text: h })))]));
        const tb = el("tbody");
        lab.avlRotations.forEach((r) => tb.appendChild(el("tr", {}, [r.case, (r.insertOrder || []).join(", "), String(r.expectedRoot), r.rotation].map((v) => el("td", { text: v })))));
        t.appendChild(tb); w.appendChild(t); card.appendChild(w);
      }
      if (lab.mstVsShortestPath) {
        card.appendChild(el("p", { style: "margin:0;", text: `Nodos: ${(lab.mstVsShortestPath.nodes || []).join(", ")} · Aristas: ${(lab.mstVsShortestPath.edges || []).map((e) => `${e[0]}-${e[1]}(${e[2]})`).join(", ")}.` }));
      }
      if (lab.greedyComparison && lab.dpSpec) {
        card.appendChild(el("p", { style: "margin:0;", text: `Compara voraz en [${lab.greedyComparison.works.coins.join(",")}] (target=${lab.greedyComparison.works.target}) vs [${lab.greedyComparison.fails.coins.join(",")}] (target=${lab.greedyComparison.fails.target}). Estado DP: ${lab.dpSpec.state}` }));
      }

      const taId = `aed-lab-note-${lab.id}`;
      const ta = el("textarea", {
        id: taId,
        class: "aed-textarea",
        rows: 4,
        "data-aed-lab-input": lab.id,
        placeholder: "Escribe tu traza manual, testigos (c1, c2, n0), justificación de complejidad o elección de estructura antes de abrir la pauta...",
      });
      ta.value = String(labNotes[lab.id] || "");
      ta.addEventListener("input", () => {
        const cur = getState();
        cur.labNotes = cur.labNotes && typeof cur.labNotes === "object" ? cur.labNotes : {};
        cur.labNotes[lab.id] = ta.value;
        saveState(cur);
      });
      card.append(el("label", { for: taId, style: "font-weight:700;", text: "Tu entrega y traza (pendiente de revisión humana)" }), ta);

      const det = el("details", { class: "aed-details" }, [el("summary", { text: "Ver pauta y verificación de referencia" })]);
      if (lab.asymptoticProof) {
        det.appendChild(el("p", { style: "margin:0.4rem 0;", text: `O: ${lab.asymptoticProof.upperBoundO.inequality} · Ω: ${lab.asymptoticProof.lowerBoundOmega.inequality}. ${lab.asymptoticProof.edgeCountercheck}` }));
      }
      if (lab.recurrenceTree?.closedForm) {
        det.appendChild(el("p", { style: "margin:0.4rem 0;", text: `${lab.recurrenceTree.closedForm}. ${lab.recurrenceTree.note}` }));
      }
      if (lab.timerCounterexample?.description) {
        det.appendChild(el("p", { style: "margin:0.4rem 0;", text: `${lab.timerCounterexample.description} ${lab.timerCounterexample.lesson}` }));
      }
      if (lab.collisionDiagnosis) {
        det.appendChild(el("p", { style: "margin:0.4rem 0;", text: `Colisión: ${lab.collisionDiagnosis.setup} ${lab.collisionDiagnosis.symptom} Fix: ${lab.collisionDiagnosis.fix}` }));
      }
      if (lab.designChoiceQuestion?.expected) {
        det.appendChild(el("p", { style: "margin:0.4rem 0;", text: `Respuesta esperada: ${lab.designChoiceQuestion.expected}` }));
      }
      if (lab.mstVsShortestPath?.note) {
        det.appendChild(el("p", { style: "margin:0.4rem 0;", text: lab.mstVsShortestPath.note }));
      }
      if (lab.greedyComparison?.fails) {
        det.appendChild(el("p", { style: "margin:0.4rem 0;", text: `Voraz falla: [${lab.greedyComparison.fails.greedy.join("+")}] vs óptimo [${lab.greedyComparison.fails.optimal.join("+")}]. ${lab.greedyComparison.fails.why}` }));
      }
      if (lab.dpSpec?.transition) {
        det.appendChild(el("p", { style: "margin:0.4rem 0;", text: `DP: ${lab.dpSpec.transition} ${lab.dpSpec.reconstruction}` }));
      }
      card.appendChild(det);
      shell.appendChild(card);
    }
    article.textContent = ""; article.appendChild(shell);
  }

  async function renderAedRoute(id, token) {
    await loadCss("css/aed.css");
    const catalog = await ensureAedCatalog();
    const ctx = PyBook._ctx, article = ctx?.els?.article;
    if (!article || (token !== undefined && token !== ctx.activeRenderToken)) return;
    ctx.currentChapterId = id; ctx.expandedNodes?.add("course-aed");
    updateSidebarStats(catalog);
    const routes = flatRoutes(catalog);
    if (id === WELCOME_ID) {
      setTopbar("Algoritmos y estructuras de datos"); setPrevNext(null, routes[0]); renderWelcome(article, catalog);
    } else if (id === PROGRAM_ID) {
      setTopbar("Programa 12 módulos · AED"); setPrevNext(null, routes[0]); await renderProgram(article);
    } else if (id === LABS_ID) {
      setTopbar("Laboratorios · AED"); setPrevNext(null, { id: FINAL_EXAM_ID, title: "Certamen final AED" }); await renderLabs(article);
    } else if (id === FINAL_EXAM_ID || /^aed-m\d+-examen$/.test(id)) {
      const idx = routes.findIndex((r) => r.id === id);
      setTopbar(id === FINAL_EXAM_ID ? "Certamen final AED" : `Examen ${id.match(/m\d+/)[0].toUpperCase()} · AED`);
      setPrevNext(routes[idx - 1] || null, routes[idx + 1] || null);
      await renderExam(article, id);
    } else {
      const idx = routes.findIndex((r) => r.id === id), entry = routes[idx];
      if (!entry || entry.kind !== "lesson") { setTopbar("Algoritmos y estructuras de datos"); setPrevNext(null, routes[0]); renderWelcome(article, catalog); }
      else {
        const md = await ensureModuleData(entry.mod);
        if (token !== undefined && token !== ctx.activeRenderToken) return;
        const lesson = md.lessons.find((l) => l.id === id);
        if (lesson) { setTopbar(`${lesson.code} · ${lesson.title}`); setPrevNext(routes[idx - 1] || null, routes[idx + 1] || null); renderLesson(article, entry.mod, lesson, routes[idx - 1] || null, routes[idx + 1] || null); }
      }
    }
    PyBook.nav?.renderSidebar?.(); PyBook.progress?.updateProgressUI?.(); window.scrollTo({ top: 0, behavior: "auto" });
  }

  function toggleAedComplete() {
    const id = PyBook._ctx?.currentChapterId;
    if (typeof id !== "string" || !/^aed-m\d+-l\d+$/.test(id)) return false;
    const s = getDoneSet(), added = !s.has(id);
    if (added) s.add(id); else s.delete(id);
    saveDoneSet(s); PyBook.nav?.renderSidebar?.(); PyBook.progress?.updateProgressUI?.();
    PyBook.announce?.(added ? "Clase de Algoritmos completada" : "Clase desmarcada");
    return true;
  }

  PyBook._renderAedRoute = renderAedRoute;
  PyBook._renderAedOutline = renderOutline;
  PyBook._ensureAedCatalog = ensureAedCatalog;
  PyBook._toggleAedComplete = toggleAedComplete;
})();
