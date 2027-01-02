/* ==========================================================================
   Preparación B1 Preliminary (diagnóstico, práctica por partes, simulacros A/B
   y rúbricas con revisión humana explícita). Sin afiliación oficial Cambridge.
   ========================================================================== */
(function (root) {
  "use strict";

  const STORAGE_KEY = "readbook_b1_prelim_v1";
  const SVG_NS = "http://www.w3.org/2000/svg";
  const PAPER_KEYS = ["reading", "listening", "writing", "speaking"];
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

  function svgEl(doc, tag, attrs = {}, text = null) {
    const node = doc.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    if (text !== null) node.textContent = text;
    return node;
  }

  // Iconos SVG neutros e uniformes para Listening Parte 1 (sin pistas visuales de la clave)
  function renderVisualSvg(doc, visual) {
    const svg = svgEl(doc, "svg", {
      viewBox: "0 0 80 64",
      class: "b1p-vis-svg",
      "aria-hidden": "true",
      focusable: "false",
    });
    const stroke = "currentColor";
    const bg = svgEl(doc, "rect", { x: 4, y: 4, width: 72, height: 56, rx: 10, fill: "none", stroke, "stroke-width": 1.6, opacity: 0.35 });
    svg.appendChild(bg);

    const { kind, value } = visual || {};
    if (kind === "clock") {
      svg.appendChild(svgEl(doc, "circle", { cx: 40, cy: 26, r: 14, fill: "none", stroke, "stroke-width": 2 }));
      svg.appendChild(svgEl(doc, "line", { x1: 40, y1: 26, x2: 40, y2: 18, stroke, "stroke-width": 2, "stroke-linecap": "round" }));
      svg.appendChild(svgEl(doc, "line", { x1: 40, y1: 26, x2: 48, y2: 26, stroke, "stroke-width": 2, "stroke-linecap": "round" }));
      svg.appendChild(svgEl(doc, "text", { x: 40, y: 53, "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: stroke }, value));
    } else if (kind === "jacket") {
      const fillMap = { blue: "#2563eb", green: "#16a34a", black: "#1f2937" };
      const fill = fillMap[value] || "#6b7280";
      svg.appendChild(svgEl(doc, "path", {
        d: "M28 14 L35 12 L40 16 L45 12 L52 14 L60 28 L52 32 L49 26 L49 52 L31 52 L31 26 L28 32 L20 28 Z",
        fill, stroke: "#111827", "stroke-width": 1.5, "stroke-linejoin": "round",
      }));
    } else if (kind === "gate") {
      svg.appendChild(svgEl(doc, "rect", { x: 18, y: 14, width: 44, height: 36, rx: 6, fill: "none", stroke, "stroke-width": 2 }));
      svg.appendChild(svgEl(doc, "text", { x: 40, y: 27, "text-anchor": "middle", "font-size": 8, "font-weight": 600, fill: stroke }, "GATE"));
      svg.appendChild(svgEl(doc, "text", { x: 40, y: 44, "text-anchor": "middle", "font-size": 16, "font-weight": 700, fill: stroke }, value));
    } else if (kind === "calendar") {
      const [line1, line2] = String(value || "").split("\n");
      svg.appendChild(svgEl(doc, "rect", { x: 18, y: 14, width: 44, height: 38, rx: 5, fill: "none", stroke, "stroke-width": 2 }));
      svg.appendChild(svgEl(doc, "line", { x1: 18, y1: 26, x2: 62, y2: 26, stroke, "stroke-width": 2 }));
      svg.appendChild(svgEl(doc, "text", { x: 40, y: 23, "text-anchor": "middle", "font-size": 8, "font-weight": 700, fill: stroke }, line1 || ""));
      svg.appendChild(svgEl(doc, "text", { x: 40, y: 44, "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: stroke }, line2 || ""));
    } else if (kind === "place" || kind === "venue") {
      const txtMap = { post: "POST", gym: "GYM", airport: "BUS", stadium: "STD", cancel: "OFF", indoor: "IN" };
      svg.appendChild(svgEl(doc, "path", { d: "M16 48 L16 26 L40 14 L64 26 L64 48 Z", fill: "none", stroke, "stroke-width": 2, "stroke-linejoin": "round" }));
      svg.appendChild(svgEl(doc, "text", { x: 40, y: 41, "text-anchor": "middle", "font-size": 11, "font-weight": 700, fill: stroke }, txtMap[value] || "LOC"));
    } else if (kind === "food" || kind === "habit") {
      const txtMap = { chicken: "CHK", salmon: "FISH", soup: "SOUP", walk: "WALK", coffee: "CAFÉ", water: "H2O" };
      svg.appendChild(svgEl(doc, "ellipse", { cx: 40, cy: 36, rx: 22, ry: 12, fill: "none", stroke, "stroke-width": 2 }));
      svg.appendChild(svgEl(doc, "text", { x: 40, y: 40, "text-anchor": "middle", "font-size": 10, "font-weight": 700, fill: stroke }, txtMap[value] || ""));
    } else {
      const fallback = {
        lunch: "MEAL", museum: "ART", bike: "BIKE",
        bottle: "BOTTLE", cups: "CUPS", towels: "×2",
        lang: "ABC", exp: "5 YR", sheet: "GRID",
        cash: "CASH", box: "BOX", phone: "3 WK",
        mute: "MUTE", music: "MAX", restart: "↻",
      };
      svg.appendChild(svgEl(doc, "circle", { cx: 40, cy: 32, r: 18, fill: "none", stroke, "stroke-width": 2 }));
      svg.appendChild(svgEl(doc, "text", { x: 40, y: 36, "text-anchor": "middle", "font-size": 9, "font-weight": 700, fill: stroke }, fallback[value] || String(value || "").slice(0, 5).toUpperCase()));
    }
    return svg;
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
    let activeTab = persisted.lastTab || "diag";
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
          mode: defaultMode,
          answers: {},
          writing: {},
          plays: {},
          submitted: false,
          started: false,
          paperDeadlines: {},
          paperExpired: {},
          paperSubmitted: {},
          humanReviews: {},
        };
      }
      const a = persisted[key];
      a.answers = a.answers && typeof a.answers === "object" ? a.answers : {};
      a.writing = a.writing && typeof a.writing === "object" ? a.writing : {};
      a.plays = a.plays && typeof a.plays === "object" ? a.plays : {};
      a.paperDeadlines = a.paperDeadlines && typeof a.paperDeadlines === "object" ? a.paperDeadlines : {};
      a.paperExpired = a.paperExpired && typeof a.paperExpired === "object" ? a.paperExpired : {};
      a.paperSubmitted = a.paperSubmitted && typeof a.paperSubmitted === "object" ? a.paperSubmitted : {};
      a.humanReviews = a.humanReviews && typeof a.humanReviews === "object" ? a.humanReviews : {};
      return a;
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

    function checkDeadlines(key) {
      const att = getAttempt(key);
      if (att.mode !== "simulacro" || !att.started) return false;
      const now = Date.now();
      let changed = false;
      for (const pk of PAPER_KEYS) {
        const deadline = Number(att.paperDeadlines[pk]);
        if (deadline > 0 && now >= deadline && !att.paperExpired[pk]) {
          att.paperExpired[pk] = true;
          att.paperSubmitted[pk] = true;
          changed = true;
        }
      }
      if (PAPER_KEYS.every((pk) => att.paperSubmitted[pk]) && !att.submitted) {
        att.submitted = true;
        changed = true;
      }
      if (changed) persist();
      return changed;
    }

    function startPaperTicker(key) {
      const att = getAttempt(key);
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
      if (att.mode !== "simulacro" || !att.started || att.submitted) return;
      timerId = setInterval(() => {
        if (att.mode !== "simulacro" || att.submitted) {
          stopTimersAndAudio();
          return;
        }
        const now = Date.now();
        let expiredNow = false;
        for (const pk of PAPER_KEYS) {
          const dl = Number(att.paperDeadlines[pk] || 0);
          const rem = dl ? Math.max(0, Math.ceil((dl - now) / 1000)) : 0;
          const badge = container.querySelector(`[data-b1p-paper-timer="${key}:${pk}"]`);
          if (badge) {
            badge.textContent = att.paperExpired[pk]
              ? "Tiempo agotado · Prueba bloqueada"
              : att.paperSubmitted[pk]
                ? "Prueba entregada"
                : `Tiempo restante: ${formatClock(rem)}`;
          }
          if (dl && now >= dl && !att.paperExpired[pk]) {
            att.paperExpired[pk] = true;
            att.paperSubmitted[pk] = true;
            expiredNow = true;
          }
        }
        if (expiredNow) {
          if (PAPER_KEYS.every((pk) => att.paperSubmitted[pk])) att.submitted = true;
          persist();
          render();
        }
      }, 1000);
    }

    function findItemById(sampleId) {
      for (const mKey of ["A", "B"]) {
        const m = data.mocks[mKey];
        for (const pKey of PAPER_KEYS) {
          const hit = (m.papers[pKey]?.items || []).find((it) => it.id === sampleId);
          if (hit) return { item: hit, paper: pKey, mock: m };
        }
      }
      return null;
    }

    function renderAudioControls(item, att, isSimulacro, showTranscript, locked) {
      const playsUsed = Number(att.plays[item.id] || 0);
      const limit = isSimulacro ? 2 : 99;
      const exhausted = isSimulacro && playsUsed >= limit;
      const playBtn = el(doc, "button", {
        type: "button",
        className: "b1p-btn b1p-btn-secondary",
        "data-b1p-play": item.id,
        disabled: Boolean(locked || exhausted),
        textContent: isSimulacro
          ? (exhausted ? "2 escuchas usadas" : `▶ Reproducir (${Math.max(0, limit - playsUsed)} disp.)`)
          : "▶ Reproducir audio",
      });
      playBtn.addEventListener("click", () => {
        if (locked) return;
        if (isSimulacro && Number(att.plays[item.id] || 0) >= limit) return;
        att.plays[item.id] = Number(att.plays[item.id] || 0) + 1;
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

    function renderQuestionCard(item, att, { reveal, locked, allowHints, isSimulacro, onChange }) {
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
      if (item.text && !item.usesSharedTexts) {
        nodes.push(el(doc, "blockquote", { className: "b1p-passage", textContent: item.text }));
      }
      if (item.audio) {
        // CRÍTICO: transcripción oculta hasta entregar o vencer la prueba (reveal === true)
        nodes.push(renderAudioControls(item, att, isSimulacro, reveal, locked));
      }
      nodes.push(el(doc, "p", { className: "b1p-prompt", textContent: item.prompt }));

      if (allowHints && !reveal && item.hint) {
        nodes.push(el(doc, "p", { className: "b1p-hint", textContent: `Pista: ${item.hint}` }));
      }

      if (item.type === "mc") {
        const isVisual = Boolean(item.visualChoices && item.options.every((o) => o.visual));
        const isMatch8 = Boolean(item.usesSharedTexts && item.options.length === 8);
        const optWrap = el(doc, "div", {
          className: isVisual ? "b1p-vis-grid" : isMatch8 ? "b1p-match-grid" : "b1p-options",
          role: "group",
          "aria-label": item.prompt,
        });
        for (const opt of item.options) {
          const isSel = userVal === opt.id;
          const isCorrOpt = reveal && opt.id === item.correctOptionId;
          const isWrongSel = reveal && isSel && opt.id !== item.correctOptionId;
          const btnChildren = isVisual
            ? [
              renderVisualSvg(doc, opt.visual),
              el(doc, "span", { className: "b1p-vis-caption", textContent: `${isCorrOpt ? "✓ " : isWrongSel ? "✗ " : ""}${opt.id.toUpperCase()}) ${opt.text}` }),
            ]
            : [`${isCorrOpt ? "✓ " : isWrongSel ? "✗ " : ""}${opt.id.toUpperCase()}) ${opt.text}`];
          const oBtn = el(doc, "button", {
            type: "button",
            className: `b1p-opt${isVisual ? " b1p-vis-card" : ""}${isSel ? " is-selected" : ""}${isCorrOpt ? " is-correct" : ""}${isWrongSel ? " is-wrong" : ""}`,
            "data-b1p-opt": `${item.id}:${opt.id}`,
            "aria-pressed": isSel ? "true" : "false",
            "aria-label": isVisual ? `${opt.id.toUpperCase()}: ${opt.visual.alt} (${opt.text})` : null,
            disabled: Boolean(locked),
          }, btnChildren);
          oBtn.addEventListener("click", () => {
            if (locked) return;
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
          disabled: Boolean(locked),
          "aria-label": item.prompt,
        });
        inp.addEventListener("input", () => {
          if (locked) return;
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

    function renderSharedReadingTexts(texts) {
      if (!Array.isArray(texts) || !texts.length) return null;
      return el(doc, "section", { className: "b1p-shared-texts", "aria-label": "Ocho textos compartidos de Reading Parte 2" }, [
        el(doc, "strong", { textContent: "Reading · Parte 2 — Ocho textos compartidos (elige entre A–H para cada persona)" }),
        el(doc, "div", { className: "b1p-shared-grid" }, texts.map((t) =>
          el(doc, "article", { className: "b1p-shared-card", "data-b1p-r2-text": t.label }, [
            el(doc, "strong", { textContent: `${t.label}. ${t.title}` }),
            el(doc, "span", { textContent: t.body }),
          ])
        )),
      ]);
    }

    function renderSpeakingPhoto(photo, assetBasePath) {
      if (!photo || !photo.src) return null;
      return el(doc, "figure", { className: "b1p-photo-card" }, [
        el(doc, "img", {
          src: `${assetBasePath}${photo.src}`,
          alt: photo.alt || "Fotografía real para Speaking Parte 2",
          loading: "eager",
        }),
        el(doc, "figcaption", {}, [
          `Foto real: ${photo.author} · Licencia `,
          el(doc, "a", { href: photo.licenseUrl, target: "_blank", rel: "noopener noreferrer", className: "b1p-link", textContent: photo.license }),
          " · ",
          el(doc, "a", { href: photo.sourceUrl, target: "_blank", rel: "noopener noreferrer", className: "b1p-link", textContent: "Wikimedia Commons" }),
        ]),
      ]);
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
      const locked = Boolean(att.submitted);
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
            el(doc, "p", { className: "b1p-note", "data-b1p-anki-separation": "1", textContent: "El historial FSRS de Anki se almacena por separado de los resultados de simulacro B1. Sin revisor humano, las puntuaciones de Writing y Speaking permanecen orientativas / pendientes." }),
            el(doc, "p", { className: "b1p-note", textContent: data.disclaimer }),
          ])
        );
      }

      for (const it of diag.items) {
        body.push(renderQuestionCard(it, att, {
          reveal: locked,
          locked,
          allowHints: !locked,
          isSimulacro: false,
          onChange: render,
        }));
      }

      const wTa = el(doc, "textarea", {
        className: "b1p-textarea",
        rows: "4",
        placeholder: "Escribe tu respuesta breve en inglés (40–60 palabras)…",
        value: att.writing[diag.writingPrompt.id] || "",
        disabled: locked,
        "aria-label": "Respuesta escrita de diagnóstico",
      });
      wTa.addEventListener("input", () => { if (!locked) { att.writing[diag.writingPrompt.id] = wTa.value; persist(); } });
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
        if (att.submitted) persisted.diag = null;
        else att.submitted = true;
        persist();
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
          el(doc, "p", { textContent: "Explora cada tipo de tarea oficial de B1 Preliminary en modo práctica (sin reloj, con pistas y evidencia)." }),
        ]),
      ];

      if (activePartSampleId) {
        const found = findItemById(activePartSampleId);
        if (found) {
          const closeBtn = el(doc, "button", { type: "button", className: "b1p-btn b1p-btn-secondary", textContent: "← Volver a la lista de partes" });
          closeBtn.addEventListener("click", () => { activePartSampleId = null; render(); });
          out.push(closeBtn);
          if (found.paper === "reading" || found.paper === "listening") {
            if (found.item.usesSharedTexts) {
              out.push(renderSharedReadingTexts(found.mock.papers.reading.part2Texts));
            }
            const revealed = Boolean(att.answers[`__rev:${found.item.id}`]);
            out.push(renderQuestionCard(found.item, att, {
              reveal: revealed,
              locked: false,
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
                found.item.photo ? renderSpeakingPhoto(found.item.photo, assetBase) : null,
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

      if (att.started && isSimulacro) checkDeadlines(key);

      const modeRow = el(doc, "div", { className: "b1p-mode-bar" }, [
        el(doc, "span", { textContent: "Modo:" }),
        el(doc, "button", {
          type: "button",
          className: `b1p-chip${isSimulacro ? " is-active" : ""}`,
          "data-b1p-mode": "simulacro",
          "aria-pressed": isSimulacro ? "true" : "false",
          disabled: Boolean(att.started || att.submitted),
          textContent: "Simulacro (relojes por prueba · 2 escuchas)",
        }),
        el(doc, "button", {
          type: "button",
          className: `b1p-chip${!isSimulacro ? " is-active" : ""}`,
          "data-b1p-mode": "practica",
          "aria-pressed": !isSimulacro ? "true" : "false",
          disabled: Boolean(att.started || att.submitted),
          textContent: "Práctica con pistas (sin reloj)",
        }),
      ]);
      const [, simBtn, pracBtn] = modeRow.children;
      simBtn.addEventListener("click", () => { if (!att.started && !att.submitted) { att.mode = "simulacro"; persist(); render(); } });
      pracBtn.addEventListener("click", () => {
        if (!att.started && !att.submitted) {
          att.mode = "practica";
          stopTimersAndAudio();
          persist();
          render();
        }
      });

      const out = [
        el(doc, "div", { className: "b1p-intro" }, [
          el(doc, "h2", { textContent: mock.title }),
          el(doc, "p", { textContent: `Modalidad representada: ${data.modality || "B1 Preliminary"}. ${mock.disclaimer}` }),
          el(doc, "p", { className: "b1p-muted", textContent: "Reading: 6 partes (32 preg., 45 min) · Listening: 4 partes (25 preg., ~30 min, 2 escuchas) · Writing: 2 partes (45 min) · Speaking: 4 partes (10–12 min)." }),
          el(doc, "p", { className: "b1p-policy", textContent: data.expiryPolicy || "" }),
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
          att.paperDeadlines = {};
          att.paperExpired = {};
          att.paperSubmitted = {};
          persist();
          render();
        });
        out.push(
          el(doc, "div", { className: "b1p-start-box" }, [
            el(doc, "p", { textContent: isSimulacro
              ? "En modo Simulacro el reloj de cada prueba arranca cuando la inicias. Recargar o cambiar de pestaña no lo reinicia. Las respuestas, transcripciones y evidencias permanecen ocultas hasta entregar o vencer."
              : "En modo Práctica puedes consultar pistas, trabajar sin reloj y reproducir los audios sin límite." }),
            startBtn,
          ])
        );
        return out;
      }

      if (isSimulacro && !att.submitted) {
        startPaperTicker(key);
      }

      if (att.submitted || Object.values(att.paperExpired).some(Boolean)) {
        const objItems = [...mock.papers.reading.items, ...mock.papers.listening.items];
        const sum = computeDiagnosticSummary(objItems, att);
        out.push(
          el(doc, "section", { className: "b1p-summary", role: "status", "data-b1p-result": key }, [
            el(doc, "h3", { textContent: `Resultado · ${mock.title}` }),
            el(doc, "div", { className: "b1p-kpi-row" }, [
              el(doc, "div", { className: "b1p-kpi" }, [el(doc, "strong", { textContent: `${sum.bySkill.reading.ok}/${sum.bySkill.reading.total}` }), att.paperExpired.reading ? "Reading (vencido)" : "Reading"]),
              el(doc, "div", { className: "b1p-kpi" }, [el(doc, "strong", { textContent: `${sum.bySkill.listening.ok}/${sum.bySkill.listening.total}` }), att.paperExpired.listening ? "Listening (vencido)" : "Listening"]),
              el(doc, "div", { className: "b1p-kpi" }, [el(doc, "strong", { textContent: att.humanReviews.writingScore || "Pendiente" }), "Writing (revisión humana)"]),
              el(doc, "div", { className: "b1p-kpi" }, [el(doc, "strong", { textContent: att.humanReviews.speakingScore || "Pendiente" }), "Speaking (revisión humana)"]),
            ]),
            el(doc, "p", { className: "b1p-note", "data-b1p-anki-separation": "1", textContent: "El historial FSRS de Anki se almacena por separado de los resultados de simulacro B1. Sin revisor humano, las puntuaciones de Writing y Speaking permanecen orientativas / pendientes." }),
            el(doc, "p", { className: "b1p-note", textContent: data.disclaimer }),
          ])
        );
      }

      function pendingPaper(pKey, title) {
        if (!isSimulacro || att.submitted || att.paperSubmitted[pKey] || att.paperDeadlines[pKey] > 0) return false;
        const startPaper = el(doc, "button", {
          type: "button",
          className: "b1p-btn b1p-btn-primary",
          "data-b1p-start-paper": pKey,
          textContent: `Iniciar ${title}`,
        });
        startPaper.addEventListener("click", () => {
          att.paperDeadlines[pKey] = Date.now() + Number(mock.papers[pKey].minutes) * 60 * 1000;
          persist();
          render();
          container.querySelector(`[data-b1p-paper-timer="${key}:${pKey}"]`)?.focus();
        });
        out.push(el(doc, "div", { className: "b1p-paper-bar" }, [
          el(doc, "h3", { className: "b1p-section-h", style: "margin:0;", textContent: title }),
          startPaper,
        ]));
        return true;
      }

      // Render Reading & Listening con reloj persistente y bloqueo individual / post-entrega
      for (const pKey of ["reading", "listening"]) {
        const paper = mock.papers[pKey];
        if (pendingPaper(pKey, paper.title)) continue;
        const paperExpired = Boolean(isSimulacro && att.paperExpired[pKey]);
        const paperDone = Boolean(att.submitted || (isSimulacro && att.paperSubmitted[pKey]));
        const paperLocked = Boolean(paperDone);
        const dl = Number(att.paperDeadlines[pKey] || 0);
        const rem = dl ? Math.max(0, Math.ceil((dl - Date.now()) / 1000)) : paper.minutes * 60;

        out.push(el(doc, "div", { className: "b1p-paper-bar" }, [
          el(doc, "h3", { className: "b1p-section-h", style: "margin:0;", textContent: `${paper.title} (${paper.items.length} preguntas · ${paper.minutes} min)` }),
          isSimulacro
            ? el(doc, "span", {
              className: "b1p-timer",
              "data-b1p-paper-timer": `${key}:${pKey}`,
              role: "timer",
              tabindex: "-1",
              textContent: paperExpired ? "Tiempo agotado · Prueba bloqueada" : paperDone ? "Prueba entregada" : `Tiempo restante: ${formatClock(rem)}`,
            })
            : null,
        ]));
        if (paperExpired) {
          out.push(el(doc, "div", { className: "b1p-expired-banner", role: "alert", "data-b1p-expired": `${key}:${pKey}`, textContent: `Tiempo agotado en ${paper.title}. Se bloqueó la edición y se conservó lo respondido para corregirlo.` }));
        }
        if (pKey === "listening" && data.audioProvenance?.disclosure) {
          out.push(el(doc, "p", { className: "b1p-note", "data-b1p-audio-disclosure": "tts", textContent: `Origen del audio: ${data.audioProvenance.disclosure} Variante: ${data.audioProvenance.variant}.` }));
        }

        let r2HeaderRendered = false;
        for (const it of paper.items) {
          if (pKey === "reading" && it.usesSharedTexts && !r2HeaderRendered) {
            out.push(renderSharedReadingTexts(paper.part2Texts));
            r2HeaderRendered = true;
          }
          out.push(renderQuestionCard(it, att, {
            reveal: paperDone,
            locked: paperLocked,
            allowHints: !isSimulacro,
            isSimulacro,
            onChange: render,
          }));
        }
      }

      // Writing (revisión humana separada + bloqueo al vencer o entregar)
      if (!pendingPaper("writing", "Writing")) {
        const wExpired = Boolean(isSimulacro && att.paperExpired.writing);
        const wLocked = Boolean(att.submitted || (isSimulacro && att.paperSubmitted.writing));
        const wRem = att.paperDeadlines.writing ? Math.max(0, Math.ceil((Number(att.paperDeadlines.writing) - Date.now()) / 1000)) : 45 * 60;
        out.push(el(doc, "div", { className: "b1p-paper-bar" }, [
          el(doc, "h3", { className: "b1p-section-h", style: "margin:0;", textContent: "Writing (2 partes · 45 min) · Pendiente de revisión humana" }),
          isSimulacro ? el(doc, "span", { className: "b1p-timer", "data-b1p-paper-timer": `${key}:writing`, role: "timer", tabindex: "-1", textContent: wExpired ? "Tiempo agotado · Prueba bloqueada" : wLocked ? "Prueba entregada" : `Tiempo restante: ${formatClock(wRem)}` }) : null,
        ]));
        if (wExpired) {
          out.push(el(doc, "div", { className: "b1p-expired-banner", role: "alert", textContent: "Tiempo agotado en Writing. Borrador conservado y bloqueado para revisión humana." }));
        }
        for (const it of mock.papers.writing.items) {
          const ta = el(doc, "textarea", {
            className: "b1p-textarea",
            rows: "6",
            value: att.writing[it.id] || "",
            disabled: wLocked,
            placeholder: "Intento 1 · Escribe tu texto en inglés (~100 palabras)…",
            "aria-label": `${it.part} (intento 1)`,
          });
          ta.addEventListener("input", () => { if (!wLocked) { att.writing[it.id] = ta.value; persist(); } });
          att.writingRevision = att.writingRevision && typeof att.writingRevision === "object" ? att.writingRevision : {};
          const ta2 = el(doc, "textarea", {
            className: "b1p-textarea",
            rows: "5",
            value: att.writingRevision[it.id] || "",
            disabled: wLocked,
            "data-b1p-writing-v2": it.id,
            placeholder: "Intento 2 (revisión mejorada tras comprobar el checklist)…",
            "aria-label": `${it.part} (intento 2)`,
          });
          ta2.addEventListener("input", () => { if (!wLocked) { att.writingRevision[it.id] = ta2.value; persist(); } });
          out.push(
            el(doc, "article", { className: "b1p-qcard" }, [
              el(doc, "div", { className: "b1p-qhead" }, [
                el(doc, "span", { className: "b1p-part-tag", textContent: it.part }),
                el(doc, "span", { className: "b1p-status is-pending", textContent: "Pendiente de revisión humana" }),
              ]),
              el(doc, "p", { className: "b1p-prompt", textContent: it.prompt }),
              el(doc, "label", { className: "b1p-note", textContent: "Intento 1 (borrador inicial)" }),
              ta,
              el(doc, "label", { className: "b1p-note", textContent: "Intento 2 (versión revisada para comparar con la rúbrica; autoevaluación ≠ revisión humana)" }),
              ta2,
              el(doc, "ul", { className: "b1p-checklist" }, (it.checklist || []).map((c) => el(doc, "li", { textContent: `☐ ${c}` }))),
            ])
          );
        }

      }

      // Speaking (foto real CC0 en Parte 2 + revisión humana separada)
      if (!pendingPaper("speaking", "Speaking")) {
        const sExpired = Boolean(isSimulacro && att.paperExpired.speaking);
        const sLocked = Boolean(att.submitted || (isSimulacro && att.paperSubmitted.speaking));
        const sRem = att.paperDeadlines.speaking ? Math.max(0, Math.ceil((Number(att.paperDeadlines.speaking) - Date.now()) / 1000)) : 12 * 60;
        out.push(el(doc, "div", { className: "b1p-paper-bar" }, [
          el(doc, "h3", { className: "b1p-section-h", style: "margin:0;", textContent: "Speaking (4 partes · 10–12 min) · Pendiente de revisión humana" }),
          isSimulacro ? el(doc, "span", { className: "b1p-timer", "data-b1p-paper-timer": `${key}:speaking`, role: "timer", tabindex: "-1", textContent: sExpired ? "Tiempo agotado · Prueba bloqueada" : sLocked ? "Prueba entregada" : `Tiempo restante: ${formatClock(sRem)}` }) : null,
        ]));
        for (const it of mock.papers.speaking.items) {
          out.push(
            el(doc, "article", { className: "b1p-qcard" }, [
              el(doc, "div", { className: "b1p-qhead" }, [
                el(doc, "span", { className: "b1p-part-tag", textContent: it.part }),
                el(doc, "span", { className: "b1p-status is-pending", textContent: "Pendiente de revisión humana" }),
              ]),
              it.photo ? renderSpeakingPhoto(it.photo, assetBase) : null,
              el(doc, "p", { className: "b1p-prompt", textContent: it.prompt }),
              el(doc, "p", { className: "b1p-hint", textContent: it.peerTip }),
            ])
          );
        }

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
          for (const pk of PAPER_KEYS) att.paperSubmitted[pk] = true;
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
          el(doc, "p", { className: "b1p-muted", textContent: `Modalidad: ${data.modality || "B1 Preliminary"} · Material original de práctica y simulacro (sin certificación oficial).` }),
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
