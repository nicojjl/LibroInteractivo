"use strict";

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.ReadBookWritingCourse = factory();
    if (typeof document !== "undefined") {
      document.addEventListener("DOMContentLoaded", () => root.ReadBookWritingCourse.mount());
    }
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  const STORAGE_KEY = "pybook.ingles.writingCourse.v1";

  function countWords(text) {
    const clean = String(text || "").trim();
    if (!clean) return 0;
    return clean.split(/\s+/).length;
  }

  function diffWords(beforeText, afterText) {
    const a = String(beforeText || "").trim() ? String(beforeText).trim().split(/\s+/) : [];
    const b = String(afterText || "").trim() ? String(afterText).trim().split(/\s+/) : [];
    const n = a.length;
    const m = b.length;
    const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
    for (let i = n - 1; i >= 0; i--) {
      for (let j = m - 1; j >= 0; j--) {
        dp[i][j] = a[i] === b[j] ? 1 + dp[i + 1][j + 1] : Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
    const ops = [];
    let i = 0;
    let j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        ops.push({ type: "same", word: a[i] });
        i++;
        j++;
      } else if (dp[i + 1][j] >= dp[i][j + 1]) {
        ops.push({ type: "del", word: a[i] });
        i++;
      } else {
        ops.push({ type: "add", word: b[j] });
        j++;
      }
    }
    while (i < n) ops.push({ type: "del", word: a[i++] });
    while (j < m) ops.push({ type: "add", word: b[j++] });
    return {
      ops,
      added: ops.filter((o) => o.type === "add").length,
      removed: ops.filter((o) => o.type === "del").length,
      beforeWords: n,
      afterWords: m
    };
  }

  function buildAiPrompt(opts) {
    const level = opts?.level || "B1";
    const typeLabel = opts?.typeLabel || "Writing";
    const wordTarget = Array.isArray(opts?.wordTarget) ? `${opts.wordTarget[0]}–${opts.wordTarget[1]} palabras` : "extensión adecuada al nivel";
    const promptText = String(opts?.prompt || "").trim();
    const userText = String(opts?.userText || "").trim();
    const rubric = opts?.rubric || {};
    const criteriaLines = Object.entries(rubric).map(([name, bands]) => {
      const top = bands && (bands["5"] || bands[5]) ? `5: ${bands["5"] || bands[5]}` : "";
      const mid = bands && (bands["3"] || bands[3]) ? `3: ${bands["3"] || bands[3]}` : "";
      return `- ${name} (0–5): ${mid} | ${top}`;
    });
    return [
      `Evalúa este texto de inglés de nivel ${level} (${typeLabel}, objetivo: ${wordTarget}).`,
      "IMPORTANTE: Entrega una evaluación orientativa (no oficial), señala fortalezas, errores concretos (gramática, léxico, registro, cohesión) y sugiere cómo mejorarlo sin reescribirlo todo por completo.",
      "",
      "Consigna:",
      promptText,
      "",
      "Rúbrica de referencia (0–5 por criterio):",
      ...(criteriaLines.length ? criteriaLines : ["- Contenido (0–5)", "- Logro comunicativo (0–5)", "- Organización (0–5)", "- Lenguaje (0–5)"]),
      "",
      `Texto del estudiante (${countWords(userText)} palabras):`,
      userText || "(Sin texto todavía)"
    ].join("\n");
  }

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function loadStore() {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      return raw ? JSON.parse(raw) : { tasks: {} };
    } catch {
      return { tasks: {} };
    }
  }

  function saveStore(store) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch {
      // Sin almacenamiento disponible
    }
  }

  function mount() {
    const app = document.getElementById("wc-app");
    const themeSel = document.getElementById("wc-theme");
    if (!app) return;

    if (themeSel) {
      const savedTheme = window.localStorage.getItem("pybook.theme") || "paper";
      document.documentElement.dataset.theme = savedTheme;
      themeSel.value = savedTheme;
      themeSel.addEventListener("change", () => {
        document.documentElement.dataset.theme = themeSel.value;
        window.localStorage.setItem("pybook.theme", themeSel.value);
      });
    }

    const tasks = window.ReadBookWritingCourseData?.tasks || [];
    const rubricsByLevel = window.ReadBookExamRubrics?.levels || {};
    const store = loadStore();

    let activeLevel = "A1";
    let activeTaskId = tasks[0]?.id || "";
    let activeStage = "v1";

    const stages = [
      ["plan", "1. Plan"],
      ["v1", "2. Borrador v1"],
      ["model", "3. Modelo comentado"],
      ["rubric", "4. Rúbrica 0–5"],
      ["v2", "5. Reescritura v2"],
      ["compare", "6. Comparar versiones"],
      ["ai", "Corrección con IA (sin clave)"]
    ];

    const getTaskState = (id) => {
      store.tasks[id] = store.tasks[id] || {
        plan: {},
        v1: "",
        v1Saved: false,
        revisionId: "",
        v2: "",
        review: null,
        scores: { Contenido: 3, "Logro comunicativo": 3, Organización: 3, Lenguaje: 3 },
        aiFeedback: ""
      };
      return store.tasks[id];
    };

    const makeRevisionId = (taskId, text) => {
      const s = String(text || "");
      let h = 2166136261;
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return `${taskId}-rev-${(h >>> 0).toString(16)}`;
    };

    const render = () => {
      app.replaceChildren();
      const header = el("section", "", "wc-header");
      header.append(
        el("h1", "Curso de Writing A1–C2"),
        el("p", "Practica todos los tipos de texto de las especificaciones: modelo comentado, plan, borrador, rúbrica 0–5, reescritura y comparación de versiones.", "wc-sub")
      );
      app.append(header);

      const controls = el("section", "", "wc-controls");
      const levelWrap = el("div", "", "wc-field");
      const levelLabel = el("label", "Nivel MCER");
      levelLabel.htmlFor = "wc-level-select";
      const levelSelect = el("select");
      levelSelect.id = "wc-level-select";
      for (const lvl of ["A1", "A2", "B1", "B2", "C1", "C2"]) {
        const opt = el("option", lvl);
        opt.value = lvl;
        levelSelect.append(opt);
      }
      levelSelect.value = activeLevel;

      const taskWrap = el("div", "", "wc-field");
      const taskLabel = el("label", "Tipo de texto");
      taskLabel.htmlFor = "wc-task-select";
      const taskSelect = el("select");
      taskSelect.id = "wc-task-select";
      const levelTasks = tasks.filter((t) => t.level === activeLevel);
      if (!levelTasks.some((t) => t.id === activeTaskId)) {
        activeTaskId = levelTasks[0]?.id || "";
      }
      for (const t of levelTasks) {
        const opt = el("option", t.typeLabel);
        opt.value = t.id;
        taskSelect.append(opt);
      }
      taskSelect.value = activeTaskId;

      levelSelect.addEventListener("change", () => {
        activeLevel = levelSelect.value;
        const nextTasks = tasks.filter((t) => t.level === activeLevel);
        activeTaskId = nextTasks[0]?.id || "";
        render();
      });
      taskSelect.addEventListener("change", () => {
        activeTaskId = taskSelect.value;
        render();
      });

      levelWrap.append(levelLabel, levelSelect);
      taskWrap.append(taskLabel, taskSelect);
      controls.append(levelWrap, taskWrap);
      app.append(controls);

      const task = tasks.find((t) => t.id === activeTaskId);
      if (!task) return;
      const tState = getTaskState(task.id);

      const promptCard = el("article", "", "wc-card");
      const badges = el("div", "", "wc-badge-row");
      badges.append(
        el("span", `Nivel ${task.level}`, "wc-badge"),
        el("span", `Meta: ${task.wordTarget[0]}–${task.wordTarget[1]} palabras`, "wc-badge"),
        el("span", `Registro: ${task.register}`, "wc-badge")
      );
      const promptEn = el("p", task.prompt);
      promptEn.lang = "en";
      promptCard.append(badges, el("h2", task.typeLabel), promptEn, el("p", task.promptEs, "wc-sub"));
      app.append(promptCard);

      const tabs = el("div", "", "wc-tabs");
      tabs.setAttribute("role", "tablist");
      for (const [key, label] of stages) {
        const btn = el("button", label, "wc-tab");
        btn.type = "button";
        btn.setAttribute("role", "tab");
        btn.setAttribute("aria-selected", String(activeStage === key));
        btn.addEventListener("click", () => {
          activeStage = key;
          render();
        });
        tabs.append(btn);
      }
      app.append(tabs);

      const panel = el("section", "", "wc-card");
      if (activeStage === "model") {
        panel.append(el("h3", "Modelo comentado"));
        const unlocked = Boolean(tState.v1Saved && String(tState.v1 || "").trim().length > 0);
        if (!unlocked) {
          const lockNotice = el("p", "El modelo comentado permanece oculto hasta que guardes tu primer borrador (v1). Así evitas copiar antes de producir.", "wc-notice");
          lockNotice.dataset.wcModelLocked = "1";
          const goV1 = el("button", "Ir a Borrador v1", "wc-btn");
          goV1.type = "button";
          goV1.addEventListener("click", () => {
            activeStage = "v1";
            render();
          });
          panel.append(lockNotice, goV1);
        } else {
          const list = el("ul", "", "wc-model-list");
          list.dataset.wcModelUnlocked = "1";
          for (const seg of task.annotatedModel) {
            const li = el("li", "", "wc-model-item");
            const pEn = el("p", seg.text, "wc-model-en");
            pEn.lang = "en";
            li.append(pEn, el("p", seg.comment, "wc-model-comment"));
            list.append(li);
          }
          panel.append(list);
        }
      } else if (activeStage === "plan") {
        panel.append(el("h3", "Planificación antes de escribir"));
        for (const fieldName of task.planFields) {
          const wrap = el("div", "", "wc-field");
          const lbl = el("label", fieldName);
          const inp = el("input");
          inp.type = "text";
          inp.value = tState.plan[fieldName] || "";
          inp.placeholder = "Anota palabras clave o conectores en inglés...";
          inp.addEventListener("input", () => {
            tState.plan[fieldName] = inp.value;
            saveStore(store);
          });
          wrap.append(lbl, inp);
          panel.append(wrap);
        }
      } else if (activeStage === "v1" || activeStage === "v2") {
        const isV2 = activeStage === "v2";
        panel.append(el("h3", isV2 ? "Reescritura (v2)" : "Primer borrador (v1)"));
        const layout = el("div", "", "wc-v2-layout");
        layout.style.display = isV2 && tState.review ? "grid" : "block";
        if (isV2 && tState.review) {
          layout.style.gridTemplateColumns = "repeat(auto-fit, minmax(260px, 1fr))";
          layout.style.gap = "16px";
        }
        const editorCol = el("div", "");
        const ta = el("textarea", "", "wc-textarea");
        ta.id = isV2 ? "wc-v2-input" : "wc-v1-input";
        ta.lang = "en";
        ta.value = isV2 ? tState.v2 : tState.v1;
        ta.placeholder = isV2 ? "Mejora tu borrador v1 aplicando la rúbrica y los comentarios..." : "Escribe tu borrador en inglés aquí...";
        const counter = el("p", "", "wc-counter");
        const updateCounter = () => {
          const n = countWords(ta.value);
          const [minW, maxW] = task.wordTarget;
          const status = n < minW ? "por debajo del mínimo" : n > maxW ? "por encima del máximo" : "en rango";
          counter.textContent = `${n} palabras · objetivo ${minW}–${maxW} (${status}).`;
        };
        updateCounter();
        ta.addEventListener("input", () => {
          if (isV2) tState.v2 = ta.value;
          else tState.v1 = ta.value;
          saveStore(store);
          updateCounter();
        });
        editorCol.append(ta, counter);

        if (!isV2) {
          const revStatus = el("p", tState.v1Saved && tState.revisionId ? `Borrador guardado · ID de revisión: ${tState.revisionId}` : "Guarda tu primer borrador para desbloquear el modelo comentado y generar el ID de revisión.", "wc-counter");
          revStatus.id = "wc-v1-status";
          const saveBtn = el("button", "Guardar borrador v1", "wc-btn");
          saveBtn.type = "button";
          saveBtn.id = "wc-save-v1";
          const exportBtn = el("button", "Exportar borrador y rúbrica (JSON)", "wc-btn wc-btn-sec");
          exportBtn.type = "button";
          exportBtn.id = "wc-export-v1";
          const exportOut = el("textarea", "", "wc-textarea");
          exportOut.id = "wc-export-out";
          exportOut.readOnly = true;
          exportOut.hidden = true;
          const revIn = el("textarea", "", "wc-textarea");
          revIn.id = "wc-review-input";
          revIn.placeholder = `{"schema":"pybook_ingles_writing_review_v1","taskId":"${task.id}","revisionId":"${tState.revisionId || "id-del-borrador"}","reviewer":"Docente","criteria":[{"name":"Contenido","score":4,"comment":"Cumple consigna"}]}`;
          const applyRev = el("button", "Importar devolución por criterio", "wc-btn wc-btn-sec");
          applyRev.type = "button";
          applyRev.id = "wc-apply-review";
          const revMsg = el("p", "", "wc-counter");
          revMsg.id = "wc-review-msg";
          revMsg.setAttribute("role", "status");
          revMsg.setAttribute("aria-live", "polite");

          saveBtn.addEventListener("click", () => {
            if (!String(tState.v1 || "").trim()) {
              revStatus.textContent = "Escribe al menos una frase antes de guardar el borrador v1.";
              return;
            }
            const nextRev = makeRevisionId(task.id, tState.v1);
            if (tState.revisionId && tState.revisionId !== nextRev) {
              tState.review = null;
            }
            tState.v1Saved = true;
            tState.revisionId = nextRev;
            saveStore(store);
            render();
          });
          exportBtn.addEventListener("click", () => {
            if (!tState.v1Saved || !tState.revisionId) {
              revStatus.textContent = "Guarda primero tu borrador v1 para generar el identificador de revisión.";
              return;
            }
            exportOut.hidden = false;
            exportOut.value = JSON.stringify({
              schema: "pybook_ingles_writing_submission_v1",
              taskId: task.id,
              level: task.level,
              prompt: task.prompt,
              promptEs: task.promptEs,
              rubric: rubricsByLevel[task.level]?.criteria || {},
              draft: tState.v1,
              revisionId: tState.revisionId,
            }, null, 2);
          });
          applyRev.addEventListener("click", () => {
            let p;
            try { p = JSON.parse(revIn.value); } catch {
              revMsg.textContent = "✗ JSON inválido.";
              return;
            }
            if (!p || p.schema !== "pybook_ingles_writing_review_v1" || p.taskId !== task.id || !tState.revisionId || p.revisionId !== tState.revisionId) {
              revMsg.textContent = `✗ Devolución rechazada: corresponde a otra tarea o borrador (se espera taskId="${task.id}" y revisionId="${tState.revisionId || "sin-guardar"}").`;
              return;
            }
            const reviewer = String(p.reviewer || "").trim();
            const criteria = Array.isArray(p.criteria) ? p.criteria : [];
            if (!reviewer || !criteria.length || criteria.some((c) => !c?.name || typeof c.score !== "number" || c.score < 0 || c.score > 5 || !String(c.comment || "").trim())) {
              revMsg.textContent = "✗ Devolución rechazada: requiere reviewer y criteria con name, score (0–5) y comment.";
              return;
            }
            tState.review = {
              schema: "pybook_ingles_writing_review_v1",
              taskId: task.id,
              revisionId: tState.revisionId,
              reviewer,
              criteria: criteria.map((c) => ({ name: String(c.name), score: Number(c.score), comment: String(c.comment).trim() })),
              reviewedAt: new Date().toISOString(),
            };
            saveStore(store);
            revMsg.textContent = `✓ Devolución importada para ${tState.revisionId} (revisor declarado: ${reviewer}). Ábrela junto a tu reescritura en «5. Reescritura v2».`;
          });
          const btnRow = el("div", "", "wc-btn-row");
          btnRow.append(saveBtn, exportBtn);
          editorCol.append(btnRow, revStatus, exportOut);
          const revDetails = el("details", "");
          revDetails.style.marginTop = "12px";
          revDetails.append(el("summary", "Importar devolución revisada por criterio (JSON · identidad declarada)"), revIn, applyRev, revMsg);
          editorCol.append(revDetails);
        }

        layout.append(editorCol);
        if (isV2 && tState.review) {
          const side = el("aside", "", "wc-review-side");
          side.id = "wc-v2-review-panel";
          side.style.padding = "12px";
          side.style.border = "1px solid var(--border)";
          side.style.borderRadius = "8px";
          side.style.background = "var(--callout-bg, var(--card))";
          side.append(
            el("h4", `Comentarios del borrador (${tState.review.revisionId})`),
            el("p", `Revisor declarado: ${tState.review.reviewer} (identidad declarada, sin verificación externa).`, "wc-model-comment")
          );
          const ul = el("ul", "", "wc-model-list");
          for (const c of tState.review.criteria) {
            const li = el("li", "", "wc-model-item");
            li.append(el("strong", `${c.name} (${c.score}/5)`), el("p", c.comment, "wc-model-comment"));
            ul.append(li);
          }
          side.append(ul);
          layout.append(side);
        } else if (isV2) {
          const hint = el("p", "Importa una devolución en «2. Borrador v1» para ver los comentarios por criterio al lado de tu reescritura.", "wc-counter");
          panel.append(hint);
        }
        panel.append(layout);
      } else if (activeStage === "rubric") {
        panel.append(el("h3", "Autoevaluación con rúbrica (0–5 por criterio)"));
        const lvlRubric = rubricsByLevel[task.level]?.criteria || {};
        const grid = el("div", "", "wc-rubric-grid");
        const criteria = ["Contenido", "Logro comunicativo", "Organización", "Lenguaje"];
        const totalEl = el("p", "", "wc-notice");
        const refreshTotal = () => {
          const sum = criteria.reduce((acc, c) => acc + Number(tState.scores[c] ?? 3), 0);
          totalEl.textContent = `Puntaje orientativo actual: ${sum} / 20 (${Math.round((sum / 20) * 100)}%). Esta autoevaluación es orientativa.`;
        };
        for (const c of criteria) {
          const row = el("div", "", "wc-rubric-row");
          const head = el("div", "", "wc-rubric-head");
          head.append(el("strong", c));
          const sel = el("select");
          for (let score = 0; score <= 5; score++) {
            const opt = el("option", `${score} / 5`);
            opt.value = String(score);
            sel.append(opt);
          }
          sel.value = String(tState.scores[c] ?? 3);
          const desc = el("p", "", "wc-model-comment");
          const updateDesc = () => {
            const band = lvlRubric[c]?.[sel.value] || lvlRubric[c]?.["3"] || "Evalúa claridad, pertinencia y precisión del criterio.";
            desc.textContent = band;
          };
          updateDesc();
          sel.addEventListener("change", () => {
            tState.scores[c] = Number(sel.value);
            saveStore(store);
            updateDesc();
            refreshTotal();
          });
          head.append(sel);
          row.append(head, desc);
          grid.append(row);
        }
        refreshTotal();
        panel.append(grid, totalEl);
      } else if (activeStage === "compare") {
        panel.append(el("h3", "Comparación de versiones (v1 vs v2)"));
        const diff = diffWords(tState.v1, tState.v2);
        panel.append(
          el("p", `Borrador v1: ${diff.beforeWords} palabras → Reescritura v2: ${diff.afterWords} palabras (+${diff.added} añadidas, -${diff.removed} eliminadas).`, "wc-notice")
        );
        const box = el("div", "", "wc-diff-box");
        box.lang = "en";
        if (!diff.ops.length) {
          box.textContent = "Escribe en Borrador v1 y Reescritura v2 para visualizar los cambios palabra por palabra.";
        } else {
          diff.ops.forEach((op, idx) => {
            if (idx > 0) box.append(document.createTextNode(" "));
            if (op.type === "add") box.append(el("ins", op.word, "wc-diff-add"));
            else if (op.type === "del") box.append(el("del", op.word, "wc-diff-del"));
            else box.append(document.createTextNode(op.word));
          });
        }
        panel.append(box);
      } else if (activeStage === "ai") {
        panel.append(el("h3", "Corrección con asistente de IA externo (sin claves de API)"));
        panel.append(
          el("p", "Esta herramienta no envía datos ni guarda claves de API en la web. Genera un prompt completo con tu consigna, texto y rúbrica para pegarlo en tu asistente preferido, y luego pega aquí su evaluación. La nota resultante es orientativa.", "wc-notice")
        );
        const versionSel = el("select");
        versionSel.append(el("option", "Usar Reescritura v2 (o v1 si está vacía)"), el("option", "Usar Borrador v1"));
        const promptBox = el("textarea", "", "wc-textarea");
        promptBox.readOnly = true;
        const refreshPrompt = () => {
          const textToUse = versionSel.selectedIndex === 1 ? tState.v1 : (tState.v2 || tState.v1);
          promptBox.value = buildAiPrompt({
            level: task.level,
            typeLabel: task.typeLabel,
            wordTarget: task.wordTarget,
            prompt: task.prompt,
            userText: textToUse,
            rubric: rubricsByLevel[task.level]?.criteria || {}
          });
        };
        versionSel.addEventListener("change", refreshPrompt);
        refreshPrompt();

        const copyStatus = el("span", "", "wc-counter");
        const copyBtn = el("button", "Armar y copiar prompt", "wc-btn");
        copyBtn.type = "button";
        copyBtn.addEventListener("click", async () => {
          refreshPrompt();
          try {
            await navigator.clipboard.writeText(promptBox.value);
            copyStatus.textContent = "Prompt copiado al portapapeles.";
          } catch {
            promptBox.select();
            copyStatus.textContent = "Prompt seleccionado: cópialo con Ctrl+C.";
          }
        });

        const pasteLabel = el("label", "Pega aquí la corrección devuelta por el asistente:");
        pasteLabel.htmlFor = "wc-ai-paste";
        const pasteBox = el("textarea", "", "wc-textarea");
        pasteBox.id = "wc-ai-paste";
        pasteBox.value = tState.aiFeedback || "";
        pasteBox.placeholder = "Pega aquí los comentarios, errores detectados y nota orientativa...";
        const saveFeedbackBtn = el("button", "Guardar evaluación orientativa", "wc-btn wc-btn-sec");
        saveFeedbackBtn.type = "button";
        const savedNote = el("p", tState.aiFeedback ? "Evaluación orientativa guardada localmente (no equivale a una calificación oficial)." : "", "wc-counter");
        saveFeedbackBtn.addEventListener("click", () => {
          tState.aiFeedback = pasteBox.value;
          saveStore(store);
          savedNote.textContent = "Evaluación orientativa guardada localmente (no equivale a una calificación oficial).";
        });

        const btnRow = el("div", "", "wc-btn-row");
        btnRow.append(copyBtn, copyStatus);
        panel.append(versionSel, promptBox, btnRow, pasteLabel, pasteBox, saveFeedbackBtn, savedNote);
      }
      app.append(panel);

      // Taller de revisión graduada conectado a ingles/data/writing-revision-graduada.json
      const wrBox = el("details", "", "wc-card");
      wrBox.id = "wc-graduated-workshop";
      wrBox.append(el("summary", "Taller de revisión graduada A1–C2 (ejemplo parcial y criterios)"));
      const wrBody = el("div", "");
      wrBody.style.marginTop = "12px";
      wrBody.append(el("p", "Cargando tareas graduadas...", "wc-counter"));
      wrBox.append(wrBody);
      wrBox.addEventListener("toggle", async () => {
        if (!wrBox.open || wrBody.dataset.loaded === "1") return;
        wrBody.dataset.loaded = "1";
        try {
          const res = await fetch("../data/writing-revision-graduada.json");
          const data = await res.json();
          wrBody.replaceChildren();
          for (const wt of data.tasks || []) {
            const art = el("div", "", "wc-model-item");
            art.append(
              el("strong", `${wt.level} · ${wt.purpose}`),
              el("p", `Destinatario: ${wt.recipient} · Rango: ${wt.wordRange[0]}–${wt.wordRange[1]} palabras`, "wc-model-comment"),
              el("p", `Ejemplo parcial: "${wt.partialExample.text}"`, "wc-model-en"),
              el("p", `Mejoras clave: ${wt.partialExample.comments.join(" · ")}`, "wc-model-comment")
            );
            wrBody.append(art);
          }
        } catch {
          wrBody.replaceChildren(el("p", "No se pudo cargar writing-revision-graduada.json.", "wc-counter"));
        }
      });
      app.append(wrBox);
    };

    render();
  }

  return {
    countWords,
    diffWords,
    buildAiPrompt,
    mount
  };
});
