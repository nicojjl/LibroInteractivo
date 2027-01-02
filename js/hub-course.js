/* Motor diferido para linux (Linux y operación de servicios).
 * Electrónica digital fue retirada; los enlaces antiguos #elec-* muestran aviso de retiro.
 * Reutiliza componentes, variables de tema y almacenamiento aislado pybook_<id>_progress_v1.
 */
(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const COURSE_NAMES = {
    linux: "Linux y operación de servicios",
  };
  const modCache = new Map();
  const examCache = new Map();
  let linuxLabsCache = null;
  const LINUX_LABS_ID = "linux-laboratorios";

  const pKey = (c) => `pybook_${c}_progress_v1`;
  const sKey = (c) => `pybook_${c}_state_v1`;
  const getDone = (c) => { const r = PyBook.storage?.get(pKey(c), []); return new Set(Array.isArray(r) ? r : []); };
  const saveDone = (c, s) => PyBook.storage?.set(pKey(c), [...s]);
  const getState = (c) => { const r = PyBook.storage?.get(sKey(c), null); return r && typeof r === "object" && !Array.isArray(r) ? r : { exams: {}, examDrafts: {}, practiceDrafts: {} }; };
  const saveState = (c, s) => PyBook.storage?.set(sKey(c), s);
  function makeQuizSeed() {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const a = new Uint32Array(1);
      crypto.getRandomValues(a);
      return String(a[0]);
    }
    return `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  }
  function ensurePracticeSeed(c, lessonId) {
    const st = getState(c);
    st.practiceDrafts = st.practiceDrafts && typeof st.practiceDrafts === "object" ? st.practiceDrafts : {};
    if (!st.practiceDrafts[lessonId]?.seed) {
      st.practiceDrafts[lessonId] = { seed: makeQuizSeed() };
      saveState(c, st);
    }
    return st.practiceDrafts[lessonId].seed;
  }
  function ensureExamDraft(c, examId) {
    const st = getState(c);
    st.examDrafts = st.examDrafts && typeof st.examDrafts === "object" ? st.examDrafts : {};
    const cur = st.examDrafts[examId];
    if (cur && typeof cur.seed === "string" && cur.seed) {
      return {
        seed: cur.seed,
        answers: cur.answers && typeof cur.answers === "object" ? { ...cur.answers } : {},
        evidence: typeof cur.evidence === "string" ? cur.evidence : "",
        checkedRubric: cur.checkedRubric && typeof cur.checkedRubric === "object" ? { ...cur.checkedRubric } : {},
      };
    }
    const fresh = { seed: makeQuizSeed(), answers: {}, evidence: "", checkedRubric: {} };
    st.examDrafts[examId] = fresh;
    saveState(c, st);
    return { seed: fresh.seed, answers: {}, evidence: "", checkedRubric: {} };
  }
  function saveExamDraft(c, examId, draft) {
    const st = getState(c);
    st.examDrafts = st.examDrafts && typeof st.examDrafts === "object" ? st.examDrafts : {};
    st.examDrafts[examId] = {
      seed: draft.seed,
      answers: { ...(draft.answers || {}) },
      evidence: typeof draft.evidence === "string" ? draft.evidence : "",
      checkedRubric: { ...(draft.checkedRubric || {}) },
    };
    saveState(c, st);
  }

  function loadCss(rel) {
    return new Promise((resolve) => {
      if (document.querySelector(`link[data-hub-css="${rel}"]`)) return resolve();
      const l = document.createElement("link");
      l.rel = "stylesheet"; l.href = rel; l.dataset.hubCss = rel;
      l.onload = resolve; l.onerror = resolve; document.head.appendChild(l);
    });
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

  async function ensureHubCatalog(course) {
    const ctx = PyBook._ctx;
    const ck = `${course}Catalog`;
    if (ctx?.[ck]) return ctx[ck];
    const res = await fetch(`${course}/data/catalog.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ${course}/data/catalog.json`);
    const catalog = await res.json();
    if (ctx) {
      ctx[ck] = catalog;
      ctx[`${course}Lessons`] = (catalog.modules || []).flatMap((m) => m.lessons || []);
    }
    return catalog;
  }

  async function ensureModule(course, mod) {
    const k = `${course}:${mod.id}`;
    if (modCache.has(k)) return modCache.get(k);
    const res = await fetch(mod.dataFile);
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ${mod.dataFile}`);
    const data = await res.json();
    modCache.set(k, data);
    return data;
  }

  async function ensureExams(course) {
    if (examCache.has(course)) return examCache.get(course);
    const res = await fetch(`${course}/data/exams.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ${course}/data/exams.json`);
    const data = await res.json();
    examCache.set(course, data);
    return data;
  }

  async function ensureLinuxLabs() {
    if (linuxLabsCache) return linuxLabsCache;
    const files = [
      ["practica", "linux/data/practica-integradora.json"],
      ["w1", "linux/data/laboratorios/w1-terminal-local.json"],
      ["w3", "linux/data/laboratorios/w3-usuarios-permisos-systemd.json"],
      ["w4", "linux/data/laboratorios/w4-redes-contenedores.json"],
    ];
    const out = {};
    await Promise.all(files.map(async ([k, f]) => {
      const r = await fetch(f);
      if (!r.ok) throw new Error(`HTTP ${r.status} al cargar ${f}`);
      out[k] = await r.json();
    }));
    linuxLabsCache = out;
    return linuxLabsCache;
  }

  function renderOutline(course, catalog) {
    const { html, raw } = PyBook;
    if (!catalog?.modules) return raw("");
    const done = getDone(course), cur = PyBook._ctx?.currentChapterId, st = getState(course);
    const wId = catalog.welcomeId, fId = catalog.finalExamId;
    const w = html`<li class="nav-chapter-row ${cur === wId ? "active" : ""}"><div class="nav-row"><a href="#${wId}" class="nav-label" data-id="${wId}">Inicio · ${catalog.shortTitle || COURSE_NAMES[course]}</a></div></li>`;
    const mods = catalog.modules.map((m) => {
      const ls = m.lessons.map((l) => html`<li class="nav-chapter-row ${cur === l.id ? "active" : ""} ${done.has(l.id) ? "done" : ""}"><div class="nav-row"><a href="#${l.id}" class="nav-label" data-id="${l.id}">${l.code} · ${l.title}</a></div></li>`);
      const exRec = st.exams?.[m.examId];
      const passed = exRec?.passed === true && (exRec?.status === "reviewed_passed" || exRec?.status === "passed");
      const exLabel = passed
        ? `Examen ${m.code} ✓`
        : exRec?.status === "pending_review"
          ? `Examen ${m.code} (en revisión)`
          : exRec?.status === "reviewed_failed"
            ? `Examen ${m.code} (ajustes)`
            : `Examen ${m.code}`;
      const ex = m.examId ? html`<li class="nav-chapter-row ${cur === m.examId ? "active" : ""} ${passed ? "done" : ""}"><div class="nav-row"><a href="#${m.examId}" class="nav-label" data-id="${m.examId}">${exLabel}</a></div></li>` : "";
      return html`<li class="nav-group is-expanded" data-node-id="${course}-group-${m.id}"><div class="nav-row is-module"><span class="nav-label"><strong>${m.code} · ${m.title}</strong></span></div><ul class="nav-list nav-children">${ls}${ex}</ul></li>`;
    });
    const finRec = fId ? st.exams?.[fId] : null;
    const finPassed = finRec?.passed === true && finRec?.status === "passed";
    const finLabel = finPassed ? "Certamen final ✓" : finRec?.status === "pending_review" ? "Certamen final (en revisión)" : "Certamen final";
    const fin = fId ? html`<li class="nav-chapter-row ${cur === fId ? "active" : ""} ${finPassed ? "done" : ""}"><div class="nav-row"><a href="#${fId}" class="nav-label" data-id="${fId}">${finLabel}</a></div></li>` : "";
    const labsRow = course === "linux"
      ? html`<li class="nav-chapter-row ${cur === LINUX_LABS_ID ? "active" : ""}"><div class="nav-row"><a href="#${LINUX_LABS_ID}" class="nav-label" data-id="${LINUX_LABS_ID}">Incidentes y laboratorios</a></div></li>`
      : "";
    return html`${w}${mods}${labsRow}${fin}`;
  }

  // --- Widgets específicos verificables ---
  function renderBinHexC2() {
    const box = el("div", { class: "hub-widget", "data-hub-widget": "bin-hex-c2" });
    box.appendChild(el("h3", { style: "margin:0;", text: "Explorador 8 bits: sin signo, complemento a dos y hex" }));
    const input = el("input", { class: "hub-input", type: "number", min: "0", max: "255", value: "250", "aria-label": "Byte sin signo 0 a 255" });
    const out = el("div", { class: "hub-status" });
    function update() {
      let n = Math.max(0, Math.min(255, Math.round(Number(input.value) || 0)));
      const bin = n.toString(2).padStart(8, "0").replace(/(.{4})/, "$1 ");
      const hex = "0x" + n.toString(16).toUpperCase().padStart(2, "0");
      const c2 = n >= 128 ? n - 256 : n;
      out.textContent = `Binario: ${bin} · Hex: ${hex} · Sin signo: ${n} · Complemento a dos (8 bits): ${c2}`;
    }
    input.addEventListener("input", update);
    box.append(el("label", { class: "hub-row" }, [el("span", { text: "Patrón (0–255):" }), input]), out);
    update();
    return box;
  }

  function renderTimingSvg() {
    const { html } = PyBook;
    const fig = el("figure", { class: "hub-figure", "data-hub-widget": "timing-svg" });
    PyBook.setSafeHtml(fig, html`
      <svg viewBox="0 0 560 190" role="img" aria-label="Diagrama temporal de CLK, D, RESET y salida Q de un flip-flop D en flanco de subida">
        <defs><style>.t-lbl{fill:var(--fg);font:700 12px ui-monospace,monospace}.t-note{fill:var(--fg-muted);font:10.5px system-ui,sans-serif}.t-clk{stroke:var(--fg-muted);stroke-width:2;fill:none}.t-sig{stroke:var(--accent);stroke-width:2.3;fill:none}.t-rst{stroke:var(--viz-del);stroke-width:2;stroke-dasharray:5 3;fill:none}.t-edge{stroke:var(--fg-muted);stroke-width:1;stroke-dasharray:3 3}</style></defs>
        <path d="M130 15 V165 M250 15 V165 M370 15 V165 M490 15 V165" class="t-edge"/>
        <text x="12" y="40" class="t-lbl">CLK ↑</text>
        <path d="M75 45 H130 V20 H190 V45 H250 V20 H310 V45 H370 V20 H430 V45 H490 V20 H540" class="t-clk"/>
        <text x="12" y="84" class="t-lbl">D (in)</text>
        <path d="M75 88 H110 V64 H270 V88 H340 V64 H440 V88 H540" class="t-sig"/>
        <text x="12" y="124" class="t-lbl">RST</text>
        <path d="M75 128 H345 V106 H405 V128 H540" class="t-rst"/>
        <text x="12" y="164" class="t-lbl">Q (out)</text>
        <path d="M75 168 H130 V144 H250 V168 H370 V168 H490 V168 H540" class="t-sig"/>
        <text x="130" y="184" text-anchor="middle" class="t-note">↑ D=1 → Q=1</text>
        <text x="250" y="184" text-anchor="middle" class="t-note">↑ D=1 (mantiene)</text>
        <text x="370" y="184" text-anchor="middle" class="t-note">↑ RST=1 → Q=0</text>
        <text x="490" y="184" text-anchor="middle" class="t-note">↑ D=0 → Q=0</text>
      </svg>
      <figcaption>Modelo ideal síncrono: Q solo cambia en flanco de subida de CLK (líneas punteadas verticales); RST tiene prioridad y se muestra con trazo discontinuo.</figcaption>
    `);
    return fig;
  }

  function flatRoutes(catalog) {
    const list = [];
    for (const m of catalog?.modules || []) {
      for (const l of m.lessons || []) list.push({ kind: "lesson", id: l.id, title: `${l.code} · ${l.title}`, mod: m });
      if (m.examId) list.push({ kind: "exam", id: m.examId, title: `Examen ${m.code}`, mod: m });
    }
    if (catalog?.finalExamId) list.push({ kind: "final", id: catalog.finalExamId, title: "Certamen final" });
    return list;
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

  function renderWelcome(article, course, catalog) {
    const done = getDone(course), st = getState(course);
    const lessons = catalog.modules.flatMap((m) => m.lessons);
    const count = lessons.filter((l) => done.has(l.id)).length;
    const shell = el("div", { class: "hub-shell" });
    shell.appendChild(el("section", { class: "hub-hero" }, [
      el("p", { class: "hub-kicker", text: catalog.kicker || "Curso aplicado" }),
      el("h1", { text: catalog.title || COURSE_NAMES[course] }),
      el("p", { text: catalog.description || "" }),
      el("div", { class: "hub-row" }, [
        el("a", { href: `#${catalog.modules[0].lessons[0].id}`, class: "hub-btn hub-btn-primary", text: "Empezar M01·C1" }),
        course === "linux" ? el("a", { href: `#${LINUX_LABS_ID}`, class: "hub-btn", text: "Incidentes y laboratorios" }) : null,
        catalog.finalExamId ? el("a", { href: `#${catalog.finalExamId}`, class: "hub-btn", text: "Certamen final" }) : null,
      ]),
      el("div", { class: "hub-row", style: "margin-top:0.75rem;" }, [el("span", { class: "hub-pill", text: `${count}/${lessons.length} clases completadas` })]),
    ]));
    const grid = el("div", { class: "hub-grid" });
    for (const m of catalog.modules) {
      grid.appendChild(el("article", { class: "hub-card" }, [
        el("h3", { text: `${m.code} · ${m.title}` }),
        el("p", { text: m.summary }),
        el("div", { class: "hub-row" }, [
          st.exams?.[m.examId]?.status === "pending_review"
            ? el("span", { class: "hub-pill", text: "En revisión" })
            : (st.exams?.[m.examId]?.passed === true && st.exams?.[m.examId]?.status === "passed"
              ? el("span", { class: "hub-pill", text: "Examen ✓" })
              : el("span", { class: "hub-pill", text: `${m.lessons.filter((l) => done.has(l.id)).length}/${m.lessons.length} clases` })),
        ]),
        el("div", { class: "hub-links" }, [...m.lessons.map((l) => el("a", { href: `#${l.id}`, text: l.code })), m.examId ? el("a", { href: `#${m.examId}`, text: "Examen" }) : null]),
      ]));
    }
    shell.appendChild(grid);
    article.textContent = ""; article.appendChild(shell);
  }

  function renderLesson(article, course, catalog, mod, lesson, prev, next) {
    const shell = el("div", { class: "hub-shell" });
    shell.appendChild(el("header", {}, [
      el("div", { class: "hub-row", style: "margin-bottom:0.45rem;" }, [el("span", { class: "hub-pill", text: `${mod.code} · ${mod.title}` }), el("span", { class: "hub-pill", text: lesson.code })]),
      el("h1", { style: "margin:0 0 0.35rem;", text: lesson.title }),
      el("p", { style: "margin:0;color:var(--fg-muted);", text: lesson.objective || "" }),
    ]));
    for (const sec of lesson.sections || []) {
      const sEl = el("section", { class: "hub-sec" }, [el("h2", { text: sec.heading })]);
      (sec.paragraphs || []).forEach((p) => sEl.appendChild(el("p", { text: p, style: "margin:0;" })));
      if (sec.callout) sEl.appendChild(el("div", { class: "hub-callout", text: sec.callout }));
      if (sec.code) sEl.appendChild(el("pre", { class: "hub-code", text: sec.code }));
      if (sec.table) {
        const w = el("div", { class: "hub-table-wrap" }), t = el("table", { class: "hub-table" }), hr = el("tr");
        sec.table.headers.forEach((h) => hr.appendChild(el("th", { text: h })));
        t.appendChild(el("thead", {}, [hr]));
        const tb = el("tbody");
        sec.table.rows.forEach((r) => { const tr = el("tr"); r.forEach((c) => tr.appendChild(el("td", { text: c }))); tb.appendChild(tr); });
        t.appendChild(tb); w.appendChild(t); sEl.appendChild(w);
      }
      if (sec.widget === "bin-hex-c2") sEl.appendChild(renderBinHexC2());
      if (sec.widget === "timing-svg") sEl.appendChild(renderTimingSvg());
      shell.appendChild(sEl);
    }
    if (lesson.quiz?.length) {
      const pSeed = ensurePracticeSeed(course, lesson.id);
      const qSec = el("section", { class: "hub-sec" }, [
        el("h2", { text: "Práctica y comprobación" }),
        el("div", { class: "hub-row" }, [el("button", { type: "button", class: "hub-btn", text: "Nuevo orden de opciones", onclick: () => {
          const cur = getState(course);
          cur.practiceDrafts = cur.practiceDrafts && typeof cur.practiceDrafts === "object" ? cur.practiceDrafts : {};
          cur.practiceDrafts[lesson.id] = { seed: makeQuizSeed() };
          saveState(course, cur);
          renderLesson(article, course, catalog, mod, lesson, prev, next);
        }})]),
      ]);
      lesson.quiz.forEach((q, qi) => {
        const card = el("div", { class: "hub-quiz" });
        card.appendChild(el("p", { style: "margin:0;font-weight:600;", text: `${qi + 1}. ${q.prompt}` }));
        if (q.hint) card.appendChild(el("details", { class: "hub-details" }, [el("summary", { text: "Ver pista" }), el("p", { style: "margin:0.35rem 0 0;", text: q.hint })]));
        const opts = el("div", { class: "hub-opts" }), fb = el("div", { class: "hub-fb", hidden: true });
        const orderedOpts = PyBook.shuffleOptionsSeeded
          ? PyBook.shuffleOptionsSeeded(q.options, `${lesson.id}:${q.id || qi}:${pSeed}`)
          : q.options;
        orderedOpts.forEach((opt) => {
          const btn = el("button", { type: "button", class: "hub-opt", text: opt.text, onclick: () => {
            opts.querySelectorAll(".hub-opt").forEach((b) => b.classList.remove("is-correct", "is-wrong"));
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
    const done = getDone(course);
    shell.appendChild(el("div", { class: "hub-footer" }, [
      prev ? el("a", { href: `#${prev.id}`, text: `← ${prev.title}` }) : el("a", { href: `#${catalog.welcomeId}`, text: "← Portada" }),
      el("button", { type: "button", class: "hub-btn hub-btn-primary", text: done.has(lesson.id) ? "Completada ✓ (desmarcar)" : "Marcar clase como completada", onclick: () => { toggleHubComplete(); renderLesson(article, course, catalog, mod, lesson, prev, next); } }),
      next ? el("a", { href: `#${next.id}`, text: `${next.title} →` }) : el("a", { href: `#${catalog.finalExamId}`, text: "Certamen final →" }),
    ]));
    article.textContent = ""; article.appendChild(shell);

    if (course === "linux" && (lesson.id === "linux-m01-l2" || lesson.id === "linux-m02-l2")) {
      mountLinuxLab(shell);
    }
  }

  let linuxLabCache = null;
  async function mountLinuxLab(shell) {
    shell.querySelector("[data-linux-offline='lab']")?.remove();
    if (!linuxLabCache) {
      try {
        const r = await fetch("linux/data/lab-permisos-servicios.json");
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        linuxLabCache = await r.json();
      } catch {
        const box = el("section", { class: "hub-sec", "data-linux-offline": "lab", role: "alert" }, [
          el("p", { style: "margin:0;", text: "El laboratorio simulado NexoAPI aún no está disponible sin conexión. Descarga el paquete offline o conéctate para reintentar." }),
          el("button", { type: "button", class: "hub-btn", text: "Reintentar", onclick: () => mountLinuxLab(shell) }),
        ]);
        const ft = shell.querySelector(".hub-footer");
        if (ft) shell.insertBefore(box, ft); else shell.appendChild(box);
        return;
      }
    }
    const st = linuxLabCache.initialState || {};
    const task = linuxLabCache.task || {};
    const exp = linuxLabCache.expectedFinalState || {};
    const sec = el("section", { class: "hub-sec", "data-linux-lab": linuxLabCache.id || "nexoapi" });
    sec.appendChild(el("h2", { text: linuxLabCache.title || "Laboratorio reproducible NexoAPI" }));
    sec.appendChild(el("div", { class: "hub-callout", text: `Modalidad: simulación reproducible (${linuxLabCache.environmentMode || "simulated"}). ${linuxLabCache.environmentNote || ""}` }));

    const fileWrap = el("div", { class: "hub-table-wrap" });
    const fileTable = el("table", { class: "hub-table" });
    fileTable.appendChild(el("thead", {}, [el("tr", {}, ["Ruta", "Propietario:Grupo", "Modo", "Detalle"].map((h) => el("th", { text: h })))]));
    const fBody = el("tbody");
    (st.files || []).forEach((f) => {
      fBody.appendChild(el("tr", {}, [
        el("td", { text: f.path }),
        el("td", { text: `${f.owner}:${f.group}` }),
        el("td", { text: f.mode }),
        el("td", { text: f.execStart || f.contains || "—" }),
      ]));
    });
    fileTable.appendChild(fBody);
    fileWrap.appendChild(fileTable);
    sec.appendChild(fileWrap);

    sec.appendChild(el("p", { style: "margin:0.5rem 0 0.25rem;font-weight:600;", text: "Paso 1 · Selecciona la primera línea útil del log simulado:" }));
    const logFb = el("div", { class: "hub-fb", hidden: true, role: "status", "aria-live": "polite" });
    const logOpts = el("div", { class: "hub-opts" });
    (st.simulatedLogs || []).forEach((line, idx) => {
      const btn = el("button", { type: "button", class: "hub-opt", style: "font-family:var(--font-mono,ui-monospace,monospace);font-size:0.82rem;text-align:left;", text: line, onclick: () => {
        logOpts.querySelectorAll(".hub-opt").forEach((b) => b.classList.remove("is-correct", "is-wrong"));
        const ok = idx === st.usefulFirstLineIndex;
        btn.classList.add(ok ? "is-correct" : "is-wrong");
        logFb.hidden = false;
        logFb.textContent = ok
          ? "✓ Correcto: esta es la primera causa accionable (ruta relativa resuelta desde /root)."
          : "✗ Sigue buscando la primera línea que explica por qué el proceso principal terminó con status=1.";
      }});
      logOpts.appendChild(btn);
    });
    sec.append(logOpts, logFb);

    sec.appendChild(el("p", { style: "margin:0.75rem 0 0.25rem;font-weight:600;", text: "Paso 2 · Consigna operativa:" }));
    sec.appendChild(el("p", { style: "margin:0;", text: task.prompt || "" }));
    const cmdInput = el("textarea", { rows: 3, placeholder: "Escribe los comandos mínimos (chown, chmod, ruta absoluta, systemctl) antes de revelar la pauta…", "aria-label": "Comandos de reparación NexoAPI", style: "width:100%;box-sizing:border-box;padding:0.55rem 0.7rem;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--fg);font-family:var(--font-mono,ui-monospace,monospace);font-size:0.85rem;margin:0.45rem 0;" });
    sec.appendChild(cmdInput);

    const pauta = el("details", { class: "hub-card hub-details" }, [
      el("summary", { text: "Ver comandos mínimos, antipatrones rechazados y verificación simulada" }),
      el("ul", {}, (task.requiredCommands || []).map((c) => el("li", {}, [el("code", { text: c.command }), document.createTextNode(` — ${c.purpose}`)]))),
      el("p", { style: "margin:0.5rem 0 0.2rem;font-weight:600;", text: "Permisos rechazados:" }),
      el("ul", {}, (task.rejectedAntiPatterns || []).map((a) => el("li", {}, [el("code", { text: a.mode }), document.createTextNode(` — ${a.reason}`)]))),
      el("pre", { class: "hub-code", text: (exp.simulatedVerification || []).join("\n\n") }),
    ]);
    sec.appendChild(pauta);

    const footer = shell.querySelector(".hub-footer");
    if (footer) shell.insertBefore(sec, footer);
    else shell.appendChild(sec);
  }

  async function renderExam(article, course, id) {
    const data = await ensureExams(course);
    const exam = data.exams.find((e) => e.id === id);
    if (!exam) { article.textContent = "Examen no encontrado."; return; }
    const st = getState(course);
    const rubric = Array.isArray(exam.rubric) ? exam.rubric : [];
    const hasPractice = Boolean(exam.practiceTask || rubric.length);
    const prevRec = st.exams?.[id] || null;
    const mcTotal = exam.questions.length;

    const getStatusText = (rec) => {
      if (!rec) return "Pendiente";
      if (hasPractice) {
        if (rec.status === "reviewed_passed") return `Revisado · Aprobado ✓ (${rec.review?.score ?? 0}/100 pts)`;
        if (rec.status === "reviewed_failed") return `Revisado · Requiere ajustes (${rec.review?.score ?? 0}/100 pts)`;
        if (rec.status === "pending_review") return "En revisión · pendiente de revisión humana";
        if (rec.status === "incomplete") return "Práctica y evidencia pendientes";
        return "Práctica pendiente (intento previo solo alternativa)";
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

    const pill = el("span", { class: "hub-pill", id: "hub-exam-status", text: getStatusText(prevRec) });
    const mcPill = el("span", { class: "hub-pill", id: "hub-exam-mc-status", text: getMcText(prevRec) || "", hidden: !getMcText(prevRec) });
    const shell = el("div", { class: "hub-shell" });
    shell.appendChild(el("section", { class: "hub-hero" }, [
      el("p", { class: "hub-kicker", text: exam.isFinal ? "Certamen final" : `Examen ${exam.moduleCode}` }),
      el("h1", { text: exam.title }), el("p", { text: exam.description }),
      el("div", { class: "hub-row" }, [pill, mcPill]),
    ]));
    const draft = ensureExamDraft(course, id);
    const chosen = draft.answers;
    exam.questions.forEach((q, qi) => {
      const qKey = q.id || String(qi);
      const card = el("div", { class: "hub-quiz", "data-hub-q": qKey });
      card.appendChild(el("p", { style: "margin:0;font-weight:600;", text: `${qi + 1}. ${q.prompt}` }));
      const opts = el("div", { class: "hub-opts" }), fb = el("div", { class: "hub-fb", hidden: true });
      const orderedOpts = PyBook.shuffleOptionsSeeded
        ? PyBook.shuffleOptionsSeeded(q.options, `${id}:${qKey}:${draft.seed}`)
        : q.options;
      orderedOpts.forEach((opt) => {
        const isPicked = chosen[qKey] === opt.id;
        const okInit = opt.id === q.answer;
        const btn = el("button", {
          type: "button",
          class: `hub-opt${isPicked ? (okInit ? " is-correct" : " is-wrong") : ""}`,
          "data-opt-id": opt.id,
          "aria-pressed": String(isPicked),
          text: opt.text,
          onclick: () => {
            chosen[qKey] = opt.id;
            saveExamDraft(course, id, draft);
            opts.querySelectorAll(".hub-opt").forEach((b) => { b.classList.remove("is-correct", "is-wrong"); b.setAttribute("aria-pressed", "false"); });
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
    if (hasPractice) {
      const pSec = el("section", { class: "hub-sec", "data-hub-practice-section": id }, [
        el("h2", { text: "Práctica con rúbrica (revisión humana)" }),
        el("div", { class: "hub-callout", text: "Las alternativas comprueban el criterio base; la práctica con rúbrica requiere comandos y salidas verificables y revisión humana. Responder solo la alternativa no aprueba este examen." }),
      ]);
      const evCard = el("div", { class: "hub-quiz" });
      if (exam.incidentTitle) {
        evCard.appendChild(el("p", { style: "margin:0;font-weight:700;", text: exam.incidentTitle }));
      }
      if (exam.incidentEvidence) {
        evCard.appendChild(el("pre", { class: "hub-pre", "data-hub-incident-evidence": id, text: exam.incidentEvidence }));
      }
      if (exam.practiceTask) {
        evCard.appendChild(el("p", { style: "margin:0;font-weight:600;", text: "Consigna operativa (hipótesis · evidencia · ajuste · recuperación)" }));
        evCard.appendChild(el("p", { style: "margin:0;color:var(--fg-muted);", text: exam.practiceTask }));
      }
      const evId = `hub-evidence-${id}`;
      const evInput = el("textarea", {
        id: evId,
        class: "hub-textarea",
        rows: 5,
        "data-hub-evidence": id,
        placeholder: "Pega aquí tus comandos, salidas verificables (ls -l, test -r, journalctl, exit code) y justificación...",
      });
      evInput.value = draft.evidence || "";
      evInput.addEventListener("input", () => {
        draft.evidence = evInput.value;
        saveExamDraft(course, id, draft);
      });
      evCard.append(el("label", { for: evId, style: "font-weight:700;", text: "Evidencia y respuesta práctica" }), evInput);
      pSec.appendChild(evCard);

      if (rubric.length) {
        const totalMax = rubric.reduce((s, r) => s + Number(r.points || 0), 0);
        const rPill = el("span", { class: "hub-pill", id: "hub-rubric-summary" });
        const updateRubricSummary = () => {
          const checkedPts = rubric.reduce((s, r) => s + (draft.checkedRubric?.[r.id] ? Number(r.points || 0) : 0), 0);
          rPill.textContent = `Autoverificación: ${checkedPts}/${totalMax} pts (no definitiva)`;
        };
        const rCard = el("div", { class: "hub-card", "data-hub-rubric": id }, [
          el("div", { class: "hub-row", style: "justify-content:space-between;" }, [
            el("h3", { style: "margin:0;", text: "Rúbrica de autoverificación" }),
            rPill,
          ]),
          el("p", { style: "margin:0;font-size:0.84rem;color:var(--fg-muted);", text: "Marca cada criterio que cubriste en tu evidencia. La aprobación final requiere revisión humana." }),
        ]);
        const list = el("div", { class: "hub-rubric-list" });
        rubric.forEach((r) => {
          const cb = el("input", { type: "checkbox", "data-hub-rubric-check": r.id });
          cb.checked = Boolean(draft.checkedRubric?.[r.id]);
          cb.addEventListener("change", () => {
            draft.checkedRubric = draft.checkedRubric || {};
            draft.checkedRubric[r.id] = cb.checked;
            saveExamDraft(course, id, draft);
            updateRubricSummary();
          });
          list.appendChild(el("label", { class: "hub-rubric-row" }, [
            cb,
            el("span", { style: "flex:1;", text: r.criterion }),
            el("span", { class: "hub-pill", text: `${r.points} pts` }),
          ]));
        });
        updateRubricSummary();
        rCard.appendChild(list);
        pSec.appendChild(rCard);
      }
      shell.appendChild(pSec);
    }
    const pautaBox = exam.rubricNote
      ? el("details", { class: "hub-card hub-details", "data-hub-pauta": id, hidden: true, style: "display:none;" }, [
          el("summary", { text: "Pauta y justificación esperada (revelada tras entregar)" }),
          el("p", { style: "margin:0.35rem 0 0;", text: exam.rubricNote }),
        ])
      : null;
    if (pautaBox) shell.appendChild(pautaBox);
    const submitNote = el("div", { class: "hub-fb", id: "hub-exam-submit-msg", role: "status", "aria-live": "polite", hidden: true });
    const historySec = el("section", { class: "hub-sec", "data-hub-exam-history": id });
    const getHist = (stObj) => (Array.isArray(stObj.examHistory?.[id]) ? stObj.examHistory[id] : []);
    const hasUsefulEvidence = (txt) => {
      const clean = String(txt || "").trim();
      const tokens = clean.toLowerCase().match(/[a-záéíóúüñ0-9_]+/gi) || [];
      return clean.length >= 15 && new Set(tokens).size >= 3;
    };
    const checkCaseSpecificity = (txt) => {
      const low = String(txt || "").toLowerCase();
      const banned = (exam.classEvidenceBlacklist || []).filter((t) => low.includes(String(t).toLowerCase()));
      const required = Array.isArray(exam.requiredCaseTokens) ? exam.requiredCaseTokens : [];
      const missingReq = required.filter((t) => !low.includes(String(t).toLowerCase()));
      if (banned.length && missingReq.length === required.length) {
        return { ok: false, reason: `Evidencia copiada de la práctica guiada (${banned.join(", ")}). Cita los datos del incidente nuevo: ${required.join(", ")}.` };
      }
      if (required.length && missingReq.length > 0) {
        return { ok: false, reason: `Falta citar evidencia identificable de este incidente: ${missingReq.join(", ")}.` };
      }
      return { ok: true };
    };

    let lastRevMsg = "";
    const renderHistory = () => {
      historySec.textContent = "";
      const curSt = getState(course);
      const hist = getHist(curSt);
      if (pautaBox) {
        pautaBox.hidden = hist.length === 0;
        pautaBox.style.display = hist.length === 0 ? "none" : "";
      }
      if (!hist.length) return;
      historySec.appendChild(el("h2", { text: `Historial de intentos y devoluciones (${hist.length})` }));
      const latest = hist[hist.length - 1];
      [...hist].reverse().forEach((att) => {
        const rev = att.review;
        const badge = att.status === "reviewed_passed"
          ? `Revisado · Aprobado ✓ (${rev.score}/100 pts)`
          : att.status === "reviewed_failed"
            ? `Revisado · Requiere ajustes (${rev.score}/100 pts)`
            : "En revisión (pendiente de devolución humana)";
        const card = el("div", { class: "hub-card", "data-hub-attempt": att.attemptId }, [
          el("div", { class: "hub-row", style: "justify-content:space-between;" }, [
            el("strong", { text: `Intento #${att.attemptNumber} · ${att.attemptId}` }),
            el("span", { class: "hub-pill", "data-hub-attempt-status": att.attemptId, text: badge }),
          ]),
          el("p", { style: "margin:0;font-size:0.82rem;color:var(--fg-muted);", text: `Auto: alt. ${att.mcHits}/${att.mcTotal} · Enviado: ${att.submittedAt}` }),
        ]);
        if (rev) {
          const revChildren = [
            el("p", { style: "margin:0 0 0.2rem;font-weight:700;", text: `Devolución vinculada a ${att.examId} / ${att.attemptId} · Revisor declarado: ${rev.reviewer}` }),
            el("p", { style: "margin:0 0 0.2rem;font-size:0.78rem;color:var(--fg-muted);", text: rev.identityNote }),
            el("p", { style: "margin:0;font-size:0.86rem;", text: `${rev.notes} (Puntaje: ${rev.score}/100)` }),
          ];
          if (Array.isArray(rev.criteria) && rev.criteria.length) {
            const ul = el("ul", { style: "margin:0.35rem 0 0;padding-left:1.2rem;font-size:0.84rem;" });
            rev.criteria.forEach((c) => ul.appendChild(el("li", { text: `${c.id} (${c.points} pts): ${c.comment}` })));
            revChildren.push(ul);
          }
          card.appendChild(el("div", { class: "hub-callout", "data-hub-attempt-review": att.attemptId }, revChildren));
        }
        const expOut = el("textarea", { class: "hub-textarea", rows: 2, readonly: true, hidden: true, "data-hub-export": att.attemptId });
        card.appendChild(el("div", { class: "hub-row" }, [
          el("button", {
            type: "button",
            class: "hub-btn",
            "data-hub-export-btn": att.attemptId,
            text: "Exportar intento (JSON)",
            onclick: () => {
              expOut.hidden = false;
              expOut.value = JSON.stringify({
                schema: "pybook_linux_exam_submission_v1",
                scope: "exam",
                examId: id,
                attemptId: att.attemptId,
                attemptNumber: att.attemptNumber,
                prompt: {
                  title: exam.incidentTitle || exam.title,
                  evidence: exam.incidentEvidence || "",
                  task: exam.practiceTask || "",
                },
                rubric: exam.rubric || [],
                mcHits: att.mcHits,
                mcTotal: att.mcTotal,
                evidence: att.evidence,
                checkedRubric: att.checkedRubric,
              }, null, 2);
            },
          }),
        ]));
        card.appendChild(expOut);
        historySec.appendChild(card);
      });

      const revInput = el("textarea", {
        class: "hub-textarea",
        rows: 3,
        "data-hub-exam-review-input": id,
        placeholder: `{"schema":"pybook_linux_exam_review_v1","examId":"${id}","attemptId":"${latest.attemptId}","reviewer":"Nombre","passed":true,"score":85,"notes":"Observaciones..."}`,
      });
      const revMsg = el("div", {
        class: "hub-fb",
        "data-hub-exam-review-msg": id,
        role: "status",
        "aria-live": "polite",
        hidden: !lastRevMsg,
        text: lastRevMsg,
      });
      const applyBtn = el("button", {
        type: "button",
        class: "hub-btn hub-btn-primary",
        "data-hub-exam-apply-review": id,
        text: "Aplicar devolución revisada al intento",
        onclick: () => {
          let p;
          try { p = JSON.parse(revInput.value); } catch {
            revMsg.hidden = false;
            revMsg.textContent = "✗ JSON inválido: revisa la sintaxis.";
            return;
          }
          if (!p || typeof p !== "object" || p.schema !== "pybook_linux_exam_review_v1") {
            revMsg.hidden = false;
            revMsg.textContent = "✗ Devolución rechazada: se requiere schema \"pybook_linux_exam_review_v1\" (una devolución de práctica no altera este certamen).";
            return;
          }
          if (p.examId !== id) {
            revMsg.hidden = false;
            revMsg.textContent = `✗ Devolución rechazada: examId "${p.examId || ""}" no coincide con "${id}".`;
            return;
          }
          const st2 = getState(course);
          const hist2 = getHist(st2);
          const target = hist2.find((a) => a.attemptId === p.attemptId);
          if (!target) {
            revMsg.hidden = false;
            revMsg.textContent = `✗ Devolución rechazada: attemptId "${p.attemptId || ""}" no pertenece a este certamen.`;
            return;
          }
          const reviewer = String(p.reviewer || "").trim();
          const notes = String(p.notes || "").trim();
          const score = p.score;
          if (!reviewer || !notes || typeof p.passed !== "boolean" || typeof score !== "number" || !Number.isFinite(score) || score < 0 || score > 100) {
            revMsg.hidden = false;
            revMsg.textContent = "✗ Devolución rechazada: requiere reviewer, notes, passed (boolean) y score (0–100).";
            return;
          }
          let criteria = null;
          if (p.criteria !== undefined) {
            if (!Array.isArray(p.criteria) || !p.criteria.length || p.criteria.some((c) => !c?.id || typeof c.points !== "number" || !Number.isFinite(c.points) || c.points < 0 || !String(c.comment || "").trim())) {
              revMsg.hidden = false;
              revMsg.textContent = "✗ Devolución rechazada: criteria debe listar {id, points, comment} válidos por criterio.";
              return;
            }
            const sumCrit = p.criteria.reduce((s, c) => s + Number(c.points), 0);
            if (Math.abs(sumCrit - score) > 0.01) {
              revMsg.hidden = false;
              revMsg.textContent = `✗ Devolución rechazada: la suma por criterios (${sumCrit}) no coincide con score (${score}).`;
              return;
            }
            criteria = p.criteria.map((c) => ({ id: String(c.id), points: Number(c.points), comment: String(c.comment).trim() }));
          }
          const revObj = {
            schema: "pybook_linux_exam_review_v1",
            examId: id,
            attemptId: target.attemptId,
            reviewer,
            identityNote: "Identidad declarada por el revisor; sin verificación criptográfica externa.",
            passed: p.passed,
            score,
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
            st2.exams = st2.exams || {};
            st2.exams[id] = {
              ...(st2.exams[id] || {}),
              attemptId: target.attemptId,
              attemptNumber: target.attemptNumber,
              passed: p.passed,
              status: target.status,
              review: revObj,
              mcHits: target.mcHits,
              mcTotal: target.mcTotal,
              updatedAt: revObj.reviewedAt,
            };
          }
          saveState(course, st2);
          if (isLatest) pill.textContent = getStatusText(st2.exams[id]);
          lastRevMsg = isLatest
            ? `✓ Devolución aplicada a ${target.attemptId} (revisor declarado: ${reviewer}): ${p.passed ? "Aprobado" : "Requiere ajustes"} (${score}/100).`
            : `✓ Devolución archivada en intento previo ${target.attemptId} (revisor declarado: ${reviewer}). La nota del intento vigente (${latest2.attemptId}) NO cambió.`;
          renderHistory();
          PyBook.nav?.renderSidebar?.();
        },
      });

      historySec.appendChild(el("div", { class: "hub-card", "data-hub-exam-review-loader": id }, [
        el("h3", { style: "margin:0;", text: "Cargar devolución revisada del certamen (JSON)" }),
        el("p", { style: "margin:0;font-size:0.82rem;color:var(--fg-muted);", text: "Vinculada estrictamente a examId y attemptId. Una devolución de práctica o de otro intento no cambia la nota de otro intento. Identidad del revisor: declarada." }),
        revInput,
        el("div", { class: "hub-row" }, [applyBtn]),
        revMsg,
      ]));
    };

    shell.appendChild(el("div", { class: "hub-row" }, [
      el("button", { type: "button", class: "hub-btn hub-btn-primary", text: "Registrar resultado", onclick: () => {
        const hits = exam.questions.filter((q, qi) => chosen[q.id || String(qi)] === q.answer).length;
        const mcPassed = hits === mcTotal;
        const evidenceComplete = hasUsefulEvidence(draft.evidence);
        const cur = getState(course);
        cur.exams = cur.exams || {};
        const caseSpec = hasPractice ? checkCaseSpecificity(draft.evidence) : { ok: true };
        if (hasPractice && (!evidenceComplete || !caseSpec.ok)) {
          const rec = {
            passed: false,
            status: "incomplete",
            hits,
            total: mcTotal,
            mcHits: hits,
            mcTotal,
            mcPassed,
            evidenceComplete: false,
            seed: draft.seed,
            answers: { ...chosen },
            evidence: draft.evidence || "",
            checkedRubric: { ...(draft.checkedRubric || {}) },
            updatedAt: new Date().toISOString(),
          };
          cur.exams[id] = rec;
          saveState(course, cur);
          pill.textContent = getStatusText(rec);
          mcPill.textContent = getMcText(rec) || "";
          mcPill.hidden = !mcPill.textContent;
          submitNote.hidden = false;
          submitNote.textContent = !evidenceComplete
            ? `Alternativas verificadas: ${hits}/${mcTotal}. Entrega incompleta: pega comandos, salidas y justificación verificables (mín. 15 caracteres / 3 términos). Responder solo la alternativa no aprueba este certamen.`
            : `Alternativas verificadas: ${hits}/${mcTotal}. Entrega incompleta: ${caseSpec.reason}`;
          PyBook.nav?.renderSidebar?.();
          return;
        }
        const hist = getHist(cur);
        const attemptNumber = hist.length + 1;
        const attemptId = `${id}-int${attemptNumber}-${Date.now().toString(36)}`;
        const submittedAt = new Date().toISOString();
        const status = hasPractice ? "pending_review" : (mcPassed ? "passed" : "incomplete");
        if (hasPractice) {
          hist.push({
            attemptId,
            attemptNumber,
            examId: id,
            submittedAt,
            seed: draft.seed,
            mcHits: hits,
            mcTotal,
            answers: { ...chosen },
            evidence: draft.evidence || "",
            checkedRubric: { ...(draft.checkedRubric || {}) },
            status: "pending_review",
            review: null,
          });
          cur.examHistory = cur.examHistory && typeof cur.examHistory === "object" ? cur.examHistory : {};
          cur.examHistory[id] = hist;
        }
        const rec = {
          passed: !hasPractice && mcPassed,
          status,
          attemptId: hasPractice ? attemptId : undefined,
          attemptNumber: hasPractice ? attemptNumber : undefined,
          hits,
          total: mcTotal,
          mcHits: hits,
          mcTotal,
          mcPassed,
          evidenceComplete,
          seed: draft.seed,
          answers: { ...chosen },
          evidence: draft.evidence || "",
          checkedRubric: { ...(draft.checkedRubric || {}) },
          updatedAt: submittedAt,
        };
        cur.exams[id] = rec;
        saveState(course, cur);
        pill.textContent = getStatusText(rec);
        mcPill.textContent = getMcText(rec) || "";
        mcPill.hidden = !mcPill.textContent;
        submitNote.hidden = false;
        submitNote.textContent = hasPractice
          ? `Intento #${attemptNumber} (${attemptId}) registrado: alternativas ${hits}/${mcTotal}. Estado pendiente de revisión humana vinculada a este intento.`
          : (rec.passed ? `Aprobado (${hits}/${mcTotal}).` : `Resultado: ${hits}/${mcTotal}.`);
        lastRevMsg = "";
        renderHistory();
        PyBook.nav?.renderSidebar?.();
      }}),
      el("button", { type: "button", class: "hub-btn", text: "Nuevo intento (mezclar opciones)", onclick: () => {
        saveExamDraft(course, id, { seed: makeQuizSeed(), answers: {}, evidence: "", checkedRubric: {} });
        renderExam(article, course, id);
      }}),
    ]));
    shell.appendChild(submitNote);
    if (hasPractice) {
      renderHistory();
      shell.appendChild(historySec);
    }
    article.textContent = ""; article.appendChild(shell);
  }

  function renderRetiredElec(article, id) {
    const shell = el("div", { class: "hub-shell" }, [
      el("div", { class: "hub-hero" }, [
        el("span", { class: "hub-kicker", text: "Curso retirado" }),
        el("h1", { text: "Electrónica digital fue retirado" }),
        el("p", { text: `El enlace antiguo (#${id}) corresponde a un curso retirado de LibroInteractivo. El historial se conserva en Git y los respaldos de los demás cursos siguen siendo compatibles.` }),
        el("div", { class: "hub-nav-footer" }, [
          el("a", { class: "hub-btn hub-btn-primary", href: "#portada", text: "← Volver a la portada" }),
        ]),
      ]),
    ]);
    article.textContent = "";
    article.appendChild(shell);
  }

  async function renderLinuxLabsPage(article) {
    const labs = await ensureLinuxLabs();
    const st = getState("linux");
    const labNotes = st.labNotes && typeof st.labNotes === "object" ? { ...st.labNotes } : {};
    const saveNote = (key, val) => {
      const cur = getState("linux");
      cur.labNotes = cur.labNotes && typeof cur.labNotes === "object" ? cur.labNotes : {};
      cur.labNotes[key] = val;
      saveState("linux", cur);
    };
    const getIncMap = () => {
      const cur = getState("linux");
      return cur.incidentSubmissions && typeof cur.incidentSubmissions === "object" ? cur.incidentSubmissions : {};
    };
    const saveInc = (formId, entry) => {
      const cur = getState("linux");
      cur.incidentSubmissions = cur.incidentSubmissions && typeof cur.incidentSubmissions === "object" ? cur.incidentSubmissions : {};
      cur.incidentSubmissions[formId] = entry;
      saveState("linux", cur);
    };
    const evalIncident = (form, sub) => {
      const hyp = String(sub.hypothesis || "").trim();
      const cmd = String(sub.commands || "").trim();
      const out = String(sub.output || "").trim();
      const rec = String(sub.recovery || "").trim();
      const vc = form.verifiableChecks || {};
      const allEmpty = !hyp && !cmd && !out && !rec;
      const incomplete = hyp.length < 10 || cmd.length < 8 || out.length < 8 || rec.length < 8;
      const reRoot = vc.rootCausePattern ? new RegExp(vc.rootCausePattern, "i") : null;
      const reFix = vc.fixPattern ? new RegExp(vc.fixPattern, "i") : null;
      const reBad = vc.forbiddenPattern ? new RegExp(vc.forbiddenPattern, "i") : null;
      const reOk = vc.recoveryOkPattern ? new RegExp(vc.recoveryOkPattern, "i") : null;
      const reFail = vc.stillFailingPattern ? new RegExp(vc.stillFailingPattern, "i") : null;

      const checks = [
        {
          id: "evidence-complete",
          label: "Evidencia completa (hipótesis, comandos, salida y recuperación)",
          ok: !allEmpty && !incomplete,
          detail: allEmpty ? "Entrega vacía." : incomplete ? "Completa los 4 campos con evidencia observable (mín. 8–10 caracteres cada uno)." : "Los 4 campos tienen contenido verificable.",
        },
        {
          id: "diagnosis-cited",
          label: "Diagnóstico cita causa raíz verificable en logs",
          ok: Boolean(reRoot && reRoot.test(`${hyp}\n${out}`)),
          detail: reRoot && reRoot.test(`${hyp}\n${out}`) ? "Cita una línea o condición coherente con el registro sintético." : "No cita la causa raíz esperada del registro sintético.",
        },
        {
          id: "safe-fix",
          label: "Corrección mínima segura (sin antipatrones)",
          ok: Boolean(reFix && reFix.test(cmd) && !(reBad && reBad.test(cmd))),
          detail: reBad && reBad.test(cmd)
            ? "Rechazado: usa un antipatrón inseguro (ej. chmod 777, User=root o borrado destructivo)."
            : (reFix && reFix.test(cmd) ? "Comando compatible con mínimo privilegio / reparación esperada." : "Falta el comando mínimo de corrección esperado."),
        },
        {
          id: "service-recovered",
          label: "Prueba de recuperación confirma servicio operativo",
          ok: Boolean(reOk && reOk.test(rec) && !(reFail && reFail.test(rec))),
          detail: reFail && reFail.test(rec)
            ? "El servicio sigue fallando según la salida de recuperación pegada."
            : (reOk && reOk.test(rec) ? "Muestra señal verificable de recuperación (active / 200 / integridad)." : "Falta evidencia verificable de que el servicio quedó operativo."),
        },
      ];
      const passedCount = checks.filter((c) => c.ok).length;
      const autoPassed = passedCount === checks.length;
      return {
        checkedAt: new Date().toISOString(),
        checks,
        passedCount,
        totalChecks: checks.length,
        autoPassed,
        status: autoPassed ? "pending_human_review" : "auto_failed",
      };
    };
    const shell = el("div", { class: "hub-shell" });
    shell.appendChild(el("section", { class: "hub-hero" }, [
      el("p", { class: "hub-kicker", text: "Operación reproducible · datos sintéticos" }),
      el("h1", { text: labs.practica.title || "Incidentes y laboratorios Linux" }),
      el("p", { text: labs.practica.environmentNote || "Entornos locales reproducibles en /tmp sin cuentas externas ni root en el anfitrión. Escribe hipótesis, comandos, salida y prueba de recuperación antes de revelar la pauta." }),
      el("div", { class: "hub-row" }, [
        el("span", { class: "hub-pill", text: `${(labs.practica.forms || []).length} incidentes NexoAPI + 3 laboratorios` }),
        el("a", { href: "#linux-examen-final", class: "hub-btn", text: "Ir al certamen final" }),
      ]),
    ]));

    // 4 incidentes (practica-integradora.json)
    const incSec = el("section", { class: "hub-sec", "data-linux-incidents": "practica" }, [
      el("h2", { text: `Incidentes operativos NexoAPI (${(labs.practica.forms || []).length} casos)` }),
      el("div", { class: "hub-callout", text: "Separación de evaluación: los criterios comprobables (evidencia completa, línea de causa raíz, ausencia de chmod 777/User=root y recuperación real) se validan automáticamente contra los registros sintéticos. Los criterios interpretativos (calidad del runbook, justificación de rollback y claridad operativa) permanecen pendientes hasta recibir revisión humana explícita." }),
    ]);
    for (const f of labs.practica.forms || []) {
      const saved = getIncMap()[f.id] || {};
      const sub = {
        hypothesis: saved.hypothesis ?? String(labNotes[f.id] || ""),
        commands: saved.commands ?? "",
        output: saved.output ?? "",
        recovery: saved.recovery ?? "",
        lastEval: saved.lastEval || null,
        review: saved.review || null,
      };
      const statusBadge = el("span", { class: "hub-pill", "data-linux-status": f.id });
      const syncStatus = () => {
        if (sub.review) {
          statusBadge.textContent = sub.review.passed
            ? `Revisado · Aprobado ✓ (${sub.review.reviewer})`
            : `Revisado · Requiere ajustes (${sub.review.reviewer})`;
        } else if (sub.lastEval?.autoPassed) {
          statusBadge.textContent = "Checks auto OK · interpretativos pendientes de revisión";
        } else if (sub.lastEval) {
          statusBadge.textContent = `Checks auto: ${sub.lastEval.passedCount}/${sub.lastEval.totalChecks} · ajustar evidencia`;
        } else {
          statusBadge.textContent = "Pendiente";
        }
      };
      syncStatus();

      const card = el("div", { class: "hub-card", "data-linux-form": f.id });
      card.append(
        el("div", { class: "hub-row", style: "justify-content:space-between;" }, [
          el("h3", { text: `${f.id.toUpperCase()} · ${f.incident}` }),
          statusBadge,
        ]),
        el("p", { style: "margin:0;", text: `Síntoma: ${f.symptom}` }),
      );
      if (f.environmentSetup) {
        card.appendChild(el("pre", { class: "hub-code", text: `# Entorno local reproducible (sin root del anfitrión)\n${f.environmentSetup}` }));
      }
      if (f.initialState?.syntheticLog) {
        card.appendChild(el("pre", { class: "hub-code", text: `# Estado inicial (${f.initialState.serviceState || "fallo"})\n${(f.initialState.files || []).join("\n")}\n\n# Registro sintético\n${f.initialState.syntheticLog}` }));
      }
      if (f.expectedOperationResult || f.rollbackMethod) {
        card.appendChild(el("div", { class: "hub-callout" }, [
          f.expectedOperationResult ? el("p", { style: "margin:0 0 0.25rem;font-size:0.86rem;", text: `Resultado esperado: ${f.expectedOperationResult}` }) : null,
          f.rollbackMethod ? el("p", { style: "margin:0;font-size:0.84rem;color:var(--fg-muted);", text: `Método de restauración: ${f.rollbackMethod}` }) : null,
        ]));
      }

      const fields = [
        ["hypothesis", "1. Hipótesis y línea exacta de causa raíz", "Ej: EACCES en /etc/nexo/nexo.env (0600 root:root) o status=203/EXEC por ruta relativa..."],
        ["commands", "2. Comandos relevantes aplicados", "Ej: chown root:nexo ... && chmod 640 ... && systemctl daemon-reload && systemctl restart nexoapi.service"],
        ["output", "3. Salida observada (registros sintéticos / pruebas)", "Pega la salida de journalctl, ls -l, df -h o test -r antes y después..."],
        ["recovery", "4. Prueba de recuperación y rollback", "Ej: systemctl is-active -> active, curl /health -> HTTP 200, backup SHA-256 verificado..."],
      ];
      const fieldEls = {};
      for (const [fk, flabel, fph] of fields) {
        const fid = `linux-${f.id}-${fk}`;
        const ta = el("textarea", {
          id: fid,
          class: "hub-textarea",
          rows: 2,
          "data-linux-field": `${f.id}:${fk}`,
          placeholder: fph,
        });
        ta.value = sub[fk];
        ta.addEventListener("input", () => {
          sub[fk] = ta.value;
          saveInc(f.id, { ...sub });
        });
        fieldEls[fk] = ta;
        card.append(el("label", { for: fid, style: "font-weight:700;font-size:0.84rem;", text: flabel }), ta);
      }

      const evalBox = el("div", { class: "hub-eval-box", "data-linux-eval": f.id, hidden: !sub.lastEval });
      const drawEval = () => {
        evalBox.textContent = "";
        if (!sub.lastEval) { evalBox.hidden = true; return; }
        evalBox.hidden = false;
        evalBox.appendChild(el("p", { style: "margin:0;font-weight:700;font-size:0.86rem;", text: `Verificación automática: ${sub.lastEval.passedCount}/${sub.lastEval.totalChecks} criterios comprobables OK (interpretativos: pendientes de revisión humana)` }));
        const ul = el("ul", { style: "margin:0.35rem 0 0;padding-left:1.2rem;font-size:0.84rem;" });
        sub.lastEval.checks.forEach((c) => {
          ul.appendChild(el("li", { class: c.ok ? "hub-cell-ok" : "hub-cell-fail", text: `${c.ok ? "✓" : "✗"} ${c.label}: ${c.detail}` }));
        });
        evalBox.appendChild(ul);
      };
      drawEval();

      const revBox = el("div", { class: "hub-callout", "data-linux-review-box": f.id, hidden: !sub.review });
      const drawRev = () => {
        revBox.textContent = "";
        if (!sub.review) { revBox.hidden = true; return; }
        revBox.hidden = false;
        revBox.append(
          el("p", { style: "margin:0 0 0.2rem;font-weight:700;", text: `Revisión explícita (${sub.review.passed ? "Aprobado ✓" : "Requiere ajustes"}) · Revisor declarado: ${sub.review.reviewer}` }),
          el("p", { style: "margin:0 0 0.2rem;font-size:0.78rem;color:var(--fg-muted);", text: "Identidad declarada en el JSON de revisión; sin firma externa." }),
          el("p", { style: "margin:0;font-size:0.86rem;", text: sub.review.notes }),
        );
      };
      drawRev();

      const revInput = el("textarea", {
        class: "hub-textarea",
        rows: 2,
        "data-linux-review-input": f.id,
        placeholder: `{"schema":"pybook_linux_review_v1","formId":"${f.id}","reviewer":"Nombre","passed":true,"notes":"Runbook y rollback verificados"}`,
      });
      const revMsg = el("div", { class: "hub-fb", role: "status", "aria-live": "polite", hidden: true });

      card.appendChild(el("div", { class: "hub-row" }, [
        el("button", {
          type: "button",
          class: "hub-btn hub-btn-primary",
          "data-linux-eval-btn": f.id,
          text: "Evaluar criterios verificables (auto)",
          onclick: () => {
            sub.lastEval = evalIncident(f, sub);
            saveInc(f.id, { ...sub });
            drawEval();
            syncStatus();
          },
        }),
      ]));
      card.append(evalBox, revBox);

      card.appendChild(el("details", { class: "hub-details" }, [
        el("summary", { text: "Cargar revisión humana explícita (JSON)" }),
        revInput,
        el("div", { class: "hub-row", style: "margin-top:0.35rem;" }, [
          el("button", {
            type: "button",
            class: "hub-btn",
            "data-linux-apply-review": f.id,
            text: "Aplicar revisión",
            onclick: () => {
              let p;
              try { p = JSON.parse(revInput.value); } catch { revMsg.hidden = false; revMsg.textContent = "✗ JSON inválido."; return; }
              if (!p || p.schema !== "pybook_linux_review_v1" || p.formId !== f.id || !String(p.reviewer || "").trim() || !String(p.notes || "").trim() || typeof p.passed !== "boolean") {
                revMsg.hidden = false;
                revMsg.textContent = "✗ Esquema inválido: requiere schema=pybook_linux_review_v1, formId, reviewer, notes y passed (boolean).";
                return;
              }
              sub.review = { reviewer: String(p.reviewer).trim(), notes: String(p.notes).trim(), passed: p.passed, reviewedAt: new Date().toISOString() };
              saveInc(f.id, { ...sub });
              drawRev();
              syncStatus();
              revMsg.hidden = false;
              revMsg.textContent = "✓ Revisión humana aplicada y guardada.";
            },
          }),
        ]),
        revMsg,
      ]));

      card.appendChild(el("details", { class: "hub-details" }, [
        el("summary", { text: "Ver diagnóstico esperado, fix seguro y evidencia de recuperación" }),
        el("p", { style: "margin:0.35rem 0;", text: `Diagnóstico: ${f.expectedDiagnosis}` }),
        el("pre", { class: "hub-code", text: f.safeFix }),
        el("p", { style: "margin:0.35rem 0 0;", text: `Verificación: ${f.recoveryEvidence}` }),
      ]));
      incSec.appendChild(card);
    }
    shell.appendChild(incSec);

    // W1 terminal local
    const w1 = labs.w1;
    const w1Sec = el("section", { class: "hub-sec", "data-linux-lab-card": w1.id }, [
      el("h2", { text: w1.title }),
      el("div", { class: "hub-callout", text: `${w1.environmentModes?.webReadable || ""} · ${w1.environmentModes?.requiresLocalEnv || ""}` }),
      el("pre", { class: "hub-code", text: `Contenedor: ${w1.disposableEnvSetup?.containerOption}\nWSL/Bash: ${w1.disposableEnvSetup?.wslOption}\nReinicio limpio: ${w1.disposableEnvSetup?.reset}` }),
    ]);
    const w1Wrap = el("div", { class: "hub-table-wrap" }), w1Tbl = el("table", { class: "hub-table" });
    w1Tbl.appendChild(el("thead", {}, [el("tr", {}, ["Paso", "Modo", "Comandos", "Comprobación"].map((h) => el("th", { text: h })))]));
    const w1Body = el("tbody");
    (w1.steps || []).forEach((s) => w1Body.appendChild(el("tr", {}, [
      el("td", { text: s.task }),
      el("td", { text: s.mode }),
      el("td", {}, [el("code", { text: (s.commands || []).join(" ; ") })]),
      el("td", {}, [el("code", { text: s.verificationCheck || "" })]),
    ])));
    w1Tbl.appendChild(w1Body); w1Wrap.appendChild(w1Tbl); w1Sec.appendChild(w1Wrap);
    shell.appendChild(w1Sec);

    // W3 SGID y systemd (normal vs root)
    const w3 = labs.w3;
    const w3Sec = el("section", { class: "hub-sec", "data-linux-lab-card": w3.id }, [
      el("h2", { text: w3.title }),
      el("p", { style: "margin:0;", text: w3.environmentNote || "" }),
      el("div", { class: "hub-callout", text: `${w3.sharedFolder?.path} (${w3.sharedFolder?.mode} ${w3.sharedFolder?.owner}:${w3.sharedFolder?.group}) — ${w3.sharedFolder?.whySgid || ""}` }),
    ]);
    const w3Wrap = el("div", { class: "hub-table-wrap" }), w3Tbl = el("table", { class: "hub-table" });
    w3Tbl.appendChild(el("thead", {}, [el("tr", {}, ["Comando", "Privilegio", "Propósito"].map((h) => el("th", { text: h })))]));
    const w3Body = el("tbody");
    (w3.operations || []).forEach((op) => w3Body.appendChild(el("tr", {}, [
      el("td", {}, [el("code", { text: op.cmd })]),
      el("td", { text: op.requiresRoot ? "Administrador (root/sudo)" : "Usuario normal" }),
      el("td", { text: op.purpose }),
    ])));
    w3Tbl.appendChild(w3Body); w3Wrap.appendChild(w3Tbl); w3Sec.appendChild(w3Wrap);
    w3Sec.appendChild(el("details", { class: "hub-card hub-details" }, [
      el("summary", { text: "Ver unidad systemd endurecida (/etc/systemd/system/nexoapi.service)" }),
      el("pre", { class: "hub-code", text: w3.systemdUnit?.content || "" }),
    ]));
    shell.appendChild(w3Sec);

    // W4 redes y contenedores
    const w4 = labs.w4;
    const w4Sec = el("section", { class: "hub-sec", "data-linux-lab-card": w4.id }, [
      el("h2", { text: w4.title }),
      el("p", { style: "margin:0;", text: w4.environmentNote || "" }),
    ]);
    (w4.cases || []).forEach((c) => {
      const card = el("div", { class: "hub-card" }, [
        el("h3", { text: `${c.layer} · ${c.id}` }),
        el("p", { style: "margin:0;", text: c.symptom }),
        el("pre", { class: "hub-code", text: `$ ${c.observationCmd}\n${c.sampleOutput}` }),
      ]);
      const nId = `linux-net-${c.id}`;
      const ta = el("textarea", { id: nId, class: "hub-textarea", rows: 3, "data-linux-note": c.id, placeholder: "Identifica la capa, cita la línea clave y propón la corrección mínima..." });
      ta.value = String(labNotes[c.id] || "");
      ta.addEventListener("input", () => saveNote(c.id, ta.value));
      card.append(el("label", { for: nId, style: "font-weight:700;font-size:0.84rem;", text: "Tu diagnóstico" }), ta);
      card.appendChild(el("details", { class: "hub-details" }, [
        el("summary", { text: "Ver causa raíz, corrección y verificación" }),
        el("p", { style: "margin:0.3rem 0;", text: `Causa: ${c.rootCause}` }),
        el("p", { style: "margin:0.3rem 0;", text: `Fix: ${c.fix}` }),
        el("pre", { class: "hub-code", text: c.verifyCmd }),
      ]));
      w4Sec.appendChild(card);
    });
    shell.appendChild(w4Sec);

    article.textContent = "";
    article.appendChild(shell);
  }

  async function renderHubRoute(id, token) {
    if (/^elec-/.test(id || "")) {
      await loadCss("css/hub-courses.css");
      const ctx = PyBook._ctx, article = ctx?.els?.article;
      if (!article || (token !== undefined && token !== ctx.activeRenderToken)) return;
      ctx.currentChapterId = id;
      setTopbar("Curso retirado · Electrónica digital");
      setPrevNext(null, null);
      renderRetiredElec(article, id);
      PyBook.nav?.renderSidebar?.();
      window.scrollTo({ top: 0, behavior: "auto" });
      return;
    }
    const m = /^(linux)-/.exec(id || "");
    if (!m) return;
    const course = m[1];
    await loadCss("css/hub-courses.css");
    const catalog = await ensureHubCatalog(course);
    const ctx = PyBook._ctx, article = ctx?.els?.article;
    if (!article || (token !== undefined && token !== ctx.activeRenderToken)) return;
    ctx.currentChapterId = id; ctx.expandedNodes?.add(`course-${course}`);
    const routes = flatRoutes(catalog);
    if (id === catalog.welcomeId) {
      setTopbar(catalog.title); setPrevNext(null, routes[0]); renderWelcome(article, course, catalog);
    } else if (id === LINUX_LABS_ID && course === "linux") {
      setTopbar("Incidentes y laboratorios · Linux"); setPrevNext(null, { id: catalog.finalExamId, title: "Certamen final" }); await renderLinuxLabsPage(article);
    } else if (id === catalog.finalExamId || /-m\d+-examen$/.test(id)) {
      const idx = routes.findIndex((r) => r.id === id);
      setTopbar(id === catalog.finalExamId ? `Certamen final · ${COURSE_NAMES[course]}` : `Examen · ${COURSE_NAMES[course]}`);
      setPrevNext(routes[idx - 1] || null, routes[idx + 1] || null);
      await renderExam(article, course, id);
    } else {
      const idx = routes.findIndex((r) => r.id === id), entry = routes[idx];
      if (!entry || entry.kind !== "lesson") { setTopbar(catalog.title); setPrevNext(null, routes[0]); renderWelcome(article, course, catalog); }
      else {
        const md = await ensureModule(course, entry.mod);
        if (token !== undefined && token !== ctx.activeRenderToken) return;
        const lesson = md.lessons.find((l) => l.id === id);
        if (lesson) { setTopbar(`${lesson.code} · ${lesson.title}`); setPrevNext(routes[idx - 1] || null, routes[idx + 1] || null); renderLesson(article, course, catalog, entry.mod, lesson, routes[idx - 1] || null, routes[idx + 1] || null); }
      }
    }
    PyBook.nav?.renderSidebar?.(); PyBook.progress?.updateProgressUI?.(); window.scrollTo({ top: 0, behavior: "auto" });
  }

  function toggleHubComplete() {
    const id = PyBook._ctx?.currentChapterId || "";
    const m = /^(linux)-m\d+-l\d+$/.exec(id);
    if (!m) return false;
    const c = m[1], s = getDone(c), added = !s.has(id);
    if (added) s.add(id); else s.delete(id);
    saveDone(c, s); PyBook.nav?.renderSidebar?.(); PyBook.progress?.updateProgressUI?.();
    PyBook.announce?.(added ? "Clase completada" : "Clase desmarcada");
    return true;
  }

  PyBook._renderHubRoute = renderHubRoute;
  PyBook._ensureHubCatalog = ensureHubCatalog;
  PyBook._toggleHubComplete = toggleHubComplete;
  PyBook._renderLinuxOutline = (cat) => renderOutline("linux", cat);
})();
