/**
 * Interfaz de estudio para Anki · Tarjetas de repaso (A1–C2).
 * Fase 3: Lista de mazos (nuevas, en aprendizaje, por repasar), sesión de estudio,
 * atajos de teclado (Espacio / 1-4 sin dispararse al escribir), deshacer y resumen.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(
      require("./anki-db.js"),
      require("./anki-scheduler.js"),
      null,
      require("./anki-sanitizer.js"),
      require("./anki-listening.js")
    );
  } else {
    const ReadBook = (root.ReadBook = root.ReadBook || {});
    ReadBook.ankiUI = factory(ReadBook.ankiDB, ReadBook.ankiScheduler, ReadBook.storage, ReadBook.ankiSanitizer, ReadBook.ankiListening);
    if (root.document && root.document.readyState === "loading") {
      root.document.addEventListener("DOMContentLoaded", () => {
        if (root.document.getElementById("anki-theme")) {
          ReadBook.ankiUI.mount({
            document: root.document,
            window: root,
            indexedDB: root.indexedDB,
            storage: ReadBook.storage,
          });
        }
      });
    } else if (root.document && root.document.getElementById("anki-theme")) {
      ReadBook.ankiUI.mount({
        document: root.document,
        window: root,
        indexedDB: root.indexedDB,
        storage: ReadBook.storage,
      });
    }
  }
})(typeof self !== "undefined" ? self : this, function (ankiDB, ankiScheduler, defaultStorage, ankiSanitizer, ankiListening) {
  "use strict";

  const DEMO_DECK_ID = "deck:demo-a1-10";
  const A1_VOCAB_DECK_ID = "deck:a1-vocab-100";
  const A1_LISTENING_DECK_ID = "deck:a1-listening-40";
  const A1_TOPICS_URL = "../data/anki-a1-topics.json";
  const EXPANDABLE_LEVELS = Object.freeze({
    "deck:a1-vocab-100": {
      level: "A1",
      kind: "vocab",
      topicsUrl: "../data/anki-a1-topics.json",
      panelId: "anki-inline-panel-vocab",
      studyAllLabel: "▶ Estudiar todo",
    },
    "deck:a1-listening-40": {
      level: "A1",
      kind: "listening",
      topicsUrl: "../data/anki-a1-topics.json",
      panelId: "anki-inline-panel-listening",
      studyAllLabel: "▶ Estudiar todo",
    },
    "deck:a2-vocab-100": {
      level: "A2",
      kind: "vocab",
      topicsUrl: "../data/anki-a2-topics.json",
      panelId: "anki-inline-panel-a2-vocab",
      studyAllLabel: "▶ Estudiar todo A2",
    },
    "deck:a2-listening-40": {
      level: "A2",
      kind: "listening",
      topicsUrl: "../data/anki-a2-topics.json",
      panelId: "anki-inline-panel-a2-listening",
      studyAllLabel: "▶ Estudiar todo A2",
    },
    "deck:b1-vocab-100": {
      level: "B1",
      kind: "vocab",
      topicsUrl: "../data/anki-b1-topics.json",
      panelId: "anki-inline-panel-b1-vocab",
      studyAllLabel: "▶ Estudiar todo B1",
    },
    "deck:b1-listening-40": {
      level: "B1",
      kind: "listening",
      topicsUrl: "../data/anki-b1-topics.json",
      panelId: "anki-inline-panel-b1-listening",
      studyAllLabel: "▶ Estudiar todo B1",
    },
    "deck:b2-vocab-100": {
      level: "B2",
      kind: "vocab",
      topicsUrl: "../data/anki-b2-topics.json",
      panelId: "anki-inline-panel-b2-vocab",
      studyAllLabel: "▶ Estudiar todo B2",
    },
    "deck:b2-listening-40": {
      level: "B2",
      kind: "listening",
      topicsUrl: "../data/anki-b2-topics.json",
      panelId: "anki-inline-panel-b2-listening",
      studyAllLabel: "▶ Estudiar todo B2",
    },
    "deck:c1-vocab-100": {
      level: "C1",
      kind: "vocab",
      topicsUrl: "../data/anki-c1-topics.json",
      panelId: "anki-inline-panel-c1-vocab",
      studyAllLabel: "▶ Estudiar todo C1",
    },
    "deck:c1-listening-40": {
      level: "C1",
      kind: "listening",
      topicsUrl: "../data/anki-c1-topics.json",
      panelId: "anki-inline-panel-c1-listening",
      studyAllLabel: "▶ Estudiar todo C1",
    },
    "deck:c2-vocab-100": {
      level: "C2",
      kind: "vocab",
      topicsUrl: "../data/anki-c2-topics.json",
      panelId: "anki-inline-panel-c2-vocab",
      studyAllLabel: "▶ Estudiar todo C2",
    },
    "deck:c2-listening-40": {
      level: "C2",
      kind: "listening",
      topicsUrl: "../data/anki-c2-topics.json",
      panelId: "anki-inline-panel-c2-listening",
      studyAllLabel: "▶ Estudiar todo C2",
    },
  });
  const LEVEL_ORDER = Object.freeze(["A1", "A2", "B1", "B2", "C1", "C2"]);
  const LEVEL_META = Object.freeze({
    A1: { label: "Principiante", tone: "a1" },
    A2: { label: "Elemental", tone: "a2" },
    B1: { label: "Intermedio", tone: "b1" },
    B2: { label: "Intermedio Alto", tone: "b2" },
    C1: { label: "Avanzado", tone: "c1" },
    C2: { label: "Maestría", tone: "c2" },
  });

  const ICON_PATHS = Object.freeze({
    import: [
      ["path", { d: "M12 3v12" }],
      ["path", { d: "M7 10l5 5 5-5" }],
      ["path", { d: "M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" }],
    ],
    export: [
      ["path", { d: "M12 15V3" }],
      ["path", { d: "M7 8l5-5 5 5" }],
      ["path", { d: "M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2" }],
    ],
    restore: [
      ["path", { d: "M3 12a9 9 0 1 0 3-6.7L3 8" }],
      ["path", { d: "M3 3v5h5" }],
    ],
    headphones: [
      ["path", { d: "M4 13a8 8 0 0 1 16 0" }],
      ["rect", { x: "3", y: "13", width: "4", height: "7", rx: "1.5" }],
      ["rect", { x: "17", y: "13", width: "4", height: "7", rx: "1.5" }],
    ],
    translate: [
      ["path", { d: "M4 5h8" }],
      ["path", { d: "M8 3v2" }],
      ["path", { d: "M5 5c0 4 2.5 7 6 8.5" }],
      ["path", { d: "M11 5c-1 4-3.5 7-7 8.5" }],
      ["path", { d: "M13 21l4-10 4 10" }],
      ["path", { d: "M14.3 18h5.4" }],
    ],
    book: [
      ["path", { d: "M2 5.5A2.5 2.5 0 0 1 4.5 3H12v17H4.5A2.5 2.5 0 0 0 2 22z" }],
      ["path", { d: "M22 5.5A2.5 2.5 0 0 0 19.5 3H12v17h7.5a2.5 2.5 0 0 1 2.5 2z" }],
    ],
    volume: [
      ["polygon", { points: "11 5 6 9 2 9 2 15 6 15 11 19 11 5" }],
      ["path", { d: "M15.5 8.5a5 5 0 0 1 0 7" }],
      ["path", { d: "M19 5a10 10 0 0 1 0 14" }],
    ],
    volumeMute: [
      ["polygon", { points: "11 5 6 9 2 9 2 15 6 15 11 19 11 5" }],
      ["line", { x1: "23", y1: "9", x2: "17", y2: "15" }],
      ["line", { x1: "17", y1: "9", x2: "23", y2: "15" }],
    ],
  });

  function createIcon(doc, name, className = "anki-ui-icon") {
    const shapes = ICON_PATHS[name];
    if (!shapes || typeof doc.createElementNS !== "function") return null;
    const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("class", className);
    for (const [tag, attrs] of shapes) {
      const node = doc.createElementNS("http://www.w3.org/2000/svg", tag);
      for (const [k, v] of Object.entries(attrs)) {
        node.setAttribute(k, v);
      }
      svg.appendChild(node);
    }
    return svg;
  }

  function escapeRegex(s) {
    return String(s || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  function appendHighlightedText(doc, container, text, terms) {
    const raw = String(text || "");
    const list = [...new Set((terms || []).map((t) => String(t || "").trim()).filter(Boolean))]
      .sort((a, b) => b.length - a.length);
    if (!raw || list.length === 0) {
      container.appendChild(doc.createTextNode(raw));
      return;
    }
    const pattern = list.map(escapeRegex).join("|");
    let rx;
    try {
      rx = new RegExp(`(?<![\\p{L}\\p{N}])(?:${pattern})(?![\\p{L}\\p{N}])`, "giu");
    } catch {
      rx = new RegExp(`\\b(?:${pattern})\\b`, "gi");
    }
    let last = 0;
    let m;
    while ((m = rx.exec(raw)) !== null) {
      if (m[0].length === 0) {
        rx.lastIndex += 1;
        continue;
      }
      if (m.index > last) {
        container.appendChild(doc.createTextNode(raw.slice(last, m.index)));
      }
      const u = doc.createElement("u");
      u.className = "anki-term-underline";
      u.textContent = m[0];
      container.appendChild(u);
      last = m.index + m[0].length;
    }
    if (last < raw.length) {
      container.appendChild(doc.createTextNode(raw.slice(last)));
    }
  }

  function extractExampleEntries(fields) {
    const f = fields || {};
    if (Array.isArray(f.examples) && f.examples.length > 0) {
      return f.examples
        .filter((it) => it && String(it.en || "").trim())
        .map((it) => ({
          en: String(it.en).trim(),
          es: String(it.es || "").trim(),
          equivalentEs: String(it.equivalentEs || "").trim(),
          note: String(it.note || "").trim(),
          matchForms: Array.isArray(it.matchForms) ? it.matchForms : null,
        }));
    }
    const rawEn = String(f.exampleSentence || f.example || "")
      .replace(/\s*·\s*Colocaciones:.*$/i, "")
      .trim();
    if (!rawEn) return [];
    return [{
      en: rawEn,
      es: String(f.exampleEs || "").trim(),
      equivalentEs: String(f.equivalentEs || "").trim(),
      note: String(f.translationNote || "").trim(),
      matchForms: Array.isArray(f.matchForms) ? f.matchForms : null,
    }];
  }

  function resolvePronunciationVariant(preferredVariant, availableVoices, fallbackLang = "en-US") {
    const requested = preferredVariant === "en-GB" || preferredVariant === "en-US"
      ? preferredVariant
      : "auto";
    const targetLang = (requested === "auto" ? fallbackLang : requested).toLowerCase();
    const englishVoices = (Array.isArray(availableVoices) ? availableVoices : [])
      .filter((v) => v && /^en(?:[-_]|$)/i.test(String(v.lang || "")));
    const exactLocal = englishVoices.find((v) => v.localService && String(v.lang).toLowerCase() === targetLang);
    const exactAny = englishVoices.find((v) => String(v.lang).toLowerCase() === targetLang);
    const fallbackLocal = englishVoices.find((v) => v.localService);
    const voice = exactLocal || exactAny || fallbackLocal || englishVoices[0] || null;
    const actualLang = voice ? String(voice.lang) : (requested === "auto" ? fallbackLang : requested);
    const usedFallback = Boolean(
      requested !== "auto" && (!voice || actualLang.toLowerCase() !== targetLang)
    );
    return { requested, actualLang, voice, usedFallback };
  }

  function isBuiltinOfficialDeck(deck) {
    if (!deck || deck.id === DEMO_DECK_ID) return false;
    return deck.source === "builtin" && Boolean(LEVEL_META[String(deck.level || "").toUpperCase()]);
  }

  function getDeckKindKey(deck, detail) {
    const cards = detail && Array.isArray(detail.cards) ? detail.cards : [];
    if (cards.some((c) => c && c.kind === "listening")) return "listening";
    if (String(deck.id || "").includes("listening")) return "listening";
    return "vocab";
  }

  function formatDeckStatusLine(counts) {
    const parts = [];
    if (counts.newAvailable > 0) parts.push(`Nuevas: ${counts.newAvailable}`);
    if (counts.learningDue > 0) parts.push(`En aprendizaje: ${counts.learningDue}`);
    if (counts.reviewAvailable > 0) parts.push(`Por repasar: ${counts.reviewAvailable}`);
    return parts.length > 0 ? parts.join(" · ") : "Al día";
  }

  const BUILTIN_DECK_URLS = Object.freeze([
    "../data/anki-a1-vocab.json",
    "../data/anki-a1-listening.json",
    "../data/anki-a2-vocab.json",
    "../data/anki-a2-listening.json",
    "../data/anki-b1-vocab.json",
    "../data/anki-b1-listening.json",
    "../data/anki-b2-vocab.json",
    "../data/anki-b2-listening.json",
    "../data/anki-c1-vocab.json",
    "../data/anki-c1-listening.json",
    "../data/anki-c2-vocab.json",
    "../data/anki-c2-listening.json",
  ]);

  function buildPayloadFromDeckJson(raw) {
    if (!raw || !raw.deckId || !Array.isArray(raw.cards)) return null;
    const deckId = ankiDB.makeDeckId(raw.deckId);
    const deck = {
      id: deckId,
      title: String(raw.title || deckId),
      description: String(raw.description || ""),
      level: String(raw.level || "A1"),
      source: "builtin",
      author: String(raw.author || "LibroInteractivo"),
      license: String(raw.license || "CC BY 4.0"),
      version: Number(raw.version || 1),
    };

    const notes = [];
    const cards = [];
    for (const item of raw.cards) {
      if (!item || !item.guid) continue;
      const noteId = ankiDB.makeNoteId(deckId, item.guid);
      if (raw.modelType === "listening") {
        notes.push({
          guid: item.guid,
          modelType: "listening",
          fields: {
            target: item.target,
            acceptedAnswers: Array.isArray(item.acceptedAnswers) ? item.acceptedAnswers : [item.target],
            translationEs: item.translationEs || "",
            audioRef: item.audioRef || "",
            speechLang: raw.audioMode === "browser" ? (item.speechLang || raw.speechLang) : "",
            pronunciationVariant: item.pronunciationVariant || "",
            activityType: item.activityType === "comprehension" ? "comprehension" : "dictation",
            prompt: item.prompt || "",
            options: Array.isArray(item.options) ? item.options : null,
            correctOptionId: item.correctOptionId || "",
            answerExplanation: item.answerExplanation || "",
            speakerFormat: item.speakerFormat || "",
            tags: Array.isArray(item.tags) ? item.tags : null,
            level: item.level || deck.level,
          },
        });
        cards.push({
          id: ankiDB.makeCardId(noteId, 0),
          noteId,
          ord: 0,
          kind: "listening",
          front: item.activityType === "comprehension"
            ? (item.prompt || "Escucha el audio y responde")
            : "Escucha y escribe lo que oyes",
          back: item.target,
          audioRef: item.audioRef || "",
        });
      } else {
        notes.push({
          guid: item.guid,
          modelType: "basic",
          fields: {
            front: item.word,
            back: item.register ? `${item.meaningEs} [${item.register}]` : item.meaningEs,
            example: [
              item.example || "",
              item.collocation ? `Colocaciones: ${item.collocation}` : "",
            ].filter(Boolean).join(" · "),
            collocation: item.collocation || "",
            exampleSentence: item.example || "",
            exampleEs: item.exampleEs || "",
            equivalentEs: item.equivalentEs || "",
            translationNote: item.translationNote || "",
            matchForms: Array.isArray(item.matchForms) ? item.matchForms : null,
            examples: Array.isArray(item.examples) ? item.examples : null,
            prompt: item.prompt || "",
            cardMode: item.cardMode === "produce" ? "produce" : "recognize",
            acceptedAnswers: Array.isArray(item.acceptedAnswers) ? item.acceptedAnswers : null,
            usageNote: item.usageNote || "",
            tags: Array.isArray(item.tags) ? item.tags : null,
            ipa: item.ipa || "",
            register: item.register || "",
            level: item.level || deck.level,
          },
        });
        cards.push({
          id: ankiDB.makeCardId(noteId, 0),
          noteId,
          ord: 0,
          kind: "basic",
          front: item.word,
          back: item.meaningEs,
        });
      }
    }
    return { deck, notes, cards, media: [], replaceContent: true };
  }
  const DEMO_CARDS_DATA = Object.freeze([
    { guid: "a1-01", front: "morning", back: "mañana (parte del día)", example: "Good morning! How are you today?" },
    { guid: "a1-02", front: "water", back: "agua", example: "I drink a glass of water every morning." },
    { guid: "a1-03", front: "house", back: "casa", example: "My house is near the park." },
    { guid: "a1-04", front: "friend", back: "amigo / amiga", example: "She is my best friend at school." },
    { guid: "a1-05", front: "book", back: "libro", example: "I read a short book before sleep." },
    { guid: "a1-06", front: "train", back: "tren", example: "The train arrives at eight o'clock." },
    { guid: "a1-07", front: "breakfast", back: "desayuno", example: "We have breakfast together at seven." },
    { guid: "a1-08", front: "window", back: "ventana", example: "Please open the window for fresh air." },
    { guid: "a1-09", front: "always", back: "siempre", example: "He always arrives early to class." },
    { guid: "a1-10", front: "thank you", back: "gracias", example: "Thank you for your help today." },
  ]);

  function buildDemoDeckPayload() {
    const deck = {
      id: DEMO_DECK_ID,
      title: "Piloto A1 · Vocabulario base (10 tarjetas)",
      description: "Mazo de prueba inicial con palabras frecuentes de nivel A1 y ejemplos en contexto.",
      level: "A1",
      source: "builtin",
      author: "LibroInteractivo",
      license: "CC BY 4.0",
      version: 1,
    };
    const notes = DEMO_CARDS_DATA.map((item) => ({
      guid: item.guid,
      modelType: "basic",
      fields: { front: item.front, back: item.back, example: item.example },
    }));
    const cards = DEMO_CARDS_DATA.map((item) => {
      const noteId = ankiDB.makeNoteId(DEMO_DECK_ID, item.guid);
      return {
        id: ankiDB.makeCardId(noteId, 0),
        noteId,
        ord: 0,
        kind: "basic",
        front: item.front,
        back: item.back,
      };
    });
    return { deck, notes, cards, media: [], replaceContent: true };
  }

  function isEditableTarget(target) {
    if (!target) return false;
    const tag = target.tagName ? String(target.tagName).toUpperCase() : "";
    if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
    if (target.isContentEditable) return true;
    if (typeof target.getAttribute === "function" && target.getAttribute("contenteditable") === "true") {
      return true;
    }
    if (typeof target.closest === "function" && target.closest("[contenteditable='true']")) {
      return true;
    }
    return false;
  }

  function createEl(doc, tag, attrs = {}, children = []) {
    const node = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (v === null || v === undefined || v === false) continue;
      if (k === "className") node.className = String(v);
      else if (k === "textContent") node.textContent = String(v);
      else if (k === "disabled") node.disabled = Boolean(v);
      else if (k === "value") node.value = String(v);
      else node.setAttribute(k, String(v));
    }
    for (const ch of children || []) {
      if (ch === null || ch === undefined) continue;
      if (typeof ch === "string") node.appendChild(doc.createTextNode(ch));
      else node.appendChild(ch);
    }
    return node;
  }


  const SAFE_HTML_TAGS = new Set([
    "B", "STRONG", "I", "EM", "U", "SUB", "SUP", "BR", "P", "DIV", "SPAN",
    "UL", "OL", "LI", "CODE", "PRE", "BLOCKQUOTE", "IMG", "HR",
  ]);
  const SAFE_CLASSES = new Set(["anki-cloze-blank", "anki-cloze-answer", "anki-hint"]);

  function appendSafeNodes(doc, srcNode, targetNode, mediaUrlMap) {
    if (!srcNode || !srcNode.childNodes) return;
    for (const child of Array.from(srcNode.childNodes)) {
      if (child.nodeType === 3) {
        targetNode.appendChild(doc.createTextNode(child.textContent || ""));
      } else if (child.nodeType === 1) {
        const tag = String(child.tagName || "").toUpperCase();
        if (tag === "SCRIPT" || tag === "STYLE" || tag === "IFRAME" || tag === "OBJECT" || tag === "EMBED" || tag === "SVG") {
          continue;
        }
        if (!SAFE_HTML_TAGS.has(tag)) {
          appendSafeNodes(doc, child, targetNode, mediaUrlMap);
          continue;
        }
        const cleanEl = doc.createElement(tag.toLowerCase());
        const rawClass = typeof child.getAttribute === "function" ? child.getAttribute("class") : "";
        if (rawClass) {
          const allowedCls = rawClass.split(/\s+/).filter((c) => SAFE_CLASSES.has(c));
          if (allowedCls.length) cleanEl.className = allowedCls.join(" ");
        }
        if (tag === "IMG") {
          const mediaId = typeof child.getAttribute === "function" ? child.getAttribute("data-anki-media") : "";
          const resolvedUrl = mediaId && mediaUrlMap ? mediaUrlMap.get(mediaId) : "";
          if (!resolvedUrl) continue;
          cleanEl.setAttribute("src", resolvedUrl);
          const alt = (typeof child.getAttribute === "function" && child.getAttribute("alt")) || "Imagen de tarjeta";
          cleanEl.setAttribute("alt", alt);
          targetNode.appendChild(cleanEl);
          continue;
        }
        appendSafeNodes(doc, child, cleanEl, mediaUrlMap);
        targetNode.appendChild(cleanEl);
      }
    }
  }

  function renderSafeRichContent(doc, win, html, mediaUrlMap, className) {
    const container = doc.createElement("div");
    container.className = className
      ? `anki-card-content anki-card-sandbox ${className}`
      : "anki-card-content anki-card-sandbox";
    const text =
      ankiSanitizer && typeof ankiSanitizer.sanitizeHtml === "function"
        ? ankiSanitizer.sanitizeHtml(String(html || ""))
        : String(html || "");
    if (!text) return container;
    if (!/[<>]/.test(text)) {
      container.textContent = text;
      return container;
    }
    const ParserCtor = (win && win.DOMParser) || (typeof DOMParser !== "undefined" ? DOMParser : null);
    if (ParserCtor) {
      try {
        const parsed = new ParserCtor().parseFromString(text, "text/html");
        if (parsed && parsed.body) {
          appendSafeNodes(doc, parsed.body, container, mediaUrlMap);
          return container;
        }
      } catch {
        // Fallback a texto plano abajo
      }
    }
    container.textContent = text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    return container;
  }

  function applyTheme(doc, themeVal, storage) {
    const valid = ["paper", "light", "coal", "ayu"].includes(themeVal) ? themeVal : "paper";
    if (doc && doc.documentElement) {
      doc.documentElement.dataset.theme = valid;
    }
    const sel = doc && doc.getElementById("anki-theme");
    if (sel) sel.value = valid;
    if (storage && typeof storage.setTheme === "function") {
      storage.setTheme(valid);
    }
    return valid;
  }

  async function mount({
    document: doc,
    window: win = typeof window !== "undefined" ? window : null,
    indexedDB: idbImpl = typeof indexedDB !== "undefined" ? indexedDB : null,
    storage = defaultStorage,
    nowFn = () => Date.now(),
    dbName = ankiDB.DB_NAME,
    workerFactory = null,
    parseApkgFn = null,
    assetBase = "",
    signal,
    standalone = true,
  } = {}) {
    const assetUrl = (relative) => assetBase ? new URL(relative, assetBase).href : relative;
    const rootEl = doc.getElementById("anki-app");
    if (!rootEl) throw new Error("Falta #anki-app en el documento");
    const liveEl = doc.getElementById("anki-live");
    const el = (tag, attrs = {}, children = []) => createEl(doc, tag, attrs, children);

    const scheduler = ankiScheduler.createScheduler();

    const state = {
      db: null,
      view: "decks", // "decks" | "study" | "summary"
      decks: [],
      deckDetails: new Map(), // deckId -> { deck, cards, notesMap, statesMap, counts }
      limits: { ...ankiScheduler.DEFAULT_LIMITS },
      dailyTracker: null,
      activeDeckId: null,
      currentPick: null,
      revealed: false,
      undoStack: [],
      sessionStats: { reviewed: 0, ratings: { 1: 0, 2: 0, 3: 0, 4: 0 } },
      errorMsg: "",
      infoMsg: "",
      busy: false,
      importProgress: null,
      pendingImport: null,
      mediaUrls: new Map(),
      activeCardMediaUrls: new Map(),
      listening: {
        input: "",
        result: null,
        slowRate: false,
        audioError: false,
      },
      activeAudioEl: null,
      storageStats: null,
      confirmDeleteDeckId: null,
      limitsOpen: false,
      topicsDeckId: null,
      topicsData: null,
      topicsLoading: false,
      topicsError: "",
      topicsByLevel: new Map(),
      topicsLoadingByLevel: new Map(),
      topicsErrorByLevel: new Map(),
      topicsWordsOpen: false,
      activeTopicGroup: "all",
      activeSession: null, // { deckId, cardIdSet, topicId, modeLabel, routeLabel, returnView, returnExpandedDeckId, returnFocusSelector }
      expandedA1DeckId: null,
      savedHomeScrollY: null,
      produceInput: "",
      produceChecked: null,
      selectedOptionId: null,
      openTranslations: new Set(),
      pendingRevealAnim: false,
      volumeOpen: false,
      volumes: {
        speech: 100,
        file: 100,
      },
    };

    const VOL_KEY_SPEECH = "pybook_anki_vol_speech";
    const VOL_KEY_FILE = "pybook_anki_vol_file";

    function clampVolume(val, maxVal) {
      const n = Number(val);
      if (!Number.isFinite(n)) return 100;
      return Math.max(0, Math.min(maxVal, Math.round(n)));
    }

    function loadSavedVolumes() {
      const ls = (win && win.localStorage) || (typeof localStorage !== "undefined" ? localStorage : null);
      if (!ls || typeof ls.getItem !== "function") return;
      try {
        const sp = ls.getItem(VOL_KEY_SPEECH);
        if (sp !== null) state.volumes.speech = clampVolume(JSON.parse(sp), 100);
      } catch {}
      try {
        const fl = ls.getItem(VOL_KEY_FILE);
        if (fl !== null) state.volumes.file = clampVolume(JSON.parse(fl), 200);
      } catch {}
    }

    function saveVolumePref(kind, val) {
      const maxVal = kind === "file" ? 200 : 100;
      const clamped = clampVolume(val, maxVal);
      state.volumes[kind] = clamped;
      const ls = (win && win.localStorage) || (typeof localStorage !== "undefined" ? localStorage : null);
      if (!ls || typeof ls.setItem !== "function") return clamped;
      try {
        ls.setItem(kind === "file" ? VOL_KEY_FILE : VOL_KEY_SPEECH, JSON.stringify(clamped));
      } catch {}
      return clamped;
    }

    loadSavedVolumes();

    let audioCtx = null;
    const audioGainMap = new WeakMap();

    function getAudioContext() {
      if (audioCtx) return audioCtx;
      const Ctor = (win && (win.AudioContext || win.webkitAudioContext))
        || (typeof AudioContext !== "undefined" ? AudioContext : null);
      if (!Ctor) return null;
      try {
        audioCtx = new Ctor();
        return audioCtx;
      } catch {
        return null;
      }
    }

    function ensureAudioGainChain(audioEl) {
      if (!audioEl) return null;
      if (audioGainMap.has(audioEl)) return audioGainMap.get(audioEl);
      const ctx = getAudioContext();
      if (!ctx || typeof ctx.createMediaElementSource !== "function" || typeof ctx.createGain !== "function") {
        return null;
      }
      try {
        const source = ctx.createMediaElementSource(audioEl);
        const gainNode = ctx.createGain();
        gainNode.gain.value = clampVolume(state.volumes.file, 200) / 100;
        source.connect(gainNode);
        gainNode.connect(ctx.destination);
        const chain = { ctx, source, gainNode };
        audioGainMap.set(audioEl, chain);
        return chain;
      } catch {
        return null;
      }
    }

    function applyFileVolume(audioEl, val) {
      const chain = audioEl ? audioGainMap.get(audioEl) : null;
      if (chain && chain.gainNode && chain.gainNode.gain) {
        const clamped = clampVolume(val, 200);
        try { audioEl.volume = 1; } catch {}
        chain.gainNode.gain.value = clamped / 100;
        return clamped;
      }
      const clamped = clampVolume(val, 100);
      if (audioEl) {
        try { audioEl.volume = clamped / 100; } catch {}
      }
      return clamped;
    }

    function isAudioGainSupported(audioEl) {
      if (!audioEl) return false;
      if (audioGainMap.has(audioEl)) return true;
      const Ctor = (win && (win.AudioContext || win.webkitAudioContext))
        || (typeof AudioContext !== "undefined" ? AudioContext : null);
      return Boolean(Ctor);
    }

    function announce(msg) {
      if (liveEl) liveEl.textContent = String(msg || "");
    }

    if (standalone) {
      const themeSelect = doc.getElementById("anki-theme");
      const initialTheme = storage?.getTheme?.() || doc.documentElement?.dataset.theme || "paper";
      applyTheme(doc, initialTheme, null);
      themeSelect?.addEventListener("change", () => applyTheme(doc, themeSelect.value, storage));
      win?.addEventListener?.("storage", (ev) => {
        if (ev.key === "pybook_theme" && ev.newValue) applyTheme(doc, ev.newValue, null);
      });
    }

    async function loadPersistentState() {
      const now = nowFn();
      const savedLimits = await state.db.getMeta("limits", null);
      state.limits = ankiScheduler.normalizeLimits(savedLimits || ankiScheduler.DEFAULT_LIMITS);
      const dayKey = ankiScheduler.getDayKey(now, { resetHour: state.limits.resetHour });
      const savedTracker = await state.db.getMeta(`dailyTracker:${dayKey}`, null);
      state.dailyTracker = ankiScheduler.normalizeDailyTracker(savedTracker, now, {
        resetHour: state.limits.resetHour,
      });

      let decks = await state.db.listDecks();
      if (typeof fetch === "function") {
        const byId = new Map((decks || []).map((d) => [d.id, d]));
        for (const url of BUILTIN_DECK_URLS) {
          if (signal?.aborted) return;
          try {
            const resp = await fetch(assetUrl(url), { signal });
            if (!resp || !resp.ok) continue;
            const raw = await resp.json();
            const payload = buildPayloadFromDeckJson(raw);
            if (!payload) continue;
            const prev = byId.get(payload.deck.id);
            if (!prev || Number(payload.deck.version || 1) > Number(prev.version || 0)) {
              await state.db.upsertDeckContent(payload, now);
            }
          } catch {
            // Sin red o en pruebas sin archivos estáticos: continúa sin bloquear
          }
        }
        decks = await state.db.listDecks();
      }
      const initialized = await state.db.getMeta("anki:initialized", false);
      if (!initialized) {
        await state.db.setMeta("anki:initialized", true);
      }
      const allDecks = Array.isArray(decks) ? decks : [];
      const retiredDemoRow = allDecks.find((d) => d.id === DEMO_DECK_ID) || null;
      const visibleDecks = allDecks.filter((d) => d.id !== DEMO_DECK_ID);
      state.decks = visibleDecks;
      state.deckDetails.clear();

      let visibleCardCount = 0;
      for (const deck of visibleDecks) {
        const [cards, notes, reviewStates] = await Promise.all([
          state.db.getCardsByDeck(deck.id),
          state.db.getNotesByDeck(deck.id),
          state.db.getReviewStatesByDeck(deck.id),
        ]);
        visibleCardCount += cards.length;
        const notesMap = new Map(notes.map((n) => [n.id, n]));
        const statesMap = new Map(reviewStates.map((s) => [s.cardId, s]));
        const counts = ankiScheduler.getDeckCounts(
          cards,
          statesMap,
          state.dailyTracker,
          state.limits,
          now
        );
        state.deckDetails.set(deck.id, { deck, cards, notesMap, statesMap, counts });
      }
      if (typeof state.db.getStorageStats === "function") {
        const rawStats = await state.db.getStorageStats();
        const perDeck = rawStats && rawStats.perDeckBytes ? rawStats.perDeckBytes : {};
        const demoRowBytes = retiredDemoRow ? JSON.stringify(retiredDemoRow).length : 0;
        const demoTotalBytes = (perDeck[DEMO_DECK_ID] || 0) + demoRowBytes;
        const visibleTotalBytes = Math.max(0, Number(rawStats.totalBytes || 0) - demoTotalBytes);
        state.storageStats = {
          ...rawStats,
          totalBytes: visibleTotalBytes,
          deckCount: visibleDecks.length,
          cardCount: visibleCardCount,
        };
      }
    }

    function refreshDeckCounts(deckId) {
      const now = nowFn();
      const detail = state.deckDetails.get(deckId);
      if (!detail) return;
      detail.counts = ankiScheduler.getDeckCounts(
        detail.cards,
        detail.statesMap,
        state.dailyTracker,
        state.limits,
        now
      );
    }

    async function saveLimits(newPerDay, reviewPerDay) {
      state.limits = ankiScheduler.normalizeLimits({
        ...state.limits,
        newPerDay,
        reviewPerDay,
      });
      await state.db.setMeta("limits", state.limits);
      for (const deckId of state.deckDetails.keys()) {
        refreshDeckCounts(deckId);
      }
      announce("Límites diarios actualizados.");
      render();
    }

    function cacheDeckInServiceWorker(deckId) {
      if (typeof navigator === "undefined" || !navigator.serviceWorker || !navigator.serviceWorker.controller) {
        return;
      }
      const detail = state.deckDetails.get(deckId);
      if (!detail) return;
      const urls = [];
      if (deckId === "deck:a1-vocab-100") urls.push("ingles/data/anki-a1-vocab.json");
      if (deckId === "deck:a1-listening-40") urls.push("ingles/data/anki-a1-listening.json");
      if (deckId === "deck:a2-vocab-100") urls.push("ingles/data/anki-a2-vocab.json");
      if (deckId === "deck:a2-listening-40") urls.push("ingles/data/anki-a2-listening.json");
      if (deckId === "deck:b1-vocab-100") urls.push("ingles/data/anki-b1-vocab.json");
      if (deckId === "deck:b1-listening-40") urls.push("ingles/data/anki-b1-listening.json");
      if (deckId === "deck:b2-vocab-100") urls.push("ingles/data/anki-b2-vocab.json");
      if (deckId === "deck:b2-listening-40") urls.push("ingles/data/anki-b2-listening.json");
      if (deckId === "deck:c1-vocab-100") urls.push("ingles/data/anki-c1-vocab.json");
      if (deckId === "deck:c1-listening-40") urls.push("ingles/data/anki-c1-listening.json");
      if (deckId === "deck:c2-vocab-100") urls.push("ingles/data/anki-c2-vocab.json");
      if (deckId === "deck:c2-listening-40") urls.push("ingles/data/anki-c2-listening.json");
      for (const card of detail.cards) {
        if (card.audioRef && !String(card.audioRef).startsWith("media:")) {
          const clean = String(card.audioRef).replace(/^\.\.\//, "ingles/");
          if (clean.startsWith("ingles/")) urls.push(clean);
        }
      }
      if (urls.length > 0) {
        try {
          navigator.serviceWorker.controller.postMessage({ type: "CACHE_ANKI_DECK", urls: [...new Set(urls)] });
        } catch {
          // Ignora errores de mensajería SW
        }
      }
    }

    function getActiveDeckCards(detail) {
      if (!detail) return [];
      const sess = state.activeSession;
      if (sess && sess.deckId === detail.deck.id && sess.cardIdSet) {
        return detail.cards.filter((c) => sess.cardIdSet.has(c.id));
      }
      return detail.cards;
    }

    function getActiveCounts(detail, now = nowFn()) {
      if (!detail) {
        return { newAvailable: 0, learningDue: 0, reviewAvailable: 0, totalAvailable: 0, newRemainingToday: 0, reviewRemainingToday: 0 };
      }
      return ankiScheduler.getDeckCounts(
        getActiveDeckCards(detail),
        detail.statesMap,
        state.dailyTracker,
        state.limits,
        now
      );
    }

    function getExpandMeta(deckId) {
      return EXPANDABLE_LEVELS[deckId] || null;
    }

    function getLevelTopicsData(level) {
      if (state.topicsByLevel.has(level)) return state.topicsByLevel.get(level);
      if (level === "A1" && state.topicsData) return state.topicsData;
      return null;
    }

    function getTopicEntryById(topicId, preferredLevel = null) {
      if (preferredLevel) {
        const lvlData = getLevelTopicsData(preferredLevel);
        const found = lvlData && Array.isArray(lvlData.topics) ? lvlData.topics.find((t) => t.id === topicId) : null;
        if (found) return found;
      }
      for (const data of state.topicsByLevel.values()) {
        const found = data && Array.isArray(data.topics) ? data.topics.find((t) => t.id === topicId) : null;
        if (found) return found;
      }
      const list = state.topicsData && Array.isArray(state.topicsData.topics) ? state.topicsData.topics : [];
      return list.find((t) => t.id === topicId) || null;
    }

    function getTopicVocabCards(topic, groupId = "all") {
      if (!topic) return [];
      const deckId = topic.deckId || A1_VOCAB_DECK_ID;
      const detail = state.deckDetails.get(deckId);
      if (!detail) return [];
      let guids = [];
      if (groupId === "all" && Array.isArray(topic.vocabGuids) && topic.vocabGuids.length > 0) {
        const extra = Array.isArray(topic.items) ? topic.items.map((it) => it.guid) : [];
        guids = [...new Set([...topic.vocabGuids, ...extra])];
      } else if (Array.isArray(topic.items) && topic.items.length > 0) {
        guids = topic.items
          .filter((it) => groupId === "all" || it.group === groupId)
          .map((it) => it.guid);
      } else if (Array.isArray(topic.vocabGuids)) {
        guids = topic.vocabGuids;
      }
      const noteIdSet = new Set(guids.map((g) => ankiDB.makeNoteId(deckId, g)));
      return detail.cards.filter((c) => noteIdSet.has(c.noteId));
    }

    function getTopicListeningCards(topic) {
      if (!topic || !topic.listeningDeckId) return [];
      const detail = state.deckDetails.get(topic.listeningDeckId);
      if (!detail) return [];
      const noteIdSet = new Set(
        (topic.listeningGuids || []).map((g) => ankiDB.makeNoteId(topic.listeningDeckId, g))
      );
      return detail.cards.filter((c) => noteIdSet.has(c.noteId));
    }

    function getTopicItemForCard(card) {
      const sess = state.activeSession;
      if (!sess || !sess.topicId || !card) return null;
      const detailLvl = state.deckDetails.get(sess.deckId)?.deck?.level || null;
      const topic = getTopicEntryById(sess.topicId, detailLvl);
      if (!topic) return null;
      const detail = state.deckDetails.get(topic.deckId);
      const note = detail ? detail.notesMap.get(card.noteId) : null;
      const guid = note ? note.guid : null;
      if (!guid) return null;
      const item = (topic.items || []).find((it) => it.guid === guid);
      if (!item) return null;
      const groupObj = (topic.groups || []).find((g) => g.id === item.group);
      return {
        topic,
        item,
        sceneUrl: topic.scenes ? topic.scenes[item.scene] : "",
        groupLabel: groupObj ? groupObj.label : "",
      };
    }

    const topicsFetchPromises = new Map();
    const a1PanelAnims = new WeakMap();
    const A1_EXPAND_MS = 280;
    const A1_COLLAPSE_MS = 250;
    const A1_EASE = "cubic-bezier(0.25, 0.46, 0.45, 0.94)";

    async function ensureTopicsLoaded(level = "A1", topicsUrl = A1_TOPICS_URL) {
      const existing = getLevelTopicsData(level);
      if (existing) return existing;
      if (topicsFetchPromises.has(level)) return topicsFetchPromises.get(level);
      if (typeof fetch !== "function") return null;
      state.topicsLoadingByLevel.set(level, true);
      state.topicsErrorByLevel.set(level, "");
      if (level === "A1") {
        state.topicsLoading = true;
        state.topicsError = "";
      }
      const p = (async () => {
        try {
          const resp = await fetch(assetUrl(topicsUrl), { signal });
          if (!resp || !resp.ok) {
            throw new Error(`No se pudieron cargar los temas de ${level}.`);
          }
          const data = await resp.json();
          state.topicsByLevel.set(level, data);
          if (level === "A1") state.topicsData = data;
          return data;
        } catch (err) {
          if (!signal?.aborted) {
            const msg = err && err.message ? err.message : `No se pudieron cargar los temas de ${level}.`;
            state.topicsErrorByLevel.set(level, msg);
            if (level === "A1") state.topicsError = msg;
          }
          return null;
        } finally {
          state.topicsLoadingByLevel.set(level, false);
          if (level === "A1") state.topicsLoading = false;
          topicsFetchPromises.delete(level);
        }
      })();
      topicsFetchPromises.set(level, p);
      return p;
    }

    function getA1PanelId(deckIdOrKind) {
      const meta = getExpandMeta(deckIdOrKind);
      if (meta) return meta.panelId;
      return `anki-inline-panel-${deckIdOrKind}`;
    }

    function getA1PanelShell(deckId) {
      const meta = getExpandMeta(deckId);
      if (meta) return rootEl.querySelector?.(`#${meta.panelId}`) || null;
      const detail = state.deckDetails.get(deckId);
      if (!detail) return null;
      const kindKey = getDeckKindKey(detail.deck, detail);
      return rootEl.querySelector?.(`#${getA1PanelId(kindKey)}`) || null;
    }

    function setA1PanelInert(shell, isInert) {
      if (!shell) return;
      if (isInert) {
        shell.setAttribute("aria-hidden", "true");
        shell.setAttribute("inert", "");
        try { shell.inert = true; } catch {}
      } else {
        shell.removeAttribute("aria-hidden");
        shell.removeAttribute("inert");
        try { shell.inert = false; } catch {}
      }
    }

    function setA1ToggleExpanded(deckId, expanded) {
      const btn = rootEl.querySelector?.(`[data-study-deck="${deckId}"]`);
      if (!btn) return;
      btn.setAttribute("aria-expanded", expanded ? "true" : "false");
      if (btn.classList) btn.classList.toggle("is-expanded", expanded);
    }

    function readElOpacity(node, fallback = 1) {
      const inlineOp = parseFloat(node?.style?.opacity);
      if (Number.isFinite(inlineOp)) return inlineOp;
      const compOp = parseFloat(win?.getComputedStyle?.(node)?.opacity);
      if (Number.isFinite(compOp)) return compOp;
      return fallback;
    }

    function cancelA1PanelAnim(shell) {
      const active = shell ? a1PanelAnims.get(shell) : null;
      if (!active) return;
      if (active.timer) clearTimeout(active.timer);
      if (active.onEnd && typeof shell.removeEventListener === "function") {
        shell.removeEventListener("transitionend", active.onEnd);
      }
      a1PanelAnims.delete(shell);
    }

    function clearA1PanelInlineStyles(shell) {
      if (!shell || !shell.style) return;
      shell.style.removeProperty("height");
      shell.style.removeProperty("opacity");
      shell.style.removeProperty("overflow");
      shell.style.removeProperty("transition");
      shell.classList?.remove("is-animating");
    }

    function applyA1PanelInstant(shell, isOpen) {
      if (!shell) return;
      cancelA1PanelAnim(shell);
      clearA1PanelInlineStyles(shell);
      if (isOpen) {
        shell.hidden = false;
        setA1PanelInert(shell, false);
        if (shell.dataset) shell.dataset.panelState = "open";
      } else {
        shell.hidden = true;
        setA1PanelInert(shell, true);
        if (shell.dataset) shell.dataset.panelState = "closed";
      }
    }

    function runA1HeightTransition(shell, { fromH, toH, fromOp, toOp, durationMs, opacityMs, opacityEase, targetState, onFinish }) {
      shell.style.transition = "none";
      shell.style.height = `${fromH}px`;
      shell.style.opacity = String(fromOp);
      shell.style.overflow = "hidden";
      void shell.offsetHeight;
      shell.classList?.add("is-animating");
      shell.style.transition = `height ${durationMs}ms ${A1_EASE}, opacity ${opacityMs}ms ${opacityEase}`;
      shell.style.height = `${toH}px`;
      shell.style.opacity = String(toOp);

      let finished = false;
      const finish = () => {
        if (finished) return;
        finished = true;
        cancelA1PanelAnim(shell);
        if (signal?.aborted) return;
        if (targetState === "closed") {
          applyA1PanelInstant(shell, false);
        } else {
          clearA1PanelInlineStyles(shell);
          if (shell.dataset) shell.dataset.panelState = "open";
        }
        onFinish?.();
      };
      const onEnd = (ev) => {
        if (ev && ev.target === shell && ev.propertyName === "height") {
          finish();
        }
      };
      shell.addEventListener("transitionend", onEnd);
      const timer = setTimeout(finish, durationMs + 90);
      a1PanelAnims.set(shell, { timer, onEnd });
    }

    function animateA1PanelShell(shell, targetOpen, { onDone } = {}) {
      if (!shell) {
        onDone?.();
        return;
      }
      cancelA1PanelAnim(shell);
      const canAnimate = motionAllowed()
        && typeof shell.getBoundingClientRect === "function"
        && typeof shell.addEventListener === "function"
        && Boolean(shell.style);
      if (!canAnimate) {
        applyA1PanelInstant(shell, targetOpen);
        onDone?.();
        return;
      }
      if (targetOpen) {
        const wasHidden = Boolean(shell.hidden);
        const startH = wasHidden ? 0 : Math.max(0, Math.round(shell.getBoundingClientRect().height || 0));
        const startOp = wasHidden ? 0.65 : readElOpacity(shell, 0.65);
        shell.hidden = false;
        setA1PanelInert(shell, false);
        if (shell.dataset) shell.dataset.panelState = "opening";
        shell.style.transition = "none";
        shell.style.height = "auto";
        shell.style.overflow = "hidden";
        const targetH = Math.ceil(shell.getBoundingClientRect().height || shell.scrollHeight || 0);
        if (targetH <= 0 || Math.abs(targetH - startH) < 1) {
          applyA1PanelInstant(shell, true);
          onDone?.();
          return;
        }
        runA1HeightTransition(shell, {
          fromH: startH,
          toH: targetH,
          fromOp: startOp,
          toOp: 1,
          durationMs: A1_EXPAND_MS,
          opacityMs: 210,
          opacityEase: "ease-out",
          targetState: "open",
          onFinish: onDone,
        });
      } else {
        if (shell.hidden) {
          applyA1PanelInstant(shell, false);
          onDone?.();
          return;
        }
        const startH = Math.ceil(shell.getBoundingClientRect().height || shell.scrollHeight || 0);
        const startOp = readElOpacity(shell, 1);
        setA1PanelInert(shell, true);
        if (shell.dataset) shell.dataset.panelState = "closing";
        if (startH <= 0) {
          applyA1PanelInstant(shell, false);
          onDone?.();
          return;
        }
        runA1HeightTransition(shell, {
          fromH: startH,
          toH: 0,
          fromOp: startOp,
          toOp: 0.65,
          durationMs: A1_COLLAPSE_MS,
          opacityMs: 170,
          opacityEase: "ease-in",
          targetState: "closed",
          onFinish: onDone,
        });
      }
    }

    function animateA1PanelResize(shell, mutateFn) {
      if (!shell || shell.hidden) {
        mutateFn();
        return;
      }
      const canAnimate = motionAllowed()
        && typeof shell.getBoundingClientRect === "function"
        && typeof shell.addEventListener === "function"
        && Boolean(shell.style);
      if (!canAnimate) {
        mutateFn();
        clearA1PanelInlineStyles(shell);
        if (shell.dataset) shell.dataset.panelState = "open";
        return;
      }
      const prevH = Math.ceil(shell.getBoundingClientRect().height || 0);
      const prevOp = readElOpacity(shell, 1);
      cancelA1PanelAnim(shell);
      mutateFn();
      shell.style.transition = "none";
      shell.style.height = "auto";
      shell.style.overflow = "hidden";
      const nextH = Math.ceil(shell.getBoundingClientRect().height || shell.scrollHeight || 0);
      if (nextH <= 0 || Math.abs(nextH - prevH) < 2) {
        applyA1PanelInstant(shell, true);
        return;
      }
      if (shell.dataset) shell.dataset.panelState = "opening";
      runA1HeightTransition(shell, {
        fromH: prevH,
        toH: nextH,
        fromOp: prevOp,
        toOp: 1,
        durationMs: A1_EXPAND_MS,
        opacityMs: 200,
        opacityEase: "ease-out",
        targetState: "open",
      });
    }

    function fillA1PanelShell(shell, deckId) {
      const detail = state.deckDetails.get(deckId);
      if (!shell || !detail) return;
      const kindKey = getDeckKindKey(detail.deck, detail);
      const inner = renderA1InlinePanel(detail.deck, detail, kindKey);
      if (typeof shell.replaceChildren === "function") {
        shell.replaceChildren(inner);
      } else {
        while (shell.firstChild) shell.removeChild(shell.firstChild);
        shell.appendChild(inner);
      }
    }

    function closeA1PanelEl(deckId, { forceReturnFocus = false } = {}) {
      const shell = getA1PanelShell(deckId);
      const toggleBtn = rootEl.querySelector?.(`[data-study-deck="${deckId}"]`);
      const focusInside = Boolean(shell && typeof shell.contains === "function" && doc.activeElement && shell.contains(doc.activeElement));
      if (forceReturnFocus || focusInside) {
        toggleBtn?.focus?.();
      }
      setA1ToggleExpanded(deckId, false);
      animateA1PanelShell(shell, false);
    }

    function openA1PanelEl(deckId) {
      const shell = getA1PanelShell(deckId);
      setA1ToggleExpanded(deckId, true);
      if (shell) {
        fillA1PanelShell(shell, deckId);
        animateA1PanelShell(shell, true);
      }
    }

    async function openDeckTopics(deckId) {
      state.confirmDeleteDeckId = null;
      state.topicsDeckId = deckId;
      state.activeDeckId = null;
      state.activeSession = null;
      state.currentPick = null;
      state.revealed = false;
      state.errorMsg = "";
      state.view = "topics";
      render();
      await ensureTopicsLoaded();
      if (!signal?.aborted && state.view === "topics") {
        render();
      }
    }

    async function toggleA1InlinePanel(deckId, opts = {}) {
      const prevExpanded = state.expandedA1DeckId;
      const forceReturnFocus = Boolean(opts.returnFocus);
      const deckShell = getA1PanelShell(deckId);
      const canUpdateInPlace = state.view === "decks" && Boolean(deckShell);

      if (prevExpanded === deckId) {
        state.expandedA1DeckId = null;
        if (canUpdateInPlace) {
          closeA1PanelEl(deckId, { forceReturnFocus });
        } else {
          render();
          rootEl.querySelector?.(`[data-study-deck="${deckId}"]`)?.focus?.();
        }
        return;
      }

      state.expandedA1DeckId = deckId;
      state.topicsDeckId = deckId;
      state.activeTopicGroup = "all";
      const meta = getExpandMeta(deckId) || { level: "A1", topicsUrl: A1_TOPICS_URL };
      const loadPromise = !getLevelTopicsData(meta.level) ? ensureTopicsLoaded(meta.level, meta.topicsUrl) : null;

      if (canUpdateInPlace) {
        if (prevExpanded && prevExpanded !== deckId) {
          closeA1PanelEl(prevExpanded, { forceReturnFocus: false });
        }
        openA1PanelEl(deckId);
      } else {
        render();
      }

      if (loadPromise) {
        await loadPromise;
        if (!signal?.aborted && state.view === "decks" && state.expandedA1DeckId === deckId) {
          const activeShell = getA1PanelShell(deckId);
          if (activeShell) {
            animateA1PanelResize(activeShell, () => {
              fillA1PanelShell(activeShell, deckId);
            });
          } else {
            render();
          }
        }
      }
    }

    function captureHomeScroll() {
      const y = win && typeof win.scrollY === "number" ? win.scrollY : 0;
      state.savedHomeScrollY = y;
    }

    function restoreHomeScroll() {
      if (state.savedHomeScrollY === null) return;
      const targetY = state.savedHomeScrollY;
      state.savedHomeScrollY = null;
      const apply = () => {
        if (win && typeof win.scrollTo === "function") {
          try { win.scrollTo({ top: targetY, behavior: "instant" }); } catch { win.scrollTo(0, targetY); }
        }
      };
      if (win && typeof win.requestAnimationFrame === "function") {
        win.requestAnimationFrame(() => apply());
      } else {
        setTimeout(apply, 0);
      }
    }

    function startTopicStudy(topicId, mode = "visual", groupId = "all", opts = {}) {
      const preferredLevel = opts.level || (getExpandMeta(opts.returnExpandedDeckId)?.level ?? null);
      const topic = getTopicEntryById(topicId, preferredLevel);
      if (!topic) return;
      const returnView = opts.returnView || "decks";
      const returnExpandedDeckId = opts.returnExpandedDeckId || (mode === "listening" ? topic.listeningDeckId : topic.deckId);
      const returnFocusSelector = opts.returnFocusSelector || `#${getA1PanelId(returnExpandedDeckId)} [data-study-topic="${topic.id}"]`;
      captureHomeScroll();
      if (mode === "listening") {
        const cards = getTopicListeningCards(topic);
        if (cards.length === 0) return;
        startStudy(topic.listeningDeckId, {
          cardIdSet: new Set(cards.map((c) => c.id)),
          topicId: topic.id,
          modeLabel: "Repaso auditivo",
          routeLabel: topic.title,
          returnView,
          returnExpandedDeckId,
          returnFocusSelector,
        });
        return;
      }
      const cards = getTopicVocabCards(topic, groupId);
      if (cards.length === 0) return;
      const groupObj = groupId !== "all" ? (topic.groups || []).find((g) => g.id === groupId) : null;
      startStudy(topic.deckId, {
        cardIdSet: new Set(cards.map((c) => c.id)),
        topicId: topic.id,
        modeLabel: "Repaso visual",
        routeLabel: groupObj ? `${topic.title} · ${groupObj.label}` : topic.title,
        returnView,
        returnExpandedDeckId,
        returnFocusSelector,
      });
    }

    function createSceneFigure(topicInfo) {
      const { topic, item, sceneUrl, groupLabel } = topicInfo;
      const vb = topic.viewBox || { width: 420, height: 260 };
      const img = el("img", {
        className: "anki-scene-img",
        src: assetUrl(sceneUrl),
        alt: item.alt || "Escena ilustrada del hogar.",
        width: String(vb.width),
        height: String(vb.height),
        decoding: "async",
      });
      const frameChildren = [img];
      if (typeof doc.createElementNS === "function") {
        const svgNS = "http://www.w3.org/2000/svg";
        const overlay = doc.createElementNS(svgNS, "svg");
        overlay.setAttribute("viewBox", `0 0 ${vb.width} ${vb.height}`);
        overlay.setAttribute("class", "anki-scene-overlay");
        overlay.setAttribute("aria-hidden", "true");
        const hl = item.highlight || { whole: true };
        if (hl.whole) {
          const border = doc.createElementNS(svgNS, "rect");
          border.setAttribute("x", "5");
          border.setAttribute("y", "5");
          border.setAttribute("width", String(vb.width - 10));
          border.setAttribute("height", String(vb.height - 10));
          border.setAttribute("rx", "10");
          border.setAttribute("fill", "none");
          border.setAttribute("stroke", "#2563eb");
          border.setAttribute("stroke-width", "2");
          overlay.appendChild(border);
        } else {
          const maskId = `anki-spot-${item.guid}`;
          const defs = doc.createElementNS(svgNS, "defs");
          const mask = doc.createElementNS(svgNS, "mask");
          mask.setAttribute("id", maskId);
          const bg = doc.createElementNS(svgNS, "rect");
          bg.setAttribute("x", "0");
          bg.setAttribute("y", "0");
          bg.setAttribute("width", String(vb.width));
          bg.setAttribute("height", String(vb.height));
          bg.setAttribute("fill", "#ffffff");
          const hole = doc.createElementNS(svgNS, "rect");
          hole.setAttribute("x", String(hl.x));
          hole.setAttribute("y", String(hl.y));
          hole.setAttribute("width", String(hl.w));
          hole.setAttribute("height", String(hl.h));
          hole.setAttribute("rx", "8");
          hole.setAttribute("fill", "#000000");
          mask.appendChild(bg);
          mask.appendChild(hole);
          defs.appendChild(mask);
          overlay.appendChild(defs);

          const dim = doc.createElementNS(svgNS, "rect");
          dim.setAttribute("x", "0");
          dim.setAttribute("y", "0");
          dim.setAttribute("width", String(vb.width));
          dim.setAttribute("height", String(vb.height));
          dim.setAttribute("rx", "12");
          dim.setAttribute("fill", "#0f172a");
          dim.setAttribute("fill-opacity", "0.34");
          dim.setAttribute("mask", `url(#${maskId})`);
          overlay.appendChild(dim);

          const halo = doc.createElementNS(svgNS, "rect");
          halo.setAttribute("x", String(hl.x));
          halo.setAttribute("y", String(hl.y));
          halo.setAttribute("width", String(hl.w));
          halo.setAttribute("height", String(hl.h));
          halo.setAttribute("rx", "8");
          halo.setAttribute("fill", "none");
          halo.setAttribute("stroke", "#ffffff");
          halo.setAttribute("stroke-width", "6");
          overlay.appendChild(halo);

          const focus = doc.createElementNS(svgNS, "rect");
          focus.setAttribute("x", String(hl.x));
          focus.setAttribute("y", String(hl.y));
          focus.setAttribute("width", String(hl.w));
          focus.setAttribute("height", String(hl.h));
          focus.setAttribute("rx", "8");
          focus.setAttribute("fill", "none");
          focus.setAttribute("stroke", "#2563eb");
          focus.setAttribute("stroke-width", "3.5");
          overlay.appendChild(focus);
        }
        frameChildren.push(overlay);
      }
      return el("figure", { className: "anki-scene-figure" }, [
        el("div", { className: "anki-scene-frame" }, frameChildren),
        groupLabel ? el("figcaption", { className: "anki-scene-caption", textContent: `${topic.title} · ${groupLabel}` }) : null,
      ]);
    }

    function startStudy(deckId, sessionOpts = null) {
      const now = nowFn();
      const detail = state.deckDetails.get(deckId);
      if (!detail) return;
      state.confirmDeleteDeckId = null;
      cacheDeckInServiceWorker(deckId);
      const isListeningDeck = getDeckKindKey(detail.deck, detail) === "listening";
      state.activeSession = {
        deckId,
        cardIdSet: sessionOpts && sessionOpts.cardIdSet ? sessionOpts.cardIdSet : null,
        topicId: sessionOpts && sessionOpts.topicId ? sessionOpts.topicId : null,
        modeLabel: (sessionOpts && sessionOpts.modeLabel) || (isListeningDeck ? "Listening" : "Vocabulario"),
        routeLabel: (sessionOpts && sessionOpts.routeLabel) || detail.deck.level || "",
        returnView: (sessionOpts && sessionOpts.returnView) || "decks",
        returnExpandedDeckId: sessionOpts && sessionOpts.returnExpandedDeckId ? sessionOpts.returnExpandedDeckId : null,
        returnFocusSelector: sessionOpts && sessionOpts.returnFocusSelector ? sessionOpts.returnFocusSelector : null,
      };
      state.activeDeckId = deckId;
      state.sessionStats = { reviewed: 0, ratings: { 1: 0, 2: 0, 3: 0, 4: 0 } };
      state.undoStack = [];
      state.revealed = false;
      state.produceInput = "";
      state.produceChecked = null;
      state.selectedOptionId = null;
      state.errorMsg = "";
      resetListeningState();
      state.dailyTracker = ankiScheduler.normalizeDailyTracker(state.dailyTracker, now, {
        resetHour: state.limits.resetHour,
      });
      refreshDeckCounts(deckId);
      state.currentPick = ankiScheduler.pickNextCard(
        getActiveDeckCards(detail),
        detail.statesMap,
        state.dailyTracker,
        state.limits,
        now
      );
      state.view = state.currentPick ? "study" : "summary";
      if (state.currentPick) {
        Promise.resolve(loadCardMediaUrls(state.currentPick.card)).then(() => render());
      } else {
        render();
      }
    }


    let listeningUtterance = null;
    let listeningTimer = null;

    function clearListeningTimer() {
      if (listeningTimer) {
        clearInterval(listeningTimer);
        listeningTimer = null;
      }
    }

    function stopListeningSpeech() {
      clearListeningTimer();
      if (!listeningUtterance) return;
      listeningUtterance = null;
      win?.speechSynthesis?.cancel?.();
    }

    function stopActiveAudioEl() {
      if (state.activeAudioEl && typeof state.activeAudioEl.pause === "function") {
        try { state.activeAudioEl.pause(); } catch {}
      }
    }

    win?.addEventListener?.("pagehide", stopListeningSpeech);

    function resetListeningState() {
      stopListeningSpeech();
      stopActiveAudioEl();
      state.volumeOpen = false;
      state.listening = {
        input: "",
        result: null,
        slowRate: state.listening ? Boolean(state.listening.slowRate) : false,
        audioError: false,
        gainSupported: false,
        playback: { percent: 0, seconds: 0, duration: 0, active: false, estimated: false },
      };
      state.activeAudioEl = null;
    }

    function getListeningAudioSrc(card) {
      if (!card) return "";
      if (card.audioRef && state.activeCardMediaUrls.has(card.audioRef)) {
        return state.activeCardMediaUrls.get(card.audioRef);
      }
      if (card.audioRef && !String(card.audioRef).startsWith("media:")) {
        const raw = String(card.audioRef).trim();
        if (raw && !raw.includes("..") && !/^(?:https?:|javascript:|data:)/i.test(raw)) {
          return raw;
        }
      }
      return "";
    }

    function getAcceptedListeningAnswers(card, note) {
      const list = [];
      if (note && note.fields) {
        if (Array.isArray(note.fields.acceptedAnswers)) list.push(...note.fields.acceptedAnswers);
        else if (typeof note.fields.acceptedAnswers === "string" && note.fields.acceptedAnswers.trim()) {
          list.push(...note.fields.acceptedAnswers.split("|").map((s) => s.trim()).filter(Boolean));
        }
        if (note.fields.target) list.push(note.fields.target);
        if (note.fields.answer) list.push(note.fields.answer);
      }
      if (card && card.back) list.push(card.back);
      return [...new Set(list.map((s) => String(s || "").trim()).filter(Boolean))];
    }

    function listeningTime(seconds) {
      const safe = Math.max(0, Math.floor(Number(seconds) || 0));
      return Math.floor(safe / 60) + ":" + String(safe % 60).padStart(2, "0");
    }

    function updateListeningPlayback(playback) {
      state.listening.playback = playback;
      const pct = Math.max(0, Math.min(100, Number(playback.percent) || 0));
      const meter = rootEl.querySelector?.(".anki-dictation-meter");
      const fill = rootEl.querySelector?.(".anki-track-fill");
      const dot = rootEl.querySelector?.(".anki-track-dot");
      const seek = rootEl.querySelector?.(".anki-track-seek");
      const time = rootEl.querySelector?.(".anki-dictation-time");
      const player = rootEl.querySelector?.(".anki-dictation-player");
      if (meter) meter.value = pct;
      if (fill && fill.style) fill.style.width = `${pct}%`;
      if (dot && dot.style) dot.style.left = `${pct}%`;
      if (seek && Number.isFinite(playback.duration) && playback.duration > 0) {
        seek.max = String(playback.duration);
        seek.value = String(Math.min(playback.duration, Math.max(0, Number(playback.seconds) || 0)));
      }
      const nextTime = Number.isFinite(playback.duration) && playback.duration > 0 && !playback.estimated
        ? `${listeningTime(playback.seconds)} / ${listeningTime(playback.duration)}`
        : listeningTime(playback.seconds);
      if (time && time.textContent !== nextTime) time.textContent = nextTime;
      if (player) player.dataset.playing = String(Boolean(playback.active));
    }

    function setListeningVolume(kind, rawValue) {
      const hasGain = kind === "file" && state.activeAudioEl
        ? Boolean(ensureAudioGainChain(state.activeAudioEl))
        : false;
      const maxVal = kind === "file" && (hasGain || state.listening.gainSupported) ? 200 : 100;
      const next = saveVolumePref(kind, clampVolume(rawValue, maxVal));
      if (kind === "file" && state.activeAudioEl) {
        applyFileVolume(state.activeAudioEl, next);
      } else if (kind === "speech" && listeningUtterance) {
        try { listeningUtterance.volume = next / 100; } catch {}
      }
      const pctEl = rootEl.querySelector?.(".anki-volume-pct");
      const readoutEl = rootEl.querySelector?.(".anki-volume-readout");
      const sliderEl = rootEl.querySelector?.("#anki-volume-slider");
      if (pctEl) pctEl.textContent = `${next}%`;
      if (readoutEl) readoutEl.textContent = `${next}%`;
      if (sliderEl) sliderEl.value = String(next);
      return next;
    }

    function playListeningAudio(restart = false) {
      const card = state.currentPick?.card;
      const detail = state.deckDetails.get(state.activeDeckId);
      const fields = detail?.notesMap.get(card?.noteId)?.fields;
      if (detail?.deck.source === "builtin" && fields?.speechLang && !state.activeAudioEl) {
        const synth = win?.speechSynthesis;
        if (!synth || !win.SpeechSynthesisUtterance) return;
        if (listeningUtterance && !restart) return;
        stopListeningSpeech();
        const utterance = new win.SpeechSynthesisUtterance(fields.target);
        const preferredVariant = fields.pronunciationVariant || state.pronunciationVariant || "auto";
        const resolvedVoice = resolvePronunciationVariant(
          preferredVariant,
          synth.getVoices?.() || [],
          fields.speechLang || "en-US"
        );
        utterance.lang = resolvedVoice.actualLang;
        if (resolvedVoice.voice) utterance.voice = resolvedVoice.voice;
        state.listening.activeVoiceLang = resolvedVoice.actualLang;
        state.listening.voiceUsedFallback = resolvedVoice.usedFallback;
        utterance.rate = state.listening.slowRate ? 0.75 : 1;
        const speechVol = clampVolume(state.volumes.speech, 100);
        try { utterance.volume = speechVol / 100; } catch {}
        listeningUtterance = utterance;
        if (restart) {
          updateListeningPlayback({ percent: 0, seconds: 0, duration: 0, active: false, estimated: true });
        }
        if (state.listening.audioError) {
          state.listening.audioError = false;
          render();
        }
        let startedAtMs = null;
        let lastPercent = 0;
        const rate = Math.max(0.5, Number(utterance.rate) || 1);
        const charLen = Math.max(1, String(utterance.text || "").length);
        const estDuration = Math.max(1.2, (charLen / 12) / rate);
        const estimatePercent = (elapsedSec) => {
          const linear = (elapsedSec / estDuration) * 100;
          if (linear <= 85) return linear;
          const overtime = Math.max(0, elapsedSec - estDuration * 0.85);
          return Math.min(95, 85 + 10 * (1 - Math.exp(-overtime / Math.max(1.5, estDuration * 0.25))));
        };
        const resolveSpeechSeconds = (eventElapsed) => {
          const raw = Number(eventElapsed);
          const realSeconds = startedAtMs === null ? 0 : Math.max(0, (nowFn() - startedAtMs) / 1000);
          const maxPlausible = Math.max(8, Math.ceil((charLen / 4) / rate));
          if (Number.isFinite(raw) && raw >= 0 && raw <= maxPlausible && (realSeconds < 0.25 || Math.abs(raw - realSeconds) <= 2)) {
            return raw;
          }
          return realSeconds;
        };
        utterance.onstart = () => {
          if (listeningUtterance !== utterance) return;
          startedAtMs = nowFn();
          lastPercent = 0;
          clearListeningTimer();
          listeningTimer = setInterval(() => {
            if (listeningUtterance !== utterance) {
              clearListeningTimer();
              return;
            }
            const elapsedSec = Math.max(0, (nowFn() - startedAtMs) / 1000);
            lastPercent = Math.max(lastPercent, estimatePercent(elapsedSec));
            updateListeningPlayback({ percent: lastPercent, seconds: elapsedSec, duration: 0, active: true, estimated: true });
          }, 200);
          updateListeningPlayback({ percent: 0, seconds: 0, duration: 0, active: true, estimated: true });
        };
        utterance.onboundary = (event) => {
          if (listeningUtterance !== utterance) return;
          if (startedAtMs === null) return;
          const boundaryPercent = Math.min(98, (event?.charIndex || 0) / charLen * 100);
          lastPercent = Math.max(lastPercent, boundaryPercent);
          updateListeningPlayback({ percent: lastPercent, seconds: resolveSpeechSeconds(event?.elapsedTime), duration: 0, active: true, estimated: true });
        };
        const finish = (error, eventElapsed) => {
          if (listeningUtterance !== utterance) return;
          clearListeningTimer();
          listeningUtterance = null;
          const seconds = error ? 0 : resolveSpeechSeconds(eventElapsed);
          updateListeningPlayback({ percent: error ? 0 : 100, seconds, duration: 0, active: false, estimated: true });
          if (error) {
            state.listening.audioError = true;
            render();
          }
        };
        utterance.onend = (event) => finish(false, event?.elapsedTime);
        utterance.onerror = () => finish(true);
        try { synth.speak(utterance); } catch { finish(true); }
        return;
      }
      const audio = state.activeAudioEl;
      if (!audio) {
        state.listening.audioError = true;
        render();
        return;
      }
      try {
        state.listening.audioError = false;
        audio.playbackRate = state.listening.slowRate ? 0.75 : 1;
        const chain = ensureAudioGainChain(audio);
        state.listening.gainSupported = Boolean(chain);
        if (chain && chain.ctx && chain.ctx.state === "suspended" && typeof chain.ctx.resume === "function") {
          Promise.resolve(chain.ctx.resume()).catch(() => {});
        }
        applyFileVolume(audio, state.volumes.file);
        if (restart && typeof audio.currentTime === "number") {
          audio.currentTime = 0;
          updateListeningPlayback({ percent: 0, seconds: 0, duration: Number.isFinite(audio.duration) ? audio.duration : 0, active: true, estimated: false });
        }
        if (typeof audio.play === "function") {
          const p = audio.play();
          if (p && typeof p.catch === "function") {
            p.catch(() => {
              state.listening.audioError = true;
              render();
            });
          }
        }
      } catch {
        state.listening.audioError = true;
        render();
      }
    }

    function toggleSlowRate() {
      const restartSpeech = Boolean(listeningUtterance);
      state.listening.slowRate = !state.listening.slowRate;
      if (state.activeAudioEl) {
        state.activeAudioEl.playbackRate = state.listening.slowRate ? 0.75 : 1;
      }
      if (restartSpeech) playListeningAudio(true);
      announce(state.listening.slowRate ? "Velocidad lenta activada (0.75x)." : "Velocidad normal (1x).");
      render();
    }

    function retryListeningAudio() {
      state.listening.audioError = false;
      render();
      playListeningAudio(true);
    }

    function submitListeningAnswer(inputOverride) {
      if (state.view !== "study" || !state.currentPick) return;
      const { card } = state.currentPick;
      if (card.kind !== "listening") return;
      if (typeof inputOverride === "string") {
        state.listening.input = inputOverride;
      }
      const detail = state.deckDetails.get(state.activeDeckId);
      const note = detail ? detail.notesMap.get(card.noteId) : null;
      const accepted = getAcceptedListeningAnswers(card, note);
      state.listening.result = ankiListening.compareAnswer(state.listening.input, accepted);
      state.revealed = true;
      announce(
        state.listening.result.exactMatch
          ? "Respuesta correcta."
          : "Revisa las diferencias y elige una calificación."
      );
      render();
      animateAnswerReveal();
    }

    function motionAllowed() {
      const htmlEl = doc.documentElement;
      const parentHtml = win?.frameElement?.ownerDocument?.documentElement;
      if (htmlEl?.hasAttribute?.("data-motion-off") || parentHtml?.hasAttribute?.("data-motion-off")) {
        return false;
      }
      if (htmlEl?.hasAttribute?.("data-motion-on") || parentHtml?.hasAttribute?.("data-motion-on")) {
        return true;
      }
      return !win?.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    }

    function bindCardSwipe(stage, reveal) {
      let gesture;
      stage.addEventListener("pointerdown", (event) => {
        if (!event.isPrimary || event.button !== 0 || event.target.closest("button, input, textarea, a, audio, select, label, [contenteditable]")) return;
        gesture = { id: event.pointerId, x: event.clientX, y: event.clientY };
      });
      stage.addEventListener("pointermove", (event) => {
        if (gesture?.id !== event.pointerId) return;
        const dx = event.clientX - gesture.x;
        const dy = event.clientY - gesture.y;
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) gesture = undefined;
        else if (dx < -12 && motionAllowed()) {
          stage.setPointerCapture?.(event.pointerId);
          stage.style.translate = Math.max(dx * .42, -64) + "px 0";
        }
      });
      const finish = (event) => {
        if (gesture?.id !== event.pointerId) return;
        const dx = gesture.x - event.clientX;
        const dy = Math.abs(gesture.y - event.clientY);
        gesture = undefined;
        stage.style.removeProperty("translate");
        if (event.type === "pointerup" && dx >= 62 && dx > dy * 1.5) reveal();
      };
      stage.addEventListener("pointerup", finish);
      stage.addEventListener("pointercancel", finish);
      stage.addEventListener("lostpointercapture", finish);
    }

    function animateAnswerReveal() {
      if (!motionAllowed()) return;
      const app = doc.getElementById("anki-app");
      if (!app) return;
      for (const sel of [".anki-card-answer", ".anki-ratings-grid"]) {
        const node = app.querySelector?.(sel);
        node?.animate?.(
          [
            { opacity: 0, transform: "translateY(8px)" },
            { opacity: 1, transform: "translateY(0)" },
          ],
          { duration: 200, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }
        );
      }
    }

    function revealAnswer() {
      if (state.view !== "study" || !state.currentPick || state.revealed) return;
      state.revealed = true;
      state.openTranslations.clear();
      announce("Respuesta mostrada.");
      render();
      animateAnswerReveal();
    }

    async function submitRating(rating) {
      if (state.view !== "study" || !state.currentPick || !state.revealed || state.busy) return;
      state.busy = true;
      state.errorMsg = "";
      try {
        const now = nowFn();
        const detail = state.deckDetails.get(state.activeDeckId);
        const { card, reviewState } = state.currentPick;
        const seq = state.sessionStats.reviewed + 1;
        const res = scheduler.rateCard(reviewState, rating, now, seq);

        await state.db.saveReviewTransition(
          { reviewState: res.nextState, reviewLog: res.reviewLog },
          now
        );

        detail.statesMap.set(card.id, res.nextState);
        state.dailyTracker = ankiScheduler.recordDailyUsage(
          state.dailyTracker,
          res.countedAs,
          now,
          { resetHour: state.limits.resetHour }
        );
        await state.db.setMeta(`dailyTracker:${state.dailyTracker.dayKey}`, state.dailyTracker);

        state.undoStack = ankiScheduler.pushUndoEntry(state.undoStack, {
          cardId: card.id,
          deckId: state.activeDeckId,
          prevState: res.prevState,
          reviewLogId: res.reviewLog.id,
          countedAs: res.countedAs,
          rating: Number(rating),
          dayKey: state.dailyTracker.dayKey,
        });

        state.sessionStats.reviewed += 1;
        state.sessionStats.ratings[Number(rating)] =
          (state.sessionStats.ratings[Number(rating)] || 0) + 1;

        refreshDeckCounts(state.activeDeckId);
        state.revealed = false;
        state.produceInput = "";
        state.produceChecked = null;
        state.selectedOptionId = null;
        state.openTranslations.clear();
        resetListeningState();
        state.currentPick = ankiScheduler.pickNextCard(
          getActiveDeckCards(detail),
          detail.statesMap,
          state.dailyTracker,
          state.limits,
          now
        );
        state.view = state.currentPick ? "study" : "summary";
        if (state.currentPick) await loadCardMediaUrls(state.currentPick.card);
        else revokeActiveMediaUrls();
        announce(state.currentPick ? "Tarjeta calificada." : "Sesión completada.");
      } catch (err) {
        state.errorMsg = err && err.message ? err.message : "No se pudo guardar el repaso.";
      } finally {
        state.busy = false;
        render();
      }
    }

    async function undoLast() {
      if (state.undoStack.length === 0 || state.busy) return;
      state.busy = true;
      state.errorMsg = "";
      try {
        const now = nowFn();
        const undone = ankiScheduler.undoLastReview(
          state.undoStack,
          state.dailyTracker,
          now,
          { resetHour: state.limits.resetHour }
        );
        if (!undone) return;

        await state.db.undoReviewTransition(
          { restoredState: undone.restoredState, removedLogId: undone.removedLogId },
          now
        );

        const detail = state.deckDetails.get(undone.entry.deckId);
        if (detail) {
          detail.statesMap.set(undone.entry.cardId, undone.restoredState);
        }
        state.undoStack = undone.nextStack;
        state.dailyTracker = undone.nextDailyTracker;
        await state.db.setMeta(`dailyTracker:${state.dailyTracker.dayKey}`, state.dailyTracker);

        if (state.sessionStats.reviewed > 0) state.sessionStats.reviewed -= 1;
        const rKey = undone.entry.rating;
        if (state.sessionStats.ratings[rKey] > 0) state.sessionStats.ratings[rKey] -= 1;

        refreshDeckCounts(state.activeDeckId);
        const restoredCard = detail ? detail.cards.find((c) => c.id === undone.entry.cardId) : null;
        if (restoredCard) {
          state.currentPick = {
            card: restoredCard,
            reviewState: undone.restoredState,
            bucket: undone.restoredState.state === "new" ? "new" : "review",
          };
          state.revealed = false;
          await loadCardMediaUrls(restoredCard);
          resetListeningState();
          state.view = "study";
        }
        announce("Última respuesta deshecha.");
      } catch (err) {
        state.errorMsg = err && err.message ? err.message : "No se pudo deshacer.";
      } finally {
        state.busy = false;
        render();
      }
    }

    function backFromStudy() {
      const returnToTopics = state.activeSession && state.activeSession.returnView === "topics" && state.topicsDeckId;
      const expandedToRestore = state.activeSession && state.activeSession.returnExpandedDeckId
        ? state.activeSession.returnExpandedDeckId
        : null;
      const focusSel = state.activeSession && state.activeSession.returnFocusSelector
        ? state.activeSession.returnFocusSelector
        : (expandedToRestore ? `[data-study-deck="${expandedToRestore}"]` : null);
      revokeActiveMediaUrls();
      resetListeningState();
      state.activeDeckId = null;
      state.activeSession = null;
      state.currentPick = null;
      state.revealed = false;
      state.produceInput = "";
      state.produceChecked = null;
      state.selectedOptionId = null;
      state.errorMsg = "";
      if (expandedToRestore) {
        state.expandedA1DeckId = expandedToRestore;
      }
      for (const deckId of state.deckDetails.keys()) {
        refreshDeckCounts(deckId);
      }
      state.view = returnToTopics ? "topics" : "decks";
      render();
      if (!returnToTopics) {
        restoreHomeScroll();
        if (focusSel) {
          const target = rootEl.querySelector?.(focusSel);
          if (target && typeof target.focus === "function") {
            try { target.focus({ preventScroll: true }); } catch { target.focus(); }
          }
        }
      }
    }

    function backToDecks() {
      revokeActiveMediaUrls();
      resetListeningState();
      state.view = "decks";
      state.topicsDeckId = null;
      state.activeDeckId = null;
      state.activeSession = null;
      state.currentPick = null;
      state.revealed = false;
      state.errorMsg = "";
      for (const deckId of state.deckDetails.keys()) {
        refreshDeckCounts(deckId);
      }
      render();
    }


    function revokeActiveMediaUrls() {
      stopListeningSpeech();
      const urlApi = (win && win.URL) || (typeof URL !== "undefined" ? URL : null);
      if (urlApi && typeof urlApi.revokeObjectURL === "function") {
        for (const u of state.activeCardMediaUrls.values()) {
          try { urlApi.revokeObjectURL(u); } catch {}
        }
      }
      state.activeCardMediaUrls.clear();
    }

    async function loadCardMediaUrls(card) {
      revokeActiveMediaUrls();
      if (!card || !state.db) return;
      const urlApi = (win && win.URL) || (typeof URL !== "undefined" ? URL : null);
      if (!urlApi || typeof urlApi.createObjectURL !== "function") return;
      const ids = [];
      if (card.audioRef) ids.push(card.audioRef);
      if (Array.isArray(card.imageRefs)) ids.push(...card.imageRefs);
      for (const mediaId of [...new Set(ids)]) {
        try {
          const rec = await state.db.getMedia(mediaId);
          if (rec && rec.blob && typeof Blob !== "undefined" && rec.blob instanceof Blob) {
            state.activeCardMediaUrls.set(mediaId, urlApi.createObjectURL(rec.blob));
          }
        } catch {
          // Ignorar medio faltante
        }
      }
    }

    function runApkgWorker(buffer, fileName) {
      if (typeof parseApkgFn === "function") {
        return parseApkgFn(buffer, {
          fileName,
          onProgress: (prog) => {
            state.importProgress = prog;
            render();
          },
        });
      }
      const WorkerCtor =
        typeof workerFactory === "function"
          ? workerFactory
          : win && typeof win.Worker === "function"
            ? (url) => new win.Worker(url)
            : typeof Worker === "function"
              ? (url) => new Worker(url)
              : null;
      if (!WorkerCtor) {
        return Promise.reject(new Error("Web Worker no disponible en este navegador."));
      }
      return new Promise((resolve, reject) => {
        const worker = WorkerCtor(assetUrl("../js/anki-worker.js"));
        worker.addEventListener("message", (ev) => {
          const msg = ev && ev.data ? ev.data : {};
          if (msg.type === "progress") {
            state.importProgress = {
              stage: msg.stage,
              percent: msg.percent,
              message: msg.message,
            };
            render();
          } else if (msg.type === "result") {
            if (typeof worker.terminate === "function") worker.terminate();
            resolve(msg.result);
          } else if (msg.type === "error") {
            if (typeof worker.terminate === "function") worker.terminate();
            reject(new Error(msg.message || "Error al importar .apkg."));
          }
        });
        worker.addEventListener("error", (err) => {
          if (typeof worker.terminate === "function") worker.terminate();
          reject(new Error((err && err.message) || "Error inesperado en el Web Worker."));
        });
        const transfer = buffer instanceof ArrayBuffer ? [buffer] : [];
        worker.postMessage({ type: "parse_apkg", buffer, fileName }, transfer);
      });
    }

    async function startApkgImport(file) {
      if (!file || state.busy) return;
      state.busy = true;
      state.errorMsg = "";
      state.infoMsg = "";
      state.pendingImport = null;
      state.importProgress = { stage: "read", percent: 5, message: `Leyendo ${file.name || "archivo.apkg"}...` };
      render();

      try {
        const buffer = typeof file.arrayBuffer === "function"
          ? await file.arrayBuffer()
          : file.buffer || file;
        const parsed = await runApkgWorker(buffer, file.name || "mazo.apkg");
        state.pendingImport = parsed;
        state.importProgress = null;
        announce(`Vista previa lista para ${parsed.preview.deckTitle}.`);
      } catch (err) {
        state.importProgress = null;
        state.pendingImport = null;
        state.errorMsg = err && err.message ? err.message : "No se pudo leer el archivo .apkg.";
        announce(state.errorMsg);
      } finally {
        state.busy = false;
        render();
      }
    }

    async function confirmApkgImport() {
      if (!state.pendingImport || state.busy) return;
      state.busy = true;
      state.errorMsg = "";
      try {
        const pending = state.pendingImport;
        const res = await state.db.upsertDeckContent(
          {
            deck: pending.deck,
            notes: pending.notes,
            cards: pending.cards,
            media: pending.media,
            replaceContent: true,
          },
          nowFn()
        );
        await loadPersistentState();
        state.pendingImport = null;
        state.infoMsg =
          res.preservedProgressCount > 0
            ? `Mazo "${res.deck.title}" actualizado (${res.cardsCount} tarjetas, ${res.preservedProgressCount} con progreso conservado).`
            : `Mazo "${res.deck.title}" importado (${res.cardsCount} tarjetas).`;
        announce(state.infoMsg);
      } catch (err) {
        state.errorMsg = err && err.message ? err.message : "Error al guardar el mazo importado.";
        announce(state.errorMsg);
      } finally {
        state.busy = false;
        render();
      }
    }

    function cancelApkgImport() {
      state.pendingImport = null;
      state.importProgress = null;
      state.errorMsg = "";
      announce("Importación cancelada.");
      render();
    }

    function formatBytes(bytes) {
      const n = Number(bytes || 0);
      if (!Number.isFinite(n) || n <= 0) return "0 B";
      if (n < 1024) return `${n} B`;
      if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
      return `${(n / (1024 * 1024)).toFixed(2)} MB`;
    }

    async function exportFullBackup() {
      if (state.busy || typeof state.db.exportBackup !== "function") return;
      state.busy = true;
      state.errorMsg = "";
      render();
      try {
        const backup = await state.db.exportBackup();
        const json = JSON.stringify(backup);
        if (typeof doc.createElement === "function" && typeof URL !== "undefined" && typeof URL.createObjectURL === "function") {
          const blob = new Blob([json], { type: "application/json" });
          const url = URL.createObjectURL(blob);
          const a = doc.createElement("a");
          a.href = url;
          a.download = `anki-respaldo-${new Date(nowFn()).toISOString().slice(0, 10)}.json`;
          doc.body.appendChild(a);
          a.click();
          a.remove();
          setTimeout(() => URL.revokeObjectURL(url), 1000);
        }
        state.infoMsg = `Respaldo exportado (${backup.counts.decks} mazos, ${backup.counts.cards} tarjetas, ${backup.counts.media} medios).`;
        announce(state.infoMsg);
        return backup;
      } catch (err) {
        state.errorMsg = err && err.message ? err.message : "No se pudo exportar el respaldo.";
        announce(state.errorMsg);
        return null;
      } finally {
        state.busy = false;
        render();
      }
    }

    async function importFullBackupText(text) {
      if (state.busy || typeof state.db.importBackup !== "function") return null;
      state.busy = true;
      state.errorMsg = "";
      state.infoMsg = "";
      render();
      try {
        const res = await state.db.importBackup(text, { mode: "replace" });
        await loadPersistentState();
        state.infoMsg = `Respaldo restaurado (${res.decks} mazos, ${res.cards} tarjetas, ${res.media} medios).`;
        announce(state.infoMsg);
        return res;
      } catch (err) {
        state.errorMsg = err && err.message ? err.message : "No se pudo restaurar el respaldo.";
        announce(state.errorMsg);
        return null;
      } finally {
        state.busy = false;
        render();
      }
    }

    async function importFullBackupFile(file) {
      if (!file) return;
      try {
        const text = typeof file.text === "function" ? await file.text() : await new Response(file).text();
        await importFullBackupText(text);
      } catch (err) {
        state.errorMsg = err && err.message ? err.message : "Error al leer el archivo de respaldo.";
        announce(state.errorMsg);
        render();
      }
    }

    async function confirmDeleteDeck(deckId) {
      if (state.busy) return;
      state.busy = true;
      state.errorMsg = "";
      try {
        await state.db.deleteDeck(deckId, { keepProgress: false });
        state.confirmDeleteDeckId = null;
        await loadPersistentState();
        state.infoMsg = "Mazo borrado junto con sus medios y progreso.";
        announce(state.infoMsg);
      } catch (err) {
        state.errorMsg = err && err.message ? err.message : "No se pudo borrar el mazo.";
        announce(state.errorMsg);
      } finally {
        state.busy = false;
        render();
      }
    }

    function renderA1InlinePanel(deck, detail, kindKey) {
      const isListeningMode = kindKey === "listening";
      const expandMeta = getExpandMeta(deck.id) || {
        level: String(deck.level || "A1").toUpperCase(),
        studyAllLabel: "▶ Estudiar todo",
      };
      const lvl = expandMeta.level;
      const now = nowFn();
      const allCounts = ankiScheduler.getDeckCounts(
        detail.cards,
        detail.statesMap,
        state.dailyTracker,
        state.limits,
        now
      );

      const panelChildren = [];

      // Primera fila: Estudiar general (mazo completo, incluidas tarjetas sin tema)
      const generalBtn = el("button", {
        type: "button",
        className: "anki-btn anki-btn-primary anki-general-btn",
        "data-study-all": deck.id,
        textContent: allCounts.totalAvailable > 0 ? expandMeta.studyAllLabel : "Al día",
      });
      generalBtn.addEventListener("click", () => {
        captureHomeScroll();
        startStudy(deck.id, {
          cardIdSet: null,
          topicId: null,
          modeLabel: isListeningMode ? "Listening" : "Vocabulario",
          routeLabel: lvl,
          returnView: "decks",
          returnExpandedDeckId: deck.id,
          returnFocusSelector: `#${getA1PanelId(deck.id)} [data-study-all="${deck.id}"]`,
        });
      });

      panelChildren.push(
        el("div", { className: "anki-general-row", "data-general-deck": deck.id }, [
          el("div", { className: "anki-general-main" }, [
            el("span", {
              className: "anki-general-title",
              textContent: `Estudiar general (${detail.cards.length} tarjetas)`,
            }),
            el("span", {
              className: "anki-general-status",
              textContent: `Mazo completo · ${formatDeckStatusLine(allCounts)}`,
            }),
          ]),
          generalBtn,
        ])
      );

      // Lista vertical de temas al estilo del temario de Python
      const isLoading = Boolean(state.topicsLoadingByLevel.get(lvl) || (lvl === "A1" && state.topicsLoading));
      const loadErr = state.topicsErrorByLevel.get(lvl) || (lvl === "A1" ? state.topicsError : "");
      if (isLoading) {
        panelChildren.push(
          el("p", { className: "anki-inline-loading", textContent: "Cargando temas…" })
        );
      } else if (loadErr) {
        panelChildren.push(
          el("div", { className: "anki-alert", role: "alert", textContent: loadErr })
        );
      } else {
        const lvlTopicsData = getLevelTopicsData(lvl);
        const allTopics = lvlTopicsData && Array.isArray(lvlTopicsData.topics) ? lvlTopicsData.topics : [];
        const topicRows = [];
        for (const topic of allTopics) {
          if (topic.status === "planned") continue;
          const cards = isListeningMode
            ? getTopicListeningCards(topic)
            : getTopicVocabCards(topic, "all");
          if (cards.length === 0) continue;
          const counts = ankiScheduler.getDeckCounts(
            cards,
            detail.statesMap,
            state.dailyTracker,
            state.limits,
            now
          );
          const modeKey = isListeningMode ? "listening" : "visual";
          const studyBtn = el("button", {
            type: "button",
            className: "anki-btn anki-btn-study anki-tree-btn",
            "data-study-topic": topic.id,
            "data-topic-mode": modeKey,
            textContent: counts.totalAvailable > 0 ? "Estudiar" : "Al día",
          });
          studyBtn.addEventListener("click", () => {
            startTopicStudy(topic.id, modeKey, "all", {
              level: lvl,
              returnView: "decks",
              returnExpandedDeckId: deck.id,
              returnFocusSelector: `#${getA1PanelId(deck.id)} [data-study-topic="${topic.id}"]`,
            });
          });
          topicRows.push(
            el("li", { className: "anki-tree-item", "data-inline-topic": `${topic.id}-${modeKey}` }, [
              el("div", { className: "anki-tree-main" }, [
                el("span", { className: "anki-tree-title", textContent: topic.title }),
                el("span", {
                  className: "anki-tree-status",
                  textContent: `${cards.length} tarjetas · ${formatDeckStatusLine(counts)}`,
                }),
              ]),
              studyBtn,
            ])
          );
        }
        if (topicRows.length > 0) {
          panelChildren.push(
            el("div", { className: "anki-tree-section" }, [
              el("span", { className: "anki-tree-heading", textContent: "Estudiar por temas" }),
              el("ul", { className: "anki-topics-tree", role: "list", "aria-label": `Temas de ${isListeningMode ? "Listening" : "Vocabulario"} ${lvl}` }, topicRows),
            ])
          );
        }
      }

      const collapseBtn = el("button", {
        type: "button",
        className: "anki-collapse-btn",
        "data-collapse-deck": deck.id,
        textContent: "▴ Contraer temas",
      });
      collapseBtn.addEventListener("click", () => {
        toggleA1InlinePanel(deck.id, { returnFocus: true });
      });
      const footChildren = [collapseBtn];
      if (lvl === "B1") {
        const b1Link = el("a", {
          href: "#ingles-certamenes",
          className: "anki-collapse-btn anki-b1p-link",
          textContent: "Preparación B1 Preliminary →",
        });
        b1Link.addEventListener("click", () => {
          try { win?.sessionStorage?.setItem("readbook_b1p_open", "1"); } catch {}
        });
        footChildren.push(b1Link);
      }
      panelChildren.push(el("div", { className: "anki-inline-foot" }, footChildren));

      const panelBody = el("div", { className: "anki-inline-topics" }, panelChildren);
      panelBody.addEventListener("keydown", (e) => {
        if (e && e.key === "Escape") {
          if (typeof e.preventDefault === "function") e.preventDefault();
          toggleA1InlinePanel(deck.id, { returnFocus: true });
        }
      });

      return el("div", { className: "anki-inline-panel-inner" }, [panelBody]);
    }

    function renderDecksView() {
      const visibleDecks = state.decks.filter((d) => d && d.id !== DEMO_DECK_ID);
      const visibleDeckCount = state.storageStats ? state.storageStats.deckCount : visibleDecks.length;
      const visibleCardCount = state.storageStats
        ? state.storageStats.cardCount
        : visibleDecks.reduce((sum, d) => sum + ((state.deckDetails.get(d.id)?.cards.length) || 0), 0);
      const visibleBytes = state.storageStats ? state.storageStats.totalBytes : 0;
      const deckWord = visibleDeckCount === 1 ? "mazo" : "mazos";
      const cardWord = visibleCardCount === 1 ? "tarjeta" : "tarjetas";
      const summaryText = state.storageStats
        ? `Repaso espaciado local con FSRS. ${formatBytes(visibleBytes)} · ${visibleDeckCount} ${deckWord} · ${visibleCardCount} ${cardWord}.`
        : `Repaso espaciado local con FSRS. ${visibleDeckCount} ${deckWord} · ${visibleCardCount} ${cardWord}.`;

      const header = el("header", { className: "anki-home-header" }, [
        el("h1", { className: "anki-title", textContent: "Anki · Tarjetas de repaso" }),
        el("p", {
          className: "anki-subtitle",
          "data-storage-summary": "true",
          textContent: summaryText,
        }),
      ]);

      const fileInput = el("input", {
        id: "anki-apkg-input",
        type: "file",
        accept: ".apkg,.zip",
        className: "anki-file-input",
        disabled: state.busy,
      });
      fileInput.addEventListener("change", () => {
        const file = fileInput.files && fileInput.files[0];
        if (file) startApkgImport(file);
        fileInput.value = "";
      });
      const importBtn = el("label", {
        for: "anki-apkg-input",
        className: "anki-btn anki-btn-primary anki-action-import",
        role: "button",
        tabindex: "0",
      }, [
        createIcon(doc, "import"),
        el("span", { textContent: "Importar .apkg" }),
      ]);
      importBtn.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          fileInput.click();
        }
      });

      const expBtn = el("button", {
        type: "button",
        className: "anki-btn anki-btn-secondary",
        "data-action": "export-backup",
        "aria-label": "Exportar respaldo",
        disabled: state.busy,
      }, [
        createIcon(doc, "export"),
        el("span", { textContent: "Exportar" }),
      ]);
      expBtn.addEventListener("click", exportFullBackup);

      const bkpInput = el("input", {
        id: "anki-backup-input",
        type: "file",
        accept: ".json,application/json",
        className: "anki-file-input",
        disabled: state.busy,
      });
      bkpInput.addEventListener("change", () => {
        const f = bkpInput.files && bkpInput.files[0];
        if (f) importFullBackupFile(f);
        bkpInput.value = "";
      });
      const bkpLbl = el("label", {
        for: "anki-backup-input",
        className: "anki-btn anki-btn-secondary",
        role: "button",
        tabindex: "0",
        "aria-label": "Restaurar respaldo",
      }, [
        createIcon(doc, "restore"),
        el("span", { textContent: "Restaurar" }),
      ]);
      bkpLbl.addEventListener("keydown", (e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          bkpInput.click();
        }
      });

      const configBtn = el("button", {
        type: "button",
        id: "anki-limits-toggle",
        className: "anki-btn anki-btn-secondary anki-config-btn",
        "aria-expanded": state.limitsOpen ? "true" : "false",
        "aria-controls": "anki-limits-panel",
        textContent: "Configurar",
      });
      configBtn.addEventListener("click", () => {
        state.limitsOpen = !state.limitsOpen;
        render();
        if (state.limitsOpen) {
          doc.getElementById("anki-limit-new")?.focus?.();
        }
      });

      const actionBarChildren = [
        el("div", { className: "anki-toolbar-main" }, [
          el("div", { className: "anki-import-bar" }, [
            fileInput,
            importBtn,
            expBtn,
            el("span", { className: "anki-backup-wrap" }, [bkpInput, bkpLbl]),
          ]),
          el("div", { className: "anki-toolbar-limits" }, [
            el("span", {
              className: "anki-limits-summary",
              textContent: `Límite: ${state.limits.newPerDay} nuevas / ${state.limits.reviewPerDay} repasos`,
            }),
            configBtn,
          ]),
        ]),
      ];

      if (state.limitsOpen) {
        const newLimitInput = el("input", {
          id: "anki-limit-new",
          type: "number",
          min: "0",
          max: "500",
          className: "anki-input",
          value: String(state.limits.newPerDay),
        });
        const reviewLimitInput = el("input", {
          id: "anki-limit-review",
          type: "number",
          min: "0",
          max: "2000",
          className: "anki-input",
          value: String(state.limits.reviewPerDay),
        });
        const saveLimitsBtn = el("button", {
          type: "button",
          className: "anki-btn anki-btn-primary",
          textContent: "Aplicar límites",
        });
        const applyHandler = async () => {
          await saveLimits(Number(newLimitInput.value), Number(reviewLimitInput.value));
          state.limitsOpen = false;
          render();
          doc.getElementById("anki-limits-toggle")?.focus?.();
        };
        saveLimitsBtn.addEventListener("click", applyHandler);
        const closeLimitsBtn = el("button", {
          type: "button",
          className: "anki-btn anki-btn-secondary",
          textContent: "Cerrar",
        });
        closeLimitsBtn.addEventListener("click", () => {
          state.limitsOpen = false;
          render();
          doc.getElementById("anki-limits-toggle")?.focus?.();
        });
        const panel = el("div", {
          id: "anki-limits-panel",
          className: "anki-limits-panel",
          role: "region",
          "aria-label": "Configurar límites diarios",
        }, [
          el("label", { className: "anki-field", for: "anki-limit-new", textContent: "Nuevas / día" }, [
            newLimitInput,
          ]),
          el("label", { className: "anki-field", for: "anki-limit-review", textContent: "Repasos / día" }, [
            reviewLimitInput,
          ]),
          el("div", { className: "anki-limits-panel-actions" }, [saveLimitsBtn, closeLimitsBtn]),
        ]);
        panel.addEventListener("keydown", (e) => {
          if (e.key === "Escape") {
            e.preventDefault();
            state.limitsOpen = false;
            render();
            doc.getElementById("anki-limits-toggle")?.focus?.();
          }
        });
        actionBarChildren.push(panel);
      }

      const toolbar = el("section", { className: "anki-toolbar", "aria-label": "Acciones y límites" }, actionBarChildren);

      const officialByLevel = new Map();
      const importedDecks = [];
      for (const deck of visibleDecks) {
        if (isBuiltinOfficialDeck(deck)) {
          const lvl = String(deck.level).toUpperCase();
          if (!officialByLevel.has(lvl)) officialByLevel.set(lvl, []);
          officialByLevel.get(lvl).push(deck);
        } else {
          importedDecks.push(deck);
        }
      }

      const levelGrid = el("div", { className: "anki-level-grid", role: "list", "aria-label": "Mazos por nivel MCER" });
      for (const lvl of LEVEL_ORDER) {
        const levelDecks = officialByLevel.get(lvl);
        if (!levelDecks || levelDecks.length === 0) continue;
        const meta = LEVEL_META[lvl] || { label: lvl, tone: "a1" };
        const sortedDecks = [...levelDecks].sort((a, b) => {
          const ka = getDeckKindKey(a, state.deckDetails.get(a.id)) === "listening" ? 0 : 1;
          const kb = getDeckKindKey(b, state.deckDetails.get(b.id)) === "listening" ? 0 : 1;
          return ka - kb;
        });

        const levelTotal = sortedDecks.reduce((sum, deck) => sum + state.deckDetails.get(deck.id).cards.length, 0);
        const rows = [];
        for (const deck of sortedDecks) {
          const detail = state.deckDetails.get(deck.id);
          const counts = detail.counts;
          const kindKey = getDeckKindKey(deck, detail);
          const expandMeta = getExpandMeta(deck.id);
          const isA1Expandable = Boolean(expandMeta);
          const isExpanded = isA1Expandable && state.expandedA1DeckId === deck.id;
          const rowTitle = kindKey === "listening"
            ? `Listening (${detail.cards.length} tarjetas)`
            : `Vocabulario (${detail.cards.length} tarjetas)`;

          const studyBtn = el("button", {
            type: "button",
            className: `anki-btn anki-btn-study${isExpanded ? " is-expanded" : ""}`,
            "data-study-deck": deck.id,
            "aria-expanded": isA1Expandable ? (isExpanded ? "true" : "false") : null,
            "aria-controls": isA1Expandable ? expandMeta.panelId : null,
            textContent: counts.totalAvailable > 0 ? "Estudiar" : "Al día",
          });
          studyBtn.addEventListener("click", () => {
            if (isA1Expandable) toggleA1InlinePanel(deck.id);
            else startStudy(deck.id);
          });

          const rowEl = el("div", { className: "anki-deck-row", "data-deck-id": isA1Expandable ? null : deck.id }, [
            el("div", { className: "anki-deck-row-main" }, [
              el("div", { className: "anki-deck-row-heading" }, [
                createIcon(doc, kindKey === "listening" ? "headphones" : "book", "anki-row-icon"),
                el("span", { className: "anki-deck-row-title", textContent: rowTitle }),
              ]),
              el("span", {
                className: "anki-deck-row-status",
                textContent: formatDeckStatusLine(counts),
              }),
            ]),
            studyBtn,
          ]);

          if (isA1Expandable) {
            const panelShell = el("div", {
              id: expandMeta.panelId,
              className: "anki-inline-panel-shell",
              role: "region",
              "aria-label": `Opciones de ${kindKey === "listening" ? "Listening" : "Vocabulario"} ${expandMeta.level}`,
              "data-panel-state": isExpanded ? "open" : "closed",
              hidden: isExpanded ? null : "hidden",
              "aria-hidden": isExpanded ? null : "true",
              inert: isExpanded ? null : "",
            }, [renderA1InlinePanel(deck, detail, kindKey)]);
            if (!isExpanded) {
              try { panelShell.inert = true; } catch {}
            }
            rows.push(el("div", { className: "anki-deck-item-expandable", "data-deck-id": deck.id }, [rowEl, panelShell]));
          } else {
            rows.push(rowEl);
          }
        }

        levelGrid.appendChild(
          el("article", { className: "anki-level-card", role: "listitem", "data-level-card": lvl }, [
            el("div", { className: "anki-level-card-head" }, [
              el("span", { className: `anki-level-badge anki-level-${meta.tone}`, textContent: lvl }),
              el("h2", { className: "anki-level-label", textContent: meta.label }),
              el("span", { className: "anki-level-total", textContent: levelTotal + " tarjetas" }),
            ]),
            el("div", { className: "anki-level-rows" }, rows),
          ])
        );
      }

      const blocks = [header, toolbar];
      if (state.infoMsg) {
        blocks.push(el("div", { className: "anki-callout", role: "status", textContent: state.infoMsg }));
      }
      if (state.importProgress) {
        const pct = Math.max(0, Math.min(100, Number(state.importProgress.percent) || 0));
        blocks.push(
          el("section", { className: "anki-progress-wrap", "aria-label": "Progreso de importación" }, [
            el("p", { className: "anki-progress-text", textContent: state.importProgress.message || "Procesando..." }),
            el("div", { className: "anki-progress-bar", role: "progressbar", "aria-valuenow": String(pct), "aria-valuemin": "0", "aria-valuemax": "100" }, [
              el("div", { className: "anki-progress-fill", style: `width: ${pct}%` }),
            ]),
          ])
        );
      }
      if (state.pendingImport) {
        const p = state.pendingImport.preview;
        const confirmBtn = el("button", {
          type: "button",
          id: "anki-confirm-import",
          className: "anki-btn anki-btn-primary",
          disabled: state.busy || p.cardsCount === 0,
          textContent: "Confirmar importación",
        });
        confirmBtn.addEventListener("click", confirmApkgImport);
        const cancelBtn = el("button", {
          type: "button",
          id: "anki-cancel-import",
          className: "anki-btn anki-btn-secondary",
          disabled: state.busy,
          textContent: "Cancelar",
        });
        cancelBtn.addEventListener("click", cancelApkgImport);

        const previewChildren = [
          el("h2", { className: "anki-deck-title", textContent: `Vista previa: ${p.deckTitle}` }),
          el("div", { className: "anki-preview-meta" }, [
            el("span", { className: "anki-count-pill", textContent: `Formato: ${p.format} · Medios: ${p.mediaFormat}` }),
            el("span", { className: "anki-count-pill", textContent: `Notas: ${p.notesCount}` }),
            el("span", { className: "anki-count-pill", textContent: `Tarjetas: ${p.cardsCount}` }),
            el("span", { className: "anki-count-pill", textContent: `Archivos: ${p.mediaCount}` }),
          ]),
        ];

        if (p.skippedCount > 0) {
          const reasonItems = (p.skippedReasons || []).map((r) =>
            el("li", { textContent: `${r.count} nota(s): ${r.reason}` })
          );
          previewChildren.push(
            el("div", { className: "anki-preview-warn" }, [
              el("strong", { textContent: `Se omitieron ${p.skippedCount} nota(s) no compatibles:` }),
              el("ul", {}, reasonItems),
            ])
          );
        }

        if (p.missingMedia && p.missingMedia.length > 0) {
          previewChildren.push(
            el("div", { className: "anki-preview-warn" }, [
              el("strong", { textContent: `Faltan ${p.missingMedia.length} archivo(s) de medios en el .apkg:` }),
              el("p", { className: "anki-subtitle", textContent: p.missingMedia.slice(0, 5).join(", ") }),
            ])
          );
        }

        if (p.sampleCards && p.sampleCards.length > 0) {
          const sampleLis = p.sampleCards.map((s) =>
            el("li", { className: "anki-preview-sample" }, [
              el("strong", { textContent: `[${s.kind}] ` }),
              s.front || "(sin anverso)",
              " → ",
              s.back || "(sin reverso)",
            ])
          );
          previewChildren.push(el("ul", { className: "anki-preview-samples" }, sampleLis));
        }

        previewChildren.push(el("div", { className: "anki-session-meta" }, [confirmBtn, cancelBtn]));
        blocks.push(el("section", { className: "anki-preview-card", "aria-label": "Vista previa de importación" }, previewChildren));
      }

      if (levelGrid.children.length > 0) {
        blocks.push(levelGrid);
      }

      if (importedDecks.length > 0) {
        const importedList = el("ul", { className: "anki-deck-list" });
        for (const deck of importedDecks) {
          const detail = state.deckDetails.get(deck.id);
          const counts = detail.counts;
          const studyBtn = el("button", {
            type: "button",
            className: "anki-btn anki-btn-study",
            "data-study-deck": deck.id,
            textContent: counts.totalAvailable > 0 ? "Estudiar" : "Al día",
          });
          studyBtn.addEventListener("click", () => {
            if (deck.id === A1_VOCAB_DECK_ID || deck.id === A1_LISTENING_DECK_ID) openDeckTopics(deck.id);
            else startStudy(deck.id);
          });

          const deckBytes = state.storageStats && state.storageStats.perDeckBytes
            ? (state.storageStats.perDeckBytes[deck.id] || 0)
            : 0;
          const delBtn = el("button", {
            type: "button",
            className: "anki-btn anki-btn-danger",
            "data-delete-deck": deck.id,
            "aria-expanded": state.confirmDeleteDeckId === deck.id ? "true" : "false",
            textContent: "Borrar",
          });
          delBtn.addEventListener("click", () => {
            state.confirmDeleteDeckId = state.confirmDeleteDeckId === deck.id ? null : deck.id;
            render();
          });

          const cardChildren = [
            el("div", { className: "anki-deck-info" }, [
              el("div", { className: "anki-deck-title-row" }, [
                el("h3", { className: "anki-deck-title", textContent: deck.title }),
                el("span", { className: "anki-level-pill", textContent: deck.level || "Importado" }),
                el("span", { className: "anki-count-pill", textContent: `${detail.cards.length} tarjetas` }),
                el("span", { className: "anki-count-pill", textContent: formatBytes(deckBytes) }),
              ]),
              deck.description ? el("p", { className: "anki-deck-desc", textContent: deck.description }) : null,
              el("p", { className: "anki-deck-row-status", textContent: formatDeckStatusLine(counts) }),
            ]),
            el("div", { className: "anki-deck-actions" }, [studyBtn, delBtn]),
          ];

          if (state.confirmDeleteDeckId === deck.id) {
            const confirmBtn = el("button", {
              type: "button",
              className: "anki-btn anki-btn-danger",
              "data-confirm-delete": deck.id,
              textContent: "Confirmar borrado",
            });
            confirmBtn.addEventListener("click", () => confirmDeleteDeck(deck.id));
            const cancelDelBtn = el("button", {
              type: "button",
              className: "anki-btn anki-btn-secondary",
              "data-cancel-delete": deck.id,
              textContent: "Cancelar",
            });
            cancelDelBtn.addEventListener("click", () => {
              state.confirmDeleteDeckId = null;
              render();
            });
            cardChildren.push(
              el("div", { className: "anki-delete-confirm", role: "alertdialog", "aria-label": `Confirmar borrado de ${deck.title}` }, [
                el("p", { textContent: `¿Borrar "${deck.title}", sus medios y todo su progreso?` }),
                el("div", { className: "anki-delete-confirm-actions" }, [confirmBtn, cancelDelBtn]),
              ])
            );
          }

          importedList.appendChild(el("li", { className: "anki-deck-card", "data-deck-id": deck.id }, cardChildren));
        }

        blocks.push(
          el("section", { className: "anki-imported-section", "aria-label": "Mazos importados" }, [
            el("h2", { className: "anki-section-title", textContent: "Mazos importados" }),
            importedList,
          ])
        );
      }

      if (visibleDecks.length === 0) {
        blocks.push(
          el("div", { className: "anki-empty-state" }, [
            el("p", { textContent: "No hay mazos disponibles todavía. Importa un archivo .apkg o restaura un respaldo para comenzar." }),
          ])
        );
      }

      return blocks;
    }

    function renderTopicsView() {
      const vocabDetailAll = state.deckDetails.get(A1_VOCAB_DECK_ID);
      const listenDetailAll = state.deckDetails.get(A1_LISTENING_DECK_ID);
      const backBtn = el("button", {
        type: "button",
        className: "anki-btn anki-btn-secondary",
        id: "anki-topics-back",
        textContent: "← Volver a mazos",
      });
      backBtn.addEventListener("click", backToDecks);

      const header = el("header", { className: "anki-topics-header" }, [
        el("div", { className: "anki-topics-top" }, [backBtn]),
        el("h1", { className: "anki-title", textContent: "A1 · Temas y repaso" }),
        el("p", {
          className: "anki-subtitle",
          textContent: `Límite: ${state.limits.newPerDay} nuevas / ${state.limits.reviewPerDay} repasos · Cada tarjeta conserva su mismo ID e historial FSRS en todas las rutas.`,
        }),
      ]);

      const blocks = [header];
      if (state.topicsLoading) {
        blocks.push(el("div", { className: "anki-empty-state", textContent: "Cargando temas de A1…" }));
        return blocks;
      }
      if (state.topicsError) {
        blocks.push(el("div", { className: "anki-alert", role: "alert", textContent: state.topicsError }));
      }

      const now = nowFn();
      const allTopics = state.topicsData && Array.isArray(state.topicsData.topics) ? state.topicsData.topics : [];
      // Mostrar únicamente temas con contenido utilizable
      const topics = allTopics.filter((topic) => {
        const vc = getTopicVocabCards(topic, "all").length;
        const lc = getTopicListeningCards(topic).length;
        return vc > 0 || lc > 0;
      });
      const focusListening = state.topicsDeckId === A1_LISTENING_DECK_ID;
      const grid = el("div", { className: "anki-topics-grid anki-topics-grid-compact" });

      for (const topic of topics) {
        const hasVisualGroups = Array.isArray(topic.groups) && topic.groups.length > 0 && Array.isArray(topic.items) && topic.items.length > 0;
        const vocabCards = getTopicVocabCards(topic, "all");
        const listenCards = getTopicListeningCards(topic);
        const vocabDetail = state.deckDetails.get(topic.deckId || A1_VOCAB_DECK_ID);
        const listenDetail = state.deckDetails.get(topic.listeningDeckId || A1_LISTENING_DECK_ID);
        const vocabCounts = vocabDetail
          ? ankiScheduler.getDeckCounts(vocabCards, vocabDetail.statesMap, state.dailyTracker, state.limits, now)
          : { newAvailable: 0, learningDue: 0, reviewAvailable: 0, totalAvailable: 0 };
        const listenCounts = listenDetail
          ? ankiScheduler.getDeckCounts(listenCards, listenDetail.statesMap, state.dailyTracker, state.limits, now)
          : { newAvailable: 0, learningDue: 0, reviewAvailable: 0, totalAvailable: 0 };

        const selectedGroup = hasVisualGroups
          ? (topic.groups || []).find((g) => g.id === state.activeTopicGroup)
          : null;
        const selectedCards = hasVisualGroups
          ? getTopicVocabCards(topic, state.activeTopicGroup)
          : vocabCards;
        const selectedCounts = vocabDetail
          ? ankiScheduler.getDeckCounts(selectedCards, vocabDetail.statesMap, state.dailyTracker, state.limits, now)
          : vocabCounts;
        const visualLabel = hasVisualGroups && selectedGroup
          ? `Vocabulario · ${selectedGroup.label} (${selectedCards.length})`
          : `Vocabulario (${vocabCards.length} tarjetas)`;

        const cardChildren = [
          el("div", { className: "anki-level-card-head" }, [
            el("span", { className: "anki-level-badge anki-level-a1", textContent: "A1" }),
            el("div", { className: "anki-topic-title-wrap" }, [
              el("h2", { className: "anki-level-label", textContent: topic.title }),
              topic.canDo ? el("span", { className: "anki-topic-meta", textContent: topic.canDo }) : null,
            ]),
          ]),
        ];

        if (hasVisualGroups) {
          const groupBtns = [
            (() => {
              const btn = el("button", {
                type: "button",
                className: `anki-topic-chip${state.activeTopicGroup === "all" ? " is-active" : ""}`,
                "aria-pressed": state.activeTopicGroup === "all" ? "true" : "false",
                textContent: `Todas (${vocabCards.length})`,
              });
              btn.addEventListener("click", () => { state.activeTopicGroup = "all"; render(); });
              return btn;
            })(),
          ];
          for (const g of topic.groups) {
            const gCount = topic.items.filter((it) => it.group === g.id).length;
            const btn = el("button", {
              type: "button",
              className: `anki-topic-chip${state.activeTopicGroup === g.id ? " is-active" : ""}`,
              "aria-pressed": state.activeTopicGroup === g.id ? "true" : "false",
              textContent: `${g.label} (${gCount})`,
            });
            btn.addEventListener("click", () => { state.activeTopicGroup = g.id; render(); });
            groupBtns.push(btn);
          }
          cardChildren.push(el("div", { className: "anki-topic-groups", role: "group", "aria-label": "Filtrar por grupo" }, groupBtns));
        }

        const rows = [];
        if (vocabCards.length > 0) {
          const visualBtn = el("button", {
            type: "button",
            className: `anki-btn ${!focusListening && hasVisualGroups ? "anki-btn-primary anki-topic-action" : "anki-btn-study"}`,
            "data-study-topic": topic.id,
            "data-topic-mode": "visual",
            textContent: selectedCounts.totalAvailable > 0 ? (hasVisualGroups ? "Estudiar visual" : "Estudiar") : "Al día",
          });
          visualBtn.addEventListener("click", () => startTopicStudy(topic.id, "visual", hasVisualGroups ? state.activeTopicGroup : "all"));
          rows.push(el("div", { className: "anki-deck-row", "data-topic-row": `${topic.id}-visual` }, [
            el("div", { className: "anki-deck-row-main" }, [
              el("div", { className: "anki-deck-row-heading" }, [
                createIcon(doc, "book", "anki-row-icon"),
                el("span", { className: "anki-deck-row-title", textContent: visualLabel }),
              ]),
              el("span", { className: "anki-deck-row-status", textContent: formatDeckStatusLine(selectedCounts) }),
            ]),
            visualBtn,
          ]));
        }
        if (listenCards.length > 0) {
          const audioBtn = el("button", {
            type: "button",
            className: `anki-btn ${focusListening && hasVisualGroups ? "anki-btn-primary anki-topic-action" : "anki-btn-study"}`,
            "data-study-topic": topic.id,
            "data-topic-mode": "listening",
            textContent: listenCounts.totalAvailable > 0 ? (hasVisualGroups ? "Estudiar audio" : "Estudiar") : "Al día",
          });
          audioBtn.addEventListener("click", () => startTopicStudy(topic.id, "listening"));
          rows.push(el("div", { className: "anki-deck-row", "data-topic-row": `${topic.id}-listening` }, [
            el("div", { className: "anki-deck-row-main" }, [
              el("div", { className: "anki-deck-row-heading" }, [
                createIcon(doc, "headphones", "anki-row-icon"),
                el("span", { className: "anki-deck-row-title", textContent: `Listening (${listenCards.length} ejercicios)` }),
              ]),
              el("span", { className: "anki-deck-row-status", textContent: formatDeckStatusLine(listenCounts) }),
            ]),
            audioBtn,
          ]));
        }
        cardChildren.push(el("div", { className: "anki-level-rows" }, rows));

        if (hasVisualGroups) {
          const wordsToggle = el("button", {
            type: "button",
            className: "anki-btn anki-btn-secondary anki-topic-words-toggle",
            "aria-expanded": state.topicsWordsOpen ? "true" : "false",
            textContent: state.topicsWordsOpen ? "Ocultar lista de 30 palabras" : "Ver las 30 palabras del tema",
          });
          wordsToggle.addEventListener("click", () => {
            state.topicsWordsOpen = !state.topicsWordsOpen;
            render();
          });
          cardChildren.push(el("div", { className: "anki-topic-foot" }, [wordsToggle]));
          if (state.topicsWordsOpen && vocabDetail) {
            const listWrap = el("div", { className: "anki-topic-wordlist" });
            for (const g of topic.groups) {
              const items = topic.items.filter((it) => it.group === g.id);
              const ul = el("ul", { className: "anki-topic-word-items" });
              for (const it of items) {
                const note = vocabDetail.notesMap.get(ankiDB.makeNoteId(topic.deckId, it.guid));
                if (!note) continue;
                ul.appendChild(el("li", {}, [
                  el("strong", { textContent: note.fields.front }),
                  ` — ${String(note.fields.back || "").split(" [")[0]}`,
                ]));
              }
              listWrap.appendChild(el("div", { className: "anki-topic-word-group" }, [
                el("h3", { className: "anki-topic-word-group-title", textContent: `${g.label} (${items.length})` }),
                ul,
              ]));
            }
            cardChildren.push(listWrap);
          }
        }

        grid.appendChild(
          el("article", {
            className: `anki-level-card anki-topic-card${hasVisualGroups ? " is-featured" : ""}`,
            "data-topic-card": topic.id,
          }, cardChildren)
        );
      }

      if (vocabDetailAll || listenDetailAll) {
        const allRows = [];
        if (vocabDetailAll) {
          const vCounts = ankiScheduler.getDeckCounts(vocabDetailAll.cards, vocabDetailAll.statesMap, state.dailyTracker, state.limits, now);
          const vBtn = el("button", {
            type: "button",
            className: "anki-btn anki-btn-study",
            "data-study-all": vocabDetailAll.deck.id,
            textContent: vCounts.totalAvailable > 0 ? "Estudiar todo A1" : "Al día",
          });
          vBtn.addEventListener("click", () => startStudy(vocabDetailAll.deck.id, {
            cardIdSet: null, topicId: null, modeLabel: "Vocabulario", routeLabel: "A1", returnView: "topics",
          }));
          allRows.push(el("div", { className: "anki-deck-row", "data-all-row": "a1-vocab" }, [
            el("div", { className: "anki-deck-row-main" }, [
              el("div", { className: "anki-deck-row-heading" }, [
                createIcon(doc, "book", "anki-row-icon"),
                el("span", { className: "anki-deck-row-title", textContent: `Todo el vocabulario A1 (${vocabDetailAll.cards.length} tarjetas)` }),
              ]),
              el("span", { className: "anki-deck-row-status", textContent: formatDeckStatusLine(vCounts) }),
            ]),
            vBtn,
          ]));
        }
        if (listenDetailAll) {
          const lCounts = ankiScheduler.getDeckCounts(listenDetailAll.cards, listenDetailAll.statesMap, state.dailyTracker, state.limits, now);
          const lBtn = el("button", {
            type: "button",
            className: "anki-btn anki-btn-study",
            "data-study-all": listenDetailAll.deck.id,
            textContent: lCounts.totalAvailable > 0 ? "Estudiar todo Listening" : "Al día",
          });
          lBtn.addEventListener("click", () => startStudy(listenDetailAll.deck.id, {
            cardIdSet: null, topicId: null, modeLabel: "Listening", routeLabel: "A1", returnView: "topics",
          }));
          allRows.push(el("div", { className: "anki-deck-row", "data-all-row": "a1-listening" }, [
            el("div", { className: "anki-deck-row-main" }, [
              el("div", { className: "anki-deck-row-heading" }, [
                createIcon(doc, "headphones", "anki-row-icon"),
                el("span", { className: "anki-deck-row-title", textContent: `Todo Listening A1 (${listenDetailAll.cards.length} ejercicios)` }),
              ]),
              el("span", { className: "anki-deck-row-status", textContent: formatDeckStatusLine(lCounts) }),
            ]),
            lBtn,
          ]));
        }

        blocks.push(
          el("article", { className: "anki-level-card anki-all-a1-card", "data-deck-id": A1_VOCAB_DECK_ID }, [
            el("div", { className: "anki-level-card-head" }, [
              el("span", { className: "anki-level-badge anki-level-a1", textContent: "A1" }),
              el("div", { className: "anki-topic-title-wrap" }, [
                el("h2", { className: "anki-level-label", textContent: "Repasar todo el nivel A1" }),
                el("span", {
                  className: "anki-topic-meta",
                  textContent: "Incluye también las tarjetas generales aún sin tema y comparte el mismo historial FSRS.",
                }),
              ]),
            ]),
            el("div", { className: "anki-level-rows" }, allRows),
          ])
        );
      }

      blocks.push(grid);
      return blocks;
    }

    function renderStudyView() {
      const detail = state.deckDetails.get(state.activeDeckId);
      const activeCards = getActiveDeckCards(detail);
      const { card, reviewState } = state.currentPick;
      const note = detail.notesMap.get(card.noteId);
      const fields = note?.fields || {};
      const example = fields.exampleSentence || fields.example || "";
      const collocation = fields.collocation;
      const total = activeCards.length;
      const reviewed = Math.min(state.sessionStats.reviewed, total);
      const sess = state.activeSession;
      const deckTitle = sess && sess.topicId
        ? `${sess.routeLabel}`
        : detail.deck.title.replace(/\s*\(\d+ tarjetas\)$/, "");
      const counts = getActiveCounts(detail);
      const now = nowFn();
      const returnToTopics = sess && sess.returnView === "topics";

      const backBtn = el("button", {
        type: "button",
        className: "anki-btn",
        id: "anki-back-decks",
        textContent: returnToTopics ? "← Volver a temas" : "← Volver a Mazos",
      });
      backBtn.addEventListener("click", backFromStudy);

      const undoBtn = el("button", {
        type: "button",
        className: "anki-btn",
        id: "anki-undo-btn",
        disabled: state.undoStack.length === 0 || state.busy,
        textContent: "Deshacer",
      });
      undoBtn.addEventListener("click", undoLast);

      const countPill = (type, count, label) =>
        el("span", { className: `anki-count-pill anki-count-${type}`, textContent: `${count} ${label}` });
      const topBar = el("div", { className: "anki-session-bar" }, [
        el("div", { className: "anki-session-meta anki-session-heading" }, [
          backBtn,
          el("strong", { className: "anki-session-title", textContent: deckTitle }),
          el("span", { className: "anki-card-meta", textContent: total + " tarjetas" }),
        ]),
        el("div", { className: "anki-session-meta anki-session-queue" }, [
          countPill("new", counts.newAvailable, counts.newAvailable === 1 ? "nueva" : "nuevas"),
          countPill("learn", counts.learningDue, "en aprendizaje"),
          countPill("review", counts.reviewAvailable, "por repasar"),
          undoBtn,
        ]),
      ]);

      const isListening = card.kind === "listening";
      const isComprehension = isListening && fields.activityType === "comprehension" && Array.isArray(fields.options) && fields.options.length > 0;
      const isProduceCard = !isListening && fields.cardMode === "produce" && Boolean(fields.prompt);
      const topicInfoForCard = !isListening ? getTopicItemForCard(card) : null;
      const isVisualPrompt = !isListening && Boolean(topicInfoForCard?.sceneUrl) && topicInfoForCard?.item?.mode !== "context";
      const level = fields.level || detail.deck.level;
      const meta = el("div", { className: "anki-face-meta" }, [
        el("span", {
          className: "anki-card-meta anki-face-description",
          "data-study-mode": isListening ? "audio" : "visual",
          textContent: ["Tarjeta " + Math.min(reviewed + 1, total) + " de " + total,
            level && "Nivel " + level, isListening ? "Listening" : "Vocabulario"].filter(Boolean).join(" · "),
        }),
      ]);
      const stageChildren = [meta];

      if (isListening) {
        const modeTag = isComprehension
          ? (fields.speakerFormat || "Comprensión")
          : (fields.speakerFormat || "Dictado");
        meta.appendChild(el("span", { className: "anki-card-meta anki-dictation-pill", textContent: modeTag }));
        if (fields.pronunciationVariant === "en-GB" || fields.pronunciationVariant === "en-US") {
          const voices = win?.speechSynthesis?.getVoices?.() || [];
          const resolved = resolvePronunciationVariant(fields.pronunciationVariant, voices, fields.speechLang || "en-US");
          if (resolved.voice && !resolved.usedFallback) {
            meta.appendChild(el("span", {
              className: "anki-card-meta anki-voice-pill",
              "data-voice-variant": resolved.actualLang,
              textContent: resolved.actualLang,
            }));
          }
        }
        const audioSrc = getListeningAudioSrc(card);
        const browserSpeech = detail.deck.source === "builtin" && Boolean(fields.speechLang);
        const speechSupported = Boolean(win?.speechSynthesis && win.SpeechSynthesisUtterance);
        const canPlay = Boolean(audioSrc) || (browserSpeech && speechSupported);
        let audioEl = null;
        if (audioSrc) {
          const existingAudio = state.activeAudioEl;
          if (existingAudio && existingAudio.getAttribute?.("src") === audioSrc) {
            audioEl = existingAudio;
          } else {
            stopActiveAudioEl();
            audioEl = el("audio", {
              preload: "none",
              src: audioSrc,
              "aria-label": "Audio de escucha",
            });
            audioEl.addEventListener("error", () => {
              state.listening.audioError = true;
              render();
            });
            const syncAudio = () => {
              const dur = Number.isFinite(audioEl.duration) && audioEl.duration > 0 ? audioEl.duration : 0;
              updateListeningPlayback({
                percent: dur > 0 ? (audioEl.currentTime / dur) * 100 : 0,
                seconds: audioEl.currentTime || 0,
                duration: dur,
                active: !audioEl.paused && !audioEl.ended,
                estimated: false,
              });
            };
            for (const event of ["timeupdate", "loadedmetadata", "play", "pause", "ended"]) audioEl.addEventListener(event, syncAudio);
            state.activeAudioEl = audioEl;
            state.listening.gainSupported = isAudioGainSupported(audioEl);
            applyFileVolume(audioEl, state.volumes.file);
          }
          audioEl.playbackRate = state.listening.slowRate ? 0.75 : 1;
        } else {
          state.activeAudioEl = null;
          state.listening.gainSupported = false;
          if (!canPlay) state.listening.audioError = true;
        }

        const volKind = audioEl ? "file" : "speech";
        const volMax = volKind === "file" && state.listening.gainSupported ? 200 : 100;
        const currentVol = clampVolume(state.volumes[volKind], volMax);

        const playBtn = el("button", {
          type: "button",
          id: "anki-listen-play",
          className: "anki-btn anki-btn-primary",
          disabled: !canPlay,
          textContent: "Reproducir",
        });
        playBtn.addEventListener("click", () => playListeningAudio(false));

        const replayBtn = el("button", {
          type: "button",
          id: "anki-listen-replay",
          className: "anki-btn",
          disabled: !canPlay,
          textContent: "Repetir",
        });
        replayBtn.addEventListener("click", () => playListeningAudio(true));

        const slowBtn = el("button", {
          type: "button",
          id: "anki-listen-slow",
          disabled: !canPlay,
          className: "anki-btn",
          "aria-pressed": state.listening.slowRate ? "true" : "false",
          textContent: state.listening.slowRate ? "0.75× Lento ✓" : "0.75× Lento",
        });
        slowBtn.addEventListener("click", toggleSlowRate);

        const volBtn = el("button", {
          type: "button",
          id: "anki-volume-toggle",
          className: `anki-btn anki-volume-btn${state.volumeOpen ? " is-open" : ""}`,
          "aria-expanded": state.volumeOpen ? "true" : "false",
          "aria-controls": "anki-volume-popover",
          "aria-label": `Volumen ${currentVol}%`,
        }, [
          createIcon(doc, currentVol === 0 ? "volumeMute" : "volume", "anki-ui-icon"),
          el("span", { className: "anki-volume-pct", textContent: `${currentVol}%` }),
        ]);
        volBtn.addEventListener("click", () => {
          state.volumeOpen = !state.volumeOpen;
          render();
          if (state.volumeOpen) {
            if (motionAllowed()) {
              rootEl.querySelector?.("#anki-volume-popover")?.animate?.(
                [
                  { opacity: 0, transform: "translateY(-4px)" },
                  { opacity: 1, transform: "translateY(0)" },
                ],
                { duration: 160, easing: "ease-out" }
              );
            }
            rootEl.querySelector?.("#anki-volume-slider")?.focus?.();
          }
        });

        const controlsRow = el("div", { className: "anki-listening-controls" }, [
          playBtn, replayBtn, slowBtn, volBtn,
        ]);

        let volPopover = null;
        if (state.volumeOpen) {
          const slider = el("input", {
            id: "anki-volume-slider",
            type: "range",
            min: "0",
            max: String(volMax),
            step: "5",
            value: String(currentVol),
            className: "anki-volume-slider",
            "aria-label": volMax === 200 ? "Volumen del reproductor (0 a 200 %)" : "Volumen de la voz (0 a 100 %)",
          });
          slider.addEventListener("input", () => {
            const updated = setListeningVolume(volKind, slider.value);
            volBtn.setAttribute("aria-label", `Volumen ${updated}%`);
          });
          slider.addEventListener("keydown", (e) => {
            if (e && e.key === "Escape") {
              if (typeof e.preventDefault === "function") e.preventDefault();
              state.volumeOpen = false;
              render();
              rootEl.querySelector?.("#anki-volume-toggle")?.focus?.();
            }
          });
          const muteBtn = el("button", {
            type: "button",
            className: "anki-btn anki-volume-mute-btn",
            "aria-label": currentVol === 0 ? "Restaurar volumen a 100%" : "Silenciar",
            textContent: currentVol === 0 ? "100%" : "0%",
          });
          muteBtn.addEventListener("click", () => {
            const target = currentVol === 0 ? 100 : 0;
            setListeningVolume(volKind, target);
            render();
            rootEl.querySelector?.("#anki-volume-slider")?.focus?.();
          });
          volPopover = el("div", {
            id: "anki-volume-popover",
            className: "anki-volume-popover",
            role: "region",
            "aria-label": "Control de volumen",
          }, [
            el("span", { className: "anki-volume-label", textContent: volMax === 200 ? "Volumen (hasta 200%)" : "Volumen de voz" }),
            slider,
            el("span", { className: "anki-volume-readout", textContent: `${currentVol}%` }),
            muteBtn,
          ]);
        }

        const playback = state.listening.playback || { percent: 0, seconds: 0, duration: 0, active: false, estimated: !audioEl };
        const canSeek = Boolean(audioEl) && Number.isFinite(playback.duration) && playback.duration > 0;
        const pct = Math.max(0, Math.min(100, Number(playback.percent) || 0));
        const timeLabel = canSeek
          ? `${listeningTime(playback.seconds)} / ${listeningTime(playback.duration)}`
          : listeningTime(playback.seconds);

        const trackChildren = [
          el("div", { className: "anki-track-rail" }, [
            el("div", { className: "anki-track-fill", style: `width: ${pct}%` }),
            el("span", { className: "anki-track-dot", style: `left: ${pct}%` }),
          ]),
          // Mantiene <progress> accesible para lectores y compatibilidad con pruebas existentes
          el("progress", { className: "anki-dictation-meter sr-only", max: "100", value: String(pct), "aria-label": "Progreso de reproducción" }),
        ];
        if (canSeek) {
          const seekEl = el("input", {
            type: "range",
            className: "anki-track-seek",
            min: "0",
            max: String(playback.duration),
            step: "0.05",
            value: String(Math.min(playback.duration, Math.max(0, Number(playback.seconds) || 0))),
            "aria-label": "Posición de reproducción",
          });
          seekEl.addEventListener("input", () => {
            const targetSec = Number(seekEl.value) || 0;
            try { audioEl.currentTime = targetSec; } catch {}
            updateListeningPlayback({
              percent: playback.duration > 0 ? (targetSec / playback.duration) * 100 : 0,
              seconds: targetSec,
              duration: playback.duration,
              active: !audioEl.paused && !audioEl.ended,
              estimated: false,
            });
          });
          trackChildren.push(seekEl);
        }

        const player = el("div", {
          className: `anki-dictation-player${canSeek ? " is-seekable" : " is-estimated"}`,
          "data-playing": String(Boolean(playback.active)),
        }, [
          el("div", { className: "anki-track-wrap" }, trackChildren),
          el("div", { className: "anki-track-meta" }, [
            el("span", { className: "anki-dictation-time", textContent: timeLabel }),
            !canSeek && !audioEl
              ? el("span", { className: "anki-estimated-label", textContent: "Avance estimado" })
              : null,
          ]),
        ]);
        stageChildren.push(
          el("p", {
            className: "anki-subtitle anki-dictation-instruction",
            textContent: isComprehension
              ? "Escucha el audio y elige la respuesta correcta:"
              : "Escucha el audio y escribe exactamente lo que oyes:",
          }),
          el("div", { className: "anki-dictation-panel" }, [
            controlsRow,
            volPopover,
            player,
          ])
        );
        if (audioEl) stageChildren.push(audioEl);

        if (state.listening.audioError) {
          const retryBtn = el("button", {
            type: "button",
            id: "anki-listen-retry",
            className: "anki-btn",
            textContent: "Reintentar",
          });
          retryBtn.addEventListener("click", retryListeningAudio);
          stageChildren.push(
            el("div", { className: "anki-audio-error", role: "alert" }, [
              el("span", { textContent: browserSpeech
                ? (speechSupported ? "No se pudo reproducir la voz en inglés. Revisa las voces del navegador." : "Este navegador no ofrece síntesis de voz.")
                : "No se pudo cargar el audio de esta tarjeta." }),
              ...(!browserSpeech || speechSupported ? [retryBtn] : []),
            ])
          );
        }

        if (isComprehension) {
          stageChildren.push(el("p", { className: "anki-comp-prompt", textContent: fields.prompt || "Elige la opción correcta:" }));
          const optButtons = fields.options.map((opt) => {
            const isSel = state.selectedOptionId === opt.id;
            const isCorrectOpt = state.revealed && opt.id === fields.correctOptionId;
            const isWrongSel = state.revealed && isSel && opt.id !== fields.correctOptionId;
            const cls = [
              "anki-comp-option",
              isSel && !state.revealed ? "is-selected" : "",
              isCorrectOpt ? "is-correct" : "",
              isWrongSel ? "is-wrong" : "",
            ].filter(Boolean).join(" ");
            const prefix = isCorrectOpt ? "✓ " : (isWrongSel ? "✗ " : "");
            const optBtn = el("button", {
              type: "button",
              className: cls,
              "data-comp-option": opt.id,
              "aria-pressed": isSel ? "true" : "false",
              disabled: state.revealed,
              textContent: `${prefix}${opt.text}`,
            });
            optBtn.addEventListener("click", () => {
              if (state.revealed) return;
              state.selectedOptionId = opt.id;
              render();
            });
            return optBtn;
          });
          stageChildren.push(
            el("div", { className: "anki-comp-options", role: "group", "aria-label": "Opciones de respuesta" }, optButtons)
          );
          const compCheckBtn = el("button", {
            type: "button",
            id: "anki-listen-check",
            className: "anki-btn anki-btn-primary anki-comp-check-btn",
            disabled: state.revealed || !state.selectedOptionId,
            textContent: state.revealed ? "Comprobado" : "Comprobar respuesta",
          });
          compCheckBtn.addEventListener("click", () => {
            if (state.revealed || !state.selectedOptionId) return;
            state.revealed = true;
            const ok = state.selectedOptionId === fields.correctOptionId;
            announce(ok ? "Respuesta correcta." : "Revisa la transcripción y la explicación.");
            render();
            animateAnswerReveal();
          });
          stageChildren.push(el("div", { className: "anki-comp-actions" }, [compCheckBtn]));
        } else {
          const inputEl = el("input", {
            type: "text",
            id: "anki-listening-input",
            className: "anki-listening-input",
            value: state.listening.input,
            placeholder: "Escribe lo que escuchas...",
            autocomplete: "off",
            spellcheck: "false",
            readonly: state.revealed ? "readonly" : null,
            "aria-label": "Respuesta de escucha",
          });
          inputEl.addEventListener("input", () => {
            if (!state.revealed) state.listening.input = inputEl.value;
          });
          inputEl.addEventListener("keydown", (e) => {
            if (e && e.key === "Enter" && !state.revealed) {
              if (typeof e.preventDefault === "function") e.preventDefault();
              submitListeningAnswer(inputEl.value);
            }
          });
          const checkBtn = el("button", {
            type: "button",
            id: "anki-listen-check",
            className: "anki-btn anki-btn-primary",
            disabled: state.revealed,
            textContent: state.revealed ? "Comprobado" : "Comprobar",
          });
          checkBtn.addEventListener("click", () => {
            if (!state.revealed) submitListeningAnswer(inputEl.value);
          });
          stageChildren.push(el("div", { className: "anki-listening-form" }, [inputEl, checkBtn]));
          if (!state.revealed) {
            stageChildren.push(
              el("p", { className: "anki-kbd-hint anki-dictation-hints" }, [
                "Atajos: ", el("kbd", { className: "anki-kbd", textContent: "Espacio" }), " para reproducir · ",
                el("kbd", { className: "anki-kbd", textContent: "Enter" }), " para comprobar.",
              ])
            );
          }
        }
      } else {
        const topicInfo = topicInfoForCard;
        if (topicInfo && topicInfo.sceneUrl && topicInfo.item?.mode !== "context") {
          stageChildren.push(createSceneFigure(topicInfo));
          stageChildren.push(el("p", {
            className: "anki-visual-prompt",
            textContent: "¿Cómo se dice en inglés lo señalado?",
          }));
        } else {
          if (topicInfo && topicInfo.sceneUrl) {
            stageChildren.push(createSceneFigure(topicInfo));
          }
          if (isProduceCard) {
            stageChildren.push(
              el("p", { className: "anki-produce-label", textContent: "Completa o produce la expresión" }),
              el("p", { className: "anki-produce-prompt", textContent: fields.prompt })
            );
            const pInput = el("input", {
              type: "text",
              id: "anki-produce-input",
              className: "anki-listening-input anki-produce-input",
              value: state.produceInput,
              placeholder: "Escribe tu respuesta en inglés…",
              autocomplete: "off",
              spellcheck: "false",
              readonly: state.revealed ? "readonly" : null,
              "aria-label": "Tu respuesta en inglés",
            });
            pInput.addEventListener("input", () => {
              if (!state.revealed) state.produceInput = pInput.value;
            });
            const checkProduce = () => {
              const val = String(pInput.value || "").trim().toLowerCase().replace(/\s+/g, " ");
              const valids = [card.front, ...(Array.isArray(fields.acceptedAnswers) ? fields.acceptedAnswers : [])]
                .map((s) => String(s || "").trim().toLowerCase().replace(/\s+/g, " "))
                .filter(Boolean);
              state.produceChecked = val ? valids.includes(val) : null;
              revealAnswer();
            };
            pInput.addEventListener("keydown", (e) => {
              if (e && e.key === "Enter" && !state.revealed) {
                if (typeof e.preventDefault === "function") e.preventDefault();
                checkProduce();
              }
            });
            const pCheckBtn = el("button", {
              type: "button",
              id: "anki-produce-check",
              className: "anki-btn anki-btn-primary",
              disabled: state.revealed,
              textContent: state.revealed ? "Comprobado" : "Comprobar",
            });
            pCheckBtn.addEventListener("click", () => {
              if (!state.revealed) checkProduce();
            });
            stageChildren.push(el("div", { className: "anki-listening-form anki-produce-form" }, [pInput, pCheckBtn]));
          } else {
            const frontNode = renderSafeRichContent(doc, win, card.front, state.activeCardMediaUrls, "anki-card-front");
            stageChildren.push(el("div", { className: "anki-card-prompt" }, [
              frontNode,
              ...(fields.ipa ? [el("p", { className: "anki-ipa", textContent: fields.ipa })] : []),
            ]));
          }
          if (!isProduceCard && !card.audioRef && win.speechSynthesis && win.SpeechSynthesisUtterance && String(card.front || "").trim()) {
            const listen = el("button", { type: "button", className: "anki-btn anki-pronounce", textContent: "Escuchar" });
            listen.addEventListener("click", () => {
              const utterance = new win.SpeechSynthesisUtterance(String(card.front || "").trim());
              const resolved = resolvePronunciationVariant("auto", win.speechSynthesis.getVoices?.() || [], "en-US");
              utterance.lang = resolved.actualLang;
              if (resolved.voice) utterance.voice = resolved.voice;
              win.speechSynthesis.cancel();
              win.speechSynthesis.speak(utterance);
            });
            meta.appendChild(listen);
          }
          if (card.audioRef && state.activeCardMediaUrls.has(card.audioRef)) {
            const audioEl = el("audio", {
              controls: "controls",
              preload: "none",
              src: state.activeCardMediaUrls.get(card.audioRef),
              "aria-label": "Audio de tarjeta",
            });
            stageChildren.push(el("div", { className: "anki-card-media" }, [audioEl]));
          }
        }
      }

      if (!state.revealed) {
        if (!isListening && !isProduceCard) {
          const revealBtn = el("button", {
            type: "button",
            className: "anki-btn anki-btn-primary",
            id: "anki-reveal-btn",
            textContent: "Mostrar respuesta",
          });
          revealBtn.addEventListener("click", revealAnswer);
          stageChildren.push(
            el("div", { className: "anki-reveal-row" }, [revealBtn]),
            el("p", { className: "anki-kbd-hint" }, [
              "Atajo: pulsa ",
              el("span", { className: "anki-kbd", textContent: "Espacio" }),
              " para mostrar la respuesta.",
            ])
          );
        }
      } else {
        const previews = scheduler.previewRatings(reviewState, now);
        const suggestedNum =
          isListening && state.listening.result && state.listening.result.suggestion
            ? state.listening.result.suggestion.rating
            : null;
        const grid = el("div", { className: "anki-ratings-grid" });
        for (const p of previews) {
          const isSuggested = suggestedNum === p.rating;
          const btnChildren = [
            el("span", { className: "anki-rate-label", textContent: `${p.rating}. ${p.label}` }),
            el("span", { className: "anki-rate-interval", textContent: p.intervalLabel }),
          ];
          if (isSuggested) {
            btnChildren.push(el("span", { className: "anki-suggest-badge", textContent: "Sugerida" }));
          }
          const rBtn = el(
            "button",
            {
              type: "button",
              className: `anki-rate-btn anki-rate-${p.key}${isSuggested ? " anki-rate-suggested" : ""}`,
              "data-rate": String(p.rating),
              disabled: state.busy,
            },
            btnChildren
          );
          rBtn.addEventListener("click", () => submitRating(p.rating));
          grid.appendChild(rBtn);
        }

        const answerNodes = [el("hr", { className: "anki-card-divider" })];
        if (isListening && isComprehension) {
          const ok = state.selectedOptionId === fields.correctOptionId;
          answerNodes.push(
            el("p", {
              className: `anki-comp-feedback ${ok ? "is-ok" : "is-wrong"}`,
              role: "status",
              textContent: ok ? "✓ Correcto" : "✗ Revisa la pista en la transcripción",
            })
          );
          answerNodes.push(
            el("div", { className: "anki-transcript-box" }, [
              el("span", { className: "anki-meaning-label", textContent: "Transcripción" }),
              el("p", { className: "anki-transcript-text", textContent: fields.target || card.back }),
            ])
          );
          if (fields.answerExplanation) {
            answerNodes.push(el("p", { className: "anki-usage-note", textContent: fields.answerExplanation }));
          }
          if (fields.translationEs) {
            const trKey = `${card.id}:listen-tr`;
            const trOpen = state.openTranslations.has(trKey);
            const trBtn = el("button", {
              type: "button",
              className: `anki-btn anki-listen-tr-btn${trOpen ? " is-open" : ""}`,
              "data-toggle-translation": "listen-tr",
              "aria-expanded": trOpen ? "true" : "false",
              textContent: trOpen ? "Ocultar traducción" : "Ver traducción",
            });
            trBtn.addEventListener("click", () => {
              if (state.openTranslations.has(trKey)) state.openTranslations.delete(trKey);
              else state.openTranslations.add(trKey);
              render();
              rootEl.querySelector?.('[data-toggle-translation="listen-tr"]')?.focus?.();
            });
            answerNodes.push(trBtn);
            if (trOpen) {
              answerNodes.push(el("p", { className: "anki-translation-es", textContent: fields.translationEs }));
            }
          }
        } else if (isListening && state.listening.result) {
          const diffEls = state.listening.result.diff.map((tok) => {
            if (tok.status === "equal") {
              return el("span", { className: "anki-diff-token anki-diff-equal", textContent: tok.text });
            }
            if (tok.status === "missing") {
              return el("del", {
                className: "anki-diff-token anki-diff-missing",
                "aria-label": `Faltó: ${tok.text}`,
                textContent: `− ${tok.text}`,
              });
            }
            return el("ins", {
              className: "anki-diff-token anki-diff-extra",
              "aria-label": `Sobra: ${tok.text}`,
              textContent: `+ ${tok.text}`,
            });
          });
          if (diffEls.length > 0) {
            answerNodes.push(el("div", { className: "anki-diff-box", "aria-label": "Diferencias palabra por palabra" }, diffEls));
          }
          answerNodes.push(
            el("p", {
              className: "anki-card-back",
              textContent: state.listening.result.matchedTarget || card.back,
            })
          );
          if (fields.translationEs) {
            const trKey = `${card.id}:listen-tr`;
            const trOpen = state.openTranslations.has(trKey);
            const trBtn = el("button", {
              type: "button",
              className: `anki-btn anki-listen-tr-btn${trOpen ? " is-open" : ""}`,
              "data-toggle-translation": "listen-tr",
              "aria-expanded": trOpen ? "true" : "false",
              textContent: trOpen ? "Ocultar traducción" : "Ver traducción",
            });
            trBtn.addEventListener("click", () => {
              if (state.openTranslations.has(trKey)) state.openTranslations.delete(trKey);
              else state.openTranslations.add(trKey);
              render();
              rootEl.querySelector?.('[data-toggle-translation="listen-tr"]')?.focus?.();
            });
            answerNodes.push(trBtn);
            if (trOpen) {
              answerNodes.push(el("p", { className: "anki-translation-es", textContent: fields.translationEs }));
            }
          } else if (note && note.fields && note.fields.translation) {
            answerNodes.push(el("p", { className: "anki-card-example", textContent: note.fields.translation }));
          }
        } else {
          if (isProduceCard && state.produceChecked !== null) {
            answerNodes.push(
              el("p", {
                className: `anki-comp-feedback ${state.produceChecked ? "is-ok" : "is-wrong"}`,
                role: "status",
                textContent: state.produceChecked ? "✓ Coincide con una respuesta válida" : "✗ Compara tu respuesta con las opciones aceptadas",
              })
            );
          }
          if (isVisualPrompt || isProduceCard) {
            const revealedWord = renderSafeRichContent(doc, win, card.front, state.activeCardMediaUrls, "anki-card-front anki-visual-word");
            const wordRowChildren = [revealedWord];
            if (!card.audioRef && win.speechSynthesis && win.SpeechSynthesisUtterance && revealedWord.textContent.trim()) {
              const listen = el("button", { type: "button", className: "anki-btn anki-pronounce", textContent: "Escuchar" });
              listen.addEventListener("click", () => {
                const utterance = new win.SpeechSynthesisUtterance(revealedWord.textContent.trim());
                const resolved = resolvePronunciationVariant("auto", win.speechSynthesis.getVoices?.() || [], "en-US");
                utterance.lang = resolved.actualLang;
                if (resolved.voice) utterance.voice = resolved.voice;
                win.speechSynthesis.cancel();
                win.speechSynthesis.speak(utterance);
              });
              wordRowChildren.push(listen);
            }
            answerNodes.push(el("div", { className: "anki-visual-reveal-head" }, wordRowChildren));
            if (fields.ipa) answerNodes.push(el("p", { className: "anki-ipa", textContent: fields.ipa }));
            if (isProduceCard && Array.isArray(fields.acceptedAnswers) && fields.acceptedAnswers.length > 1) {
              answerNodes.push(el("p", {
                className: "anki-variants-note",
                textContent: `Variantes válidas: ${fields.acceptedAnswers.join(" · ")}`,
              }));
            }
          }
          answerNodes.push(el("div", { className: "anki-meaning" }, [
            el("span", { className: "anki-meaning-label", textContent: fields.exampleSentence || (Array.isArray(fields.examples) && fields.examples.length) ? "Significado" : "Respuesta" }),
            renderSafeRichContent(doc, win, card.back, state.activeCardMediaUrls, "anki-card-back"),
          ]));
          if (fields.usageNote) {
            answerNodes.push(el("p", { className: "anki-usage-note", textContent: fields.usageNote }));
          }
        }
        if (Array.isArray(fields.tags) && fields.tags.length > 0) {
          answerNodes.push(
            el("div", { className: "anki-func-tags", "aria-label": "Funciones comunicativas" },
              fields.tags.map((tag) => el("span", { className: "anki-func-tag", textContent: tag }))
            )
          );
        }

        if (!isListening) {
          const exampleEntries = extractExampleEntries(fields);
          const baseTerms = [String(card.front || "").trim()].filter(Boolean);
          if (exampleEntries.length > 0) {
            const exList = el("div", { className: "anki-examples-list" });
            exampleEntries.forEach((entry, idx) => {
              const key = `${card.id}:${idx}`;
              const isOpen = state.openTranslations.has(key);
              const matchTerms = entry.matchForms && entry.matchForms.length > 0
                ? [...entry.matchForms, ...baseTerms]
                : baseTerms;
              const enP = el("p", { className: "anki-card-example anki-example-en" });
              appendHighlightedText(doc, enP, entry.en, matchTerms);

              const rowChildren = [enP];
              const boxId = `anki-tr-${idx}`;
              if (entry.es) {
                const trBtn = el("button", {
                  type: "button",
                  className: `anki-translate-btn${isOpen ? " is-open" : ""}`,
                  "data-toggle-translation": String(idx),
                  "aria-label": isOpen ? "Ocultar traducción de la frase" : "Mostrar traducción de la frase",
                  "aria-expanded": isOpen ? "true" : "false",
                  "aria-controls": boxId,
                  title: isOpen ? "Ocultar traducción" : "Mostrar traducción de la frase",
                }, [createIcon(doc, "translate", "anki-translate-icon")]);
                trBtn.addEventListener("click", () => {
                  if (state.openTranslations.has(key)) state.openTranslations.delete(key);
                  else state.openTranslations.add(key);
                  render();
                  rootEl.querySelector?.(`[data-toggle-translation="${idx}"]`)?.focus?.();
                });
                rowChildren.push(trBtn);
              }

              const itemChildren = [el("div", { className: "anki-example-row" }, rowChildren)];
              if (entry.es && isOpen) {
                const esP = el("p", { className: "anki-translation-es" });
                appendHighlightedText(doc, esP, entry.es, entry.equivalentEs ? [entry.equivalentEs] : []);
                const boxChildren = [esP];
                if (entry.note) {
                  boxChildren.push(el("p", { className: "anki-translation-note", textContent: entry.note }));
                }
                itemChildren.push(
                  el("div", { id: boxId, className: "anki-translation-box", role: "region", "aria-label": "Traducción de la frase" }, boxChildren)
                );
              }
              exList.appendChild(el("div", { className: "anki-example-item" }, itemChildren));
            });
            answerNodes.push(exList);
          }
          if (collocation) {
            answerNodes.push(el("p", { className: "anki-card-collocations", textContent: "Colocaciones: " + collocation }));
          }
        } else if (!isComprehension && example) {
          answerNodes.push(el("p", { className: "anki-card-example", textContent: example }));
        }
        stageChildren.push(
          el("div", { className: "anki-card-answer" }, answerNodes),
          grid,
          el("p", { className: "anki-kbd-hint" }, [
            "Atajos: ",
            el("span", { className: "anki-kbd", textContent: "1" }),
            "–",
            el("span", { className: "anki-kbd", textContent: "4" }),
            " para calificar.",
          ])
        );
      }

      const stage = el("section", { className: isListening ? "anki-card-stage anki-dictation" : "anki-card-stage", "aria-label": "Tarjeta en estudio" }, stageChildren);
      if (!isListening && !state.revealed) bindCardSwipe(stage, revealAnswer);
      const progress = el("div", { className: "anki-study-progress" }, [
        el("progress", { max: String(total), value: String(reviewed), "aria-label": "Tarjetas repasadas" }),
        el("span", { textContent: reviewed + " / " + total + " tarjetas" }),
      ]);
      return [el("div", { className: isListening ? "anki-study anki-study-listening" : "anki-study anki-study-vocab" }, [
        topBar, progress, el("div", { className: "anki-card-stack" }, [stage]),
      ])];
    }

    function renderSummaryView() {
      const detail = state.deckDetails.get(state.activeDeckId);
      const sess = state.activeSession;
      const returnToTopics = sess && sess.returnView === "topics";
      const counts = detail ? getActiveCounts(detail) : { newRemainingToday: 0, reviewRemainingToday: 0 };
      const summaryHeading = sess && sess.topicId
        ? `${sess.modeLabel} · ${sess.routeLabel}`
        : (detail ? detail.deck.title : "");
      const backBtn = el("button", {
        type: "button",
        className: "anki-btn anki-btn-primary",
        id: "anki-summary-back",
        textContent: returnToTopics ? "Volver a temas" : "Volver a mazos",
      });
      backBtn.addEventListener("click", backFromStudy);

      const undoBtn = el("button", {
        type: "button",
        className: "anki-btn",
        id: "anki-undo-btn",
        disabled: state.undoStack.length === 0 || state.busy,
        textContent: "Deshacer última respuesta",
      });
      undoBtn.addEventListener("click", undoLast);

      const card = el("section", { className: "anki-summary-card", "aria-label": "Resumen de la sesión" }, [
        el("h2", {
          className: "anki-title",
          textContent: `Sesión al día · ${summaryHeading}`,
        }),
        el("p", {
          className: "anki-subtitle",
          textContent:
            state.sessionStats.reviewed > 0
              ? `Completaste ${state.sessionStats.reviewed} repaso(s) en esta sesión.`
              : "No quedan tarjetas pendientes dentro de tu límite diario.",
        }),
        el("div", { className: "anki-summary-grid" }, [
          el("div", { className: "anki-stat-box" }, [
            el("strong", { textContent: String(state.sessionStats.ratings[1] || 0) }),
            "Otra vez",
          ]),
          el("div", { className: "anki-stat-box" }, [
            el("strong", { textContent: String(state.sessionStats.ratings[2] || 0) }),
            "Difícil",
          ]),
          el("div", { className: "anki-stat-box" }, [
            el("strong", { textContent: String(state.sessionStats.ratings[3] || 0) }),
            "Bien",
          ]),
          el("div", { className: "anki-stat-box" }, [
            el("strong", { textContent: String(state.sessionStats.ratings[4] || 0) }),
            "Fácil",
          ]),
        ]),
        el("p", {
          className: "anki-subtitle",
          textContent: `Cupo restante hoy: ${counts.newRemainingToday} nuevas · ${counts.reviewRemainingToday} repasos.`,
        }),
        el("div", { className: "anki-session-meta" }, [backBtn, undoBtn]),
      ]);

      return [card];
    }

    function render() {
      if (signal?.aborted) return;
      const children = [];
      if (state.errorMsg) {
        children.push(el("div", { className: "anki-alert", role: "alert", textContent: state.errorMsg }));
      }
      if (state.view === "study" && state.currentPick) {
        children.push(...renderStudyView());
      } else if (state.view === "summary") {
        children.push(...renderSummaryView());
      } else if (state.view === "topics") {
        children.push(...renderTopicsView());
      } else {
        children.push(...renderDecksView());
      }
      rootEl.replaceChildren(...children);
    }

    function handleKeyDown(e) {
      if (!e || isEditableTarget(e.target)) return;
      if ((e.ctrlKey || e.metaKey) && String(e.key).toLowerCase() === "z") {
        if (state.undoStack.length > 0 && (state.view === "study" || state.view === "summary")) {
          if (typeof e.preventDefault === "function") e.preventDefault();
          undoLast();
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (state.view !== "study" || !state.currentPick) return;

      if ((e.code === "Space" || e.key === " ") && !state.revealed) {
        if (e.target?.closest?.("button, a, select, summary")) return;
        if (typeof e.preventDefault === "function") e.preventDefault();
        if (state.currentPick.card.kind === "listening") {
          if (!rootEl.querySelector?.("#anki-listen-play")?.disabled) playListeningAudio();
        } else revealAnswer();
        return;
      }
      if (state.revealed && ["1", "2", "3", "4"].includes(String(e.key))) {
        if (typeof e.preventDefault === "function") e.preventDefault();
        submitRating(Number(e.key));
      }
    }

    state.db = await ankiDB.openDatabase({ dbName, indexedDB: idbImpl });
    try {
      if (!signal?.aborted) await loadPersistentState();
    } catch (error) {
      state.db.close();
      throw error;
    }
    if (!signal?.aborted) {
      doc.addEventListener("keydown", handleKeyDown);
      render();
    }

    return {
      state,
      render,
      startStudy,
      openDeckTopics,
      toggleA1InlinePanel,
      startTopicStudy,
      backFromStudy,
      revealAnswer,
      submitRating,
      undoLast,
      backToDecks,
      saveLimits,
      startApkgImport,
      confirmApkgImport,
      exportFullBackup,
      importFullBackupText,
      confirmDeleteDeck,
      cancelApkgImport,
      submitListeningAnswer,
      setListeningVolume,
      toggleSlowRate,
      retryListeningAudio,
      playListeningAudio,
      handleKeyDown,
      destroy() {
        stopListeningSpeech();
        stopActiveAudioEl();
        revokeActiveMediaUrls();
        win?.removeEventListener?.("pagehide", stopListeningSpeech);
        doc.removeEventListener("keydown", handleKeyDown);
        if (state.db) state.db.close();
      },
    };
  }

  return {
    DEMO_DECK_ID,
    DEMO_CARDS_DATA,
    buildDemoDeckPayload,
    resolvePronunciationVariant,
    isEditableTarget,
    mount,
  };
});
