(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const STORAGE_PROGRESS = "pybook_progress";

  function setCompletionLabel(button, isDone) {
    const check = document.createElement("span");
    check.className = "complete-check";
    check.setAttribute("aria-hidden", "true");
    check.textContent = "✓";
    button.replaceChildren(check, isDone ? " Lección completada" : " Marcar completada");
  }

  function getCompletedSet() {
    const arr = PyBook.storage.get(STORAGE_PROGRESS, []);
    return new Set(Array.isArray(arr) ? arr : []);
  }

  function saveCompletedSet(set) {
    PyBook.storage.set(STORAGE_PROGRESS, [...set]);
  }

  function buildStatusIcon(ratio) {
    if (ratio >= 1) {
      return PyBook.raw(
        `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><path d="M3.5 8.5L6.5 11.5L12.5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`
      );
    }
    if (ratio > 0) {
      const c = 37.7;
      const offset = (c * (1 - ratio)).toFixed(2);
      return PyBook.raw(
        `<svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-opacity="0.25" stroke-width="2"/><circle cx="8" cy="8" r="6" fill="none" stroke="currentColor" stroke-width="2" stroke-dasharray="${c}" stroke-dashoffset="${offset}" transform="rotate(-90 8 8)"/></svg>`
      );
    }
    return PyBook.raw("");
  }

  function inglesCompletionKey(track) {
    const keys = window.ReadBook?.storage?.KEYS;
    if (track === "listening") return keys?.LISTENING_COMPLETED?.key || "readbook_listening_completed_v1";
    if (track === "speaking") return keys?.SPEAKING_COMPLETED?.key || "readbook_speaking_completed_v1";
    return keys?.COMPLETED?.key || window.ReadBookEval?.PROGRESS_KEYS?.completed || "readbook_completed_v1";
  }

  function getInglesCompletedSet(track) {
    const storage = window.ReadBook?.storage;
    if (track === "listening" && typeof storage?.getListeningCompleted === "function") {
      const arr = storage.getListeningCompleted();
      return new Set(Array.isArray(arr) ? arr : []);
    }
    if (track === "speaking" && typeof storage?.getSpeakingCompleted === "function") {
      const arr = storage.getSpeakingCompleted();
      return new Set(Array.isArray(arr) ? arr : []);
    }
    const arr = (storage || PyBook.storage).get(inglesCompletionKey(track), []);
    return new Set(Array.isArray(arr) ? arr : []);
  }

  function saveInglesCompletedSet(set, track) {
    window.ReadBook?.storage?.set?.(inglesCompletionKey(track), [...set]);
  }

  const optKey = () => PyBook.storage.KEYS?.OPT_PROGRESS?.key || "pybook_opt_progress_v1";
  const getOptCompletedSet = () => { const a = PyBook.storage.get(optKey(), []); return new Set(Array.isArray(a) ? a : []); };
  const saveOptCompletedSet = (s) => PyBook.storage.set(optKey(), [...s]);

  function updateProgressUI() {
    const ctx = PyBook._ctx;
    if (!ctx) return;
    const { els, chapters, modules, manifest } = ctx;
    const completed = getCompletedSet();
    const solved = typeof PyBook.getSolvedSet === "function" ? PyBook.getSolvedSet() : new Set();
    const total = chapters.length;
    const count = chapters.filter((c) => completed.has(c.id)).length;
    const pct = total ? Math.round((count / total) * 100) : 0;

    els.progressSummary.textContent = `Python: ${count} / ${total}`;
    const englishLessons = [...(ctx.inglesLessons || []), ...(ctx.listeningLessons || []), ...(ctx.speakingLessons || [])];
    window.ReadBookListening?.refreshProgress?.();
    const lessonIds = manifest?.englishLessonIds || {
      texto: (ctx.inglesLessons || []).map(({ lessonId }) => lessonId),
      listening: (ctx.listeningLessons || []).map(({ lessonId }) => lessonId),
      speaking: (ctx.speakingLessons || []).map(({ lessonId }) => lessonId),
    };
    if (els.inglesProgressSummary) {
      let ingTotal = 0;
      let ingCount = 0;
      for (const [track, ids] of Object.entries(lessonIds)) {
        const done = getInglesCompletedSet(track);
        ingTotal += ids.length;
        ingCount += ids.filter((id) => done.has(id)).length;
      }
      const percentage = ingTotal ? Math.round(ingCount * 100 / ingTotal) : 0;
      els.inglesProgressSummary.textContent = `Inglés: ${ingCount}/${ingTotal}`;
      els.inglesProgressBar.style.width = `${percentage}%`;
    }
    els.progressBar.style.width = `${pct}%`;

    const optDoneSet = getOptCompletedSet();
    const optLessons = ctx.optLessons || [];
    const optTotal = optLessons.length || 29;
    const optCount = optLessons.length ? optLessons.filter((l) => optDoneSet.has(l.id)).length : [...optDoneSet].filter((id) => /^opt-o\d+-\d+$/.test(id)).length;
    if (els.optProgressSummary) {
      els.optProgressSummary.textContent = `Optimización: ${optCount}/${optTotal}`;
      els.optProgressBar.style.width = `${Math.round((optCount * 100) / optTotal)}%`;
    }
    const sets = {};
    for (const [p, l, list, dt] of [["tel335","Aplicación web",ctx.tel335Lessons,56],["redes","Redes",ctx.redesLessons,32],["db","Bases de datos",ctx.dbLessons,20],["ia","Ingeniería con IA",ctx.iaLessons,16]]) {
      const ds = (sets[p] = new Set(PyBook.storage.get(`pybook_${p}_progress_v1`, []) || []));
      const s = document.getElementById(`${p}-progress-summary`);
      if (s) {
        const tot = list?.length || dt, cnt = list ? list.filter((x) => ds.has(x.id)).length : [...ds].filter((x) => x.startsWith(`${p}-m`) && /-l\d+$/.test(x)).length;
        s.textContent = `${l}: ${cnt}/${tot}`;
        document.getElementById(`${p}-progress-bar`).style.width = `${Math.round((cnt * 100) / tot)}%`;
      }
    }
    const id = ctx.currentChapterId || "";
    const inglesMeta = englishLessons.find((l) => l.id === id);
    const pfxMatch = /^(tel335|redes|db|ia)-/.exec(id);
    const isDone = inglesMeta ? getInglesCompletedSet(inglesMeta.track).has(inglesMeta.lessonId) : id.startsWith("opt-") ? optDoneSet.has(id) : pfxMatch ? sets[pfxMatch[1]].has(id) : completed.has(id);
    els.markCompleteBtn.hidden = /^(ingles-(anki|certamenes)|optimizacion-bienvenida|tel335-(bienvenida|simulador-red|m\d+-certamen)|redes-(bienvenida|laboratorio|m\d+-lab)|db-(bienvenida|laboratorio|m\d+-examen|examen-final)|ia-(bienvenida|m\d+-examen|proyecto-final))$/.test(id);
    els.markCompleteBtn.classList.toggle("completed", isDone);
    els.markCompleteBtn.setAttribute("aria-pressed", String(isDone));
    setCompletionLabel(els.markCompleteBtn, isDone);

    const certamenes = PyBook.storage.get(PyBook.storage.KEYS.CERTAMEN_ATTEMPTS.key, {});
    for (const mod of modules) {
      const modDone = mod.chapters.filter((c) => completed.has(c.id)).length;
      const requiresCertamen = Boolean(PyBook.certamen?.routeFor(mod.id));
      const passed = Boolean(certamenes[mod.id.replace(/^mod-/, "m")]?.some(attempt => attempt.estado === "entregado" && (PyBook.certamenAccess ? PyBook.certamenAccess.isPassing(attempt.total) : Number(attempt.total) >= 60)));
      const total = mod.chapters.length + Number(requiresCertamen);
      const modRatio = requiresCertamen && passed ? 1 : (total ? modDone / total : 0);
      const modIcon = document.querySelector(`[data-module-status="${CSS.escape(mod.id)}"]`);
      if (modIcon) {
        PyBook.setSafeHtml(modIcon, buildStatusIcon(modRatio));
      }
      const certIcon = document.querySelector(`[data-certamen-status="${CSS.escape(mod.id)}"]`);
      if (certIcon) {
        PyBook.setSafeHtml(certIcon, buildStatusIcon(passed ? 1 : 0));
      }

      for (const ch of mod.chapters) {
        const chRow = document.querySelector(`[data-chapter-row="${CSS.escape(ch.id)}"]`);
        const chIcon = document.querySelector(`[data-chapter-status="${CSS.escape(ch.id)}"]`);
        const exIds = ch.exercises || [];
        const ratio = completed.has(ch.id)
          ? 1
          : exIds.length
            ? exIds.filter((id) => solved.has(id)).length / exIds.length
            : 0;
        if (chIcon) {
          PyBook.setSafeHtml(chIcon, buildStatusIcon(ratio));
        }
        if (chRow) {
          chRow.classList.toggle("done", ratio >= 1);
        }
      }
    }
  }

  PyBook.getCompletedSet = getCompletedSet;
  PyBook.updateProgressUI = updateProgressUI;

  PyBook.progress = {
    getCompletedSet,
    saveCompletedSet,
    buildStatusIcon,
    getInglesCompletedSet,
    saveInglesCompletedSet,
    getOptCompletedSet,
    saveOptCompletedSet,
    updateProgressUI
  };
})();
