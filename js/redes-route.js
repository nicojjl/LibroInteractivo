/* Enrutador y renderizador del curso independiente "Redes de computadoras".
 * Carga diferida de módulos, laboratorios y estilos para respetar el presupuesto JS.
 */
(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const PROGRESS_KEY = "pybook_redes_progress_v1";
  const LABS_KEY = "pybook_redes_labs_v1";
  const WELCOME_ID = "redes-bienvenida";
  const FREE_LAB_ID = "redes-laboratorio";
  const GUIAS_INDEX_ID = "redes-guias";
  let guiasCache = null;
  let guiasAdvCache = null;

  async function ensureGuiasAdv() {
    if (guiasAdvCache) return guiasAdvCache;
    const res = await fetch("redes/data/guias-avanzadas.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar redes/data/guias-avanzadas.json`);
    guiasAdvCache = await res.json();
    return guiasAdvCache;
  }

  async function ensureGuias() {
    if (guiasCache) return guiasCache;
    const [res1, adv] = await Promise.all([fetch("redes/data/guias.json"), ensureGuiasAdv()]);
    if (!res1.ok) throw new Error(`HTTP ${res1.status} al cargar redes/data/guias.json`);
    const data = await res1.json();
    guiasCache = [...(Array.isArray(data.guias) ? data.guias : []), ...(Array.isArray(adv.guias) ? adv.guias : [])];
    return guiasCache;
  }

  const moduleCache = new Map();
  let labsCache = null;
  let practiceCache = null;
  let assetsPromise = null;
  let activeUnmount = null;

  function clearActive() {
    if (typeof activeUnmount === "function") {
      activeUnmount();
      activeUnmount = null;
    }
  }

  function loadCss(rel) {
    return new Promise((resolve) => {
      if (document.querySelector(`link[data-redes-css="${rel}"]`)) return resolve();
      const l = document.createElement("link");
      l.rel = "stylesheet";
      l.href = rel;
      l.dataset.redesCss = rel;
      l.onload = resolve;
      l.onerror = resolve;
      document.head.appendChild(l);
    });
  }

  function loadJs(rel) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[data-redes-js="${rel}"]`)) return resolve();
      const s = document.createElement("script");
      s.src = rel;
      s.async = false;
      s.dataset.redesJs = rel;
      s.onload = resolve;
      s.onerror = () => reject(new Error(`No se pudo cargar ${rel}`));
      document.head.appendChild(s);
    });
  }

  function ensureAssets() {
    if (window.RedesEngine && window.RedesGrader && window.RedesLabView) return Promise.resolve();
    if (assetsPromise) return assetsPromise;
    assetsPromise = Promise.all([
      loadCss("css/redes.css"),
      loadCss("css/net-sim.css"),
      loadJs("js/redes-engine.js"),
    ])
      .then(() => Promise.all([loadJs("js/redes-grader.js"), loadJs("js/redes-lab-view.js")]))
      .catch((err) => { assetsPromise = null; throw err; });
    return assetsPromise;
  }

  function getDoneSet() {
    const raw = PyBook.storage?.get(PROGRESS_KEY, []);
    return new Set(Array.isArray(raw) ? raw : []);
  }

  function saveDoneSet(set) {
    PyBook.storage?.set(PROGRESS_KEY, [...set]);
  }

  function getLabAttempts() {
    const raw = PyBook.storage?.get(LABS_KEY, {});
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  }

  function saveLabAttempt(labId, data) {
    const all = getLabAttempts();
    all[labId] = data;
    PyBook.storage?.set(LABS_KEY, all);
  }

  async function ensureRedesCatalog() {
    const ctx = PyBook._ctx;
    if (ctx?.redesCatalog) return ctx.redesCatalog;
    const res = await fetch("redes/data/catalog.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar redes/data/catalog.json`);
    const catalog = await res.json();
    if (ctx) {
      ctx.redesCatalog = catalog;
      ctx.redesLessons = (catalog.modules || []).flatMap((m) => m.lessons || []);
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

  async function ensureLabs(catalog) {
    if (labsCache) return labsCache;
    const res = await fetch(catalog.labsFile || "redes/data/labs.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar redes/data/labs.json`);
    const data = await res.json();
    labsCache = Array.isArray(data.labs) ? data.labs : [];
    return labsCache;
  }

  async function ensurePracticeScenarios() {
    if (practiceCache) return practiceCache;
    const res = await fetch("redes/data/practice-scenarios.json");
    if (!res.ok) throw new Error(`HTTP ${res.status} al cargar redes/data/practice-scenarios.json`);
    const data = await res.json();
    practiceCache = Array.isArray(data.scenarios) ? data.scenarios : [];
    return practiceCache;
  }

  function flatRoutes(catalog) {
    const list = [];
    for (const mod of catalog?.modules || []) {
      for (const l of mod.lessons || []) {
        list.push({ kind: "lesson", id: l.id, title: `${l.code} · ${l.rawTitle}`, mod });
      }
      if (mod.labId) list.push({ kind: "lab", id: mod.labId, title: mod.labTitle, mod });
    }
    return list;
  }

  function updateSidebarStats(catalog) {
    const lessons = (catalog?.modules || []).flatMap((m) => m.lessons || []);
    const total = lessons.length || 32;
    const done = getDoneSet();
    const count = lessons.filter((l) => done.has(l.id)).length;
    const sum = document.getElementById("redes-progress-summary");
    const bar = document.getElementById("redes-progress-bar");
    if (sum) sum.textContent = `Redes: ${count}/${total}`;
    if (bar) bar.style.width = `${total ? Math.round((count * 100) / total) : 0}%`;
  }

  function setPrevNext(prev, next) {
    const els = PyBook._ctx?.els;
    if (!els) return;
    if (els.prevLink) {
      els.prevLink.href = prev ? `#${prev.id}` : "#";
      els.prevLink.classList.toggle("hidden", !prev);
    }
    if (els.prevTitle) els.prevTitle.textContent = prev ? prev.title : "";
    if (els.nextLink) {
      els.nextLink.href = next ? `#${next.id}` : "#";
      els.nextLink.classList.toggle("hidden", !next);
    }
    if (els.nextTitle) els.nextTitle.textContent = next ? next.title : "";
  }

  function renderRedesOutline(catalog) {
    const ctx = PyBook._ctx;
    if (!ctx || !catalog) return "";
    const { expandedNodes, html, raw } = ctx;
    const done = getDoneSet();
    const cur = ctx.currentChapterId;
    const parts = [
      html`<li><div class="nav-row ${cur === WELCOME_ID ? "active" : ""}" data-chapter-row="${WELCOME_ID}"><span class="nav-caret-spacer" aria-hidden="true"></span><a href="#${WELCOME_ID}" class="nav-label" data-id="${WELCOME_ID}"${raw(cur === WELCOME_ID ? ' aria-current="page"' : "")}>Programa</a></div></li>`,
      html`<li><div class="nav-row ${cur === FREE_LAB_ID ? "active" : ""}" data-chapter-row="${FREE_LAB_ID}"><span class="nav-caret-spacer" aria-hidden="true"></span><a href="#${FREE_LAB_ID}" class="nav-label" data-id="${FREE_LAB_ID}"${raw(cur === FREE_LAB_ID ? ' aria-current="page"' : "")}>Laboratorio libre</a></div></li>`,
      html`<li><div class="nav-row ${cur === GUIAS_INDEX_ID || /^redes-(guia-\d+|casos-mesa|ayuda-graduada|errores|integradores|certamen-diagnostico)$/.test(cur || "") ? "active" : ""}" data-chapter-row="${GUIAS_INDEX_ID}"><span class="nav-caret-spacer" aria-hidden="true"></span><a href="#${GUIAS_INDEX_ID}" class="nav-label" data-id="${GUIAS_INDEX_ID}"${raw(cur === GUIAS_INDEX_ID ? ' aria-current="page"' : "")}>Guías y casos (19–52)</a></div></li>`,
    ];

    for (const mod of catalog.modules || []) {
      const exp = expandedNodes.has(mod.id) || cur === mod.labId || mod.lessons.some((l) => l.id === cur);
      const rows = mod.lessons.map((l) => html`
        <li><div class="nav-row ${cur === l.id ? "active" : ""}" data-chapter-row="${l.id}">
          <span class="nav-caret-spacer" aria-hidden="true"></span>
          <a href="#${l.id}" class="nav-label" data-id="${l.id}"${raw(cur === l.id ? ' aria-current="page"' : "")}>${l.shortTitle}</a>
          <span class="nav-status-icon" aria-hidden="true">${done.has(l.id) ? "✓" : ""}</span>
        </div></li>
      `);
      rows.push(html`
        <li><div class="nav-row ${cur === mod.labId ? "active" : ""}" data-chapter-row="${mod.labId}">
          <span class="nav-caret-spacer" aria-hidden="true"></span>
          <a href="#${mod.labId}" class="nav-label" data-id="${mod.labId}"${raw(cur === mod.labId ? ' aria-current="page"' : "")}>${mod.labTitle}</a>
          <span class="nav-status-icon" aria-hidden="true">${done.has(mod.labId) ? "✓" : ""}</span>
        </div></li>
      `);
      parts.push(html`
        <li class="nav-group ${exp ? "is-expanded" : ""}" data-node-id="${mod.id}">
          <div class="nav-row is-module">
            <button type="button" class="nav-toggle-caret" aria-expanded="${exp ? "true" : "false"}" aria-controls="nav-children-${mod.id}" aria-label="Expandir ${mod.title}">▸</button>
            <button type="button" class="nav-module-btn" aria-expanded="${exp ? "true" : "false"}" aria-controls="nav-children-${mod.id}">${mod.title}</button>
          </div>
          <ul id="nav-children-${mod.id}" class="nav-list nav-children">${rows}</ul>
        </li>
      `);
    }
    return html`${parts}`;
  }

  function renderWelcome(catalog) {
    const { els, html } = PyBook._ctx;
    const done = getDoneSet();
    const cards = (catalog.modules || []).map((m) => html`
      <article class="redes-mod-card">
        <h3>${m.title}</h3>
        <p>${m.description}</p>
        <ul>${m.lessons.map((l) => html`<li><a href="#${l.id}">${l.shortTitle}</a> ${done.has(l.id) ? "✓" : ""}</li>`)}</ul>
        <p><a class="code-btn" href="#${m.labId}">${m.labTitle}</a></p>
      </article>
    `);
    PyBook.setSafeHtml(
      els.article,
      html`
        <div class="redes-shell">
          <header class="redes-hero">
            <p class="redes-eyebrow">Curso independiente · Simulación local</p>
            <h1>${catalog.course.title}</h1>
            <p class="redes-lead">${catalog.course.subtitle}</p>
            <div class="redes-chips">
              <span class="redes-chip">8 módulos · 32 clases</span>
              <span class="redes-chip">8 certámenes prácticos (40/30/30)</span>
              <span class="redes-chip">25–30 min planificados/clase (pendiente piloto humano)</span>
            </div>
            <p style="margin-top:0.8rem">
              <a class="code-btn opt-primary-btn" href="#redes-m01-l1">Comenzar M01 · C1</a>
              <a class="code-btn" href="#${GUIAS_INDEX_ID}">Guías y casos (19–52)</a>
              <a class="code-btn" href="#${FREE_LAB_ID}">Abrir laboratorio libre</a>
              <a class="code-btn" href="#tel335-simulador-red">Ver boceto LAN inicial</a>
            </p>
          </header>
          <section class="redes-grid" aria-label="Módulos del curso">${cards}</section>
        </div>
      `
    );
    setPrevNext(null, { id: "redes-m01-l1", title: "M01 · C1 · Dispositivos y puertos" });
    return "Redes de computadoras";
  }

  const PILOT_FIGURES = new Set(["primera-lan", "arp-y-ping", "vlan-y-troncal", "rutas-retorno", "dhcp-dora", "vpn-comparacion", "ndp-ipv6"]);

  function hydratePilotFigures(root) {
    if (!root) return;
    root.querySelectorAll(".rfig-host[data-rfig-src]").forEach(async (host) => {
      const src = host.getAttribute("data-rfig-src");
      if (!src || host.dataset.loaded === "1") return;
      try {
        const res = await fetch(src);
        if (!res.ok) return;
        const txt = await res.text();
        const doc = new DOMParser().parseFromString(txt, "image/svg+xml");
        const svg = doc.documentElement;
        if (!svg || svg.nodeName.toLowerCase() !== "svg" || !host.isConnected) return;
        svg.querySelectorAll("style").forEach((s) => s.remove());
        svg.setAttribute("class", "rfig-svg");
        host.replaceChildren(document.importNode(svg, true));
        host.dataset.loaded = "1";
      } catch {
        // Conserva la etiqueta <img> de respaldo sin depender del motor ni WASM.
      }
    });
  }

  function buildLessonSvg(lesson) {
    const { html } = PyBook;
    const fig = lesson.visual?.figure;
    if (fig && PILOT_FIGURES.has(fig)) {
      const src = `redes/figuras/${fig}.svg`;
      return html`
        <figure class="redes-svg-wrap rfig-wrap" data-rfig-figure="${fig}">
          <div class="rfig-host" data-rfig-src="${src}">
            <img src="${src}" alt="${lesson.visual?.alt || lesson.visual?.title || lesson.rawTitle}" class="rfig-fallback" loading="lazy" />
          </div>
          ${lesson.visual?.question ? html`<figcaption class="rfig-caption"><strong>Pregunta que responde:</strong> ${lesson.visual.question}</figcaption>` : ""}
        </figure>
      `;
    }
    const nodes = lesson.visual?.nodes || ["PC-1", "Switch-0", "PC-2"];
    const stepW = 156;
    const gap = 36;
    const w = nodes.length * stepW + (nodes.length - 1) * gap + 48;
    const items = nodes.map((label, i) => {
      const x = 24 + i * (stepW + gap);
      const arrow = i < nodes.length - 1
        ? html`<line x1="${x + stepW}" y1="62" x2="${x + stepW + gap}" y2="62" stroke="#963f0e" stroke-width="2.5"/><polygon points="${x + stepW + gap - 6},57 ${x + stepW + gap},62 ${x + stepW + gap - 6},67" fill="#963f0e"/>`
        : "";
      return html`<rect x="${x}" y="30" width="${stepW}" height="64" rx="10" fill="var(--code-card-bg)" stroke="var(--accent)" stroke-width="1.8"/><text x="${x + stepW / 2}" y="67" text-anchor="middle" fill="var(--fg)" font-family="system-ui, sans-serif" font-size="13" font-weight="700">${label}</text>${arrow}`;
    });
    return html`
      <div class="redes-svg-wrap">
        <svg viewBox="0 0 ${w} 124" width="${w}" height="124" role="img" aria-label="${lesson.visual?.title || lesson.rawTitle}">
          <title>${lesson.visual?.title || lesson.rawTitle}</title>
          <desc>${lesson.visual?.alt || lesson.summary}</desc>
          ${items}
        </svg>
      </div>
    `;
  }

  function renderLesson(catalog, mod, lesson, prev, next) {
    const { els, html, raw } = PyBook._ctx;
    const q = lesson.closing?.check;
    const quizHtml = q
      ? html`
          <fieldset class="redes-quiz" data-redes-quiz="${lesson.id}">
            <legend>${q.prompt}</legend>
            ${q.options.map((o) => html`<label class="quiz-option"><input type="radio" name="rq-${lesson.id}" value="${o.id}" /> <span>${o.text}</span></label>`)}
            <p class="redes-fb" role="status" aria-live="polite"></p>
          </fieldset>
        `
      : "";

    PyBook.setSafeHtml(
      els.article,
      html`
        <div class="redes-shell">
          <header class="redes-hero">
            <p class="redes-eyebrow">${mod.title} · ${lesson.code}</p>
            <h1>${lesson.rawTitle}</h1>
            <p class="redes-lead">${lesson.summary}</p>
            <div class="redes-chips">
              <span class="redes-chip">Planificación: ${lesson.plannedMinutes} min (pendiente piloto humano)</span>
              <span class="redes-chip"><a href="#${mod.labId}">Ir al certamen del módulo</a></span>
            </div>
          </header>

          <section class="redes-block">
            <h2>1 · Situación breve</h2>
            <p>${lesson.situation}</p>
          </section>

          ${(lesson.studyNotes || []).map((note) => html`
            <section class="redes-block">
              <h2>${note.title}</h2>
              ${note.paragraphs.map((paragraph) => html`<p>${paragraph}</p>`)}
              ${note.figure ? html`
                <figure class="redes-svg-wrap rfig-wrap">
                  <img class="rfig-fallback" src="redes/figuras/${note.figure.file}" alt="${note.figure.alt}" loading="lazy" />
                  ${note.figure.credit ? html`<figcaption>${note.figure.credit}</figcaption>` : ""}
                </figure>` : ""}
              ${note.sources ? html`<ul>${note.sources.map((source) => html`<li><a href="${source.url}">${source.label}</a></li>`)}</ul>` : ""}
              <details class="redes-details">
                <summary>${note.question}</summary>
                <p>${note.answer}</p>
              </details>
            </section>
          `)}

          <section class="redes-block">
            <h2>2 · Esquema previo para predecir</h2>
            ${buildLessonSvg(lesson)}
            <p class="redes-practice-note">Usa este esquema para predecir antes de abrir el escenario guiado en el paso 4.</p>
            <details class="redes-details">
              <summary>Alternativa textual equivalente</summary>
              <p>${lesson.visual?.alt}</p>
            </details>
          </section>

          <section class="redes-block">
            <h2>3 · Demostración y qué observar</h2>
            <pre class="redes-pre"><code>${lesson.demo?.output}</code></pre>
            <p><strong>Qué conviene buscar:</strong> ${lesson.demo?.lookFor}</p>
          </section>

          <section class="redes-block">
            <h2>4 · Práctica guiada (predecir → ejecutar → observar → explicar)</h2>
            ${lesson.practice
              ? html`
                  <ol class="redes-peoe">
                    <li><strong>Predecir:</strong> ${lesson.practice.predict}</li>
                    <li><strong>Ejecutar:</strong> ${lesson.practice.execute}</li>
                    <li><strong>Observar:</strong> ${lesson.practice.observe}</li>
                    <li><strong>Explicar:</strong> ${lesson.practice.explain}</li>
                  </ol>
                  <p>
                    <button type="button" class="code-btn opt-primary-btn" id="redes-open-practice" data-scenario-id="${lesson.practice.scenarioId}">Abrir escenario guiado (${lesson.practice.title})</button>
                  </p>
                  <div id="redes-practice-mount" aria-label="Simulador de práctica guiada"></div>
                `
              : html`<ol>${(lesson.guided || []).map((s) => html`<li>${s}</li>`)}</ol>`}
            <p class="redes-practice-note">Este escenario de práctica es distinto del certamen evaluado. <a href="#${mod.labId}">Ir al certamen del módulo cuando termines las 4 clases</a>.</p>
          </section>

          <section class="redes-block">
            <h2>5 · Reto sin guía</h2>
            <p>${lesson.challenge?.prompt}</p>
            <details class="redes-details">
              <summary>Ver pista</summary>
              <p>${lesson.challenge?.hint}</p>
            </details>
            <details class="redes-details">
              <summary>Ver solución razonada</summary>
              <p>${lesson.challenge?.solution}</p>
            </details>
          </section>

          <section class="redes-block">
            <h2>6 · Cierre con evidencia</h2>
            <p>${lesson.closing?.summary}</p>
            ${quizHtml}
            <p style="margin-top:0.75rem"><button type="button" class="code-btn opt-primary-btn" id="redes-mark-btn">${getDoneSet().has(lesson.id) ? "✓ Clase completada (desmarcar)" : "Marcar clase como completada"}</button></p>
          </section>
        </div>
      `
    );

    if (q) {
      const box = els.article.querySelector(`[data-redes-quiz="${lesson.id}"]`);
      const fb = box?.querySelector(".redes-fb");
      box?.querySelectorAll('input[type="radio"]').forEach((inp) => {
        inp.addEventListener("change", () => {
          const opt = q.options.find((o) => o.id === inp.value);
          if (!opt || !fb) return;
          fb.textContent = `${opt.ok ? "✓" : "✗"} ${opt.fb}`;
          fb.className = `redes-fb ${opt.ok ? "is-ok" : "is-err"}`;
        });
      });
    }

    els.article.querySelector("#redes-open-practice")?.addEventListener("click", async (e) => {
      const btn = e.currentTarget;
      const mountBox = els.article.querySelector("#redes-practice-mount");
      const scenarioId = btn.getAttribute("data-scenario-id");
      if (!mountBox || !scenarioId) return;
      if (mountBox.dataset.mounted === "1") {
        clearActive();
        mountBox.replaceChildren();
        mountBox.dataset.mounted = "0";
        btn.textContent = `Abrir escenario guiado (${lesson.practice?.title || "práctica"})`;
        return;
      }
      const scenarios = await ensurePracticeScenarios();
      const sc = scenarios.find((x) => x.id === scenarioId);
      if (!sc) return;
      clearActive();
      activeUnmount = window.RedesLabView.mount(mountBox, {
        lab: sc,
        isPractice: true,
        announce: PyBook.announce,
      });
      mountBox.dataset.mounted = "1";
      btn.textContent = "Ocultar escenario guiado";
      PyBook.announce?.(`Escenario de práctica cargado: ${sc.title}`);
    });

    els.article.querySelector("#redes-mark-btn")?.addEventListener("click", () => {
      toggleRedesComplete();
      const b = els.article.querySelector("#redes-mark-btn");
      if (b) b.textContent = getDoneSet().has(lesson.id) ? "✓ Clase completada (desmarcar)" : "Marcar clase como completada";
    });

    hydratePilotFigures(els.article);
    void raw;
    setPrevNext(prev, next);
    return `Redes · ${lesson.code} · ${lesson.rawTitle}`;
  }

  function renderGuiasIndex(guias) {
    const { els, html } = PyBook._ctx;
    const groups = [];
    for (const g of guias) {
      let bucket = groups.find((x) => x.name === g.group);
      if (!bucket) { bucket = { name: g.group, items: [] }; groups.push(bucket); }
      bucket.items.push(g);
    }
    PyBook.setSafeHtml(
      els.article,
      html`
        <div class="redes-shell">
          <header class="redes-hero">
            <p class="redes-eyebrow">Redes de computadoras · Recursos independientes (sin motor ni WASM)</p>
            <h1>Guías y casos de estudio (19–52)</h1>
            <p class="redes-lead">IPv4, enrutamiento, VLAN y servicios, seguridad con marco chileno, IPv6, diagnóstico por capas y evaluación integradora.</p>
          </header>
          <section class="redes-grid" aria-label="Bloques de guías">
            ${groups.map((grp) => html`
              <article class="redes-mod-card">
                <h3>${grp.name}</h3>
                <ul>
                  ${grp.items.map((g) => html`<li><a href="#${g.id}">${g.num}. ${g.title}</a></li>`)}
                </ul>
              </article>
            `)}
            <article class="redes-mod-card">
              <h3>Práctica y evaluación (45–52)</h3>
              <ul>
                <li><a href="#redes-casos-mesa">45 · Casos de mesa e intercalados (48)</a></li>
                <li><a href="#redes-ayuda-graduada">46 · Ayuda graduada: subredes, rutas y VLAN</a></li>
                <li><a href="#redes-errores">47 · Banco de errores frecuentes</a></li>
                <li><a href="#redes-integradores">50 · Casos integradores M01–M08</a></li>
                <li><a href="#redes-certamen-diagnostico">51 · Certamen final de diagnóstico (A/B)</a></li>
              </ul>
            </article>
          </section>
        </div>
      `
    );
    setPrevNext({ id: WELCOME_ID, title: "Redes · Programa" }, guias[0] ? { id: guias[0].id, title: `${guias[0].num}. ${guias[0].title}` } : null);
    return "Redes · Guías prácticas (19–37)";
  }

  function renderGuiaDetail(guias, guia) {
    const { els, html } = PyBook._ctx;
    const idx = guias.indexOf(guia);
    const prev = idx > 0 ? { id: guias[idx - 1].id, title: `${guias[idx - 1].num}. ${guias[idx - 1].title}` } : { id: GUIAS_INDEX_ID, title: "Guías prácticas (19–37)" };
    const next = idx < guias.length - 1 ? { id: guias[idx + 1].id, title: `${guias[idx + 1].num}. ${guias[idx + 1].title}` } : null;
    const figHtml = guia.figure && PILOT_FIGURES.has(guia.figure)
      ? html`
          <section class="redes-block">
            <figure class="redes-svg-wrap rfig-wrap" data-rfig-figure="${guia.figure}">
              <div class="rfig-host" data-rfig-src="redes/figuras/${guia.figure}.svg">
                <img src="redes/figuras/${guia.figure}.svg" alt="${guia.title}" class="rfig-fallback" loading="lazy" />
              </div>
              <figcaption class="rfig-caption"><strong>Pregunta que responde:</strong> ${guia.question}</figcaption>
            </figure>
          </section>
        `
      : html`<p class="redes-guia-q"><strong>Pregunta guía:</strong> ${guia.question}</p>`;
    const sectionsHtml = (guia.sections || []).map((s) => html`
      <section class="redes-block">
        <h2>${s.heading}</h2>
        ${s.text ? html`<p>${s.text}</p>` : ""}
        ${s.code ? html`<pre class="redes-pre"><code>${s.code}</code></pre>` : ""}
        ${s.table ? html`
          <div class="redes-table-wrap">
            <table class="redes-table">
              <thead><tr>${s.table.headers.map((h) => html`<th scope="col">${h}</th>`)}</tr></thead>
              <tbody>${s.table.rows.map((r) => html`<tr>${r.map((c) => html`<td>${c}</td>`)}</tr>`)}</tbody>
            </table>
          </div>
        ` : ""}
      </section>
    `);
    const ex = guia.exercise;
    const exHtml = ex
      ? html`
          <section class="redes-block">
            <h2>Comprueba lo aprendido</h2>
            <fieldset class="redes-quiz" data-redes-guia-quiz="${guia.id}">
              <legend>${ex.prompt}</legend>
              ${ex.options.map((o) => html`<label class="quiz-option"><input type="radio" name="rgq-${guia.id}" value="${o.id}" /> <span>${o.text}</span></label>`)}
              <p class="redes-fb" role="status" aria-live="polite"></p>
            </fieldset>
          </section>
        `
      : "";
    PyBook.setSafeHtml(
      els.article,
      html`
        <div class="redes-shell">
          <header class="redes-hero">
            <p class="redes-eyebrow"><a href="#${GUIAS_INDEX_ID}">Guías prácticas</a> · ${guia.group} · Guía ${guia.num}</p>
            <h1>${guia.num}. ${guia.title}</h1>
            <p class="redes-lead">${guia.summary}</p>
          </header>
          ${figHtml}
          ${sectionsHtml}
          ${exHtml}
        </div>
      `
    );
    if (ex) {
      const box = els.article.querySelector(`[data-redes-guia-quiz="${guia.id}"]`);
      const fb = box?.querySelector(".redes-fb");
      box?.querySelectorAll('input[type="radio"]').forEach((inp) => {
        inp.addEventListener("change", () => {
          const opt = ex.options.find((o) => o.id === inp.value);
          if (!opt || !fb) return;
          fb.textContent = `${opt.ok ? "✓" : "✗"} ${opt.fb}`;
          fb.className = `redes-fb ${opt.ok ? "is-ok" : "is-err"}`;
        });
      });
    }
    hydratePilotFigures(els.article);
    setPrevNext(prev, next);
    return `Redes · Guía ${guia.num} · ${guia.title}`;
  }

  function renderAdvSection(chapterId, adv) {
    const { els, html } = PyBook._ctx;
    let title = "Redes · Práctica y evaluación";
    let body = "";
    if (chapterId === "redes-casos-mesa") {
      title = "Redes · Casos de mesa (45 y 48)";
      body = html`
        <header class="redes-hero">
          <p class="redes-eyebrow"><a href="#${GUIAS_INDEX_ID}">Guías y casos</a> · Sin simulador</p>
          <h1>45. Casos de mesa e intercalados</h1>
          <p class="redes-lead">Predice, identifica la prueba correcta y revisa la solución razonada usando únicamente la topología y los registros.</p>
        </header>
        ${(adv.casosMesa || []).map((c) => html`
          <section class="redes-block">
            <h2>${c.title}</h2>
            <p><strong>Topología:</strong> ${c.topology}</p>
            <pre class="redes-pre"><code>${c.record}</code></pre>
            <p><strong>Predice:</strong> ${c.predict}</p>
            <details class="redes-details"><summary>Ver explicación y corrección</summary><p>${c.solution}</p></details>
          </section>
        `)}
      `;
    } else if (chapterId === "redes-ayuda-graduada") {
      title = "Redes · Ayuda graduada (46)";
      body = html`
        <header class="redes-hero">
          <p class="redes-eyebrow"><a href="#${GUIAS_INDEX_ID}">Guías y casos</a> · Progresión guiada</p>
          <h1>46. Ayuda graduada: subredes, rutas y VLAN</h1>
          <p class="redes-lead">Primero un ejemplo completo, luego uno incompleto con pista y finalmente uno autónomo.</p>
        </header>
        ${(adv.ayudaGraduada || []).map((a) => html`
          <section class="redes-block">
            <h2>${a.topic}</h2>
            <p>${a.worked}</p>
            <p>${a.fadedPrompt}</p>
            <details class="redes-details"><summary>Ver pista</summary><p>${a.fadedHint}</p></details>
            <p style="margin-top:0.5rem">${a.autonomous}</p>
          </section>
        `)}
      `;
    } else if (chapterId === "redes-errores") {
      title = "Redes · Banco de errores frecuentes (47)";
      body = html`
        <header class="redes-hero">
          <p class="redes-eyebrow"><a href="#${GUIAS_INDEX_ID}">Guías y casos</a> · Diagnóstico rápido</p>
          <h1>47. Banco de errores frecuentes</h1>
          <p class="redes-lead">Síntoma, prueba discriminante e indicio engañoso para los seis fallos más habituales.</p>
        </header>
        <section class="redes-block">
          <div class="redes-table-wrap">
            <table class="redes-table">
              <thead><tr><th scope="col">Error</th><th scope="col">Síntoma</th><th scope="col">Prueba discriminante</th><th scope="col">Indicio engañoso</th></tr></thead>
              <tbody>${(adv.bancoErrores || []).map((e) => html`<tr><td><strong>${e.error}</strong></td><td>${e.symptom}</td><td>${e.test}</td><td>${e.decoy}</td></tr>`)}</tbody>
            </table>
          </div>
        </section>
      `;
    } else if (chapterId === "redes-integradores") {
      title = "Redes · Casos integradores M01–M08 (50)";
      body = html`
        <header class="redes-hero">
          <p class="redes-eyebrow"><a href="#${GUIAS_INDEX_ID}">Guías y casos</a> · Rúbricas y alternativas</p>
          <h1>50. Casos integradores por módulo (M01–M08)</h1>
          <p class="redes-lead">Cada caso define requisitos explícitos, rúbrica por criterio y acepta alternativas equivalentes válidas.</p>
        </header>
        <section class="redes-block">
          <div class="redes-table-wrap">
            <table class="redes-table">
              <thead><tr><th scope="col">Módulo</th><th scope="col">Caso y requisitos</th><th scope="col">Rúbrica</th><th scope="col">Alternativas aceptadas</th></tr></thead>
              <tbody>${(adv.integradores || []).map((i) => html`<tr><td><strong>${i.mod}</strong></td><td>${i.case}</td><td>${i.rubric}</td><td>${i.alt}</td></tr>`)}</tbody>
            </table>
          </div>
        </section>
      `;
    } else if (chapterId === "redes-certamen-diagnostico") {
      title = "Redes · Certamen final de diagnóstico (51)";
      const cf = adv.certamenFinal || { variants: [], rubric: "" };
      body = html`
        <header class="redes-hero">
          <p class="redes-eyebrow"><a href="#${GUIAS_INDEX_ID}">Guías y casos</a> · Evaluación final A/B</p>
          <h1>51. Certamen final de diagnóstico</h1>
          <p class="redes-lead">Dos variantes equivalentes con cuatro fallos independientes: direccionamiento, VLAN, enrutamiento y DNS.</p>
          <p><strong>Rúbrica:</strong> ${cf.rubric}</p>
        </header>
        ${(cf.variants || []).map((v) => html`
          <section class="redes-block">
            <h2>${v.title}</h2>
            <pre class="redes-pre"><code>${v.inventory}</code></pre>
            <details class="redes-details">
              <summary>Ver pauta de los 4 fallos (${v.id})</summary>
              <ul>${v.faults.map((f) => html`<li>${f}</li>`)}</ul>
            </details>
          </section>
        `)}
      `;
    }
    PyBook.setSafeHtml(els.article, html`<div class="redes-shell">${body}</div>`);
    setPrevNext({ id: GUIAS_INDEX_ID, title: "Guías y casos (19–52)" }, null);
    return title;
  }

  async function renderRedesRoute(chapterId, myToken) {
    const ctx = PyBook._ctx;
    if (!ctx) return false;
    clearActive();
    const { els, expandedNodes } = ctx;
    const isAdv = /^redes-(casos-mesa|ayuda-graduada|errores|integradores|certamen-diagnostico)$/.test(chapterId);
    if (chapterId === GUIAS_INDEX_ID || /^redes-guia-\d+$/.test(chapterId) || isAdv) {
      loadCss("css/redes.css");
      const [catalog, guias, adv] = await Promise.all([ensureRedesCatalog(), ensureGuias(), ensureGuiasAdv()]);
      if (myToken !== undefined && myToken !== ctx.activeRenderToken) return false;
      ctx.currentChapterId = chapterId;
      document.body.dataset.course = "redes";
      expandedNodes.add("course-redes");
      let pageTitle;
      if (isAdv) {
        pageTitle = renderAdvSection(chapterId, adv);
      } else if (chapterId === GUIAS_INDEX_ID) {
        pageTitle = renderGuiasIndex(guias);
      } else {
        const guia = guias.find((g) => g.id === chapterId);
        pageTitle = guia ? renderGuiaDetail(guias, guia) : renderGuiasIndex(guias);
      }
      void catalog;
      return pageTitle;
    }
    await ensureAssets();
    const catalog = await ensureRedesCatalog();
    if (myToken !== undefined && myToken !== ctx.activeRenderToken) return false;

    ctx.currentChapterId = chapterId;
    document.body.dataset.course = "redes";
    expandedNodes.add("course-redes");

    let pageTitle = "Redes de computadoras";
    if (chapterId === WELCOME_ID) {
      pageTitle = renderWelcome(catalog);
    } else if (chapterId === FREE_LAB_ID) {
      let wasmEngine = null;
      try {
        await loadJs("js/redes-wasm-bridge.js");
        if (window.RedesWasmBridge) wasmEngine = await window.RedesWasmBridge.init();
      } catch (err) {
        console.warn("[redes-wasm] fallback a JS:", err?.message || err);
        wasmEngine = null;
      }
      const activeEng = wasmEngine || window.RedesEngine;
      const freeLab = {
        id: FREE_LAB_ID,
        code: "Laboratorio libre",
        title: "Modo libre estilo Packet Tracer",
        brief: "",
        initialTopology: activeEng.createState({ nodes: [], links: [] }),
        capabilities: { addPc: true, addSwitch: true, addRouter: true, addServer: true, addCloud: true, vlans: true, dhcpDns: true, ipv6: true },
      };
      activeUnmount = window.RedesLabView.mount(els.article, {
        lab: freeLab,
        isFreeLab: true,
        engineOverride: wasmEngine,
        announce: PyBook.announce,
      });
      setPrevNext({ id: WELCOME_ID, title: "Redes · Programa" }, null);
      pageTitle = "Redes · Laboratorio libre";
    } else {
      const routes = flatRoutes(catalog);
      const idx = routes.findIndex((r) => r.id === chapterId);
      const entry = routes[idx];
      if (!entry) {
        pageTitle = renderWelcome(catalog);
      } else {
        expandedNodes.add(entry.mod.id);
        const prev = idx > 0 ? { id: routes[idx - 1].id, title: routes[idx - 1].title } : { id: WELCOME_ID, title: "Redes · Programa" };
        const next = idx < routes.length - 1 ? { id: routes[idx + 1].id, title: routes[idx + 1].title } : null;
        if (entry.kind === "lesson") {
          const modData = await ensureModuleData(entry.mod);
          if (myToken !== undefined && myToken !== ctx.activeRenderToken) return false;
          const lesson = (modData.lessons || []).find((l) => l.id === entry.id);
          if (lesson) pageTitle = renderLesson(catalog, entry.mod, lesson, prev, next);
        } else {
          const labs = await ensureLabs(catalog);
          if (myToken !== undefined && myToken !== ctx.activeRenderToken) return false;
          const lab = labs.find((x) => x.id === entry.id);
          if (lab) {
            const saved = getLabAttempts()[lab.id] || null;
            let wasmV2 = null;
            let wasmError = "";
            try {
              await loadJs("js/redes-wasm-bridge.js");
              if (!window.RedesWasmBridge?.initV2) {
                throw new Error("El adaptador Rust/WASM v2 no está disponible.");
              }
              wasmV2 = await window.RedesWasmBridge.initV2();
            } catch (err) {
              wasmError = err?.message || String(err);
              console.warn(`[redes-wasm-v2] ${lab.id} sin fallback JS:`, wasmError);
            }
            activeUnmount = window.RedesLabView.mount(els.article, {
              lab,
              savedAttempt: saved,
              engineOverride: wasmV2,
              wasmError,
              onRetryWasm: () => renderRedesRoute(chapterId, ctx.activeRenderToken),
              onSave: (data) => saveLabAttempt(lab.id, data),
              onComplete: () => {
                const s = getDoneSet();
                s.add(lab.id);
                saveDoneSet(s);
                updateSidebarStats(catalog);
                PyBook.nav?.renderSidebar?.();
              },
              announce: PyBook.announce,
            });
            setPrevNext(prev, next);
            pageTitle = `Redes · ${lab.title}`;
          }
        }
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

  function toggleRedesComplete() {
    const ctx = PyBook._ctx;
    const id = ctx?.currentChapterId;
    if (!id || !id.startsWith("redes-") || id === WELCOME_ID || id === FREE_LAB_ID) return false;
    const done = getDoneSet();
    const willBe = !done.has(id);
    if (willBe) done.add(id);
    else done.delete(id);
    saveDoneSet(done);
    updateSidebarStats(ctx.redesCatalog);
    PyBook.nav?.renderSidebar?.();
    PyBook.progress?.updateProgressUI?.();
    return true;
  }

  PyBook._ensureRedesCatalog = ensureRedesCatalog;
  PyBook._renderRedesOutline = renderRedesOutline;
  PyBook._renderRedesRoute = renderRedesRoute;
  PyBook._toggleRedesComplete = toggleRedesComplete;
})();
