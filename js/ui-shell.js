/* Lógica compartida de shell (fuera del presupuesto de 120 KB de js/app/*.js).
 * - Encargo 03: Progreso plegable en el índice lateral con % alineado y persistencia.
 * - Encargo 05–06: Panel único Personalizar (Apariencia, Lectura, Índice, perfiles y Restaurar apariencia).
 */
(function () {
  "use strict";

  const PROGRESS_OPEN_KEY = "pybook_sidebar_progress_open_v1";
  const SHELL_PREFS_KEY = "pybook_ui_shell_prefs_v1";
  const MOTION_KEY = "pybook_motion_v1";

  const DEFAULT_SHELL_PREFS = {
    sidebarDensity: "comfortable",
    hidePomodoro: false,
    hideGithub: false,
    profile: null,
  };

  const STAT_ROWS = [
    { sumId: "progress-summary", barId: "progress-bar", pctId: "progress-pct" },
    { sumId: "ingles-progress-summary", barId: "ingles-progress-bar", pctId: "ingles-progress-pct" },
    { sumId: "opt-progress-summary", barId: "opt-progress-bar", pctId: "opt-progress-pct" },
    { sumId: "tel335-progress-summary", barId: "tel335-progress-bar", pctId: "tel335-progress-pct" },
    { sumId: "redes-progress-summary", barId: "redes-progress-bar", pctId: "redes-progress-pct" },
  ];

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function safeGet(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null || raw === undefined) return fallback;
      try { return JSON.parse(raw); } catch { return raw; }
    } catch {
      return fallback;
    }
  }

  function safeSet(key, val) {
    try {
      localStorage.setItem(key, typeof val === "string" ? val : JSON.stringify(val));
    } catch {
    }
  }

  function readShellPrefs() {
    const saved = safeGet(SHELL_PREFS_KEY, null);
    if (!saved || typeof saved !== "object" || Array.isArray(saved)) return { ...DEFAULT_SHELL_PREFS };
    return {
      sidebarDensity: saved.sidebarDensity === "compact" ? "compact" : "comfortable",
      hidePomodoro: Boolean(saved.hidePomodoro),
      hideGithub: Boolean(saved.hideGithub),
      profile: saved.profile === "lectura" || saved.profile === "compacto" ? saved.profile : null,
    };
  }

  function applyShellPrefs(raw) {
    const prefs = { ...DEFAULT_SHELL_PREFS, ...(raw || {}) };
    prefs.sidebarDensity = prefs.sidebarDensity === "compact" ? "compact" : "comfortable";
    prefs.hidePomodoro = Boolean(prefs.hidePomodoro);
    prefs.hideGithub = Boolean(prefs.hideGithub);
    const root = document.documentElement;
    root.setAttribute("data-sidebar-density", prefs.sidebarDensity);
    if (prefs.hidePomodoro) root.setAttribute("data-hide-pomodoro", "1");
    else root.removeAttribute("data-hide-pomodoro");
    if (prefs.hideGithub) root.setAttribute("data-hide-github", "1");
    else root.removeAttribute("data-hide-github");
    safeSet(SHELL_PREFS_KEY, prefs);
    return prefs;
  }

  function readMotionMode() {
    const saved = window.PyBook?.storage?.get?.(MOTION_KEY, null) ?? safeGet(MOTION_KEY, null);
    if (saved === true || saved === "off") return "off";
    if (saved === "on") return "on";
    return "system";
  }

  function applyMotionMode(mode) {
    const system = window.matchMedia("(prefers-reduced-motion: reduce)");
    const norm = mode === "on" || mode === "off" ? mode : "system";
    if (window.PyBook?.storage?.set) {
      if (norm === "system") window.PyBook.storage.remove?.(MOTION_KEY);
      else window.PyBook.storage.set(MOTION_KEY, norm);
    } else if (norm === "system") {
      try { localStorage.removeItem(MOTION_KEY); } catch {}
    } else {
      safeSet(MOTION_KEY, JSON.stringify(norm));
    }
    const enabled = norm === "system" ? !system.matches : norm === "on";
    document.documentElement.toggleAttribute("data-motion-on", norm === "on");
    document.documentElement.toggleAttribute("data-motion-off", !enabled);
    const btn = document.getElementById("motion-toggle");
    if (btn) {
      btn.setAttribute("aria-pressed", String(enabled));
      btn.title = enabled ? "Desactivar animaciones" : "Activar animaciones";
    }
  }

  function readOpenPref() {
    try { return localStorage.getItem(PROGRESS_OPEN_KEY) === "1"; } catch { return false; }
  }

  function writeOpenPref(open) {
    try { localStorage.setItem(PROGRESS_OPEN_KEY, open ? "1" : "0"); } catch {}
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

    const obs = new MutationObserver(() => syncPercentages());
    for (const row of STAT_ROWS) {
      const sumEl = document.getElementById(row.sumId);
      const barEl = document.getElementById(row.barId);
      if (sumEl) obs.observe(sumEl, { childList: true, characterData: true, subtree: true });
      if (barEl) obs.observe(barEl, { attributes: true, attributeFilter: ["style"] });
    }
    syncPercentages();
  }

  function currentTheme() {
    return document.documentElement.getAttribute("data-theme") || "paper";
  }

  function currentFov() {
    if (document.documentElement.getAttribute("data-fov-mode") === "full") return "full";
    const v = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--reading-fov"));
    return Number.isFinite(v) ? String(Math.round(v * 100) / 100) : "1";
  }

  function initCustomizePanel() {
    const topRight = document.querySelector(".topbar-right");
    if (!topRight || document.getElementById("ui-custom-trigger")) return;

    applyShellPrefs(readShellPrefs());

    const wrap = el("div", "ui-custom-picker");
    const trigger = el("button", "ui-custom-trigger");
    trigger.type = "button";
    trigger.id = "ui-custom-trigger";
    trigger.setAttribute("aria-label", "Personalizar libro");
    trigger.setAttribute("aria-expanded", "false");
    trigger.setAttribute("aria-controls", "ui-custom-panel");
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const use = document.createElementNS(svg.namespaceURI, "use");
    use.setAttribute("href", "assets/sidebar-icons.svg#settings");
    svg.setAttribute("aria-hidden", "true");
    svg.appendChild(use);
    trigger.appendChild(svg);
    wrap.appendChild(trigger);
    topRight.querySelector(".fov-picker").after(wrap);

    const panel = el("div", "ui-custom-panel");
    panel.id = "ui-custom-panel";
    panel.setAttribute("role", "dialog");
    panel.setAttribute("aria-label", "Personalizar apariencia, lectura e índice");
    panel.hidden = true;

    const closePanel = (returnFocus = false) => {
      panel.hidden = true;
      trigger.setAttribute("aria-expanded", "false");
      if (returnFocus) trigger.focus();
    };

    const captureAnchor = () => {
      const scrollY = window.scrollY;
      if (scrollY < 300) return { scrollY, el: null, top: 0 };
      const cands = document.querySelectorAll("#chapter-article h2, #chapter-article h3, #chapter-article p, #chapter-article details");
      let best = null;
      for (const node of cands) {
        const r = node.getBoundingClientRect();
        if (r.height > 0 && r.bottom > 0 && r.top >= -8) {
          best = { scrollY, el: node, top: r.top };
          break;
        }
      }
      return best || { scrollY, el: null, top: 0 };
    };

    const restoreAnchor = (anchor) => {
      const run = () => {
        if (anchor.el && anchor.el.isConnected) {
          const delta = anchor.el.getBoundingClientRect().top - anchor.top;
          window.scrollTo({ top: Math.max(0, window.scrollY + delta), behavior: "instant" });
        } else {
          window.scrollTo({ top: anchor.scrollY, behavior: "instant" });
        }
      };
      run();
      requestAnimationFrame(run);
    };

    const applyProfile = (name) => {
      const anchor = captureAnchor();
      const th = window.PyBook?.theme;
      if (name === "lectura") {
        th?.applyReadingFov?.(0.95);
        th?.applyReadingPrefs?.({ ...(th.getReadingPrefs?.() || {}), fontFamily: "editorial", fontSize: 1.05, lineHeight: 1.75, letterSpacing: 0 });
        applyShellPrefs({ ...readShellPrefs(), sidebarDensity: "comfortable", profile: "lectura" });
        setProgressOpen(false);
      } else if (name === "compacto") {
        th?.applyReadingFov?.(1.25);
        th?.applyReadingPrefs?.({ ...(th.getReadingPrefs?.() || {}), fontFamily: "sans", fontSize: 0.95, lineHeight: 1.5, letterSpacing: 0 });
        applyShellPrefs({ ...readShellPrefs(), sidebarDensity: "compact", hidePomodoro: true, hideGithub: true, profile: "compacto" });
        setProgressOpen(false);
      }
      renderPanel();
      restoreAnchor(anchor);
    };

    const restoreAppearance = () => {
      const anchor = captureAnchor();
      const th = window.PyBook?.theme;
      th?.applyTheme?.("paper");
      th?.applyReadingFov?.(1.0);
      th?.applyReadingPrefs?.({
        fontSize: 1.0,
        lineHeight: 1.65,
        letterSpacing: 0,
        fontFamily: "editorial",
        focusMode: false,
        collapseAdvanced: false,
      });
      applyMotionMode("system");
      applyShellPrefs(DEFAULT_SHELL_PREFS);
      setProgressOpen(false);
      renderPanel();
      restoreAnchor(anchor);
      window.PyBook?.announce?.("Apariencia restaurada. Tu progreso e intentos siguen intactos.");
    };

    function renderPanel() {
      const sp = readShellPrefs();
      const th = window.PyBook?.theme;
      const rp = th?.getReadingPrefs?.() || { fontSize: 1.0, fontFamily: "editorial" };
      const curTh = currentTheme();
      const curFov = currentFov();
      const motionMode = readMotionMode();

      panel.replaceChildren();

      const head = el("div", "ui-custom-head");
      head.append(el("strong", "", "Personalizar"));
      const xBtn = el("button", "ui-chip-btn", "× Cerrar");
      xBtn.type = "button";
      xBtn.addEventListener("click", () => closePanel(true));
      head.appendChild(xBtn);
      panel.appendChild(head);

      // Perfiles rápidos
      const sProf = el("div", "ui-custom-sec");
      sProf.appendChild(el("p", "ui-custom-sec-title", "Perfiles"));
      const pRow = el("div", "ui-custom-chips");
      [["lectura", "Lectura"], ["compacto", "Compacto"]].forEach(([id, lbl]) => {
        const b = el("button", "ui-chip-btn", lbl);
        b.type = "button";
        b.dataset.uiProfile = id;
        b.setAttribute("aria-pressed", String(sp.profile === id));
        b.addEventListener("click", () => applyProfile(id));
        pRow.appendChild(b);
      });
      sProf.appendChild(pRow);
      panel.appendChild(sProf);

      // Apariencia
      const sApp = el("div", "ui-custom-sec");
      sApp.appendChild(el("p", "ui-custom-sec-title", "Apariencia"));
      const tRow = el("div", "ui-custom-chips");
      [["paper", "Papel"], ["light", "Claro"], ["coal", "Oscuro"], ["ayu", "Noche"]].forEach(([id, lbl]) => {
        const b = el("button", "ui-chip-btn", lbl);
        b.type = "button";
        b.dataset.uiTheme = id;
        b.setAttribute("aria-pressed", String(curTh === id));
        b.addEventListener("click", () => {
          th?.applyTheme?.(id);
          renderPanel();
        });
        tRow.appendChild(b);
      });
      sApp.appendChild(tRow);

      const motion = el("div", "ui-custom-motion");
      const mRow = el("div", "ui-custom-chips");
      motion.append(el("span", "", "Animaciones"), mRow);
      [["system", "Sistema"], ["on", "Activas"], ["off", "Desactivadas"]].forEach(([id, lbl]) => {
        const b = el("button", "ui-chip-btn", lbl);
        b.type = "button";
        b.dataset.uiMotion = id;
        b.setAttribute("aria-pressed", String(motionMode === id));
        b.addEventListener("click", () => {
          applyMotionMode(id);
          renderPanel();
        });
        mRow.appendChild(b);
      });
      sApp.appendChild(motion);

      const chkPomo = el("label", "ui-custom-check");
      const iPomo = el("input"); iPomo.type = "checkbox"; iPomo.checked = sp.hidePomodoro; iPomo.id = "ui-hide-pomodoro";
      iPomo.addEventListener("change", () => { applyShellPrefs({ ...readShellPrefs(), hidePomodoro: iPomo.checked, profile: null }); renderPanel(); });
      chkPomo.append(iPomo, el("span", "", "Ocultar Pomodoro de la barra"));

      const chkGh = el("label", "ui-custom-check");
      const iGh = el("input"); iGh.type = "checkbox"; iGh.checked = sp.hideGithub; iGh.id = "ui-hide-github";
      iGh.addEventListener("change", () => {
        applyShellPrefs({ ...readShellPrefs(), hideGithub: iGh.checked, profile: null });
        renderPanel();
        panel.querySelector("#ui-hide-github")?.focus({ preventScroll: true });
      });
      chkGh.append(iGh, el("span", "", "Ocultar enlace GitHub de la barra"));
      sApp.append(chkPomo, chkGh);

      const accLinks = el("div", "ui-custom-links");
      const openPomo = el("button", "", "Abrir Pomodoro");
      openPomo.type = "button";
      openPomo.addEventListener("click", () => { closePanel(false); document.getElementById("pomodoro-toggle")?.click(); });
      const ghLink = el("a", "", "Repositorio GitHub");
      ghLink.href = "https://github.com/nicojjl/LibroInteractivo";
      ghLink.target = "_blank";
      ghLink.rel = "noopener noreferrer";
      for (const [target, selector] of [[openPomo, "#pomodoro-toggle svg"], [ghLink, ".topbar-right .external-link svg"]]) {
        const icon = document.querySelector(selector);
        if (icon) target.prepend(icon.cloneNode(true));
      }
      accLinks.append(openPomo, ghLink);
      sApp.appendChild(accLinks);
      panel.appendChild(sApp);

      // Lectura
      const sRead = el("div", "ui-custom-sec");
      sRead.appendChild(el("p", "ui-custom-sec-title", "Lectura"));
      const wRow = el("div", "ui-custom-chips");
      [["0.75", "0.75×"], ["1", "1.0×"], ["1.25", "1.25×"], ["1.5", "1.5×"], ["full", "Max"]].forEach(([v, lbl]) => {
        const b = el("button", "ui-chip-btn", lbl);
        b.type = "button";
        b.dataset.uiWidth = v;
        b.setAttribute("aria-pressed", String(curFov === v || (v === "1" && Math.abs(Number(curFov) - 1) < 0.02)));
        b.addEventListener("click", () => {
          th?.applyReadingFov?.(v);
          renderPanel();
        });
        wRow.appendChild(b);
      });
      sRead.appendChild(wRow);

      const szRow = el("label", "ui-custom-row");
      szRow.htmlFor = "ui-custom-size";
      const szVal = el("span", "", `${Number(rp.fontSize || 1.0).toFixed(2)}rem`);
      szRow.append(el("span", "", "Tamaño de texto"), szVal);
      const szInp = el("input");
      szInp.type = "range"; szInp.id = "ui-custom-size";
      szInp.min = "0.9"; szInp.max = "1.35"; szInp.step = "0.05";
      szInp.value = String(rp.fontSize || 1.0);
      const paintSize = () => {
        const fraction = (szInp.valueAsNumber - Number(szInp.min)) / (Number(szInp.max) - Number(szInp.min));
        szInp.style.setProperty("--reading-size-progress", `${fraction * 100}%`);
      };
      paintSize();
      szInp.addEventListener("input", () => {
        const val = Number(szInp.value);
        szVal.textContent = `${val.toFixed(2)}rem`;
        paintSize();
        th?.applyReadingPrefs?.({ ...(th.getReadingPrefs?.() || {}), fontSize: val });
        applyShellPrefs({ ...readShellPrefs(), profile: null });
      });
      const range = el("div", "ui-custom-range");
      for (const label of ["A", "A+"]) {
        const mark = el("span", "", label);
        mark.setAttribute("aria-hidden", "true");
        range.append(mark);
      }
      range.insertBefore(szInp, range.lastChild);
      sRead.append(szRow, range);
      panel.appendChild(sRead);

      // Índice
      const sIdx = el("div", "ui-custom-sec");
      sIdx.appendChild(el("p", "ui-custom-sec-title", "Índice"));
      const dRow = el("div", "ui-custom-chips");
      [["comfortable", "Densidad cómoda"], ["compact", "Densidad compacta"]].forEach(([id, lbl]) => {
        const b = el("button", "ui-chip-btn", lbl);
        b.type = "button";
        b.dataset.uiDensity = id;
        b.setAttribute("aria-pressed", String(sp.sidebarDensity === id));
        b.addEventListener("click", () => {
          applyShellPrefs({ ...readShellPrefs(), sidebarDensity: id, profile: null });
          renderPanel();
        });
        dRow.appendChild(b);
      });
      sIdx.appendChild(dRow);

      const chkProg = el("label", "ui-custom-check");
      const iProg = el("input"); iProg.type = "checkbox"; iProg.id = "ui-progress-open-chk";
      iProg.checked = readOpenPref();
      iProg.addEventListener("change", () => setProgressOpen(iProg.checked));
      chkProg.append(iProg, el("span", "", "Mostrar resumen de progreso al abrir"));
      sIdx.appendChild(chkProg);
      panel.appendChild(sIdx);

      // Pie: Restaurar apariencia
      const foot = el("div", "ui-custom-foot");
      const rstBtn = el("button", "ui-chip-btn", "Restaurar apariencia");
      rstBtn.type = "button";
      rstBtn.id = "ui-restore-appearance";
      const resetIcon = svg.cloneNode(true);
      resetIcon.firstElementChild.setAttribute("href", "assets/sidebar-icons.svg#reset");
      rstBtn.prepend(resetIcon);
      rstBtn.addEventListener("click", restoreAppearance);
      foot.append(rstBtn, el("p", "ui-custom-note", "Revierte solo apariencia, lectura e índice; conserva progreso, intentos y respaldos."));
      panel.appendChild(foot);
    }

    trigger.addEventListener("click", (e) => {
      e.stopPropagation();
      const opening = panel.hidden;
      if (opening) {
        renderPanel();
        panel.hidden = false;
        trigger.setAttribute("aria-expanded", "true");
        panel.querySelector("button")?.focus();
      } else {
        closePanel(false);
      }
    });

    panel.addEventListener("click", (e) => e.stopPropagation());
    panel.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        closePanel(true);
      }
    });
    document.addEventListener("click", () => { if (!panel.hidden) closePanel(false); });
    document.body.appendChild(panel);
  }

  const UI = (window.PyBookUiShell = window.PyBookUiShell || {});
  UI.setProgressOpen = setProgressOpen;
  UI.isProgressOpen = () => document.getElementById("sidebar-progress-toggle")?.getAttribute("aria-expanded") === "true";
  UI.syncPercentages = syncPercentages;
  UI.readShellPrefs = readShellPrefs;
  UI.applyShellPrefs = applyShellPrefs;

  function initCoursePanel() {
    const nav = document.getElementById("chapter-nav");
    const wide = window.matchMedia("(min-width: 901px)");
    let openId;
    const roots = () => nav.querySelectorAll(":scope > ul > .nav-group");
    const sync = () => {
      for (const group of roots()) {
        const open = wide.matches && group.dataset.nodeId === openId;
        group.classList.toggle("course-panel-open", open);
        const expanded = wide.matches ? open : group.classList.contains("is-expanded");
        group.querySelectorAll(":scope > .nav-row > button").forEach((button) => {
          button.setAttribute("aria-expanded", String(expanded));
        });
      }
    };
    const close = (restoreFocus = false) => {
      if (!openId) return;
      const trigger = [...roots()].find((group) => group.dataset.nodeId === openId)
        ?.querySelector(".nav-course-btn");
      openId = undefined;
      sync();
      if (restoreFocus) trigger?.focus();
    };
    UI.toggleCoursePanel = (group) => {
      if (!wide.matches || !group.querySelector(":scope > .nav-course-root")) return;
      if (openId === group.dataset.nodeId) {
        close();
        return false;
      }
      openId = group.dataset.nodeId;
      sync();
      return true;
    };
    new MutationObserver(sync).observe(nav, { childList: true });
    wide.addEventListener("change", () => { close(); sync(); });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && openId) close(true);
    });
    document.addEventListener("click", (event) => {
      if (!event.target.closest(".nav-course-root, .course-panel-open > .nav-children") ||
          event.target.closest(".course-panel-open > .nav-children a[href]")) close();
    });
    window.addEventListener("hashchange", () => close());
    sync();
  }

  function boot() {
    initCollapsibleProgress();
    initCustomizePanel();
    initCoursePanel();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
