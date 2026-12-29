/* ==========================================================================
   Preparación B1 Preliminary (diagnóstico, práctica por partes, simulacros A/B
   y rúbricas con revisión humana explícita). Sin afiliación oficial Cambridge.
   ========================================================================== */
(function (root) {
  "use strict";

  const STORAGE_KEY = "readbook_b1_prelim_v1";
  const ERROR_LABELS = {
    vocabulario: "Vocabulario en contexto",
    condición: "Condiciones y excepciones",
    decisión_final: "Propuesta inicial vs. decisión final",
    idea_principal: "Idea principal y propósito",
    gramática_cohesión: "Gramática y cohesión",
  };
  const TOPIC_LABELS = {
    "viajes-y-transporte": "Viajes y transporte",
    "rutinas-relaciones-vivienda": "Rutinas, relaciones y vivienda",
    "compras-comida-y-servicios": "Compras, comida y servicios",
    "salud-y-habitos": "Salud y hábitos",
    "estudios-y-trabajo": "Estudios y trabajo",
    "ocio-y-deporte": "Ocio y deporte",
    "ciudad-y-tecnologia": "Ciudad y tecnología",
    "clima-y-entorno": "Clima y entorno",
  };

  function el(doc, tag, attrs = {}, children = []) {
    const node = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "className") node.className = String(v);
      else if (k === "textContent") node.textContent = String(v);
      else if (k === "disabled") node.disabled = Boolean(v);
      else if (k === "value") node.value = String(v);
      else if (k === "checked") node.checked = Boolean(v);
      else node.setAttribute(k, String(v));
    }
    for (const ch of children) {
      if (ch === null || ch === undefined) continue;
      node.appendChild(typeof ch === "string" ? doc.createTextNode(ch) : ch);
    }
    return node;
  }

  function normAnswer(s) {
    return String(s || "").trim().toLowerCase().replace(/[’‘]/g, "'").replace(/\s+/g, " ").replace(/[.,]$/, "");
  }

  function isCorrectItem(item, rawAns) {
    if (item.type === "mc") return rawAns === item.correctOptionId;
    const norm = normAnswer(rawAns);
    if (!norm) return false;
    return (item.acceptedAnswers || []).some((a) => normAnswer(a) === norm);
  }

  function loadStore(win) {
    try {
      const raw = win.localStorage?.getItem(STORAGE_KEY);
      if (!raw) return {};
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
    } catch {
      return {};
    }
  }

  function saveStore(win, data) {
    try {
      win.localStorage?.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {}
  }

  function speakText(win, text) {
    const synth = win?.speechSynthesis;
    if (!synth || !win.SpeechSynthesisUtterance) return false;
    try {
      synth.cancel();
      const u = new win.SpeechSynthesisUtterance(String(text || ""));
      u.lang = "en-US";
      u.rate = 0.94;
      synth.speak(u);
      return true;
    } catch {
      return false;
    }
  }

  async function mount(container, { assetBase = "ingles/", onClose = null } = {}) {
    const doc = container.ownerDocument;
    const win = doc.defaultView || root;
    const dataUrl = `${assetBase}data/b1-preliminary.json`;
    container.replaceChildren(el(doc, "p", { className: "b1p-loading", textContent: "Cargando preparación B1 Preliminary…" }));

    let data;
    try {
      const resp = await fetch(dataUrl);
      if (!resp.ok) throw new Error("No se pudo cargar b1-preliminary.json");
      data = await resp.json();
    } catch {
      container.replaceChildren(
        el(doc, "div", { className: "b1p-card", role: "alert" }, [
          el(doc, "p", { textContent: "No se pudo cargar la sección de preparación B1 Preliminary." }),
          onClose ? el(doc, "button", { type: "button", className: "b1p-btn", textContent: "Volver a certámenes" }) : null,
        ])
      );
      if (onClose) container.querySelector("button")?.addEventListener("click", onClose);
      return () => {};
    }

    let persisted = loadStore(win);
    let activeTab = persisted.lastTab || "diag"; // "diag" | "parts" | "mock-a" | "mock-b" | "rubrics"
    let activePartSampleId = null;
    let timerId = null;

    function stopTimersAndAudio() {
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
      try { win.speechSynthesis?.cancel?.(); } catch {}
    }

    function getAttempt(key, defaultMode = "simulacro") {
      if (!persisted[key] || typeof persisted[key] !== "object") {
        persisted[key] = {
          mode: defaultMode, // "simulacro" | "practica"
          answers: {},
          writing: {},
          plays: {},
          submitted: false,
          remainingSec: null,
          started: false,
          humanReviews: {},
        };
      }
      return persisted[key];
    }

    function persist() {
      persisted.lastTab = activeTab;
      saveStore(win, persisted);
    }

    function formatClock(sec) {
      const s = Math.max(0, Math.floor(Number(sec) || 0));
      const m = Math.floor(s / 60);
      const r = s % 60;
      return `${m}:${String(r).padStart(2, "0")}`;
    }

    function ensureTimer(key, totalMinutes) {
      const att = getAttempt(key);
      if (att.mode !== "simulacro" || !att.started || att.submitted) return;
      if (att.remainingSec === null || !Number.isFinite(att.remainingSec)) {
        att.remainingSec = totalMinutes * 60;
        persist();
      }
      if (timerId) clearInterval(timerId);
      timerId = setInterval(() => {
        if (att.submitted || att.mode !== "simulacro") {
          clearInterval(timerId);
          timerId = null;
          return;
        }
        att.remainingSec = Math.max(0, (att.remainingSec || 0) - 1);
        persist();
        const badge = container.querySelector(`[data-b1p-timer="${key}"]`);
        if (badge) badge.textContent = `Tiempo restante: ${formatClock(att.remainingSec)}`;
      }, 1000);
    }

    function findItemById(sampleId) {
      for (const mKey of ["A", "B"]) {
        const m = data.mocks[mKey];
        for (const pKey of ["reading", "listening", "writing", "speaking"]) {
          const hit = (m.papers[pKey]?.items || []).find((it) => it.id === sampleId);
          if (hit) return { item: hit, paper: pKey };
        }
      }
      return null;
    }

    function renderAudioControls(item, att, isSimulacro, showTranscript) {
      const playsUsed = Number(att.plays[item.id] || 0);
      const limit = isSimulacro ? 2 : 99;
      const exhausted = isSimulacro && playsUsed >= limit;
      const playBtn = el(doc, "button", {
        type: "button",
        className: "b1p-btn b1p-btn-secondary",
        "data-b1p-play": item.id,
        disabled: exhausted,
        textContent: isSimulacro
          ? (exhausted ? "2 escuchas usadas" : `▶ Reproducir (${limit - playsUsed} disp.)`)
          : "▶ Reproducir audio",
      });
      playBtn.addEventListener("click", () => {
        if (isSimulacro && (att.plays[item.id] || 0) >= limit) return;
        att.plays[item.id] = (att.plays[item.id] || 0) + 1;
        persist();
        speakText(win, item.audio);
        render();
      });
      const children = [playBtn];
      if (showTranscript && item.audio) {
        children.push(
          el(doc, "p", { className: "b1p-transcript" }, [
            el(doc, "strong", { textContent: "Transcripción: " }),
            item.audio,
          ])
        );
      }
      return el(doc, "div", { className: "b1p-audio-box" }, children);
    }

    function renderQuestionCard(item, att, { reveal, allowHints, isSimulacro, onChange }) {
      const userVal = att.answers[item.id] ?? "";
      const ok = reveal ? isCorrectItem(item, userVal) : null;
      const cls = `b1p-qcard${reveal ? (ok ? " is-ok" : " is-err") : ""}`;
      const nodes = [
        el(doc, "div", { className: "b1p-qhead" }, [
          el(doc, "span", { className: "b1p-part-tag", textContent: item.part }),
          reveal
            ? el(doc, "span", { className: `b1p-status ${ok ? "is-ok" : "is-err"}`, textContent: ok ? "✓ Correcto" : "✗ Revisar" })
            : null,
        ]),
      ];
      if (item.text) {
        nodes.push(el(doc, "blockquote", { className: "b1p-passage", textContent: item.text }));
      }
      if (item.audio) {
        // CRÍTICO: transcripción oculta hasta entregar (reveal === true)
        nodes.push(renderAudioControls(item, att, isSimulacro, reveal));
      }
      nodes.push(el(doc, "p", { className: "b1p-prompt", textContent: item.prompt }));

      if (allowHints && !reveal && item.hint) {
        nodes.push(el(doc, "p", { className: "b1p-hint", textContent: `Pista: ${item.hint}` }));
      }

      if (item.type === "mc") {
        const optWrap = el(doc, "div", { className: "b1p-options", role: "group", "aria-label": item.prompt });
        for (const opt of item.options) {
          const isSel = userVal === opt.id;
          const isCorrOpt = reveal && opt.id === item.correctOptionId;
          const isWrongSel = reveal && isSel && opt.id !== item.correctOptionId;
          const oBtn = el(doc, "button", {
            type: "button",
            className: `b1p-opt${isSel ? " is-selected" : ""}${isCorrOpt ? " is-correct" : ""}${isWrongSel ? " is-wrong" : ""}`,
            "data-b1p-opt": `${item.id}:${opt.id}`,
            "aria-pressed": isSel ? "true" : "false",
            disabled: reveal && isSimulacro,
            textContent: `${isCorrOpt ? "✓ " : isWrongSel ? "✗ " : ""}${opt.id.toUpperCase()}) ${opt.text}`,
          });
          oBtn.addEventListener("click", () => {
            if (reveal && isSimulacro) return;
            att.answers[item.id] = opt.id;
            persist();
            onChange();
          });
          optWrap.appendChild(oBtn);
        }
        nodes.push(optWrap);
      } else {
        const inp = el(doc, "input", {
          type: "text",
          className: "b1p-input",
          "data-b1p-gap": item.id,
          value: String(userVal),
          placeholder: "Escribe tu respuesta…",
          disabled: reveal && isSimulacro,
          "aria-label": item.prompt,
        });
        inp.addEventListener("input", () => {
          att.answers[item.id] = inp.value;
          persist();
        });
        nodes.push(inp);
      }

      if (reveal) {
        nodes.push(
          el(doc, "div", { className: "b1p-evidence" }, [
            el(doc, "strong", { textContent: "Evidencia: " }),
            item.evidence,
            item.type === "gap" && item.acceptedAnswers?.length
              ? ` · Aceptadas: ${item.acceptedAnswers.join(" / ")}`
              : "",
            item.errorCategory ? ` · Foco: ${ERROR_LABELS[item.errorCategory] || item.errorCategory}` : "",
          ])
        );
      }
      return el(doc, "article", { className: cls, "data-b1p-item": item.id }, nodes);
    }

    function computeDiagnosticSummary(items, att) {
      const bySkill = { reading: { ok: 0, total: 0 }, listening: { ok: 0, total: 0 } };
      const byError = {};
      const recTopics = new Set();
      for (const it of items) {
        const bucket = bySkill[it.skill] || { ok: 0, total: 0 };
        bucket.total += 1;
        if (isCorrectItem(it, att.answers[it.id])) {
          bucket.ok += 1;
        } else {
          if (it.errorCategory) byError[it.errorCategory] = (byError[it.errorCategory] || 0) + 1;
          if (it.topicId) recTopics.add(it.topicId);
        }
        bySkill[it.skill] = bucket;
      }
      return { bySkill, byError, recTopics: [...recTopics] };
    }

    function renderDiagTab() {
      const att = getAttempt("diag", "practica");
      const diag = data.diagnostic;
      const body = [
        el(doc, "div", { className: "b1p-intro" }, [
          el(doc, "h2", { textContent: diag.title }),
          el(doc, "p", { textContent: diag.description }),
        ]),
      ];

      if (att.submitted) {
        const sum = computeDiagnosticSummary(diag.items, att);
        const errRows = Object.entries(sum.byError).map(([k, n]) =>
          el(doc, "li", { textContent: `${ERROR_LABELS[k] || k}: ${n} error(es)` })
        );
        const topicLinks = sum.recTopics.map((tid) =>
          el(doc, "li", {}, [
            el(doc, "a", { href: "#ingles-anki", className: "b1p-link", textContent: `Repasar en Anki B1: ${TOPIC_LABELS[tid] || tid}` }),
          ])
        );
        body.push(
          el(doc, "section", { className: "b1p-summary", role: "status" }, [
            el(doc, "h3", { textContent: "Resultado del diagnóstico de preparación" }),
            el(doc, "div", { className: "b1p-kpi-row" }, [
              el(doc, "div", { className: "b1p-kpi" }, [el(doc, "strong", { textContent: `${sum.bySkill.reading.ok}/${sum.bySkill.reading.total}` }), "Reading"]),
              el(doc, "div", { className: "b1p-kpi" }, [el(doc, "strong", { textContent: `${sum.bySkill.listening.ok}/${sum.bySkill.listening.total}` }), "Listening"]),
              el(doc, "div", { className: "b1p-kpi" }, [el(doc, "strong", { textContent: "Pendiente" }), "Writing (revisión humana)"]),
              el(doc, "div", { className: "b1p-kpi" }, [el(doc, "strong", { textContent: "Pendiente" }), "Speaking (revisión humana)"]),
            ]),
            errRows.length
              ? el(doc, "div", {}, [el(doc, "strong", { textContent: "Patrones de error detectados:" }), el(doc, "ul", {}, errRows)])
              : el(doc, "p", { textContent: "Excelente base objetiva: 0 errores en Reading y Listening de esta muestra." }),
            topicLinks.length
              ? el(doc, "div", {}, [el(doc, "strong", { textContent: "Temas recomendados en Anki B1:" }), el(doc, "ul", {}, topicLinks)])
              : null,
            el(doc, "p", { className: "b1p-note", textContent: data.disclaimer }),
          ])
        );
      }

      for (const it of diag.items) {
        body.push(renderQuestionCard(it, att, {
          reveal: att.submitted,
          allowHints: !att.submitted,
          isSimulacro: false,
          onChange: render,
        }));
      }

      // Writing & Speaking samples in diagnostic
      const wTa = el(doc, "textarea", {
        className: "b1p-textarea",
        rows: "4",
        placeholder: "Escribe tu respuesta breve en inglés (40–60 palabras)…",
        value: att.writing[diag.writingPrompt.id] || "",
        "aria-label": "Respuesta escrita de diagnóstico",
      });
      wTa.addEventListener("input", () => { att.writing[diag.writingPrompt.id] = wTa.value; persist(); });
      body.push(
        el(doc, "article", { className: "b1p-qcard" }, [
          el(doc, "div", { className: "b1p-qhead" }, [
            el(doc, "span", { className: "b1p-part-tag", textContent: "Writing · Muestra breve" }),
            el(doc, "span", { className: "b1p-status is-pending", textContent: "Pendiente de revisión humana" }),
          ]),
          el(doc, "p", { className: "b1p-prompt", textContent: diag.writingPrompt.prompt }),
          wTa,
        ]),
        el(doc, "article", { className: "b1p-qcard" }, [
          el(doc, "div", { className: "b1p-qhead" }, [
            el(doc, "span", { className: "b1p-part-tag", textContent: "Speaking · Muestra breve" }),
            el(doc, "span", { className: "b1p-status is-pending", textContent: "Pendiente de revisión humana" }),
          ]),
          el(doc, "p", { className: "b1p-prompt", textContent: diag.speakingPrompt.prompt }),
          el(doc, "p", { className: "b1p-hint", textContent: diag.speakingPrompt.peerTip }),
        ])
      );

      const actBtn = el(doc, "button", {
        type: "button",
        className: "b1p-btn b1p-btn-primary",
        "data-b1p-submit": "diag",
        textContent: att.submitted ? "Reintentar diagnóstico" : "Evaluar diagnóstico",
      });
      actBtn.addEventListener("click", () => {
        if (att.submitted) {
          persisted.diag = null;
          persist();
        } else {
          att.submitted = true;
          persist();
        }
        render();
        container.scrollIntoView?.({ behavior: "smooth", block: "start" });
      });
      body.push(el(doc, "div", { className: "b1p-actions" }, [actBtn]));
      return body;
    }

    function renderPartsTab() {
      const att = getAttempt("parts-practice", "practica");
      const out = [
        el(doc, "div", { className: "b1p-intro" }, [
          el(doc, "h2", { textContent: data.partPractice.title }),
          el(doc, "p", { textContent: "Explora cada tipo de tarea oficial de B1 Preliminary con pistas, evidencia y corrección inmediata." }),
        ]),
      ];

      if (activePartSampleId) {
        const found = findItemById(activePartSampleId);
        if (found) {
          const closeBtn = el(doc, "button", { type: "button", className: "b1p-btn b1p-btn-secondary", textContent: "← Volver a la lista de partes" });
          closeBtn.addEventListener("click", () => { activePartSampleId = null; render(); });
          out.push(closeBtn);
          if (found.paper === "reading" || found.paper === "listening") {
            const revealed = Boolean(att.answers[`__rev:${found.item.id}`]);
            out.push(renderQuestionCard(found.item, att, {
              reveal: revealed,
              allowHints: true,
              isSimulacro: false,
              onChange: render,
            }));
            const checkBtn = el(doc, "button", {
              type: "button",
              className: "b1p-btn b1p-btn-primary",
              textContent: revealed ? "Ocultar corrección" : "Comprobar respuesta",
            });
            checkBtn.addEventListener("click", () => {
              att.answers[`__rev:${found.item.id}`] = !revealed;
              persist();
              render();
            });
            out.push(el(doc, "div", { className: "b1p-actions" }, [checkBtn]));
          } else {
            out.push(
              el(doc, "article", { className: "b1p-qcard" }, [
                el(doc, "div", { className: "b1p-qhead" }, [
                  el(doc, "span", { className: "b1p-part-tag", textContent: found.item.part }),
                  el(doc, "span", { className: "b1p-status is-pending", textContent: "Pendiente de revisión humana" }),
                ]),
                el(doc, "p", { className: "b1p-prompt", textContent: found.item.prompt }),
                found.item.peerTip ? el(doc, "p", { className: "b1p-hint", textContent: found.item.peerTip }) : null,
                found.paper === "writing"
                  ? (() => {
                    const ta = el(doc, "textarea", { className: "b1p-textarea", rows: "6", value: att.writing[found.item.id] || "", placeholder: "Escribe tu borrador (~100 palabras)…" });
                    ta.addEventListener("input", () => { att.writing[found.item.id] = ta.value; persist(); });
                    return ta;
                  })()
                  : null,
              ])
            );
          }
          return out;
        }
      }

      for (const grp of data.partPractice.groups) {
        const cards = grp.parts.map((pt) => {
          const btn = el(doc, "button", {
            type: "button",
            className: "b1p-btn b1p-btn-secondary",
            "data-b1p-part": pt.id,
            textContent: "Practicar",
          });
          btn.addEventListener("click", () => { activePartSampleId = pt.sampleId; render(); });
          return el(doc, "div", { className: "b1p-part-row" }, [
            el(doc, "div", {}, [
              el(doc, "strong", { textContent: pt.name }),
              el(doc, "p", { className: "b1p-muted", textContent: pt.desc }),
            ]),
            btn,
          ]);
        });
        out.push(el(doc, "section", { className: "b1p-group" }, [el(doc, "h3", { textContent: grp.skill }), ...cards]));
      }
      return out;
    }

    function renderMockTab(formKey) {
      const key = `mock-${formKey.toLowerCase()}`;
      const mock = data.mocks[formKey];
      const att = getAttempt(key, "simulacro");
      const isSimulacro = att.mode === "simulacro";

      const modeRow = el(doc, "div", { className: "b1p-mode-bar" }, [
        el(doc, "span", { textContent: "Modo:" }),
        el(doc, "button", {
          type: "button",
          className: `b1p-chip${isSimulacro ? " is-active" : ""}`,
          "data-b1p-mode": "simulacro",
          "aria-pressed": isSimulacro ? "true" : "false",
          textContent: "Simulacro (sin pistas · temporizador)",
        }),
        el(doc, "button", {
          type: "button",
          className: `b1p-chip${!isSimulacro ? " is-active" : ""}`,
          "data-b1p-mode": "practica",
          "aria-pressed": !isSimulacro ? "true" : "false",
          textContent: "Práctica con pistas",
        }),
      ]);
      const [_, simBtn, pracBtn] = modeRow.children;
      simBtn.addEventListener("click", () => { att.mode = "simulacro"; persist(); render(); });
      pracBtn.addEventListener("click", () => { att.mode = "practica"; stopTimersAndAudio(); persist(); render(); });

      const out = [
        el(doc, "div", { className: "b1p-intro" }, [
          el(doc, "h2", { textContent: mock.title }),
          el(doc, "p", { textContent: mock.disclaimer }),
          el(doc, "p", { className: "b1p-muted", textContent: "Reading: 6 partes (32 preg., 45 min) · Listening: 4 partes (25 preg., 30 min) · Writing: 2 partes (45 min) · Speaking: 4 partes (12 min)." }),
        ]),
        modeRow,
      ];

      if (!att.started && !att.submitted) {
        const startBtn = el(doc, "button", {
          type: "button",
          className: "b1p-btn b1p-btn-primary",
          "data-b1p-start": key,
          textContent: `Iniciar ${mock.title}`,
        });
        startBtn.addEventListener("click", () => {
          att.started = true;
          att.remainingSec = (45 + 30 + 45) * 60;
          persist();
          render();
        });
        out.push(
          el(doc, "div", { className: "b1p-start-box" }, [
            el(doc, "p", { textContent: isSimulacro
              ? "En modo Simulacro las respuestas, evidencias y transcripciones permanecen ocultas hasta entregar. Tu progreso se guarda automáticamente al recargar."
              : "En modo Práctica puedes consultar pistas y escuchar los audios sin límite." }),
            startBtn,
          ])
        );
        return out;
      }

      if (isSimulacro && !att.submitted) {
        ensureTimer(key, 120);
        out.push(el(doc, "div", { className: "b1p-timer", "data-b1p-timer": key, role: "timer", textContent: `Tiempo restante: ${formatClock(att.remainingSec ?? 7200)}` }));
      }

      if (att.submitted) {
        const objItems = [...mock.papers.reading.items, ...mock.papers.listening.items];
        const sum = computeDiagnosticSummary(objItems, att);
        out.push(
          el(doc, "section", { className: "b1p-summary", role: "status", "data-b1p-result": key }, [
            el(doc, "h3", { textContent: `Resultado · ${mock.title}` }),
            el(doc, "div", { className: "b1p-kpi-row" }, [
              el(doc, "div", { className: "b1p-kpi" }, [el(doc, "strong", { textContent: `${sum.bySkill.reading.ok}/${sum.bySkill.reading.total}` }), "Reading"]),
              el(doc, "div", { className: "b1p-kpi" }, [el(doc, "strong", { textContent: `${sum.bySkill.listening.ok}/${sum.bySkill.listening.total}` }), "Listening"]),
              el(doc, "div", { className: "b1p-kpi" }, [el(doc, "strong", { textContent: att.humanReviews.writingScore || "Pendiente" }), "Writing (humana)"]),
              el(doc, "div", { className: "b1p-kpi" }, [el(doc, "strong", { textContent: att.humanReviews.speakingScore || "Pendiente" }), "Speaking (humana)"]),
            ]),
            el(doc, "p", { className: "b1p-note", textContent: data.disclaimer }),
          ])
        );
      }

      // Render Reading & Listening
      for (const pKey of ["reading", "listening"]) {
        const paper = mock.papers[pKey];
        out.push(el(doc, "h3", { className: "b1p-section-h", textContent: `${paper.title} (${paper.items.length} preguntas · ${paper.minutes} min)` }));
        for (const it of paper.items) {
          out.push(renderQuestionCard(it, att, {
            reveal: att.submitted,
            allowHints: !isSimulacro,
            isSimulacro,
            onChange: render,
          }));
        }
      }

      // Render Writing & Speaking (explicitly marked Pendiente de revisión humana)
      out.push(el(doc, "h3", { className: "b1p-section-h", textContent: "Writing (2 partes · 45 min) · Pendiente de revisión humana" }));
      for (const it of mock.papers.writing.items) {
        const ta = el(doc, "textarea", {
          className: "b1p-textarea",
          rows: "6",
          value: att.writing[it.id] || "",
          placeholder: "Escribe tu texto en inglés (~100 palabras)…",
          "aria-label": it.part,
        });
        ta.addEventListener("input", () => { att.writing[it.id] = ta.value; persist(); });
        out.push(
          el(doc, "article", { className: "b1p-qcard" }, [
            el(doc, "div", { className: "b1p-qhead" }, [
              el(doc, "span", { className: "b1p-part-tag", textContent: it.part }),
              el(doc, "span", { className: "b1p-status is-pending", textContent: "Pendiente de revisión humana" }),
            ]),
            el(doc, "p", { className: "b1p-prompt", textContent: it.prompt }),
            ta,
            el(doc, "ul", { className: "b1p-checklist" }, (it.checklist || []).map((c) => el(doc, "li", { textContent: `☐ ${c}` }))),
          ])
        );
      }

      out.push(el(doc, "h3", { className: "b1p-section-h", textContent: "Speaking (4 partes · 10–12 min) · Pendiente de revisión humana" }));
      for (const it of mock.papers.speaking.items) {
        out.push(
          el(doc, "article", { className: "b1p-qcard" }, [
            el(doc, "div", { className: "b1p-qhead" }, [
              el(doc, "span", { className: "b1p-part-tag", textContent: it.part }),
              el(doc, "span", { className: "b1p-status is-pending", textContent: "Simulación / revisión humana" }),
            ]),
            el(doc, "p", { className: "b1p-prompt", textContent: it.prompt }),
            el(doc, "p", { className: "b1p-hint", textContent: it.peerTip }),
          ])
        );
      }

      const submitBtn = el(doc, "button", {
        type: "button",
        className: "b1p-btn b1p-btn-primary",
        "data-b1p-submit": key,
        textContent: att.submitted ? "Nuevo intento" : "Entregar y corregir Reading + Listening",
      });
      submitBtn.addEventListener("click", () => {
        stopTimersAndAudio();
        if (att.submitted) {
          persisted[key] = null;
        } else {
          att.submitted = true;
        }
        persist();
        render();
        container.scrollIntoView?.({ behavior: "smooth", block: "start" });
      });
      out.push(el(doc, "div", { className: "b1p-actions" }, [submitBtn]));
      return out;
    }

    function renderRubricsTab() {
      const rw = data.rubrics.writing;
      const rs = data.rubrics.speaking;
      return [
        el(doc, "section", { className: "b1p-group" }, [
          el(doc, "h2", { textContent: rw.title }),
          el(doc, "ul", { className: "b1p-rubric-list" }, rw.criteria.map((c) => el(doc, "li", {}, [el(doc, "strong", { textContent: `${c.name}: ` }), c.desc]))),
          el(doc, "h3", { textContent: "Ejemplos comentados" }),
          ...rw.samples.map((s) => el(doc, "div", { className: "b1p-sample" }, [el(doc, "strong", { textContent: `${s.level} — ` }), s.comment])),
        ]),
        el(doc, "section", { className: "b1p-group" }, [
          el(doc, "h2", { textContent: rs.title }),
          el(doc, "ul", { className: "b1p-rubric-list" }, rs.criteria.map((c) => el(doc, "li", {}, [el(doc, "strong", { textContent: `${c.name}: ` }), c.desc]))),
          el(doc, "p", { className: "b1p-note", textContent: rs.humanReviewNote }),
        ]),
        el(doc, "p", { className: "b1p-note", textContent: data.disclaimer }),
      ];
    }

    function render() {
      const tabs = [
        ["diag", "Diagnóstico"],
        ["parts", "Práctica por partes"],
        ["mock-a", "Simulacro A"],
        ["mock-b", "Simulacro B"],
        ["rubrics", "Rúbricas y guía"],
      ];
      const nav = el(doc, "div", { className: "b1p-tabs", role: "tablist", "aria-label": "Secciones de preparación B1 Preliminary" },
        tabs.map(([id, label]) => {
          const b = el(doc, "button", {
            type: "button",
            role: "tab",
            className: `b1p-tab${activeTab === id ? " is-active" : ""}`,
            "aria-selected": activeTab === id ? "true" : "false",
            "data-b1p-tab": id,
            textContent: label,
          });
          b.addEventListener("click", () => {
            stopTimersAndAudio();
            activeTab = id;
            activePartSampleId = null;
            persist();
            render();
          });
          return b;
        })
      );

      const topRow = el(doc, "header", { className: "b1p-header" }, [
        el(doc, "div", {}, [
          el(doc, "h1", { className: "b1p-title", textContent: "Preparación B1 Preliminary" }),
          el(doc, "p", { className: "b1p-muted", textContent: "Diagnóstico de preparación con material inédito · Anki entrena recuperación; estos certámenes miden desempeño nuevo." }),
        ]),
        el(doc, "div", { className: "b1p-header-links" }, [
          el(doc, "a", { href: "#ingles-anki", className: "b1p-btn b1p-btn-secondary", textContent: "Repasar en Anki B1" }),
          onClose ? (() => {
            const back = el(doc, "button", { type: "button", className: "b1p-btn b1p-btn-secondary", textContent: "← Certámenes" });
            back.addEventListener("click", () => { stopTimersAndAudio(); onClose(); });
            return back;
          })() : null,
        ]),
      ]);

      let content;
      if (activeTab === "parts") content = renderPartsTab();
      else if (activeTab === "mock-a") content = renderMockTab("A");
      else if (activeTab === "mock-b") content = renderMockTab("B");
      else if (activeTab === "rubrics") content = renderRubricsTab();
      else content = renderDiagTab();

      container.replaceChildren(el(doc, "div", { className: "b1p-wrap" }, [topRow, nav, el(doc, "div", { className: "b1p-body" }, content)]));
    }

    render();
    return stopTimersAndAudio;
  }

  root.ReadBookB1Preliminary = { mount, STORAGE_KEY };
})(typeof window !== "undefined" ? window : this);
