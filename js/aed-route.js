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
      };
    }
    const fresh = { seed: makeQuizSeed(), answers: {}, written: {} };
    st.examDrafts[examId] = fresh;
    saveState(st);
    return { seed: fresh.seed, answers: {}, written: {} };
  }
  function saveExamDraft(examId, draft) {
    const st = getState();
    st.examDrafts = st.examDrafts && typeof st.examDrafts === "object" ? st.examDrafts : {};
    st.examDrafts[examId] = {
      seed: draft.seed,
      answers: { ...(draft.answers || {}) },
      written: { ...(draft.written || {}) },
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
      const passed = exRec?.passed === true && exRec?.status === "passed";
      const exLabel = passed
        ? `Examen ${m.code} ✓`
        : exRec?.status === "pending_review"
          ? `Examen ${m.code} (en revisión)`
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
            : (st.exams?.[m.examId]?.passed === true && st.exams?.[m.examId]?.status === "passed"
              ? el("span", { class: "aed-pill", text: "Examen ✓" })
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

  async function renderExam(article, id) {
    const data = await ensureExams();
    const exam = data.exams.find((e) => e.id === id);
    if (!exam) { article.textContent = "Examen no encontrado."; return; }
    const st = getState();
    const openTasks = [
      exam.traceTask ? { key: "trace", label: "Traza manual", prompt: exam.traceTask, mono: false } : null,
      exam.justificationTask ? { key: "justification", label: "Justificación", prompt: exam.justificationTask, mono: false } : null,
      exam.implementationTask ? { key: "implementation", label: "Implementación", prompt: exam.implementationTask, mono: true } : null,
    ].filter(Boolean);
    const hasOpenTasks = openTasks.length > 0;
    const prevRec = st.exams?.[id] || null;
    const mcTotal = exam.questions.length;

    const getStatusText = (rec) => {
      if (!rec) return "Pendiente";
      if (hasOpenTasks) {
        if (rec.status === "pending_review") return "En revisión · pendiente de revisión humana";
        if (rec.status === "incomplete") return "Desarrollo pendiente";
        return "Desarrollo pendiente (intento previo solo alternativa)";
      }
      return rec.passed ? `Aprobado ✓ (${rec.hits}/${rec.total})` : `${rec.hits}/${rec.total}`;
    };

    const getMcText = (rec) => {
      if (!rec) return null;
      const h = typeof rec.mcHits === "number" ? rec.mcHits : rec.hits;
      const t = typeof rec.mcTotal === "number" ? rec.mcTotal : rec.total;
      if (typeof h !== "number" || typeof t !== "number") return null;
      return `Alternativas: ${h}/${t}`;
    };

    const shell = el("div", { class: "aed-shell" });
    const pill = el("span", { class: "aed-pill", id: "aed-exam-status", text: getStatusText(prevRec) });
    const mcPill = el("span", { class: "aed-pill", id: "aed-exam-mc-status", text: getMcText(prevRec) || "", hidden: !getMcText(prevRec) });
    shell.appendChild(el("section", { class: "aed-hero" }, [
      el("p", { class: "aed-kicker", text: exam.isFinal ? "Certamen de elección y justificación" : `Examen ${exam.moduleCode}` }),
      el("h1", { text: exam.title }),
      el("p", { text: exam.description }),
      el("div", { class: "aed-meta" }, [pill, mcPill]),
    ]));
    const draft = ensureExamDraft(id);
    const chosen = draft.answers;
    const written = draft.written || {};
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
            fb.hidden = false; fb.textContent = `${ok ? "✓ Correcto. " : "✗ Revisa esto. "}${opt.feedback || ""}`;
          }
        });
        if (isPicked) {
          fb.hidden = false;
          fb.textContent = `${okInit ? "✓ Correcto. " : "✗ Revisa esto. "}${opt.feedback || ""}`;
        }
        opts.appendChild(btn);
      });
      card.append(opts, fb); shell.appendChild(card);
    });
    if (hasOpenTasks) {
      const devSec = el("section", { class: "aed-section", "data-aed-dev-section": id }, [
        el("h2", { text: "Parte de desarrollo (revisión humana)" }),
        el("div", { class: "aed-callout", text: "Las alternativas se verifican automáticamente; la traza, la justificación y la implementación requieren respuesta escrita y revisión humana. Responder solo la alternativa no aprueba este examen." }),
      ]);
      openTasks.forEach((task) => {
        const taId = `aed-task-${id}-${task.key}`;
        const ta = el("textarea", {
          id: taId,
          class: `aed-textarea${task.mono ? " is-mono" : ""}`,
          rows: task.mono ? 6 : 4,
          "data-aed-task": task.key,
          placeholder: task.mono ? "Escribe tu implementación o pseudocódigo y los casos de prueba..." : "Escribe tu respuesta paso a paso...",
        });
        ta.value = String(written[task.key] || "");
        ta.addEventListener("input", () => {
          written[task.key] = ta.value;
          draft.written = written;
          saveExamDraft(id, draft);
        });
        devSec.appendChild(el("div", { class: "aed-quiz-card", "data-aed-task-card": task.key }, [
          el("label", { for: taId, style: "font-weight:700;", text: task.label }),
          el("p", { style: "margin:0;color:var(--fg-muted);", text: task.prompt }),
          ta,
        ]));
      });
      shell.appendChild(devSec);
    }
    if (exam.tradeoffNote) {
      shell.appendChild(el("details", { class: "aed-card aed-details" }, [el("summary", { text: "Soluciones alternativas y justificación de costos" }), el("p", { style: "margin:0.4rem 0 0;", text: exam.tradeoffNote })]));
    }
    const submitNote = el("div", { class: "aed-feedback", id: "aed-exam-submit-msg", role: "status", "aria-live": "polite", hidden: true });
    shell.appendChild(el("div", { class: "aed-btn-row" }, [
      el("button", { type: "button", class: "aed-btn aed-btn-primary", text: "Registrar resultado", onclick: () => {
        const hits = exam.questions.filter((q, qi) => chosen[q.id || String(qi)] === q.answer).length;
        const mcPassed = hits === mcTotal;
        const missingTasks = openTasks.filter((t) => !String(written[t.key] || "").trim());
        const writtenComplete = missingTasks.length === 0;
        const passed = !hasOpenTasks && mcPassed;
        const status = hasOpenTasks ? (writtenComplete ? "pending_review" : "incomplete") : (passed ? "passed" : "incomplete");
        const rec = {
          passed,
          status,
          hits,
          total: mcTotal,
          mcHits: hits,
          mcTotal,
          mcPassed,
          writtenComplete,
          seed: draft.seed,
          answers: { ...chosen },
          written: { ...written },
          updatedAt: new Date().toISOString(),
        };
        const cur = getState(); cur.exams = cur.exams || {}; cur.exams[id] = rec; saveState(cur);
        pill.textContent = getStatusText(rec);
        mcPill.textContent = getMcText(rec) || "";
        mcPill.hidden = !mcPill.textContent;
        submitNote.hidden = false;
        if (hasOpenTasks) {
          submitNote.textContent = writtenComplete
            ? `Intento guardado: alternativas ${hits}/${mcTotal}. Desarrollo enviado; estado pendiente de revisión humana (aún no aprobado).`
            : `Alternativas verificadas: ${hits}/${mcTotal}. Falta completar: ${missingTasks.map((t) => t.label).join(", ")}. Este examen no se aprueba solo con la alternativa.`;
        } else {
          submitNote.textContent = passed ? `Aprobado (${hits}/${mcTotal}).` : `Resultado: ${hits}/${mcTotal}.`;
        }
        PyBook.nav?.renderSidebar?.();
      }}),
      el("button", { type: "button", class: "aed-btn", text: "Nuevo intento (mezclar opciones)", onclick: () => {
        saveExamDraft(id, { seed: makeQuizSeed(), answers: {}, written: {} });
        renderExam(article, id);
      }}),
    ]));
    shell.appendChild(submitNote);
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
