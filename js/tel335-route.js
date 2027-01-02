(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const PROGRESS_KEY = "pybook_tel335_progress_v1";
  const ATTEMPTS_KEY = "pybook_tel335_attempts_v1";
  const WELCOME_ID = "tel335-bienvenida";
  const PROJECT_ID = "tel335-proyecto-continuo";
  const PROJECT_KEY = "pybook_tel335_proyecto_v1";
  const NET_SIM_ID = "tel335-simulador-red";

  const moduleCache = new Map();
  let evalsCache = null;
  let projectCache = null;
  let activeExamTimerId = null;
  let activeExamStorageHandler = null;

  const EXAM_ATTEMPTS_KEY = "pybook_tel335_certamen_v1";
  const EXAM_REVIEW_KEY = "pybook_tel335_self_review_v1";

  function clearExamTimer() {
    if (activeExamTimerId) {
      clearInterval(activeExamTimerId);
      activeExamTimerId = null;
    }
    if (activeExamStorageHandler) {
      if (typeof window.removeEventListener === "function") {
        window.removeEventListener("storage", activeExamStorageHandler);
      }
      activeExamStorageHandler = null;
    }
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function parseExamDraft(raw) {
    try {
      const obj = JSON.parse(raw || "{}");
      return obj && typeof obj === "object" ? obj : {};
    } catch {
      return {};
    }
  }

  function examStorageAdapter() {
    return {
      KEYS: { CERTAMEN_ATTEMPTS: { key: EXAM_ATTEMPTS_KEY } },
      get(key, fallback) {
        try {
          if (typeof window !== "undefined" && window.localStorage) {
            const raw = window.localStorage.getItem(key);
            if (raw === null) return fallback;
            const parsed = JSON.parse(raw);
            return parsed ?? fallback;
          }
        } catch {
          // Si localStorage está bloqueado o corrupto, caer a PyBook.storage
        }
        return PyBook.storage?.get(key, fallback) ?? fallback;
      },
      set(key, val) {
        return PyBook.storage ? Boolean(PyBook.storage.set(key, val)) : false;
      },
    };
  }

  function getCompletedSet() {
    const raw = PyBook.storage?.get(PROGRESS_KEY, []);
    return new Set(Array.isArray(raw) ? raw : []);
  }

  function saveCompletedSet(set) {
    PyBook.storage?.set(PROGRESS_KEY, [...set]);
  }

  function getAllAttempts() {
    const raw = PyBook.storage?.get(ATTEMPTS_KEY, {});
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  }

  function makeQuizSeed() {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const a = new Uint32Array(1);
      crypto.getRandomValues(a);
      return String(a[0]);
    }
    return `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  }

  function getLessonAttempt(lessonId, defaultOrder) {
    const all = getAllAttempts();
    const cur = all[lessonId];
    if (cur && Array.isArray(cur.order) && cur.order.length === defaultOrder.length) {
      const seed = typeof cur.quizSeed === "string" && cur.quizSeed ? cur.quizSeed : makeQuizSeed();
      const next = {
        order: cur.order,
        orderChecked: Boolean(cur.orderChecked),
        answers: cur.answers && typeof cur.answers === "object" ? cur.answers : {},
        quizSeed: seed,
      };
      if (!cur.quizSeed) saveLessonAttempt(lessonId, next);
      return next;
    }
    const fresh = { order: [...defaultOrder], orderChecked: false, answers: {}, quizSeed: makeQuizSeed() };
    saveLessonAttempt(lessonId, fresh);
    return fresh;
  }

  function saveLessonAttempt(lessonId, state) {
    const all = getAllAttempts();
    all[lessonId] = {
      order: state.order,
      orderChecked: Boolean(state.orderChecked),
      answers: state.answers,
      quizSeed: state.quizSeed || makeQuizSeed(),
    };
    PyBook.storage?.set(ATTEMPTS_KEY, all);
  }

  function shuffledIndices(n) {
    if (n <= 1) return [0];
    const order = [];
    for (let i = 1; i < n; i += 2) order.push(i);
    for (let i = 0; i < n; i += 2) order.push(i);
    return order;
  }

  async function ensureTel335Catalog() {
    const ctx = PyBook._ctx;
    if (ctx?.tel335Catalog) return ctx.tel335Catalog;
    const res = await fetch("tel335/data/catalog.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar tel335/data/catalog.json`);
    const catalog = await res.json();
    if (ctx) {
      ctx.tel335Catalog = catalog;
      ctx.tel335Lessons = (catalog.modules || []).flatMap((m) => m.lessons || []);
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

  async function ensureEvaluations(catalog) {
    if (evalsCache) return evalsCache;
    const res = await fetch(catalog.evaluationsFile || "tel335/data/evaluaciones.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar evaluaciones Aplicación web`);
    const data = await res.json();
    evalsCache = Array.isArray(data.evaluations) ? data.evaluations : [];
    return evalsCache;
  }

  function flatRoutes(catalog) {
    const items = [];
    for (const mod of catalog?.modules || []) {
      for (const l of mod.lessons || []) {
        items.push({ kind: "lesson", id: l.id, title: `${l.code} · ${l.rawTitle}`, shortTitle: l.shortTitle, mod });
      }
      const ev = catalog.evaluations.find((entry) => entry.moduleId === mod.id);
      if (ev) items.push({ kind: "eval", id: ev.id, title: ev.rawTitle, shortTitle: ev.shortTitle, ev });
    }
    return items;
  }

  function updateSidebarStats(catalog) {
    const lessons = (catalog?.modules || []).flatMap((m) => m.lessons || []);
    const total = lessons.length || 56;
    const doneSet = getCompletedSet();
    const done = lessons.filter((l) => doneSet.has(l.id)).length;
    const summaryEl = document.getElementById("tel335-progress-summary");
    const barEl = document.getElementById("tel335-progress-bar");
    if (summaryEl) summaryEl.textContent = `Aplicación web: ${done}/${total}`;
    if (barEl) barEl.style.width = `${total ? Math.round((done / total) * 100) : 0}%`;
  }

  function setPrevNext(prev, next) {
    const els = PyBook._ctx?.els;
    if (!els) return;
    if (els.prevLink) {
      els.prevLink.href = prev ? `#${prev.id}` : "#";
      els.prevLink.classList.toggle("disabled", !prev);
      els.prevLink.setAttribute("aria-disabled", String(!prev));
    }
    if (els.prevTitle) els.prevTitle.textContent = prev ? prev.title : "—";
    if (els.nextLink) {
      els.nextLink.href = next ? `#${next.id}` : "#";
      els.nextLink.classList.toggle("disabled", !next);
      els.nextLink.setAttribute("aria-disabled", String(!next));
    }
    if (els.nextTitle) els.nextTitle.textContent = next ? next.title : "—";
  }

  function renderTel335Outline(catalog) {
    const ctx = PyBook._ctx;
    if (!ctx || !catalog) return "";
    const { expandedNodes, html, raw } = ctx;
    const doneSet = getCompletedSet();
    const isWelcome = ctx.currentChapterId === WELCOME_ID;
    const isProject = ctx.currentChapterId === PROJECT_ID;
    const isNetSim = ctx.currentChapterId === NET_SIM_ID;

    const parts = [
      html`
        <li>
          <div class="nav-row ${isWelcome ? "active" : ""}" data-chapter-row="${WELCOME_ID}">
            <span class="nav-caret-spacer" aria-hidden="true"></span>
            <a href="#${WELCOME_ID}" class="nav-label" data-id="${WELCOME_ID}"${raw(isWelcome ? ' aria-current="page"' : "")}>Programa</a>
            <span class="nav-status-icon" aria-hidden="true"></span>
          </div>
        </li>
      `,
      html`
        <li>
          <div class="nav-row ${isProject ? "active" : ""}" data-chapter-row="${PROJECT_ID}">
            <span class="nav-caret-spacer" aria-hidden="true"></span>
            <a href="#${PROJECT_ID}" class="nav-label" data-id="${PROJECT_ID}"${raw(isProject ? ' aria-current="page"' : "")}>Proyecto ReservaSala (6 hitos)</a>
            <span class="nav-status-icon" aria-hidden="true"></span>
          </div>
        </li>
      `,
    ];
    void isNetSim;

    for (const mod of catalog.modules || []) {
      const lessons = mod.lessons || [];
      const exam = catalog.evaluations.find((entry) => entry.moduleId === mod.id);
      const examActive = exam?.id === ctx.currentChapterId;
      const modExpanded = examActive || expandedNodes.has(mod.id) || lessons.some((l) => l.id === ctx.currentChapterId);
      const modDone = lessons.length > 0 && lessons.every((l) => doneSet.has(l.id));
      const rows = lessons.map((lesson) => {
        const isCurrent = lesson.id === ctx.currentChapterId;
        const mark = doneSet.has(lesson.id) ? "✓" : "";
        return html`
          <li>
            <div class="nav-row ${isCurrent ? "active" : ""}" data-chapter-row="${lesson.id}">
              <span class="nav-caret-spacer" aria-hidden="true"></span>
              <a href="#${lesson.id}" class="nav-label" data-id="${lesson.id}"${raw(isCurrent ? ' aria-current="page"' : "")}>${String(lesson.shortTitle || "").replace(/\s*\(\d+\s*min\)\s*$/i, "")}</a>
              <span class="nav-status-icon" aria-hidden="true">${mark}</span>
            </div>
          </li>
        `;
      });
      if (exam) rows.push(html`
        <li><div class="nav-row ${examActive ? "active" : ""}" data-chapter-row="${exam.id}">
          <span class="nav-caret-spacer" aria-hidden="true"></span>
          <a href="#${exam.id}" class="nav-label" data-id="${exam.id}"${raw(examActive ? ' aria-current="page"' : "")}>${exam.shortTitle}</a>
          <span class="nav-status-icon" aria-hidden="true">${doneSet.has(exam.id) ? "✓" : ""}</span>
        </div></li>
      `);
      parts.push(html`
        <li class="nav-group ${modExpanded ? "is-expanded" : ""}" data-node-id="${mod.id}">
          <div class="nav-row is-module">
            <button type="button" class="nav-toggle-caret" aria-expanded="${modExpanded ? "true" : "false"}" aria-controls="nav-children-${mod.id}" aria-label="Expandir o colapsar ${mod.title}">▸</button>
            <button type="button" class="nav-module-btn" aria-expanded="${modExpanded ? "true" : "false"}" aria-controls="nav-children-${mod.id}">${mod.title}</button>
            <span class="nav-status-icon" aria-hidden="true">${modDone ? "✓" : ""}</span>
          </div>
          <ul id="nav-children-${mod.id}" class="nav-list nav-children">${rows}</ul>
        </li>
      `);
    }

    return html`${parts}`;
  }

  function renderWelcome(catalog) {
    const els = PyBook._ctx?.els;
    if (!els?.article) return "Aplicación web";
    const { html } = PyBook;
    const doneSet = getCompletedSet();
    const modules = catalog.modules || [];
    const allLessons = modules.flatMap((m) => m.lessons || []);
    const totalLessons = allLessons.length;
    const doneLessons = allLessons.filter((l) => doneSet.has(l.id)).length;
    const nextLesson = allLessons.find((l) => !doneSet.has(l.id)) || allLessons[0] || { id: "tel335-m01-l1", code: "M01 · C1", rawTitle: "Problema, usuarios y necesidades" };
    const nextModId = modules.find((m) => (m.lessons || []).some((l) => l.id === nextLesson.id))?.id || modules[0]?.id;
    const primaryCtaLabel = doneLessons === 0
      ? `Comenzar ${nextLesson.code}`
      : doneLessons >= totalLessons
        ? `Repasar ${nextLesson.code}`
        : `Retomar ${nextLesson.code}`;

    const moduleCards = modules.map((mod) => {
      const done = (mod.lessons || []).filter((l) => doneSet.has(l.id)).length;
      const items = (mod.lessons || []).map((lesson) => {
        const isDone = doneSet.has(lesson.id);
        return html`
          <li class="opt-syllabus-item ${isDone ? "is-done" : ""}">
            <a href="#${lesson.id}" class="opt-syllabus-link">
              <span class="opt-syllabus-code">${lesson.code}</span>
              <span class="opt-syllabus-title">${lesson.rawTitle}</span>
              <span class="opt-syllabus-status" aria-label="${isDone ? "Completada" : "Pendiente"}">${isDone ? "✓" : "→"}</span>
            </a>
          </li>
        `;
      });
      return html`
        <details class="opt-module-card" data-tel335-module="${mod.id}"${PyBook.raw(mod.id === nextModId ? " open" : "")}>
          <summary class="opt-module-summary">
            <span class="opt-module-summary-main">
              <span class="opt-module-title">${mod.title}</span>
              <span class="opt-module-meta">${mod.description}</span>
            </span>
            <span class="opt-badge opt-badge-official">${done}/${mod.lessons.length}</span>
          </summary>
          <ul class="opt-syllabus-list">${items}</ul>
          <p><a class="code-btn" href="#${mod.id}-certamen">Preparar certamen de ${mod.code}</a></p>
        </details>
      `;
    });

    PyBook.setSafeHtml(
      els.article,
      html`
        <section class="opt-welcome tel335-welcome">
          <header class="opt-hero">
            <h1>${catalog.course.title}</h1>
            <p class="opt-lead">${catalog.course.subtitle}</p>
            <div class="opt-stats-row">
              <span class="opt-stat-chip"><strong>Módulos:</strong> ${modules.length}</span>
              <span class="opt-stat-chip"><strong>Clases:</strong> ${totalLessons}</span>
              <span class="opt-stat-chip"><strong>Progreso:</strong> ${doneLessons}/${totalLessons}</span>
            </div>
            <div class="opt-hero-actions">
              <a href="#${nextLesson.id}" class="code-btn opt-primary-btn" id="tel335-resume-btn">${primaryCtaLabel}</a>
            </div>
          </header>

          <section aria-labelledby="tel335-mapa-heading">
            <div class="tel335-syllabus-header">
              <h2 id="tel335-mapa-heading">Mapa de los 14 módulos (56 clases)</h2>
              <div class="tel335-syllabus-controls">
                <button type="button" class="code-btn" id="tel335-expand-all">Expandir todos</button>
                <button type="button" class="code-btn" id="tel335-collapse-all">Contraer todos</button>
              </div>
            </div>
            <p class="tel335-welcome-note">Cada módulo termina con un certamen de 90 min (formas A/B). · <a href="#${PROJECT_ID}" id="tel335-project-btn">Proyecto continuo ReservaSala (6 hitos)</a></p>
            <div class="opt-syllabus-grid">${moduleCards}</div>
          </section>
        </section>
      `
    );

    els.article.querySelector("#tel335-expand-all")?.addEventListener("click", () => {
      els.article.querySelectorAll("details[data-tel335-module]").forEach((d) => { d.open = true; });
    });
    els.article.querySelector("#tel335-collapse-all")?.addEventListener("click", () => {
      els.article.querySelectorAll("details[data-tel335-module]").forEach((d) => { d.open = false; });
    });

    setPrevNext(null, { id: nextLesson.id, title: `${nextLesson.code} · ${nextLesson.rawTitle}` });
    return "Aplicación web";
  }

  function buildDiagramSvg(diagram) {
    const { html, raw } = PyBook;
    const steps = diagram.steps || [];
    const kind = diagram.type || "flow";
    const n = Math.max(1, steps.length);

    let svgBody;
    let totalW = 780;
    let totalH = 160;

    if (kind === "sequence") {
      // Diagrama de secuencia con líneas de vida y mensajes dirigidos
      totalW = 760;
      totalH = 88 + n * 48;
      const laneX = [120, 380, 640];
      const lanes = Array.isArray(diagram.lanes) && diagram.lanes.length === 3
        ? diagram.lanes
        : ["Cliente", "API / Red", "Servidor / DB"];
      const laneHeaders = lanes.map((lbl, i) => html`
        <rect x="${laneX[i] - 78}" y="14" width="156" height="32" rx="6" class="tel335-svg-badge" />
        <text x="${laneX[i]}" y="34" text-anchor="middle" class="tel335-svg-title">${lbl}</text>
        <line x1="${laneX[i]}" y1="46" x2="${laneX[i]}" y2="${totalH - 16}" class="tel335-svg-lifeline" />
      `);
      const rows = steps.map((s, idx) => {
        const y = 76 + idx * 48;
        const fromIdx = Number.isInteger(s.from) ? Math.max(0, Math.min(2, s.from))
          : (idx % 2 === 0 ? Math.min(1, Math.floor(idx / 2) % 2) : 2 - (Math.floor(idx / 2) % 2));
        const toIdx = Number.isInteger(s.to) ? Math.max(0, Math.min(2, s.to))
          : (fromIdx === 0 ? 1 : fromIdx === 1 ? (idx % 3 === 0 ? 0 : 2) : 1);
        const x1 = laneX[fromIdx];
        const x2 = laneX[toIdx];
        if (x1 === x2) {
          // Autocomprobación en la misma línea de vida (p. ej. lectura en caché local)
          return html`
            <g class="tel335-svg-node${raw(idx === 0 ? " is-active" : "")}" data-step="${s.num}" role="button" tabindex="0" aria-label="Paso ${s.num}: ${s.title}">
              <path d="M ${x1} ${y - 10} H ${x1 + 52} V ${y + 10} H ${x1 + 6}" fill="none" class="tel335-svg-arrow" />
              <polygon points="${x1 + 8},${y + 5} ${x1},${y + 10} ${x1 + 8},${y + 15}" class="tel335-svg-arrowhead" />
              <rect x="${x1 + 58}" y="${y - 10}" width="112" height="20" rx="4" />
              <text x="${x1 + 114}" y="${y + 4}" text-anchor="middle" class="tel335-svg-num">${s.num}. ${s.short}</text>
            </g>
          `;
        }
        const dir = x2 > x1 ? 1 : -1;
        const mid = (x1 + x2) / 2;
        return html`
          <g class="tel335-svg-node${raw(idx === 0 ? " is-active" : "")}" data-step="${s.num}" role="button" tabindex="0" aria-label="Paso ${s.num}: ${s.title}">
            <rect x="${Math.min(x1, x2) - 4}" y="${y - 20}" width="${Math.abs(x2 - x1) + 8}" height="34" rx="6" fill="transparent" stroke="transparent" />
            <line x1="${x1}" y1="${y}" x2="${x2 - dir * 6}" y2="${y}" class="tel335-svg-arrow" />
            <polygon points="${x2 - dir * 8},${y - 5} ${x2},${y} ${x2 - dir * 8},${y + 5}" class="tel335-svg-arrowhead" />
            <rect x="${mid - 78}" y="${y - 19}" width="156" height="19" rx="4" />
            <text x="${mid}" y="${y - 6}" text-anchor="middle" class="tel335-svg-num">${s.num}. ${s.short}</text>
          </g>
        `;
      });
      svgBody = html`${laneHeaders}${rows}`;
    } else if (kind === "state") {
      // Máquina de estados con nodos circulares y transiciones
      const gap = 36;
      const r = 42;
      totalW = n * (r * 2) + (n - 1) * gap + 48;
      totalH = 152;
      svgBody = steps.map((s, idx) => {
        const cx = 24 + r + idx * (r * 2 + gap);
        const cy = 78;
        const arrow = idx < n - 1
          ? html`
              <line x1="${cx + r + 3}" y1="${cy}" x2="${cx + r + gap - 5}" y2="${cy}" class="tel335-svg-arrow" />
              <polygon points="${cx + r + gap - 9},${cy - 5} ${cx + r + gap - 2},${cy} ${cx + r + gap - 9},${cy + 5}" class="tel335-svg-arrowhead" />
            `
          : html`<path d="M ${cx} ${cy + r} Q ${cx / 2} ${totalH - 6} ${24 + r} ${cy + r + 2}" fill="none" class="tel335-svg-lifeline" />`;
        return html`
          <g class="tel335-svg-node${raw(idx === 0 ? " is-active" : "")}" data-step="${s.num}" role="button" tabindex="0" aria-label="Estado ${s.num}: ${s.title}">
            <circle cx="${cx}" cy="${cy}" r="${r}" class="tel335-svg-state-circle" />
            <text x="${cx}" y="${cy - 8}" text-anchor="middle" class="tel335-svg-num">E${s.num}</text>
            <text x="${cx}" y="${cy + 10}" text-anchor="middle" class="tel335-svg-title">${s.short.length > 11 ? s.short.slice(0, 10) + "…" : s.short}</text>
          </g>
          ${arrow}
        `;
      });
    } else if (kind === "data-model") {
      // Diagrama de entidades con encabezado y cardinalidad 1:N
      const boxW = 136;
      const gap = 30;
      totalW = n * boxW + (n - 1) * gap + 40;
      totalH = 152;
      svgBody = steps.map((s, idx) => {
        const x = 20 + idx * (boxW + gap);
        const ax1 = x + boxW + 2;
        const ax2 = x + boxW + gap - 2;
        const rel = idx < n - 1
          ? html`
              <line x1="${ax1}" y1="78" x2="${ax2}" y2="78" class="tel335-svg-arrow" />
              <text x="${(ax1 + ax2) / 2}" y="70" text-anchor="middle" class="tel335-svg-sub">1:N</text>
            `
          : "";
        return html`
          <g class="tel335-svg-node${raw(idx === 0 ? " is-active" : "")}" data-step="${s.num}" role="button" tabindex="0" aria-label="Entidad ${s.num}: ${s.title}">
            <rect x="${x}" y="26" width="${boxW}" height="100" rx="6" />
            <rect x="${x}" y="26" width="${boxW}" height="28" rx="6" class="tel335-svg-badge" />
            <text x="${x + boxW / 2}" y="44" text-anchor="middle" class="tel335-svg-title">${s.short}</text>
            <text x="${x + boxW / 2}" y="76" text-anchor="middle" class="tel335-svg-num">CLAVE ${s.num}</text>
            <text x="${x + boxW / 2}" y="98" text-anchor="middle" class="tel335-svg-sub">${s.layer.length > 17 ? s.layer.slice(0, 16) + "…" : s.layer}</text>
          </g>
          ${rel}
        `;
      });
    } else if (kind === "architecture" || kind === "deploy") {
      // Capas agrupadas (arquitectura) o pipeline de entornos (despliegue)
      const boxW = n <= 5 ? 132 : 108;
      const gap = 24;
      totalW = n * boxW + (n - 1) * gap + 48;
      totalH = 166;
      const bandLabel = kind === "deploy" ? "Pipeline de entrega continua" : "Fronteras y capas del sistema";
      const band = html`
        <rect x="10" y="10" width="${totalW - 20}" height="${totalH - 20}" rx="12" class="tel335-zone" />
        <text x="24" y="28" class="tel335-zone-label">${bandLabel}</text>
      `;
      const nodes = steps.map((s, idx) => {
        const x = 24 + idx * (boxW + gap);
        const ax1 = x + boxW + 2;
        const ax2 = x + boxW + gap - 4;
        const arrow = idx < n - 1
          ? html`
              <line x1="${ax1}" y1="90" x2="${ax2}" y2="90" class="tel335-svg-arrow" />
              <polygon points="${ax2 - 4},85 ${ax2 + 2},90 ${ax2 - 4},95" class="tel335-svg-arrowhead" />
            `
          : "";
        return html`
          <g class="tel335-svg-node${raw(idx === 0 ? " is-active" : "")}" data-step="${s.num}" role="button" tabindex="0" aria-label="Componente ${s.num}: ${s.title}">
            <rect x="${x}" y="44" width="${boxW}" height="92" rx="8" />
            <text x="${x + boxW / 2}" y="68" text-anchor="middle" class="tel335-svg-num">${kind === "deploy" ? "ETAPA" : "CAPA"} ${s.num}</text>
            <text x="${x + boxW / 2}" y="92" text-anchor="middle" class="tel335-svg-title">${s.short}</text>
            <text x="${x + boxW / 2}" y="114" text-anchor="middle" class="tel335-svg-sub">${s.layer.length > 16 ? s.layer.slice(0, 15) + "…" : s.layer}</text>
          </g>
          ${arrow}
        `;
      });
      svgBody = html`${band}${nodes}`;
    } else {
      // Flujo direccional clásico (flow)
      const boxW = n <= 5 ? 132 : 106;
      const gap = n <= 5 ? 24 : 18;
      totalW = n * boxW + (n - 1) * gap + 40;
      totalH = 136;
      svgBody = steps.map((s, idx) => {
        const x = 20 + idx * (boxW + gap);
        const ax1 = x + boxW + 2;
        const ax2 = x + boxW + gap - 4;
        const arrow = idx < n - 1
          ? html`
              <line x1="${ax1}" y1="68" x2="${ax2}" y2="68" class="tel335-svg-arrow" />
              <polygon points="${ax2 - 4},63 ${ax2 + 2},68 ${ax2 - 4},73" class="tel335-svg-arrowhead" />
            `
          : "";
        return html`
          <g class="tel335-svg-node${raw(idx === 0 ? " is-active" : "")}" data-step="${s.num}" role="button" tabindex="0" aria-label="Paso ${s.num}: ${s.title}">
            <rect x="${x}" y="28" width="${boxW}" height="80" rx="10" />
            <text x="${x + boxW / 2}" y="54" text-anchor="middle" class="tel335-svg-num">PASO ${s.num}</text>
            <text x="${x + boxW / 2}" y="76" text-anchor="middle" class="tel335-svg-title">${s.short}</text>
            <text x="${x + boxW / 2}" y="95" text-anchor="middle" class="tel335-svg-sub">${s.layer.length > 16 ? s.layer.slice(0, 15) + "…" : s.layer}</text>
          </g>
          ${arrow}
        `;
      });
    }

    const typeLabels = {
      flow: "Flujo",
      architecture: "Arquitectura",
      sequence: "Secuencia",
      state: "Máquina de estados",
      "data-model": "Modelo de datos",
      deploy: "Despliegue",
    };

    const typeQuestions = {
      flow: "¿En qué orden se ejecutan los pasos y dónde puede fallar?",
      architecture: "¿Qué responsabilidad asume cada capa o componente?",
      sequence: "¿Qué actor envía cada mensaje y en qué orden?",
      state: "¿Cómo cambia el estado y qué ocurre en cada transición?",
      "data-model": "¿Qué entidades se relacionan y con qué cardinalidad?",
      deploy: "¿Por qué etapas pasa un cambio antes de llegar a producción?",
    };

    const questionText = diagram.question || typeQuestions[kind] || typeQuestions.flow;
    const mobileSteps = steps.map((s) => html`
      <li class="tel335-vstep"><strong>${s.num}. ${s.title}</strong> <span>(${s.layer})</span><small>${s.detail}</small></li>
    `);

    return html`
      <figure class="tel335-diagram-figure" data-diagram-type="${kind}">
        <div class="tel335-diagram-scroll">
          <svg class="tel335-diagram-svg" viewBox="0 0 ${totalW} ${totalH}" role="img" aria-labelledby="tel335-svg-title tel335-svg-desc">
            <title id="tel335-svg-title">${diagram.title}</title>
            <desc id="tel335-svg-desc">${diagram.desc}</desc>
            ${svgBody}
          </svg>
        </div>
        <ol class="tel335-vertical-seq" aria-label="Secuencia vertical para pantalla estrecha">${mobileSteps}</ol>
        <p class="tel335-scroll-hint" aria-hidden="true">Desliza el diagrama horizontalmente para ver todos los pasos →</p>
        <figcaption><strong>${typeLabels[kind] || "Diagrama"}:</strong> ${diagram.title}. <em>Pregunta que responde:</em> ${questionText}</figcaption>
      </figure>
    `;
  }

  function renderLessonView(catalog, mod, lesson, prevRoute, nextRoute) {
    const els = PyBook._ctx?.els;
    if (!els?.article) return lesson.rawTitle;
    const { html, raw } = PyBook;
    const steps = lesson.diagram?.steps || [];
    const defaultOrder = shuffledIndices(lesson.practice.orderItems.length);
    const state = getLessonAttempt(lesson.id, defaultOrder);
    const done = getCompletedSet().has(lesson.id);

    const stepBtns = steps.map((s) => html`
      <button type="button" class="tel335-step-btn" data-step-select="${s.num}" aria-pressed="${String(s.num === 1)}">${s.num}. ${s.short}</button>
    `);

    const altList = steps.map((s) => html`
      <li><strong>Paso ${s.num} · ${s.title} (${s.layer}):</strong> ${s.detail} <em>Si falla:</em> ${s.failure}</li>
    `);

    const ths = (lesson.analysis.headers || []).map((h) => html`<th scope="col">${h}</th>`);
    const trs = (lesson.analysis.rows || []).map((r) => html`<tr>${r.map((c) => html`<td>${c}</td>`)}</tr>`);

    const snippetBlock = lesson.analysis.snippet
      ? html`
          <h3>${lesson.analysis.snippetLabel || "Ejemplo concreto"}</h3>
          <pre class="code-block"><code>${lesson.analysis.snippet}</code></pre>
        `
      : "";

    function looksLikeCode(txt) {
      const s = String(txt || "").trim();
      if (!s) return false;
      const lines = s.split("\n").map((l) => l.trim()).filter(Boolean);
      const codeLines = lines.filter((l) => /[{}\[\];]|<\/?[a-z][\w-]*[\s>]|^(SELECT|INSERT|UPDATE|DELETE|CREATE|git |curl |npm |node |adb |HTTP\/|class |function |const |let |var |diff )/i.test(l)).length;
      return codeLines > 0 && codeLines >= Math.ceil(lines.length / 2);
    }
    function renderEvidenceBody(text) {
      if (looksLikeCode(text)) {
        return html`<pre class="code-block tel335-io-code"><code>${text}</code></pre>`;
      }
      const blocks = String(text || "").split(/\n+/).map((l) => l.trim()).filter(Boolean);
      return html`<div class="tel335-io-text">${blocks.map((line) => {
        const isLabel = /^[A-ZÁÉÍÓÚÑ][^:]{2,42}:$/.test(line);
        const isMetricOrReq = /(?:p95\s*<|req\/s|\b[245]\d{2}\b|>=?\s*\d+\s*px|\/api\/)/i.test(line);
        return isLabel
          ? html`<p class="tel335-io-label">${line}</p>`
          : html`<p class="${isMetricOrReq ? "tel335-io-metric" : ""}">${line}</p>`;
      })}</div>`;
    }

    const evidenceBlock = lesson.evidence
      ? html`
          <section class="callout tel335-evidence-section">
            <h3>Evidencia simulada · ${lesson.evidence.title}</h3>
            <div class="tel335-io-grid">
              <div class="tel335-io-card">
                <p class="tel335-io-head"><strong>Entrada / contexto</strong></p>
                ${renderEvidenceBody(lesson.evidence.input)}
              </div>
              <div class="tel335-io-card">
                <p class="tel335-io-head"><strong>Resultado observado</strong></p>
                ${renderEvidenceBody(lesson.evidence.output)}
              </div>
            </div>
            <p>${lesson.evidence.note}</p>
          </section>
        `
      : "";

    const workedBlock = lesson.workedExample
      ? html`
          <section class="callout">
            <h3>Ejemplo guiado paso a paso · ${lesson.workedExample.title}</h3>
            <ol class="tel335-worked-steps">
              ${(lesson.workedExample.steps || []).map((st) => html`<li>${st}</li>`)}
            </ol>
            <p><strong>Conclusión verificable:</strong> ${lesson.workedExample.takeaway}</p>
          </section>
        `
      : "";

    const transferBlock = lesson.transfer
      ? html`
          <section class="callout">
            <h3>Ejercicio de transferencia · ${lesson.transfer.title}</h3>
            <p>${lesson.transfer.scenario}</p>
            <p><strong>Tu tarea:</strong> ${lesson.transfer.prompt}</p>
            <details class="tel335-details">
              <summary>Ver solución razonada</summary>
              <p>${lesson.transfer.solution}</p>
            </details>
          </section>
        `
      : "";

    const quizBlocks = (lesson.practice.quiz || []).map((q) => {
      const orderedOpts = PyBook.shuffleOptionsSeeded
        ? PyBook.shuffleOptionsSeeded(q.options, `${lesson.id}:${q.id}:${state.quizSeed}`)
        : q.options;
      const opts = orderedOpts.map((o) => html`
        <label class="quiz-option">
          <input type="radio" name="tel335-${lesson.id}-${q.id}" value="${o.id}" data-quiz-id="${q.id}"${raw(state.answers[q.id] === o.id ? " checked" : "")} />
          <span>${o.text}</span>
        </label>
      `);
      return html`
        <fieldset class="quiz-question">
          <legend class="quiz-question-title">${q.prompt}</legend>
          <div class="quiz-options">${opts}</div>
          <p id="tel335-fb-${q.id}" class="tel335-quiz-feedback" role="status" aria-live="polite"></p>
        </fieldset>
      `;
    });

    PyBook.setSafeHtml(
      els.article,
      html`
        <div class="tel335-lesson">
          <header class="opt-hero">
            <p class="opt-eyebrow">${mod.title} · ${lesson.code.split("·").pop().trim()}</p>
            <h1>${lesson.rawTitle}</h1>
            <p class="opt-lead">${lesson.summary}</p>
            <div class="opt-stats-row">
              <span class="opt-stat-chip">Ticket: <code>${lesson.problem.ticket}</code></span>
            </div>
          </header>

          <section class="callout">
            <h2>1 · Planteamiento del problema</h2>
            <p><strong>${lesson.problem.title}.</strong> ${lesson.problem.body}</p>
          </section>
          ${evidenceBlock}

          <section>
            <h2>2 · Explicación visual interactiva</h2>
            ${buildDiagramSvg(lesson.diagram)}
            <div class="tel335-stepper-controls">${stepBtns}</div>
            <div id="tel335-step-panel" class="callout tel335-step-panel" role="status" aria-live="polite"></div>
            <details class="tel335-details">
              <summary>Alternativa textual equivalente al diagrama (${steps.length} pasos)</summary>
              <ol class="tel335-alt-list">${altList}</ol>
            </details>
          </section>

          <section>
            <h2>3 · Comparativa y ejemplo</h2>
            <h3>${lesson.analysis.title}</h3>
            <div class="tel335-table-wrap">
              <table class="tel335-table">
                <thead><tr>${ths}</tr></thead>
                <tbody>${trs}</tbody>
              </table>
            </div>
            ${snippetBlock}
            ${workedBlock}
          </section>

          <section>
            <h2>4 · Práctica y transferencia</h2>
            ${transferBlock}
            <h3>Actividad A · ${lesson.practice.orderTitle}</h3>
            <p>Usa <strong>Subir</strong> y <strong>Bajar</strong> (compatible con teclado) para ordenar los pasos.</p>
            <ol id="tel335-order-list" class="tel335-order-list"></ol>
            <div class="tel335-action-row">
              <button type="button" id="tel335-check-order" class="code-btn opt-primary-btn">Comprobar orden</button>
              <button type="button" id="tel335-reset-order" class="code-btn">Mezclar de nuevo</button>
            </div>
            <p id="tel335-order-feedback" class="tel335-quiz-feedback" role="status" aria-live="polite"></p>

            <h3>Actividad B · Diagnóstico rápido (${lesson.practice.quiz.length} preguntas)</h3>
            <div class="tel335-quiz-list">${quizBlocks}</div>

            <div id="tel335-practice-summary" class="callout tel335-summary" role="status" aria-live="polite"></div>
            <div class="tel335-action-row">
              <button type="button" id="tel335-finish-lesson" class="code-btn opt-primary-btn">${done ? "Clase completada ✓ (desmarcar)" : "Marcar clase como completada"}</button>
              <a href="#${WELCOME_ID}" class="code-btn">Programa</a>
            </div>
          </section>
        </div>
      `
    );

    wireLesson(lesson, state, catalog, mod);
    setPrevNext(prevRoute, nextRoute);
    return `Aplicación web · ${lesson.code} · ${lesson.rawTitle}`;
  }

  function wireLesson(lesson, initialState, catalog, mod) {
    const article = PyBook._ctx?.els?.article;
    if (!article) return;
    const steps = lesson.diagram.steps || [];
    const orderItems = lesson.practice.orderItems || [];
    const quiz = lesson.practice.quiz || [];
    const state = {
      order: [...initialState.order],
      orderChecked: Boolean(initialState.orderChecked),
      answers: { ...initialState.answers },
      quizSeed: initialState.quizSeed,
    };

    const stepPanel = article.querySelector("#tel335-step-panel");
    const selectStep = (num) => {
      const step = steps.find((s) => s.num === Number(num)) || steps[0];
      if (!step) return;
      article.querySelectorAll(".tel335-step-btn").forEach((b) => {
        b.setAttribute("aria-pressed", String(Number(b.dataset.stepSelect) === step.num));
      });
      article.querySelectorAll(".tel335-svg-node").forEach((g) => {
        g.classList.toggle("is-active", Number(g.dataset.step) === step.num);
      });
      if (stepPanel) {
        PyBook.setSafeHtml(
          stepPanel,
          PyBook.html`
            <div class="callout-title">Paso ${step.num} de ${steps.length} · ${step.title} (${step.layer})</div>
            <p>${step.detail}</p>
            <p><strong>Si falla aquí:</strong> ${step.failure}</p>
          `
        );
      }
    };
    article.querySelectorAll(".tel335-step-btn").forEach((btn) => {
      btn.addEventListener("click", () => selectStep(btn.dataset.stepSelect));
    });
    article.querySelectorAll(".tel335-svg-node").forEach((node) => {
      node.addEventListener("click", () => selectStep(node.dataset.step));
      node.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          selectStep(node.dataset.step);
        }
      });
    });
    selectStep(1);

    const orderListEl = article.querySelector("#tel335-order-list");
    const orderFeedbackEl = article.querySelector("#tel335-order-feedback");
    const summaryEl = article.querySelector("#tel335-practice-summary");

    const isOrderExact = () => state.order.every((origIdx, pos) => origIdx === pos);

    const updateSummary = () => {
      if (!summaryEl) return;
      const orderOk = state.orderChecked && isOrderExact();
      const quizCorrect = quiz.filter((q) => Boolean(q.options.find((o) => o.id === state.answers[q.id])?.ok)).length;
      const quizAnswered = quiz.filter((q) => Boolean(state.answers[q.id])).length;
      const score = (orderOk ? 1 : 0) + quizCorrect;
      const maxScore = 1 + quiz.length;
      PyBook.setSafeHtml(
        summaryEl,
        PyBook.html`
          <div class="callout-title">Resumen de la práctica</div>
          <p><strong>Ordenamiento:</strong> ${state.orderChecked ? (orderOk ? "correcto (1/1)" : "por ajustar (0/1)") : "sin comprobar"} · <strong>Preguntas:</strong> ${quizCorrect}/${quiz.length} correctas (${quizAnswered}/${quiz.length} respondidas) · <strong>Total:</strong> ${score}/${maxScore}.</p>
        `
      );
    };

    const renderOrderFeedback = () => {
      if (!orderFeedbackEl) return;
      if (!state.orderChecked) {
        orderFeedbackEl.textContent = "";
        orderFeedbackEl.className = "tel335-quiz-feedback";
        return;
      }
      const wrongPos = state.order.findIndex((origIdx, pos) => origIdx !== pos);
      if (wrongPos === -1) {
        orderFeedbackEl.textContent = "✓ Orden correcto. Todos los pasos están en secuencia.";
        orderFeedbackEl.className = "tel335-quiz-feedback is-ok";
      } else {
        orderFeedbackEl.textContent = `✗ Revisa la posición ${wrongPos + 1}: debería ir «${orderItems[wrongPos]}».`;
        orderFeedbackEl.className = "tel335-quiz-feedback is-err";
      }
    };

    const renderOrderList = () => {
      if (!orderListEl) return;
      const itemsHtml = state.order.map((origIdx, pos) => {
        const label = orderItems[origIdx] || String(origIdx);
        const mark = state.orderChecked ? (origIdx === pos ? "✓" : "↺") : "";
        return PyBook.html`
          <li class="tel335-order-item">
            <span class="tel335-order-label"><strong>${pos + 1}.</strong> ${label}</span>
            <span class="tel335-order-actions">
              <span class="tel335-order-mark" aria-hidden="true">${mark}</span>
              <button type="button" class="code-btn" data-move-dir="-1" data-move-idx="${pos}" aria-label="Subir paso ${pos + 1}: ${label}"${PyBook.raw(pos === 0 ? " disabled" : "")}>Subir</button>
              <button type="button" class="code-btn" data-move-dir="1" data-move-idx="${pos}" aria-label="Bajar paso ${pos + 1}: ${label}"${PyBook.raw(pos === state.order.length - 1 ? " disabled" : "")}>Bajar</button>
            </span>
          </li>
        `;
      });
      PyBook.setSafeHtml(orderListEl, PyBook.html`${itemsHtml}`);
      orderListEl.querySelectorAll("button[data-move-dir]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const idx = Number(btn.dataset.moveIdx);
          const dir = Number(btn.dataset.moveDir);
          const target = idx + dir;
          if (target < 0 || target >= state.order.length) return;
          const next = [...state.order];
          [next[idx], next[target]] = [next[target], next[idx]];
          state.order = next;
          state.orderChecked = false;
          saveLessonAttempt(lesson.id, state);
          renderOrderList();
          renderOrderFeedback();
          updateSummary();
          const refocused = orderListEl.querySelector(`button[data-move-dir="${dir}"][data-move-idx="${target}"]`);
          refocused?.focus();
        });
      });
    };

    renderOrderList();
    renderOrderFeedback();

    article.querySelector("#tel335-check-order")?.addEventListener("click", () => {
      state.orderChecked = true;
      saveLessonAttempt(lesson.id, state);
      renderOrderList();
      renderOrderFeedback();
      updateSummary();
    });

    article.querySelector("#tel335-reset-order")?.addEventListener("click", () => {
      state.order = shuffledIndices(orderItems.length);
      state.orderChecked = false;
      saveLessonAttempt(lesson.id, state);
      renderOrderList();
      renderOrderFeedback();
      updateSummary();
    });

    const paintFb = (qid) => {
      const q = quiz.find((item) => item.id === qid);
      const fbEl = article.querySelector(`#tel335-fb-${qid}`);
      if (!q || !fbEl) return;
      const opt = q.options.find((o) => o.id === state.answers[qid]);
      if (!opt) { fbEl.textContent = ""; fbEl.className = "tel335-quiz-feedback"; return; }
      fbEl.textContent = `${opt.ok ? "✓" : "✗"} ${opt.fb}`;
      fbEl.className = `tel335-quiz-feedback ${opt.ok ? "is-ok" : "is-err"}`;
    };
    quiz.forEach((q) => paintFb(q.id));
    article.querySelectorAll("input[data-quiz-id]").forEach((input) => {
      input.addEventListener("change", () => {
        state.answers[input.dataset.quizId] = input.value;
        saveLessonAttempt(lesson.id, state);
        paintFb(input.dataset.quizId);
        updateSummary();
      });
    });

    article.querySelector("#tel335-finish-lesson")?.addEventListener("click", () => {
      toggleTel335Complete();
      const btn = article.querySelector("#tel335-finish-lesson");
      if (btn) btn.textContent = getCompletedSet().has(lesson.id) ? "Clase completada ✓ (desmarcar)" : "Marcar clase como completada";
      updateSidebarStats(catalog);
    });

    updateSummary();

    if (mod.lessons?.at(-1)?.id === lesson.id) {
      mountEntregasPequenas(article, mod);
    }
  }

  let entregasCache = null;
  async function mountEntregasPequenas(article, mod) {
    if (typeof document === "undefined" || typeof document.createElement !== "function") return;
    const shell = article?.querySelector?.(".tel335-shell") || article;
    if (!shell || typeof shell.append !== "function") return;
    shell.querySelector?.("[data-tel335-offline='entrega']")?.remove?.();
    if (!entregasCache) {
      try {
        const r = await fetch("tel335/data/entregas-pequenas.json");
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        entregasCache = await r.json();
      } catch {
        const box = document.createElement("section");
        box.className = "tel335-card";
        box.dataset.tel335Offline = "entrega";
        box.setAttribute("role", "alert");
        box.style.marginTop = "1.25rem";
        const p = document.createElement("p");
        p.textContent = "Esta entrega pequeña aún no está disponible sin conexión. Descarga el paquete offline o conéctate para reintentar.";
        const b = document.createElement("button");
        b.type = "button";
        b.className = "code-btn";
        b.textContent = "Reintentar";
        b.addEventListener("click", () => mountEntregasPequenas(article, mod));
        box.append(p, b);
        const fin = shell.querySelector("#tel335-finish-lesson")?.closest("section, footer, .tel335-footer");
        if (fin && fin.parentNode === shell) shell.insertBefore(box, fin); else shell.append(box);
        return;
      }
    }
    const modKey = (mod.code || "").toLowerCase();
    const item = (entregasCache.modules || []).find((m) => m.moduleId === modKey);
    if (!item) return;

    const sec = document.createElement("section");
    sec.className = "tel335-card";
    sec.dataset.tel335Entrega = modKey;
    sec.style.marginTop = "1.25rem";

    const h2 = document.createElement("h2");
    h2.textContent = `Entrega pequeña verificable · ${mod.code}`;
    const modeP = document.createElement("p");
    modeP.style.cssText = "color:var(--fg-muted);font-size:0.9rem;margin:0.25rem 0 0.65rem;";
    const isPilot = entregasCache.apiContractPilot?.moduleId === modKey;
    modeP.textContent = isPilot
      ? "Modalidad: validación ejecutable localmente en JavaScript (sin servidor remoto) + justificación escrita."
      : `Modalidad: ejercicio en papel / entrega breve (${item.kind}).`;
    const promptP = document.createElement("p");
    promptP.textContent = item.deliverable;
    const area = document.createElement("textarea");
    area.rows = 3;
    area.placeholder = "Redacta tu respuesta o evidencia aquí antes de pasar al certamen…";
    area.setAttribute("aria-label", `Entrega pequeña ${mod.code}`);
    area.style.cssText = "width:100%;box-sizing:border-box;padding:0.55rem 0.7rem;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--fg);font:inherit;margin:0.4rem 0 0.65rem;";
    sec.append(h2, modeP, promptP, area);

    if (isPilot && entregasCache.apiContractPilot) {
      const pilot = entregasCache.apiContractPilot;
      const pilotBox = document.createElement("div");
      pilotBox.style.cssText = "margin-top:0.75rem;padding:0.85rem;border:1px solid var(--border);border-radius:10px;background:var(--bg);";
      const h3 = document.createElement("h3");
      h3.style.margin = "0 0 0.35rem";
      h3.textContent = `Laboratorio local: ${pilot.endpoint}`;
      const pDesc = document.createElement("p");
      pDesc.style.margin = "0 0 0.5rem";
      pDesc.textContent = pilot.description;
      const jsonInput = document.createElement("textarea");
      jsonInput.rows = 3;
      jsonInput.value = JSON.stringify(pilot.cases?.[0]?.input || {}, null, 2);
      jsonInput.setAttribute("aria-label", "Payload JSON de prueba");
      jsonInput.style.cssText = "width:100%;box-sizing:border-box;font-family:var(--font-mono,ui-monospace,monospace);font-size:0.85rem;padding:0.5rem;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--fg);";
      const btnRow = document.createElement("div");
      btnRow.style.cssText = "display:flex;flex-wrap:wrap;gap:0.45rem;margin:0.5rem 0;";
      const out = document.createElement("pre");
      out.className = "code-block";
      out.setAttribute("role", "status");
      out.setAttribute("aria-live", "polite");
      out.textContent = "Pulsa «Validar payload» para probar la función validarNota().";

      function runValidator(body) {
        if (!body || typeof body !== "object" || Array.isArray(body)) return { status: 400, error: "Cuerpo JSON requerido" };
        const titulo = typeof body.titulo === "string" ? body.titulo.trim() : "";
        if (titulo.length < 3 || titulo.length > 80) return { status: 400, error: "titulo debe tener 3..80 caracteres" };
        if (!Array.isArray(body.tags) || body.tags.some((t) => typeof t !== "string")) return { status: 400, error: "tags debe ser arreglo de strings" };
        return { status: 201, data: { titulo, tags: [...new Set(body.tags.map((t) => t.trim().toLowerCase()).filter(Boolean))] } };
      }

      function execPayload(explanation = "") {
        try {
          const parsed = JSON.parse(jsonInput.value);
          const res = runValidator(parsed);
          out.textContent = `HTTP ${res.status}\n${JSON.stringify(res, null, 2)}${explanation ? `\n\nNota: ${explanation}` : ""}`;
        } catch (err) {
          out.textContent = `JSON inválido: ${err.message}`;
        }
      }

      const runBtn = document.createElement("button");
      runBtn.type = "button";
      runBtn.className = "code-btn opt-primary-btn";
      runBtn.textContent = "Validar payload";
      runBtn.addEventListener("click", () => execPayload());
      btnRow.append(runBtn);

      (pilot.cases || []).forEach((c) => {
        const cb = document.createElement("button");
        cb.type = "button";
        cb.className = "code-btn";
        cb.textContent = `Caso: ${c.label} (${c.expectedStatus})`;
        cb.addEventListener("click", () => {
          jsonInput.value = JSON.stringify(c.input, null, 2);
          execPayload(c.explanation);
        });
        btnRow.append(cb);
      });

      const det = document.createElement("details");
      det.style.marginTop = "0.6rem";
      const sum = document.createElement("summary");
      sum.textContent = "Ver implementación de referencia (validarNota)";
      const refPre = document.createElement("pre");
      refPre.className = "code-block";
      const refCode = document.createElement("code");
      refCode.textContent = pilot.validatorJs;
      refPre.append(refCode);
      det.append(sum, refPre);

      pilotBox.append(h3, pDesc, jsonInput, btnRow, out, det);
      sec.append(pilotBox);
    }

    const finishSec = shell.querySelector("#tel335-finish-lesson")?.closest("section, footer, .tel335-footer");
    if (finishSec && finishSec.parentNode === shell) shell.insertBefore(sec, finishSec);
    else shell.append(sec);
  }

  function renderExamView(catalog, ev, prevRoute, nextRoute) {
    const els = PyBook._ctx?.els;
    if (!els?.article) return ev.rawTitle;
    const { html, raw } = PyBook;
    const storage = examStorageAdapter();
    let activeVersion = "A";
    let reviewAttemptId = null;

    function buildExamObj(ver) {
      const vData = ev.versions?.[ver] || ev.versions?.A || { mcQuestions: [], devTasks: [] };
      const problemCount = (vData.mcQuestions?.length || 0) + (vData.devTasks?.length || 0);
      return {
        duracion: ev.duracionMin || 90,
        revision: ver === "B" ? 2 : 1,
        problemas: Array.from({ length: Math.max(1, problemCount) }, () => ({
          codigoInicial: JSON.stringify({ v: ver, choice: "", text: "" }),
        })),
      };
    }

    function getSession(ver) {
      const exam = buildExamObj(ver);
      return {
        exam,
        session: PyBook.certamenSession.createSession({
          storage,
          moduleId: ev.id,
          exam,
        }),
      };
    }

    function draw() {
      clearExamTimer();
      const { session } = getSession(activeVersion);
      let attempts = session.attempts();
      // Recuperar automáticamente entregas interrumpidas o vencidas antes de dibujar
      for (const a of attempts) {
        if (a.estado === "en_curso" && (a.entrega_iniciada || PyBook.certamenSession.remaining(a, Date.now()) <= 0)) {
          const aVerLabel = a.revision === 2 ? "B" : "A";
          const aMcQs = (ev.versions?.[aVerLabel] || ev.versions?.A)?.mcQuestions || [];
          const frozen = a.entrega_iniciada ? a : session.freeze(a.id, a.codigos || []);
          const scores = aMcQs.map((q, qIdx) => {
            const d = parseExamDraft(frozen.codigos?.[qIdx]);
            return q.options.find((o) => o.id === d.choice)?.ok ? (q.points || 10) : 0;
          });
          session.recordGrade(a.id, scores);
          const doneSet = getCompletedSet();
          doneSet.add(ev.id);
          saveCompletedSet(doneSet);
        }
      }
      attempts = session.attempts();
      const activeAttempt = attempts.find((a) => a.estado === "en_curso") || null;
      const shownAttempt = reviewAttemptId
        ? attempts.find((a) => a.id === reviewAttemptId) || activeAttempt
        : activeAttempt || attempts[attempts.length - 1] || null;

      const effectiveVer = shownAttempt?.revision === 2 ? "B" : shownAttempt?.revision === 1 ? "A" : activeVersion;
      const verData = ev.versions?.[effectiveVer] || ev.versions?.A || { mcQuestions: [], devTasks: [] };
      const mcQs = verData.mcQuestions || [];
      const devTs = verData.devTasks || [];
      const isRunning = Boolean(shownAttempt && shownAttempt.estado === "en_curso");
      const isReviewed = Boolean(shownAttempt && shownAttempt.estado === "entregado");
      const remainingSec = isRunning ? PyBook.certamenSession.remaining(shownAttempt, Date.now()) : 0;

      const allReviews = storage.get(EXAM_REVIEW_KEY, {}) || {};
      const selfScores = (shownAttempt && allReviews[shownAttempt.id]) || {};

      const readDraft = (idx) => parseExamDraft(shownAttempt?.codigos?.[idx]);

      const breakdownHtml = (ev.timeBreakdown || []).map(
        (t) => html`<li><strong>${t.apartado}</strong>: ${t.minutos} min · ${t.puntaje} pts</li>`
      );

      const calcTaskSelf = (t, selfMap) => {
        if (Array.isArray(t.criteria) && t.criteria.length) {
          const hasGranular = t.criteria.some((c) => Object.hasOwn(selfMap, c.id));
          if (hasGranular) {
            return { pts: t.criteria.reduce((cs, c) => cs + Number(selfMap[c.id] ?? 0), 0), legacy: false, graded: true };
          }
          if (Object.hasOwn(selfMap, t.id)) {
            return { pts: Number(selfMap[t.id] ?? 0), legacy: true, graded: true };
          }
          return { pts: 0, legacy: false, graded: false };
        }
        return Object.hasOwn(selfMap, t.id)
          ? { pts: Number(selfMap[t.id] ?? 0), legacy: false, graded: true }
          : { pts: 0, legacy: false, graded: false };
      };

      const attemptBtns = attempts.map((a, i) => {
        const verLabel = a.revision === 2 ? "B" : "A";
        const dateStr = a.inicio ? new Date(a.inicio).toLocaleDateString("es-CL") : "";
        const selfMap = (allReviews && allReviews[a.id]) || {};
        const aVer = ev.versions?.[verLabel] || ev.versions?.A || { devTasks: [] };
        const aTasks = (aVer.devTasks || []).map((t) => calcTaskSelf(t, selfMap));
        const aDevPts = aTasks.reduce((sum, x) => sum + x.pts, 0);
        const anyPending = aTasks.some((x) => !x.graded);
        const aTotal = Number(a.total ?? 0) + aDevPts;
        const statusLabel = a.estado === "en_curso"
          ? "en curso"
          : `entregado · ${dateStr ? dateStr + " · " : ""}${a.total ?? 0}/40 auto + ${anyPending ? `${aDevPts}/60 (pendiente)` : `${aDevPts}/60 autoeval`} = ${aTotal}/100`;
        return html`
          <button type="button" class="code-btn" data-t35-attempt="${a.id}" aria-pressed="${String(shownAttempt?.id === a.id)}">
            Intento ${i + 1} (Forma ${verLabel} · ${statusLabel})
          </button>
        `;
      });

      const mcBlocks = mcQs.map((q, qIdx) => {
        const draft = readDraft(qIdx);
        const picked = q.options.find((o) => o.id === draft.choice);
        const orderedOpts = PyBook.shuffleOptionsSeeded
          ? PyBook.shuffleOptionsSeeded(q.options, `${shownAttempt?.id || ev.id}:${q.id}`)
          : q.options;
        const opts = orderedOpts.map((o) => html`
          <label class="quiz-option">
            <input type="radio" name="t35-${ev.id}-${q.id}" value="${o.id}" data-t35-mc="${qIdx}"${raw(draft.choice === o.id ? " checked" : "")}${raw(!isRunning ? " disabled" : "")} />
            <span>${o.text}</span>
          </label>
        `);
        const fbHtml = isReviewed
          ? html`<p class="tel335-quiz-feedback ${picked?.ok ? "is-ok" : "is-err"}">${picked ? `${picked.ok ? `✓ +${q.points} pts` : "✗ 0 pts"} · ${picked.fb}` : "✗ 0 pts · Sin respuesta seleccionada."}</p>`
          : "";
        return html`
          <fieldset class="quiz-question">
            <legend class="quiz-question-title">${q.prompt} (${q.points || 10} pts)</legend>
            <div class="quiz-options">${opts}</div>
            ${fbHtml}
          </fieldset>
        `;
      });

      const devBlocks = devTs.map((t, dIdx) => {
        const slotIdx = mcQs.length + dIdx;
        const draft = readDraft(slotIdx);
        const hasCriteria = Array.isArray(t.criteria) && t.criteria.length > 0;
        const evSpec = t.evidenceSpec && typeof t.evidenceSpec === "object" ? t.evidenceSpec : null;
        const cal = t.calibratedPartial && typeof t.calibratedPartial === "object" ? t.calibratedPartial : null;
        const taskEval = calcTaskSelf(t, selfScores);
        const taskSelfPts = taskEval.pts;
        const legacyNote = taskEval.legacy
          ? html`<p class="tel335-data-note"><strong>Autoevaluación previa (formato 0/15/30):</strong> ${taskSelfPts}/${t.points} pts preservados. Seleccionar un criterio granular la reemplazará.</p>`
          : "";
        const pendingNote = !taskEval.graded
          ? html`<p class="tel335-data-note">○ Pendiente de autoevaluación escrita.</p>`
          : "";
        const evidenceHtml = evSpec
          ? html`
              <div class="tel335-evidence-spec">
                <p><strong>Evidencia observable requerida:</strong> ${evSpec.artifact}</p>
                <p><strong>Comprobación automática:</strong> ${evSpec.autoChecks}</p>
                <p><strong>Revisión humana:</strong> ${evSpec.humanReview}</p>
                <p><strong>Implementaciones equivalentes aceptadas:</strong> ${evSpec.equivalentSolutions}</p>
              </div>
            `
          : "";
        const calibratedHtml = cal
          ? html`
              <div class="tel335-data-note">
                <p><strong>Ejemplo calibrado parcialmente correcto (${cal.score}):</strong> ${cal.answer}</p>
                <ul>
                  ${(cal.breakdown || []).map((b) => html`<li><strong>${b.criterion} (${b.awarded}/10):</strong> ${b.reason}</li>`)}
                </ul>
                <p><strong>Cómo subir a puntaje completo:</strong> ${cal.howToReachFull}</p>
              </div>
            `
          : "";
        const rubricHtml = isReviewed
          ? html`
              <details class="tel335-details" open>
                <summary>Autoevaluación (no automática) · Pauta de corrección (${taskSelfPts}/${t.points} pts)</summary>
                <p><strong>Criterio completo:</strong> ${t.rubric}</p>
                <p><em>${t.partialExample}</em></p>
                ${evidenceHtml}
                ${calibratedHtml}
                ${legacyNote}
                ${pendingNote}
                ${hasCriteria
                  ? html`
                      <div class="tel335-rubric-grid">
                        ${t.criteria.map((c) => {
                          const cPts = Number(selfScores[c.id] ?? 0);
                          return html`
                            <div class="tel335-rubric-row">
                              <label for="t35-sel-${c.id}"><strong>${c.label} (${c.points} pts)</strong></label>
                              <select id="t35-sel-${c.id}" class="tel335-rubric-select" data-t35-self="${c.id}">
                                <option value="0"${raw(cPts === 0 ? " selected" : "")}>0 pts · ${c.levels?.[0] || "No logrado"}</option>
                                <option value="5"${raw(cPts === 5 ? " selected" : "")}>5 pts · ${c.levels?.[5] || "Parcial"}</option>
                                <option value="10"${raw(cPts === 10 ? " selected" : "")}>10 pts · ${c.levels?.[10] || "Completo"}</option>
                              </select>
                            </div>
                          `;
                        })}
                      </div>
                    `
                  : html`
                      <label>Puntaje autoevaluado:
                        <select class="tel335-rubric-select" data-t35-self="${t.id}">
                          <option value="0"${raw(taskSelfPts === 0 ? " selected" : "")}>0 pts · No logrado</option>
                          <option value="${Math.round(t.points / 2)}"${raw(taskSelfPts === Math.round(t.points / 2) ? " selected" : "")}>${Math.round(t.points / 2)} pts · Parcial</option>
                          <option value="${t.points}"${raw(taskSelfPts === t.points ? " selected" : "")}>${t.points} pts · Completo</option>
                        </select>
                      </label>
                    `}
              </details>
            `
          : "";
        const publicRubricHint = !isReviewed && hasCriteria
          ? html`<p style="margin:0.35rem 0 0;font-size:0.84rem;color:var(--fg-muted);"><strong>Rúbrica pública previa al intento (${t.points} pts):</strong> ${t.criteria.map((c) => `${c.label} (${c.points} pts)`).join(" · ")}. La pauta de solución se revela tras entregar.</p>`
          : "";
        return html`
          <article class="callout">
            <div class="callout-title">${t.title}</div>
            <p>${t.prompt}</p>
            ${publicRubricHint}
            <label for="t35-dev-${t.id}"><strong>Tu respuesta de desarrollo:</strong></label>
            <textarea id="t35-dev-${t.id}" class="tel335-textarea" data-t35-dev="${slotIdx}" placeholder="Escribe tu diagnóstico, diseño, criterios o prueba verificable..."${raw(!isRunning ? " disabled" : "")}>${draft.text || ""}</textarea>
            ${rubricHtml}
          </article>
        `;
      });

      const autoPts = isReviewed ? Number(shownAttempt.total || 0) : 0;
      const devEvalList = isReviewed ? devTs.map((t) => calcTaskSelf(t, selfScores)) : [];
      const devPts = devEvalList.reduce((sum, x) => sum + x.pts, 0);
      const anyDevPending = isReviewed && devEvalList.some((x) => !x.graded);
      const selfTotalPts = autoPts + devPts;
      const allHumanReviews = storage.get("pybook_tel335_exam_reviews_v1", {}) || {};
      const humanRev = shownAttempt ? allHumanReviews[shownAttempt.id] || null : null;
      const revValid = Boolean(humanRev && humanRev.examId === ev.id && humanRev.attemptId === shownAttempt.id);
      const revDevPts = revValid ? (humanRev.criteria || []).reduce((s, c) => s + Number(c.points || 0), 0) : 0;
      const revTotal = revValid ? autoPts + revDevPts : 0;
      const statusHtml = revValid
        ? html`<strong class="${humanRev.passed ? "tel335-quiz-feedback is-ok" : "tel335-quiz-feedback is-err"}">${humanRev.passed ? `✓ Revisado · Aprobado (${revTotal}/100 pts)` : `✗ Revisado · Requiere ajustes (${revTotal}/100 pts)`}</strong>`
        : html`<strong class="tel335-quiz-feedback">Pendiente de revisión humana (autoevaluación orientativa: ${selfTotalPts}/100 pts — NO equivale a aprobado)</strong>`;
      const revDetailHtml = revValid
        ? html`
            <div class="tel335-data-note" data-t35-human-review="${shownAttempt.id}">
              <p><strong>Devolución vinculada a ${humanRev.examId} / ${humanRev.attemptId} · Revisor declarado: ${humanRev.reviewer}</strong> (identidad declarada, sin verificación criptográfica externa).</p>
              <ul>
                ${(humanRev.criteria || []).map((c) => html`<li><strong>${c.id} (${c.points} pts):</strong> ${c.comment}</li>`)}
              </ul>
              ${humanRev.notes ? html`<p><strong>Nota general:</strong> ${humanRev.notes}</p>` : ""}
            </div>
          `
        : "";

      const returnToDraftBtn = activeAttempt && shownAttempt && shownAttempt.id !== activeAttempt.id
        ? html`<button type="button" class="code-btn opt-primary-btn" data-t35-attempt="${activeAttempt.id}">Volver al borrador en curso</button>`
        : "";

      const summaryHtml = isReviewed
        ? html`
            <section class="callout" role="status" aria-live="polite" data-t35-exam-summary="${shownAttempt.id}">
              <div class="callout-title">Resultado del intento · Forma ${effectiveVer}</div>
              <p>
                <strong>Parte I (auto-corregida):</strong> ${autoPts}/40 pts ·
                <strong>Parte II (autoevaluación orientativa):</strong> ${devPts}/60 pts${anyDevPending ? " (pendiente de completar)" : ""} ·
                <strong>Total orientativo:</strong> ${selfTotalPts}/100 pts →
                ${statusHtml}
              </p>
              ${revDetailHtml}
              <div class="tel335-action-row" style="margin-top:0.5rem;">
                <button type="button" class="code-btn" data-t35-export-attempt="${shownAttempt.id}">Exportar entrega (JSON)</button>
              </div>
              <textarea class="tel335-textarea" rows="3" readonly hidden data-t35-export-out="${shownAttempt.id}"></textarea>
              <details class="tel335-details" style="margin-top:0.5rem;">
                <summary>Cargar devolución revisada por criterio (JSON · identidad declarada)</summary>
                <textarea class="tel335-textarea" rows="3" data-t35-rev-in="${shownAttempt.id}" placeholder='{"schema":"pybook_tel335_exam_review_v1","examId":"${ev.id}","attemptId":"${shownAttempt.id}","reviewer":"Nombre","passed":true,"totalDevPoints":50,"criteria":[{"id":"c1","points":50,"comment":"..."}],"notes":"..."}'></textarea>
                <button type="button" class="code-btn opt-primary-btn" data-t35-rev-apply="${shownAttempt.id}" style="margin-top:0.35rem;">Aplicar devolución revisada</button>
                <p role="status" aria-live="polite" data-t35-rev-msg="${shownAttempt.id}" style="margin:0.35rem 0 0;font-size:0.85rem;"></p>
              </details>
              ${returnToDraftBtn}
            </section>
          `
        : "";

      const timerBar = isRunning
        ? html`
            <div class="tel335-exam-bar">
              <div class="certamen-clock">
                <span>Tiempo restante: </span>
                <time id="t35-exam-timer" role="timer" aria-label="Tiempo restante">${formatMMSS(remainingSec)}</time>
              </div>
              <span id="t35-save-status" role="status" aria-live="polite">Guardado automáticamente</span>
              <button type="button" id="t35-submit-exam" class="code-btn opt-primary-btn">Entregar y corregir</button>
            </div>
          `
        : "";

      PyBook.setSafeHtml(
        els.article,
        html`
          <article class="opt-lesson-shell tel335-lesson" data-tel335-certamen="${ev.id}">
            <header class="opt-hero">
              <p class="opt-eyebrow">Aplicación web · ${ev.code}</p>
              <h1>${ev.rawTitle}</h1>
              <p class="opt-lead">${ev.scope}</p>
            </header>

            <section class="opt-meta-grid">
              <div class="opt-meta-card">
                <h2>Desglose de tiempo (${ev.duracionMin} min · 100 pts)</h2>
                <ul>${breakdownHtml}</ul>
              </div>
              <div class="opt-meta-card">
                <h2>Control del certamen (${attempts.length}/3 intentos)</h2>
                <div class="tel335-action-row">
                  ${!activeAttempt
                    ? html`
                        <button type="button" class="code-btn ${activeVersion === "A" ? "opt-primary-btn" : ""}" data-t35-ver="A" aria-pressed="${String(activeVersion === "A")}">Forma A</button>
                        <button type="button" class="code-btn ${activeVersion === "B" ? "opt-primary-btn" : ""}" data-t35-ver="B" aria-pressed="${String(activeVersion === "B")}">Forma B</button>
                      `
                    : ""}
                  <button type="button" id="t35-start-exam" class="code-btn opt-primary-btn"${raw(attempts.length >= 3 && !activeAttempt ? " disabled" : "")}>
                    ${activeAttempt ? "Reanudar certamen en curso" : `Iniciar certamen (${ev.duracionMin} min)`}
                  </button>
                </div>
                ${attempts.length ? html`<div class="tel335-action-row">${attemptBtns}</div>` : ""}
              </div>
            </section>

            ${timerBar}
            ${summaryHtml}
            ${!shownAttempt ? html`
              <section class="callout">
                <h2>Preparación del certamen</h2>
                <p>Repasa las cuatro clases del módulo. En la parte práctica se te pedirá justificar decisiones con evidencia y definir pruebas reproducibles.</p>
                <ul>${(catalog.modules.find((mod) => mod.id === ev.moduleId)?.lessons || []).map((lesson) => {
                  const lessonDone = getCompletedSet().has(lesson.id);
                  return html`<li><span aria-hidden="true">${lessonDone ? "✓" : "○"}</span> <a href="#${lesson.id}">${lesson.rawTitle}</a> (${lessonDone ? "Completada" : "Pendiente"})</li>`;
                })}</ul>
                <h3>Ensayo guiado</h3>
                <p>${ev.preparation.caseText} Escribe una decisión y cómo comprobarías su resultado antes de abrir el ejemplo.</p>
                <details class="tel335-details">
                  <summary>Ver una respuesta razonada</summary>
                  <p>${ev.preparation.answer}</p>
                </details>
                <h3>Qué puedes usar</h3>
                <p>Apuntes propios y las lecciones del módulo. Responde con tus propias explicaciones. Los problemas se resuelven por escrito y no requieren instalar herramientas ni entregar un proyecto.</p>
                <h3>Cómo se corrige</h3>
                <p>Las cuatro preguntas se corrigen automáticamente (40 puntos). Los dos problemas se autoevalúan con sus pautas (60 puntos). El objetivo orientativo es alcanzar 55 de 100.</p>
                <p>El reloj empieza al iniciar. El borrador se guarda y puedes reanudar dentro del plazo. Las pautas aparecen después de entregar.</p>
              </section>
            ` : html`

            <section class="callout">
              <div class="callout-title">${verData.caseTitle}</div>
              <p>${verData.caseBrief}</p>
            </section>

            <section>
              <h2>Parte I · Selección múltiple con evidencia (40 pts · 25 min)</h2>
              <div class="tel335-quiz-list">${mcBlocks}</div>
            </section>

            <section>
              <h2>Parte II · Problemas de aplicación (60 pts · 65 min)</h2>
              ${devBlocks}
            </section>
            `}

            <div class="tel335-action-row">
              <a href="#${WELCOME_ID}" class="code-btn">Volver al programa</a>
            </div>
          </article>
        `
      );

      // Enlazar selectores de forma / intento
      els.article.querySelectorAll("button[data-t35-ver]").forEach((btn) => {
        btn.addEventListener("click", () => {
          activeVersion = btn.dataset.t35Ver;
          reviewAttemptId = null;
          draw();
        });
      });

      els.article.querySelectorAll("button[data-t35-attempt]").forEach((btn) => {
        btn.addEventListener("click", () => {
          reviewAttemptId = btn.dataset.t35Attempt;
          draw();
        });
      });

      els.article.querySelector("#t35-start-exam")?.addEventListener("click", () => {
        const s = getSession(activeVersion).session;
        const started = s.start();
        reviewAttemptId = started.id;
        PyBook.announce?.(`Certamen ${ev.code} iniciado (${ev.duracionMin} minutos).`);
        draw();
      });

      if (isRunning && shownAttempt) {
        const statusEl = els.article.querySelector("#t35-save-status");
        let isSubmitting = false;

        const getLatestAttempt = () =>
          session.attempts().find((a) => a.id === shownAttempt.id) || null;

        const persistCode = (slotIdx, patch) => {
          const latest = getLatestAttempt();
          if (
            !latest ||
            latest.estado !== "en_curso" ||
            latest.entrega_iniciada ||
            PyBook.certamenSession.remaining(latest, Date.now()) <= 0
          ) {
            if (statusEl) statusEl.textContent = "Este intento ya no admite cambios (entregado o vencido).";
            draw();
            return;
          }
          const merged = (latest.codigos || []).slice();
          const prev = parseExamDraft(merged[slotIdx]);
          merged[slotIdx] = JSON.stringify({ ...prev, ...patch });
          session.save(shownAttempt.id, merged);
          if (statusEl) statusEl.textContent = "Guardado ✓";
        };

        els.article.querySelectorAll("input[data-t35-mc]").forEach((inp) => {
          inp.addEventListener("change", () => persistCode(Number(inp.dataset.t35Mc), { choice: inp.value }));
        });
        els.article.querySelectorAll("textarea[data-t35-dev]").forEach((ta) => {
          ta.addEventListener("input", () => persistCode(Number(ta.dataset.t35Dev), { text: ta.value }));
        });

        const submitExam = () => {
          if (isSubmitting) return;
          isSubmitting = true;
          clearExamTimer();
          const latest = getLatestAttempt();
          if (!latest || latest.estado === "entregado") {
            reviewAttemptId = shownAttempt.id;
            draw();
            return;
          }
          const latestCodes = (latest.codigos || []).slice();
          const frozen = latest.entrega_iniciada ? latest : session.freeze(shownAttempt.id, latestCodes);
          const scores = mcQs.map((q, qIdx) => {
            const d = parseExamDraft(frozen.codigos?.[qIdx]);
            const ok = Boolean(q.options.find((o) => o.id === d.choice)?.ok);
            return ok ? (q.points || 10) : 0;
          });
          session.recordGrade(shownAttempt.id, scores);
          const doneSet = getCompletedSet();
          doneSet.add(ev.id);
          saveCompletedSet(doneSet);
          updateSidebarStats(catalog);
          reviewAttemptId = shownAttempt.id;
          PyBook.announce?.("Certamen entregado y corregido.");
          draw();
        };

        els.article.querySelector("#t35-submit-exam")?.addEventListener("click", submitExam);

        const syncFromOtherTab = () => {
          const latest = getLatestAttempt();
          if (!latest || latest.estado !== "en_curso" || latest.entrega_iniciada) {
            reviewAttemptId = shownAttempt.id;
            draw();
            return;
          }
          // Sincronizar campos no enfocados sin robar el cursor de la pestaña activa
          const focused = document.activeElement;
          els.article.querySelectorAll("input[data-t35-mc]").forEach((inp) => {
            const slotIdx = Number(inp.dataset.t35Mc);
            const d = parseExamDraft(latest.codigos?.[slotIdx]);
            inp.checked = d.choice === inp.value;
          });
          els.article.querySelectorAll("textarea[data-t35-dev]").forEach((ta) => {
            if (ta === focused) return;
            const slotIdx = Number(ta.dataset.t35Dev);
            const d = parseExamDraft(latest.codigos?.[slotIdx]);
            if (ta.value !== (d.text || "")) ta.value = d.text || "";
          });
          if (statusEl) statusEl.textContent = "Sincronizado con otra pestaña ✓";
        };

        activeExamStorageHandler = (e) => {
          if (!e.key || e.key === EXAM_ATTEMPTS_KEY || e.key === EXAM_REVIEW_KEY) {
            syncFromOtherTab();
          }
        };
        if (typeof window.addEventListener === "function") {
          window.addEventListener("storage", activeExamStorageHandler);
        }

        const timerEl = els.article.querySelector("#t35-exam-timer");
        const warned = new Set();
        activeExamTimerId = setInterval(() => {
          const latest = getLatestAttempt();
          if (!latest || latest.estado !== "en_curso" || latest.entrega_iniciada) {
            submitExam();
            return;
          }
          const rem = PyBook.certamenSession.remaining(latest, Date.now());
          if (timerEl) timerEl.textContent = formatMMSS(rem);
          for (const mark of [1800, 600, 300, 60]) {
            if (rem <= mark && rem > mark - 2 && !warned.has(mark)) {
              warned.add(mark);
              PyBook.announce?.(`Quedan ${Math.round(mark / 60)} minutos en el certamen.`);
            }
          }
          if (rem <= 0) submitExam();
        }, 1000);
      } else {
        activeExamStorageHandler = (e) => {
          if (!e.key || e.key === EXAM_ATTEMPTS_KEY || e.key === EXAM_REVIEW_KEY) {
            draw();
          }
        };
        if (typeof window.addEventListener === "function") {
          window.addEventListener("storage", activeExamStorageHandler);
        }
      }

      if (isReviewed && shownAttempt) {
        els.article.querySelectorAll("select[data-t35-self]").forEach((sel) => {
          sel.addEventListener("change", () => {
            const all = storage.get(EXAM_REVIEW_KEY, {}) || {};
            const cur = { ...(all[shownAttempt.id] || {}), [sel.dataset.t35Self]: Number(sel.value) };
            storage.set(EXAM_REVIEW_KEY, { ...all, [shownAttempt.id]: cur });
            draw();
          });
        });
        els.article.querySelector(`[data-t35-export-attempt="${shownAttempt.id}"]`)?.addEventListener("click", () => {
          const out = els.article.querySelector(`[data-t35-export-out="${shownAttempt.id}"]`);
          if (!out) return;
          out.hidden = false;
          out.value = JSON.stringify({
            schema: "pybook_tel335_exam_submission_v1",
            examId: ev.id,
            attemptId: shownAttempt.id,
            version: effectiveVer,
            autoPts,
            autoMax: 40,
            devAnswers: devTs.map((t, dIdx) => ({ id: t.id, title: t.title, text: readDraft(mcQs.length + dIdx).text || "" })),
            rubric: devTs.map((t) => ({ id: t.id, points: t.points, criteria: t.criteria || [] })),
          }, null, 2);
        });
        els.article.querySelector(`[data-t35-rev-apply="${shownAttempt.id}"]`)?.addEventListener("click", () => {
          const inp = els.article.querySelector(`[data-t35-rev-in="${shownAttempt.id}"]`);
          const msg = els.article.querySelector(`[data-t35-rev-msg="${shownAttempt.id}"]`);
          if (!inp || !msg) return;
          let p;
          try { p = JSON.parse(inp.value); } catch { msg.textContent = "✗ JSON inválido."; return; }
          if (!p || p.schema !== "pybook_tel335_exam_review_v1" || p.examId !== ev.id || p.attemptId !== shownAttempt.id) {
            msg.textContent = `✗ Devolución rechazada: requiere schema=pybook_tel335_exam_review_v1, examId="${ev.id}" y attemptId="${shownAttempt.id}".`;
            return;
          }
          const reviewer = String(p.reviewer || "").trim();
          const criteria = Array.isArray(p.criteria) ? p.criteria : [];
          if (!reviewer || typeof p.passed !== "boolean" || !criteria.length || criteria.some((c) => !c?.id || typeof c.points !== "number" || !Number.isFinite(c.points) || c.points < 0 || !String(c.comment || "").trim())) {
            msg.textContent = "✗ Devolución rechazada: requiere reviewer, passed (boolean) y criteria con id, points (>=0) y comment por criterio.";
            return;
          }
          const sumDev = criteria.reduce((s, c) => s + Number(c.points), 0);
          if (sumDev > 60 || (typeof p.totalDevPoints === "number" && Math.abs(p.totalDevPoints - sumDev) > 0.01)) {
            msg.textContent = `✗ Devolución rechazada: suma de criterios (${sumDev}/60) incoherente con totalDevPoints.`;
            return;
          }
          const allH = storage.get("pybook_tel335_exam_reviews_v1", {}) || {};
          allH[shownAttempt.id] = {
            schema: "pybook_tel335_exam_review_v1",
            examId: ev.id,
            attemptId: shownAttempt.id,
            reviewer,
            passed: p.passed,
            criteria,
            notes: String(p.notes || "").trim(),
            totalDevPoints: sumDev,
            reviewedAt: new Date().toISOString(),
          };
          storage.set("pybook_tel335_exam_reviews_v1", allH);
          draw();
        });
      }
    }

    draw();
    setPrevNext(prevRoute, nextRoute);
    return `Aplicación web · ${ev.code} · ${ev.rawTitle}`;
  }

  async function ensureProjectData() {
    if (projectCache) return projectCache;
    const res = await fetch("tel335/data/proyecto-continuo.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar tel335/data/proyecto-continuo.json`);
    projectCache = await res.json();
    return projectCache;
  }

  function getProjectState() {
    const raw = PyBook.storage?.get(PROJECT_KEY, null);
    if (raw && typeof raw === "object" && !Array.isArray(raw)) {
      return {
        evidence: raw.evidence && typeof raw.evidence === "object" ? raw.evidence : {},
        checks: raw.checks && typeof raw.checks === "object" ? raw.checks : {},
      };
    }
    return { evidence: {}, checks: {} };
  }

  function saveProjectState(st) {
    PyBook.storage?.set(PROJECT_KEY, st);
  }

  async function renderProjectView(catalog) {
    const ctx = PyBook._ctx;
    const { els, html, raw } = ctx;
    const proj = await ensureProjectData();
    const st = getProjectState();
    const milestones = proj.milestones || [];
    const lessonTitleMap = new Map();
    for (const m of catalog?.modules || []) {
      for (const l of m.lessons || []) lessonTitleMap.set(l.id, `${l.code} · ${l.rawTitle}`);
    }
    const countWithEvidence = () => milestones.filter((h) => String(st.evidence[h.id] || "").trim().length > 0).length;

    const seed = proj.seedData || {};
    const hitoCards = milestones.map((h, idx) => {
      const checks = Array.isArray(h.acceptanceCriteria) ? h.acceptanceCriteria : [];
      const hEv = String(st.evidence[h.id] || "");
      const hasEv = hEv.trim().length > 0;
      return html`
        <details class="opt-module-card" data-tel335-hito="${h.id}"${raw(idx === 0 ? " open" : "")}>
          <summary class="opt-module-summary">
            <span class="opt-module-summary-main">
              <span class="opt-module-title">Hito ${h.order} · ${h.title}</span>
              <span class="opt-module-meta">${h.goal}</span>
            </span>
            <span class="opt-badge opt-badge-official" data-hito-badge="${h.id}">${hasEv ? "Borrador guardado" : "Pendiente"}</span>
          </summary>
          <div style="padding:0.75rem 0 0;display:flex;flex-direction:column;gap:0.65rem;">
            <p style="margin:0;"><strong>Entregable:</strong> ${h.deliverable}</p>
            <p style="margin:0;"><strong>Subconjunto semilla:</strong> ${h.seedSubset}</p>
            <p style="margin:0;"><strong>Prueba feliz (${h.happyPathTest?.name}):</strong> ${h.happyPathTest?.steps}</p>
            <p style="margin:0;"><strong>Caso borde (${h.edgeCaseTest?.name}):</strong> ${h.edgeCaseTest?.steps}</p>
            <div>
              <strong>Clases conectadas:</strong>
              <ul style="margin:0.3rem 0 0;padding-left:1.25rem;">
                ${(h.lessons || []).map((lid) => html`<li><a href="#${lid}">${lessonTitleMap.get(lid) || lid}</a></li>`)}
              </ul>
            </div>
            <fieldset style="border:1px solid var(--border);border-radius:8px;padding:0.6rem 0.75rem;margin:0;">
              <legend style="font-weight:700;padding:0 0.25rem;">Criterios de aceptación (autoverificación, revisión humana pendiente)</legend>
              ${checks.map((c, ci) => {
                const ck = `${h.id}:${ci}`;
                return html`
                  <label style="display:flex;gap:0.5rem;align-items:flex-start;margin:0.35rem 0;cursor:pointer;">
                    <input type="checkbox" data-hito-check="${ck}"${raw(st.checks[ck] ? " checked" : "")} />
                    <span>${c}</span>
                  </label>
                `;
              })}
            </fieldset>
            <label style="display:flex;flex-direction:column;gap:0.3rem;font-weight:700;">
              Evidencia del hito (pendiente de revisión humana)
              <textarea class="opt-solver-textarea" rows="4" data-hito-evidence="${h.id}" placeholder="Pega aquí tu enlace/diff, comandos ejecutados, salida de pruebas o registro de verificación (${h.verificationEvidence || ""})...">${hEv}</textarea>
            </label>
          </div>
        </details>
      `;
    });

    PyBook.setSafeHtml(
      els.article,
      html`
        <section class="opt-welcome tel335-welcome" data-tel335-project="reservasala">
          <header class="opt-hero">
            <p class="tel335-welcome-note" style="margin:0 0 0.25rem;"><a href="#${WELCOME_ID}">← Aplicación web</a> · Proyecto integrador continuo</p>
            <h1>${proj.project}</h1>
            <p class="opt-lead">${proj.purpose}</p>
            <div class="opt-stats-row">
              <span class="opt-stat-chip"><strong>Hitos:</strong> ${milestones.length}</span>
              <span class="opt-stat-chip"><strong>Dominio ficticio:</strong> ${proj.domain}</span>
              <span class="opt-stat-chip" id="tel335-project-progress"><strong>Con evidencia:</strong> ${countWithEvidence()}/${milestones.length}</span>
            </div>
            <p class="tel335-welcome-note" style="margin:0.65rem 0 0;">Modalidad: entrega documentada y pruebas locales reproducibles. Los borradores se guardan localmente y requieren revisión humana antes de considerarse aprobados.</p>
          </header>

          <section class="opt-module-card" style="padding:0.9rem 1rem;" aria-label="Datos semilla reproducibles">
            <h2 style="margin:0 0 0.5rem;font-size:1.1rem;">Datos semilla reproducibles</h2>
            <p style="margin:0 0 0.5rem;font-size:0.88rem;color:var(--fg-muted);">Salas: ${(seed.rooms || []).length} · Usuarios: ${(seed.users || []).length} · Reservas iniciales: ${(seed.reservations || []).length}</p>
            <details>
              <summary style="cursor:pointer;font-weight:600;color:var(--accent-link);">Ver JSON semilla (rooms, users, reservations)</summary>
              <pre style="margin:0.5rem 0 0;padding:0.75rem;border:1px solid var(--border);border-radius:8px;background:var(--bg);overflow-x:auto;font-size:0.8rem;">${JSON.stringify(seed, null, 2)}</pre>
            </details>
          </section>

          <section aria-labelledby="tel335-hitos-heading">
            <h2 id="tel335-hitos-heading" style="margin:0.5rem 0;">Recorrido de 6 hitos (M01–M14)</h2>
            <div class="opt-syllabus-grid">${hitoCards}</div>
          </section>

          <section class="opt-module-card" style="padding:0.95rem 1.05rem;" aria-label="Proyecto ejecutable con backend local">
            <h2 style="margin:0 0 0.4rem;font-size:1.1rem;">Proyecto ejecutable con API y persistencia (H1–H6)</h2>
            <p style="margin:0 0 0.45rem;font-size:0.88rem;color:var(--fg-muted);">Código fuente en <code>tel335/reservasala-app/</code> (interfaz, API REST y persistencia atómica en disco, cero dependencias externas). Entrega inédita de conflicto disponible en <code>tel335/reservasala-app/entrega-inedita.json</code>.</p>
            <pre style="margin:0;padding:0.65rem 0.8rem;border:1px solid var(--border);border-radius:8px;background:var(--bg);overflow-x:auto;font-size:0.8rem;">node tel335/reservasala-app/server.mjs --port 4175 --data /tmp/reservasala.json --allow-fault-fixture</pre>
          </section>

          <section class="opt-module-card" style="padding:0.95rem 1.05rem;" id="tel335-sandbox" data-tel335-sandbox="reservasala" aria-labelledby="tel335-sb-heading">
            <h2 id="tel335-sb-heading" style="margin:0 0 0.4rem;font-size:1.15rem;">Simulador local en navegador (sin backend) · errores y accesibilidad</h2>
            <p style="margin:0 0 0.65rem;font-size:0.88rem;color:var(--fg-muted);">Prueba en local los estados obligatorios: alta válida (201), choque de horario (409), estado vacío ([]), error del servidor (500 con reintento sin perder el borrador) y anuncios accesibles.</p>
            <form id="rs-form" style="display:flex;flex-wrap:wrap;gap:0.5rem;align-items:flex-end;">
              <label style="display:flex;flex-direction:column;gap:0.2rem;font-size:0.85rem;font-weight:600;">
                Sala
                <select id="rs-room" style="padding:0.4rem 0.55rem;border:1px solid var(--control-border);border-radius:6px;background:var(--bg);color:var(--fg);">
                  <option value="sala-a">sala-a (Pizarra)</option>
                  <option value="sala-b">sala-b (Proyector)</option>
                </select>
              </label>
              <label style="display:flex;flex-direction:column;gap:0.2rem;font-size:0.85rem;font-weight:600;">
                Bloque
                <select id="rs-slot" style="padding:0.4rem 0.55rem;border:1px solid var(--control-border);border-radius:6px;background:var(--bg);color:var(--fg);">
                  <option value="10:00-11:00">10:00-11:00</option>
                  <option value="11:00-12:00">11:00-12:00</option>
                  <option value="14:00-15:00">14:00-15:00</option>
                </select>
              </label>
              <label style="display:flex;align-items:center;gap:0.35rem;font-size:0.85rem;padding:0.4rem 0;">
                <input type="checkbox" id="rs-fail-500" />
                Simular error 500
              </label>
              <button type="submit" class="code-btn opt-primary-btn" id="rs-submit">Confirmar reserva</button>
              <button type="button" class="code-btn" id="rs-clear">Vaciar lista</button>
            </form>
            <p id="rs-status" role="status" aria-live="polite" style="margin:0.65rem 0 0.4rem;font-weight:600;font-size:0.88rem;">Estado inicial cargado: 1 reserva confirmada (sala-a · 10:00-11:00).</p>
            <ul id="rs-list" style="margin:0;padding-left:1.25rem;font-size:0.88rem;"></ul>
          </section>
        </section>
      `
    );

    // Simulador interactivo de estados (201 / 409 / 500 / vacío)
    const rsItems = [{ roomId: "sala-a", slot: "10:00-11:00", status: "CONFIRMED" }];
    const rsList = els.article.querySelector("#rs-list");
    const rsStatus = els.article.querySelector("#rs-status");
    const renderRsList = () => {
      if (!rsList) return;
      rsList.textContent = "";
      if (!rsItems.length) {
        const li = document.createElement("li");
        li.textContent = "Sin reservas activas. Usa el formulario superior para crear la primera.";
        rsList.appendChild(li);
        return;
      }
      rsItems.forEach((it) => {
        const li = document.createElement("li");
        li.textContent = `${it.roomId} · ${it.slot} — ${it.status === "CONFIRMED" ? "Confirmada" : "Cancelada"}`;
        rsList.appendChild(li);
      });
    };
    renderRsList();
    els.article.querySelector("#rs-form")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const roomId = els.article.querySelector("#rs-room")?.value || "sala-a";
      const slot = els.article.querySelector("#rs-slot")?.value || "10:00-11:00";
      const fail500 = Boolean(els.article.querySelector("#rs-fail-500")?.checked);
      if (fail500) {
        if (rsStatus) rsStatus.textContent = "Error 500 del servidor: no se guardó la reserva. Tu selección se conserva para reintentar.";
        return;
      }
      if (rsItems.some((it) => it.roomId === roomId && it.slot === slot && it.status === "CONFIRMED")) {
        if (rsStatus) rsStatus.textContent = `Error 409 Conflict: ${roomId} · ${slot} ya está confirmada. Elige otra sala o bloque.`;
        return;
      }
      rsItems.push({ roomId, slot, status: "CONFIRMED" });
      renderRsList();
      if (rsStatus) rsStatus.textContent = `201 Created: reserva confirmada en ${roomId} · ${slot}.`;
    });
    els.article.querySelector("#rs-clear")?.addEventListener("click", () => {
      rsItems.length = 0;
      renderRsList();
      if (rsStatus) rsStatus.textContent = "Lista vaciada (200 OK · []). Estado vacío mostrado.";
    });

    const progEl = els.article.querySelector("#tel335-project-progress");
    els.article.querySelectorAll("[data-hito-check]").forEach((cb) => {
      cb.addEventListener("change", () => {
        const key = cb.getAttribute("data-hito-check");
        st.checks[key] = cb.checked;
        saveProjectState(st);
      });
    });
    els.article.querySelectorAll("[data-hito-evidence]").forEach((ta) => {
      ta.addEventListener("input", () => {
        const hid = ta.getAttribute("data-hito-evidence");
        st.evidence[hid] = ta.value;
        saveProjectState(st);
        const badge = els.article.querySelector(`[data-hito-badge="${hid}"]`);
        if (badge) badge.textContent = ta.value.trim().length > 0 ? "Borrador guardado" : "Pendiente";
        if (progEl) progEl.textContent = `Con evidencia: ${countWithEvidence()}/${milestones.length}`;
      });
    });

    if (els.markCompleteBtn) els.markCompleteBtn.hidden = true;
    setPrevNext({ id: WELCOME_ID, title: "Aplicación web · Programa" }, null);
    return "Proyecto ReservaSala (6 hitos)";
  }

  async function renderTel335Route(chapterId, myToken) {
    const ctx = PyBook._ctx;
    if (!ctx) return false;
    clearExamTimer();
    const { els, expandedNodes } = ctx;
    const catalog = await ensureTel335Catalog();
    if (myToken !== undefined && myToken !== ctx.activeRenderToken) return false;

    if (chapterId === NET_SIM_ID) {
      ctx.currentChapterId = NET_SIM_ID;
      document.body.dataset.course = "tel335";
      expandedNodes.add("course-tel335");
      const pageTitle = "Boceto retirado · Redes";
      if (els.topbarTitle) els.topbarTitle.textContent = pageTitle;
      document.title = `${pageTitle} — LibroInteractivo`;
      setPrevNext({ id: WELCOME_ID, title: "Aplicación web · Programa" }, null);
      if (els.markCompleteBtn) els.markCompleteBtn.hidden = true;
      if (els.article) {
        PyBook.setSafeHtml(
          els.article,
          ctx.html`
            <div class="redes-shell">
              <header class="redes-hero">
                <p class="redes-eyebrow">Ruta archivada · Sin simulador interactivo</p>
                <h1>El boceto inicial del simulador fue retirado</h1>
                <p class="redes-lead">Los contenidos de redes se estudian ahora mediante las 32 clases ilustradas, las guías prácticas 19–44 y los casos de mesa sin motor ni WASM.</p>
                <p style="margin-top:0.8rem">
                  <a class="code-btn opt-primary-btn" href="#redes-m01-l3">Ir a M01 · C3 · IPv4 y máscara</a>
                  <a class="code-btn" href="#redes-guias">Abrir guías y casos (19–52)</a>
                  <a class="code-btn" href="#${WELCOME_ID}">Volver a Aplicación web</a>
                </p>
              </header>
            </div>
          `
        );
      }
      updateSidebarStats(catalog);
      PyBook.nav?.renderSidebar?.();
      PyBook.progress?.updateProgressUI?.();
      const wasInitial = ctx.isInitialPageLoad;
      ctx.isInitialPageLoad = false;
      if (!wasInitial) {
        const h1 = els.article?.querySelector("h1");
        if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); }
        PyBook.announce?.(`Vista cargada: ${pageTitle}`);
      }
      return true;
    }

    if (chapterId === PROJECT_ID) {
      ctx.currentChapterId = PROJECT_ID;
      document.body.dataset.course = "tel335";
      expandedNodes.add("course-tel335");
      const pageTitle = await renderProjectView(catalog);
      if (myToken !== undefined && myToken !== ctx.activeRenderToken) return false;
      if (els.topbarTitle) els.topbarTitle.textContent = pageTitle;
      document.title = `${pageTitle} — LibroInteractivo`;
      updateSidebarStats(catalog);
      PyBook.nav?.renderSidebar?.();
      PyBook.progress?.updateProgressUI?.();
      const wasInitial = ctx.isInitialPageLoad;
      ctx.isInitialPageLoad = false;
      if (!wasInitial) {
        const h1 = els.article?.querySelector("h1");
        if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); }
        PyBook.announce?.(`Vista cargada: ${pageTitle}`);
      }
      return true;
    }

    const routes = flatRoutes(catalog);
    const idx = routes.findIndex((r) => r.id === chapterId);
    const targetId = idx >= 0 ? chapterId : WELCOME_ID;
    ctx.currentChapterId = targetId;
    document.body.dataset.course = "tel335";
    expandedNodes.add("course-tel335");

    let pageTitle = "Aplicación web";
    if (targetId === WELCOME_ID) {
      pageTitle = renderWelcome(catalog);
    } else {
      const entry = routes[idx];
      const prev = idx > 0 ? { id: routes[idx - 1].id, title: routes[idx - 1].title } : { id: WELCOME_ID, title: "Aplicación web · Programa" };
      const next = idx < routes.length - 1 ? { id: routes[idx + 1].id, title: routes[idx + 1].title } : null;
      if (entry.kind === "lesson") {
        expandedNodes.add(entry.mod.id);
        const modData = await ensureModuleData(entry.mod);
        if (myToken !== undefined && myToken !== ctx.activeRenderToken) return false;
        const lessonData = (modData.lessons || []).find((l) => l.id === entry.id);
        if (lessonData) pageTitle = renderLessonView(catalog, modData, lessonData, prev, next);
      } else {
        expandedNodes.add(entry.ev.moduleId);
        if (typeof PyBook.ensureCertamen === "function" && !PyBook.certamenSession) {
          await PyBook.ensureCertamen();
        }
        const evals = await ensureEvaluations(catalog);
        if (myToken !== undefined && myToken !== ctx.activeRenderToken) return false;
        const evData = evals.find((e) => e.id === entry.id);
        if (evData) pageTitle = renderExamView(catalog, evData, prev, next);
      }
    }

    if (els.topbarTitle) els.topbarTitle.textContent = pageTitle;
    document.title = `${pageTitle} — LibroInteractivo`;
    updateSidebarStats(catalog);
    PyBook.nav?.renderSidebar?.();
    PyBook.progress?.updateProgressUI?.();

    const wasInitial = ctx.isInitialPageLoad;
    ctx.isInitialPageLoad = false;
    if (!wasInitial) {
      const h1 = els.article?.querySelector("h1");
      if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); }
      PyBook.announce?.(`Vista cargada: ${pageTitle}`);
    }
    return true;
  }

  function toggleTel335Complete() {
    const ctx = PyBook._ctx;
    if (!ctx || typeof ctx.currentChapterId !== "string" || !ctx.currentChapterId.startsWith("tel335-")) return false;
    if (ctx.currentChapterId === WELCOME_ID || ctx.currentChapterId === NET_SIM_ID) return false;
    const done = getCompletedSet();
    const willBeDone = !done.has(ctx.currentChapterId);
    if (willBeDone) done.add(ctx.currentChapterId);
    else done.delete(ctx.currentChapterId);
    saveCompletedSet(done);
    updateSidebarStats(ctx.tel335Catalog);
    PyBook.nav?.renderSidebar?.();
    PyBook.progress?.updateProgressUI?.();
    PyBook.announce?.(willBeDone ? "Elemento de Aplicación web marcado como completado" : "Elemento de Aplicación web desmarcado");
    return true;
  }

  PyBook._ensureTel335Catalog = ensureTel335Catalog;
  PyBook._renderTel335Outline = renderTel335Outline;
  PyBook._renderTel335Route = renderTel335Route;
  PyBook._toggleTel335Complete = toggleTel335Complete;
  PyBook._tel335Data = { PROGRESS_KEY, ATTEMPTS_KEY, WELCOME_ID, flatRoutes };
})();
