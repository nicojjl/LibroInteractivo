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
  const FINAL_EXAM_ID = "aed-examen-final";
  const moduleCache = new Map();
  let examsCache = null;

  const getDoneSet = () => { const r = PyBook.storage?.get(PROGRESS_KEY, []); return new Set(Array.isArray(r) ? r : []); };
  const saveDoneSet = (s) => PyBook.storage?.set(PROGRESS_KEY, [...s]);
  const getState = () => { const r = PyBook.storage?.get(STATE_KEY, null); return r && typeof r === "object" && !Array.isArray(r) ? r : { exams: {} }; };
  const saveState = (s) => PyBook.storage?.set(STATE_KEY, s);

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
      const passed = st.exams?.[m.examId]?.passed;
      const ex = html`<li class="nav-chapter-row ${cur === m.examId ? "active" : ""} ${passed ? "done" : ""}"><div class="nav-row"><a href="#${m.examId}" class="nav-label" data-id="${m.examId}">Examen ${m.code}${passed ? " ✓" : ""}</a></div></li>`;
      return html`<li class="nav-group is-expanded" data-node-id="aed-group-${m.id}"><div class="nav-row is-module"><span class="nav-label"><strong>${m.code} · ${m.title}</strong></span></div><ul class="nav-list nav-children">${ls}${ex}</ul></li>`;
    });
    const fin = html`<li class="nav-chapter-row ${cur === FINAL_EXAM_ID ? "active" : ""}"><div class="nav-row"><a href="#${FINAL_EXAM_ID}" class="nav-label" data-id="${FINAL_EXAM_ID}">Certamen final AED</a></div></li>`;
    return html`${w}${mods}${fin}`;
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
        el("a", { href: `#${FINAL_EXAM_ID}`, class: "aed-btn", text: "Certamen final" }),
      ]),
      el("div", { class: "aed-meta" }, [el("span", { class: "aed-pill", text: `${count}/${lessons.length} clases completadas` })]),
    ]));
    const grid = el("div", { class: "aed-grid" });
    for (const m of catalog.modules) {
      grid.appendChild(el("article", { class: "aed-card" }, [
        el("h3", { text: `${m.code} · ${m.title}` }),
        el("p", { text: m.summary }),
        el("div", { class: "aed-meta" }, [st.exams?.[m.examId]?.passed ? el("span", { class: "aed-pill", text: "Examen ✓" }) : el("span", { class: "aed-pill", text: `${m.lessons.filter((l) => done.has(l.id)).length}/${m.lessons.length} clases` })]),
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
      const qSec = el("section", { class: "aed-section" }, [el("h2", { text: "Decisión y comprobación" })]);
      lesson.quiz.forEach((q, qi) => {
        const card = el("div", { class: "aed-quiz-card" });
        card.appendChild(el("p", { style: "margin:0;font-weight:600;", text: `${qi + 1}. ${q.prompt}` }));
        const opts = el("div", { class: "aed-quiz-options" }), fb = el("div", { class: "aed-feedback", hidden: true });
        q.options.forEach((opt) => {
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
  }

  async function renderExam(article, id) {
    const data = await ensureExams();
    const exam = data.exams.find((e) => e.id === id);
    if (!exam) { article.textContent = "Examen no encontrado."; return; }
    const st = getState();
    const shell = el("div", { class: "aed-shell" });
    const pill = el("span", { class: "aed-pill", text: st.exams?.[id]?.passed ? "Aprobado ✓" : "Pendiente" });
    shell.appendChild(el("section", { class: "aed-hero" }, [
      el("p", { class: "aed-kicker", text: exam.isFinal ? "Certamen de elección y justificación" : `Examen ${exam.moduleCode}` }),
      el("h1", { text: exam.title }),
      el("p", { text: exam.description }),
      el("div", { class: "aed-meta" }, [pill]),
    ]));
    const chosen = {};
    exam.questions.forEach((q, qi) => {
      const card = el("div", { class: "aed-quiz-card" });
      card.appendChild(el("p", { style: "margin:0;font-weight:600;", text: `${qi + 1}. ${q.prompt}` }));
      const opts = el("div", { class: "aed-quiz-options" }), fb = el("div", { class: "aed-feedback", hidden: true });
      q.options.forEach((opt) => {
        const btn = el("button", { type: "button", class: "aed-quiz-opt", text: opt.text, onclick: () => {
          chosen[qi] = opt.id;
          opts.querySelectorAll(".aed-quiz-opt").forEach((b) => b.classList.remove("is-correct", "is-wrong"));
          const ok = opt.id === q.answer;
          btn.classList.add(ok ? "is-correct" : "is-wrong");
          fb.hidden = false; fb.textContent = `${ok ? "✓ Correcto. " : "✗ Revisa esto. "}${opt.feedback || ""}`;
        }});
        opts.appendChild(btn);
      });
      card.append(opts, fb); shell.appendChild(card);
    });
    if (exam.tradeoffNote) {
      shell.appendChild(el("details", { class: "aed-card aed-details" }, [el("summary", { text: "Soluciones alternativas y justificación de costos" }), el("p", { style: "margin:0.4rem 0 0;", text: exam.tradeoffNote })]));
    }
    shell.appendChild(el("div", { class: "aed-btn-row" }, [el("button", { type: "button", class: "aed-btn aed-btn-primary", text: "Registrar resultado", onclick: () => {
      const hits = exam.questions.filter((q, qi) => chosen[qi] === q.answer).length;
      const passed = hits === exam.questions.length;
      const cur = getState(); cur.exams = cur.exams || {}; cur.exams[id] = { passed, hits, total: exam.questions.length }; saveState(cur);
      pill.textContent = passed ? `Aprobado ✓ (${hits}/${exam.questions.length})` : `${hits}/${exam.questions.length}`;
      PyBook.nav?.renderSidebar?.();
    }})]));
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
