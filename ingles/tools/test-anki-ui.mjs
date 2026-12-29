#!/usr/bin/env node
/**
 * Pruebas unitarias y de flujo de pantalla para ingles/js/anki-ui.js (Fase 3):
 * - Mazo de prueba de 10 tarjetas y lista de mazos (nuevas, en aprendizaje, por repasar)
 * - Sesión de estudio, atajos Espacio / 1-4 (bloqueados al escribir en input/textarea/contenteditable)
 * - Deshacer y resumen de sesión
 * - Persistencia tras recarga simulada sin perder avance ni errores de consola
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ankiDB = require("../js/anki-db.js");
const ankiUI = require("../js/anki-ui.js");

function createMemoryIndexedDB() {
  const databases = new Map();
  function cloneVal(v) {
    if (v === null || v === undefined || typeof v !== "object") return v;
    if (v instanceof Uint8Array) return new Uint8Array(v);
    if (Array.isArray(v)) return v.map(cloneVal);
    const out = {};
    for (const k of Object.keys(v)) out[k] = cloneVal(v[k]);
    return out;
  }
  function makeDOMStringList(arr) {
    const list = [...arr];
    list.contains = (name) => list.includes(name);
    return list;
  }
  function keyMatches(row, keyPath, target) {
    if (Array.isArray(keyPath)) {
      const rowKey = keyPath.map((k) => row[k]);
      return Array.isArray(target) && rowKey.length === target.length && rowKey.every((v, i) => v === target[i]);
    }
    return row[keyPath] === target;
  }
  function makeRequest(execFn) {
    const req = { result: undefined, error: null, onsuccess: null, onerror: null };
    queueMicrotask(() => {
      try {
        req.result = execFn();
        if (typeof req.onsuccess === "function") req.onsuccess({ target: req });
      } catch (err) {
        req.error = err;
        if (typeof req.onerror === "function") req.onerror({ target: req });
      }
    });
    return req;
  }
  return {
    open(name, version = 1) {
      const req = { result: null, error: null, transaction: null, onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null };
      queueMicrotask(() => {
        let state = databases.get(name);
        const oldVersion = state ? state.version : 0;
        if (!state) {
          state = { version: 0, stores: new Map() };
          databases.set(name, state);
        }
        const dbHandle = {
          name,
          get version() { return state.version; },
          get objectStoreNames() { return makeDOMStringList([...state.stores.keys()]); },
          createObjectStore(storeName, opts = {}) {
            const st = { name: storeName, keyPath: opts.keyPath || "id", indexes: new Map(), rows: new Map() };
            state.stores.set(storeName, st);
            return makeStoreHandle(st, null, null);
          },
          transaction(storeList, mode = "readonly") {
            const names = Array.isArray(storeList) ? storeList : [storeList];
            let aborted = false;
            let completed = false;
            let pending = 0;
            const tx = {
              mode,
              error: null,
              oncomplete: null,
              onabort: null,
              onerror: null,
              objectStore(sn) {
                return makeStoreHandle(state.stores.get(sn), tx, () => {
                  pending += 1;
                  return () => {
                    pending -= 1;
                    if (pending === 0 && !completed && !aborted) {
                      setTimeout(() => {
                        if (!aborted && !completed && pending === 0) {
                          completed = true;
                          if (typeof tx.oncomplete === "function") tx.oncomplete();
                        }
                      }, 0);
                    }
                  };
                });
              },
              abort() { aborted = true; },
            };
            setTimeout(() => {
              if (!aborted && !completed && pending === 0) {
                completed = true;
                if (typeof tx.oncomplete === "function") tx.oncomplete();
              }
            }, 0);
            return tx;
          },
          close() {},
        };
        function makeStoreHandle(st, tx, trackPending) {
          return {
            get indexNames() { return makeDOMStringList([...st.indexes.keys()]); },
            createIndex(idxName, keyPath, opts = {}) {
              st.indexes.set(idxName, { name: idxName, keyPath, unique: Boolean(opts.unique) });
              return { name: idxName, keyPath };
            },
            index(idxName) {
              const idx = st.indexes.get(idxName);
              return {
                getAll(key) {
                  const done = trackPending ? trackPending() : () => {};
                  return makeRequest(() => {
                    const out = [];
                    for (const row of st.rows.values()) {
                      if (key === undefined || keyMatches(row, idx.keyPath, key)) out.push(cloneVal(row));
                    }
                    done();
                    return out;
                  });
                },
              };
            },
            get(key) {
              const done = trackPending ? trackPending() : () => {};
              return makeRequest(() => {
                const r = st.rows.has(key) ? cloneVal(st.rows.get(key)) : undefined;
                done();
                return r;
              });
            },
            getAll() {
              const done = trackPending ? trackPending() : () => {};
              return makeRequest(() => {
                const r = [...st.rows.values()].map(cloneVal);
                done();
                return r;
              });
            },
            put(val) {
              const done = trackPending ? trackPending() : () => {};
              return makeRequest(() => {
                const key = val[st.keyPath];
                st.rows.set(key, cloneVal(val));
                done();
                return key;
              });
            },
            delete(key) {
              const done = trackPending ? trackPending() : () => {};
              return makeRequest(() => {
                st.rows.delete(key);
                done();
                return undefined;
              });
            },
          };
        }
        if (version > oldVersion) {
          state.version = version;
          req.result = dbHandle;
          req.transaction = { objectStore: (sn) => makeStoreHandle(state.stores.get(sn), null, null) };
          if (typeof req.onupgradeneeded === "function") req.onupgradeneeded({ oldVersion, newVersion: version, target: req });
        } else {
          req.result = dbHandle;
        }
        if (typeof req.onsuccess === "function") req.onsuccess({ target: req });
      });
      return req;
    },
  };
}

function createMockDocument() {
  const listeners = new Map();
  const byId = new Map();

  function makeNode(tagName) {
    const node = {
      tagName: String(tagName).toUpperCase(),
      className: "",
      id: "",
      dataset: {},
      attributes: {},
      children: [],
      textContent: "",
      value: "",
      disabled: false,
      listeners: new Map(),
      setAttribute(k, v) {
        this.attributes[k] = String(v);
        if (k === "id") {
          this.id = String(v);
          byId.set(this.id, this);
        }
      },
      getAttribute(k) { return this.attributes[k] ?? null; },
      appendChild(ch) { this.children.push(ch); return ch; },
      replaceChildren(...nodes) { this.children = [...nodes]; },
      addEventListener(ev, fn) {
        if (!this.listeners.has(ev)) this.listeners.set(ev, []);
        this.listeners.get(ev).push(fn);
      },
      click() {
        for (const fn of this.listeners.get("click") || []) fn({ target: this });
      },
      findAll(pred) {
        const out = [];
        function walk(n) {
          if (pred(n)) out.push(n);
          for (const c of n.children || []) walk(c);
        }
        walk(this);
        return out;
      },
    };
    return node;
  }

  const rootEl = makeNode("main");
  rootEl.setAttribute("id", "anki-app");
  const liveEl = makeNode("div");
  liveEl.setAttribute("id", "anki-live");
  const themeSel = makeNode("select");
  themeSel.setAttribute("id", "anki-theme");
  themeSel.value = "paper";

  return {
    documentElement: { dataset: { theme: "paper" } },
    createElement: (tag) => makeNode(tag),
    createTextNode: (txt) => ({ tagName: "#TEXT", textContent: String(txt), children: [] }),
    getElementById: (id) => byId.get(id) || null,
    addEventListener(ev, fn) {
      if (!listeners.has(ev)) listeners.set(ev, []);
      listeners.get(ev).push(fn);
    },
    removeEventListener(ev, fn) {
      if (!listeners.has(ev)) return;
      listeners.set(ev, listeners.get(ev).filter((x) => x !== fn));
    },
    dispatchKey(ev) {
      for (const fn of listeners.get("keydown") || []) fn(ev);
    },
  };
}

async function run() {
  console.log("=== TESTS ANKI-UI (FASE 3 · PANTALLA DE ESTUDIO) ===");
  const idb = createMemoryIndexedDB();
  const T0 = Date.UTC(2026, 11, 14, 15, 0, 0);
  let themeMem = "paper";
  const mockStorage = {
    getTheme: () => themeMem,
    setTheme: (t) => { themeMem = t; },
  };

  const TEST_DECK_ID = "deck:test-a1-vocab";
  function buildTestDeckPayload() {
    const deck = {
      id: TEST_DECK_ID,
      title: "Vocabulario A1 de prueba",
      description: "Mazo oficial simulado para pruebas de interfaz.",
      level: "A1",
      source: "builtin",
      author: "LibroInteractivo",
      license: "CC BY 4.0",
      version: 1,
    };
    const notes = ankiUI.DEMO_CARDS_DATA.map((item) => ({
      guid: item.guid,
      modelType: "basic",
      fields: { front: item.front, back: item.back, example: item.example },
    }));
    const cards = ankiUI.DEMO_CARDS_DATA.map((item) => {
      const noteId = ankiDB.makeNoteId(TEST_DECK_ID, item.guid);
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

  // 0. Primer arranque vacío: NO crea deck:demo-a1-10
  const doc0 = createMockDocument();
  const app0 = await ankiUI.mount({
    document: doc0,
    window: { addEventListener() {} },
    indexedDB: idb,
    storage: mockStorage,
    nowFn: () => T0,
    dbName: "test_anki_ui",
  });
  assert.equal(app0.state.decks.length, 0, "Un perfil nuevo no debe crear el piloto demo-a1-10");
  assert.equal(app0.state.deckDetails.has(ankiUI.DEMO_DECK_ID), false);
  app0.destroy();
  console.log("  ✅ Perfil nuevo no crea el mazo piloto deck:demo-a1-10");

  // Sembrar un mazo oficial de prueba + el piloto histórico en IndexedDB
  const seedDb = await ankiDB.openDatabase({ dbName: "test_anki_ui", indexedDB: idb });
  await seedDb.upsertDeckContent(buildTestDeckPayload(), T0);
  await seedDb.upsertDeckContent(ankiUI.buildDemoDeckPayload(), T0);
  seedDb.close();

  // 1. Arranque con piloto histórico + mazo válido: excluye el piloto de la vista y totales
  const doc1 = createMockDocument();
  const app1 = await ankiUI.mount({
    document: doc1,
    window: { addEventListener() {} },
    indexedDB: idb,
    storage: mockStorage,
    nowFn: () => T0,
    dbName: "test_anki_ui",
  });

  assert.equal(app1.state.view, "decks");
  assert.equal(app1.state.decks.length, 1, "El piloto debe quedar excluido del catálogo visible");
  assert.equal(app1.state.decks[0].id, TEST_DECK_ID);
  assert.equal(app1.state.deckDetails.has(ankiUI.DEMO_DECK_ID), false);
  assert.equal(app1.state.storageStats.deckCount, 1);
  assert.equal(app1.state.storageStats.cardCount, 10);
  const deckDetail = app1.state.deckDetails.get(TEST_DECK_ID);
  assert.equal(deckDetail.cards.length, 10);
  assert.equal(deckDetail.counts.newAvailable, 10);
  assert.equal(deckDetail.counts.learningDue, 0);
  assert.equal(deckDetail.counts.reviewAvailable, 0);
  console.log("  ✅ Piloto histórico excluido de catálogo/totales; mazo válido visible (10/0/0)");

  // Verificar que los datos históricos del piloto siguen intactos en IndexedDB
  const checkDb = await ankiDB.openDatabase({ dbName: "test_anki_ui", indexedDB: idb });
  const rawDecks = await checkDb.listDecks();
  assert.ok(rawDecks.some((d) => d.id === ankiUI.DEMO_DECK_ID), "Los datos históricos del piloto deben conservarse en IndexedDB");
  checkDb.close();

  // 2. Iniciar estudio y probar atajos de teclado (bloqueados en input/textarea/contenteditable)
  app1.startStudy(TEST_DECK_ID);
  assert.equal(app1.state.view, "study");
  assert.equal(app1.state.revealed, false);

  // Espacio dentro de input/textarea/contenteditable NO revela
  doc1.dispatchKey({ code: "Space", key: " ", target: { tagName: "INPUT" }, preventDefault() {} });
  doc1.dispatchKey({ code: "Space", key: " ", target: { tagName: "TEXTAREA" }, preventDefault() {} });
  doc1.dispatchKey({ code: "Space", key: " ", target: { tagName: "DIV", isContentEditable: true }, preventDefault() {} });
  assert.equal(app1.state.revealed, false);

  // Espacio fuera de campos editables SÍ revela
  let prevented = false;
  doc1.dispatchKey({ code: "Space", key: " ", target: { tagName: "BODY" }, preventDefault() { prevented = true; } });
  assert.equal(app1.state.revealed, true);
  assert.equal(prevented, true);

  // Teclas 1-4 dentro de input NO califican
  doc1.dispatchKey({ key: "4", target: { tagName: "INPUT" }, preventDefault() {} });
  assert.equal(app1.state.sessionStats.reviewed, 0);

  // Tecla 4 (Fácil) fuera de input califica y avanza
  doc1.dispatchKey({ key: "4", target: { tagName: "BODY" }, preventDefault() {} });
  await new Promise((r) => setTimeout(r, 20));
  assert.equal(app1.state.sessionStats.reviewed, 1);
  assert.equal(app1.state.deckDetails.get(TEST_DECK_ID).counts.newAvailable, 9);
  console.log("  ✅ Atajos Espacio y 1–4 funcionan y no se disparan dentro de campos editables");

  // 3. Deshacer última respuesta restaura contador a 10
  await app1.undoLast();
  assert.equal(app1.state.sessionStats.reviewed, 0);
  assert.equal(app1.state.deckDetails.get(TEST_DECK_ID).counts.newAvailable, 10);
  console.log("  ✅ Deshacer en sesión restaura tarjeta y contadores");

  // 4. Completar las 10 tarjetas -> vista de resumen
  for (let i = 0; i < 10; i += 1) {
    app1.revealAnswer();
    await app1.submitRating(4);
  }
  assert.equal(app1.state.view, "summary");
  assert.equal(app1.state.sessionStats.reviewed, 10);
  assert.equal(app1.state.sessionStats.ratings[4], 10);
  app1.destroy();
  console.log("  ✅ Completar las 10 tarjetas muestra resumen de sesión");

  // 5. Simular recarga de página -> progreso conservado (0 nuevas disponibles, 10 hechas hoy)
  const doc2 = createMockDocument();
  const app2 = await ankiUI.mount({
    document: doc2,
    window: { addEventListener() {} },
    indexedDB: idb,
    storage: mockStorage,
    nowFn: () => T0 + 60000,
    dbName: "test_anki_ui",
  });
  const reloadedCounts = app2.state.deckDetails.get(TEST_DECK_ID).counts;
  assert.equal(reloadedCounts.newAvailable, 0);
  assert.equal(app2.state.dailyTracker.newDone, 10);
  assert.equal(app2.state.decks.length, 1);
  app2.destroy();
  console.log("  ✅ Recarga simulada conserva todo el avance en IndexedDB");

  console.log("✅ test-anki-ui OK (todas las pruebas pasaron).");
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
