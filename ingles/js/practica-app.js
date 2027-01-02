"use strict";

(function () {
  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  document.addEventListener("DOMContentLoaded", async () => {
    const app = document.getElementById("pr-app");
    const themeSel = document.getElementById("pr-theme");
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

    let lessonsData = null;
    try {
      const res = await fetch("../data/lessons.json");
      if (res.ok) lessonsData = await res.json();
    } catch {
      lessonsData = null;
    }

    let activeTab = "errors";
    let errorFilter = "all";
    let activeLevel = "B1";

    const tabs = [
      ["errors", "1. Banco de errores (FSRS)"],
      ["grammar", "2. Ruta de gramática"],
      ["traps", "3. Trampas de hispanohablantes"],
      ["strategy", "4. Estrategia de examen"],
      ["readiness", "5. Semáforo de preparación"],
      ["pilot", "6. Piloto real (anónimo)"],
      ["productive-grammar", "7. Gramática productiva"],
      ["speaking-unscripted", "8. Speaking sin guion"],
      ["listening-tts", "9. Listening (TTS · interrupciones)"]
    ];

    let gpData = null;
    let spkData = null;
    let lisData = null;
    async function loadExtra(url) {
      try {
        const res = await fetch(url);
        return res.ok ? await res.json() : null;
      } catch {
        return null;
      }
    }

    const render = () => {
      app.replaceChildren();
      app.append(
        el("h1", "Centro de Estrategia, Gramática y Errores"),
        el("p", "Refuerza fallos reales con FSRS, cubre huecos gramaticales con producción activa, evita calcos del español y valida tu preparación real.", "pr-muted")
      );

      const tabBar = el("div", "", "pr-tabs");
      tabBar.setAttribute("role", "tablist");
      for (const [key, label] of tabs) {
        const b = el("button", label, "pr-tab");
        b.type = "button";
        b.setAttribute("role", "tab");
        b.setAttribute("aria-selected", String(activeTab === key));
        b.addEventListener("click", () => {
          activeTab = key;
          render();
        });
        tabBar.append(b);
      }
      app.append(tabBar);

      if (activeTab === "errors") {
        const eb = window.ReadBookErrorBank;
        const card = el("section", "", "pr-card");
        card.append(el("h2", "Banco de errores etiquetados + tarjetas FSRS + ejercicio nuevo"));
        const filterRow = el("div", "", "pr-btn-row");
        for (const [k, label] of [["all", "Todos"], ["gramatica", "Gramática"], ["lexico", "Léxico"], ["inferencia", "Inferencia"], ["distractor", "Distractor"]]) {
          const btn = el("button", label, errorFilter === k ? "pr-btn" : "pr-btn pr-btn-sec");
          btn.type = "button";
          btn.addEventListener("click", () => {
            errorFilter = k;
            render();
          });
          filterRow.append(btn);
        }
        card.append(filterRow);

        const list = eb ? eb.getErrors(errorFilter) : [];
        if (!list.length) {
          card.append(el("p", "Aún no tienes errores registrados en esta categoría. Completa un simulacro o genera un caso de práctica:", "pr-muted"));
          const demoBtn = el("button", "Generar error de ejemplo para practicar", "pr-btn");
          demoBtn.type = "button";
          demoBtn.addEventListener("click", () => {
            eb?.recordExamErrors({
              level: activeLevel,
              items: [{
                id: "demo-err-1",
                section: "Use of English",
                part: "uoe-part4",
                keyword: "DESPITE",
                prompt: "Although it rained heavily, they walked. (DESPITE)",
                expected: ["Despite the heavy rain"],
                typicalError: "Error frecuente: añadir 'of' después de 'despite'."
              }],
              answers: ["Despite of the heavy rain"],
              results: [{ isFull: false }]
            });
            render();
          });
          card.append(demoBtn);
        } else {
          for (const err of list) {
            const box = el("article", "", "pr-card");
            const meta = eb.CATEGORIES[err.category] || { label: err.category, tip: "" };
            box.append(
              el("span", `${err.level} · ${meta.label}`, "pr-badge"),
              el("span", `Fallos: ${err.count}`, "pr-badge"),
              el("h3", err.prompt),
              el("p", `Tu respuesta: ${err.userAnswer} · Esperada: ${err.expected.join(" / ")}`),
              el("p", meta.tip, "pr-muted")
            );
            if (err.fsrsCard) {
              const fsrsLine = el("p", `Tarjeta FSRS: estabilidad ${err.fsrsCard.stability}d · repasos ${err.fsrsCard.reps} · próximo repaso: ${err.fsrsCard.dueAt.slice(0, 10)}`);
              const rateRow = el("div", "", "pr-btn-row");
              [[1, "1 · Otra vez"], [2, "2 · Difícil"], [3, "3 · Bien"], [4, "4 · Fácil"]].forEach(([r, lbl]) => {
                const rb = el("button", lbl, "pr-btn pr-btn-sec");
                rb.type = "button";
                rb.addEventListener("click", () => {
                  eb.reviewFsrsCard(err.id, r);
                  render();
                });
                rateRow.append(rb);
              });
              box.append(fsrsLine, rateRow);
            }
            if (err.followup) {
              const exBox = el("div", "", "pr-card");
              exBox.append(el("strong", `Ejercicio nuevo del mismo tipo (${err.followup.level}): `), el("p", err.followup.prompt));
              const fb = el("p", "", "pr-muted");
              const optRow = el("div", "", "pr-btn-row");
              for (const opt of err.followup.options) {
                const ob = el("button", opt, "pr-btn pr-btn-sec");
                ob.type = "button";
                ob.addEventListener("click", () => {
                  fb.textContent = opt === err.followup.expected
                    ? `¡Correcto! ${err.followup.explanation}`
                    : `Incorrecto. ${err.followup.explanation}`;
                });
                optRow.append(ob);
              }
              exBox.append(optRow, fb);
              box.append(exBox);
            }
            card.append(box);
          }
        }
        app.append(card);
      } else if (activeTab === "grammar") {
        const gm = window.ReadBookGrammarMatrix;
        const card = el("section", "", "pr-card");
        card.append(el("h2", "Ruta de gramática A1–C2 (detección de huecos y producción activa)"));
        const lvlSel = el("select", "", "pr-select");
        ["A1", "A2", "B1", "B2", "C1", "C2"].forEach((l) => {
          const o = el("option", l);
          o.value = l;
          lvlSel.append(o);
        });
        lvlSel.value = activeLevel;
        lvlSel.addEventListener("change", () => {
          activeLevel = lvlSel.value;
          render();
        });
        card.append(lvlSel);

        const coverage = gm.auditLessonsCoverage(lessonsData || { levels: [] });
        const rows = coverage[activeLevel] || [];
        for (const item of rows) {
          const box = el("article", "", "pr-card");
          const badge = el("span", item.status, item.covered ? "pr-badge pr-badge-green" : "pr-badge pr-badge-amber");
          const inp = el("input", "", "pr-input");
          inp.type = "text";
          inp.lang = "en";
          inp.placeholder = "Escribe tu oración completa en inglés...";
          const feedback = el("p", "", "pr-muted");
          const checkBtn = el("button", "Comprobar producción activa", "pr-btn");
          checkBtn.type = "button";
          checkBtn.addEventListener("click", () => {
            const res = gm.checkProduction(item, inp.value);
            feedback.textContent = res.message;
          });
          box.append(badge, el("h3", item.topic), el("p", item.prompt), inp, checkBtn, feedback);
          card.append(box);
        }
        app.append(card);
      } else if (activeTab === "traps") {
        const st = window.ReadBookSpanishTraps?.TRAPS_BY_LEVEL || {};
        const card = el("section", "", "pr-card");
        card.append(el("h2", "Trampas frecuentes de hispanohablantes"));
        const lvlSel = el("select", "", "pr-select");
        ["A1", "A2", "B1", "B2", "C1", "C2"].forEach((l) => {
          const o = el("option", l);
          o.value = l;
          lvlSel.append(o);
        });
        lvlSel.value = activeLevel;
        lvlSel.addEventListener("change", () => {
          activeLevel = lvlSel.value;
          render();
        });
        card.append(lvlSel);

        const data = st[activeLevel];
        if (data) {
          const grid = el("div", "", "pr-grid");
          const ffCard = el("div", "", "pr-card");
          ffCard.append(el("h3", "Falsos amigos"));
          data.falseFriends.forEach((f) => {
            ffCard.append(el("p", `${f.word}: ${f.trap} Ej.: "${f.example}"`));
          });
          const calCard = el("div", "", "pr-card");
          calCard.append(el("h3", "Calcos sintácticos del español"));
          data.calques.forEach((c) => {
            calCard.append(el("p", `Evita: "${c.bad}" → Usa: "${c.good}" (${c.rule})`));
          });
          const sndCard = el("div", "", "pr-card");
          sndCard.append(el("h3", "Sonidos difíciles"));
          data.sounds.forEach((s) => {
            const p = el("p", `${s.pair}: ${s.tip} (${s.sample})`);
            const listen = el("button", "Escuchar muestra", "pr-btn pr-btn-sec");
            listen.type = "button";
            listen.addEventListener("click", () => window.ReadBookVoices?.speakText(s.sample, { accent: "en-GB" }));
            sndCard.append(p, listen);
          });
          grid.append(ffCard, calCard, sndCard);
          card.append(grid);
        }
        app.append(card);
      } else if (activeTab === "strategy") {
        const lessons = window.ReadBookExamStrategy?.STRATEGY_LESSONS || [];
        const card = el("section", "", "pr-card");
        card.append(el("h2", "Estrategia por parte del examen"));
        for (const s of lessons) {
          const box = el("article", "", "pr-card");
          box.append(
            el("span", s.levels, "pr-badge"),
            el("span", `Tiempo: ${s.timeBudget}`, "pr-badge"),
            el("h3", s.partName)
          );
          const ul1 = el("ul");
          s.approach.forEach((a) => ul1.append(el("li", a)));
          const ul2 = el("ul");
          s.distractors.forEach((d) => ul2.append(el("li", d)));
          box.append(el("strong", "Cómo abordarla:"), ul1, el("strong", "Distractores típicos:"), ul2);

          const drill = s.drill;
          if (drill) {
            const dBox = el("div", "", "pr-card");
            dBox.append(el("strong", "Práctica guiada: "), el("p", drill.prompt));
            const fb = el("p", "", "pr-muted");
            if (drill.options) {
              const row = el("div", "", "pr-btn-row");
              drill.options.forEach((opt) => {
                const b = el("button", opt, "pr-btn pr-btn-sec");
                b.type = "button";
                b.addEventListener("click", () => {
                  fb.textContent = opt === drill.expected ? `¡Correcto! ${drill.explanation}` : `Revisa: ${drill.explanation}`;
                });
                row.append(b);
              });
              dBox.append(row);
            } else {
              const inp = el("input", "", "pr-input");
              inp.type = "text";
              inp.lang = "en";
              const btn = el("button", "Verificar", "pr-btn");
              btn.type = "button";
              btn.addEventListener("click", () => {
                const val = inp.value.trim().toLowerCase();
                const ok = drill.expected.some((e) => val === e.toLowerCase());
                fb.textContent = ok ? `¡Correcto! ${drill.explanation}` : `Esperado: ${drill.expected[0]}. ${drill.explanation}`;
              });
              dBox.append(inp, btn);
            }
            dBox.append(fb);
            box.append(dBox);
          }
          card.append(box);
        }
        app.append(card);
      } else if (activeTab === "readiness") {
        const rg = window.ReadBookReadiness;
        const card = el("section", "", "pr-card");
        card.append(
          el("h2", "Semáforo de preparación por nivel"),
          el("p", "Exige 2 simulacros completos nuevos en condiciones de examen (temporizados, sin transcripción) con margen >= 70% en cada destreza objetiva. Writing y Speaking quedan como 'sin verificar' sin revisión humana.", "pr-muted")
        );
        let records = {};
        try {
          records = JSON.parse(window.localStorage.getItem("pybook.ingles.examRecords.v1") || "{}");
        } catch {
          records = {};
        }
        const grid = el("div", "", "pr-grid");
        for (const lvl of ["A1", "A2", "B1", "B2", "C1", "C2"]) {
          const ev = rg.evaluateLevelReadiness(lvl, records);
          const box = el("article", "", "pr-card");
          const badgeClass = ev.color === "green" ? "pr-badge pr-badge-green" : ev.color === "amber" ? "pr-badge pr-badge-amber" : "pr-badge pr-badge-red";
          box.append(
            el("h3", `Nivel ${lvl}`),
            el("span", ev.statusLabel, badgeClass),
            el("p", ev.reason),
            el("p", `Writing: ${ev.skillStatus.Writing.label}`),
            el("p", `Speaking: ${ev.skillStatus.Speaking.label}`)
          );
          for (const sk of ["Writing", "Speaking"]) {
            const lbl = el("label", "");
            const chk = el("input");
            chk.type = "checkbox";
            chk.checked = Boolean(ev.skillStatus[sk].verified);
            chk.addEventListener("change", () => {
              rg.setHumanReview(lvl, sk, chk.checked);
              render();
            });
            lbl.append(chk, ` Marcar ${sk} con revisión humana verificada`);
            box.append(el("div", "").appendChild(lbl).parentNode);
          }
          grid.append(box);
        }
        card.append(grid);
        app.append(card);
      } else if (activeTab === "productive-grammar") {
        const card = el("section", "", "pr-card");
        card.id = "pr-productive-grammar";
        card.append(el("h2", "Gramática productiva en contexto"));
        if (!gpData) {
          card.append(el("p", "Cargando ejercicios...", "pr-muted"));
          loadExtra("../data/gramatica-productiva.json").then((d) => { gpData = d || { items: [] }; render(); });
        } else {
          for (const it of gpData.items || []) {
            const box = el("article", "", "pr-item");
            box.style.padding = "12px 0";
            box.style.borderTop = "1px solid var(--border)";
            const pEn = el("p", it.prompt);
            pEn.lang = "en";
            const inp = el("input");
            inp.type = "text";
            inp.className = "pr-input";
            inp.placeholder = "Escribe tu respuesta en inglés...";
            inp.setAttribute("aria-label", it.prompt);
            const btn = el("button", "Comprobar", "pr-btn");
            btn.type = "button";
            const fb = el("p", "", "pr-muted");
            fb.setAttribute("role", "status");
            fb.setAttribute("aria-live", "polite");
            btn.addEventListener("click", () => {
              const raw = inp.value.trim();
              const norm = (s) => it.checkCase ? s.trim() : s.trim().toLowerCase();
              const hit = (it.accepted || []).find((a) => norm(a.text) === norm(raw));
              if (hit) {
                fb.textContent = `✓ Aceptado (${hit.variant}): ${hit.text}`;
              } else {
                const diag = (it.errorDiagnostics || []).find((d) => raw.toLowerCase().includes(d.pattern.toLowerCase()));
                fb.textContent = diag ? `✗ [${diag.dimension}] ${diag.feedback}` : `✗ No coincide aún. Ejemplo aceptado: ${(it.accepted || [])[0]?.text || ""}`;
              }
            });
            box.append(el("strong", `${it.level} · ${it.type}`), el("p", it.context, "pr-muted"), pEn, inp, btn, fb);
            card.append(box);
          }
        }
        app.append(card);
      } else if (activeTab === "speaking-unscripted") {
        const card = el("section", "", "pr-card");
        card.id = "pr-speaking-unscripted";
        card.append(el("h2", "Speaking sin guion (roles asimétricos y rúbrica)"));
        if (!spkData) {
          card.append(el("p", "Cargando escenarios...", "pr-muted"));
          loadExtra("../data/speaking-sin-guion.json").then((d) => { spkData = d || { scenarios: [] }; render(); });
        } else {
          card.append(el("p", spkData.assessmentPolicy?.policyText || "", "pr-muted"));
          for (const sc of spkData.scenarios || []) {
            const box = el("article", "", "pr-item");
            box.style.padding = "12px 0";
            box.style.borderTop = "1px solid var(--border)";
            const note = el("textarea");
            note.rows = 2;
            note.placeholder = "Anota tu respuesta o registro del intercambio antes de ver el modelo...";
            const revBtn = el("button", "Guardar intento y ver modelo", "pr-btn pr-btn-sec");
            revBtn.type = "button";
            const modelP = el("p", `Modelo posterior: ${sc.posteriorModel || ""}`, "pr-muted");
            modelP.hidden = true;
            revBtn.addEventListener("click", () => {
              if (!note.value.trim()) { modelP.hidden = false; modelP.textContent = "Anota primero tu intento breve antes de revelar el modelo."; return; }
              modelP.hidden = false;
              modelP.textContent = `Modelo posterior: ${sc.posteriorModel || ""}`;
            });
            box.append(
              el("strong", `${sc.level} · ${sc.goal}`),
              el("p", `A (${sc.participantA?.role}): ${sc.participantA?.constraint} | B (${sc.participantB?.role}): ${sc.participantB?.constraint}`, "pr-muted"),
              el("p", sc.followUpQuestion || ""),
              note,
              revBtn,
              modelP
            );
            card.append(box);
          }
        }
        app.append(card);
      } else if (activeTab === "listening-tts") {
        const card = el("section", "", "pr-card");
        card.id = "pr-listening-tts";
        card.append(
          el("h2", "Listening · Diálogo, anuncio e interrupción controlada"),
          el("p", "Aviso de origen: todas las pistas están rotuladas como síntesis TTS (no son grabaciones humanas). Grabaciones humanas: pendientes hasta contar con archivos y permisos.", "pr-muted")
        );
        if (!lisData) {
          card.append(el("p", "Cargando ejercicios de Listening...", "pr-muted"));
          loadExtra("../data/listening-interrupciones-b1.json").then((d) => { lisData = d || { items: [] }; render(); });
        } else {
          for (const it of lisData.items || []) {
            const box = el("article", "", "pr-item");
            box.style.padding = "12px 0";
            box.style.borderTop = "1px solid var(--border)";
            const playBtn = el("button", "Reproducir audio (TTS)", "pr-btn pr-btn-sec");
            playBtn.type = "button";
            playBtn.addEventListener("click", () => {
              if (window.speechSynthesis) {
                window.speechSynthesis.cancel();
                const u = new SpeechSynthesisUtterance(it.transcript);
                u.lang = it.accentVariants?.[0] || "en-GB";
                window.speechSynthesis.speak(u);
              }
            });
            const ans = el("input");
            ans.type = "text";
            ans.className = "pr-input";
            ans.placeholder = "Responde antes de revelar transcripción...";
            const checkBtn = el("button", "Responder y revelar transcripción", "pr-btn");
            checkBtn.type = "button";
            const out = el("div", "");
            out.hidden = true;
            out.setAttribute("role", "status");
            out.setAttribute("aria-live", "polite");
            checkBtn.addEventListener("click", () => {
              out.hidden = false;
              out.replaceChildren(
                el("p", `Respuesta esperada: ${it.answer}`),
                el("p", `Transcripción (revelada tras responder): ${it.transcript}`, "pr-muted"),
                el("p", `Evidencia: "${it.comprehensionChecks?.evidenceQuote || ""}"`, "pr-muted")
              );
            });
            box.append(el("strong", `${it.level} · ${it.kind} · [TTS]`), el("p", it.question), playBtn, ans, checkBtn, out);
            card.append(box);
          }
        }
        app.append(card);
      } else if (activeTab === "pilot") {
        const pilot = window.ReadBookPilot;
        const card = el("section", "", "pr-card");
        card.append(
          el("h2", "Piloto real · Exportación anónima y voluntaria"),
          el("p", "Basado en docs/PILOTO_INGLES.md. Si activas la participación voluntaria, el navegador guarda solo en tu equipo aciertos y tiempos por ítem (sin datos personales) para detectar ítems demasiado fáciles, difíciles o ambiguos.", "pr-muted")
        );
        const optWrap = el("label", "");
        const optChk = el("input");
        optChk.type = "checkbox";
        optChk.checked = Boolean(pilot?.isOptedIn());
        optChk.addEventListener("change", () => {
          pilot?.setOptIn(optChk.checked);
          render();
        });
        optWrap.append(optChk, " Participar voluntariamente registrando aciertos y tiempos por ítem (100% local y anónimo)");
        card.append(el("div", "", "pr-card").appendChild(optWrap).parentNode);

        const report = pilot ? pilot.exportAnonymousPilotJson() : { summary: { totalAttempts: 0, uniqueItems: 0, overallAccuracyPct: 0, flaggedTooEasy: 0, flaggedTooHard: 0, flaggedAmbiguous: 0 }, items: [] };
        card.append(
          el("p", `Registros: ${report.summary.totalAttempts} intentos en ${report.summary.uniqueItems} ítems · Acierto global: ${report.summary.overallAccuracyPct}% · Demasiado fáciles: ${report.summary.flaggedTooEasy} · Demasiado difíciles: ${report.summary.flaggedTooHard} · Ambiguos: ${report.summary.flaggedAmbiguous}`)
        );

        const btnRow = el("div", "", "pr-btn-row");
        const exportBtn = el("button", "Descargar JSON anónimo del piloto", "pr-btn");
        exportBtn.type = "button";
        exportBtn.addEventListener("click", () => {
          const payload = JSON.stringify(pilot.exportAnonymousPilotJson(), null, 2);
          const blob = new Blob([payload], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `piloto-ingles-anonimo-${report.exportedDate}.json`;
          a.click();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        });
        const clearBtn = el("button", "Borrar datos del piloto", "pr-btn pr-btn-sec");
        clearBtn.type = "button";
        clearBtn.addEventListener("click", () => {
          pilot?.clearPilotData();
          render();
        });
        btnRow.append(exportBtn, clearBtn);
        card.append(btnRow);

        for (const it of report.items.slice(0, 30)) {
          const row = el("div", "", "pr-card");
          row.append(
            el("span", it.flag, "pr-badge"),
            el("strong", `${it.itemId} (${it.level} · ${it.section})`),
            el("p", `Intentos: ${it.attempts} · Acierto: ${it.accuracyPct}% · Mediana de tiempo: ${Math.round(it.medianTimeMs / 1000)} s`, "pr-muted")
          );
          card.append(row);
        }
        app.append(card);
      }
    };

    render();
  });
})();
