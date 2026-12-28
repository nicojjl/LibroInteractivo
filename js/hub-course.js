/* Motor diferido compartido para:
 *   - linux (Linux y operación de servicios)
 *   - elec  (Electrónica digital)
 *   - mat   (Matemática aplicada)
 * Reutiliza componentes, variables de tema y almacenamiento aislado pybook_<id>_progress_v1.
 */
(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const COURSE_NAMES = {
    linux: "Linux y operación de servicios",
    elec: "Electrónica digital",
    mat: "Matemática aplicada",
  };
  const modCache = new Map();
  const examCache = new Map();

  const pKey = (c) => `pybook_${c}_progress_v1`;
  const sKey = (c) => `pybook_${c}_state_v1`;
  const getDone = (c) => { const r = PyBook.storage?.get(pKey(c), []); return new Set(Array.isArray(r) ? r : []); };
  const saveDone = (c, s) => PyBook.storage?.set(pKey(c), [...s]);
  const getState = (c) => { const r = PyBook.storage?.get(sKey(c), null); return r && typeof r === "object" && !Array.isArray(r) ? r : { exams: {} }; };
  const saveState = (c, s) => PyBook.storage?.set(sKey(c), s);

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

  function renderOutline(course, catalog) {
    const { html, raw } = PyBook;
    if (!catalog?.modules) return raw("");
    const done = getDone(course), cur = PyBook._ctx?.currentChapterId, st = getState(course);
    const wId = catalog.welcomeId, fId = catalog.finalExamId;
    const w = html`<li class="nav-chapter-row ${cur === wId ? "active" : ""}"><div class="nav-row"><a href="#${wId}" class="nav-label" data-id="${wId}">Inicio · ${catalog.shortTitle || COURSE_NAMES[course]}</a></div></li>`;
    const mods = catalog.modules.map((m) => {
      const ls = m.lessons.map((l) => html`<li class="nav-chapter-row ${cur === l.id ? "active" : ""} ${done.has(l.id) ? "done" : ""}"><div class="nav-row"><a href="#${l.id}" class="nav-label" data-id="${l.id}">${l.code} · ${l.title}</a></div></li>`);
      const passed = st.exams?.[m.examId]?.passed;
      const ex = m.examId ? html`<li class="nav-chapter-row ${cur === m.examId ? "active" : ""} ${passed ? "done" : ""}"><div class="nav-row"><a href="#${m.examId}" class="nav-label" data-id="${m.examId}">Examen ${m.code}${passed ? " ✓" : ""}</a></div></li>` : "";
      return html`<li class="nav-group is-expanded" data-node-id="${course}-group-${m.id}"><div class="nav-row is-module"><span class="nav-label"><strong>${m.code} · ${m.title}</strong></span></div><ul class="nav-list nav-children">${ls}${ex}</ul></li>`;
    });
    const fin = fId ? html`<li class="nav-chapter-row ${cur === fId ? "active" : ""} ${st.exams?.[fId]?.passed ? "done" : ""}"><div class="nav-row"><a href="#${fId}" class="nav-label" data-id="${fId}">Certamen final</a></div></li>` : "";
    return html`${w}${mods}${fin}`;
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

  function renderSamplingSvg() {
    const { html } = PyBook;
    const box = el("div", { class: "hub-widget", "data-hub-widget": "sampling-svg" });
    box.appendChild(el("h3", { style: "margin:0;", text: "Señal continua vs muestreo (2 ciclos de seno)" }));
    const slider = el("input", { type: "range", min: "4", max: "24", step: "1", value: "12", "aria-label": "Cantidad de muestras en 2 ciclos" });
    const lbl = el("span", { class: "hub-pill" });
    const fig = el("figure", { class: "hub-figure" });
    function draw() {
      const k = Number(slider.value);
      lbl.textContent = `${k} muestras (${(k / 2).toFixed(1)} por ciclo)`;
      let cont = "";
      for (let i = 0; i <= 120; i++) {
        const x = 20 + (i / 120) * 500;
        const y = 70 - Math.sin((i / 120) * Math.PI * 4) * 50;
        cont += `${i === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)} `;
      }
      const pts = [];
      let poly = "";
      for (let j = 0; j < k; j++) {
        const t = j / k;
        const x = 20 + t * 500;
        const y = 70 - Math.sin(t * Math.PI * 4) * 50;
        pts.push(html`<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="4.5" fill="var(--accent)"/>`);
        poly += `${j === 0 ? "M" : "L"}${x.toFixed(1)} ${y.toFixed(1)} `;
      }
      const alias = k <= 4 ? " · Riesgo severo de aliasing (< 2 muestras/ciclo)" : k < 8 ? " · Muestreo escaso" : " · Forma recuperable";
      PyBook.setSafeHtml(fig, html`<svg viewBox="0 0 540 140" role="img" aria-label="Comparación entre onda sinusoidal continua y ${k} muestras discretas"><line x1="20" y1="70" x2="520" y2="70" stroke="var(--border)" stroke-width="1"/><path d="${cont}" fill="none" stroke="var(--fg-muted)" stroke-width="1.6" stroke-dasharray="4 3"/><path d="${poly}" fill="none" stroke="var(--accent)" stroke-width="2"/>${pts}</svg><figcaption>Onda discontinua: señal real. Puntos/trazo sólido: reconstrucción lineal con ${k} muestras${alias}.</figcaption>`);
    }
    slider.addEventListener("input", draw);
    box.append(el("div", { class: "hub-row" }, [slider, lbl]), fig);
    draw();
    return box;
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
        catalog.finalExamId ? el("a", { href: `#${catalog.finalExamId}`, class: "hub-btn", text: "Certamen final" }) : null,
      ]),
      el("div", { class: "hub-row", style: "margin-top:0.75rem;" }, [el("span", { class: "hub-pill", text: `${count}/${lessons.length} clases completadas` })]),
    ]));
    const grid = el("div", { class: "hub-grid" });
    for (const m of catalog.modules) {
      grid.appendChild(el("article", { class: "hub-card" }, [
        el("h3", { text: `${m.code} · ${m.title}` }),
        el("p", { text: m.summary }),
        el("div", { class: "hub-row" }, [el("span", { class: "hub-pill", text: st.exams?.[m.examId]?.passed ? "Examen ✓" : `${m.lessons.filter((l) => done.has(l.id)).length}/${m.lessons.length} clases` })]),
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
      if (sec.widget === "sampling-svg") sEl.appendChild(renderSamplingSvg());
      shell.appendChild(sEl);
    }
    if (lesson.quiz?.length) {
      const qSec = el("section", { class: "hub-sec" }, [el("h2", { text: "Práctica y comprobación" })]);
      lesson.quiz.forEach((q, qi) => {
        const card = el("div", { class: "hub-quiz" });
        card.appendChild(el("p", { style: "margin:0;font-weight:600;", text: `${qi + 1}. ${q.prompt}` }));
        if (q.hint) card.appendChild(el("details", { class: "hub-details" }, [el("summary", { text: "Ver pista" }), el("p", { style: "margin:0.35rem 0 0;", text: q.hint })]));
        const opts = el("div", { class: "hub-opts" }), fb = el("div", { class: "hub-fb", hidden: true });
        q.options.forEach((opt) => {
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
  }

  async function renderExam(article, course, id) {
    const data = await ensureExams(course);
    const exam = data.exams.find((e) => e.id === id);
    if (!exam) { article.textContent = "Examen no encontrado."; return; }
    const st = getState(course), pill = el("span", { class: "hub-pill", text: st.exams?.[id]?.passed ? "Aprobado ✓" : "Pendiente" });
    const shell = el("div", { class: "hub-shell" });
    shell.appendChild(el("section", { class: "hub-hero" }, [
      el("p", { class: "hub-kicker", text: exam.isFinal ? "Certamen final" : `Examen ${exam.moduleCode}` }),
      el("h1", { text: exam.title }), el("p", { text: exam.description }),
      el("div", { class: "hub-row" }, [pill]),
    ]));
    const chosen = {};
    exam.questions.forEach((q, qi) => {
      const card = el("div", { class: "hub-quiz" });
      card.appendChild(el("p", { style: "margin:0;font-weight:600;", text: `${qi + 1}. ${q.prompt}` }));
      const opts = el("div", { class: "hub-opts" }), fb = el("div", { class: "hub-fb", hidden: true });
      q.options.forEach((opt) => {
        const btn = el("button", { type: "button", class: "hub-opt", text: opt.text, onclick: () => {
          chosen[qi] = opt.id;
          opts.querySelectorAll(".hub-opt").forEach((b) => b.classList.remove("is-correct", "is-wrong"));
          const ok = opt.id === q.answer;
          btn.classList.add(ok ? "is-correct" : "is-wrong");
          fb.hidden = false; fb.textContent = `${ok ? "✓ Correcto. " : "✗ Revisa esto. "}${opt.feedback || ""}`;
        }});
        opts.appendChild(btn);
      });
      card.append(opts, fb); shell.appendChild(card);
    });
    if (exam.rubricNote) shell.appendChild(el("details", { class: "hub-card hub-details" }, [el("summary", { text: "Pauta y justificación esperada" }), el("p", { style: "margin:0.35rem 0 0;", text: exam.rubricNote })]));
    shell.appendChild(el("div", { class: "hub-row" }, [el("button", { type: "button", class: "hub-btn hub-btn-primary", text: "Registrar resultado", onclick: () => {
      const hits = exam.questions.filter((q, qi) => chosen[qi] === q.answer).length;
      const passed = hits === exam.questions.length;
      const cur = getState(course); cur.exams = cur.exams || {}; cur.exams[id] = { passed, hits, total: exam.questions.length }; saveState(course, cur);
      pill.textContent = passed ? `Aprobado ✓ (${hits}/${exam.questions.length})` : `${hits}/${exam.questions.length}`;
      PyBook.nav?.renderSidebar?.();
    }})]));
    article.textContent = ""; article.appendChild(shell);
  }

  async function renderHubRoute(id, token) {
    const m = /^(linux|elec|mat)-/.exec(id || "");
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
    const m = /^(linux|elec|mat)-m\d+-l\d+$/.exec(id);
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
  PyBook._renderElecOutline = (cat) => renderOutline("elec", cat);
  PyBook._renderMatOutline = (cat) => renderOutline("mat", cat);
})();
