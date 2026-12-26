/* Lógica compartida de shell (fuera del presupuesto de 120 KB de js/app/*.js).
 * - Encargo 03: Progreso plegable en el índice lateral con % alineado y persistencia.
 * - Encargo 05–06: Panel único Personalizar (se añade a continuación).
 */
(function () {
  "use strict";

  const PROGRESS_OPEN_KEY = "pybook_sidebar_progress_open_v1";

  const STAT_ROWS = [
    { sumId: "progress-summary", barId: "progress-bar", pctId: "progress-pct" },
    { sumId: "ingles-progress-summary", barId: "ingles-progress-bar", pctId: "ingles-progress-pct" },
    { sumId: "opt-progress-summary", barId: "opt-progress-bar", pctId: "opt-progress-pct" },
    { sumId: "tel335-progress-summary", barId: "tel335-progress-bar", pctId: "tel335-progress-pct" },
    { sumId: "redes-progress-summary", barId: "redes-progress-bar", pctId: "redes-progress-pct" },
  ];

  function readOpenPref() {
    try {
      return localStorage.getItem(PROGRESS_OPEN_KEY) === "1";
    } catch {
      return false;
    }
  }

  function writeOpenPref(open) {
    try {
      localStorage.setItem(PROGRESS_OPEN_KEY, open ? "1" : "0");
    } catch {
    }
  }

  function calcPct(sumText, barEl) {
    const m = String(sumText || "").match(/(\d+)\s*\/\s*(\d+)/);
    if (m) {
      const done = Number(m[1]);
      const total = Number(m[2]);
      if (total > 0) return `${Math.min(100, Math.round((done * 100) / total))}%`;
    }
    const w = parseFloat(barEl?.style?.width || "0");
    return `${Number.isFinite(w) ? Math.min(100, Math.max(0, Math.round(w))) : 0}%`;
  }

  function syncPercentages() {
    for (const row of STAT_ROWS) {
      const sumEl = document.getElementById(row.sumId);
      const barEl = document.getElementById(row.barId);
      const pctEl = document.getElementById(row.pctId);
      if (pctEl) pctEl.textContent = calcPct(sumEl?.textContent, barEl);
    }
  }

  function setProgressOpen(open, { persist = true } = {}) {
    const btn = document.getElementById("sidebar-progress-toggle");
    const panel = document.getElementById("sidebar-progress-panel");
    if (!btn || !panel) return;
    const isOpen = Boolean(open);
    btn.setAttribute("aria-expanded", String(isOpen));
    panel.hidden = !isOpen;
    panel.classList.toggle("is-collapsed", !isOpen);
    if (isOpen) syncPercentages();
    if (persist) writeOpenPref(isOpen);
  }

  function initCollapsibleProgress() {
    const btn = document.getElementById("sidebar-progress-toggle");
    const panel = document.getElementById("sidebar-progress-panel");
    if (!btn || !panel) return;

    setProgressOpen(readOpenPref(), { persist: false });
    btn.addEventListener("click", () => {
      const next = btn.getAttribute("aria-expanded") !== "true";
      setProgressOpen(next);
    });

    // Actualizar porcentajes automáticamente cuando cambie cualquier resumen o barra
    const obs = new MutationObserver(() => syncPercentages());
    for (const row of STAT_ROWS) {
      const sumEl = document.getElementById(row.sumId);
      const barEl = document.getElementById(row.barId);
      if (sumEl) obs.observe(sumEl, { childList: true, characterData: true, subtree: true });
      if (barEl) obs.observe(barEl, { attributes: true, attributeFilter: ["style"] });
    }
    syncPercentages();
  }

  const UI = (window.PyBookUiShell = window.PyBookUiShell || {});
  UI.setProgressOpen = setProgressOpen;
  UI.isProgressOpen = () => document.getElementById("sidebar-progress-toggle")?.getAttribute("aria-expanded") === "true";
  UI.syncPercentages = syncPercentages;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initCollapsibleProgress);
  } else {
    initCollapsibleProgress();
  }
})();
