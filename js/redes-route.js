/* Enrutador y renderizador del curso independiente "Redes de computadoras".
 * Carga diferida de módulos, laboratorios y estilos para respetar el presupuesto JS.
 */
(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const PROGRESS_KEY = "pybook_redes_progress_v1";
  const LABS_KEY = "pybook_redes_labs_v1";
  const QUIZ_KEY = "pybook_redes_quiz_v1";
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

  function makeQuizSeed() {
    if (typeof crypto !== "undefined" && crypto.getRandomValues) {
      const a = new Uint32Array(1);
      crypto.getRandomValues(a);
      return String(a[0]);
    }
    return `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e9).toString(36)}`;
  }

  function getQuizState() {
    const raw = PyBook.storage?.get(QUIZ_KEY, {});
    return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
  }

  function saveQuizState(st) {
    PyBook.storage?.set(QUIZ_KEY, st);
  }

  function ensureQuizDraft(scopeKey) {
    const st = getQuizState();
    const cur = st[scopeKey];
    if (cur && typeof cur.seed === "string" && cur.seed) {
      return {
        seed: cur.seed,
        choice: typeof cur.choice === "string" ? cur.choice : "",
      };
    }
    const fresh = { seed: makeQuizSeed(), choice: "" };
    st[scopeKey] = fresh;
    saveQuizState(st);
    return fresh;
  }

  function saveQuizChoice(scopeKey, seed, choice) {
    const st = getQuizState();
    st[scopeKey] = { seed, choice: String(choice || "") };
    saveQuizState(st);
  }

  function resetQuizDraft(scopeKey) {
    const st = getQuizState();
    const fresh = { seed: makeQuizSeed(), choice: "" };
    st[scopeKey] = fresh;
    saveQuizState(st);
    return fresh;
  }

  function orderQuizOptions(options, scopeKey, seed) {
    if (typeof PyBook.shuffleOptionsSeeded === "function") {
      return PyBook.shuffleOptionsSeeded(options, `${scopeKey}:${seed}`);
    }
    return Array.isArray(options) ? options.slice() : [];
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
      html`<li><div class="nav-row ${cur === GUIAS_INDEX_ID || /^redes-(guia-\d+|casos-mesa|ayuda-graduada|errores|integradores|certamen-diagnostico)$/.test(cur || "") ? "active" : ""}" data-chapter-row="${GUIAS_INDEX_ID}"><span class="nav-caret-spacer" aria-hidden="true"></span><a href="#${GUIAS_INDEX_ID}" class="nav-label" data-id="${GUIAS_INDEX_ID}"${raw(cur === GUIAS_INDEX_ID ? ' aria-current="page"' : "")}>Guías y casos (19–52)</a></div></li>`,
      html`<li><div class="nav-row ${cur === "redes-practica-final" ? "active" : ""}" data-chapter-row="redes-practica-final"><span class="nav-caret-spacer" aria-hidden="true"></span><a href="#redes-practica-final" class="nav-label" data-id="redes-practica-final"${raw(cur === "redes-practica-final" ? ' aria-current="page"' : "")}>Redes en la práctica (12 casos)</a></div></li>`,
    ];

    const modCode = (m) => (m.code || "M01").toLowerCase();
    for (const mod of catalog.modules || []) {
      const targetId = `redes-integrador-${modCode(mod)}`;
      const exp = expandedNodes.has(mod.id) || cur === mod.labId || cur === targetId || mod.lessons.some((l) => l.id === cur);
      const rows = mod.lessons.map((l) => html`
        <li><div class="nav-row ${cur === l.id ? "active" : ""}" data-chapter-row="${l.id}">
          <span class="nav-caret-spacer" aria-hidden="true"></span>
          <a href="#${l.id}" class="nav-label" data-id="${l.id}"${raw(cur === l.id ? ' aria-current="page"' : "")}>${l.shortTitle}</a>
          <span class="nav-status-icon" aria-hidden="true">${done.has(l.id) ? "✓" : ""}</span>
        </div></li>
      `);
      rows.push(html`
        <li><div class="nav-row ${cur === targetId ? "active" : ""}" data-chapter-row="${targetId}">
          <span class="nav-caret-spacer" aria-hidden="true"></span>
          <a href="#${targetId}" class="nav-label" data-id="${targetId}"${raw(cur === targetId ? ' aria-current="page"' : "")}>Caso integrador · ${mod.code}</a>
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
        <p><a class="code-btn" href="#redes-integrador-${m.code.toLowerCase()}">Caso integrador · ${m.code}</a></p>
      </article>
    `);
    PyBook.setSafeHtml(
      els.article,
      html`
        <div class="redes-shell">
          <header class="redes-hero">
            <p class="redes-eyebrow">Curso independiente · Figuras SVG y casos de mesa</p>
            <h1>${catalog.course.title}</h1>
            <p class="redes-lead">${catalog.course.subtitle}</p>
            <div class="redes-chips">
              <span class="redes-chip">8 módulos · 32 clases</span>
              <span class="redes-chip">26 guías prácticas (19–44)</span>
              <span class="redes-chip">8 casos integradores + certamen A/B</span>
              <span class="redes-chip">Sin simulador ni descarga WASM</span>
            </div>
            <p style="margin-top:0.8rem">
              <a class="code-btn opt-primary-btn" href="#redes-m01-l1">Comenzar M01 · C1</a>
              <a class="code-btn" href="#${GUIAS_INDEX_ID}">Guías y casos (19–52)</a>
              <a class="code-btn" href="#redes-integradores">Casos integradores (M01–M08)</a>
              <a class="code-btn" href="#redes-certamen-diagnostico">Certamen final (A/B)</a>
            </p>
          </header>
          <section class="redes-grid" aria-label="Módulos del curso">${cards}</section>
        </div>
      `
    );
    setPrevNext(null, { id: "redes-m01-l1", title: "M01 · C1 · Dispositivos y puertos" });
    return "Redes de computadoras";
  }

  const PILOT_FIGURES = new Set([
    "primera-lan", "misma-subred", "arp-y-ping", "vlan-y-troncal",
    "rutas-retorno", "dhcp-dora", "vpn-comparacion", "ndp-ipv6",
    "capas-encapsulacion", "bloques-ipv4", "seleccion-ruta", "orden-acl",
  ]);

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

  function buildFigureDetails(fig) {
    const { html } = PyBook;
    if (fig === "capas-encapsulacion") {
      return html`
        <ul class="redes-flow-steps redes-fig-notes">
          <li><span class="redes-flow-num" aria-hidden="true">1</span><span><strong>Tramo A → R1 (LAN):</strong> L2 <code>MAC-A → MAC-R1-L</code> · IP <code>10.1.0.10 → 10.2.0.20</code> · <strong>TTL 64</strong> · TCP <code>51420 → 443</code></span></li>
          <li><span class="redes-flow-num" aria-hidden="true">2</span><span><strong>Tramo R1 → R2 (WAN):</strong> L2 <em>nueva</em> <code>MAC-R1-W → MAC-R2-W</code> · IP <em>igual</em> <code>10.1.0.10 → 10.2.0.20</code> · <strong>TTL 63 (−1)</strong> · TCP <em>igual</em></span></li>
        </ul>
        <p class="redes-fig-hint">Sin NAT, las IP de los extremos permanecen intactas; al cruzar cada router cambian las MAC del enlace y baja el TTL.</p>
      `;
    }
    if (fig === "bloques-ipv4") {
      return html`
        <ul class="redes-flow-steps redes-fig-notes">
          <li><span class="redes-flow-num" aria-hidden="true">/24</span><span><code>255.255.255.0</code> · 256 dirs (.0–.255) · <strong>254 útiles</strong></span></li>
          <li><span class="redes-flow-num" aria-hidden="true">/25</span><span><code>255.255.255.128</code> · 2×128 (.0–.127, .128–.255) · <strong>126 útiles</strong></span></li>
          <li><span class="redes-flow-num" aria-hidden="true">/26</span><span><code>255.255.255.192</code> · 4×64 (<strong>.64–.127 ★ incluye .70</strong>) · <strong>62 útiles</strong></span></li>
          <li><span class="redes-flow-num" aria-hidden="true">/27</span><span><code>255.255.255.224</code> · 8×32 (múltiplos de 32) · <strong>30 útiles</strong></span></li>
        </ul>
      `;
    }
    if (fig === "orden-acl") {
      return html`
        <div class="redes-fig-notes">
          <pre class="redes-pre"><code>10 permit tcp 10.10.20.0 0.0.0.255 host 10.50.0.10 eq 443
# implícita final: deny ip any any (wildcard 0.0.0.255 = /24)</code></pre>
          <ul class="redes-flow-steps">
            <li><span class="redes-flow-num" aria-hidden="true">✓</span><span><strong>PERMITIR (regla 10):</strong> <code>10.10.20.15</code> → <code>10.50.0.10:443</code> (HTTPS Soporte)</span></li>
            <li><span class="redes-flow-num" aria-hidden="true">×</span><span><strong>DENEGAR (implícita):</strong> <code>10.10.20.15</code> → <code>10.50.0.10:22</code> (SSH)</span></li>
            <li><span class="redes-flow-num" aria-hidden="true">×</span><span><strong>DENEGAR (implícita):</strong> <code>10.10.30.15</code> → <code>10.50.0.10:443</code> (otra subred)</span></li>
          </ul>
        </div>
      `;
    }
    if (fig === "dhcp-dora") {
      return html`
        <ul class="redes-flow-steps redes-fig-notes">
          <li><span class="redes-flow-num" aria-hidden="true">1</span><span><strong>DISCOVER</strong> (UDP 68→67, broadcast <code>255.255.255.255</code>)</span></li>
          <li><span class="redes-flow-num" aria-hidden="true">2</span><span><strong>OFFER</strong> propone IP, máscara, gateway, DNS y tiempo de concesión</span></li>
          <li><span class="redes-flow-num" aria-hidden="true">3</span><span><strong>REQUEST</strong> (broadcast) confirma qué servidor se acepta</span></li>
          <li><span class="redes-flow-num" aria-hidden="true">4</span><span><strong>ACK</strong> activa la concesión; sin gateway válido solo funciona la LAN</span></li>
        </ul>
      `;
    }
    if (fig === "ndp-ipv6") {
      return html`
        <ul class="redes-flow-steps redes-fig-notes">
          <li><span class="redes-flow-num" aria-hidden="true">1</span><span><strong>DAD:</strong> NS con origen <code>::</code> hacia <code>ff02::1:ffXX:XXXX</code> para descartar IPv6 duplicada</span></li>
          <li><span class="redes-flow-num" aria-hidden="true">2</span><span><strong>NS multicast:</strong> consulta qué MAC tiene la IPv6 destino (solo la oyen últimos 24 bits)</span></li>
          <li><span class="redes-flow-num" aria-hidden="true">3</span><span><strong>NA unicast:</strong> el destino responde su MAC; recién entonces sale ICMPv6 Echo Request</span></li>
        </ul>
      `;
    }
    return "";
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
          ${buildFigureDetails(fig)}
          ${lesson.visual?.question ? html`<figcaption class="rfig-caption"><strong>Pregunta que responde:</strong> ${lesson.visual.question}</figcaption>` : ""}
        </figure>
      `;
    }
    const nodes = lesson.visual?.nodes || [];
    if (!nodes.length) return "";
    return html`
      <ol class="redes-flow-steps" aria-label="${lesson.visual?.title || lesson.rawTitle}">
        ${nodes.map((label, i) => html`<li><span class="redes-flow-num" aria-hidden="true">${i + 1}</span><span>${label}</span></li>`)}
      </ol>
    `;
  }

  function renderRetiredSimulator(catalog, chapterId, mod) {
    const { els, html } = PyBook._ctx;
    const saved = getLabAttempts();
    const attemptKeys = Object.keys(saved);
    const done = getDoneSet();
    const historyRows = attemptKeys.length
      ? html`
          <details class="redes-details redes-retired-history">
            <summary>Ver historial guardado de intentos anteriores (${attemptKeys.length})</summary>
            <ul>
              ${attemptKeys.map((k) => {
                const a = saved[k];
                const score = a?.grade?.total ?? a?.score ?? null;
                return html`<li><strong>${k}</strong>${score !== null ? ` · último puntaje: ${score}/100` : ""}</li>`;
              })}
            </ul>
          </details>
        `
      : html`<p class="redes-practice-note">No hay intentos previos guardados en este navegador. Tu progreso de clases (${done.size} marcadas) permanece intacto.</p>`;

    const modHeading = mod ? `${mod.code} · ${mod.labTitle}` : "Laboratorio libre";
    PyBook.setSafeHtml(
      els.article,
      html`
        <div class="redes-shell">
          <header class="redes-hero">
            <p class="redes-eyebrow">Ruta archivada · Simulador retirado</p>
            <h1>${modHeading}</h1>
            <p class="redes-lead">El simulador interactivo y su motor WASM fueron retirados. Las topologías, los iconos SVG y todo tu progreso guardado se conservan.</p>
            <div class="redes-guides-bar">
              <a class="code-btn opt-primary-btn" href="#redes-integrador-${mod ? mod.code.toLowerCase() : "m01"}">Abrir caso integrador (${mod ? mod.code : "M01"})</a>
              <a class="code-btn" href="#redes-casos-mesa">Casos de mesa (45 y 48)</a>
              <a class="code-btn" href="#redes-certamen-diagnostico">Certamen final (A/B)</a>
              <a class="code-btn" href="#${WELCOME_ID}">Volver al programa</a>
            </div>
          </header>
          <section class="redes-block">
            <h2>Progreso e historial preservados</h2>
            ${historyRows}
          </section>
        </div>
      `
    );
    setPrevNext({ id: WELCOME_ID, title: "Redes · Programa" }, { id: "redes-integradores", title: "Casos integradores (M01–M08)" });
    return `Redes · Ruta archivada (${mod ? mod.code : "Laboratorio"})`;
  }

  function renderLesson(catalog, mod, lesson, prev, next) {
    const { els, html, raw } = PyBook._ctx;
    const q = lesson.closing?.check;
    const qScope = `lesson:${lesson.id}`;
    const qDraft = q ? ensureQuizDraft(qScope) : null;
    const qOrdered = q ? orderQuizOptions(q.options, qScope, qDraft.seed) : [];
    const qPicked = q && qDraft.choice ? q.options.find((o) => o.id === qDraft.choice) : null;
    const quizHtml = q
      ? html`
          <fieldset class="redes-quiz" data-redes-quiz="${lesson.id}">
            <legend>${q.prompt}</legend>
            ${qOrdered.map((o) => html`<label class="quiz-option"><input type="radio" name="rq-${lesson.id}" value="${o.id}"${raw(qDraft.choice === o.id ? " checked" : "")} /> <span>${o.text}</span></label>`)}
            <p class="redes-fb ${qPicked ? (qPicked.ok ? "is-ok" : "is-err") : ""}" role="status" aria-live="polite">${qPicked ? `${qPicked.ok ? "✓" : "✗"} ${qPicked.fb}` : ""}</p>
            <button type="button" class="code-btn" data-redes-quiz-reset="${lesson.id}">Nuevo intento</button>
          </fieldset>
        `
      : "";
    const guidesHtml = (lesson.relatedGuides || []).length
      ? html`
          <div class="redes-guides-bar" aria-label="Guías vinculadas">
            ${lesson.relatedGuides.map((g) => html`<a class="code-btn" href="#${g.id}">Guía ${g.num} · ${g.title}</a>`)}
          </div>
        `
      : "";
    const interleavedHtml = lesson.interleavedReview
      ? html`
          <section class="redes-block redes-interleaved">
            <h2>${lesson.interleavedReview.topic}</h2>
            <p>${lesson.interleavedReview.question}</p>
            <details class="redes-details">
              <summary>Comprobar respuesta</summary>
              <p>${lesson.interleavedReview.answer}</p>
            </details>
          </section>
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
              <span class="redes-chip">${lesson.code}</span>
              <span class="redes-chip"><a href="#redes-integrador-${mod.code.toLowerCase()}">Caso integrador · ${mod.code}</a></span>
              <span class="redes-chip"><a href="#${GUIAS_INDEX_ID}">Guías (19–52)</a></span>
            </div>
            ${guidesHtml}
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
            <h2>4 · Actividad de mesa guiada (predecir → observar → explicar)</h2>
            ${lesson.practice
              ? html`
                  <ol class="redes-peoe">
                    <li><strong>Predecir:</strong> ${lesson.practice.predict}</li>
                    <li><strong>Comprobar con la evidencia:</strong> ${lesson.practice.execute}</li>
                    <li><strong>Observar:</strong> ${lesson.practice.observe}</li>
                    <li><strong>Explicar:</strong> ${lesson.practice.explain}</li>
                  </ol>
                  ${lesson.practice.evidence ? html`<pre class="redes-pre" data-redes-evidence="${lesson.id}" aria-label="Evidencia preparada para el caso"><code>${lesson.practice.evidence}</code></pre>` : ""}
                `
              : html`<ol>${(lesson.guided || []).map((s) => html`<li>${s}</li>`)}</ol>`}
            <p class="redes-practice-note">Practica sin simulador en <a href="#redes-casos-mesa">Casos de mesa (45)</a>, <a href="#redes-ayuda-graduada">Ayuda graduada (46)</a> y el <a href="#redes-integrador-${mod.code.toLowerCase()}">Caso integrador · ${mod.code}</a>.</p>
          </section>

          ${interleavedHtml}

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
          saveQuizChoice(qScope, qDraft.seed, opt.id);
          fb.textContent = `${opt.ok ? "✓" : "✗"} ${opt.fb}`;
          fb.className = `redes-fb ${opt.ok ? "is-ok" : "is-err"}`;
        });
      });
      box?.querySelector(`[data-redes-quiz-reset="${lesson.id}"]`)?.addEventListener("click", () => {
        resetQuizDraft(qScope);
        renderLesson(catalog, mod, lesson, prev, next);
      });
    }

    els.article.querySelector("#redes-mark-btn")?.addEventListener("click", () => {
      toggleRedesComplete();
      const b = els.article.querySelector("#redes-mark-btn");
      if (b) b.textContent = getDoneSet().has(lesson.id) ? "✓ Clase completada (desmarcar)" : "Marcar clase como completada";
    });

    hydratePilotFigures(els.article);
    const MODULE_MICROTASKS = {
      "redes-m01-l4": { prompt: "Predice si 192.168.10.70/26 y 192.168.10.130/26 pertenecen a la misma subred antes de calcular sus bloques.", check: "No: .70 pertenece a 192.168.10.64/26 (.65–.126) y .130 a 192.168.10.128/26 (.129–.190)." },
      "redes-m02-l4": { prompt: "En una LAN con switch recién reiniciado, predice qué puertos reciben la primera solicitud ARP de PC-A hacia PC-B.", check: "Todos los puertos de la misma VLAN excepto el puerto origen (difusión FF:FF:FF:FF:FF:FF); la respuesta ARP vuelve en unicast." },
      "redes-m03-l4": { prompt: "Predice el prefijo mínimo para un departamento de 50 equipos y otro de 14 equipos dentro de un /24 sin solapamientos.", check: "50 hosts → /26 (64 dirs, 62 usables); 14 hosts → /28 (16 dirs, 14 usables). Ordenar de mayor a menor evita desperdicio y solapamientos." },
      "redes-m04-l4": { prompt: "Si dos switches comparten un troncal sin VLAN 20 permitida, predice qué equipos pierden comunicación y cuáles siguen funcionando.", check: "Solo los equipos en VLAN 20 entre ambos switches pierden alcance; VLAN 10 y el tráfico local en un mismo switch siguen operando." },
      "redes-m05-l4": { prompt: "Un router conoce la ruta de ida a la sucursal pero no la de retorno. Predice el resultado del ping y qué evidencia lo confirma.", check: "El ping falla por timeout aunque el paquete llegue al destino: falta ruta de retorno en el router remoto." },
      "redes-m06-l4": { prompt: "Predice qué cambia si una ACL bloquea UDP/53 pero permite IP/ICMP.", check: "El ping por IP responde, pero los nombres DNS no resuelven (falla L7 antes de abrir TCP/HTTPS)." },
      "redes-m07-l4": { prompt: "En doble pila (IPv4+IPv6), predice por qué un ping IPv4 exitoso no descarta un fallo IPv6.", check: "Cada pila mantiene prefijo, NDP/ARP, ruta por defecto y reglas ACL independientes." },
      "redes-m08-l4": { prompt: "Antes de abrir el portal HTTPS, predice qué prueba separa un fallo DNS de un fallo en puerto 443.", check: "Resolver primero con nslookup/getent (DNS) y luego probar conexión TCP/443 o curl por IP/nombre." },
    };
    const mt = MODULE_MICROTASKS[lesson.id];
    if (mt) {
      const shellEl = els.article.querySelector(".redes-shell");
      const markSec = shellEl?.querySelector("#redes-mark-btn")?.closest("section");
      if (shellEl) {
        const mtKey = "pybook_redes_microtasks_v1";
        const readMt = () => {
          const r = PyBook.storage?.get(mtKey, null);
          return r && typeof r === "object" && !Array.isArray(r) ? r : {};
        };
        const mtBox = document.createElement("section");
        mtBox.className = "redes-block";
        mtBox.dataset.redesMicrotask = lesson.id;
        const h2 = document.createElement("h2");
        h2.textContent = "Microtarea de predicción y aplicación del módulo";
        const p = document.createElement("p");
        p.textContent = mt.prompt;
        const ta = document.createElement("textarea");
        ta.rows = 3;
        ta.dataset.redesMtInput = lesson.id;
        ta.style.cssText = "width:100%;box-sizing:border-box;padding:0.45rem 0.6rem;border:1px solid var(--control-border);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;";
        ta.placeholder = "Anota tu predicción y la evidencia antes de contrastar...";
        ta.value = String(readMt()[lesson.id] || "");
        ta.addEventListener("input", () => {
          const cur = readMt();
          cur[lesson.id] = ta.value;
          PyBook.storage?.set(mtKey, cur);
        });
        const det = document.createElement("details");
        det.className = "redes-details";
        det.style.marginTop = "0.5rem";
        const sum = document.createElement("summary");
        sum.textContent = "Contrastar mi predicción con la respuesta esperada";
        const cp = document.createElement("p");
        cp.textContent = mt.check;
        det.append(sum, cp);
        mtBox.append(h2, p, ta, det);
        if (markSec) shellEl.insertBefore(mtBox, markSec); else shellEl.appendChild(mtBox);
      }
    }
    if (lesson.id === "redes-m03-l4") {
      mountVlsmPractice(els.article);
    } else if (lesson.id === "redes-m08-l2") {
      mountTcpRetardoPractice(els.article);
    }
    void raw;
    setPrevNext(prev, next);
    return `Redes · ${lesson.code} · ${lesson.rawTitle}`;
  }

  let vlsmCache = null;
  let tcpCache = null;

  async function mountVlsmPractice(article) {
    const shell = article.querySelector(".redes-shell");
    if (!shell) return;
    shell.querySelector("[data-redes-offline='vlsm']")?.remove();
    if (!vlsmCache) {
      try {
        const r = await fetch("redes/data/vlsm-practica.json");
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        vlsmCache = await r.json();
      } catch {
        const box = document.createElement("section");
        box.className = "redes-block";
        box.dataset.redesOffline = "vlsm";
        box.setAttribute("role", "alert");
        const p = document.createElement("p");
        p.textContent = "La práctica VLSM aún no está descargada para uso sin conexión.";
        const b = document.createElement("button");
        b.type = "button";
        b.className = "code-btn";
        b.textContent = "Reintentar";
        b.addEventListener("click", () => mountVlsmPractice(article));
        box.append(p, b);
        const mk = shell.querySelector("#redes-mark-btn")?.closest("section");
        if (mk) shell.insertBefore(box, mk); else shell.append(box);
        return;
      }
    }
    const sec = document.createElement("section");
    sec.className = "redes-block";
    sec.dataset.redesPractice = "vlsm";
    const h2 = document.createElement("h2");
    h2.textContent = vlsmCache.title || "Progresión reproducible de subneteo y VLSM";
    const mode = document.createElement("p");
    mode.style.cssText = "font-size:0.9rem;color:var(--fg-muted);margin:0.25rem 0 0.75rem;";
    mode.textContent = `Modalidad: ejercicio en papel con comprobación paso a paso (sin simulador). ${vlsmCache.description || ""}`;
    const btnRow = document.createElement("div");
    btnRow.style.cssText = "display:flex;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.75rem;";
    const body = document.createElement("div");
    let activeIdx = 0;

    function drawVariant() {
      const v = (vlsmCache.variants || [])[activeIdx];
      if (!v) return;
      btnRow.querySelectorAll("button").forEach((b, i) => {
        b.classList.toggle("opt-primary-btn", i === activeIdx);
        b.setAttribute("aria-pressed", String(i === activeIdx));
      });
      const { html } = PyBook;
      const needsList = (v.needs || []).map((n) => `${n.name} (${n.hosts} hosts)`).join(" · ");
      const tableRows = (v.allocation || []).map((a) => html`<tr><td>${a.name}</td><td><code>/${a.prefix}</code> (${a.size})</td><td><code>${a.network}</code></td><td><code>${a.firstUsable} – ${a.lastUsable}</code></td><td><code>${a.broadcast}</code></td></tr>`);
      const stepsItems = (v.steps || []).map((s) => html`<li>${s}</li>`);
      body.textContent = "";
      const pBase = document.createElement("p");
      pBase.textContent = `Bloque base: ${v.baseCidr} (${v.totalAddresses} direcciones) · Necesidades: ${needsList}.`;
      const area = document.createElement("textarea");
      area.rows = 3;
      area.placeholder = "Anota tu reparto VLSM (subred, prefijo, red, rango usable, broadcast y espacio libre) antes de comprobar…";
      area.setAttribute("aria-label", `Tu reparto VLSM para ${v.seed}`);
      area.style.cssText = "width:100%;box-sizing:border-box;padding:0.55rem 0.7rem;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--fg);font:inherit;margin:0.5rem 0;";
      const revealBtn = document.createElement("button");
      revealBtn.type = "button";
      revealBtn.className = "code-btn";
      revealBtn.textContent = "Mostrar pauta y comprobación";
      const det = document.createElement("div");
      det.hidden = true;
      det.style.marginTop = "0.75rem";
      PyBook.setSafeHtml(
        det,
        html`<div class="table-wrap"><table class="redes-table"><thead><tr><th>Subred</th><th>Prefijo</th><th>Red</th><th>Rango usable</th><th>Broadcast</th></tr></thead><tbody>${tableRows}</tbody></table></div><p><strong>Espacio libre:</strong> <code>${v.leftoverRange}</code> (${v.leftoverAddresses} direcciones).</p><ol>${stepsItems}</ol>`
      );
      revealBtn.addEventListener("click", () => {
        det.hidden = !det.hidden;
        revealBtn.textContent = det.hidden ? "Mostrar pauta y comprobación" : "Ocultar pauta";
      });
      body.append(pBase, area, revealBtn, det);
    }

    (vlsmCache.variants || []).forEach((v, idx) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "code-btn";
      b.textContent = `Variante ${String.fromCharCode(65 + idx)} (${v.seed})`;
      b.addEventListener("click", () => { activeIdx = idx; drawVariant(); });
      btnRow.append(b);
    });
    sec.append(h2, mode, btnRow, body);
    const markBtn = shell.querySelector("#redes-mark-btn")?.closest("section");
    if (markBtn) shell.insertBefore(sec, markBtn);
    else shell.append(sec);
    drawVariant();
  }

  async function mountTcpRetardoPractice(article) {
    const shell = article.querySelector(".redes-shell");
    if (!shell) return;
    shell.querySelector("[data-redes-offline='tcp-retardo']")?.remove();
    if (!tcpCache) {
      try {
        const r = await fetch("redes/data/tcp-retardo-diagnostico.json");
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        tcpCache = await r.json();
      } catch {
        const box = document.createElement("section");
        box.className = "redes-block";
        box.dataset.redesOffline = "tcp-retardo";
        box.setAttribute("role", "alert");
        const p = document.createElement("p");
        p.textContent = "La práctica de TCP y retardo aún no está descargada para uso sin conexión.";
        const b = document.createElement("button");
        b.type = "button";
        b.className = "code-btn";
        b.textContent = "Reintentar";
        b.addEventListener("click", () => mountTcpRetardoPractice(article));
        box.append(p, b);
        const mk = shell.querySelector("#redes-mark-btn")?.closest("section");
        if (mk) shell.insertBefore(box, mk); else shell.append(box);
        return;
      }
    }
    const sec = document.createElement("section");
    sec.className = "redes-block";
    sec.dataset.redesPractice = "tcp-retardo";
    const { html } = PyBook;
    const dp = tcpCache.delayProblem || {};
    const dc = tcpCache.diagnosticCase || {};
    const traceRows = (tcpCache.trace || []).map((t) => html`<tr><td>${t.tMs} ms</td><td>${t.dir}</td><td><code>${t.flags}</code></td><td>${t.seq}/${t.ack}</td><td>${t.lenBytes} B</td><td>${t.observed}</td><td>${t.inferred}</td></tr>`);
    const evItems = (dc.evidence || []).map((e) => html`<li>${e}</li>`);
    const hypItems = (dc.acceptedHypotheses || []).map((h) => html`<li>${h}</li>`);
    PyBook.setSafeHtml(
      sec,
      html`
        <h2>${tcpCache.title || "TCP, retardo y diagnóstico sustentado"}</h2>
        <p style="font-size:0.9rem;color:var(--fg-muted);margin:0.25rem 0 0.75rem;">Modalidad: traza simulada de referencia y ejercicio de cálculo en papel (sin captura de red real).</p>
        <figure class="redes-svg-wrap rfig-wrap"><img class="rfig-fallback" src="${tcpCache.figure || "redes/figuras/tcp-handshake.svg"}" alt="Diagrama del saludo TCP en tres pasos y entrega de 200 bytes" loading="lazy" /></figure>
        <div class="table-wrap"><table class="redes-table"><thead><tr><th>t</th><th>Dir.</th><th>Flags</th><th>Seq/Ack</th><th>Bytes</th><th>Observado</th><th>No prueba aún</th></tr></thead><tbody>${traceRows}</tbody></table></div>
        <h3>Cálculo de retardo (${dp.packetBits} bits · ${(dp.bandwidthBps / 1e6).toFixed(0)} Mbps · ${(dp.distanceMeters / 1e3).toFixed(0)} km)</h3>
        <p>${dp.assumptions || ""}</p>
        <div style="display:flex;flex-wrap:wrap;gap:0.6rem;align-items:center;margin:0.5rem 0;">
          <label>Transmisión (ms): <input type="number" step="0.1" data-tcp-tx style="width:6rem;padding:0.35rem;border:1px solid var(--border);border-radius:6px;background:var(--surface);color:var(--fg);" /></label>
          <label>Propagación (ms): <input type="number" step="0.1" data-tcp-prop style="width:6rem;padding:0.35rem;border:1px solid var(--border);border-radius:6px;background:var(--surface);color:var(--fg);" /></label>
          <button type="button" class="code-btn opt-primary-btn" data-tcp-check>Comprobar cálculo</button>
        </div>
        <p data-tcp-fb role="status" aria-live="polite" style="margin:0.35rem 0 0.75rem;"></p>
        <h3>Caso de diagnóstico</h3>
        <p><strong>Síntoma:</strong> ${dc.symptom || ""}</p>
        <ul>${evItems}</ul>
        <textarea rows="2" aria-label="Tu hipótesis verificable" placeholder="Escribe tu hipótesis y qué prueba la confirmaría o descartaría…" style="width:100%;box-sizing:border-box;padding:0.55rem 0.7rem;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--fg);font:inherit;margin:0.4rem 0;"></textarea>
        <details class="redes-details"><summary>Ver hipótesis aceptadas</summary><ul>${hypItems}</ul></details>
      `
    );
    const checkBtn = sec.querySelector("[data-tcp-check]");
    const fb = sec.querySelector("[data-tcp-fb]");
    checkBtn?.addEventListener("click", () => {
      const tx = Number(sec.querySelector("[data-tcp-tx]")?.value);
      const pr = Number(sec.querySelector("[data-tcp-prop]")?.value);
      const okTx = Math.abs(tx - dp.expectedTransmissionMs) < 0.05;
      const okPr = Math.abs(pr - dp.expectedPropagationMs) < 0.05;
      fb.textContent = okTx && okPr
        ? `✓ Correcto: transmisión ${dp.expectedTransmissionMs} ms + propagación ${dp.expectedPropagationMs} ms = ${dp.expectedOneWayMs} ms ida (RTT mínimo ${dp.expectedMinRttMs} ms).`
        : `Revisa las fórmulas: L/R = ${dp.packetBits}/${dp.bandwidthBps} s (${dp.expectedTransmissionMs} ms) y d/v = ${dp.distanceMeters}/${dp.propagationSpeedMps} s (${dp.expectedPropagationMs} ms).`;
      fb.className = `redes-fb ${okTx && okPr ? "is-ok" : "is-err"}`;
    });
    const markBtn = shell.querySelector("#redes-mark-btn")?.closest("section");
    if (markBtn) shell.insertBefore(sec, markBtn);
    else shell.append(sec);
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
    const { els, html, raw } = PyBook._ctx;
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
              ${buildFigureDetails(guia.figure)}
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
    const gScope = `guia:${guia.id}`;
    const gDraft = ex ? ensureQuizDraft(gScope) : null;
    const gOrdered = ex ? orderQuizOptions(ex.options, gScope, gDraft.seed) : [];
    const gPicked = ex && gDraft.choice ? ex.options.find((o) => o.id === gDraft.choice) : null;
    const exHtml = ex
      ? html`
          <section class="redes-block">
            <h2>Comprueba lo aprendido</h2>
            <fieldset class="redes-quiz" data-redes-guia-quiz="${guia.id}">
              <legend>${ex.prompt}</legend>
              ${gOrdered.map((o) => html`<label class="quiz-option"><input type="radio" name="rgq-${guia.id}" value="${o.id}"${raw(gDraft.choice === o.id ? " checked" : "")} /> <span>${o.text}</span></label>`)}
              <p class="redes-fb ${gPicked ? (gPicked.ok ? "is-ok" : "is-err") : ""}" role="status" aria-live="polite">${gPicked ? `${gPicked.ok ? "✓" : "✗"} ${gPicked.fb}` : ""}</p>
              <button type="button" class="code-btn" data-redes-guia-reset="${guia.id}">Nuevo intento</button>
            </fieldset>
          </section>
        `
      : "";
    PyBook.setSafeHtml(
      els.article,
      html`
        <div class="redes-shell">
          <header class="redes-hero">
            <p class="redes-eyebrow"><a href="#${GUIAS_INDEX_ID}">Guías y casos</a> · ${guia.group} · Guía ${guia.num}</p>
            <h1>${guia.num}. ${guia.title}</h1>
            <p class="redes-lead">${guia.summary}</p>
            ${guia.lessonRef ? html`<p style="margin-top:0.55rem"><a class="code-btn" href="#${guia.lessonRef.id}">← Volver al tema: ${guia.lessonRef.label}</a></p>` : ""}
          </header>
          ${figHtml}
          ${sectionsHtml}
          ${exHtml}
          ${guia.lessonRef ? html`<p><a class="code-btn" href="#${guia.lessonRef.id}">← Volver a ${guia.lessonRef.label}</a></p>` : ""}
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
          saveQuizChoice(gScope, gDraft.seed, opt.id);
          fb.textContent = `${opt.ok ? "✓" : "✗"} ${opt.fb}`;
          fb.className = `redes-fb ${opt.ok ? "is-ok" : "is-err"}`;
        });
      });
      box?.querySelector(`[data-redes-guia-reset="${guia.id}"]`)?.addEventListener("click", () => {
        resetQuizDraft(gScope);
        renderGuiaDetail(guias, guia);
      });
    }
    hydratePilotFigures(els.article);
    setPrevNext(prev, next);
    return `Redes · Guía ${guia.num} · ${guia.title}`;
  }

  function renderAdvSection(chapterId, adv) {
    const { els, html, raw } = PyBook._ctx;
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
          <p class="redes-lead">Primero un ejemplo completo, luego uno incompleto con pista y finalmente uno autónomo con solución separada.</p>
        </header>
        ${(adv.ayudaGraduada || []).map((a) => html`
          <section class="redes-block">
            <h2>${a.topic}</h2>
            <p>${a.worked}</p>
            <p>${a.fadedPrompt}</p>
            <details class="redes-details"><summary>Ver pista</summary><p>${a.fadedHint}</p></details>
            ${a.fadedSolution ? html`<details class="redes-details"><summary>Ver solución del paso incompleto</summary><p>${a.fadedSolution}</p></details>` : ""}
            <p style="margin-top:0.65rem"><strong>${a.autonomous}</strong></p>
            ${a.autonomousSolution ? html`<details class="redes-details"><summary>Ver solución del ejercicio autónomo</summary><p>${a.autonomousSolution}</p></details>` : ""}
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
    } else if (chapterId === "redes-integradores" || /^redes-integrador-m0[1-8]$/.test(chapterId)) {
      const targetCode = /^redes-integrador-(m0[1-8])$/.exec(chapterId)?.[1]?.toUpperCase() || null;
      title = targetCode ? `Redes · Caso integrador ${targetCode}` : "Redes · Casos integradores M01–M08 (50)";
      body = html`
        <header class="redes-hero">
          <p class="redes-eyebrow"><a href="#${GUIAS_INDEX_ID}">Guías y casos</a> · Rúbricas y alternativas</p>
          <h1>50. Casos integradores por módulo (M01–M08)</h1>
          <p class="redes-lead">Cada caso incluye topología o inventario, evidencia, consigna, rúbrica por criterio, solución desplegable y alternativas aceptadas.</p>
          <div class="redes-guides-bar" aria-label="Saltar a módulo">
            ${(adv.integradores || []).map((i) => {
              const code = (i.mod || "").slice(0, 3).toLowerCase();
              return html`<a class="code-btn ${targetCode && code.toUpperCase() === targetCode ? "opt-primary-btn" : ""}" href="#redes-integrador-${code}">${code.toUpperCase()}</a>`;
            })}
          </div>
        </header>
        ${(adv.integradores || []).map((i) => {
          const code = (i.mod || "").slice(0, 3).toLowerCase();
          const isTarget = targetCode && code.toUpperCase() === targetCode;
          return html`
            <section class="redes-block ${isTarget ? "is-target" : ""}" id="redes-integrador-${code}">
              <h2>${i.mod}${i.title ? ` · ${i.title}` : ""}</h2>
              ${i.topology ? html`<p><strong>Topología / inventario:</strong> ${i.topology}</p>` : ""}
              ${i.evidence ? html`<pre class="redes-pre"><code>${i.evidence}</code></pre>` : ""}
              <p><strong>Consigna:</strong> ${i.case}</p>
              <p><strong>Rúbrica:</strong> ${i.rubric}</p>
              <p><strong>Alternativas aceptadas:</strong> ${i.alt}</p>
              ${i.solution ? html`<details class="redes-details"><summary>Ver solución razonada</summary><p>${i.solution}</p></details>` : ""}
            </section>
          `;
        })}
      `;
    } else if (chapterId === "redes-certamen-diagnostico") {
      title = "Redes · Certamen final de diagnóstico (51)";
      const cf = adv.certamenFinal || { variants: [], rubric: "" };
      const abKey = "pybook_redes_certamen_ab_v1";
      const abState = (() => {
        const r = PyBook.storage?.get(abKey, null);
        return r && typeof r === "object" && !Array.isArray(r) ? r : {};
      })();
      body = html`
        <header class="redes-hero">
          <p class="redes-eyebrow"><a href="#${GUIAS_INDEX_ID}">Guías y casos</a> · Evaluación final A/B</p>
          <h1>51. Certamen final de diagnóstico</h1>
          <p class="redes-lead">Dos variantes equivalentes con plano, inventario sin pistas de la respuesta y salidas reales. Incluye cuatro fallos independientes: direccionamiento, VLAN, enrutamiento y DNS.</p>
          <p><strong>Rúbrica:</strong> ${cf.rubric}</p>
        </header>
        ${(cf.variants || []).map((v) => {
          const rec = abState[v.id] || {};
          return html`
          <section class="redes-block" data-redes-certamen-variant="${v.id}">
            <h2>${v.title}</h2>
            ${v.plano ? html`<pre class="redes-pre" aria-label="Plano de red"><code>${v.plano}</code></pre>` : ""}
            <pre class="redes-pre"><code>${v.inventory}</code></pre>
            ${v.outputs ? html`<pre class="redes-pre" aria-label="Salidas de diagnóstico"><code>${v.outputs}</code></pre>` : ""}
            ${v.task ? html`<p><strong>Consigna:</strong> ${v.task}</p>` : ""}
            <div class="redes-ab-form" data-redes-ab-form="${v.id}" style="display:grid;gap:0.6rem;margin:0.85rem 0;padding:0.85rem;border:1px solid var(--border);border-radius:8px;background:var(--callout-bg);">
              <h3 style="margin:0;">Tu entrega de diagnóstico (${v.id})</h3>
              <label style="display:flex;flex-direction:column;gap:0.25rem;font-size:0.88rem;font-weight:600;">
                Síntoma observado
                <textarea rows="2" data-redes-ab-field="${v.id}:symptom" style="width:100%;box-sizing:border-box;padding:0.45rem 0.6rem;border:1px solid var(--control-border);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;" placeholder="Describe qué host o servicio falla y en qué dirección...">${String(rec.symptom || "")}</textarea>
              </label>
              <label style="display:flex;flex-direction:column;gap:0.25rem;font-size:0.88rem;font-weight:600;">
                Capa o equipo principal del fallo que analizas
                <select data-redes-ab-field="${v.id}:layer" style="width:100%;box-sizing:border-box;padding:0.45rem 0.6rem;border:1px solid var(--control-border);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;">
                  <option value="">Selecciona capa o equipo…</option>
                  <option value="L1"${raw(rec.layer === "L1" ? " selected" : "")}>L1 / Cableado o enlace físico</option>
                  <option value="L2"${raw(rec.layer === "L2" ? " selected" : "")}>L2 / VLAN o troncal</option>
                  <option value="L3-GW"${raw(rec.layer === "L3-GW" ? " selected" : "")}>L3 / Direccionamiento (gateway del host)</option>
                  <option value="L3-ROUTE"${raw(rec.layer === "L3-ROUTE" ? " selected" : "")}>L3 / Enrutamiento (ruta de retorno)</option>
                  <option value="L7-DNS"${raw(rec.layer === "L7-DNS" ? " selected" : "")}>L7 / DNS o resolución de nombres</option>
                </select>
              </label>
              <label style="display:flex;flex-direction:column;gap:0.25rem;font-size:0.88rem;font-weight:600;">
                Evidencia literal citada de las salidas
                <textarea rows="2" data-redes-ab-field="${v.id}:evidence" style="width:100%;box-sizing:border-box;padding:0.45rem 0.6rem;border:1px solid var(--control-border);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;" placeholder="Copia la línea exacta de show interfaces trunk, ipconfig, show ip route o dig...">${String(rec.evidence || "")}</textarea>
              </label>
              <label style="display:flex;flex-direction:column;gap:0.25rem;font-size:0.88rem;font-weight:600;">
                Corrección mínima y pruebas de cierre
                <textarea rows="2" data-redes-ab-field="${v.id}:fix" style="width:100%;box-sizing:border-box;padding:0.45rem 0.6rem;border:1px solid var(--control-border);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;" placeholder="Indica comando exacto y pruebas positivas y de aislamiento...">${String(rec.fix || "")}</textarea>
              </label>
              <div style="display:flex;flex-wrap:wrap;gap:0.5rem;">
                <button type="button" class="code-btn opt-primary-btn" data-redes-ab-eval="${v.id}">Evaluar diagnóstico por criterio</button>
                <button type="button" class="code-btn" data-redes-ab-export="${v.id}">Exportar entrega (JSON)</button>
              </div>
              <div role="status" aria-live="polite" data-redes-ab-feedback="${v.id}" style="font-size:0.86rem;"></div>
              <textarea rows="3" readonly hidden data-redes-ab-export-out="${v.id}" style="width:100%;box-sizing:border-box;padding:0.45rem 0.6rem;border:1px solid var(--control-border);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;"></textarea>
              <details class="redes-details">
                <summary>Cargar devolución revisada (JSON · identidad declarada)</summary>
                <textarea rows="3" data-redes-ab-rev-in="${v.id}" style="width:100%;box-sizing:border-box;margin-top:0.4rem;padding:0.45rem 0.6rem;border:1px solid var(--control-border);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;" placeholder='{"schema":"pybook_redes_certamen_review_v1","variantId":"${v.id}","reviewer":"Nombre","passed":true,"notes":"Observaciones por criterio"}'></textarea>
                <button type="button" class="code-btn" data-redes-ab-rev-apply="${v.id}" style="margin-top:0.4rem;">Aplicar devolución revisada</button>
                <div role="status" aria-live="polite" data-redes-ab-rev-out="${v.id}" style="margin-top:0.35rem;font-size:0.85rem;"></div>
              </details>
            </div>
            <details class="redes-details">
              <summary>Ver pauta de los 4 fallos (${v.id})</summary>
              <ul>${v.faults.map((f) => html`<li>${f}</li>`)}</ul>
            </details>
          </section>
        `;
        })}
      `;
    }
    PyBook.setSafeHtml(els.article, html`<div class="redes-shell">${body}</div>`);
    if (chapterId === "redes-certamen-diagnostico") {
      const abKey = "pybook_redes_certamen_ab_v1";
      const readAb = () => {
        const r = PyBook.storage?.get(abKey, null);
        return r && typeof r === "object" && !Array.isArray(r) ? r : {};
      };
      const saveAb = (vid, patch) => {
        const cur = readAb();
        cur[vid] = { ...(cur[vid] || {}), ...patch, updatedAt: new Date().toISOString() };
        PyBook.storage?.set(abKey, cur);
        return cur[vid];
      };
      const LAYER_SIGNATURES = {
        A: {
          L2: { terms: ["allowed=10", "sw2", "gi0/1", "vlan 20"], fixTerms: ["allowed=10,20", "vlan 20"], okMsg: "Coincide con SW2 Gi0/1 (allowed=10, falta VLAN 20)." },
          "L3-GW": { terms: ["10.10.20.250", "pc-sup", "gw", "10.10.20.1"], fixTerms: ["10.10.20.1"], okMsg: "Coincide con PC-Sup (GW 10.10.20.250 ≠ R1 Gi0/0.20 10.10.20.1)." },
          "L3-ROUTE": { terms: ["r-borde", "10.10.20.0", "retorno", "172.16.0.1"], fixTerms: ["ip route", "10.10.20.0", "172.16.0.1"], okMsg: "Coincide con R-Borde (falta ruta de retorno a 10.10.20.0/24)." },
          "L7-DNS": { terms: ["203.0.113.40", "portal.norte.example", "203.0.113.80", "dig"], fixTerms: ["203.0.113.80", "registro a"], okMsg: "Coincide con dig portal.norte.example → 203.0.113.40 (SRV-Portal es 203.0.113.80)." },
          contradictL1: "La hipótesis de fallo físico L1 queda contradicha por la salida: `PC-Fin> ping 203.0.113.80 → 0% loss (2 ms, TTL=62)`, que confirma enlace físico y conectividad IP entre extremos.",
          contradictL2ForDns: "Si diagnosticas L2 pero citas DNS/portal, observa que `PC-Fin> ping 203.0.113.80 → 0% loss (2 ms, TTL=62)` demuestra que L2/L3 de PC-Fin funcionan; el fallo del nombre es `dig → 203.0.113.40`.",
          contradictDnsForTrunk: "Si diagnosticas L7/DNS pero citas VLAN/troncal/gateway, recuerda que `SW2> show interfaces trunk → allowed=10` y `PC-Sup GW: 10.10.20.250` impiden conectividad antes de cualquier consulta DNS.",
        },
        B: {
          L2: { terms: ["allowed=30", "sw-b", "gi0/1", "vlan 40"], fixTerms: ["allowed=30,40", "vlan 40"], okMsg: "Coincide con SW-B Gi0/1 (allowed=30, falta VLAN 40)." },
          "L3-GW": { terms: ["10.30.40.1", "10.30.40.65", "pc-ops", "/26"], fixTerms: ["10.30.40.65"], okMsg: "Coincide con PC-Ops (10.30.40.70/26 usa GW 10.30.40.1 fuera de .64/26; debe ser 10.30.40.65)." },
          "L3-ROUTE": { terms: ["r-edge", "10.30.40.64", "retorno", "172.30.0.1"], fixTerms: ["ip route", "10.30.40.64", "172.30.0.1"], okMsg: "Coincide con R-Edge (falta ruta de retorno a 10.30.40.64/26)." },
          "L7-DNS": { terms: ["nxdomain", "app.sur.example", "198.51.100.80", "dig"], fixTerms: ["198.51.100.80", "registro a"], okMsg: "Coincide con dig app.sur.example → NXDOMAIN (SRV-App está en 198.51.100.80)." },
          contradictL1: "La hipótesis de fallo físico L1 queda contradicha por la salida: `PC-Adm> ping 198.51.100.80 → 0% loss (2 ms, TTL=62)`, que demuestra enlace físico operativo de extremo a extremo.",
          contradictL2ForDns: "Si diagnosticas L2 pero citas DNS/app, observa que `PC-Adm> ping 198.51.100.80 → 0% loss (2 ms, TTL=62)` demuestra que L2/L3 funcionan; el error real es `NXDOMAIN` en DNS.",
          contradictDnsForTrunk: "Si diagnosticas L7/DNS pero citas VLAN/troncal/gateway, recuerda que `SW-B> show interfaces trunk → allowed=30` y `PC-Ops GW: 10.30.40.1` cortan la comunicación por debajo de DNS.",
        },
      };
      const evalAb = (vid, rec) => {
        const sigs = LAYER_SIGNATURES[vid];
        if (!sigs) return [];
        const sym = String(rec.symptom || "").trim();
        const layer = String(rec.layer || "").trim();
        const ev = String(rec.evidence || "").trim();
        const evLow = ev.toLowerCase();
        const fix = String(rec.fix || "").trim();
        const fixLow = fix.toLowerCase();
        const out = [];
        out.push(sym.length >= 12
          ? "✓ Síntoma (20/20): describes qué falla y qué tráfico queda afectado."
          : "✗ Síntoma (0/20): especifica qué equipo o servicio falla y en qué sentido.");
        if (!layer) {
          out.push("✗ Capa/equipo (0/25): selecciona una capa o equipo principal.");
        } else if (layer === "L1") {
          out.push(`✗ Capa/equipo (0/25 · contradicción detectada): ${sigs.contradictL1}`);
        } else {
          const spec = sigs[layer];
          const mentionsDns = /nxdomain|dig|portal\.|app\.|203\.0\.113\.40|198\.51\.100\.80/.test(evLow);
          const mentionsL2OrGw = /allowed=|trunk|vlan|gw|10\.10\.20\.250|10\.30\.40\.1/.test(evLow);
          if (layer === "L2" && mentionsDns && !mentionsL2OrGw) {
            out.push(`✗ Capa/equipo (0/25 · contradicción detectada): ${sigs.contradictL2ForDns}`);
          } else if (layer === "L7-DNS" && mentionsL2OrGw && !mentionsDns) {
            out.push(`✗ Capa/equipo (0/25 · contradicción detectada): ${sigs.contradictDnsForTrunk}`);
          } else if (spec) {
            out.push(`✓ Capa/equipo (25/25): ${spec.okMsg}`);
          }
        }
        const evHits = layer && sigs[layer] ? sigs[layer].terms.filter((t) => evLow.includes(t)).length : 0;
        out.push(ev.length >= 10 && evHits >= 1
          ? `✓ Evidencia (30/30): citas datos literales verificables (${evHits} coincidencia(s) con la capa ${layer}).`
          : "✗ Evidencia (0/30): copia la línea exacta de las salidas que respalda la capa elegida (por ejemplo `allowed=10`, `GW 10.10.20.250`, `S 10.10.10.0/25` o `NXDOMAIN`).");
        const fixHits = layer && sigs[layer] ? sigs[layer].fixTerms.filter((t) => fixLow.includes(t)).length : 0;
        out.push(fix.length >= 12 && fixHits >= 1
          ? "✓ Corrección y verificación (25/25): propones el ajuste mínimo alineado con el fallo detectado."
          : "✗ Corrección y verificación (0/25): indica el cambio exacto (comando/valor) y cómo probar que no rompiste las demás VLAN o rutas.");
        return out;
      };
      const renderFb = (vid, lines) => {
        const box = els.article.querySelector(`[data-redes-ab-feedback="${vid}"]`);
        if (!box) return;
        box.textContent = "";
        const ul = document.createElement("ul");
        ul.style.cssText = "margin:0.25rem 0 0;padding-left:1.2rem;";
        lines.forEach((l) => {
          const li = document.createElement("li");
          li.textContent = l;
          ul.appendChild(li);
        });
        box.appendChild(ul);
      };
      const renderRev = (vid, rev) => {
        const box = els.article.querySelector(`[data-redes-ab-rev-out="${vid}"]`);
        if (!box) return;
        box.textContent = rev
          ? `✓ Devolución vinculada a Variante ${vid} · Revisor declarado: ${rev.reviewer} · ${rev.passed ? "Aprobado" : "Requiere ajustes"} — ${rev.notes}`
          : "";
      };
      const initState = readAb();
      (adv.certamenFinal?.variants || []).forEach((v) => {
        const r = initState[v.id];
        if (r?.lastFeedback?.length) renderFb(v.id, r.lastFeedback);
        if (r?.review) renderRev(v.id, r.review);
      });
      els.article.querySelectorAll("[data-redes-ab-field]").forEach((elField) => {
        const evName = elField.tagName === "SELECT" ? "change" : "input";
        elField.addEventListener(evName, () => {
          const [vid, field] = (elField.getAttribute("data-redes-ab-field") || "").split(":");
          if (vid && field) saveAb(vid, { [field]: elField.value });
        });
      });
      els.article.querySelectorAll("[data-redes-ab-eval]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const vid = btn.getAttribute("data-redes-ab-eval");
          if (!vid) return;
          const rec = readAb()[vid] || {};
          const lines = evalAb(vid, rec);
          saveAb(vid, { lastFeedback: lines });
          renderFb(vid, lines);
        });
      });
      els.article.querySelectorAll("[data-redes-ab-export]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const vid = btn.getAttribute("data-redes-ab-export");
          const out = els.article.querySelector(`[data-redes-ab-export-out="${vid}"]`);
          const v = (adv.certamenFinal?.variants || []).find((x) => x.id === vid);
          if (!vid || !out) return;
          out.hidden = false;
          out.value = JSON.stringify({
            schema: "pybook_redes_certamen_submission_v1",
            variantId: vid,
            task: v?.task || "",
            rubric: adv.certamenFinal?.rubric || "",
            submission: readAb()[vid] || {},
          }, null, 2);
        });
      });
      els.article.querySelectorAll("[data-redes-ab-rev-apply]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const vid = btn.getAttribute("data-redes-ab-rev-apply");
          const inp = els.article.querySelector(`[data-redes-ab-rev-in="${vid}"]`);
          const out = els.article.querySelector(`[data-redes-ab-rev-out="${vid}"]`);
          if (!vid || !inp || !out) return;
          let p;
          try { p = JSON.parse(inp.value); } catch { out.textContent = "✗ JSON inválido."; return; }
          if (!p || p.schema !== "pybook_redes_certamen_review_v1" || p.variantId !== vid || !String(p.reviewer || "").trim() || !String(p.notes || "").trim() || typeof p.passed !== "boolean") {
            out.textContent = `✗ Devolución rechazada: requiere schema=pybook_redes_certamen_review_v1, variantId="${vid}", reviewer, notes y passed (boolean).`;
            return;
          }
          const rev = { reviewer: String(p.reviewer).trim(), notes: String(p.notes).trim(), passed: p.passed, reviewedAt: new Date().toISOString() };
          saveAb(vid, { review: rev });
          renderRev(vid, rev);
        });
      });
    }
    setPrevNext({ id: GUIAS_INDEX_ID, title: "Guías y casos (19–52)" }, null);
    return title;
  }

  async function renderRedesRoute(chapterId, myToken) {
    const ctx = PyBook._ctx;
    if (!ctx) return false;
    clearActive();
    const { els, expandedNodes } = ctx;
    loadCss("css/redes.css");
    const isAdv = /^redes-(casos-mesa|ayuda-graduada|errores|integradores|integrador-m0[1-8]|certamen-diagnostico)$/.test(chapterId);
    const catalog = await ensureRedesCatalog();
    if (myToken !== undefined && myToken !== ctx.activeRenderToken) return false;

    ctx.currentChapterId = chapterId;
    document.body.dataset.course = "redes";
    expandedNodes.add("course-redes");

    let pageTitle = "Redes de computadoras";
    if (chapterId === "redes-practica-final") {
      const r = await fetch("redes/data/practica-final.json");
      if (!r.ok) throw new Error(`HTTP ${r.status} al cargar redes/data/practica-final.json`);
      const pf = await r.json();
      if (myToken !== undefined && myToken !== ctx.activeRenderToken) return false;
      const pfKey = "pybook_redes_practica_v1";
      const readPfState = () => {
        const raw = PyBook.storage?.get(pfKey, null);
        return raw && typeof raw === "object" && !Array.isArray(raw) ? raw : {};
      };
      const pfState = readPfState();
      const savePfField = (caseId, field, value) => {
        const cur = readPfState();
        cur[caseId] = cur[caseId] && typeof cur[caseId] === "object" ? cur[caseId] : {};
        cur[caseId][field] = value;
        PyBook.storage?.set(pfKey, cur);
      };
      const pfCases = Array.isArray(pf.cases) ? pf.cases : [];
      const countDelivered = (stObj) => pfCases.filter((c) => {
        const rec = stObj[c.id];
        return rec && ["symptom", "hypothesis", "evidence", "closure"].every((k) => String(rec[k] || "").trim().length > 0);
      }).length;
      const { html, raw } = ctx;
      const body = html`
        <header class="redes-hero">
          <p class="redes-eyebrow"><a href="#${WELCOME_ID}">Redes</a> · Módulo opcional final</p>
          <h1>${pf.title}</h1>
          <p class="redes-lead">${pf.note}</p>
          <p><strong>Estado de entregas:</strong> <span id="redes-pf-progress">${countDelivered(pfState)}/${pfCases.length} fichas con entrega completa</span> (pendiente de revisión humana; se guarda localmente).</p>
          ${Array.isArray(pf.references) && pf.references.length ? html`
            <p><strong>Fuentes de contraste:</strong> ${pf.references.map((ref, idx) => html`${idx ? " · " : ""}<a href="${ref.url}" target="_blank" rel="noopener noreferrer">${ref.label}</a>`)}</p>
          ` : ""}
        </header>
        <section class="redes-block" aria-label="Índice de 12 fichas">
          <h2>Índice de fichas (casa y negocios)</h2>
          <ol>${pfCases.map((c) => html`<li><a href="#${c.id}">${c.num ? `${c.num}. ` : ""}${c.title}</a> <em>(${c.level})</em></li>`)}</ol>
        </section>
        ${pfCases.map((c) => {
          const rec = pfState[c.id] || {};
          const done = ["symptom", "hypothesis", "evidence", "closure"].every((k) => String(rec[k] || "").trim().length > 0);
          return html`
          <section class="redes-block" id="${c.id}" data-redes-pf-case="${c.id}">
            <h2>${c.num ? `${c.num}. ` : ""}${c.title} · <em>${c.level}</em></h2>
            <p><strong data-redes-pf-status="${c.id}">${done ? (rec.selfEvaluated ? "Entrega guardada · autoevaluada con pauta (revisión humana pendiente)" : "Entrega guardada (pendiente de revisión humana)") : "Entrega pendiente"}</strong></p>
            ${c.problem ? html`<p><strong>Problema del cliente:</strong> ${c.problem}</p>` : ""}
            ${c.assumptions ? html`<p><strong>Supuestos:</strong> ${c.assumptions}</p>` : ""}
            <figure class="redes-fig"><img src="${c.figure}" alt="Esquema: ${c.title}" loading="lazy" /></figure>
            ${Array.isArray(c.equipment) && c.equipment.length ? html`
              <h3>Equipos y función</h3>
              <div class="redes-table-wrap" tabindex="0" role="region" aria-label="Equipos de ${c.title}">
                <table class="redes-table">
                  <thead><tr><th scope="col">Equipo</th><th scope="col">Tipo</th><th scope="col">Función</th></tr></thead>
                  <tbody>${c.equipment.map((row) => html`<tr><td>${row[0]}</td><td>${row[1]}</td><td>${row[2]}</td></tr>`)}</tbody>
                </table>
              </div>
            ` : ""}
            ${Array.isArray(c.ports) && c.ports.length ? html`
              <h3>Tabla de conexiones por puerto</h3>
              <div class="redes-table-wrap" tabindex="0" role="region" aria-label="Conexiones por puerto de ${c.title}">
                <table class="redes-table">
                  <thead><tr><th scope="col">Origen</th><th scope="col">Puerto</th><th scope="col">Destino</th><th scope="col">Puerto</th><th scope="col">Enlace</th></tr></thead>
                  <tbody>${c.ports.map((row) => html`<tr><td>${row[0]}</td><td><code>${row[1]}</code></td><td>${row[2]}</td><td><code>${row[3]}</code></td><td>${row[4]}</td></tr>`)}</tbody>
                </table>
              </div>
            ` : ""}
            ${Array.isArray(c.studentDecisions) && c.studentDecisions.length ? html`
              <h3>Decisiones antes de ver la solución</h3>
              <ol>${c.studentDecisions.map((d) => html`<li>${d}</li>`)}</ol>
            ` : ""}
            ${c.syntheticEvidence ? html`
              <h3>Evidencia sintética del entorno</h3>
              <pre class="redes-code" data-redes-pf-evidence="${c.id}" style="overflow-x:auto;">${c.syntheticEvidence}</pre>
            ` : ""}
            ${c.verifiableCheck ? html`
              <div class="redes-pf-check" data-redes-pf-check="${c.id}" style="display:grid;gap:0.45rem;margin:0.75rem 0;padding:0.8rem;border:1px solid var(--border);border-radius:8px;background:var(--code-card-bg);">
                <h3 style="margin:0;">Comprobación verificable (${c.verifiableCheck.category})</h3>
                <p style="margin:0;font-size:0.9rem;">${c.verifiableCheck.question}</p>
                <div style="display:grid;gap:0.4rem;">
                  ${(c.verifiableCheck.options || []).map((opt) => {
                    const picked = rec.checkChoice === opt.id;
                    return html`<button type="button" class="code-btn" data-redes-pf-opt="${c.id}:${opt.id}" aria-pressed="${picked ? "true" : "false"}" style="text-align:left;white-space:normal;padding:0.5rem 0.7rem;${picked ? (opt.ok ? "border-color:var(--viz-add);background:var(--viz-add-bg);" : "border-color:var(--viz-del);background:var(--viz-del-bg);") : ""}">${opt.text}</button>`;
                  })}
                </div>
                <p role="status" aria-live="polite" data-redes-pf-check-fb="${c.id}" style="margin:0;font-size:0.86rem;">${(() => {
                  const sel = (c.verifiableCheck.options || []).find((o) => o.id === rec.checkChoice);
                  if (!sel) return "Acepta soluciones equivalentes que cumplan las restricciones; distingue errores de máscara, gateway, ruta y lectura de evidencia.";
                  return sel.ok
                    ? `✓ ${sel.variant === "alternative" ? "Alternativa válida aceptada" : "Solución válida aceptada"}: ${sel.feedback}`
                    : `✗ [${sel.errorKind || "error"}] ${sel.feedback}`;
                })()}</p>
              </div>
            ` : ""}
            <div class="redes-pf-delivery" style="display:grid;gap:0.6rem;margin:0.85rem 0;padding:0.8rem;border:1px solid var(--border);border-radius:8px;background:var(--callout-bg);">
              <h3 style="margin:0;">Tu entrega de diagnóstico (antes de revelar la solución)</h3>
              <label style="display:flex;flex-direction:column;gap:0.25rem;font-weight:600;font-size:0.88rem;">
                Síntoma observado
                <textarea rows="2" data-redes-pf-field="${c.id}:symptom" style="width:100%;box-sizing:border-box;padding:0.45rem 0.6rem;border:1px solid var(--control-border);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;" placeholder="Qué falla o qué servicio queda afectado...">${String(rec.symptom || "")}</textarea>
              </label>
              <label style="display:flex;flex-direction:column;gap:0.25rem;font-weight:600;font-size:0.88rem;">
                Hipótesis inicial
                <textarea rows="2" data-redes-pf-field="${c.id}:hypothesis" style="width:100%;box-sizing:border-box;padding:0.45rem 0.6rem;border:1px solid var(--control-border);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;" placeholder="Qué causa probable y qué prueba discrimina...">${String(rec.hypothesis || "")}</textarea>
              </label>
              <label style="display:flex;flex-direction:column;gap:0.25rem;font-weight:600;font-size:0.88rem;">
                Lectura de evidencia y diseño/ajuste
                <textarea rows="2" data-redes-pf-field="${c.id}:evidence" style="width:100%;box-sizing:border-box;padding:0.45rem 0.6rem;border:1px solid var(--control-border);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;" placeholder="Puertos, VLAN, subred, PoE o salida verificada...">${String(rec.evidence || "")}</textarea>
              </label>
              <label style="display:flex;flex-direction:column;gap:0.25rem;font-weight:600;font-size:0.88rem;">
                Criterio de cierre y prueba de recuperación
                <textarea rows="2" data-redes-pf-field="${c.id}:closure" style="width:100%;box-sizing:border-box;padding:0.45rem 0.6rem;border:1px solid var(--control-border);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;" placeholder="Cómo confirmas que el servicio quedó operativo y recuperable...">${String(rec.closure || "")}</textarea>
              </label>
              <label style="display:flex;align-items:center;gap:0.45rem;font-size:0.84rem;font-weight:500;">
                <input type="checkbox" data-redes-pf-selfeval="${c.id}"${raw(rec.selfEvaluated ? " checked" : "")} />
                Autoevaluación realizada con la pauta publicada (NO equivale a revisión humana)
              </label>
              <details class="redes-details">
                <summary>Cargar devolución revisada de esta ficha (JSON · identidad declarada)</summary>
                <textarea rows="2" data-redes-pf-rev-in="${c.id}" style="width:100%;box-sizing:border-box;margin-top:0.4rem;padding:0.4rem 0.6rem;border:1px solid var(--control-border);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;" placeholder='{"schema":"pybook_redes_pf_review_v1","caseId":"${c.id}","reviewer":"Nombre","passed":true,"notes":"Observaciones"}'></textarea>
                <button type="button" class="code-btn" data-redes-pf-rev-apply="${c.id}" style="margin-top:0.35rem;">Aplicar devolución revisada</button>
                <div role="status" aria-live="polite" data-redes-pf-rev-out="${c.id}" style="margin-top:0.3rem;font-size:0.84rem;">${rec.review ? `✓ Devolución vinculada a ${c.id} · Revisor declarado: ${rec.review.reviewer} · ${rec.review.passed ? "Aprobado" : "Requiere ajustes"} — ${rec.review.notes}` : ""}</div>
              </details>
            </div>
            <details class="redes-details">
              <summary>Ver diseño resuelto, verificación, falla inducida y alternativa</summary>
              ${c.design ? html`<p><strong>Diseño y cálculos:</strong> ${c.design}</p>` : ""}
              ${c.verification ? html`<p><strong>Verificación:</strong> ${c.verification}</p>` : ""}
              ${c.inducedFault ? html`<p><strong>Falla inducida:</strong> ${c.inducedFault}</p>` : ""}
              <p><strong>Pauta de evaluación:</strong> ${c.rubric}</p>
              ${c.alternative ? html`<p><strong>Caso alternativo (cambio de restricción):</strong> ${c.alternative}</p>` : ""}
            </details>
          </section>
        `;
        })}
        ${pf.integrativeEval ? html`
          <section class="redes-block" id="redes-practica-integradora">
            <h2>${pf.integrativeEval.title}</h2>
            <figure class="redes-fig"><img src="${pf.integrativeEval.figure}" alt="${pf.integrativeEval.title}" loading="lazy" /></figure>
            <p>${pf.integrativeEval.scenario}</p>
            <ol>${(pf.integrativeEval.tasks || []).map((t) => html`<li>${t}</li>`)}</ol>
            <details class="redes-details"><summary>Ver pauta de la evaluación integradora</summary><p>${pf.integrativeEval.solution}</p></details>
          </section>
        ` : ""}
      `;
      PyBook.setSafeHtml(els.article, html`<div class="redes-shell">${body}</div>`);
      const progSpan = els.article.querySelector("#redes-pf-progress");
      const pfById = new Map(pfCases.map((item) => [item.id, item]));
      const refreshStatus = (caseId) => {
        const cur = readPfState();
        const rec = cur[caseId] || {};
        const done = ["symptom", "hypothesis", "evidence", "closure"].every((k) => String(rec[k] || "").trim().length > 0);
        const statusEl = els.article.querySelector(`[data-redes-pf-status="${caseId}"]`);
        if (statusEl) {
          statusEl.textContent = done
            ? (rec.selfEvaluated ? "Entrega guardada · autoevaluada con pauta (revisión humana pendiente)" : "Entrega guardada (pendiente de revisión humana)")
            : "Entrega pendiente";
        }
        if (progSpan) progSpan.textContent = `${countDelivered(cur)}/${pfCases.length} fichas con entrega completa`;
      };
      els.article.querySelectorAll("[data-redes-pf-field]").forEach((ta) => {
        ta.addEventListener("input", () => {
          const [caseId, field] = (ta.getAttribute("data-redes-pf-field") || "").split(":");
          if (!caseId || !field) return;
          savePfField(caseId, field, ta.value);
          refreshStatus(caseId);
        });
      });
      els.article.querySelectorAll("[data-redes-pf-selfeval]").forEach((cb) => {
        cb.addEventListener("change", () => {
          const caseId = cb.getAttribute("data-redes-pf-selfeval");
          if (!caseId) return;
          savePfField(caseId, "selfEvaluated", Boolean(cb.checked));
          refreshStatus(caseId);
        });
      });
      els.article.querySelectorAll("[data-redes-pf-rev-apply]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const caseId = btn.getAttribute("data-redes-pf-rev-apply");
          const inp = els.article.querySelector(`[data-redes-pf-rev-in="${caseId}"]`);
          const out = els.article.querySelector(`[data-redes-pf-rev-out="${caseId}"]`);
          if (!caseId || !inp || !out) return;
          let p;
          try { p = JSON.parse(inp.value); } catch { out.textContent = "✗ JSON inválido."; return; }
          if (!p || p.schema !== "pybook_redes_pf_review_v1" || p.caseId !== caseId || !String(p.reviewer || "").trim() || !String(p.notes || "").trim() || typeof p.passed !== "boolean") {
            out.textContent = `✗ Devolución rechazada: requiere schema=pybook_redes_pf_review_v1, caseId="${caseId}", reviewer, notes y passed (boolean).`;
            return;
          }
          const rev = { reviewer: String(p.reviewer).trim(), notes: String(p.notes).trim(), passed: p.passed, reviewedAt: new Date().toISOString() };
          savePfField(caseId, "review", rev);
          out.textContent = `✓ Devolución vinculada a ${caseId} · Revisor declarado: ${rev.reviewer} · ${rev.passed ? "Aprobado" : "Requiere ajustes"} — ${rev.notes}`;
        });
      });
      els.article.querySelectorAll("[data-redes-pf-opt]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const [caseId, optId] = (btn.getAttribute("data-redes-pf-opt") || "").split(":");
          const item = pfById.get(caseId);
          const sel = (item?.verifiableCheck?.options || []).find((o) => o.id === optId);
          if (!caseId || !sel) return;
          savePfField(caseId, "checkChoice", optId);
          savePfField(caseId, "checkOk", Boolean(sel.ok));
          els.article.querySelectorAll(`[data-redes-pf-check="${caseId}"] [data-redes-pf-opt]`).forEach((b) => {
            const isThis = b.getAttribute("data-redes-pf-opt") === `${caseId}:${optId}`;
            b.setAttribute("aria-pressed", isThis ? "true" : "false");
            b.style.borderColor = "";
            b.style.background = "";
            if (isThis) {
              b.style.borderColor = sel.ok ? "var(--viz-add)" : "var(--viz-del)";
              b.style.background = sel.ok ? "var(--viz-add-bg)" : "var(--viz-del-bg)";
            }
          });
          const fbEl = els.article.querySelector(`[data-redes-pf-check-fb="${caseId}"]`);
          if (fbEl) {
            fbEl.textContent = sel.ok
              ? `✓ ${sel.variant === "alternative" ? "Alternativa válida aceptada" : "Solución válida aceptada"}: ${sel.feedback}`
              : `✗ [${sel.errorKind || "error"}] ${sel.feedback}`;
          }
        });
      });
      setPrevNext({ id: GUIAS_INDEX_ID, title: "Guías y casos (19–52)" }, null);
      pageTitle = pf.title || "Redes en la práctica";
    } else if (chapterId === GUIAS_INDEX_ID || /^redes-guia-\d+$/.test(chapterId) || isAdv) {
      const [guias, adv] = await Promise.all([ensureGuias(), ensureGuiasAdv()]);
      if (myToken !== undefined && myToken !== ctx.activeRenderToken) return false;
      if (isAdv) pageTitle = renderAdvSection(chapterId, adv);
      else if (chapterId === GUIAS_INDEX_ID) pageTitle = renderGuiasIndex(guias);
      else {
        const guia = guias.find((g) => g.id === chapterId);
        pageTitle = guia ? renderGuiaDetail(guias, guia) : renderGuiasIndex(guias);
      }
    } else if (chapterId === WELCOME_ID) {
      pageTitle = renderWelcome(catalog);
    } else if (chapterId === FREE_LAB_ID) {
      pageTitle = renderRetiredSimulator(catalog, chapterId, null);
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
          pageTitle = renderRetiredSimulator(catalog, chapterId, entry.mod);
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
      const targetEl = /^redes-integrador-m0[1-8]$/.test(chapterId) ? els.article?.querySelector(`#${chapterId}`) : null;
      if (targetEl) {
        targetEl.setAttribute("tabindex", "-1");
        targetEl.scrollIntoView({ behavior: "smooth", block: "start" });
        targetEl.focus({ preventScroll: true });
      } else {
        const h1 = els.article?.querySelector("h1");
        if (h1) { h1.setAttribute("tabindex", "-1"); h1.focus({ preventScroll: true }); }
      }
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
