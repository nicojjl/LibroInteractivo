/* Adaptador lazy-loaded entre RedesLabView (#redes-laboratorio) y el módulo Rust/WASM.
 * Cero dependencias; mantiene el estado real de la LAN dentro de la memoria lineal de Rust.
 * Registra cada invocación real a WASM en window.__REDES_WASM_CALLS__.
 */
(function () {
  "use strict";

  const encoder = new TextEncoder();
  const decoder = new TextDecoder();

  const calls = (window.__REDES_WASM_CALLS__ = {
    loaded: false,
    backend: "none",
    schemaVersion: 0,
    wasmUrl: "",
    createDevice: 0,
    removeDevice: 0,
    moveDevice: 0,
    renameDevice: 0,
    setIpv4: 0,
    connectPorts: 0,
    disconnectLink: 0,
    getPortStatuses: 0,
    simulatePing: 0,
    getState: 0,
    reset: 0,
  });

  function writeStr(ex, str) {
    const bytes = encoder.encode(String(str ?? ""));
    const ptr = ex.redes_alloc(bytes.length || 1);
    if (bytes.length > 0) {
      new Uint8Array(ex.memory.buffer, ptr, bytes.length).set(bytes);
    }
    return { ptr, len: bytes.length };
  }

  function freeStr(ex, s) {
    if (s && s.len > 0) ex.redes_dealloc(s.ptr, s.len);
    else if (s) ex.redes_dealloc(s.ptr, 1);
  }

  function readLastJson(ex) {
    const ptr = ex.redes_last_ptr();
    const len = ex.redes_last_len();
    const view = new Uint8Array(ex.memory.buffer, ptr, len);
    return JSON.parse(decoder.decode(view));
  }

  function decorateState(raw, prevCursor = null, extraConsole = null) {
    const nodes = (raw.nodes || []).map((n) => ({
      ...n,
      interfaces: Array.isArray(n.interfaces) ? n.interfaces : [],
      staticRoutes: Array.isArray(n.staticRoutes) ? n.staticRoutes : [],
      vlan: n.vlan ?? 1,
      up: n.up !== false,
      consoleLog: extraConsole?.[n.id] || n.consoleLog || [],
    }));
    const links = (raw.links || []).map((l) => ({
      ...l,
      a: l.from,
      b: l.to,
      enabled: l.up !== false,
      status: l.up !== false ? "up" : "down",
    }));
    const simRaw = raw.simulation || {};
    const events = Array.isArray(simRaw.events) ? simRaw.events : [];
    const cursor = prevCursor !== null ? prevCursor : events.length - 1;
    const consoleHistory = {};
    if (extraConsole) {
      for (const [k, arr] of Object.entries(extraConsole)) {
        consoleHistory[k] = (arr || []).map((x) => (typeof x === "string" ? { kind: x.startsWith("> ") ? "cmd" : "out", text: x } : x));
      }
    }
    return {
      schemaVersion: raw.schemaVersion || 1,
      engine: "rust-wasm",
      rev: raw.rev || 0,
      nodes,
      links,
      consoleHistory,
      simulation: {
        sourceId: simRaw.sourceId || "",
        targetId: simRaw.targetId || "",
        reached: simRaw.reached ?? null,
        summary: simRaw.summary || "Sin simulación ejecutada.",
        events,
        cursor: Math.min(events.length - 1, Math.max(-1, cursor)),
      },
    };
  }

  function buildAdapter(ex) {
    const consoleLogs = {};

    const findNode = (state, id) => (state?.nodes || []).find((n) => n.id === id) || null;
    const portDisplayName = (node, portId) => {
      if (!node) return String(portId || "");
      const p = (node.ports || []).find((x) => x.id === portId || x.name === portId);
      return p ? p.name : String(portId || "");
    };

    const adapter = {
      isWasm: true,
      backend: "rust-wasm",
      schemaVersion: ex.redes_schema_version(),
      CABLE_TYPES: [
        { id: "auto", label: "Automático", desc: "Elige el primer puerto Ethernet libre compatible (Rust/WASM)." },
        { id: "ethernet", label: "Ethernet", desc: "Conexión explícita entre puertos Ethernet (Rust/WASM)." },
      ],
      findNode,
      findLink: (state, id) => (state?.links || []).find((l) => l.id === id) || null,
      portDisplayName,
      parseIpv4: (ip) => {
        const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(String(ip || "").trim());
        if (!m) return null;
        const nums = m.slice(1).map(Number);
        return nums.every((v) => v >= 0 && v <= 255) ? (((nums[0] << 24) | (nums[1] << 16) | (nums[2] << 8) | nums[3]) >>> 0) : null;
      },
      moveNode: (state, nodeId, x, y) => adapter.updateNode(state, nodeId, { x, y }),
      broadcastDomain: () => new Set(),
      updateLink: (state) => ({ ok: true, state }),
      runDhcpLease: (state) => ({ ok: false, state, error: "DHCP pendiente en WASM v2." }),
      effectiveLinkState: (state, link) => ({
        status: link?.up !== false ? "up" : "down",
        up: link?.up !== false,
        reason: link?.up !== false ? "Enlace activo (Rust/WASM)." : "Enlace desconectado.",
      }),
      isSameSubnet: (ipA, prefA, ipB, prefB) => {
        const toU32 = (ip) => String(ip || "").split(".").reduce((acc, p) => ((acc << 8) | (Number(p) & 255)) >>> 0, 0);
        return ex.redes_same_subnet_u32(toU32(ipA), Number(prefA), toU32(ipB), Number(prefB)) === 1;
      },

      createState: (initial) => {
        // El laboratorio libre siempre parte limpio en Rust; ignora topologías vacías JS.
        if (!initial || !Array.isArray(initial.nodes) || initial.nodes.length === 0) {
          ex.redes_reset();
          calls.reset += 1;
          return decorateState(readLastJson(ex), -1, consoleLogs);
        }
        ex.redes_reset();
        calls.reset += 1;
        return decorateState(readLastJson(ex), -1, consoleLogs);
      },

      getState: () => {
        ex.redes_get_state();
        calls.getState += 1;
        return decorateState(readLastJson(ex), null, consoleLogs);
      },

      addNode: (_state, type, opts = {}) => {
        const k = writeStr(ex, type);
        const l = writeStr(ex, opts.label || "");
        const x = Math.round(Number(opts.x ?? 40));
        const y = Math.round(Number(opts.y ?? 40));
        try {
          ex.redes_create_device(k.ptr, k.len, l.ptr, l.len, x, y);
          calls.createDevice += 1;
          const res = readLastJson(ex);
          if (!res.ok) return { ok: false, code: res.code, error: res.error, state: _state };
          return { ok: true, nodeId: res.nodeId, state: decorateState(res.state, -1, consoleLogs) };
        } finally {
          freeStr(ex, k);
          freeStr(ex, l);
        }
      },

      removeNode: (state, nodeId) => {
        const s = writeStr(ex, nodeId);
        try {
          ex.redes_remove_device(s.ptr, s.len);
          calls.removeDevice += 1;
          const res = readLastJson(ex);
          if (!res.ok) return { ok: false, code: res.code, error: res.error, state };
          return { ok: true, state: decorateState(res, -1, consoleLogs) };
        } finally {
          freeStr(ex, s);
        }
      },

      updateNode: (state, nodeId, patch = {}) => {
        let lastState = state;
        const idS = writeStr(ex, nodeId);
        try {
          if (patch.label !== undefined) {
            const lblS = writeStr(ex, patch.label);
            try {
              ex.redes_rename_device(idS.ptr, idS.len, lblS.ptr, lblS.len);
              calls.renameDevice += 1;
              const r = readLastJson(ex);
              if (!r.ok) return { ok: false, code: r.code, error: r.error, state: lastState };
              lastState = decorateState(r, null, consoleLogs);
            } finally {
              freeStr(ex, lblS);
            }
          }
          if (patch.x !== undefined && patch.y !== undefined) {
            ex.redes_move_device(idS.ptr, idS.len, Math.round(Number(patch.x)), Math.round(Number(patch.y)));
            calls.moveDevice += 1;
            const r = readLastJson(ex);
            if (!r.ok) return { ok: false, code: r.code, error: r.error, state: lastState };
            lastState = decorateState(r, null, consoleLogs);
          }
          if (patch.ip !== undefined || patch.prefix !== undefined || patch.gateway !== undefined) {
            const cur = findNode(lastState, nodeId) || {};
            const ipVal = patch.ip !== undefined ? patch.ip : (cur.ip || "");
            const prefVal = patch.prefix !== undefined ? Number(patch.prefix) : Number(cur.prefix ?? 24);
            const gwVal = patch.gateway !== undefined ? patch.gateway : (cur.gateway || "");
            const ipS = writeStr(ex, ipVal);
            const gwS = writeStr(ex, gwVal);
            try {
              ex.redes_set_ipv4(idS.ptr, idS.len, ipS.ptr, ipS.len, prefVal, gwS.ptr, gwS.len);
              calls.setIpv4 += 1;
              const r = readLastJson(ex);
              if (!r.ok) return { ok: false, code: r.code, error: r.error, state: lastState };
              lastState = decorateState(r, -1, consoleLogs);
            } finally {
              freeStr(ex, ipS);
              freeStr(ex, gwS);
            }
          }
          return { ok: true, state: lastState };
        } finally {
          freeStr(ex, idS);
        }
      },

      getPortStatuses: (_state, nodeId, cableType = "auto") => {
        const idS = writeStr(ex, nodeId);
        const cS = writeStr(ex, cableType);
        try {
          ex.redes_get_port_statuses(idS.ptr, idS.len, cS.ptr, cS.len);
          calls.getPortStatuses += 1;
          const r = readLastJson(ex);
          return r.ok ? r.ports : [];
        } finally {
          freeStr(ex, idS);
          freeStr(ex, cS);
        }
      },

      connectNodes: (state, aId, bId, opts = {}) => {
        const aS = writeStr(ex, aId);
        const apS = writeStr(ex, opts.fromPort || "");
        const bS = writeStr(ex, bId);
        const bpS = writeStr(ex, opts.toPort || "");
        const cS = writeStr(ex, opts.cableType || "auto");
        try {
          ex.redes_connect_ports(aS.ptr, aS.len, apS.ptr, apS.len, bS.ptr, bS.len, bpS.ptr, bpS.len, cS.ptr, cS.len);
          calls.connectPorts += 1;
          const r = readLastJson(ex);
          if (!r.ok) return { ok: false, code: r.code, error: r.error, state };
          return { ok: true, linkId: r.linkId, state: decorateState(r.state, -1, consoleLogs) };
        } finally {
          freeStr(ex, aS); freeStr(ex, apS); freeStr(ex, bS); freeStr(ex, bpS); freeStr(ex, cS);
        }
      },

      removeLink: (state, linkId) => {
        const lS = writeStr(ex, linkId);
        try {
          ex.redes_disconnect_link(lS.ptr, lS.len);
          calls.disconnectLink += 1;
          const r = readLastJson(ex);
          if (!r.ok) return { ok: false, code: r.code, error: r.error, state };
          return { ok: true, state: decorateState(r, -1, consoleLogs) };
        } finally {
          freeStr(ex, lS);
        }
      },

      tracePing: (state, srcId, dstId) => {
        const sS = writeStr(ex, srcId);
        const dS = writeStr(ex, dstId);
        try {
          ex.redes_simulate_ping(sS.ptr, sS.len, dS.ptr, dS.len);
          calls.simulatePing += 1;
          const r = readLastJson(ex);
          const next = decorateState(r.state || r, r.events?.length ? 0 : -1, consoleLogs);
          return { ok: Boolean(r.reached), code: r.code, events: r.events || [], summary: r.summary, state: next };
        } finally {
          freeStr(ex, sS);
          freeStr(ex, dS);
        }
      },

      runAll: (state) => {
        const events = state?.simulation?.events || [];
        return { ...state, simulation: { ...state.simulation, cursor: Math.max(-1, events.length - 1) } };
      },

      stepSimulation: (state) => {
        const events = state?.simulation?.events || [];
        const nextCursor = Math.min(events.length - 1, (state?.simulation?.cursor ?? -1) + 1);
        return { ok: true, state: { ...state, simulation: { ...state.simulation, cursor: nextCursor } } };
      },

      resetSimulation: (state) => {
        ex.redes_get_state();
        const r = readLastJson(ex);
        const s = decorateState(r, -1, consoleLogs);
        s.simulation.events = [];
        s.simulation.summary = "Ejecución reiniciada. Topología conservada en Rust/WASM.";
        return s;
      },

      runCommand: (state, nodeId, rawCmd) => {
        const cmd = String(rawCmd || "").trim();
        const log = (consoleLogs[nodeId] = consoleLogs[nodeId] || []);
        log.push(`> ${cmd}`);
        const parts = cmd.split(/\s+/);
        if (parts[0]?.toLowerCase() === "ping" && parts[1]) {
          const target = (state.nodes || []).find((n) => n.ip === parts[1] || n.label.toLowerCase() === parts[1].toLowerCase() || n.id === parts[1]);
          if (!target) {
            log.push(`Destino no encontrado: ${parts[1]}`);
            return { ok: false, state: decorateState({ ...state, links: state.links }, null, consoleLogs) };
          }
          const res = adapter.tracePing(state, nodeId, target.id);
          const doneState = adapter.runAll(res.state);
          log.push(res.summary || "Simulación completada.");
          return { ok: res.ok, state: { ...doneState, consoleHistory: { ...doneState.consoleHistory, [nodeId]: log.map((t) => ({ kind: t.startsWith("> ") ? "cmd" : "out", text: t })) } } };
        }
        if (cmd.toLowerCase() === "ipconfig") {
          const n = findNode(state, nodeId);
          log.push(n ? `${n.label}: IPv4 ${n.ip || "sin asignar"}/${n.prefix ?? 24} MAC ${n.mac}` : "Sin equipo seleccionado.");
          return { ok: true, state: { ...state, consoleHistory: { ...state.consoleHistory, [nodeId]: log.map((t) => ({ kind: t.startsWith("> ") ? "cmd" : "out", text: t })) } } };
        }
        log.push("Subconjunto Rust/WASM: ping <ip|nombre>, ipconfig.");
        return { ok: false, state: { ...state, consoleHistory: { ...state.consoleHistory, [nodeId]: log.map((t) => ({ kind: t.startsWith("> ") ? "cmd" : "out", text: t })) } } };
      },

      // Compatibilidad defensiva para helpers de inspección de solo lectura
      getLinkStats: () => ({}),
      portCompatible: (a, b) => a === b,
    };
    return adapter;
  }

  let initPromise = null;
  let activeAdapter = null;

  async function init(customUrl) {
    if (activeAdapter) return activeAdapter;
    if (initPromise) return initPromise;
    const defaultUrl = typeof document !== "undefined" && document.baseURI
      ? new URL("assets/redes_wasm.wasm", document.baseURI).href
      : "assets/redes_wasm.wasm";
    const url = customUrl || window.REDES_WASM_URL || defaultUrl;
    calls.wasmUrl = url;
    initPromise = (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ${url}`);
      let inst;
      if (WebAssembly.instantiateStreaming && (res.headers.get("content-type") || "").includes("wasm")) {
        inst = await WebAssembly.instantiateStreaming(res, {});
      } else {
        const buf = await res.arrayBuffer();
        inst = await WebAssembly.instantiate(buf, {});
      }
      const ex = inst.instance.exports;
      const ver = ex.redes_schema_version();
      if (ver !== 1) throw new Error(`Versión ABI inesperada: ${ver}`);
      calls.loaded = true;
      calls.backend = "rust-wasm";
      calls.schemaVersion = ver;
      activeAdapter = buildAdapter(ex);
      return activeAdapter;
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
    return initPromise;
  }

  window.RedesWasmBridge = {
    init,
    getAdapter: () => activeAdapter,
    calls,
  };
})();
