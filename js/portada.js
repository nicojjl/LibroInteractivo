/* Mejoras ligeras de la portada (fuera del núcleo JS para respetar presupuesto <= 120 KB):
 * - Reutiliza pybook_last_chapter_v1 para mostrar "Continuar" + título real o "Explorar cursos".
 * - Conecta "Buscar lección" y el atajo "S" al buscador existente (#search-bar / #search-input).
 * - Destaca el curso reciente usando el historial real sin alterar el orden del catálogo.
 */
(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const LAST_KEY = "pybook_last_chapter_v1";
  let shortcutBound = false;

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

  function getSavedChapterId() {
    try {
      const fromStorage = PyBook.storage?.get?.(LAST_KEY, "");
      if (typeof fromStorage === "string" && fromStorage) return fromStorage;
    } catch {
      // Fallback directo si storage wrapper no está listo
    }
    try {
      const raw = localStorage.getItem(LAST_KEY) || "";
      if (!raw) return "";
      if (raw.startsWith('"') && raw.endsWith('"')) return JSON.parse(raw);
      return raw;
    } catch {
      return "";
    }
  }

  function resolveChapter(id) {
    if (!id || id === "portada") return null;
    const ctx = PyBook._ctx;
    const chapters = Array.isArray(ctx?.chapters) ? ctx.chapters : [];
    const found = chapters.find((c) => c && c.id === id);
    if (found) return { id: found.id, title: found.title || found.id, courseKey: "python" };
    return null;
  }

  function enhancePortada() {
    bindGlobalShortcut();
    const article = PyBook._ctx?.els?.article || document.getElementById("chapter-content") || document;
    const root = article.querySelector(".welcome-page");
    if (!root) return;

    const cta = root.querySelector("#portada-primary-cta");
    const searchBtn = root.querySelector("#portada-search-btn");
    const savedId = getSavedChapterId();
    const recent = resolveChapter(savedId);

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

  PyBook.enhancePortada = enhancePortada;
  bindGlobalShortcut();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => {
      if (document.querySelector(".welcome-page")) enhancePortada();
    });
  }
})();
