/* Mejoras de la portada (fuera del núcleo JS para respetar presupuesto <= 120 KB):
 * - Registra la última lección válida abierta desde cualquiera de los 9 cursos en pybook_last_chapter_v1.
 * - Resuelve ruta, título y curso real validando contra el catálogo vigente (conserva compatibilidad con historial previo).
 * - Al cambiar de curso, actualiza tanto "Continuar" como la tarjeta "Reciente" sin alterar el orden del catálogo.
 * - Vuelve a "Explorar cursos" si no hay historial o si la referencia guardada ya no existe.
 * - Conecta "Buscar lección" y el atajo "S" al buscador existente (#search-bar / #search-input).
 */
(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const LAST_KEY = "pybook_last_chapter_v1";
  const LAST_META_KEY = "pybook_last_lesson_v1";
  const RETIRED_RE = /^(elec-|tel335-simulador-red$|db-laboratorio$|redes-laboratorio$)/;
  const catalogCache = new Map();
  let shortcutBound = false;
  let trackBound = false;
  let renderSeq = 0;

  const COURSE_CATALOGS = {
    optimizacion: "optimizacion/data/catalog.json",
    tel335: "tel335/data/catalog.json",
    redes: "redes/data/catalog.json",
    db: "db/data/catalog.json",
    ia: "ia/data/catalog.json",
    aed: "aed/data/catalog.json",
    linux: "linux/data/catalog.json",
  };

  const STATIC_ROUTES = {
    "ingles-anki": { courseKey: "ingles", title: "Anki · Tarjetas de repaso (A1–C2)" },
    "ingles-certamenes": { courseKey: "ingles", title: "Certámenes por destreza (MCER A1–C2)" },
    "ingles-b1-preliminary": { courseKey: "ingles", title: "Cambridge B1 Preliminary" },
    "opt-bloque-1": { courseKey: "optimizacion", title: "Parcial Bloque I · Optimización" },
    "opt-bloque-2": { courseKey: "optimizacion", title: "Parcial Bloque II · Optimización" },
    "opt-bloque-3": { courseKey: "optimizacion", title: "Parcial Bloque III · Optimización" },
    "opt-certamen-final": { courseKey: "optimizacion", title: "Simulacro final · Optimización" },
    "tel335-proyecto-continuo": { courseKey: "tel335", title: "Proyecto ReservaSala (6 hitos)" },
    "redes-practica-final": { courseKey: "redes", title: "Redes en la práctica (12 casos)" },
    "redes-guias": { courseKey: "redes", title: "Guías y casos de Redes" },
    "db-laboratorios": { courseKey: "db", title: "Laboratorios SQL · Bases de datos" },
    "ia-notaclave": { courseKey: "ia", title: "Laboratorio NotaClave · IA" },
    "ia-evals": { courseKey: "ia", title: "Evals V1 vs V2 · IA" },
    "aed-programa": { courseKey: "aed", title: "Programa 12 módulos · AED" },
    "aed-laboratorios": { courseKey: "aed", title: "Laboratorios · AED" },
    "linux-laboratorios": { courseKey: "linux", title: "Incidentes y laboratorios · Linux" },
  };

  function prefersReducedMotion() {
    const root = document.documentElement;
    if (root.getAttribute("data-motion") === "off" || root.getAttribute("data-motion-off") === "1") {
      return true;
    }
    return Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  }

  function openExistingSearch() {
    const bar = document.getElementById("search-bar");
    const toggle = document.getElementById("search-toggle");
    const input = document.getElementById("search-input");
    if (bar && bar.classList.contains("hidden") && toggle) {
      toggle.click();
    } else if (input) {
      input.focus();
    }
    if (input && document.activeElement !== input) {
      input.focus();
    }
  }

  function bindGlobalShortcut() {
    if (shortcutBound) return;
    shortcutBound = true;
    document.addEventListener("keydown", (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key !== "s" && e.key !== "S") return;
      const t = e.target;
      const tag = (t && t.tagName) || "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
      e.preventDefault();
      openExistingSearch();
    });
  }

  function readStorage(key, fallback) {
    try {
      const fromStorage = PyBook.storage?.get?.(key, undefined);
      if (fromStorage !== undefined && fromStorage !== null) return fromStorage;
    } catch {
      // Fallback directo si storage wrapper no está listo
    }
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      try { return JSON.parse(raw); } catch { return raw; }
    } catch {
      return fallback;
    }
  }

  function writeStorage(key, value) {
    try {
      if (PyBook.storage?.set) {
        PyBook.storage.set(key, value);
        return;
      }
    } catch {
      // Fallback directo
    }
    try {
      localStorage.setItem(key, typeof value === "string" ? JSON.stringify(value) : JSON.stringify(value));
    } catch {
      // Ignorar errores de cuota
    }
  }

  function detectCourseKey(id) {
    if (!id || id === "portada" || RETIRED_RE.test(id)) return null;
    if (id.startsWith("ingles-")) return "ingles";
    if (id.startsWith("opt-") || id.startsWith("optimizacion-")) return "optimizacion";
    if (id.startsWith("tel335-")) return "tel335";
    if (id.startsWith("redes-")) return "redes";
    if (id.startsWith("db-")) return "db";
    if (id.startsWith("ia-")) return "ia";
    if (id.startsWith("aed-")) return "aed";
    if (id.startsWith("linux-")) return "linux";
    return "python";
  }

  function cleanLessonTitle(raw, fallback) {
    const t = String(raw || "").trim();
    return t || fallback;
  }

  function findInCatalog(courseKey, catalog, id) {
    if (!catalog) return null;
    if (catalog.welcomeId && id === catalog.welcomeId) {
      const title = catalog.course?.title || catalog.title || catalog.shortTitle || id;
      return { id, title: cleanLessonTitle(title, id), courseKey };
    }
    if (catalog.finalExamId && id === catalog.finalExamId) {
      return { id, title: cleanLessonTitle(`Certamen final · ${catalog.shortTitle || catalog.title || courseKey}`, id), courseKey };
    }
    if (catalog.finalProjectId && id === catalog.finalProjectId) {
      return { id, title: cleanLessonTitle(`Proyecto final · ${catalog.title || courseKey}`, id), courseKey };
    }
    for (const mod of catalog.modules || []) {
      for (const l of mod.lessons || []) {
        if (l && l.id === id) {
          const title = l.rawTitle || l.title || l.shortTitle || id;
          const prefix = l.code && !String(title).startsWith(String(l.code)) ? `${l.code} · ` : "";
          return { id, title: cleanLessonTitle(`${prefix}${title}`, id), courseKey };
        }
      }
      if (mod.examId && mod.examId === id) {
        return { id, title: cleanLessonTitle(`Examen ${mod.code || ""} · ${mod.title || ""}`.trim(), id), courseKey };
      }
    }
    for (const ev of catalog.evaluations || []) {
      if (ev && ev.id === id) {
        return { id, title: cleanLessonTitle(ev.rawTitle || ev.shortTitle || ev.title || id, id), courseKey };
      }
    }
    for (const ctrl of catalog.controls || []) {
      if (ctrl && ctrl.id === id) {
        return { id, title: cleanLessonTitle(ctrl.title || ctrl.code || id, id), courseKey };
      }
    }
    for (const proj of catalog.projects || []) {
      if (proj && proj.id === id) {
        return { id, title: cleanLessonTitle(proj.title || proj.code || id, id), courseKey };
      }
    }
    return null;
  }

  function resolveSync(id) {
    if (!id || id === "portada" || RETIRED_RE.test(id)) return null;
    if (Object.prototype.hasOwnProperty.call(STATIC_ROUTES, id)) {
      return { id, title: STATIC_ROUTES[id].title, courseKey: STATIC_ROUTES[id].courseKey };
    }
    const courseKey = detectCourseKey(id);
    if (!courseKey) return null;
    const ctx = PyBook._ctx || {};
    if (courseKey === "python") {
      const ch = (Array.isArray(ctx.chapters) ? ctx.chapters : []).find((c) => c && c.id === id);
      return ch ? { id: ch.id, title: cleanLessonTitle(ch.title, ch.id), courseKey: "python" } : null;
    }
    if (courseKey === "ingles") {
      for (const list of [ctx.inglesLessons, ctx.listeningLessons, ctx.speakingLessons]) {
        if (!Array.isArray(list)) continue;
        const found = list.find((l) => l && l.id === id);
        if (found) return { id: found.id, title: cleanLessonTitle(found.title || found.rawTitle || found.label, found.id), courseKey: "ingles" };
      }
      return null;
    }
    const cached = ctx[`${courseKey}Catalog`] || catalogCache.get(courseKey);
    return cached ? findInCatalog(courseKey, cached, id) : null;
  }

  async function resolveAsync(id) {
    const syncHit = resolveSync(id);
    if (syncHit) return syncHit;
    if (!id || id === "portada" || RETIRED_RE.test(id)) return null;
    const courseKey = detectCourseKey(id);
    if (!courseKey || courseKey === "python") return null;

    if (courseKey === "ingles") {
      const nav = PyBook.nav;
      if (nav) {
        await Promise.allSettled([
          nav.ensureInglesManifest?.(),
          nav.ensureListeningManifest?.(),
          nav.ensureSpeakingManifest?.(),
        ]);
      }
      return resolveSync(id);
    }

    const url = COURSE_CATALOGS[courseKey];
    if (!url) return null;
    let catalog = catalogCache.get(courseKey) || PyBook._ctx?.[`${courseKey}Catalog`] || null;
    if (!catalog) {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        catalog = await res.json();
        catalogCache.set(courseKey, catalog);
      } catch {
        return null;
      }
    }
    return findInCatalog(courseKey, catalog, id);
  }

  function applyPortadaState(root, recent) {
    const cta = root.querySelector("#portada-primary-cta");
    const searchBtn = root.querySelector("#portada-search-btn");

    root.querySelectorAll(".welcome-course").forEach((card) => {
      card.removeAttribute("data-recent");
      card.querySelector(".welcome-recent-tag")?.remove();
    });

    if (cta) {
      if (recent) {
        cta.href = `#${recent.id}`;
        cta.classList.add("has-recent");
        cta.textContent = "";
        const kicker = document.createElement("span");
        kicker.className = "welcome-cta-kicker";
        kicker.textContent = "Continuar";
        const title = document.createElement("span");
        title.className = "welcome-cta-title";
        title.textContent = recent.title;
        cta.append(kicker, title);
        cta.setAttribute("aria-label", `Continuar: ${recent.title}`);

        const recentCard = root.querySelector(`.welcome-course[data-course-key="${recent.courseKey}"]`);
        if (recentCard) {
          recentCard.setAttribute("data-recent", "true");
          const tag = document.createElement("span");
          tag.className = "welcome-recent-tag";
          tag.textContent = "Reciente";
          recentCard.appendChild(tag);
        }
      } else {
        cta.href = "#portada-cursos";
        cta.classList.remove("has-recent");
        cta.textContent = "Explorar cursos";
        cta.removeAttribute("aria-label");
        if (!cta.dataset.boundExplore) {
          cta.dataset.boundExplore = "1";
          cta.addEventListener("click", (e) => {
            if (cta.classList.contains("has-recent")) return;
            e.preventDefault();
            const target = root.querySelector("#portada-cursos");
            const heading = root.querySelector("#portada-cursos-heading");
            if (target) {
              target.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
            }
            if (heading) {
              heading.setAttribute("tabindex", "-1");
              heading.focus({ preventScroll: true });
            }
          });
        }
      }
    }

    if (searchBtn && !searchBtn.dataset.boundSearch) {
      searchBtn.dataset.boundSearch = "1";
      searchBtn.addEventListener("click", openExistingSearch);
    }
  }

  function recordCurrentIfValid() {
    const rawHash = (window.location.hash || "").replace(/^#/, "").split("~")[0];
    if (!rawHash || rawHash === "portada" || RETIRED_RE.test(rawHash)) return;
    if (/^Lección no encontrada/i.test(document.title || "")) return;

    resolveAsync(rawHash).then((resolved) => {
      if (!resolved) return;
      const curHash = (window.location.hash || "").replace(/^#/, "").split("~")[0];
      if (curHash !== resolved.id) return;
      writeStorage(LAST_KEY, resolved.id);
      writeStorage(LAST_META_KEY, resolved);
    });
  }

  function bindLessonTracking() {
    if (trackBound) return;
    trackBound = true;
    window.addEventListener("hashchange", () => {
      const h = (window.location.hash || "").replace(/^#/, "").split("~")[0];
      if (h === "portada") return;
      recordCurrentIfValid();
    });
    const h = (window.location.hash || "").replace(/^#/, "").split("~")[0];
    if (h && h !== "portada") {
      recordCurrentIfValid();
    }
  }

  function getSavedChapterId() {
    const v = readStorage(LAST_KEY, "");
    return typeof v === "string" ? v : "";
  }

  function enhancePortada() {
    bindGlobalShortcut();
    bindLessonTracking();
    const article = PyBook._ctx?.els?.article || document.getElementById("chapter-content") || document;
    const root = article.querySelector(".welcome-page");
    if (!root) return;

    const mySeq = ++renderSeq;
    const savedId = getSavedChapterId();
    const syncHit = resolveSync(savedId);

    // Pintado inmediato (evita parpadeo para Python, rutas estáticas y catálogos en caché)
    if (syncHit) {
      applyPortadaState(root, syncHit);
    } else {
      // Estado provisional si aún falta cargar el catálogo del curso guardado
      applyPortadaState(root, null);
    }

    // Validación definitiva contra el catálogo real (soporta los 9 cursos y recarga en frío)
    if (savedId && savedId !== "portada" && !syncHit) {
      resolveAsync(savedId).then((resolved) => {
        if (mySeq !== renderSeq) return;
        const liveRoot = (PyBook._ctx?.els?.article || document.getElementById("chapter-content") || document).querySelector(".welcome-page");
        if (!liveRoot) return;
        applyPortadaState(liveRoot, resolved);
      });
    }
  }

  PyBook.enhancePortada = enhancePortada;
  bindGlobalShortcut();
  bindLessonTracking();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      if (document.querySelector(".welcome-page")) enhancePortada();
    });
  } else if (document.querySelector(".welcome-page")) {
    enhancePortada();
  }
})();
