/* Widgets interactivos reutilizables del curso "Ingeniería de software con IA".
 * Separados del enrutador y del contenido para facilitar mantenimiento y pruebas.
 * Todos los controles usan teclado, aria-live, movimiento reducido y variables de tema.
 */
(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});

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

  function readLab(key, fallback) {
    return PyBook._iaLabGet ? PyBook._iaLabGet(key, fallback) : fallback;
  }
  function writeLab(key, value) {
    if (PyBook._iaLabSet) PyBook._iaLabSet(key, value);
  }

  // 1. Visualizador ilustrativo de tokens
  function renderTokenSample(cfg) {
    const box = el("div", { class: "ia-widget", "data-ia-widget": "token-sample" });
    box.appendChild(el("h3", { text: cfg.title || "Ejemplo ilustrativo de segmentación en tokens" }));
    if (cfg.note) box.appendChild(el("p", { class: "ia-note-label", style: "margin:0;", text: cfg.note }));
    const strip = el("div", { class: "ia-token-strip", role: "list", "aria-label": cfg.alt || "Tokens ilustrativos" });
    for (const tok of cfg.tokens || []) {
      strip.appendChild(el("span", { class: "ia-tok", role: "listitem", text: tok }));
    }
    box.append(strip, el("div", { class: "ia-status", text: `Total ilustrativo: ${(cfg.tokens || []).length} tokens (no corresponde al conteo exacto de un tokenizador específico).` }));
    return box;
  }

  // 2. Recorrido paso a paso manual (entrada/generación/verificación, RAG, MCP, ciclo de agente)
  function renderStepFlow(cfg) {
    const steps = Array.isArray(cfg.steps) ? cfg.steps : [];
    const storeKey = `step:${cfg.id || cfg.title || "default"}`;
    let idx = Math.max(0, Math.min(steps.length - 1, Number(readLab(storeKey, 0)) || 0));

    const box = el("div", { class: "ia-widget", "data-ia-widget": "step-flow", "data-ia-id": cfg.id || "" });
    box.appendChild(el("h3", { text: cfg.title || "Recorrido paso a paso" }));
    if (cfg.intro) box.appendChild(el("p", { class: "ia-note-label", style: "margin:0;", text: cfg.intro }));

    const track = el("div", { class: "ia-stepper-track", role: "list", "aria-label": cfg.title || "Pasos" });
    const nodes = steps.map((s, i) => {
      const btn = el("button", {
        type: "button",
        class: "ia-step-node",
        style: "text-align:left;cursor:pointer;",
        role: "listitem",
        onclick: () => go(i),
      }, [
        el("strong", { text: `${i + 1}. ${s.title}` }),
        el("span", { text: s.short || "" }),
      ]);
      track.appendChild(btn);
      return btn;
    });

    const panel = el("div", { class: "ia-step-panel", role: "status", "aria-live": "polite" });
    const prevBtn = el("button", { type: "button", class: "ia-btn", text: "← Anterior", onclick: () => go(idx - 1) });
    const nextBtn = el("button", { type: "button", class: "ia-btn ia-btn-primary", text: "Siguiente →", onclick: () => go(idx + 1) });
    const resetBtn = el("button", { type: "button", class: "ia-btn", text: "Reiniciar", onclick: () => go(0) });
    const counter = el("span", { class: "ia-pill" });

    function go(nextIdx) {
      if (!steps.length) return;
      idx = Math.max(0, Math.min(steps.length - 1, nextIdx));
      writeLab(storeKey, idx);
      nodes.forEach((n, i) => {
        n.classList.toggle("is-active", i === idx);
        n.classList.toggle("is-done", i < idx);
        n.setAttribute("aria-current", i === idx ? "step" : "false");
      });
      const s = steps[idx];
      panel.textContent = "";
      panel.appendChild(el("strong", { text: `Paso ${idx + 1}/${steps.length} · ${s.title}` }));
      if (s.actor) panel.appendChild(el("span", { class: "ia-pill", style: "align-self:flex-start;", text: s.actor }));
      panel.appendChild(el("p", { style: "margin:0;", text: s.detail || "" }));
      if (s.data) panel.appendChild(el("pre", { class: "ia-code-block", text: s.data }));
      if (s.note) panel.appendChild(el("div", { class: "ia-note-label", text: s.note }));
      counter.textContent = `Paso ${idx + 1} de ${steps.length}`;
      prevBtn.disabled = idx === 0;
      nextBtn.disabled = idx === steps.length - 1;
    }

    box.append(track, panel, el("div", { class: "ia-btn-row" }, [prevBtn, nextBtn, resetBtn, counter]));
    if (cfg.textEquivalent) {
      const det = el("details", { class: "ia-details" }, [
        el("summary", { text: "Equivalente textual completo del flujo" }),
        el("p", { style: "margin:0.4rem 0 0;font-size:0.86rem;", text: cfg.textEquivalent }),
      ]);
      box.appendChild(det);
    }
    go(idx);
    return box;
  }

  // 3. Simulador de ventana de contexto con tarjetas (incluir / resumir / descartar)
  function renderContextBudget(cfg) {
    const limit = Number(cfg.windowTokens || 16000);
    const cards = Array.isArray(cfg.cards) ? cfg.cards : null;
    const storeKey = `ctx:${cfg.id || "default"}`;
    const box = el("div", { class: "ia-widget", "data-ia-widget": "context-budget" });
    box.appendChild(el("h3", { text: cfg.title || `Simulador de ventana (${limit.toLocaleString("es-ES")} tokens · supuesto del ejercicio)` }));
    if (cfg.assumption) {
      box.appendChild(el("p", { class: "ia-note-label", style: "margin:0;", text: cfg.assumption }));
    }

    const segIn = el("div", { class: "ia-meter-seg ia-meter-in" });
    const segOut = el("div", { class: "ia-meter-seg ia-meter-out" });
    const meter = el("div", { class: "ia-meter", role: "img", "aria-label": "Medidor de tokens de entrada y reserva de salida" }, [segIn, segOut]);
    const status = el("div", { class: "ia-status", role: "status", "aria-live": "polite" });

    if (cards && cards.length) {
      const saved = readLab(storeKey, {});
      const state = {
        outReserve: Number(saved.outReserve || cfg.defaultOutputReserve || 3000),
        choices: { ...(saved.choices || {}) },
      };
      for (const c of cards) {
        if (!["include", "summary", "discard"].includes(state.choices[c.id])) {
          state.choices[c.id] = c.defaultMode || "include";
        }
      }

      const outSpan = el("span", { class: "ia-triage-meta" });
      const outRange = el("input", {
        type: "range",
        min: "1000",
        max: "6000",
        step: "500",
        value: String(state.outReserve),
        "aria-label": "Reserva para tokens de salida",
      });
      const evidenceBox = el("div", { class: "ia-status" });
      const list = el("div", { class: "ia-triage-list" });
      const btnMap = new Map();

      function update() {
        let inputTokens = 0;
        const kept = [];
        const summarized = [];
        const dropped = [];
        for (const c of cards) {
          const mode = state.choices[c.id];
          const tok = mode === "include" ? c.fullTokens : mode === "summary" ? c.summaryTokens : 0;
          inputTokens += tok;
          if (mode === "include") kept.push(c.label);
          else if (mode === "summary") summarized.push(c.label);
          else dropped.push(c.label);
          const groupBtns = btnMap.get(c.id) || [];
          groupBtns.forEach(({ btn, m }) => {
            btn.classList.toggle("is-active", m === mode);
            btn.setAttribute("aria-pressed", m === mode ? "true" : "false");
          });
        }
        const total = inputTokens + state.outReserve;
        const margin = limit - total;
        const inPct = Math.min(100, Math.round((inputTokens * 100) / limit));
        const outPct = Math.min(100 - inPct, Math.round((state.outReserve * 100) / limit));
        segIn.style.width = `${inPct}%`;
        segOut.style.width = `${outPct}%`;
        segIn.classList.toggle("ia-meter-over", total > limit);
        outSpan.textContent = `${state.outReserve.toLocaleString("es-ES")} tokens`;

        status.className = `ia-status ${total > limit ? "is-warn" : "is-ok"}`;
        status.textContent = total > limit
          ? `✗ Desborde: entrada ${inputTokens.toLocaleString("es-ES")} + salida ${state.outReserve.toLocaleString("es-ES")} = ${total.toLocaleString("es-ES")} / ${limit.toLocaleString("es-ES")} tokens (+${(-margin).toLocaleString("es-ES")} de exceso).`
          : `✓ Dentro del supuesto: entrada ${inputTokens.toLocaleString("es-ES")} + salida ${state.outReserve.toLocaleString("es-ES")} = ${total.toLocaleString("es-ES")} / ${limit.toLocaleString("es-ES")} tokens (margen: ${margin.toLocaleString("es-ES")}).`;

        const missingCritical = cards.filter((c) => c.critical && state.choices[c.id] === "discard").map((c) => c.label);
        evidenceBox.className = `ia-status ${missingCritical.length ? "is-warn" : ""}`;
        evidenceBox.textContent = `Evidencia completa: ${kept.join(", ") || "ninguna"} · Resumida: ${summarized.join(", ") || "ninguna"} · Descartada: ${dropped.join(", ") || "ninguna"}.` +
          (missingCritical.length ? ` ! Perdiste evidencia crítica: ${missingCritical.join(", ")}.` : "");

        writeLab(storeKey, state);
      }

      outRange.addEventListener("input", () => {
        state.outReserve = Number(outRange.value);
        update();
      });

      for (const c of cards) {
        const group = el("div", { class: "ia-choice-group", role: "group", "aria-label": `Decisión para ${c.label}` });
        const btns = [
          ["include", `Incluir (${c.fullTokens})`],
          ["summary", `Resumir (${c.summaryTokens})`],
          ["discard", "Descartar (0)"],
        ].map(([m, txt]) => {
          const btn = el("button", {
            type: "button",
            class: "ia-choice-btn",
            text: txt,
            onclick: () => {
              state.choices[c.id] = m;
              update();
            },
          });
          group.appendChild(btn);
          return { btn, m };
        });
        btnMap.set(c.id, btns);
        list.appendChild(el("div", { class: "ia-triage-card" }, [
          el("div", { class: "ia-triage-head" }, [
            el("strong", { text: c.label }),
            el("span", { class: "ia-triage-meta", text: c.critical ? "Evidencia clave" : "Opcional" }),
          ]),
          el("p", { style: "margin:0;font-size:0.83rem;color:var(--fg-muted);", text: c.desc }),
          group,
        ]));
      }

      const resetBtn = el("button", {
        type: "button",
        class: "ia-btn",
        text: "Restaurar tarjetas",
        onclick: () => {
          state.outReserve = Number(cfg.defaultOutputReserve || 3000);
          outRange.value = String(state.outReserve);
          for (const c of cards) state.choices[c.id] = c.defaultMode || "include";
          update();
        },
      });

      box.append(
        el("label", { class: "ia-slider-row" }, [el("strong", { text: "Reserva de salida (separada de la entrada)" }), outRange, outSpan]),
        meter,
        status,
        list,
        evidenceBox,
        el("div", { class: "ia-btn-row" }, [resetBtn])
      );
      update();
      return box;
    }

    // Fallback clásico con sliders si no se definen tarjetas
    const vals = { sys: 1200, rag: 6000, diff: 4200, out: 3000 };
    const labels = [
      ["sys", "Prompt de sistema y reglas", 4000],
      ["rag", "Fragmentos recuperados (RAG)", 14000],
      ["diff", "Archivos / diff del repositorio", 12000],
      ["out", "Reserva para respuesta", 8000],
    ];
    const grid = el("div", { class: "ia-slider-grid" });
    function updateSliders() {
      const inp = vals.sys + vals.rag + vals.diff;
      const total = inp + vals.out;
      segIn.style.width = `${Math.min(100, Math.round((inp * 100) / limit))}%`;
      segOut.style.width = `${Math.min(100 - Math.min(100, Math.round((inp * 100) / limit)), Math.round((vals.out * 100) / limit))}%`;
      segIn.classList.toggle("ia-meter-over", total > limit);
      status.className = `ia-status ${total > limit ? "is-warn" : "is-ok"}`;
      status.textContent = total > limit
        ? `✗ Desborde: ${total.toLocaleString("es-ES")} / ${limit.toLocaleString("es-ES")} tokens.`
        : `✓ Dentro del presupuesto: ${total.toLocaleString("es-ES")} / ${limit.toLocaleString("es-ES")} tokens.`;
    }
    for (const [k, label, max] of labels) {
      const sp = el("span", { text: `${vals[k]} tok` });
      const inp = el("input", { type: "range", min: "200", max: String(max), step: "200", value: String(vals[k]), "aria-label": label });
      inp.addEventListener("input", () => { vals[k] = Number(inp.value); sp.textContent = `${vals[k]} tok`; updateSliders(); });
      grid.appendChild(el("label", { class: "ia-slider-row" }, [el("strong", { text: label }), inp, sp]));
    }
    box.append(grid, meter, status);
    updateSliders();
    return box;
  }

  // 4. Verificador de afirmaciones y evidencia (M01 C2)
  function renderEvidenceCheck(cfg) {
    const storeKey = `ev:${cfg.id || "default"}`;
    const saved = readLab(storeKey, {});
    const box = el("div", { class: "ia-widget", "data-ia-widget": "evidence-check" });
    box.appendChild(el("h3", { text: cfg.title || "Audita afirmaciones con evidencia" }));
    if (cfg.intro) box.appendChild(el("p", { style: "margin:0;font-size:0.88rem;color:var(--fg-muted);", text: cfg.intro }));

    const srcGrid = el("div", { class: "ia-source-grid" });
    for (const s of cfg.sources || []) {
      srcGrid.appendChild(el("div", { class: "ia-source-card" }, [
        el("strong", { text: `${s.id} · ${s.label}` }),
        el("pre", { text: s.excerpt }),
      ]));
    }
    box.appendChild(srcGrid);

    const claimsWrap = el("div", { class: "ia-triage-list" });
    const fb = el("div", { class: "ia-feedback", hidden: true, role: "status", "aria-live": "polite" });
    const picks = { ...(saved || {}) };

    for (const cl of cfg.claims || []) {
      picks[cl.id] ||= { source: "", verdict: "" };
      const selSrc = el("select", { class: "ia-select", "aria-label": `Evidencia para ${cl.label}` });
      selSrc.appendChild(el("option", { value: "", text: "Elige evidencia…" }));
      for (const s of cfg.sources || []) {
        const o = el("option", { value: s.id, text: `${s.id} · ${s.label}` });
        if (picks[cl.id].source === s.id) o.selected = true;
        selSrc.appendChild(o);
      }
      selSrc.appendChild(el("option", { value: "ninguna", text: "Sin evidencia en el material" }));
      if (picks[cl.id].source === "ninguna") selSrc.lastChild.selected = true;

      const selVer = el("select", { class: "ia-select", "aria-label": `Veredicto para ${cl.label}` });
      for (const [v, t] of [["", "Elige veredicto…"], ["aceptar", "Aceptar"], ["corregir", "Corregir"], ["pendiente", "Dejar pendiente"]]) {
        const o = el("option", { value: v, text: t });
        if (picks[cl.id].verdict === v) o.selected = true;
        selVer.appendChild(o);
      }

      selSrc.addEventListener("change", () => { picks[cl.id].source = selSrc.value; writeLab(storeKey, picks); });
      selVer.addEventListener("change", () => { picks[cl.id].verdict = selVer.value; writeLab(storeKey, picks); });

      const itemFb = el("div", { class: "ia-note-label", "data-ev-fb": cl.id });
      claimsWrap.appendChild(el("div", { class: "ia-claim-card" }, [
        el("strong", { text: cl.label }),
        el("p", { style: "margin:0;font-size:0.87rem;", text: `«${cl.claim}»` }),
        el("div", { class: "ia-claim-controls" }, [selSrc, selVer]),
        itemFb,
      ]));
    }

    const checkBtn = el("button", {
      type: "button",
      class: "ia-btn ia-btn-primary",
      text: "Comprobar auditoría",
      onclick: () => {
        let okCount = 0;
        for (const cl of cfg.claims || []) {
          const p = picks[cl.id] || {};
          const srcOk = p.source === cl.expectedSource;
          const verOk = p.verdict === cl.expectedVerdict;
          const ok = srcOk && verOk;
          if (ok) okCount++;
          const node = claimsWrap.querySelector(`[data-ev-fb="${cl.id}"]`);
          if (node) {
            node.textContent = ok
              ? `✓ Correcto. ${cl.explanation}`
              : `✗ Revisa (${!srcOk ? "evidencia" : ""}${!srcOk && !verOk ? " y " : ""}${!verOk ? "veredicto" : ""}). ${cl.explanation}`;
          }
        }
        fb.hidden = false;
        fb.textContent = `Resultado: ${okCount}/${(cfg.claims || []).length} afirmaciones auditadas correctamente.`;
      },
    });
    box.append(claimsWrap, el("div", { class: "ia-btn-row" }, [checkBtn]), fb);
    return box;
  }

  // 5. Laboratorio interactivo RAG (literal vs semántica + diagnóstico de fallo)
  function renderRagLab(cfg) {
    const storeKey = `rag:${cfg.id || "default"}`;
    const saved = readLab(storeKey, {});
    const box = el("div", { class: "ia-widget", "data-ia-widget": "rag-lab" });
    box.appendChild(el("h3", { text: cfg.title || "Laboratorio RAG simulado" }));
    if (cfg.note) box.appendChild(el("p", { class: "ia-note-label", style: "margin:0;", text: cfg.note }));

    const active = new Set(Array.isArray(saved.active) ? saved.active : (cfg.fragments || []).filter((f) => f.defaultOn).map((f) => f.id));
    const flowEl = el("div", { class: "ia-status", role: "status", "aria-live": "polite" });
    const wrap = el("div", { class: "ia-triage-list" });
    const chkMap = new Map();

    function update() {
      const selected = (cfg.fragments || []).filter((f) => active.has(f.id));
      const hasKey = selected.some((f) => f.relevant);
      const hasNoise = selected.some((f) => !f.relevant);
      flowEl.className = `ia-status ${hasKey ? "is-ok" : "is-warn"}`;
      flowEl.textContent = hasKey
        ? `Pregunta → Recuperación (${selected.length} fragmento(s)) → Contexto con evidencia clave → Respuesta sustentable${hasNoise ? " (incluye ruido: vigila citas)" : ""}.`
        : `Pregunta → Recuperación (${selected.length} fragmento(s)) → Contexto SIN evidencia clave → La respuesta tendría que abstenerse o inventaría datos.`;
      writeLab(storeKey, { active: [...active] });
    }

    for (const f of cfg.fragments || []) {
      const cb = el("input", { type: "checkbox", checked: active.has(f.id), "aria-label": `Incluir ${f.id}` });
      cb.addEventListener("change", () => {
        if (cb.checked) active.add(f.id);
        else active.delete(f.id);
        update();
      });
      chkMap.set(f.id, cb);
      wrap.appendChild(el("label", { class: "ia-triage-card", style: "cursor:pointer;" }, [
        el("div", { class: "ia-triage-head" }, [
          el("span", { style: "display:flex;gap:0.45rem;align-items:center;" }, [cb, el("strong", { text: `${f.id} · ${f.title}` })]),
          el("span", { class: "ia-triage-meta", text: `literal: ${f.literalScore} · semántico (simulado): ${f.semanticScore}` }),
        ]),
        el("span", { style: "font-size:0.83rem;color:var(--fg-muted);", text: f.snippet }),
      ]));
    }

    box.append(wrap, flowEl);
    update();
    return box;
  }

  // 6. Escenario de decisión estructurada (M03, M04, M07, M08)
  function renderDecisionScenario(cfg) {
    const storeKey = `dec:${cfg.id || "default"}`;
    const saved = readLab(storeKey, {});
    const box = el("div", { class: "ia-widget", "data-ia-widget": "decision-scenario" });
    box.appendChild(el("h3", { text: cfg.title || "Caso de decisión" }));
    if (cfg.context) box.appendChild(el("p", { style: "margin:0;font-size:0.88rem;", text: cfg.context }));
    if (cfg.code) box.appendChild(el("pre", { class: "ia-code-block", text: cfg.code }));

    const opts = el("div", { class: "ia-quiz-options" });
    const fb = el("div", { class: "ia-feedback", hidden: true, role: "status", "aria-live": "polite" });
    const chosenId = { val: saved.choice || "" };

    const btnNodes = (cfg.options || []).map((opt) => {
      const btn = el("button", {
        type: "button",
        class: "ia-quiz-opt",
        text: opt.text,
        onclick: () => {
          chosenId.val = opt.id;
          apply(opt);
          writeLab(storeKey, { ...saved, choice: opt.id, note: noteEl?.value || "" });
        },
      });
      opts.appendChild(btn);
      return { btn, opt };
    });

    function apply(opt) {
      btnNodes.forEach(({ btn, opt: o }) => {
        btn.classList.remove("is-correct", "is-wrong");
        btn.setAttribute("aria-pressed", o.id === opt.id ? "true" : "false");
        if (o.id === opt.id) btn.classList.add(opt.ok ? "is-correct" : "is-wrong");
      });
      fb.hidden = false;
      fb.textContent = `${opt.ok ? "✓ Decisión adecuada. " : "✗ Revisa el riesgo. "}${opt.feedback || ""}`;
    }

    let noteEl = null;
    box.append(opts, fb);
    if (cfg.notePrompt) {
      noteEl = el("textarea", { class: "ia-textarea", placeholder: cfg.notePrompt, "aria-label": cfg.notePrompt });
      noteEl.value = saved.note || "";
      noteEl.addEventListener("input", () => writeLab(storeKey, { choice: chosenId.val, note: noteEl.value }));
      box.append(el("label", { class: "ia-note-label", text: cfg.notePrompt }), noteEl);
    }
    if (saved.choice) {
      const found = (cfg.options || []).find((o) => o.id === saved.choice);
      if (found) apply(found);
    }
    return box;
  }

  // 7. Revisor interactivo de diffs con pistas por demanda y comentario de revisión
  function renderDiffReview(cfg) {
    const storeKey = `diff:${cfg.id || "default"}`;
    const saved = readLab(storeKey, {});
    const box = el("div", { class: "ia-widget", "data-ia-widget": "diff-review" });
    box.appendChild(el("h3", { text: cfg.title || "Inspecciona el diff y marca el fallo real" }));
    if (cfg.prompt) box.appendChild(el("p", { style: "margin:0;font-size:0.88rem;color:var(--fg-muted);", text: cfg.prompt }));
    const list = el("div", { class: "ia-diff-lines" });
    const fb = el("div", { class: "ia-feedback", hidden: true, role: "status", "aria-live": "polite" });
    const chosen = new Set(Array.isArray(saved.lines) ? saved.lines : []);

    for (const line of cfg.lines || []) {
      const btn = el("button", {
        type: "button",
        class: `ia-diff-line ${line.kind === "add" ? "is-add" : line.kind === "del" ? "is-del" : ""} ${chosen.has(line.n) ? "is-selected" : ""}`,
        "aria-pressed": chosen.has(line.n) ? "true" : "false",
        onclick: () => {
          if (chosen.has(line.n)) chosen.delete(line.n);
          else chosen.add(line.n);
          btn.classList.toggle("is-selected", chosen.has(line.n));
          btn.setAttribute("aria-pressed", chosen.has(line.n) ? "true" : "false");
          writeLab(storeKey, { lines: [...chosen], comment: commentEl?.value || "" });
        },
      }, [
        el("span", { class: "ia-diff-num", text: String(line.n) }),
        el("span", { text: line.text }),
      ]);
      list.appendChild(btn);
    }

    const checkBtn = el("button", {
      type: "button",
      class: "ia-btn ia-btn-primary",
      text: "Comprobar revisión",
      onclick: () => {
        const expected = new Set((cfg.lines || []).filter((l) => l.bug).map((l) => l.n));
        const hits = [...expected].filter((n) => chosen.has(n)).length;
        const extra = [...chosen].filter((n) => !expected.has(n)).length;
        fb.hidden = false;
        fb.textContent = hits === expected.size && extra === 0
          ? `✓ Revisión exacta (${hits}/${expected.size}). ${cfg.explanation || ""}`
          : `✗ Detectaste ${hits}/${expected.size} línea(s) problemática(s) y marcaste ${extra} innecesaria(s). Abre la pista si necesitas ayuda.`;
      },
    });

    box.append(list, el("div", { class: "ia-btn-row" }, [checkBtn]), fb);
    if (cfg.hint) {
      box.appendChild(el("details", { class: "ia-details" }, [
        el("summary", { text: "Ver pista bajo demanda" }),
        el("p", { style: "margin:0.35rem 0 0;font-size:0.86rem;", text: cfg.hint }),
      ]));
    }
    let commentEl = null;
    if (cfg.commentPrompt) {
      commentEl = el("textarea", { class: "ia-textarea", placeholder: cfg.commentPrompt, "aria-label": cfg.commentPrompt });
      commentEl.value = saved.comment || "";
      commentEl.addEventListener("input", () => writeLab(storeKey, { lines: [...chosen], comment: commentEl.value }));
      box.append(el("label", { class: "ia-note-label", text: cfg.commentPrompt }), commentEl);
    }
    return box;
  }

  // 8. Comparador de evals V1 vs V2 con muestra seleccionable (M06)
  function renderEvalCompare(cfg) {
    const cases = Array.isArray(cfg.cases) ? cfg.cases : [];
    const subsets = Array.isArray(cfg.subsets) ? cfg.subsets : [
      { id: "all", label: "Todos los casos" },
      { id: "easy", label: "Solo muestra fácil (sesgada)" },
      { id: "critical", label: "Solo casos críticos y borde" },
    ];
    let curSub = subsets[0].id;
    const box = el("div", { class: "ia-widget", "data-ia-widget": "eval-compare" });
    box.appendChild(el("h3", { text: cfg.title || "Comparación de evals V1 vs V2" }));
    const group = el("div", { class: "ia-choice-group", role: "group", "aria-label": "Seleccionar muestra de evaluación" });
    const summary = el("div", { class: "ia-status", role: "status", "aria-live": "polite" });
    const tableWrap = el("div", { class: "ia-table-wrap" });

    const subBtns = subsets.map((sub) => {
      const btn = el("button", {
        type: "button",
        class: "ia-choice-btn",
        text: sub.label,
        onclick: () => { curSub = sub.id; render(); },
      });
      group.appendChild(btn);
      return { btn, id: sub.id };
    });

    function p95(arr) {
      if (!arr.length) return 0;
      const s = [...arr].sort((a, b) => a - b);
      return s[Math.min(s.length - 1, Math.ceil(s.length * 0.95) - 1)];
    }

    function render() {
      subBtns.forEach(({ btn, id }) => {
        btn.classList.toggle("is-active", id === curSub);
        btn.setAttribute("aria-pressed", id === curSub ? "true" : "false");
      });
      const shown = cases.filter((c) => curSub === "all" || c.group === curSub);
      const v1Ok = shown.filter((c) => c.v1Pass).length;
      const v2Ok = shown.filter((c) => c.v2Pass).length;
      const reg = shown.filter((c) => c.v1Pass && !c.v2Pass).length;
      const v1Lat = p95(shown.map((c) => c.v1Ms));
      const v2Lat = p95(shown.map((c) => c.v2Ms));
      const v2Cost = shown.reduce((s, c) => s + Number(c.v2Cost || 0), 0);
      const v1Cost = shown.reduce((s, c) => s + Number(c.v1Cost || 0), 0);
      summary.className = `ia-status ${reg > 0 ? "is-warn" : "is-ok"}`;
      summary.textContent = `Muestra n=${shown.length}: V1 ${v1Ok}/${shown.length} (p95 ${v1Lat} ms, $${v1Cost.toFixed(3)}) vs V2 ${v2Ok}/${shown.length} (p95 ${v2Lat} ms, $${v2Cost.toFixed(3)}) · Regresiones: ${reg}.`;

      const tbl = el("table", { class: "ia-table" });
      const hr = el("tr");
      ["Caso", "Tipo", "V1", "V2", "ms (V1→V2)", "Estado"].forEach((h) => hr.appendChild(el("th", { text: h })));
      tbl.appendChild(el("thead", {}, [hr]));
      const tb = el("tbody");
      for (const c of shown) {
        const isReg = c.v1Pass && !c.v2Pass;
        const tr = el("tr", { class: isReg ? "is-reg" : "" });
        tr.append(
          el("td", { text: c.name }),
          el("td", { text: c.groupLabel || c.group }),
          el("td", { text: c.v1Pass ? "✓" : "✗" }),
          el("td", { text: c.v2Pass ? "✓" : "✗" }),
          el("td", { class: "is-num", text: `${c.v1Ms} → ${c.v2Ms}` }),
          el("td", { text: isReg ? "Regresión" : (!c.v1Pass && c.v2Pass ? "Mejora" : "Igual") })
        );
        tb.appendChild(tr);
      }
      tbl.appendChild(tb);
      tableWrap.textContent = "";
      tableWrap.appendChild(tbl);
    }

    box.append(group, summary, tableWrap);
    render();
    return box;
  }

  // 9. Calculadora mediana vs p95 (conservada)
  function renderLatencyWidget(cfg) {
    const box = el("div", { class: "ia-widget", "data-ia-widget": "latency-p95" });
    box.appendChild(el("h3", { text: cfg.title || "Calculadora de mediana y p95 (ms)" }));
    const input = el("input", { class: "ia-input", type: "text", value: cfg.defaultSamples || "120, 135, 140, 142, 150, 160, 175, 180, 190, 2400", "aria-label": "Muestras de latencia en milisegundos" });
    const out = el("div", { class: "ia-status" });
    function calc() {
      const nums = input.value.split(/[\s,;]+/).map(Number).filter((x) => Number.isFinite(x) && x >= 0).sort((a, b) => a - b);
      if (!nums.length) { out.textContent = "Ingresa al menos un número válido en ms."; return; }
      const mid = Math.floor(nums.length / 2);
      const med = nums.length % 2 ? nums[mid] : (nums[mid - 1] + nums[mid]) / 2;
      const mean = nums.reduce((a, b) => a + b, 0) / nums.length;
      const p95 = nums[Math.min(nums.length - 1, Math.ceil(nums.length * 0.95) - 1)];
      out.textContent = `n=${nums.length} · Promedio=${mean.toFixed(0)} ms · Mediana=${med.toFixed(0)} ms · p95=${p95.toFixed(0)} ms`;
    }
    input.addEventListener("input", calc);
    box.append(input, out);
    calc();
    return box;
  }

  // 10. Caso de transferencia sin solución visible antes de intentar
  function renderTransferTask(cfg) {
    const storeKey = `tr:${cfg.id || "default"}`;
    const box = el("div", { class: "ia-widget", "data-ia-widget": "transfer-task" });
    box.appendChild(el("h3", { text: cfg.title || "Aplica lo aprendido a un caso nuevo" }));
    box.appendChild(el("p", { style: "margin:0;font-size:0.9rem;", text: cfg.prompt || "" }));
    if (cfg.context) box.appendChild(el("pre", { class: "ia-code-block", text: cfg.context }));
    const ta = el("textarea", {
      class: "ia-textarea",
      placeholder: cfg.placeholder || "Escribe tu respuesta y justificación antes de abrir la pauta...",
      "aria-label": cfg.title || "Respuesta del caso de transferencia",
    });
    ta.value = String(readLab(storeKey, "") || "");
    ta.addEventListener("input", () => writeLab(storeKey, ta.value));
    box.appendChild(ta);
    if (cfg.solution) {
      box.appendChild(el("details", { class: "ia-details" }, [
        el("summary", { text: "Ver pauta razonada (solo después de intentar)" }),
        el("p", { style: "margin:0.4rem 0 0;font-size:0.87rem;", text: cfg.solution }),
      ]));
    }
    return box;
  }

  PyBook._iaWidgets = {
    "token-sample": renderTokenSample,
    "step-flow": renderStepFlow,
    "context-budget": renderContextBudget,
    "evidence-check": renderEvidenceCheck,
    "rag-lab": renderRagLab,
    "decision-scenario": renderDecisionScenario,
    "diff-review": renderDiffReview,
    "eval-compare": renderEvalCompare,
    "latency-p95": renderLatencyWidget,
    "transfer-task": renderTransferTask,
  };
})();
