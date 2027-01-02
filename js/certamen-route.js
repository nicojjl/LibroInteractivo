(function () {
  "use strict";
  const PyBook = (window.PyBook = window.PyBook || {});
  const PREP = "preparacion-certamen-";

  function appendLink(container, href, text) {
    const link = document.createElement("a");
    link.href = href;
    link.textContent = text;
    container.append(link);
    return link;
  }

  let transferCache = null;
  async function loadTransferModule(id) {
    if (!transferCache) {
      const res = await fetch("data/python-transfer.json");
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      transferCache = await res.json();
    }
    return (transferCache.modules || []).find((m) => m.moduleId === id) || null;
  }

  function appendTransferPractice(article, id, signal) {
    article.querySelector(".py-transfer-offline")?.remove();
    loadTransferModule(id).catch(() => {
      if (signal?.aborted) return;
      const box = document.createElement("section");
      box.className = "py-transfer-offline";
      box.setAttribute("role", "alert");
      box.style.cssText = "margin-top:1.5rem;padding:1rem;border:1px solid var(--border);border-radius:10px;background:var(--surface);";
      const p = document.createElement("p");
      p.style.margin = "0 0 0.6rem";
      p.textContent = "Esta práctica de transferencia aún no está disponible sin conexión. Conéctate o descarga el paquete offline e inténtalo de nuevo.";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "code-btn";
      btn.textContent = "Reintentar";
      btn.addEventListener("click", () => appendTransferPractice(article, id, signal), { signal });
      box.append(p, btn);
      article.append(box);
      return null;
    }).then((item) => {
      if (!item || signal?.aborted) return;
      const host = document.createElement("section");
      host.className = "py-transfer-section";
      host.dataset.transferModule = id;
      host.style.cssText = "margin-top:2rem;padding:1.25rem;border:1px solid var(--border);border-radius:12px;background:var(--surface);";

      const h2 = document.createElement("h2");
      h2.style.marginTop = "0";
      h2.textContent = `Práctica de transferencia · ${id.toUpperCase()}`;

      const badge = document.createElement("p");
      badge.className = "muted";
      badge.style.margin = "0.25rem 0 0.75rem";
      badge.textContent = `Temas combinados: ${(item.topics || []).join(" + ")} · Modalidad: ejercicio en papel y comprobación manual (sin ejecución en navegador).`;

      let mode = "estudio";
      const modeRow = document.createElement("div");
      modeRow.style.cssText = "display:flex;flex-wrap:wrap;gap:0.5rem;margin-bottom:1rem;";
      const btnEstudio = document.createElement("button");
      btnEstudio.type = "button";
      btnEstudio.className = "code-btn run-btn";
      btnEstudio.textContent = "Estudio (con pistas)";
      btnEstudio.setAttribute("aria-pressed", "true");
      const btnNoHelp = document.createElement("button");
      btnNoHelp.type = "button";
      btnNoHelp.className = "code-btn";
      btnNoHelp.textContent = "Sin ayudas (intenta primero)";
      btnNoHelp.setAttribute("aria-pressed", "false");
      modeRow.append(btnEstudio, btnNoHelp);

      const gates = [];
      function syncMode() {
        btnEstudio.classList.toggle("run-btn", mode === "estudio");
        btnEstudio.setAttribute("aria-pressed", String(mode === "estudio"));
        btnNoHelp.classList.toggle("run-btn", mode === "sin_ayudas");
        btnNoHelp.setAttribute("aria-pressed", String(mode === "sin_ayudas"));
        gates.forEach((g) => g.sync());
      }
      btnEstudio.addEventListener("click", () => { mode = "estudio"; syncMode(); }, { signal });
      btnNoHelp.addEventListener("click", () => { mode = "sin_ayudas"; syncMode(); }, { signal });

      function buildCard({ heading, promptText, codeText, hints = [], solutionNode }) {
        const card = document.createElement("article");
        card.style.cssText = "margin-top:1rem;padding:1rem;border:1px solid var(--border);border-radius:10px;background:var(--bg);";
        const h3 = document.createElement("h3");
        h3.style.margin = "0 0 0.4rem";
        h3.textContent = heading;
        card.append(h3);
        const p = document.createElement("p");
        p.style.margin = "0 0 0.6rem";
        p.textContent = promptText;
        card.append(p);
        if (codeText) {
          const pre = document.createElement("pre");
          pre.className = "code-block";
          pre.style.overflowX = "auto";
          const code = document.createElement("code");
          code.textContent = codeText;
          pre.append(code);
          card.append(pre);
        }
        const area = document.createElement("textarea");
        area.rows = 2;
        area.placeholder = "Escribe tu respuesta o predicción aquí antes de consultar la pauta…";
        area.setAttribute("aria-label", `Tu intento: ${heading}`);
        area.style.cssText = "width:100%;box-sizing:border-box;padding:0.55rem 0.7rem;border:1px solid var(--border);border-radius:8px;background:var(--surface);color:var(--fg);font:inherit;margin:0.4rem 0 0.6rem;";
        card.append(area);

        const actions = document.createElement("div");
        actions.style.cssText = "display:flex;flex-wrap:wrap;gap:0.5rem;align-items:center;";
        const hintBtns = [];
        const hintPanels = [];
        hints.forEach((hText, idx) => {
          const b = document.createElement("button");
          b.type = "button";
          b.className = "code-btn";
          b.textContent = idx === 0 ? "Pista 1: estrategia" : `Pista ${idx + 1}: paso`;
          const box = document.createElement("p");
          box.hidden = true;
          box.style.cssText = "margin:0.5rem 0 0;padding:0.55rem 0.75rem;border-left:3px solid var(--accent);background:var(--surface);";
          box.textContent = hText;
          b.addEventListener("click", () => { box.hidden = !box.hidden; }, { signal });
          actions.append(b);
          hintBtns.push(b);
          hintPanels.push(box);
        });
        const solBtn = document.createElement("button");
        solBtn.type = "button";
        solBtn.className = "code-btn";
        solBtn.textContent = "Ver solución y pauta";
        const solWrap = document.createElement("div");
        solWrap.hidden = true;
        solWrap.style.cssText = "margin-top:0.65rem;padding:0.65rem 0.8rem;border-left:3px solid var(--accent);background:var(--surface);";
        solWrap.append(solutionNode);
        solBtn.addEventListener("click", () => { solWrap.hidden = !solWrap.hidden; }, { signal });
        actions.append(solBtn);

        const gateHint = document.createElement("span");
        gateHint.className = "muted";
        gateHint.style.fontSize = "0.85rem";
        gateHint.hidden = true;
        gateHint.textContent = "Escribe tu intento para desbloquear la pauta en modo Sin ayudas.";
        actions.append(gateHint);

        const gate = {
          sync() {
            const locked = mode === "sin_ayudas" && area.value.trim().length < 1;
            solBtn.disabled = locked;
            hintBtns.forEach((b) => { b.disabled = mode === "sin_ayudas"; });
            gateHint.hidden = !locked;
            if (locked) solWrap.hidden = true;
            if (mode === "sin_ayudas") hintPanels.forEach((p) => { p.hidden = true; });
          },
        };
        area.addEventListener("input", () => gate.sync(), { signal });
        gates.push(gate);
        card.append(actions, ...hintPanels, solWrap);
        return card;
      }

      const traceSol = document.createElement("div");
      const traceAns = document.createElement("p");
      traceAns.style.margin = "0";
      traceAns.textContent = `Resultado esperado: ${item.trace.answer}. ${item.trace.why}`;
      traceSol.append(traceAns);

      const debugSol = document.createElement("div");
      const debugAns = document.createElement("p");
      debugAns.style.margin = "0";
      debugAns.textContent = `Diagnóstico: ${item.debug.error}`;
      debugSol.append(debugAns);

      const implSol = document.createElement("div");
      const implPre = document.createElement("pre");
      implPre.className = "code-block";
      implPre.style.overflowX = "auto";
      const implCode = document.createElement("code");
      implCode.textContent = item.implement.reference;
      implPre.append(implCode);
      const testsP = document.createElement("p");
      testsP.style.margin = "0.45rem 0 0";
      testsP.textContent = `Casos borde de comprobación: ${(item.implement.tests || []).map((t) => JSON.stringify(t)).join(" · ")}`;
      implSol.append(implPre, testsP);

      host.append(
        h2,
        badge,
        modeRow,
        buildCard({ heading: "1 · Traza manual", promptText: item.trace.prompt, solutionNode: traceSol }),
        buildCard({ heading: "2 · Depuración", promptText: "Identifica qué falla en este fragmento y cómo corregirlo:", codeText: item.debug.buggy, solutionNode: debugSol }),
        buildCard({ heading: "3 · Implementación con casos borde", promptText: item.implement.prompt, hints: item.implement.hints || [], solutionNode: implSol })
      );

      // Rúbrica separada: comportamiento, trazas y justificación de 2 casos de borde (revisión humana)
      const justifCard = document.createElement("article");
      justifCard.dataset.pyJustif = id;
      justifCard.style.cssText = "margin-top:1rem;padding:1rem;border:1px solid var(--border);border-radius:10px;background:var(--bg);";
      const jh = document.createElement("h3");
      jh.style.margin = "0 0 0.4rem";
      jh.textContent = "4 · Justificación de dos casos de borde y rúbrica (revisión humana)";
      const jp = document.createElement("p");
      jp.style.cssText = "margin:0 0 0.5rem;font-size:0.9rem;color:var(--fg-muted);";
      jp.textContent = "El juez automático verifica comportamiento (salidas); tu traza manual y la justificación de dos casos borde (ej.: entrada vacía, límite inclusivo o aliasing) se evalúan por separado.";
      const jKey = "pybook_certamen_justif_v1";
      const readJ = () => {
        const r = PyBook.storage?.get(jKey, null);
        return r && typeof r === "object" && !Array.isArray(r) ? r : {};
      };
      const jTa = document.createElement("textarea");
      jTa.rows = 3;
      jTa.dataset.pyJustifInput = id;
      jTa.style.cssText = "width:100%;box-sizing:border-box;padding:0.5rem 0.65rem;border:1px solid var(--control-border);border-radius:6px;background:var(--bg);color:var(--fg);font:inherit;";
      jTa.placeholder = "Describe dos casos de borde, la salida esperada de cada uno y por qué una solución ingenua falla...";
      jTa.value = String(readJ()[id] || "");
      jTa.addEventListener("input", () => {
        const cur = readJ();
        cur[id] = jTa.value;
        PyBook.storage?.set(jKey, cur);
      }, { signal });
      justifCard.append(jh, jp, jTa);
      host.append(justifCard);

      const pairs = transferCache?.pairsAB || [];
      if (pairs.length && (id === "m1" || id === "m2" || id === "m3" || id === "m7")) {
        const pCard = document.createElement("article");
        pCard.dataset.pyPairsAb = id;
        pCard.style.cssText = "margin-top:1rem;padding:1rem;border:1px solid var(--border);border-radius:10px;background:var(--bg);";
        const ph = document.createElement("h3");
        ph.style.margin = "0 0 0.5rem";
        ph.textContent = "Pares de transferencia A/B (acumulación vacía, borde y referencias)";
        pCard.append(ph);
        pairs.forEach((pair) => {
          const det = document.createElement("details");
          det.style.marginTop = "0.45rem";
          const sum = document.createElement("summary");
          sum.style.cssText = "cursor:pointer;font-weight:600;color:var(--accent-link);";
          sum.textContent = `${pair.topic} (Forma A vs Forma B)`;
          const body = document.createElement("div");
          body.style.cssText = "margin-top:0.35rem;font-size:0.88rem;";
          const pa = document.createElement("p"); pa.textContent = `Forma A: ${pair.formA.prompt}`;
          const pb = document.createElement("p"); pb.textContent = `Forma B: ${pair.formB.prompt}`;
          const pe = document.createElement("p"); pe.style.color = "var(--fg-muted)"; pe.textContent = `Error frecuente: ${pair.commonError}`;
          body.append(pa, pb, pe);
          det.append(sum, body);
          pCard.append(det);
        });
        host.append(pCard);
      }

      syncMode();
      article.append(host);
    });
  }

  async function renderCertamenRoute(route, article, signal) {
    const c = PyBook.certamen;
    const parsed = c.parseRoute(route);
    const id = parsed?.id || "";
    const modules = PyBook._ctx.manifest?.certamenModules || [];
    if (!modules.includes(id)) {
      article.textContent = "Este certamen todavía no está disponible.";
      return;
    }
    const module = c.moduleFor(id);
    const [{ default: exam }] = await Promise.all([
      import(`./data/certamenes/${id}.js`.replace("./", "../")),
      PyBook.ensureCertamen ? PyBook.ensureCertamen() : Promise.resolve(),
      PyBook.ensureHighlighter ? PyBook.ensureHighlighter() : Promise.resolve(),
      PyBook.ensurePyodideRuntime ? PyBook.ensurePyodideRuntime() : Promise.resolve(),
    ]);
    if (signal.aborted) return;
    if (parsed.kind === "prep") {
      PyBook.certamenAccess.renderPreparation(article, { exam, module, id, navTitle: c.navTitleFor(module), signal });
      appendTransferPractice(article, id, signal);
      return;
    }
    const session = PyBook.certamenSession.createSession({ storage: PyBook.storage, moduleId: id, exam });
    const runGrade = async (code, inputs) => {
      try {
        if (!(await PyBook.ensurePyodide())?.ok) return { infraError: true };
      } catch {
        return { infraError: true };
      }
      return PyBook.runPythonCode(code, inputs);
    };
    function showAttempt(attempt, animate) {
      const revision = attempt.revision ?? 1;
      const previous = exam.revisiones?.[revision];
      const attemptExam = revision === (exam.revision ?? 1) ? exam : previous && { ...exam, problemas: previous };
      if (!attemptExam) {
        article.textContent = "La versión de este intento no está disponible. El intento queda guardado.";
        return;
      }
      const dispose = PyBook.certamenSession.mountSession(article, {
        attempt, exam: attemptExam, session, animate,
        async run(code, inputs, problem) {
          const sample = PyBook.certamenGrade.execution(problem, code, inputs);
          const start = performance.now();
          const result = await PyBook.runPythonCode(sample.code, sample.inputs);
          return `${result.output}\n\nTiempo: ${Math.round(performance.now() - start)} ms`;
        },
        async onSubmit(frozen) {
          const result = await PyBook.certamenGrade.submitAttempt({ attempt: frozen, exam: attemptExam, session, run: runGrade });
          if (!signal.aborted) {
            dispose();
            const lessonHref = `#${module.chapters.at(-1).id}`;
            if (window.matchMedia("(min-width: 901px)").matches) {
              document.body.classList.add("sidebar-collapsed");
              PyBook._ctx.els.sidebarToggle?.setAttribute("aria-expanded", "false");
            }
            const results = PyBook.certamenGrade.renderResult(article, result, attemptExam, lessonHref);
            const actions = document.createElement("div");
            actions.className = "certamen-result-actions";
            const back = appendLink(actions, lessonHref, "← Volver a la última lección");
            back.className = "code-btn";
            const history = document.createElement("button");
            history.type = "button";
            history.className = "code-btn run-btn";
            history.textContent = "Ver historial del certamen";
            history.addEventListener("click", showAccess, { signal });
            actions.append(history);
            results.append(actions);
            PyBook.progress.updateProgressUI();
          }
        },
      });
      signal.addEventListener("abort", dispose, { once: true });
    }
    function showAccess() {
      const lessons = module.chapters.map(chapter => ({ id: chapter.id, title: chapter.title }));
      PyBook.certamenAccess.renderAccess(article, {
        lessons,
        completed: PyBook.progress.getCompletedSet(),
        attempts: session.attempts(),
        examTitle: exam.titulo,
        durationMinutes: exam.duracion || 90,
        prepHref: `#${PREP}${id}`,
        onStart() {
          try { showAttempt(session.start(), true); }
          catch (error) { PyBook.announce(error.message); }
        },
        onResume: attempt => showAttempt(attempt, false),
      });
    }
    const active = session.attempts().find(attempt => attempt.estado === "en_curso");
    if (active) showAttempt(active, false);
    else showAccess();
  }

  PyBook._renderCertamenRoute = renderCertamenRoute;
})();
