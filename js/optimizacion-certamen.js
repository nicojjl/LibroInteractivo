(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});

  function ensureCertamenData() {
    const ctx = PyBook._ctx;
    if (!ctx) return Promise.resolve(null);
    if (ctx.optCertamenData) return Promise.resolve(ctx.optCertamenData);
    if (ctx.optCertamenPromise) return ctx.optCertamenPromise;
    ctx.optCertamenPromise = fetch("optimizacion/data/certamen-final.json")
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((data) => {
        ctx.optCertamenData = data || { schemaVersion: "1.0.0", duracionMin: 90, versions: {} };
        return ctx.optCertamenData;
      });
    return ctx.optCertamenPromise;
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function parseDraft(str) {
    try {
      const obj = JSON.parse(str || "{}");
      return obj && typeof obj === "object" ? obj : { choice: "", why: "" };
    } catch {
      return { choice: "", why: "" };
    }
  }

  function gradeProblem(prob, draft) {
    const op = (prob.opciones || []).find((o) => o.id === draft.choice);
    const decisionMax = Math.round(prob.puntaje * 0.7);
    const whyMax = prob.puntaje - decisionMax;
    const decisionPts = op ? Math.round(decisionMax * Number(op.credito || 0)) : 0;
    const validation = PyBook.optValidator?.evaluateOpenJustification(prob, draft.why);
    return {
      earned: decisionPts,
      max: decisionMax,
      feedback: op?.feedback || "No seleccionaste una decisión.",
      validation,
    };
  }

  async function renderCertamenFinal(catalog) {
    const ctx = PyBook._ctx;
    const { els, html, activeRenderToken } = ctx;
    if (typeof PyBook.ensureCertamen === "function" && !PyBook.certamenSession) {
      await PyBook.ensureCertamen();
    }
    const data = await ensureCertamenData();
    if (activeRenderToken !== ctx.activeRenderToken) return;
    let activeVersion = "A";
    let selectedMode = "desarrollo";
    let reviewAttemptId = null;
    let timerId = null;
    const reviewKey = PyBook.storage.KEYS.OPT_SELF_REVIEW.key;

    function buildExamObj(ver) {
      const v = data.versions?.[ver] || data.versions?.A || { problemas: [] };
      return {
        duracion: data.duracionMin || 90,
        revision: ver === "B" ? 2 : 1,
        problemas: (v.problemas || []).map((p) => ({
          ...p,
          codigoInicial: JSON.stringify({ version: ver, mode: selectedMode, choice: "", parts: [], why: "" }),
        })),
      };
    }

    const optStorage = {
      KEYS: { CERTAMEN_ATTEMPTS: { key: "pybook_opt_certamen_v1" } },
      get(key, fallback) {
        try {
          const raw = localStorage.getItem(key);
          return raw ? JSON.parse(raw) : fallback;
        } catch {
          return fallback;
        }
      },
      set(key, val) {
        try {
          localStorage.setItem(key, JSON.stringify(val));
          return true;
        } catch {
          return false;
        }
      },
    };

    function getSession(ver) {
      const exam = buildExamObj(ver);
      return {
        exam,
        session: PyBook.certamenSession.createSession({
          storage: optStorage,
          moduleId: "opt-certamen-final",
          exam,
        }),
      };
    }

    function clearTimer() {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
    }

    function draw(focusTarget) {
      clearTimer();
      const { session } = getSession(activeVersion);
      const attempts = session.attempts();
      const activeAttempt = attempts.find((a) => a.estado === "en_curso") || null;
      const shownAttempt = reviewAttemptId
        ? attempts.find((a) => a.id === reviewAttemptId) || activeAttempt
        : activeAttempt || attempts[attempts.length - 1] || null;

      const effectiveVer = shownAttempt?.revision === 2 ? "B" : shownAttempt?.revision === 1 ? "A" : activeVersion;
      const verData = data.versions?.[effectiveVer] || data.versions?.A || { problemas: [] };
      const problems = verData.problemas || [];
      const mode = shownAttempt ? parseDraft(shownAttempt.codigos?.[0]).mode || "rapida" : selectedMode;
      const isRunning = Boolean(shownAttempt && shownAttempt.estado === "en_curso");
      const isReviewed = Boolean(shownAttempt && shownAttempt.estado === "entregado");
      const review = isReviewed ? (PyBook.storage.get(reviewKey, {})[shownAttempt.id] || {}) : {};

      const remainingSec = isRunning
        ? PyBook.certamenSession.remaining(shownAttempt, Date.now())
        : 0;

      PyBook.setSafeHtml(
        els.article,
        html`
          <article class="opt-lesson-shell opt-template-control" data-opt-certamen-final>
            <nav class="opt-breadcrumb" aria-label="Ruta del simulacro">
              <a href="#${catalog.welcomeId || "optimizacion-bienvenida"}">Optimización</a>
              <span aria-hidden="true">/</span>
              <span>Certamen final integrador</span>
            </nav>

            <header class="opt-lesson-header">
              <div class="opt-lesson-badges">
                <span class="opt-badge opt-badge-prep">Práctica del curso (no calificatoria)</span>
                <span class="opt-tag">Simulacro 90 min</span>
                <span class="opt-tag">Forma ${effectiveVer}</span>
              </div>
              <h1 tabindex="-1">${data.title}</h1>
              <p class="opt-lead">${data.practiceNotice}</p>
              ${shownAttempt ? html`<p>Modalidad del intento · ${mode === "desarrollo" ? "Desarrollo" : "Práctica rápida"}</p>` : ""}
            </header>

            <section class="opt-meta-grid">
              <div class="opt-meta-card">
                <h2>Desglose de tiempo (90 min)</h2>
                <ul>
                  ${(data.timeBreakdown || []).map(
                    (t) => html`<li><strong>${t.apartado}</strong>: ${t.minutos} min · ${t.puntaje} pts</li>`
                  )}
                </ul>
              </div>
              <div class="opt-meta-card">
                <h2>Control del simulacro (${attempts.length}/3 intentos)</h2>
                <div class="opt-cf-controls">
                  ${!activeAttempt
                    ? html`
                        <div class="opt-guided-actions" role="group" aria-label="Modalidad">
                          <span class="opt-cf-label">Modo:</span>
                          <button type="button" class="code-btn" data-cf-mode="desarrollo" aria-pressed="${String(selectedMode === "desarrollo")}">Desarrollo</button>
                          <button type="button" class="code-btn" data-cf-mode="rapida" aria-pressed="${String(selectedMode === "rapida")}">Práctica rápida</button>
                        </div>
                        <div class="opt-guided-actions" role="group" aria-label="Forma del simulacro">
                          <span class="opt-cf-label">Forma:</span>
                          <button type="button" class="code-btn ${activeVersion === "A" ? "opt-primary-btn" : ""}" data-cf-ver="A" aria-pressed="${activeVersion === "A"}">Forma A</button>
                          <button type="button" class="code-btn ${activeVersion === "B" ? "opt-primary-btn" : ""}" data-cf-ver="B" aria-pressed="${activeVersion === "B"}">Forma B</button>
                        </div>
                      `
                    : ""}
                  <button type="button" class="code-btn opt-primary-btn" id="opt-cf-start-btn" ${attempts.length >= 3 && !activeAttempt ? "disabled" : ""}>
                    ${activeAttempt ? "Reanudar simulacro en curso" : "Iniciar simulacro (90 min)"}
                  </button>
                </div>
                ${isRunning
                  ? html`<p class="opt-prep-meta-note">Tiempo restante: <strong id="opt-cf-timer" role="timer" aria-label="Tiempo restante" aria-live="off" tabindex="-1">${formatMMSS(remainingSec)}</strong></p>`
                  : ""}
                ${attempts.length
                  ? html`
                      <ul class="opt-eval-list">
                        ${attempts.map(
                          (att, i) => html`
                            <li>
                              <button type="button" class="code-btn" data-cf-open-att="${att.id}">
                                Intento ${i + 1} (Forma ${att.revision === 2 ? "B" : "A"}) · ${att.estado === "entregado" ? "Entregado" : "En curso"}
                              </button>
                            </li>
                          `
                        )}
                      </ul>
                    `
                  : ""}
              </div>
            </section>

            ${shownAttempt
              ? html`
                  <section class="opt-lesson-section" aria-label="Problemas del simulacro">
                    ${problems.map((p, idx) => {
                      const draft = parseDraft(shownAttempt.codigos?.[idx]);
                      const graded = isReviewed ? gradeProblem(p, draft) : null;
                      return html`
                        <article class="opt-prep-ex-card" data-cf-prob="${p.id}">
                          <header class="opt-prep-ex-header">
                            <div class="opt-lesson-badges">
                              <span class="opt-badge opt-badge-official">${p.id}</span>
                              <span class="opt-tag">${p.tiempoMin} min</span>
                              <span class="opt-tag">${p.dificultad}</span>
                              <span class="opt-tag">${p.puntaje} pts</span>
                            </div>
                            <h3>${p.titulo}</h3>
                          </header>
                          <p class="opt-prep-statement">${p.enunciado}</p>

                          ${mode === "desarrollo" ? html`
                            ${(p.rubricaApartados || []).slice(0, -1).map((criterion, part) => html`
                              <label class="opt-solver-editor-label">${criterion.nombre} · ${criterion.puntos} pts
                                <textarea class="opt-solver-textarea" rows="5" data-cf-part="${idx}:${part}"
                                  ${isReviewed ? "readonly" : ""}>${draft.parts?.[part] || ""}</textarea>
                              </label>`)}
                          ` : html`<fieldset class="opt-prep-fieldset" ${isReviewed ? "disabled" : ""}>
                            <legend class="sr-only">Decisión para ${p.id}</legend>
                            ${(p.opciones || []).map(
                              (op) => html`
                                <label class="opt-prep-option">
                                  <input type="radio" name="cf-choice-${idx}" value="${op.id}" ${draft.choice === op.id ? "checked" : ""} />
                                  <span><strong>${op.id.toUpperCase()})</strong> ${op.texto}</span>
                                </label>
                              `
                            )}
                          </fieldset>`}

                          <label class="opt-solver-editor-label">
                            ${mode === "desarrollo" ? (p.rubricaApartados || []).at(-1)?.nombre || "Justificación" : "Explica tu decisión (por qué)"}
                            <textarea class="opt-solver-textarea" rows="3" data-cf-why="${idx}" placeholder="Justifica supuestos, ecuaciones, método o límites..." ${isReviewed ? "readonly" : ""}>${draft.why || ""}</textarea>
                          </label>

                          <details class="opt-ctrl-rubric">
                            <summary>Rúbrica por apartado (${p.puntaje} pts)</summary>
                            <ul>
                              ${(p.rubricaApartados || []).map(
                                (r) => html`<li><strong>${r.nombre} (${r.puntos} pts):</strong> ${r.criterio}</li>`
                              )}
                            </ul>
                          </details>

                          ${isReviewed && graded
                            ? html`
                                ${mode === "rapida" ? html`<div class="opt-prep-feedback ${graded.earned === graded.max ? "is-ok" : "is-warn"}">
                                  <p><strong>Alternativa elegida</strong> ${graded.feedback}</p>
                                </div>` : ""}
                                <div class="opt-prep-solution" data-cf-sol>
                                  <p><strong>Solución desarrollada:</strong> ${p.solucionDesarrollada}</p>
                                  ${mode === "desarrollo" ? html`<fieldset>
                                    <legend>Autoevaluación por apartado</legend>
                                    ${(p.rubricaApartados || []).map((criterion, part) => {
                                      const available = (part === p.rubricaApartados.length - 1 ? draft.why : draft.parts?.[part])?.trim();
                                      const saved = review[`calibracion:${p.id}`]?.[part];
                                      return html`<details data-cf-calibration="${p.id}:${part}">
                                        <summary>${criterion.nombre} · ${criterion.puntos} puntos</summary>
                                        <p>Tu respuesta · ${available || "Sin respuesta"}</p>
                                        <dl>${criterion.anclas.map(({ porcentaje, respuesta }) => html`
                                          <dt>${porcentaje}%</dt><dd>${respuesta}</dd>`)}</dl>
                                        <label class="opt-prep-option">
                                          <input type="checkbox" data-cf-compare ${saved?.compared ? "checked" : ""} ${available ? "" : "disabled"}>
                                          Comparé mi respuesta con las tres anclas.
                                        </label>
                                        <fieldset data-cf-checklist ${saved?.compared && available ? "" : "disabled"}>
                                          <legend>Marca la evidencia que aparece en tu respuesta</legend>
                                          ${criterion.criteriosBinarios.map((criterion, index) => html`<label class="opt-prep-option">
                                            <input type="checkbox" data-cf-criterion value="${index}" ${saved?.criteria?.includes(index) ? "checked" : ""}>
                                            ${criterion}
                                          </label>`)}
                                        </fieldset>
                                      </details>`;
                                    })}
                                  </fieldset>` : ""}
                                  <p>${graded.validation?.reason || "Compara tu justificación con la pauta."}</p>
                                  <fieldset ${graded.validation?.accepted === false ? "disabled" : ""}>
                                    <legend>Afirmaciones presentes en mi justificación</legend>
                                    ${(p.autoevaluacion?.afirmaciones || []).map((statement, i) => html`
                                      <label class="opt-prep-option"><input type="checkbox" data-cf-review="${p.id}" value="${i}"
                                        ${review[p.id]?.includes(i) ? "checked" : ""}> ${statement}</label>
                                    `)}
                                  </fieldset>
                                  <details><summary>Errores que debo evitar</summary>
                                    <ul>${(p.autoevaluacion?.errores || []).map((error) => html`<li>${error}</li>`)}</ul>
                                  </details>
                                </div>
                              `
                            : html`<div class="opt-prep-solution" data-cf-sol hidden></div>`}
                        </article>
                      `;
                    })}
                  </section>

                  ${isRunning
                    ? html`
                        <div class="opt-guided-actions">
                          <button type="button" class="code-btn" id="opt-cf-save-btn">Guardar borrador</button>
                          <button type="button" class="code-btn opt-primary-btn" id="opt-cf-submit-btn">Entregar y revisar simulacro</button>
                        </div>
                      `
                    : html`
                        <div class="opt-prep-feedback is-ok">
                          <p><strong>Resultado de revisión (${verData.label})</strong> · Compara tu justificación con cada pauta.</p>
                          <p><a href="#opt-caso-telematico">Practicar el memo del caso integrador telemático</a></p>
                          ${mode === "desarrollo" ? html`<div data-cf-report aria-live="polite"></div>` : ""}
                        </div>
                      `}
                `
              : ""}
          </article>
        `
      );

      if (focusTarget) els.article.querySelector(focusTarget)?.focus();

      els.article.querySelectorAll("[data-cf-ver]").forEach((b) => {
        b.addEventListener("click", () => {
          activeVersion = b.getAttribute("data-cf-ver") || "A";
          draw(`[data-cf-ver="${activeVersion}"]`);
        });
      });

      els.article.querySelectorAll("[data-cf-mode]").forEach((button) => {
        button.addEventListener("click", () => {
          selectedMode = button.dataset.cfMode;
          draw(`[data-cf-mode="${selectedMode}"]`);
        });
      });

      els.article.querySelector("#opt-cf-start-btn")?.addEventListener("click", () => {
        const att = session.start();
        reviewAttemptId = att.id;
        draw("#opt-cf-timer");
      });

      els.article.querySelectorAll("[data-cf-open-att]").forEach((b) => {
        b.addEventListener("click", () => {
          reviewAttemptId = b.getAttribute("data-cf-open-att");
          draw("h1");
        });
      });

      els.article.querySelectorAll("[data-cf-review]").forEach((input) => {
        input.addEventListener("change", () => {
          const problem = input.dataset.cfReview;
          const selected = [...els.article.querySelectorAll(`[data-cf-review="${problem}"]:checked`)]
            .map((control) => Number(control.value));
          const saved = PyBook.storage.get(reviewKey, {});
          const record = { ...saved[shownAttempt.id], [problem]: selected };
          PyBook.storage.set(reviewKey, { ...saved, [shownAttempt.id]: record });
        });
      });

      function collectCodes() {
        return problems.map((_, idx) => {
          const checked = els.article.querySelector(`input[name="cf-choice-${idx}"]:checked`);
          const whyEl = els.article.querySelector(`[data-cf-why="${idx}"]`);
          return JSON.stringify({
            version: effectiveVer,
            mode,
            parts: [...els.article.querySelectorAll(`[data-cf-part^="${idx}:"]`)].map((part) => part.value),
            choice: checked?.value || "",
            why: whyEl?.value || "",
          });
        });
      }

      els.article.querySelector("#opt-cf-save-btn")?.addEventListener("click", () => {
        if (!shownAttempt) return;
        session.save(shownAttempt.id, collectCodes());
        PyBook.announce("Borrador del simulacro guardado");
      });

      function submit() {
        if (!shownAttempt) return;
        const frozen = session.freeze(shownAttempt.id, collectCodes());
        const scores = problems.map((p, idx) => mode === "rapida" ? gradeProblem(p, parseDraft(frozen.codigos[idx])).earned : 0);
        session.recordGrade(shownAttempt.id, scores);
        reviewAttemptId = shownAttempt.id;
        draw("h1");
        PyBook.announce("Simulacro entregado y listo para revisión");
      }

      els.article.querySelector("#opt-cf-submit-btn")?.addEventListener("click", submit);
      if (isRunning) {
        els.article.querySelectorAll("[data-cf-why], [data-cf-part], input[name^='cf-choice-']").forEach((field) =>
          field.addEventListener("input", () => session.save(shownAttempt.id, collectCodes())));
      }
      if (isReviewed && mode === "desarrollo") {
        const report = els.article.querySelector("[data-cf-report]");
        function showReport(scores) {
          if (!report) return;
          const skills = new Map();
          let total = 0, marked = 0, pending = 0;
          for (const [index, problem] of problems.entries()) {
            const draft = parseDraft(shownAttempt.codigos?.[index]);
            for (const [i, criterion] of (problem.rubricaApartados || []).entries()) {
              const item = skills.get(criterion.habilidad) || { earned: 0, max: 0, target: criterion.repaso };
              const entry = scores[`calibracion:${problem.id}`]?.[i];
              const value = entry?.compared ? Math.floor(criterion.puntos * entry.criteria.length / 2) : undefined;
              const answer = i === problem.rubricaApartados.length - 1 ? draft.why : draft.parts?.[i];
              if (answer?.trim() && value === undefined) pending++;
              if (value !== undefined) marked++;
              item.earned += value || 0;
              item.max += criterion.puntos;
              total += value || 0;
              skills.set(criterion.habilidad, item);
            }
          }
          const needs = [...skills.values()].sort((a, b) => a.earned / a.max - b.earned / b.max)[0];
          PyBook.setSafeHtml(report, html`
            <h2>Puntaje de autoevaluación por habilidad</h2>
            <p>${marked ? `${total}/100 pts autoevaluados` : "Aún no asignaste puntos."}${pending ? ` · ${pending} apartados pendientes.` : ""}</p>
            <ul>${[...skills].map(([skill, points]) => html`<li>${skill} · ${points.earned}/${points.max}</li>`)}</ul>
            ${marked && needs?.earned < needs?.max ? html`<p>Repaso sugerido ·
              <a href="#opt-${needs.target.toLowerCase()}"><code>${needs.target}</code></a>.</p>` : ""}
          `);
        }
        showReport(review);
        els.article.querySelectorAll("[data-cf-calibration]").forEach((unit) => {
          unit.addEventListener("change", () => {
            const [problem, part] = unit.dataset.cfCalibration.split(":");
            const compared = unit.querySelector("[data-cf-compare]").checked;
            const fieldset = unit.querySelector("[data-cf-checklist]");
            fieldset.disabled = !compared;
            const criteria = [];
            for (const item of fieldset.querySelectorAll("[data-cf-criterion]")) {
              if (!compared) item.checked = false;
              if (item.checked) criteria.push(Number(item.value));
            }
            const saved = PyBook.storage.get(reviewKey, {});
            const previous = saved[shownAttempt.id] || {};
            const key = `calibracion:${problem}`;
            const next = { ...previous, [key]: { ...previous[key], [part]: { compared, criteria } } };
            PyBook.storage.set(reviewKey, { ...saved, [shownAttempt.id]: next });
            showReport(next);
          });
        });
      }

      PyBook.optMath?.mount(els.article);

      if (isRunning && shownAttempt) {
        const timerEl = els.article.querySelector("#opt-cf-timer");
        let previous = remainingSec;
        timerId = setInterval(() => {
          if (!timerEl || !timerEl.isConnected) {
            clearTimer();
            return;
          }
          const rem = PyBook.certamenSession.remaining(shownAttempt, Date.now());
          timerEl.textContent = formatMMSS(rem);
          if (rem === 0) {
            submit();
            return;
          }
          const milestone = [300, 60].filter((seconds) => previous > seconds && rem <= seconds).at(-1);
          if (milestone) PyBook.announce(milestone === 60 ? "Queda un minuto en el simulacro" : "Quedan cinco minutos en el simulacro");
          previous = rem;
        }, 1000);
      }
    }

    draw();
  }

  const BLOQUES_STORAGE_KEY = "pybook_opt_bloques_v1";
  const BLOQUE_BACK = {
    "bloque-1": { id: "opt-o3-2", title: "O3-2" },
    "bloque-2": { id: "opt-o7-2", title: "O7-2" },
    "bloque-3": { id: "opt-o12-2", title: "O12-2" },
  };

  function ensureBloquesData() {
    const ctx = PyBook._ctx;
    if (!ctx) return Promise.resolve(null);
    if (ctx.optBloquesData) return Promise.resolve(ctx.optBloquesData);
    if (ctx.optBloquesPromise) return ctx.optBloquesPromise;
    ctx.optBloquesPromise = fetch("optimizacion/data/certamenes-bloques.json")
      .then((res) => (res.ok ? res.json() : null))
      .catch(() => null)
      .then((data) => {
        ctx.optBloquesData = data || { schemaVersion: 1, bloques: [] };
        return ctx.optBloquesData;
      });
    return ctx.optBloquesPromise;
  }

  function loadBloquesStore() {
    try {
      const raw = localStorage.getItem(BLOQUES_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : {};
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveBloquesStore(store) {
    try {
      localStorage.setItem(BLOQUES_STORAGE_KEY, JSON.stringify(store));
      return true;
    } catch {
      return false;
    }
  }

  function parseNumericValue(raw) {
    const s = String(raw || "").trim().replace(/^\$/, "").replace(/,/g, ".").replace(/\s+/g, "");
    if (!s) return NaN;
    if (/^-?\d+\/-?\d+$/.test(s)) {
      const [n, d] = s.split("/").map(Number);
      return d !== 0 ? n / d : NaN;
    }
    const val = Number(s);
    return Number.isFinite(val) ? val : NaN;
  }

  function numsEqual(raw, target, tol = 1e-4) {
    const v = parseNumericValue(raw);
    return Number.isFinite(v) && Math.abs(v - target) <= tol;
  }

  function parseIntTuple(raw) {
    const m = String(raw || "").match(/-?\d+/g);
    return m ? m.map(Number) : [];
  }

  function sameCycle(raw, target) {
    const arr = parseIntTuple(raw);
    if (arr.length !== target.length) return false;
    const eq = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
    const rev = [...target].reverse();
    for (let i = 0; i < target.length; i++) {
      const rot = target.slice(i).concat(target.slice(0, i));
      const rrot = rev.slice(i).concat(rev.slice(0, i));
      if (eq(arr, rot) || eq(arr, rrot)) return true;
    }
    return false;
  }

  const BLOQUE_CHECKS = {
    "bloque-1": {
      A: [
        { key: "zOpt", label: "Valor óptimo Z*", test: (d) => numsEqual(d.zOpt, 1800), expected: "1800" },
        { key: "xOpt", label: "Punto óptimo (x1*, x2*)", test: (d) => { const t = parseIntTuple(d.xOpt); return t.length === 2 && t[0] === 20 && t[1] === 60; }, expected: "(20, 60)" },
        { key: "slacks", label: "Holguras (s1, s2, s3)", test: (d) => { const t = parseIntTuple(d.slacks); return t.length === 3 && t[0] === 0 && t[1] === 0 && t[2] === 20; }, expected: "(0, 0, 20)" },
      ],
      B: [
        { key: "zOpt", label: "Valor óptimo Z*", test: (d) => numsEqual(d.zOpt, 2200), expected: "2200" },
        { key: "xOpt", label: "Punto óptimo (x1*, x2*)", test: (d) => { const t = parseIntTuple(d.xOpt); return t.length === 2 && t[0] === 40 && t[1] === 20; }, expected: "(40, 20)" },
        { key: "slacks", label: "Holguras (s1, s2, s3)", test: (d) => { const t = parseIntTuple(d.slacks); return t.length === 3 && t[0] === 0 && t[1] === 0 && t[2] === 15; }, expected: "(0, 0, 15)" },
      ],
    },
    "bloque-2": {
      A: [
        { key: "zLp", label: "Cota LP raíz (fracción o decimal)", test: (d) => numsEqual(d.zLp, 95 / 4), expected: "95/4 (23.75)" },
        { key: "zIp", label: "Óptimo entero Z*", test: (d) => numsEqual(d.zIp, 23), expected: "23" },
        { key: "xOpt", label: "Punto entero (x1*, x2*)", test: (d) => { const t = parseIntTuple(d.xOpt); return t.length === 2 && t[0] === 3 && t[1] === 2; }, expected: "(3, 2)" },
        { key: "transpCost", label: "Costo mínimo de transporte", test: (d) => numsEqual(d.transpCost, 91), expected: "91" },
      ],
      B: [
        { key: "zLp", label: "Cota LP raíz (fracción o decimal)", test: (d) => numsEqual(d.zLp, 107 / 4), expected: "107/4 (26.75)" },
        { key: "zIp", label: "Óptimo entero Z*", test: (d) => numsEqual(d.zIp, 26), expected: "26" },
        { key: "xOpt", label: "Punto entero (x1*, x2*)", test: (d) => { const t = parseIntTuple(d.xOpt); return t.length === 2 && t[0] === 1 && t[1] === 4; }, expected: "(1, 4)" },
        { key: "transpCost", label: "Costo mínimo de transporte", test: (d) => numsEqual(d.transpCost, 146), expected: "146" },
      ],
    },
    "bloque-3": {
      A: [
        { key: "asigCost", label: "Costo mínimo de asignación", test: (d) => numsEqual(d.asigCost, 9), expected: "9" },
        { key: "tspCost", label: "Costo tour TSP óptimo", test: (d) => numsEqual(d.tspCost, 18), expected: "18" },
        { key: "tspTour", label: "Tour TSP equivalente (ciclo o reverso)", test: (d) => sameCycle(d.tspTour, [0, 1, 3, 2]), expected: "(0, 1, 3, 2)" },
      ],
      B: [
        { key: "asigCost", label: "Costo mínimo de asignación", test: (d) => numsEqual(d.asigCost, 9), expected: "9" },
        { key: "tspCost", label: "Costo tour TSP óptimo", test: (d) => numsEqual(d.tspCost, 18), expected: "18" },
        { key: "tspTour", label: "Tour TSP equivalente (ciclo o reverso)", test: (d) => sameCycle(d.tspTour, [0, 1, 2, 3]), expected: "(0, 1, 2, 3)" },
      ],
    },
  };

  function evaluateIndependentFeasibility(blockId, effForm, draft) {
    const tol = 1e-6;
    const nums = String(draft.xOpt || "").match(/-?\d+(?:[.,]\d+)?/g);
    const x = nums ? nums.map((s) => Number(s.replace(",", "."))) : null;
    if (blockId === "bloque-1" && effForm === "A") {
      if (!x || x.length !== 2) return { checked: true, feasible: false, detail: "Ingresa un punto (x1, x2) válido para verificar factibilidad y objetivo." };
      const [x1, x2] = x;
      const cons = [
        { name: "2x1 + x2 <= 100 [h maq]", lhs: 2 * x1 + x2, rhs: 100 },
        { name: "x1 + x2 <= 80 [h mo]", lhs: x1 + x2, rhs: 80 },
        { name: "x1 <= 40 [u]", lhs: x1, rhs: 40 },
        { name: "x1 >= 0", lhs: -x1, rhs: 0 },
        { name: "x2 >= 0", lhs: -x2, rhs: 0 },
      ];
      const violated = cons.filter((c) => c.lhs > c.rhs + tol);
      const zCalc = 30 * x1 + 20 * x2;
      const zOk = numsEqual(draft.zOpt, zCalc);
      if (violated.length) {
        const msg = violated.map((v) => `${v.name} (${v.lhs} > ${v.rhs}, exceso ${(v.lhs - v.rhs).toFixed(2)})`).join("; ");
        return { checked: true, feasible: false, zCalc, detail: `Infactible: viola ${msg}. Aunque Z(${x1}, ${x2}) = ${zCalc}, el punto queda fuera de la región factible.` };
      }
      return { checked: true, feasible: true, zCalc, zOk, detail: `Factible: cumple las 5 restricciones (holguras: s1=${100 - (2 * x1 + x2)}, s2=${80 - (x1 + x2)}, s3=${40 - x1}). Objetivo calculado Z=${zCalc}${zOk ? " (coincide con Z ingresado)" : " (no coincide con Z ingresado)"}.` };
    }
    if (blockId === "bloque-1" && effForm === "B") {
      if (!x || x.length !== 2) return { checked: true, feasible: false, detail: "Ingresa un punto (x1, x2) válido." };
      const [x1, x2] = x;
      const cons = [
        { name: "x1 + 2x2 <= 80 [h maq]", lhs: x1 + 2 * x2, rhs: 80 },
        { name: "2x1 + x2 <= 100 [h mo]", lhs: 2 * x1 + x2, rhs: 100 },
        { name: "x2 <= 35 [u]", lhs: x2, rhs: 35 },
        { name: "x1 >= 0", lhs: -x1, rhs: 0 },
        { name: "x2 >= 0", lhs: -x2, rhs: 0 },
      ];
      const violated = cons.filter((c) => c.lhs > c.rhs + tol);
      const zCalc = 40 * x1 + 30 * x2;
      if (violated.length) {
        return { checked: true, feasible: false, zCalc, detail: `Infactible: viola ${violated.map((v) => `${v.name} (${v.lhs} > ${v.rhs})`).join("; ")}.` };
      }
      return { checked: true, feasible: true, zCalc, detail: `Factible: Z(${x1}, ${x2}) = ${zCalc}.` };
    }
    return { checked: false, feasible: true, detail: "" };
  }

  function numericFieldsForBlock(blockId) {
    if (blockId === "bloque-1") {
      return [
        ["zOpt", "Valor óptimo Z*", "Ej.: 1800"],
        ["xOpt", "Punto óptimo (x1*, x2*)", "Ej.: (20, 60)"],
        ["slacks", "Holguras (s1, s2, s3)", "Ej.: (0, 0, 20)"],
        ["traceNotes", "Vértices / pivotes Simplex", "Ej.: (0,0) -> (40,0) -> (20,60), entra x2 sale s1"],
      ];
    }
    if (blockId === "bloque-2") {
      return [
        ["zLp", "Cota LP raíz Z_LP", "Ej.: 95/4 o 23.75"],
        ["zIp", "Óptimo entero Z*", "Ej.: 23"],
        ["xOpt", "Punto entero (x1*, x2*)", "Ej.: (3, 2)"],
        ["transpCost", "Costo mínimo transporte", "Ej.: 91"],
        ["bbNodes", "Registro de cotas y podas B&B", "Ej.: N0 LP=23.75 -> N1 x1<=3 (inc=23) -> N2 x1>=4 (podado)"],
      ];
    }
    return [
      ["asigCost", "Costo mínimo de asignación", "Ej.: 9"],
      ["tspCost", "Costo óptimo TSP", "Ej.: 18"],
      ["tspTour", "Tour TSP (acepta rotaciones/reverso)", "Ej.: (0, 1, 3, 2)"],
      ["subcycleNote", "Subciclo inválido descartado", "Ej.: (0-1)+(2-3) cuesta 10 pero desconecta los nodos"],
    ];
  }

  async function renderBloqueParcial(catalog, blockId, preferredForm) {
    const ctx = PyBook._ctx;
    const { els, html, raw, activeRenderToken } = ctx;
    const data = await ensureBloquesData();
    if (activeRenderToken !== ctx.activeRenderToken) return;
    const bloque = (data.bloques || []).find((b) => b.id === blockId);
    if (!bloque) {
      PyBook.setSafeHtml(els.article, html`<section class="callout" role="alert"><p>Parcial no encontrado: <code>${blockId}</code>.</p></section>`);
      return;
    }

    const backMod = BLOQUE_BACK[blockId] || { id: catalog.welcomeId || "optimizacion-bienvenida", title: "Temario" };
    let selectedForm = preferredForm === "B" ? "B" : "A";
    let showHistory = false;

    function getBucket() {
      const store = loadBloquesStore();
      if (!store[blockId]) store[blockId] = { attempts: [] };
      if (!Array.isArray(store[blockId].attempts)) store[blockId].attempts = [];
      return { store, bucket: store[blockId] };
    }

    function draw() {
      const { store, bucket } = getBucket();
      const active = bucket.attempts.find((a) => a.estado === "en_curso") || null;
      const latestDelivered = [...bucket.attempts].reverse().find((a) => a.estado === "entregado") || null;
      const current = active || (showHistory ? null : latestDelivered);
      const isRunning = Boolean(active);
      const isReviewed = Boolean(!active && latestDelivered && !showHistory);
      const effForm = current ? current.forma : selectedForm;
      const formSpec = bloque.formas[effForm] || bloque.formas.A;
      const draft = current?.draft || {};
      const checks = BLOQUE_CHECKS[blockId]?.[effForm] || [];
      const evalResults = isReviewed
        ? checks.map((c) => ({ ...c, ok: c.test(draft) }))
        : [];
      const feasCheck = isReviewed ? evaluateIndependentFeasibility(blockId, effForm, draft) : { checked: false };
      const autoPassed = evalResults.filter((r) => r.ok).length;
      const fields = numericFieldsForBlock(blockId);

      PyBook.setSafeHtml(
        els.article,
        html`
          <article class="opt-lesson-shell opt-template-control" data-opt-bloque="${blockId}">
            <nav class="opt-breadcrumb" aria-label="Ruta del parcial">
              <a href="#${catalog.welcomeId || "optimizacion-bienvenida"}">Optimización</a>
              <span aria-hidden="true">/</span>
              <a href="#${backMod.id}">Volver a ${backMod.title}</a>
              <span aria-hidden="true">/</span>
              <span>${bloque.titulo}</span>
            </nav>

            <header class="opt-lesson-header">
              <div class="opt-lesson-badges">
                <span class="opt-badge opt-badge-prep">Certamen parcial (práctica)</span>
                <span class="opt-tag">Semana ${bloque.semana}</span>
                <span class="opt-tag">Forma ${effForm}</span>
                <span class="opt-tag">${bloque.puntaje.total} pts</span>
              </div>
              <h1 tabindex="-1">${bloque.titulo}</h1>
              <p class="opt-lead">
                Puntaje: Formulación <strong>${bloque.puntaje.formulacion} pts</strong> ·
                Cálculo <strong>${bloque.puntaje.calculo} pts</strong> ·
                Explicación <strong>${bloque.puntaje.explicacion} pts</strong>.
                Se conservan intactos los controles base (${(bloque.controlesBase || []).map((c) => c.replace("opt-", "").toUpperCase()).join(", ")}) y el simulacro final.
              </p>
            </header>

            ${!current ? html`
              <section class="opt-meta-card opt-block" data-opt-bloque-stage="preparacion">
                <h2>Preparación antes de rendir</h2>
                <p><strong>Temas evaluados:</strong></p>
                <ul>${(bloque.aprendizajes || []).map((t) => html`<li>${t}</li>`)}</ul>
                <p><strong>Práctica 0 · Cómo documentar el desarrollo:</strong></p>
                <ol>${(data.practicaDocumentacion?.pasos || []).map((p) => html`<li>${String(p).replace(/^\d+\.\s*/, "")}</li>`)}</ol>
                <p class="opt-note"><strong>Forma a rendir:</strong></p>
                <div class="opt-hero-actions" role="group" aria-label="Elegir forma A o B">
                  <button type="button" class="code-btn ${selectedForm === "A" ? "opt-primary-btn" : ""}" data-blq-form="A" aria-pressed="${selectedForm === "A" ? "true" : "false"}">Forma A</button>
                  <button type="button" class="code-btn ${selectedForm === "B" ? "opt-primary-btn" : ""}" data-blq-form="B" aria-pressed="${selectedForm === "B" ? "true" : "false"}">Forma B</button>
                  <button type="button" class="code-btn opt-primary-btn" id="opt-blq-start">Iniciar intento (Forma ${selectedForm})</button>
                </div>
                <p><a href="#${backMod.id}">← Volver a ${backMod.title}</a> · <a href="#opt-certamen-final">Ir al simulacro final (90 min)</a></p>
              </section>
            ` : html`
              <section class="opt-meta-card opt-block" data-opt-bloque-stage="${isRunning ? "intento" : "revision"}">
                <h2>${isRunning ? `Intento en curso · Forma ${effForm}` : `Revisión de intento · Forma ${effForm}`}</h2>
                <p>${isRunning ? "Tu borrador se guarda automáticamente al escribir. La pauta se revela después de entregar." : "Intento entregado y bloqueado para edición. Los resultados numéricos se verifican automáticamente; la formulación y la explicación abierta requieren revisión humana."}</p>
                <div class="callout">
                  <div class="callout-title">Enunciado completo · Forma ${effForm}</div>
                  <p>${formSpec.enunciado}</p>
                </div>

                <h3>Resultados verificables y traza técnica</h3>
                <div class="opt-meta-grid">
                  ${fields.map(([k, label, ph]) => html`
                    <label class="opt-meta-card" style="display:grid;gap:6px;">
                      <strong>${label}</strong>
                      <input type="text" class="code-input" data-blq-field="${k}" value="${draft[k] || ""}" placeholder="${ph}"${raw(isReviewed ? " disabled" : "")} />
                    </label>
                  `)}
                </div>

                <h3>Formulación (${bloque.puntaje.formulacion} pts · revisión humana)</h3>
                <textarea class="code-input" style="width:100%;box-sizing:border-box;" rows="4" data-blq-field="formulacion" placeholder="Variables, unidades, dominio, función objetivo y restricciones homogéneas..."${raw(isReviewed ? " disabled" : "")}>${draft.formulacion || ""}</textarea>

                <h3>Cálculo y desarrollo auditable (${bloque.puntaje.calculo} pts)</h3>
                <textarea class="code-input" style="width:100%;box-sizing:border-box;" rows="5" data-blq-field="calculo" placeholder="Vértices/pivotes, árbol B&B con cotas/podas, balances o permutaciones y eliminación de subciclos..."${raw(isReviewed ? " disabled" : "")}>${draft.calculo || ""}</textarea>

                <h3>Explicación económica / técnica (${bloque.puntaje.explicacion} pts · revisión humana)</h3>
                <textarea class="code-input" style="width:100%;box-sizing:border-box;" rows="3" data-blq-field="explicacion" placeholder="Interpreta holguras, podas o el subciclo descartado..."${raw(isReviewed ? " disabled" : "")}>${draft.explicacion || ""}</textarea>

                <div class="opt-hero-actions" style="margin-top:16px;">
                  ${isRunning
                    ? html`<button type="button" class="code-btn opt-primary-btn" id="opt-blq-submit">Entregar y ver pauta</button>`
                    : html`<button type="button" class="code-btn opt-primary-btn" id="opt-blq-new">Nuevo intento</button>`}
                  <a href="#${backMod.id}" class="code-btn">← Volver a ${backMod.title}</a>
                </div>
              </section>

              ${isReviewed ? html`
                <section class="opt-meta-card opt-block" role="status" data-opt-bloque-pauta>
                  <h2>Corrección automática y pauta revelada</h2>
                  <p><strong>Resultados numéricos exactos:</strong> ${autoPassed}/${evalResults.length} verificados automáticamente.</p>
                  ${feasCheck.checked ? html`<p data-opt-bloque-feasibility><strong>Comprobación independiente de factibilidad y objetivo (tol. 1e-6):</strong> ${feasCheck.feasible ? "✓" : "✗"} ${feasCheck.detail}</p>` : ""}
                  <p><strong>Autoevaluación vs. revisión humana:</strong> la verificación numérica es automática; la formulación, unidades, procedimiento abierto en Cálculo y Explicación (${bloque.puntaje.explicacion} pts) quedan <strong>pendientes de revisión humana</strong>.</p>
                  <ul>
                    ${evalResults.map((r) => html`<li><strong>${r.ok ? "✓ Pasó" : "✗ Revisar"}</strong> · ${r.label} (esperado: <code>${r.expected}</code>; ingresado: <code>${draft[r.key] || "vacío"}</code>)</li>`)}
                  </ul>
                  <div class="callout">
                    <div class="callout-title">Pauta oficial verificada · Forma ${effForm}</div>
                    <p><code>${formSpec.solucionVerificada}</code></p>
                    ${formSpec.casoInviable ? html`<p><strong>Caso inviable / relajación:</strong> ${formSpec.casoInviable}</p>` : ""}
                    ${formSpec.contrasteSolverManual ? html`<p><strong>Contraste solver vs manual:</strong> ${formSpec.contrasteSolverManual}</p>` : ""}
                    ${formSpec.problemaInedito ? html`<p><strong>Transferencia inédita (óptimos alternativos):</strong> ${formSpec.problemaInedito.enunciado} — ${formSpec.problemaInedito.optimosAlternativos}</p>` : ""}
                  </div>
                </section>
              ` : ""}
            `}
          </article>
        `
      );

      els.article.querySelectorAll("[data-blq-form]").forEach((btn) => {
        btn.addEventListener("click", () => {
          selectedForm = btn.dataset.blqForm === "B" ? "B" : "A";
          draw();
        });
      });

      els.article.querySelector("#opt-blq-start")?.addEventListener("click", () => {
        const s = getBucket();
        s.bucket.attempts.push({
          id: `${blockId}-${selectedForm}-${Date.now()}`,
          forma: selectedForm,
          estado: "en_curso",
          startedAt: new Date().toISOString(),
          draft: {},
        });
        showHistory = false;
        saveBloquesStore(s.store);
        draw();
      });

      els.article.querySelectorAll("[data-blq-field]").forEach((inp) => {
        inp.addEventListener("input", () => {
          if (!isRunning) return;
          const s = getBucket();
          const att = s.bucket.attempts.find((a) => a.id === current.id);
          if (!att || att.estado !== "en_curso") return;
          att.draft[inp.dataset.blqField] = inp.value;
          saveBloquesStore(s.store);
        });
      });

      els.article.querySelector("#opt-blq-submit")?.addEventListener("click", () => {
        const s = getBucket();
        const att = s.bucket.attempts.find((a) => a.id === current.id);
        if (!att) return;
        att.estado = "entregado";
        att.submittedAt = new Date().toISOString();
        saveBloquesStore(s.store);
        draw();
      });

      els.article.querySelector("#opt-blq-new")?.addEventListener("click", () => {
        showHistory = true;
        draw();
      });

      PyBook.optMath?.mount(els.article);
    }

    draw();
  }

  PyBook.optCertamenFinal = {
    ensureCertamenData,
    render: renderCertamenFinal,
  };
  PyBook.optBloques = {
    STORAGE_KEY: BLOQUES_STORAGE_KEY,
    ensureBloquesData,
    render: renderBloqueParcial,
  };
})();
