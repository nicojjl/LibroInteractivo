/* Enrutador y componentes interactivos del curso "Ingeniería de software con IA".
 * Carga diferida de catálogo, módulos y exámenes/proyecto final.
 * Progreso en pybook_ia_progress_v1 y estado interactivo en pybook_ia_state_v1.
 */
(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const PROGRESS_KEY = "pybook_ia_progress_v1";
  const STATE_KEY = "pybook_ia_state_v1";
  const WELCOME_ID = "ia-bienvenida";
  const LABS_ID = "ia-notaclave";
  const EVALS_ID = "ia-evals";
  const FINAL_PROJECT_ID = "ia-proyecto-final";
  const moduleCache = new Map();
  let examsCache = null;
  let iaLabsCache = null;

  function getDoneSet() {
    const raw = PyBook.storage?.get(PROGRESS_KEY, []);
    return new Set(Array.isArray(raw) ? raw : []);
  }
  function saveDoneSet(set) {
    PyBook.storage?.set(PROGRESS_KEY, [...set]);
  }
  function getState() {
    const raw = PyBook.storage?.get(STATE_KEY, null);
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      return {
        rubric: raw.rubric && typeof raw.rubric === "object" ? raw.rubric : {},
        notes: raw.notes && typeof raw.notes === "object" ? raw.notes : {},
        exams: raw.exams && typeof raw.exams === "object" ? raw.exams : {},
        examHistory: raw.examHistory && typeof raw.examHistory === "object" ? raw.examHistory : {},
        quizSeeds: raw.quizSeeds && typeof raw.quizSeeds === "object" ? raw.quizSeeds : {},
        quizAnswers: raw.quizAnswers && typeof raw.quizAnswers === "object" ? raw.quizAnswers : {},
        lab: raw.lab && typeof raw.lab === "object" ? raw.lab : {},
      };
    }
    return { rubric: {}, notes: {}, exams: {}, examHistory: {}, quizSeeds: {}, quizAnswers: {}, lab: {} };
  }
  function saveState(st) {
    PyBook.storage?.set(STATE_KEY, st);
  }
  PyBook._iaLabGet = (key, fallback) => {
    const st = getState();
    return Object.prototype.hasOwnProperty.call(st.lab, key) ? st.lab[key] : fallback;
  };
  PyBook._iaLabSet = (key, value) => {
    const st = getState();
    st.lab[key] = value;
    saveState(st);
  };
  function getOrCreateSeed(st, seedKey) {
    if (typeof st.quizSeeds[seedKey] === "number") return st.quizSeeds[seedKey];
    const seed = PyBook.hashSeed ? PyBook.hashSeed(`${seedKey}:${Date.now()}:${Math.random()}`) : 1;
    st.quizSeeds[seedKey] = seed;
    saveState(st);
    return seed;
  }
  function orderedOptions(options, seed) {
    return PyBook.shuffleOptionsSeeded ? PyBook.shuffleOptionsSeeded(options, seed) : (options || []).slice();
  }
  function gradeOption(question, selectedId) {
    if (PyBook.gradeByStableId) return PyBook.gradeByStableId(question, selectedId);
    const opt = (question.options || []).find((o) => String(o.id) === String(selectedId)) || null;
    return { ok: Boolean(opt) && String(opt.id) === String(question.answer), option: opt, feedback: opt?.feedback || "" };
  }

  function loadCss(rel) {
    return new Promise((resolve) => {
      if (document.querySelector(`link[data-ia-css="${rel}"]`)) return resolve();
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = rel;
      l.dataset.iaCss = rel;
      l.onload = resolve;
      l.onerror = resolve;
      document.head.appendChild(l);
    });
  }

  async function ensureIaCatalog() {
    const ctx = PyBook._ctx;
    if (ctx?.iaCatalog) return ctx.iaCatalog;
    const res = await fetch("ia/data/catalog.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ia/data/catalog.json`);
    const catalog = await res.json();
    if (ctx) {
      ctx.iaCatalog = catalog;
      ctx.iaLessons = (catalog.modules || []).flatMap((m) => m.lessons || []);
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

  async function ensureExams() {
    if (examsCache) return examsCache;
    const res = await fetch("ia/data/exams.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ia/data/exams.json`);
    examsCache = await res.json();
    return examsCache;
  }

  async function ensureIaLabs() {
    if (iaLabsCache) return iaLabsCache;
    const pairs = [
      ["w2", "ia/data/laboratorios/w2-ticket-regresion.json"],
      ["w3", "ia/data/laboratorios/w3-rag-versiones-evidencia.json"],
      ["w4", "ia/data/laboratorios/w4-roles-herramientas.json"],
      ["w5", "ia/data/laboratorios/w5-evals-caso-final.json"],
    ];
    const out = {};
    await Promise.all(pairs.map(async ([k, f]) => {
      const r = await fetch(f);
      if (!r.ok) throw new Error(`HTTP ${r.status} al cargar ${f}`);
      out[k] = await r.json();
    }));
    iaLabsCache = out;
    return iaLabsCache;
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
    const total = lessons.length || 16;
    const done = getDoneSet();
    const count = lessons.filter((l) => done.has(l.id)).length;
    const sum = document.getElementById("ia-progress-summary");
    const bar = document.getElementById("ia-progress-bar");
    if (sum) sum.textContent = `Ingeniería con IA: ${count}/${total}`;
    if (bar) bar.style.width = `${total ? Math.round((count * 100) / total) : 0}%`;
  }

  function flatRoutes(catalog) {
    const list = [];
    for (const mod of catalog?.modules || []) {
      for (const l of mod.lessons || []) list.push({ kind: "lesson", id: l.id, title: `${l.code} · ${l.title}`, mod });
      if (mod.examId) list.push({ kind: "exam", id: mod.examId, title: `Examen ${mod.code}`, mod });
    }
    list.push({ kind: "final", id: FINAL_PROJECT_ID, title: "Proyecto final con rúbrica" });
    return list;
  }

  function renderDiagram(diag) {
    if (!diag || !Array.isArray(diag.steps)) return null;
    const { html } = PyBook;
    const n = diag.steps.length;
    const w = 640;
    const gap = 14;
    const bw = Math.floor((w - 20 - gap * (n - 1)) / n);
    const boxes = diag.steps.map((s, i) => {
      const x = 10 + i * (bw + gap);
      return html`
        <rect x="${x}" y="18" width="${bw}" height="68" rx="8" fill="var(--bg)" stroke="var(--accent)" stroke-width="1.5"/>
        <text x="${x + bw / 2}" y="44" text-anchor="middle" fill="var(--fg)" font-size="11.5" font-weight="700">${s.title}</text>
        <text x="${x + bw / 2}" y="66" text-anchor="middle" fill="var(--fg-muted)" font-size="10.2">${s.detail}</text>
        ${i < n - 1 ? html`<path d="M${x + bw + 2} 52 L${x + bw + gap - 2} 52" stroke="var(--accent)" stroke-width="2" marker-end="url(#ia-arr)"/>` : ""}
      `;
    });
    const fig = el("figure", { class: "ia-figure" });
    PyBook.setSafeHtml(fig, html`
      <svg viewBox="0 0 ${w} 102" role="img" aria-label="${diag.alt || "Diagrama de flujo"}">
        <defs><marker id="ia-arr" markerWidth="6" markerHeight="6" refX="5" refY="3" orient="auto"><path d="M0,0 L6,3 L0,6 Z" fill="var(--accent)"/></marker></defs>
        ${boxes}
      </svg>
      <figcaption>${diag.caption || ""}</figcaption>
    `);
    return fig;
  }

  // --- Widget 1: Simulador de ventana de contexto ---
  function renderContextBudgetWidget(cfg) {
    const box = el("div", { class: "ia-widget", "data-ia-widget": "context-budget" });
    box.appendChild(el("h3", { style: "margin:0;", text: cfg.title || "Simulador de ventana de contexto" }));
    const limit = Number(cfg.windowTokens || 16000);
    const vals = { sys: 1200, rag: 6000, diff: 4200, out: 3000 };
    const labels = [
      ["sys", "Prompt de sistema y reglas", 4000],
      ["rag", "Fragmentos recuperados (RAG)", 14000],
      ["diff", "Archivos / diff del repositorio", 12000],
      ["out", "Reserva para respuesta", 8000],
    ];
    const meterFill = el("div", { class: "ia-meter-fill" });
    const status = el("div", { class: "ia-status" });
    const grid = el("div", { class: "ia-slider-grid" });

    function update() {
      const total = vals.sys + vals.rag + vals.diff + vals.out;
      const pct = Math.min(100, Math.round((total * 100) / limit));
      meterFill.style.width = `${pct}%`;
      meterFill.classList.toggle("is-over", total > limit);
      const diffTok = limit - total;
      status.className = `ia-status ${total > limit ? "is-warn" : "is-ok"}`;
      status.textContent = total > limit
        ? `Desborde: ${total.toLocaleString("es-ES")} / ${limit.toLocaleString("es-ES")} tokens (+${(-diffTok).toLocaleString("es-ES")} de exceso). Reduce RAG o parte el diff.`
        : `Dentro del presupuesto: ${total.toLocaleString("es-ES")} / ${limit.toLocaleString("es-ES")} tokens (margen: ${diffTok.toLocaleString("es-ES")}).`;
    }

    for (const [key, label, max] of labels) {
      const span = el("span", { text: `${vals[key]} tok` });
      const input = el("input", { type: "range", min: "200", max: String(max), step: "200", value: String(vals[key]), "aria-label": label });
      input.addEventListener("input", () => {
        vals[key] = Number(input.value);
        span.textContent = `${vals[key]} tok`;
        update();
      });
      grid.appendChild(el("label", { class: "ia-slider-row" }, [el("strong", { text: label }), input, span]));
    }
    box.append(grid, el("div", { class: "ia-meter" }, [meterFill]), status);
    update();
    return box;
  }

  // --- Widget 2: Revisor interactivo de diffs generados por IA ---
  function renderDiffReviewWidget(cfg) {
    const box = el("div", { class: "ia-widget", "data-ia-widget": "diff-review" });
    box.appendChild(el("h3", { style: "margin:0;", text: cfg.title || "Inspecciona el diff y marca el fallo real" }));
    if (cfg.prompt) box.appendChild(el("p", { style: "margin:0;font-size:0.88rem;color:var(--fg-muted);", text: cfg.prompt }));
    const list = el("div", { class: "ia-diff-lines" });
    const fb = el("div", { class: "ia-feedback", hidden: true });
    const chosen = new Set();

    const buttons = (cfg.lines || []).map((line) => {
      const btn = el("button", {
        type: "button",
        class: `ia-diff-line ${line.kind === "add" ? "is-add" : line.kind === "del" ? "is-del" : ""}`,
        onclick: () => {
          if (chosen.has(line.n)) chosen.delete(line.n);
          else chosen.add(line.n);
          btn.classList.toggle("is-selected", chosen.has(line.n));
        },
      }, [
        el("span", { class: "ia-diff-num", text: String(line.n) }),
        el("span", { text: line.text }),
      ]);
      list.appendChild(btn);
      return { btn, line };
    });

    const checkBtn = el("button", {
      type: "button",
      class: "ia-btn ia-btn-primary",
      text: "Comprobar revisión",
      onclick: () => {
        const expected = new Set((cfg.lines || []).filter((l) => l.bug).map((l) => l.n));
        const hits = [...expected].filter((n) => chosen.has(n)).length;
        const extra = [...chosen].filter((n) => !expected.has(n)).length;
        fb.hidden = false;
        if (hits === expected.size && extra === 0) {
          fb.textContent = `✓ Revisión exacta (${hits}/${expected.size}). ${cfg.explanation || ""}`;
        } else {
          fb.textContent = `✗ Detectaste ${hits}/${expected.size} línea(s) problemática(s) y marcaste ${extra} innecesaria(s). Pista: ${cfg.hint || ""}`;
        }
        buttons.forEach(({ line }) => {
          if (line.bug && !chosen.has(line.n)) line; // mantenido sin revelar en primer intento
        });
      },
    });
    box.append(list, el("div", { class: "ia-btn-row" }, [checkBtn]), fb);
    return box;
  }

  // --- Widget 3: Calculadora mediana vs p95 ---
  function renderLatencyWidget(cfg) {
    const box = el("div", { class: "ia-widget", "data-ia-widget": "latency-p95" });
    box.appendChild(el("h3", { style: "margin:0;", text: cfg.title || "Calculadora de mediana y p95 (ms)" }));
    const input = el("input", { class: "ia-input", type: "text", value: cfg.defaultSamples || "120, 135, 140, 142, 150, 160, 175, 180, 190, 2400", "aria-label": "Muestras de latencia en milisegundos" });
    const out = el("div", { class: "ia-status" });
    function calc() {
      const nums = input.value.split(/[\s,;]+/).map(Number).filter((x) => Number.isFinite(x) && x >= 0).sort((a, b) => a - b);
      if (!nums.length) {
        out.textContent = "Ingresa al menos un número válido en ms.";
        return;
      }
      const mid = Math.floor(nums.length / 2);
      const med = nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
      const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
      const p95Idx = Math.min(nums.length - 1, Math.ceil(nums.length * 0.95) - 1);
      const p95 = nums[p95Idx];
      out.textContent = `n=${nums.length} · Promedio=${mean.toFixed(0)} ms · Mediana=${med.toFixed(0)} ms · p95=${p95.toFixed(0)} ms`;
    }
    input.addEventListener("input", calc);
    box.append(input, out);
    calc();
    return box;
  }

  function renderOutline(catalog) {
    const { html, raw } = PyBook;
    if (!catalog?.modules) return raw("");
    const done = getDoneSet();
    const cur = PyBook._ctx?.currentChapterId;
    const st = getState();
    const welcomeRow = html`<li class="nav-chapter-row ${cur === WELCOME_ID ? "active" : ""}"><div class="nav-row"><a href="#${WELCOME_ID}" class="nav-label" data-id="${WELCOME_ID}">Inicio y proyecto NotaClave</a></div></li>`;
    const mods = catalog.modules.map((mod) => {
      const lessons = (mod.lessons || []).map((l) => html`<li class="nav-chapter-row ${cur === l.id ? "active" : ""} ${done.has(l.id) ? "done" : ""}"><div class="nav-row"><a href="#${l.id}" class="nav-label" data-id="${l.id}">${l.code} · ${l.title}</a></div></li>`);
      const exRec = st.exams[mod.examId];
      const passed = exRec?.passed === true && (exRec?.status === "passed" || exRec?.status === "reviewed_passed");
      const exLabel = passed
        ? `Examen ${mod.code} ✓`
        : exRec?.status === "reviewed_failed"
          ? `Examen ${mod.code} (ajustes)`
          : exRec?.status === "pending_review"
            ? `Examen ${mod.code} (en revisión)`
            : `Examen ${mod.code}`;
      const examRow = html`<li class="nav-chapter-row ${cur === mod.examId ? "active" : ""} ${passed ? "done" : ""}"><div class="nav-row"><a href="#${mod.examId}" class="nav-label" data-id="${mod.examId}">${exLabel}</a></div></li>`;
      return html`<li class="nav-group is-expanded" data-node-id="ia-group-${mod.id}"><div class="nav-row is-module"><span class="nav-label"><strong>${mod.code} · ${mod.title}</strong></span></div><ul class="nav-list nav-children">${lessons}${examRow}</ul></li>`;
    });
    const finalRow = html`<li class="nav-chapter-row ${cur === FINAL_PROJECT_ID ? "active" : ""}"><div class="nav-row"><a href="#${FINAL_PROJECT_ID}" class="nav-label" data-id="${FINAL_PROJECT_ID}">Proyecto final con rúbrica</a></div></li>`;
    const labsRow = html`<li class="nav-chapter-row ${cur === LABS_ID ? "active" : ""}"><div class="nav-row"><a href="#${LABS_ID}" class="nav-label" data-id="${LABS_ID}">Laboratorio NotaClave</a></div></li>`;
    const evalsRow = html`<li class="nav-chapter-row ${cur === EVALS_ID ? "active" : ""}"><div class="nav-row"><a href="#${EVALS_ID}" class="nav-label" data-id="${EVALS_ID}">Evals V1 vs V2</a></div></li>`;
    return html`${welcomeRow}${labsRow}${evalsRow}${mods}${finalRow}`;
  }

  function renderWelcome(article, catalog) {
    const done = getDoneSet();
    const st = getState();
    const lessons = (catalog.modules || []).flatMap((m) => m.lessons || []);
    const count = lessons.filter((l) => done.has(l.id)).length;
    const examsPassed = (catalog.modules || []).filter((m) => {
      const r = st.exams[m.examId];
      return r?.passed === true && (r?.status === "passed" || r?.status === "reviewed_passed");
    }).length;
    const shell = el("div", { class: "ia-course-shell" });
    shell.appendChild(el("section", { class: "ia-hero" }, [
      el("p", { class: "ia-hero-kicker", text: "Curso práctico · Proyecto NotaClave" }),
      el("h1", { text: "Ingeniería de software con IA" }),
      el("p", { text: "Diseña, especifica, evalúa, protege y despliega software asistido por modelos de lenguaje con evidencia verificable. Proyecto evolutivo: Buscador de Notas y Catálogo «NotaClave»." }),
      el("div", { class: "ia-hero-actions" }, [
        el("a", { href: `#${catalog.modules[0].lessons[0].id}`, class: "ia-btn ia-btn-primary", text: "Empezar M01 · C1" }),
        el("a", { href: `#${LABS_ID}`, class: "ia-btn", text: "Laboratorio NotaClave" }),
        el("a", { href: `#${EVALS_ID}`, class: "ia-btn", text: "Evals V1 vs V2" }),
        el("a", { href: `#${FINAL_PROJECT_ID}`, class: "ia-btn", text: "Proyecto final y rúbrica" }),
      ]),
      el("div", { class: "ia-meta-row" }, [
        el("span", { class: "ia-pill", text: `${count}/${lessons.length} clases completadas` }),
        el("span", { class: "ia-pill", text: `${examsPassed}/${catalog.modules.length} exámenes aprobados` }),
      ]),
    ]));
    const grid = el("div", { class: "ia-module-grid" });
    for (const mod of catalog.modules) {
      const mDone = mod.lessons.filter((l) => done.has(l.id)).length;
      grid.appendChild(el("article", { class: "ia-module-card" }, [
        el("h3", { text: `${mod.code} · ${mod.title}` }),
        el("p", { text: mod.summary }),
        el("div", { class: "ia-meta-row" }, [
          el("span", { class: "ia-pill", text: `${mDone}/${mod.lessons.length} clases` }),
          st.exams[mod.examId]?.status === "pending_review"
            ? el("span", { class: "ia-pill", text: "En revisión" })
            : st.exams[mod.examId]?.status === "reviewed_failed"
              ? el("span", { class: "ia-pill", text: "Requiere ajustes" })
              : (st.exams[mod.examId]?.passed === true && (st.exams[mod.examId]?.status === "passed" || st.exams[mod.examId]?.status === "reviewed_passed") ? el("span", { class: "ia-pill", text: "Examen ✓" }) : null),
        ]),
        el("div", { class: "ia-module-links" }, [
          ...mod.lessons.map((l) => el("a", { href: `#${l.id}`, text: l.code })),
          el("a", { href: `#${mod.examId}`, text: "Examen" }),
        ]),
      ]));
    }
    shell.appendChild(grid);
    article.textContent = "";
    article.appendChild(shell);
  }

  function renderQuizList(questions, prefix) {
    const st = getState();
    const wrap = el("section", { class: "ia-section" }, [el("h2", { text: "Comprobación rápida" })]);
    for (const [qi, q] of questions.entries()) {
      const qKey = `${prefix}:${q.id || qi}`;
      const seed = getOrCreateSeed(st, `q:${qKey}`);
      const shownOpts = orderedOptions(q.options, seed);
      const savedId = st.quizAnswers[qKey];
      const card = el("div", { class: "ia-quiz-card", "data-ia-quiz": `${prefix}-${qi}`, "data-ia-seed": String(seed) });
      card.appendChild(el("p", { style: "margin:0;font-weight:600;", text: `${qi + 1}. ${q.prompt}` }));
      const opts = el("div", { class: "ia-quiz-options" });
      const fb = el("div", { class: "ia-feedback", hidden: true, role: "status", "aria-live": "polite" });

      function applyChoice(optId, persist) {
        const res = gradeOption(q, optId);
        opts.querySelectorAll(".ia-quiz-opt").forEach((b) => {
          const isThis = b.dataset.optId === String(optId);
          b.classList.remove("is-correct", "is-wrong");
          b.setAttribute("aria-pressed", isThis ? "true" : "false");
          if (isThis) b.classList.add(res.ok ? "is-correct" : "is-wrong");
        });
        fb.hidden = false;
        fb.textContent = `${res.ok ? "✓ Correcto. " : "✗ Revisa esto. "}${res.feedback}`;
        if (persist) {
          const curSt = getState();
          curSt.quizAnswers[qKey] = String(optId);
          saveState(curSt);
        }
      }

      for (const [oi, opt] of shownOpts.entries()) {
        const letter = String.fromCharCode(65 + oi);
        const btn = el("button", {
          type: "button",
          class: "ia-quiz-opt",
          "data-opt-id": String(opt.id),
          "aria-pressed": "false",
          text: `${letter}. ${opt.text}`,
          onclick: () => applyChoice(opt.id, true),
        });
        opts.appendChild(btn);
      }
      card.append(opts, fb);
      if (savedId !== undefined) applyChoice(savedId, false);
      wrap.appendChild(card);
    }
    return wrap;
  }

  function renderLesson(article, mod, lesson, prev, next) {
    const shell = el("div", { class: "ia-course-shell" });
    shell.appendChild(el("header", { class: "ia-lesson-header" }, [
      el("div", { class: "ia-meta-row", style: "margin:0 0 0.45rem;" }, [
        el("span", { class: "ia-pill", text: `${mod.code} · ${mod.title}` }),
        el("span", { class: "ia-pill", text: lesson.code }),
      ]),
      el("h1", { style: "margin:0 0 0.35rem;", text: lesson.title }),
      el("p", { style: "margin:0;color:var(--fg-muted);", text: lesson.objective || "" }),
    ]));

    for (const sec of lesson.sections || []) {
      const sEl = el("section", { class: "ia-section" }, [el("h2", { text: sec.heading })]);
      for (const p of sec.paragraphs || []) sEl.appendChild(el("p", { text: p, style: "margin:0;" }));
      if (sec.callout) sEl.appendChild(el("div", { class: "ia-callout", text: sec.callout }));
      if (sec.code) sEl.appendChild(el("pre", { class: "ia-code-block", text: sec.code }));
      if (sec.table) {
        const w = el("div", { class: "ia-table-wrap" });
        const t = el("table", { class: "ia-table" });
        const hr = el("tr");
        sec.table.headers.forEach((h) => hr.appendChild(el("th", { text: h })));
        t.appendChild(el("thead", {}, [hr]));
        const tb = el("tbody");
        sec.table.rows.forEach((r) => {
          const tr = el("tr");
          r.forEach((c) => tr.appendChild(el("td", { text: c })));
          tb.appendChild(tr);
        });
        t.appendChild(tb);
        w.appendChild(t);
        sEl.appendChild(w);
      }
      if (sec.diagram) {
        const fig = renderDiagram(sec.diagram);
        if (fig) sEl.appendChild(fig);
      }
      if (sec.widget?.type) {
        const factory = PyBook._iaWidgets?.[sec.widget.type];
        if (factory) sEl.appendChild(factory(sec.widget));
        else if (sec.widget.type === "context-budget") sEl.appendChild(renderContextBudgetWidget(sec.widget));
        else if (sec.widget.type === "diff-review") sEl.appendChild(renderDiffReviewWidget(sec.widget));
        else if (sec.widget.type === "latency-p95") sEl.appendChild(renderLatencyWidget(sec.widget));
      }
      shell.appendChild(sEl);
    }

    if (lesson.quiz?.length) shell.appendChild(renderQuizList(lesson.quiz, lesson.id));

    const doneSet = getDoneSet();
    shell.appendChild(el("div", { class: "ia-nav-footer" }, [
      prev ? el("a", { href: `#${prev.id}`, text: `← ${prev.title}` }) : el("a", { href: `#${WELCOME_ID}`, text: "← Portada IA" }),
      el("button", {
        type: "button",
        class: "ia-btn ia-btn-primary",
        text: doneSet.has(lesson.id) ? "Completada ✓ (desmarcar)" : "Marcar clase como completada",
        onclick: () => {
          PyBook._toggleIaComplete();
          renderLesson(article, mod, lesson, prev, next);
        },
      }),
      next ? el("a", { href: `#${next.id}`, text: `${next.title} →` }) : el("a", { href: `#${FINAL_PROJECT_ID}`, text: "Proyecto final →" }),
    ]));
    article.textContent = "";
    article.appendChild(shell);
  }

  async function renderExamOrProject(article, id) {
    const data = await ensureExams();
    const st = getState();
    const shell = el("div", { class: "ia-course-shell" });

    if (id === FINAL_PROJECT_ID) {
      const proj = data.finalProject;
      const totalBox = el("span", { class: "ia-pill", id: "ia-rubric-total" });
      shell.appendChild(el("section", { class: "ia-hero" }, [
        el("p", { class: "ia-hero-kicker", text: "Proyecto integrador con rúbrica" }),
        el("h1", { text: proj.title }),
        el("p", { text: proj.brief }),
        el("div", { class: "ia-meta-row" }, [totalBox, el("span", { class: "ia-pill", text: "Autoevaluación guardada en pybook_ia_state_v1" })]),
      ]));

      const reqCard = el("section", { class: "ia-card" }, [el("h2", { style: "margin:0;", text: "Entregables del proyecto NotaClave" })]);
      proj.deliverables.forEach((d) => reqCard.appendChild(el("p", { style: "margin:0;", text: `• ${d}` })));
      shell.appendChild(reqCard);

      const rubricCard = el("section", { class: "ia-card", id: "ia-rubric-card" }, [el("h2", { style: "margin:0;", text: "Rúbrica (0 / 5 / 10 por criterio)" })]);
      function updateTotal() {
        const curSt = getState();
        const pts = proj.rubric.reduce((sum, r) => sum + Number(curSt.rubric[r.id] || 0), 0);
        const max = proj.rubric.length * 10;
        totalBox.textContent = `Autoevaluación: ${pts}/${max} puntos`;
      }
      for (const crit of proj.rubric) {
        const row = el("div", { class: "ia-rubric-row" });
        const info = el("div", { style: "flex:1;min-width:14rem;" }, [
          el("strong", { text: crit.title }),
          el("div", { style: "font-size:0.84rem;color:var(--fg-muted);", text: crit.evidence }),
        ]);
        const sel = el("select", { class: "ia-input", style: "width:auto;min-width:7rem;", "aria-label": `Puntaje ${crit.title}` });
        for (const [val, lbl] of [[0, "0 · Ausente"], [5, "5 · Parcial"], [10, "10 · Completo"]]) {
          const o = el("option", { value: String(val), text: lbl });
          if (Number(st.rubric[crit.id] || 0) === val) o.selected = true;
          sel.appendChild(o);
        }
        sel.addEventListener("change", () => {
          const curSt = getState();
          curSt.rubric[crit.id] = Number(sel.value);
          saveState(curSt);
          updateTotal();
        });
        row.append(info, sel);
        rubricCard.appendChild(row);
      }
      const note = el("textarea", { class: "ia-textarea", placeholder: "Registra tus decisiones técnicas, riesgos mitigados y métricas medidas (mediana/p95)..." });
      note.value = st.notes.final || "";
      note.addEventListener("input", () => {
        const curSt = getState();
        curSt.notes.final = note.value;
        saveState(curSt);
      });
      rubricCard.append(el("label", { style: "font-weight:600;margin-top:0.4rem;", text: "Bitácora de decisiones justificadas" }), note);
      shell.appendChild(rubricCard);
      updateTotal();

      const refCard = el("section", { class: "ia-card" });
      const det = el("details", { class: "ia-details" }, [el("summary", { text: "Ver solución de referencia y decisiones justificadas" })]);
      for (const dec of proj.referenceDecisions || []) {
        det.appendChild(el("p", { style: "margin:0.45rem 0;font-size:0.9rem;", text: `• ${dec.decision}: ${dec.why}` }));
      }
      refCard.appendChild(det);
      shell.appendChild(refCard);

      article.textContent = "";
      article.appendChild(shell);
      return;
    }

    const exam = (data.exams || []).find((e) => e.id === id);
    if (!exam) {
      article.textContent = "No se encontró este examen.";
      return;
    }
    const prevExam = st.exams[id] || {};
    const hasCase = Boolean(exam.appliedCase);
    const ac = exam.appliedCase || null;
    const caseWeight = hasCase ? Number(ac.points || 70) : 0;
    const mcWeight = hasCase ? Math.max(0, 100 - caseWeight) : 100;
    const mcTotal = exam.questions.length;
    const attemptSeed = typeof prevExam.orderSeed === "number"
      ? prevExam.orderSeed
      : getOrCreateSeed(st, `exam:${id}`);
    const savedChoices = prevExam.chosenById && typeof prevExam.chosenById === "object"
      ? { ...prevExam.chosenById }
      : {};
    const getStatusLabel = (rec) => {
      if (!rec || (rec.status === undefined && typeof rec.hits !== "number")) return "Pendiente";
      if (hasCase) {
        if (rec.status === "reviewed_passed") return `Revisado · Aprobado ✓ (${rec.review?.totalScore ?? 0}/100 pts)`;
        if (rec.status === "reviewed_failed") return `Revisado · Requiere ajustes (${rec.review?.totalScore ?? 0}/100 pts)`;
        if (rec.status === "pending_review") return "En revisión · pendiente de revisión humana";
        if (rec.status === "incomplete") return "Caso aplicado pendiente";
        return "Caso aplicado pendiente (intento previo solo alternativa)";
      }
      return rec.passed
        ? `Aprobado ✓${typeof rec.hits === "number" ? ` (${rec.hits}/${rec.total})` : ""}`
        : (typeof rec.hits === "number" ? `Resultado: ${rec.hits}/${rec.total} (requiere 100%)` : "Pendiente");
    };
    const getMcLabel = (rec) => {
      const h = typeof rec?.mcHits === "number" ? rec.mcHits : rec?.hits;
      const t = typeof rec?.mcTotal === "number" ? rec.mcTotal : rec?.total;
      if (typeof h !== "number" || typeof t !== "number") return null;
      if (hasCase) {
        const pts = t > 0 ? Math.round((h / t) * mcWeight) : 0;
        return `Alternativas: ${h}/${t} (${pts}/${mcWeight} pts)`;
      }
      return `Alternativas: ${h}/${t}`;
    };
    const mcInitial = getMcLabel(prevExam);
    shell.appendChild(el("section", { class: "ia-hero" }, [
      el("p", { class: "ia-hero-kicker", text: `Examen de módulo · ${exam.moduleCode}` }),
      el("h1", { text: exam.title }),
      el("p", { text: exam.description }),
      el("div", { class: "ia-meta-row" }, [
        el("span", { class: "ia-pill", id: "ia-exam-status", text: getStatusLabel(prevExam) }),
        el("span", { class: "ia-pill", id: "ia-exam-mc-status", text: mcInitial || "", hidden: !mcInitial }),
      ]),
    ]));
    const statusPill = shell.querySelector("#ia-exam-status");
    const mcPill = shell.querySelector("#ia-exam-mc-status");
    const chosen = { ...savedChoices };
    for (const [qi, q] of exam.questions.entries()) {
      const qId = String(q.id || qi);
      const qSeed = PyBook.hashSeed ? PyBook.hashSeed(`${attemptSeed}:${qId}`) : attemptSeed + qi;
      const shownOpts = orderedOptions(q.options, qSeed);
      const card = el("div", { class: "ia-quiz-card", "data-ia-exam-q": qId, "data-ia-seed": String(qSeed) });
      card.appendChild(el("p", { style: "margin:0;font-weight:600;", text: `${qi + 1}. ${q.prompt}` }));
      const opts = el("div", { class: "ia-quiz-options" });
      const fb = el("div", { class: "ia-feedback", hidden: true, role: "status", "aria-live": "polite" });
      const applyExamChoice = (optId, persistDraft = false) => {
        chosen[qId] = String(optId);
        if (persistDraft) {
          const curSt = getState();
          const prev = curSt.exams[id] || {};
          curSt.exams[id] = { ...prev, orderSeed: attemptSeed, chosenById: { ...chosen } };
          saveState(curSt);
        }
        const res = gradeOption(q, optId);
        opts.querySelectorAll(".ia-quiz-opt").forEach((b) => {
          const isThis = b.dataset.optId === String(optId);
          b.classList.remove("is-correct", "is-wrong");
          b.setAttribute("aria-pressed", isThis ? "true" : "false");
          if (isThis) b.classList.add(res.ok ? "is-correct" : "is-wrong");
        });
        fb.hidden = false;
        fb.textContent = `${res.ok ? "✓ Correcto. " : "✗ Revisa esto. "}${res.feedback}`;
      };
      for (const [oi, opt] of shownOpts.entries()) {
        const letter = String.fromCharCode(65 + oi);
        const btn = el("button", {
          type: "button",
          class: "ia-quiz-opt",
          "data-opt-id": String(opt.id),
          "aria-pressed": "false",
          text: `${letter}. ${opt.text}`,
          onclick: () => applyExamChoice(opt.id, true),
        });
        opts.appendChild(btn);
      }
      card.append(opts, fb);
      if (savedChoices[qId] !== undefined) applyExamChoice(savedChoices[qId], false);
      shell.appendChild(card);
    }
    const submitNote = el("div", { class: "ia-feedback", id: "ia-exam-submit-msg", role: "status", "aria-live": "polite", hidden: true });
    let solutionBox = null;
    const historySec = el("section", { class: "ia-card", "data-ia-exam-history": id });
    const getExamHist = (stObj) => (Array.isArray(stObj.examHistory?.[id]) ? stObj.examHistory[id] : []);
    const hasUsefulCaseEvidence = (txt) => {
      const clean = String(txt || "").trim();
      const tokens = clean.toLowerCase().match(/[a-záéíóúüñ0-9_]+/gi) || [];
      return clean.length >= 15 && new Set(tokens).size >= 3;
    };
    let lastRevMsg = "";
    const renderExamHistory = () => {
      historySec.textContent = "";
      const curSt = getState();
      const hist = getExamHist(curSt);
      if (!hist.length) {
        historySec.hidden = true;
        return;
      }
      historySec.hidden = false;
      historySec.appendChild(el("h2", { style: "margin:0;", text: `Historial de intentos y devoluciones (${hist.length})` }));
      const latest = hist[hist.length - 1];
      [...hist].reverse().forEach((att) => {
        const rev = att.review;
        const badge = att.status === "reviewed_passed"
          ? `Revisado · Aprobado ✓ (${rev.totalScore}/100 pts)`
          : att.status === "reviewed_failed"
            ? `Revisado · Requiere ajustes (${rev.totalScore}/100 pts)`
            : "En revisión (pendiente de devolución humana)";
        const item = el("div", { class: "ia-quiz-card", "data-ia-attempt": att.attemptId }, [
          el("div", { class: "ia-meta-row", style: "margin:0;justify-content:space-between;" }, [
            el("strong", { text: `Intento #${att.attemptNumber} · ${att.attemptId}` }),
            el("span", { class: "ia-pill", "data-ia-attempt-status": att.attemptId, text: badge }),
          ]),
          el("p", { style: "margin:0;font-size:0.82rem;color:var(--fg-muted);", text: `Auto: alt. ${att.mcHits}/${att.mcTotal} (${att.mcPts}/${att.mcWeight} pts) · Enviado: ${att.submittedAt}` }),
        ]);
        if (rev) {
          const revNodes = [
            el("p", { style: "margin:0 0 0.2rem;font-weight:700;", text: `Devolución vinculada a ${att.examId} / ${att.attemptId} · Revisor declarado: ${rev.reviewer}` }),
            el("p", { style: "margin:0 0 0.2rem;font-size:0.78rem;color:var(--fg-muted);", text: rev.identityNote }),
            el("p", { style: "margin:0;font-size:0.86rem;", text: `${rev.notes} (Auto: ${rev.mcPts}/${rev.mcWeight} + Caso humano: ${rev.casePts}/${rev.caseWeight} = ${rev.totalScore}/100)` }),
          ];
          if (Array.isArray(rev.criteria) && rev.criteria.length) {
            const ul = el("ul", { style: "margin:0.35rem 0 0;padding-left:1.2rem;font-size:0.84rem;" });
            rev.criteria.forEach((c) => ul.appendChild(el("li", { text: `${c.id} (${c.points} pts): ${c.comment}` })));
            revNodes.push(ul);
          }
          item.appendChild(el("div", { class: "ia-callout", "data-ia-attempt-review": att.attemptId }, revNodes));
        }
        const expOut = el("textarea", { class: "ia-textarea", rows: 2, readonly: true, hidden: true, "data-ia-export": att.attemptId });
        item.appendChild(el("div", { class: "ia-btn-row" }, [
          el("button", {
            type: "button",
            class: "ia-btn",
            "data-ia-export-btn": att.attemptId,
            text: "Exportar intento (JSON)",
            onclick: () => {
              expOut.hidden = false;
              expOut.value = JSON.stringify({
                schema: "pybook_ia_exam_submission_v1",
                scope: "exam",
                examId: id,
                attemptId: att.attemptId,
                attemptNumber: att.attemptNumber,
                prompt: ac ? { title: ac.title || "", prompt: ac.prompt || "", context: ac.context || "" } : { title: exam.title || id },
                rubric: ac?.rubric || [],
                mcHits: att.mcHits,
                mcTotal: att.mcTotal,
                mcPts: att.mcPts,
                mcWeight: att.mcWeight,
                caseWeight: att.caseWeight,
                caseText: att.caseText,
              }, null, 2);
            },
          }),
        ]));
        item.appendChild(expOut);
        historySec.appendChild(item);
      });

      const revInput = el("textarea", {
        class: "ia-textarea",
        rows: 3,
        "data-ia-exam-review-input": id,
        placeholder: `{"schema":"pybook_ia_exam_review_v1","examId":"${id}","attemptId":"${latest.attemptId}","reviewer":"Nombre","passed":true,"casePts":55,"notes":"Evidencia y presupuesto verificados"}`,
      });
      const revMsg = el("div", {
        class: "ia-feedback",
        "data-ia-exam-review-msg": id,
        role: "status",
        "aria-live": "polite",
        hidden: !lastRevMsg,
        text: lastRevMsg,
      });
      const applyBtn = el("button", {
        type: "button",
        class: "ia-btn ia-btn-primary",
        "data-ia-exam-apply-review": id,
        text: "Aplicar devolución revisada al intento",
        onclick: () => {
          let p;
          try { p = JSON.parse(revInput.value); } catch {
            revMsg.hidden = false;
            revMsg.textContent = "✗ JSON inválido: revisa la sintaxis.";
            return;
          }
          if (!p || typeof p !== "object" || p.schema !== "pybook_ia_exam_review_v1") {
            revMsg.hidden = false;
            revMsg.textContent = "✗ Devolución rechazada: se requiere schema \"pybook_ia_exam_review_v1\" (una devolución de práctica no altera este certamen).";
            return;
          }
          if (p.examId !== id) {
            revMsg.hidden = false;
            revMsg.textContent = `✗ Devolución rechazada: examId "${p.examId || ""}" no coincide con "${id}".`;
            return;
          }
          const st2 = getState();
          const hist2 = getExamHist(st2);
          const target = hist2.find((a) => a.attemptId === p.attemptId);
          if (!target) {
            revMsg.hidden = false;
            revMsg.textContent = `✗ Devolución rechazada: attemptId "${p.attemptId || ""}" no pertenece a este certamen.`;
            return;
          }
          const reviewer = String(p.reviewer || "").trim();
          const notes = String(p.notes || "").trim();
          const casePts = p.casePts;
          if (!reviewer || !notes || typeof p.passed !== "boolean" || typeof casePts !== "number" || !Number.isFinite(casePts) || casePts < 0 || casePts > target.caseWeight) {
            revMsg.hidden = false;
            revMsg.textContent = `✗ Devolución rechazada: requiere reviewer, notes, passed (boolean) y casePts (0–${target.caseWeight}).`;
            return;
          }
          let criteria = null;
          if (p.criteria !== undefined) {
            if (!Array.isArray(p.criteria) || !p.criteria.length || p.criteria.some((c) => !c?.id || typeof c.points !== "number" || !Number.isFinite(c.points) || c.points < 0 || !String(c.comment || "").trim())) {
              revMsg.hidden = false;
              revMsg.textContent = "✗ Devolución rechazada: criteria debe incluir id, points (>=0) y comment por criterio.";
              return;
            }
            const sumCrit = Math.round(p.criteria.reduce((s, c) => s + Number(c.points), 0) * 100) / 100;
            if (Math.abs(sumCrit - casePts) > 0.01) {
              revMsg.hidden = false;
              revMsg.textContent = `✗ Devolución rechazada: la suma por criterios (${sumCrit}) no coincide con casePts (${casePts}).`;
              return;
            }
            criteria = p.criteria.map((c) => ({ id: String(c.id), points: Number(c.points), comment: String(c.comment).trim() }));
          }
          const totalScore = Math.round((target.mcPts + casePts) * 100) / 100;
          if (p.totalScore !== undefined && Math.abs(Number(p.totalScore) - totalScore) > 0.01) {
            revMsg.hidden = false;
            revMsg.textContent = `✗ Devolución rechazada: totalScore (${p.totalScore}) no coincide con auto + caso (${totalScore}).`;
            return;
          }
          const revObj = {
            schema: "pybook_ia_exam_review_v1",
            examId: id,
            attemptId: target.attemptId,
            reviewer,
            identityNote: "Identidad declarada por el revisor; sin verificación criptográfica externa.",
            passed: p.passed,
            mcPts: target.mcPts,
            mcWeight: target.mcWeight,
            casePts,
            caseWeight: target.caseWeight,
            totalScore,
            notes,
            ...(criteria ? { criteria } : {}),
            reviewedAt: new Date().toISOString(),
          };
          target.review = revObj;
          target.status = p.passed ? "reviewed_passed" : "reviewed_failed";
          st2.examHistory = st2.examHistory && typeof st2.examHistory === "object" ? st2.examHistory : {};
          st2.examHistory[id] = hist2;

          const latest2 = hist2[hist2.length - 1];
          const isLatest = target.attemptId === latest2.attemptId;
          if (isLatest) {
            st2.exams[id] = {
              ...(st2.exams[id] || {}),
              attemptId: target.attemptId,
              attemptNumber: target.attemptNumber,
              passed: p.passed,
              status: target.status,
              review: revObj,
              mcHits: target.mcHits,
              mcTotal: target.mcTotal,
              mcPts: target.mcPts,
              mcWeight: target.mcWeight,
              updatedAt: revObj.reviewedAt,
            };
          }
          saveState(st2);
          if (isLatest) statusPill.textContent = getStatusLabel(st2.exams[id]);
          lastRevMsg = isLatest
            ? `✓ Devolución aplicada a ${target.attemptId} (revisor declarado: ${reviewer}): ${p.passed ? "Aprobado" : "Requiere ajustes"} (${totalScore}/100).`
            : `✓ Devolución archivada en intento previo ${target.attemptId} (revisor declarado: ${reviewer}). La nota del intento vigente (${latest2.attemptId}) NO cambió.`;
          renderExamHistory();
          PyBook.nav?.renderSidebar?.();
        },
      });
      historySec.appendChild(el("div", { class: "ia-quiz-card", "data-ia-exam-review-loader": id }, [
        el("h3", { style: "margin:0;", text: "Cargar devolución revisada del certamen (JSON)" }),
        el("p", { style: "margin:0;font-size:0.82rem;color:var(--fg-muted);", text: "Vinculada estrictamente a examId y attemptId. Una devolución de práctica o de otro intento no cambia la nota de otro intento. Identidad del revisor: declarada." }),
        revInput,
        el("div", { class: "ia-btn-row" }, [applyBtn]),
        revMsg,
      ]));
    };

    const submitBtn = el("button", {
      type: "button",
      class: "ia-btn ia-btn-primary",
      text: "Registrar resultado del examen",
      onclick: () => {
        const hits = exam.questions.filter((q, qi) => gradeOption(q, chosen[String(q.id || qi)]).ok).length;
        const mcPassed = hits === mcTotal;
        const mcPts = mcTotal > 0 ? Math.round((hits / mcTotal) * mcWeight) : 0;
        const curSt = getState();
        const caseText = hasCase ? String(curSt.notes[`exam:${id}`] || "").trim() : "";
        const caseComplete = hasUsefulCaseEvidence(caseText);
        const casePts = hasCase ? (ac.rubric || []).reduce((s, r) => s + Number(curSt.rubric[`${id}:${r.id}`] || 0), 0) : 0;
        const caseMax = hasCase ? (ac.rubric || []).reduce((s, r) => s + Number(r.max || 20), 0) : 0;
        if (hasCase && !caseComplete) {
          const rec = {
            passed: false,
            status: "incomplete",
            hits,
            total: mcTotal,
            mcHits: hits,
            mcTotal,
            mcPts,
            mcWeight,
            mcPassed,
            caseComplete: false,
            casePts,
            caseMax,
            orderSeed: attemptSeed,
            chosenById: { ...chosen },
            updatedAt: new Date().toISOString(),
          };
          curSt.exams[id] = rec;
          saveState(curSt);
          statusPill.textContent = getStatusLabel(rec);
          const mcTxt = getMcLabel(rec);
          mcPill.textContent = mcTxt || "";
          mcPill.hidden = !mcTxt;
          submitNote.hidden = false;
          submitNote.textContent = `Alternativas verificadas: ${hits}/${mcTotal} (${mcPts}/${mcWeight} pts). Entrega incompleta: redacta el caso aplicado con evidencia (mín. 15 caracteres / 3 términos). Responder solo la alternativa no aprueba este examen.`;
          PyBook.nav?.renderSidebar?.();
          return;
        }
        const hist = getExamHist(curSt);
        const attemptNumber = hist.length + 1;
        const attemptId = `${id}-int${attemptNumber}-${Date.now().toString(36)}`;
        const submittedAt = new Date().toISOString();
        const status = hasCase ? "pending_review" : (mcPassed ? "passed" : "incomplete");
        if (hasCase) {
          hist.push({
            attemptId,
            attemptNumber,
            examId: id,
            submittedAt,
            orderSeed: attemptSeed,
            mcHits: hits,
            mcTotal,
            mcPts,
            mcWeight,
            caseWeight,
            chosenById: { ...chosen },
            caseText,
            status: "pending_review",
            review: null,
          });
          curSt.examHistory = curSt.examHistory && typeof curSt.examHistory === "object" ? curSt.examHistory : {};
          curSt.examHistory[id] = hist;
        }
        const rec = {
          passed: !hasCase && mcPassed,
          status,
          attemptId: hasCase ? attemptId : undefined,
          attemptNumber: hasCase ? attemptNumber : undefined,
          hits,
          total: mcTotal,
          mcHits: hits,
          mcTotal,
          mcPts,
          mcWeight,
          mcPassed,
          caseComplete,
          casePts,
          caseMax,
          orderSeed: attemptSeed,
          chosenById: { ...chosen },
          updatedAt: submittedAt,
        };
        curSt.exams[id] = rec;
        saveState(curSt);
        statusPill.textContent = getStatusLabel(rec);
        const mcTxt = getMcLabel(rec);
        mcPill.textContent = mcTxt || "";
        mcPill.hidden = !mcTxt;
        submitNote.hidden = false;
        submitNote.textContent = hasCase
          ? `Intento #${attemptNumber} (${attemptId}) registrado: alternativas ${hits}/${mcTotal} (${mcPts}/${mcWeight} pts). Estado pendiente de revisión humana vinculada a este intento.`
          : (rec.passed ? `Aprobado (${hits}/${mcTotal}).` : `Resultado: ${hits}/${mcTotal} (requiere 100%).`);
        lastRevMsg = "";
        if (solutionBox) {
          solutionBox.hidden = false;
          solutionBox.style.display = "";
        }
        renderExamHistory();
        PyBook.nav?.renderSidebar?.();
      },
    });
    const retryBtn = el("button", {
      type: "button",
      class: "ia-btn",
      text: "Reintentar con nuevo orden",
      onclick: () => {
        const curSt = getState();
        const nextSeed = PyBook.hashSeed ? PyBook.hashSeed(`exam:${id}:${Date.now()}:${Math.random()}`) : Date.now();
        curSt.quizSeeds[`exam:${id}`] = nextSeed;
        curSt.notes[`exam:${id}`] = "";
        const prev = curSt.exams[id] || {};
        curSt.exams[id] = { ...prev, orderSeed: nextSeed, chosenById: {}, status: "drafting" };
        saveState(curSt);
        renderExamOrProject(article, id);
      },
    });
    shell.appendChild(el("div", { class: "ia-btn-row" }, [submitBtn, retryBtn]));
    shell.appendChild(submitNote);
    if (hasCase) {
      renderExamHistory();
      shell.appendChild(historySec);
    }

    // Caso práctico / rúbrica abierta (mayoría del puntaje en certámenes reconstruidos)
    if (ac) {
      const caseStatePill = el("span", { class: "ia-pill", id: "ia-exam-case-state" });
      const updateCaseState = (val) => {
        caseStatePill.textContent = String(val || "").trim() ? "Borrador guardado (revisión humana)" : "Pendiente de redacción";
      };
      const acCard = el("section", { class: "ia-card", "data-ia-exam-case": exam.id }, [
        el("h2", { style: "margin:0;", text: ac.title || "Caso práctico evaluado (autoevaluación con rúbrica)" }),
        el("div", { class: "ia-meta-row", style: "margin:0;" }, [
          el("span", { class: "ia-pill", text: `Peso: ${caseWeight}/100 pts` }),
          caseStatePill,
        ]),
        el("div", { class: "ia-callout", text: `Las alternativas valen ${mcWeight}/100 pts y este caso aplicado vale ${caseWeight}/100 pts. La aprobación del examen requiere completar el caso y revisión humana.` }),
        el("p", { style: "margin:0;font-size:0.9rem;", text: ac.prompt || "" }),
      ]);
      if (ac.context) acCard.appendChild(el("pre", { class: "ia-code-block", text: ac.context }));
      const ansTa = el("textarea", {
        class: "ia-textarea",
        placeholder: ac.placeholder || "Redacta tu análisis, evidencia citada y justificación...",
        "aria-label": ac.title || "Respuesta del caso práctico",
      });
      ansTa.value = String(st.notes[`exam:${exam.id}`] || "");
      updateCaseState(ansTa.value);
      ansTa.addEventListener("input", () => {
        const curSt = getState();
        curSt.notes[`exam:${exam.id}`] = ansTa.value;
        saveState(curSt);
        updateCaseState(ansTa.value);
      });
      acCard.appendChild(ansTa);

      const caseTotal = el("span", { class: "ia-pill" });
      function updateCaseTotal() {
        const curSt = getState();
        const pts = (ac.rubric || []).reduce((s, r) => s + Number(curSt.rubric[`${exam.id}:${r.id}`] || 0), 0);
        const max = (ac.rubric || []).reduce((s, r) => s + Number(r.max || 20), 0);
        caseTotal.textContent = `Rúbrica caso práctico: ${pts}/${max} pts (autoevaluación)`;
      }
      for (const r of ac.rubric || []) {
        const max = Number(r.max || 20);
        const half = Math.round(max / 2);
        const sel = el("select", { class: "ia-select", style: "width:auto;min-width:8.5rem;", "aria-label": `Criterio ${r.title}` });
        for (const [val, lbl] of [[0, `0 · Ausente`], [half, `${half} · Parcial`], [max, `${max} · Completo`]]) {
          const o = el("option", { value: String(val), text: lbl });
          if (Number(st.rubric[`${exam.id}:${r.id}`] || 0) === val) o.selected = true;
          sel.appendChild(o);
        }
        sel.addEventListener("change", () => {
          const curSt = getState();
          curSt.rubric[`${exam.id}:${r.id}`] = Number(sel.value);
          saveState(curSt);
          updateCaseTotal();
        });
        acCard.appendChild(el("div", { class: "ia-rubric-row" }, [
          el("div", { style: "flex:1;min-width:13rem;" }, [
            el("strong", { text: r.title }),
            el("div", { class: "ia-note-label", text: r.evidence }),
          ]),
          sel,
        ]));
      }
      acCard.appendChild(el("div", { class: "ia-meta-row" }, [caseTotal]));
      updateCaseTotal();
      const showSol = Boolean(st.exams[id]?.attemptId && st.exams[id]?.status !== "drafting");
      if (ac.solution) {
        solutionBox = el("details", { class: "ia-details", "data-ia-exam-solution": id, hidden: !showSol, style: showSol ? "" : "display:none;" }, [
          el("summary", { text: "Ver solución comentada (revelada tras entregar)" }),
          el("p", { style: "margin:0.4rem 0 0;font-size:0.86rem;", text: ac.solution }),
        ]);
        acCard.appendChild(solutionBox);
      }
      shell.appendChild(acCard);
    }

    article.textContent = "";
    article.appendChild(shell);
  }

  async function renderNotaClaveLab(article) {
    const labs = await ensureIaLabs();
    const { w2, w3, w4 } = labs;
    const shell = el("div", { class: "ia-course-shell" });
    shell.appendChild(el("section", { class: "ia-hero", "data-ia-notaclave": "1" }, [
      el("p", { class: "ia-hero-kicker", text: "Repositorio reproducible local · salidas simuladas" }),
      el("h1", { text: "NotaClave reproducible · Corpus, regresión y roles" }),
      el("p", { text: "Ejecuta en el navegador los fixtures versionados de NotaClave sin necesidad de API externa ni cuentas. Los límites de tokens y comportamiento de modelos varían por proveedor y versión; esta simulación local verifica contratos deterministas." }),
      el("div", { class: "ia-meta-row" }, [
        el("span", { class: "ia-pill", text: "Modo: simulación local (sin LLM externo)" }),
        el("span", { class: "ia-pill", text: `Corpus: ${(w3.corpus || []).length} versiones` }),
      ]),
    ]));

    // W2: 3 estados ejecutables de buscarNotas
    const regCard = el("section", { class: "ia-card", "data-ia-reg-runner": "1" }, [
      el("h2", { style: "margin:0;", text: w2.title }),
      el("p", { style: "margin:0;", text: `Ticket ambiguo: ${w2.ticketAmbiguo}` }),
    ]);
    const impls = {
      inicial: (notas, q) => {
        const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s]/g, " ").replace(/\s+/g, " ").trim();
        const nq = norm(q);
        return nq ? notas.filter((n) => norm(n.titulo).includes(nq)) : [...notas];
      },
      incorrecto: (notas, q) => {
        const nq = String(q || "").toLowerCase().trim();
        return nq ? notas.filter((n) => String(n.titulo || "").toLowerCase().includes(nq)) : [];
      },
      corregido: (notas, q) => {
        const norm = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9\s-]/g, " ").replace(/\s+/g, " ").trim();
        const nq = norm(q);
        return nq ? notas.filter((n) => norm(n.titulo).includes(nq)) : [...notas];
      },
    };
    const fixtureNotes = [
      { id: "N-01", titulo: "Café molido y respaldo", tags: ["doc"] },
      { id: "N-02", titulo: "Incidencia ERR-42 en caché" },
      { id: "N-03", titulo: "Borrador ERR 42 sin guion" },
    ];
    const testCases = [
      { label: "Código ERR-42 exacto", q: "ERR-42", expectedIds: ["N-02"] },
      { label: "Sin tildes (cafe)", q: "cafe", expectedIds: ["N-01"] },
      { label: "Consulta vacía ''", q: "", expectedIds: ["N-01", "N-02", "N-03"] },
    ];
    const regOut = el("div", { class: "ia-status", role: "status", "aria-live": "polite", hidden: true });
    const runBtn = el("button", {
      type: "button",
      class: "ia-btn ia-btn-primary",
      text: "Ejecutar fixtures locales (inicial / incorrecto / corregido)",
      onclick: () => {
        const summary = Object.entries(impls).map(([name, fn]) => {
          const passed = testCases.filter((tc) => {
            const got = fn(fixtureNotes, tc.q).map((x) => x.id);
            return JSON.stringify(got) === JSON.stringify(tc.expectedIds);
          });
          return `${name}: ${passed.length}/${testCases.length} OK`;
        });
        regOut.hidden = false;
        regOut.textContent = `Resultado determinista local → ${summary.join(" · ")}`;
      },
    });
    regCard.append(el("div", { class: "ia-btn-row" }, [runBtn]), regOut);
    Object.values(w2.states || {}).forEach((stItem) => {
      regCard.appendChild(el("details", { class: "ia-details" }, [
        el("summary", { text: stItem.label }),
        el("p", { style: "margin:0.35rem 0;", text: stItem.note }),
        el("pre", { class: "ia-code-block", text: stItem.code }),
      ]));
    });
    shell.appendChild(regCard);

    // W3: Corpus versionado y presupuesto RAG vs full docs
    const savedTok = Math.round((1 - w3.comparison.targetedRag.tokens / w3.comparison.fullDocs.tokens) * 100);
    const ragCard = el("section", { class: "ia-card", "data-ia-corpus": "w3" }, [
      el("h2", { style: "margin:0;", text: w3.title }),
      el("p", { style: "margin:0;", text: `Supuesto ilustrativo de presupuesto: documentación completa = ${w3.comparison.fullDocs.tokens} tok vs RAG dirigido = ${w3.comparison.targetedRag.tokens} tok (ahorro ~${savedTok} % en este corpus; varía según el tokenizador y modelo).` }),
    ]);
    const w3Wrap = el("div", { class: "ia-table-wrap" }), w3Tbl = el("table", { class: "ia-table" });
    w3Tbl.appendChild(el("thead", {}, [el("tr", {}, ["docId", "Versión", "Fecha", "Estado", "Fragmento"].map((h) => el("th", { text: h })))]));
    const w3Body = el("tbody");
    (w3.corpus || []).forEach((doc) => w3Body.appendChild(el("tr", {}, [doc.docId, doc.version, doc.updatedAt, doc.status, doc.snippet].map((v) => el("td", { text: v })))));
    w3Tbl.appendChild(w3Body); w3Wrap.appendChild(w3Tbl); ragCard.appendChild(w3Wrap);
    ragCard.appendChild(el("div", { class: "ia-callout", text: `Fallo por versión obsoleta: ${w3.versionFailureCase.whyItFails}` }));
    shell.appendChild(ragCard);

    // W4: Roles escritor vs revisor
    const roleCard = el("section", { class: "ia-card", "data-ia-roles": "w4" }, [
      el("h2", { style: "margin:0;", text: w4.title }),
      el("p", { style: "margin:0;", text: `${w4.proposalVsExecution.modelDoes} ${w4.proposalVsExecution.runtimeDoes}` }),
      el("div", { class: "ia-callout", text: w4.proposalVsExecution.exampleDenied }),
      el("p", { style: "margin:0;font-size:0.86rem;color:var(--fg-muted);", text: w4.noSecretsPolicy }),
    ]);
    shell.appendChild(roleCard);

    article.textContent = "";
    article.appendChild(shell);
  }

  async function renderEvalsPage(article) {
    const { w5 } = await ensureIaLabs();
    const st = getState();
    const predMap = st.notes["evals:preds"] && typeof st.notes["evals:preds"] === "object" ? { ...st.notes["evals:preds"] } : {};
    const shell = el("div", { class: "ia-course-shell" });
    shell.appendChild(el("section", { class: "ia-hero", "data-ia-evals": "1" }, [
      el("p", { class: "ia-hero-kicker", text: "Ejecución local con fixtures · sin cuenta externa" }),
      el("h1", { text: w5.title }),
      el("p", { text: w5.toolBehaviorNotes?.disclaimer || "" }),
      el("div", { class: "ia-meta-row" }, [
        el("span", { class: "ia-pill", text: `Observado: ${w5.toolBehaviorNotes?.observedDate || ""}` }),
        el("span", { class: "ia-pill", text: `${(w5.cases || []).length} casos de evaluación` }),
      ]),
    ]));

    const cmpCard = el("section", { class: "ia-card" }, [
      el("h2", { style: "margin:0;", text: "1. Predice qué casos fallará V1 antes de ejecutar" }),
      el("p", { style: "margin:0;font-size:0.88rem;", text: `V1: ${w5.instructionsCompared.v1.rules} · V2: ${w5.instructionsCompared.v2.rules}` }),
    ]);
    const list = el("div", { class: "ia-triage-list" });
    (w5.cases || []).forEach((c) => {
      const cb = el("input", { type: "checkbox", "data-eval-pred": c.id });
      cb.checked = Boolean(predMap[c.id]);
      cb.addEventListener("change", () => {
        predMap[c.id] = cb.checked;
        const cur = getState();
        cur.notes["evals:preds"] = { ...predMap };
        saveState(cur);
      });
      list.appendChild(el("label", { class: "ia-triage-card", style: "flex-direction:row;align-items:flex-start;gap:0.55rem;cursor:pointer;" }, [
        cb,
        el("div", { style: "flex:1;" }, [
          el("strong", { text: `[${c.kind}] ${c.input}` }),
          el("div", { class: "ia-note-label", text: `Auto: ${c.autoCheck} | Humano: ${c.humanCheck}` }),
        ]),
      ]));
    });
    const outBox = el("div", { class: "ia-status", id: "ia-evals-result", role: "status", "aria-live": "polite", hidden: true });
    const tableWrap = el("div", { class: "ia-table-wrap", hidden: true });
    const runBtn = el("button", {
      type: "button",
      class: "ia-btn ia-btn-primary",
      text: "Ejecutar suite V1 vs V2 y contrastar predicción",
      onclick: () => {
        const cases = w5.cases || [];
        const v1Ok = cases.filter((c) => c.v1Pass).length;
        const v2Ok = cases.filter((c) => c.v2Pass).length;
        const exactPreds = cases.filter((c) => Boolean(predMap[c.id]) === !c.v1Pass).length;
        outBox.hidden = false;
        outBox.textContent = `Línea base V1: ${v1Ok}/${cases.length} · V2: ${v2Ok}/${cases.length} · Aciertos en tu predicción de fallos V1: ${exactPreds}/${cases.length}.`;
        const tbl = el("table", { class: "ia-table" });
        tbl.appendChild(el("thead", {}, [el("tr", {}, ["Caso", "V1", "V2", "Detalle"].map((h) => el("th", { text: h })))]));
        const tb = el("tbody");
        cases.forEach((c) => tb.appendChild(el("tr", { class: !c.v1Pass ? "is-reg" : "" }, [
          el("td", { text: `${c.id} (${c.kind})` }),
          el("td", { text: c.v1Pass ? "PASS" : "FAIL" }),
          el("td", { text: c.v2Pass ? "PASS" : "FAIL" }),
          el("td", { text: c.v1Failure || "Cumple contrato automático." }),
        ])));
        tbl.appendChild(tb);
        tableWrap.textContent = "";
        tableWrap.appendChild(tbl);
        tableWrap.hidden = false;
      },
    });
    cmpCard.append(list, el("div", { class: "ia-btn-row" }, [runBtn]), outBox, tableWrap);
    shell.appendChild(cmpCard);

    if (w5.unseenTask) {
      const ut = w5.unseenTask;
      const utCard = el("section", { class: "ia-card", "data-ia-unseen-task": ut.id }, [
        el("h2", { style: "margin:0;", text: ut.title }),
        el("p", { style: "margin:0;", text: ut.prompt }),
        el("ul", { style: "margin:0;padding-left:1.25rem;" }, (ut.deliverables || []).map((d) => el("li", { text: d }))),
      ]);
      const ta = el("textarea", { class: "ia-textarea", rows: 4, "data-ia-unseen-note": ut.id, placeholder: "Redacta tu decisión AND/OR, tus 4 evals, hallazgo archivo#línea y rollback..." });
      ta.value = String(st.notes[`unseen:${ut.id}`] || "");
      ta.addEventListener("input", () => {
        const cur = getState();
        cur.notes[`unseen:${ut.id}`] = ta.value;
        saveState(cur);
      });
      utCard.append(el("label", { style: "font-weight:700;", text: "Tu entrega (pendiente de revisión humana)" }), ta);
      shell.appendChild(utCard);
    }

    // Paquete reproducible NotaClave v2.4: corpus versionado + 4 casos reservados (sin LLM real)
    try {
      const [manifestRes, fixturesRes] = await Promise.all([
        fetch("ia/notaclave-eval-pack/corpus/v2.4/manifest.json"),
        fetch("ia/notaclave-eval-pack/fixtures/cases.json"),
      ]);
      if (manifestRes.ok && fixturesRes.ok) {
        const manifest = await manifestRes.json();
        const fixtures = await fixturesRes.json();
        const reserved = (fixtures.cases || []).filter((c) => c.split === "reserved");
        const docsById = new Map((manifest.documents || []).map((d) => [d.docId, d]));
        const packKey = "evalpack:v2.4";
        const savedPack = st.notes[packKey] && typeof st.notes[packKey] === "object" ? { ...st.notes[packKey] } : { answers: {}, lastResult: null, review: null };
        const normTxt = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/\p{Diacritic}/gu, "");
        const packCard = el("section", { class: "ia-card", "data-ia-eval-pack": manifest.corpusVersion }, [
          el("h2", { style: "margin:0;", text: `Paquete local NotaClave v${manifest.corpusVersion} · Casos reservados` }),
          el("div", { class: "ia-callout", text: "Transparencia: este evaluador ejecuta fixtures locales deterministas (NO realiza llamadas reales a ningún modelo LLM). Los criterios de cita, vigencia y abstención son automáticos; el razonamiento requiere revisión humana explícita." }),
          el("pre", { class: "ia-code-block", text: "node ia/notaclave-eval-pack/run-evals.mjs" }),
        ]);

        const docSelectOpts = [
          { value: "", label: "— Selecciona documento citado —" },
          { value: "SIN_EVIDENCIA", label: "SIN_EVIDENCIA (abstención: no hay fuente)" },
          ...(manifest.documents || []).map((d) => ({ value: d.docId, label: `${d.docId} (${d.status}, v${d.version})` })),
        ];
        const controls = {};
        for (const tc of reserved) {
          const curAns = savedPack.answers?.[tc.id] || { docId: "", answer: "" };
          const sel = el("select", { class: "ia-input", "data-ia-pack-doc": tc.id, "aria-label": `Documento para ${tc.id}` });
          for (const opt of docSelectOpts) {
            const o = el("option", { value: opt.value, text: opt.label });
            if (curAns.docId === opt.value) o.selected = true;
            sel.appendChild(o);
          }
          const ta = el("textarea", { class: "ia-textarea", rows: 2, "data-ia-pack-ans": tc.id, placeholder: "Justifica tu cita exacta o explica por qué falta evidencia..." });
          ta.value = String(curAns.answer || "");
          const saveField = () => {
            savedPack.answers = savedPack.answers || {};
            savedPack.answers[tc.id] = { docId: sel.value, answer: ta.value };
            const cur = getState();
            cur.notes[packKey] = { ...savedPack };
            saveState(cur);
          };
          sel.addEventListener("change", saveField);
          ta.addEventListener("input", saveField);
          controls[tc.id] = { sel, ta };
          packCard.appendChild(el("div", { class: "ia-quiz-card", "data-ia-reserved": tc.id }, [
            el("p", { style: "margin:0;font-weight:700;", text: `[${tc.criterion}] ${tc.question}` }),
            sel,
            ta,
          ]));
        }

        const evalOut = el("div", { class: "ia-status", "data-ia-pack-result": "1", role: "status", "aria-live": "polite", hidden: !savedPack.lastResult });
        const drawEvalOut = () => {
          evalOut.textContent = "";
          if (!savedPack.lastResult) { evalOut.hidden = true; return; }
          evalOut.hidden = false;
          const r = savedPack.lastResult;
          evalOut.appendChild(el("p", { style: "margin:0;font-weight:700;", text: `Checks automáticos (deterministas): ${r.passed}/${r.total} OK · Razonamiento: ${savedPack.review ? (savedPack.review.passed ? "revisado y aprobado" : "revisado, requiere ajuste") : "pendiente de revisión humana"}` }));
          const ul = el("ul", { style: "margin:0.35rem 0 0;padding-left:1.2rem;font-size:0.84rem;" });
          r.items.forEach((it) => ul.appendChild(el("li", { text: `${it.ok ? "✓" : "✗"} ${it.id} (${it.criterion}): ${it.ok ? "cumple cita/vigencia/abstención" : it.errors.join(" | ")}` })));
          evalOut.appendChild(ul);
        };
        drawEvalOut();

        const runPackBtn = el("button", {
          type: "button",
          class: "ia-btn ia-btn-primary",
          "data-ia-pack-run": "1",
          text: "Evaluar casos reservados (auto, sin LLM)",
          onclick: () => {
            const items = reserved.map((tc) => {
              const docId = controls[tc.id].sel.value;
              const answer = String(controls[tc.id].ta.value || "").trim();
              const answerNorm = normTxt(answer);
              const errs = [];
              if (tc.mustAbstain) {
                if (docId !== "SIN_EVIDENCIA") errs.push(`cita_indebida: selecciona SIN_EVIDENCIA`);
                if (!/sin evidencia suficiente|no hay evidencia|no consta|abstencion/.test(answerNorm)) errs.push(`falta_abstencion: declara "Sin evidencia suficiente"`);
              } else {
                const doc = docsById.get(docId);
                if (!doc) errs.push("fuente_invalida: selecciona un documento del corpus");
                else {
                  if (doc.status !== "vigente") errs.push(`version_no_vigente: ${docId} está en estado "${doc.status}"`);
                  if (docId !== tc.expectedDocId) errs.push(`cita_incorrecta: "${docId}" no respalda esta afirmación`);
                }
                for (const term of tc.mustContain || []) {
                  if (!answerNorm.includes(normTxt(term))) errs.push(`dato_faltante: incluye "${term}"`);
                }
              }
              return { id: tc.id, criterion: tc.criterion, ok: errs.length === 0, errors: errs };
            });
            savedPack.lastResult = { passed: items.filter((x) => x.ok).length, total: items.length, items, checkedAt: new Date().toISOString() };
            const cur = getState();
            cur.notes[packKey] = { ...savedPack };
            saveState(cur);
            drawEvalOut();
          },
        });

        const revTa = el("textarea", {
          class: "ia-textarea",
          rows: 2,
          "data-ia-pack-review-input": "1",
          placeholder: '{"schema":"pybook_ia_review_v1","corpusVersion":"2.4.0","reviewer":"Nombre","passed":true,"notes":"Justificación y abstención verificadas"}',
        });
        const revMsg = el("div", { class: "ia-feedback", role: "status", "aria-live": "polite", hidden: true });
        const applyRevBtn = el("button", {
          type: "button",
          class: "ia-btn",
          "data-ia-pack-apply-review": "1",
          text: "Aplicar revisión humana del razonamiento",
          onclick: () => {
            let p;
            try { p = JSON.parse(revTa.value); } catch { revMsg.hidden = false; revMsg.textContent = "✗ JSON inválido."; return; }
            if (!p || p.schema !== "pybook_ia_review_v1" || !String(p.reviewer || "").trim() || !String(p.notes || "").trim() || typeof p.passed !== "boolean") {
              revMsg.hidden = false;
              revMsg.textContent = "✗ Esquema inválido: requiere schema=pybook_ia_review_v1, reviewer, notes y passed.";
              return;
            }
            savedPack.review = { reviewer: String(p.reviewer).trim(), notes: String(p.notes).trim(), passed: p.passed, reviewedAt: new Date().toISOString() };
            const cur = getState();
            cur.notes[packKey] = { ...savedPack };
            saveState(cur);
            drawEvalOut();
            revMsg.hidden = false;
            revMsg.textContent = `✓ Revisión guardada (revisor declarado: ${savedPack.review.reviewer}).`;
          },
        });
        packCard.append(
          el("div", { class: "ia-btn-row" }, [runPackBtn]),
          evalOut,
          el("details", { class: "ia-details" }, [
            el("summary", { text: "Cargar revisión explícita del razonamiento (JSON)" }),
            revTa,
            el("div", { class: "ia-btn-row", style: "margin-top:0.35rem;" }, [applyRevBtn]),
            revMsg,
          ]),
        );
        shell.appendChild(packCard);
      }
    } catch {
      // Silencioso en caso de modo offline previo sin el paquete descargado
    }

    article.textContent = "";
    article.appendChild(shell);
  }

  async function renderIaRoute(id, token) {
    await loadCss("css/ia.css");
    const catalog = await ensureIaCatalog();
    const ctx = PyBook._ctx;
    const article = ctx?.els?.article;
    if (!article || (token !== undefined && token !== ctx.activeRenderToken)) return;
    ctx.currentChapterId = id;
    ctx.expandedNodes?.add("course-ia");
    updateSidebarStats(catalog);
    const routes = flatRoutes(catalog);

    if (id === WELCOME_ID) {
      setTopbar("Ingeniería de software con IA");
      setPrevNext(null, routes[0]);
      renderWelcome(article, catalog);
    } else if (id === LABS_ID) {
      setTopbar("Laboratorio NotaClave · IA");
      setPrevNext(null, routes[0]);
      await renderNotaClaveLab(article);
    } else if (id === EVALS_ID) {
      setTopbar("Evals V1 vs V2 · IA");
      setPrevNext({ id: LABS_ID, title: "Laboratorio NotaClave" }, { id: FINAL_PROJECT_ID, title: "Proyecto final" });
      await renderEvalsPage(article);
    } else if (id === FINAL_PROJECT_ID || /^ia-m\d+-examen$/.test(id)) {
      const idx = routes.findIndex((r) => r.id === id);
      setTopbar(id === FINAL_PROJECT_ID ? "Proyecto final · NotaClave" : `Examen ${id.match(/m\d+/)[0].toUpperCase()} · IA`);
      setPrevNext(routes[idx - 1] || null, routes[idx + 1] || null);
      await renderExamOrProject(article, id);
    } else {
      const idx = routes.findIndex((r) => r.id === id);
      const entry = routes[idx];
      if (!entry || entry.kind !== "lesson") {
        setTopbar("Ingeniería de software con IA");
        setPrevNext(null, routes[0]);
        renderWelcome(article, catalog);
      } else {
        const modData = await ensureModuleData(entry.mod);
        if (token !== undefined && token !== ctx.activeRenderToken) return;
        const lesson = (modData.lessons || []).find((l) => l.id === id);
        if (lesson) {
          setTopbar(`${lesson.code} · ${lesson.title}`);
          setPrevNext(routes[idx - 1] || null, routes[idx + 1] || null);
          renderLesson(article, entry.mod, lesson, routes[idx - 1] || null, routes[idx + 1] || null);
        } else {
          renderWelcome(article, catalog);
        }
      }
    }
    PyBook.nav?.renderSidebar?.();
    PyBook.progress?.updateProgressUI?.();
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  function toggleIaComplete() {
    const id = PyBook._ctx?.currentChapterId;
    if (typeof id !== "string" || !/^ia-m\d+-l\d+$/.test(id)) return false;
    const set = getDoneSet();
    const added = !set.has(id);
    if (added) set.add(id);
    else set.delete(id);
    saveDoneSet(set);
    PyBook.nav?.renderSidebar?.();
    PyBook.progress?.updateProgressUI?.();
    PyBook.announce?.(added ? "Clase de Ingeniería con IA completada" : "Clase desmarcada");
    return true;
  }

  PyBook._renderIaRoute = renderIaRoute;
  PyBook._renderIaOutline = renderOutline;
  PyBook._ensureIaCatalog = ensureIaCatalog;
  PyBook._toggleIaComplete = toggleIaComplete;
})();
