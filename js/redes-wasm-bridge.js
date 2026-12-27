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
    contractVersion: 0,
    loadLab: 0,
    evaluateLab: 0,
    v2Ping: 0,
    v2Ping6: 0,
    v2Dhcp: 0,
    v2Dns: 0,
    v2Mutate: 0,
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
          if (!n) {
            log.push("Sin equipo seleccionado.");
          } else {
            const p = Number(n.prefix ?? 24);
            const maskInt = p <= 0 ? 0 : (p >= 32 ? 0xffffffff : (0xffffffff << (32 - p)) >>> 0);
            const mask = [(maskInt >>> 24) & 255, (maskInt >>> 16) & 255, (maskInt >>> 8) & 255, maskInt & 255].join(".");
            log.push(
              `FastEthernet0 IPv4 Address......: ${n.ip || "sin asignar"}\n` +
              `Subnet Mask.....................: ${n.ip ? mask : "-"}\n` +
              `Default Gateway.................: ${n.gateway || "-"}\n` +
              `MAC Address.....................: ${n.mac || "-"}`
            );
          }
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

  function buildV2Adapter(ex) {
    const consoleLogs = {};

    const withStrs = (strs, fn) => {
      const allocs = strs.map((s) => writeStr(ex, s));
      try {
        return fn(allocs);
      } finally {
        allocs.forEach((a) => freeStr(ex, a));
      }
    };

    const synthPorts = (node) => {
      const t = node?.type || "pc";
      if (t === "pc" || t === "server") {
        return [
          { id: "Fa0/1", name: "FastEthernet0/1", media: "ethernet" },
          { id: "RS232", name: "RS 232", media: "console" },
        ];
      }
      if (t === "switch") {
        const out = [];
        for (let i = 1; i <= 24; i++) out.push({ id: `Fa0/${i}`, name: `FastEthernet0/${i}`, media: "ethernet" });
        out.push({ id: "Gi0/1", name: "GigabitEthernet0/1", media: "ethernet" });
        out.push({ id: "Gi0/2", name: "GigabitEthernet0/2", media: "ethernet" });
        return out;
      }
      if (t === "router") {
        return [
          { id: "Gi0/0", name: "GigabitEthernet0/0", media: "ethernet" },
          { id: "Gi0/1", name: "GigabitEthernet0/1", media: "ethernet" },
          { id: "Gi0/2", name: "GigabitEthernet0/2", media: "ethernet" },
        ];
      }
      return [{ id: "Fa0/1", name: "FastEthernet0/1", media: "ethernet" }];
    };

    const decorateV2 = (raw, prevCursor = null) => {
      const nodes = (raw.nodes || []).map((n) => ({
        ...n,
        ports: synthPorts(n),
        interfaces: Array.isArray(n.interfaces) ? n.interfaces : [],
        staticRoutes: Array.isArray(n.staticRoutes) ? n.staticRoutes : [],
        dns: n.dns || "",
        dnsConfig: n.dnsConfig || null,
        dhcp: n.dhcp || null,
        up: n.up !== false,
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
      for (const [k, arr] of Object.entries(consoleLogs)) {
        consoleHistory[k] = (arr || []).map((t) => ({ kind: t.startsWith("> ") ? "cmd" : "out", text: t }));
      }
      return {
        version: 2,
        schemaVersion: 2,
        contractVersion: raw.contractVersion || 2,
        engine: "rust-wasm",
        moduleId: raw.moduleId || "",
        variantId: raw.variantId || "A",
        topologyRev: raw.topologyRev || 1,
        rev: raw.topologyRev || 1,
        nodes,
        links,
        evidenceLog: Array.isArray(raw.evidenceLog) ? raw.evidenceLog : [],
        consoleHistory,
        simulation: {
          status: simRaw.status || "idle",
          sourceId: simRaw.sourceId || "",
          targetId: simRaw.targetId || "",
          summary: simRaw.summary || "Sin simulación ejecutada.",
          events,
          cursor: Math.min(events.length - 1, Math.max(-1, cursor)),
        },
      };
    };

    const findNode = (state, id) => (state?.nodes || []).find((n) => n.id === id) || null;
    const portDisplayName = (node, portId) => {
      if (!node) return String(portId || "");
      const p = (node.ports || []).find((x) => x.id === portId || x.name === portId);
      return p ? p.name : String(portId || "");
    };

    const readV2State = (prevCursor = null) => {
      ex.redes_v2_get_state();
      const raw = readLastJson(ex);
      return decorateV2(raw, prevCursor);
    };

    let activeModuleId = "";
    let activePromptMap = [];

    const adapter = {
      isWasm: true,
      isV2: true,
      backend: "rust-wasm",
      schemaVersion: 2,
      contractVersion: ex.redes_contract_version(),
      CABLE_TYPES: [
        { id: "auto", label: "Automático", desc: "Elige el primer puerto Ethernet libre compatible (Rust/WASM v2)." },
        { id: "ethernet", label: "Ethernet", desc: "Conexión explícita entre puertos Ethernet (Rust/WASM v2)." },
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

      loadLab: (lab, variantId = "A", savedAttempt = null) => {
        activeModuleId = lab.moduleId || lab.id.replace(/-lab$/, "");
        activePromptMap = (lab.evidencePrompts || []).map((p) => p.id);
        withStrs([activeModuleId, variantId || "A"], ([m, v]) => {
          ex.redes_load_lab(m.ptr, m.len, v.ptr, v.len);
        });
        calls.loadLab += 1;

        // Restaurar intento guardado sin alterar topologyRev ni acreditar evidencia faltante
        const topo = savedAttempt?.topology;
        if (topo && Array.isArray(topo.nodes) && topo.nodes.length) {
          topo.nodes.forEach((n) => {
            withStrs(
              [n.id, n.type || "pc", n.label || n.id, n.ip || "", n.gateway || "", typeof n.dns === "string" ? n.dns : "", n.ipSource || "static", n.ipv6 || ""],
              ([id, k, l, ip, gw, dns, src, v6]) => {
                ex.redes_v2_restore_node(id.ptr, id.len, k.ptr, k.len, l.ptr, l.len, ip.ptr, ip.len, Number(n.prefix ?? 24), gw.ptr, gw.len, dns.ptr, dns.len, src.ptr, src.len, v6.ptr, v6.len, Number(n.vlan ?? 1), Math.round(Number(n.x ?? 50)), Math.round(Number(n.y ?? 50)));
              }
            );
            if (Array.isArray(n.interfaces)) {
              n.interfaces.forEach((it) => {
                withStrs([n.id, it.id || it.name, it.ip || ""], ([nid, iid, ip]) => {
                  ex.redes_v2_set_router_iface(nid.ptr, nid.len, iid.ptr, iid.len, ip.ptr, ip.len, Number(it.prefix ?? 24), it.up === false ? 0 : 1);
                });
              });
            }
            if (Array.isArray(n.staticRoutes)) {
              withStrs([n.id], ([nid]) => ex.redes_v2_clear_router_routes(nid.ptr, nid.len));
              n.staticRoutes.forEach((rt) => {
                withStrs([n.id, rt.dst || "", rt.nextHop || ""], ([nid, d, nh]) => {
                  ex.redes_v2_add_static_route(nid.ptr, nid.len, d.ptr, d.len, Number(rt.prefix ?? 24), nh.ptr, nh.len);
                });
              });
            }
            if (n.dhcp && typeof n.dhcp === "object") {
              withStrs([n.id, n.dhcp.poolStart || "", n.dhcp.poolEnd || "", n.dhcp.gateway || "", n.dhcp.dns || ""], ([nid, ps, pe, gw, dns]) => {
                ex.redes_v2_set_dhcp(nid.ptr, nid.len, n.dhcp.enabled ? 1 : 0, ps.ptr, ps.len, pe.ptr, pe.len, Number(n.dhcp.prefix ?? 24), gw.ptr, gw.len, dns.ptr, dns.len);
              });
            }
            const dnsObj = n.dnsConfig || (n.dns && typeof n.dns === "object" ? n.dns : null);
            if (dnsObj?.records && typeof dnsObj.records === "object") {
              Object.entries(dnsObj.records).forEach(([h, ip]) => {
                withStrs([n.id, h, String(ip)], ([nid, hs, ips]) => {
                  ex.redes_v2_set_dns_record(nid.ptr, nid.len, hs.ptr, hs.len, ips.ptr, ips.len);
                });
              });
            }
          });
          if (Array.isArray(topo.links)) {
            ex.redes_v2_clear_links();
            topo.links.forEach((l) => {
              const allowed = Array.isArray(l.allowedVlans) ? l.allowedVlans.join(",") : "";
              withStrs([l.id || "", l.from, l.to, l.fromPort || "Fa0/1", l.toPort || "Fa0/1", l.mode || "access", allowed], ([id, f, t, fp, tp, m, a]) => {
                ex.redes_v2_restore_link(id.ptr, id.len, f.ptr, f.len, t.ptr, t.len, fp.ptr, fp.len, tp.ptr, tp.len, m.ptr, m.len, Number(l.vlan ?? 1), a.ptr, a.len, l.up === false ? 0 : 1);
              });
            });
          }
          // Restaurar revisión y evidencias explícitas (nunca inventar en intentos legados)
          const evLog = Array.isArray(savedAttempt?.evidenceLog) ? savedAttempt.evidenceLog : (Array.isArray(topo.evidenceLog) ? topo.evidenceLog : []);
          ex.redes_v2_clear_evidence();
          evLog.forEach((e) => {
            withStrs([e.kind || "ping", e.srcId || "", e.dstId || "", e.host || "", e.cmd || ""], ([k, s, d, h, c]) => {
              ex.redes_v2_restore_evidence(k.ptr, k.len, s.ptr, s.len, d.ptr, d.len, h.ptr, h.len, e.ok ? 1 : 0, e.hasArp ? 1 : 0, e.cacheHit ? 1 : 0, Number(e.topologyRev ?? 1), c.ptr, c.len);
            });
          });
          const savedRev = Number(savedAttempt?.topologyRev ?? topo.topologyRev ?? 1);
          ex.redes_v2_set_rev(Math.max(1, savedRev));
        }
        return readV2State(-1);
      },

      createState: (initial) => {
        if (activeModuleId) return readV2State(-1);
        return decorateV2(initial || { nodes: [], links: [] }, -1);
      },

      getState: () => readV2State(null),

      evaluateLab: (evidence = {}) => {
        const ia = activePromptMap[0] ? String(evidence[activePromptMap[0]] || "") : "";
        const ib = activePromptMap[1] ? String(evidence[activePromptMap[1]] || "") : "";
        const res = withStrs([ia, ib], ([a, b]) => {
          ex.redes_v2_evaluate(a.ptr, a.len, b.ptr, b.len);
          return readLastJson(ex);
        });
        calls.evaluateLab += 1;
        return res;
      },

      addNode: (state, type, opts = {}) => {
        const res = withStrs([type, opts.label || ""], ([k, l]) => {
          ex.redes_v2_add_node(k.ptr, k.len, l.ptr, l.len, Math.round(Number(opts.x ?? 45)), Math.round(Number(opts.y ?? 45)));
          return readLastJson(ex);
        });
        calls.v2Mutate += 1;
        if (!res.ok) return { ok: false, error: res.error, state };
        return { ok: true, nodeId: res.nodeId, state: decorateV2(res.state, -1) };
      },

      removeNode: (state, nodeId) => {
        const res = withStrs([nodeId], ([id]) => {
          ex.redes_v2_remove_node(id.ptr, id.len);
          return readLastJson(ex);
        });
        calls.v2Mutate += 1;
        if (!res.ok) return { ok: false, error: res.error, state };
        return { ok: true, state: decorateV2(res, -1) };
      },

      moveNode: (state, nodeId, x, y) => {
        const res = withStrs([nodeId], ([id]) => {
          ex.redes_v2_move_node(id.ptr, id.len, Math.round(Number(x)), Math.round(Number(y)));
          return readLastJson(ex);
        });
        if (!res.ok) return { ok: false, error: res.error, state };
        return { ok: true, state: decorateV2(res, null) };
      },

      updateNode: (state, nodeId, patch = {}) => {
        const cur = findNode(state, nodeId);
        if (!cur) return { ok: false, error: "Equipo no encontrado.", state };
        calls.v2Mutate += 1;

        if (Array.isArray(patch.interfaces)) {
          for (const it of patch.interfaces) {
            const r = withStrs([nodeId, it.id || it.name, it.ip || ""], ([nid, iid, ip]) => {
              ex.redes_v2_set_router_iface(nid.ptr, nid.len, iid.ptr, iid.len, ip.ptr, ip.len, Number(it.prefix ?? 24), it.up === false ? 0 : 1);
              return readLastJson(ex);
            });
            if (!r.ok) return { ok: false, error: r.error, state };
          }
        }
        if (Array.isArray(patch.staticRoutes)) {
          withStrs([nodeId], ([nid]) => ex.redes_v2_clear_router_routes(nid.ptr, nid.len));
          for (const rt of patch.staticRoutes) {
            const r = withStrs([nodeId, rt.dst || "", rt.nextHop || ""], ([nid, d, nh]) => {
              ex.redes_v2_add_static_route(nid.ptr, nid.len, d.ptr, d.len, Number(rt.prefix ?? 24), nh.ptr, nh.len);
              return readLastJson(ex);
            });
            if (!r.ok) return { ok: false, error: r.error, state };
          }
        }
        if (patch.dhcp && typeof patch.dhcp === "object") {
          const d = patch.dhcp;
          const r = withStrs([nodeId, d.poolStart || "", d.poolEnd || "", d.gateway || "", d.dns || ""], ([nid, ps, pe, gw, dns]) => {
            ex.redes_v2_set_dhcp(nid.ptr, nid.len, d.enabled ? 1 : 0, ps.ptr, ps.len, pe.ptr, pe.len, Number(d.prefix ?? 24), gw.ptr, gw.len, dns.ptr, dns.len);
            return readLastJson(ex);
          });
          if (!r.ok) return { ok: false, error: r.error, state };
        }
        if (patch.dnsConfig?.records && typeof patch.dnsConfig.records === "object") {
          for (const [h, ip] of Object.entries(patch.dnsConfig.records)) {
            const r = withStrs([nodeId, h, String(ip)], ([nid, hs, ips]) => {
              ex.redes_v2_set_dns_record(nid.ptr, nid.len, hs.ptr, hs.len, ips.ptr, ips.len);
              return readLastJson(ex);
            });
            if (!r.ok) return { ok: false, error: r.error, state };
          }
        }

        const hasBasic = ["label", "ip", "prefix", "gateway", "dns", "ipSource", "ipv6", "vlan"].some((k) => patch[k] !== undefined);
        if (hasBasic) {
          const ipVal = patch.ip !== undefined ? patch.ip : (cur.ip || "");
          const ipSrcVal = patch.ip !== undefined && patch.ipSource === undefined ? "static" : (patch.ipSource ?? cur.ipSource ?? "static");
          const dnsStr = typeof patch.dns === "string" ? patch.dns : (typeof cur.dns === "string" ? cur.dns : "");
          const r = withStrs(
            [nodeId, patch.label ?? cur.label, ipVal, patch.gateway ?? (cur.gateway || ""), dnsStr, ipSrcVal, patch.ipv6 ?? (cur.ipv6 || "")],
            ([id, l, ip, gw, dns, src, v6]) => {
              ex.redes_v2_set_node_cfg(id.ptr, id.len, l.ptr, l.len, ip.ptr, ip.len, Number(patch.prefix ?? cur.prefix ?? 24), gw.ptr, gw.len, dns.ptr, dns.len, src.ptr, src.len, v6.ptr, v6.len, Number(patch.vlan ?? cur.vlan ?? 1));
              return readLastJson(ex);
            }
          );
          if (!r.ok) return { ok: false, error: r.error, state };
        }
        return { ok: true, state: readV2State(-1) };
      },

      getPortStatuses: (state, nodeId, cableType = "auto") => {
        const node = findNode(state, nodeId);
        if (!node) return [];
        const ports = synthPorts(node);
        const wantMedia = cableType === "console" ? "console" : "ethernet";
        return ports.map((p) => {
          const compat = p.media === wantMedia;
          const lnk = (state.links || []).find((l) => (l.from === nodeId && l.fromPort === p.id) || (l.to === nodeId && l.toPort === p.id));
          if (!compat) {
            return { id: p.id, name: p.name, kind: p.media, status: "incompatible", statusLabel: "No compatible", reason: `Puerto ${p.media} incompatible con cable ${cableType}.`, peerLabel: "", peerPort: "", linkId: "", up: false };
          }
          if (lnk) {
            const peerId = lnk.from === nodeId ? lnk.to : lnk.from;
            const peerPort = lnk.from === nodeId ? lnk.toPort : lnk.fromPort;
            const peerLabel = findNode(state, peerId)?.label || peerId;
            return { id: p.id, name: p.name, kind: p.media, status: "occupied", statusLabel: "Ocupado", reason: `Conectado a ${peerLabel} (${peerPort}).`, peerLabel, peerPort, linkId: lnk.id, up: lnk.up !== false };
          }
          return { id: p.id, name: p.name, kind: p.media, status: "free", statusLabel: "Libre", reason: "Disponible para conectar.", peerLabel: "", peerPort: "", linkId: "", up: true };
        });
      },

      connectNodes: (state, aId, bId, opts = {}) => {
        const na = findNode(state, aId);
        const nb = findNode(state, bId);
        const pickFree = (node, requested) => {
          if (requested) return requested;
          const st = adapter.getPortStatuses(state, node.id, "ethernet");
          return st.find((p) => p.status === "free")?.id || "Fa0/1";
        };
        const fp = na ? pickFree(na, opts.fromPort) : (opts.fromPort || "Fa0/1");
        const tp = nb ? pickFree(nb, opts.toPort) : (opts.toPort || "Fa0/1");
        const allowed = Array.isArray(opts.allowedVlans) ? opts.allowedVlans.join(",") : "";
        const res = withStrs([aId, fp, bId, tp, opts.mode || "access", allowed], ([f, fpp, t, tpp, m, a]) => {
          ex.redes_v2_connect_ports(f.ptr, f.len, fpp.ptr, fpp.len, t.ptr, t.len, tpp.ptr, tpp.len, m.ptr, m.len, Number(opts.vlan ?? 1), a.ptr, a.len);
          return readLastJson(ex);
        });
        calls.v2Mutate += 1;
        if (!res.ok) return { ok: false, error: res.error, state };
        return { ok: true, linkId: res.linkId, state: decorateV2(res.state, -1) };
      },

      updateLink: (state, linkId, patch = {}) => {
        const cur = (state.links || []).find((l) => l.id === linkId);
        if (!cur) return { ok: false, error: "Enlace no encontrado.", state };
        const mode = patch.mode || cur.mode || "access";
        const vlan = Number(patch.vlan ?? cur.vlan ?? 1);
        const allowed = Array.isArray(patch.allowedVlans) ? patch.allowedVlans.join(",") : (Array.isArray(cur.allowedVlans) ? cur.allowedVlans.join(",") : "");
        const up = patch.up !== undefined ? (patch.up ? 1 : 0) : (cur.up === false ? 0 : 1);
        const res = withStrs([linkId, mode, allowed], ([id, m, a]) => {
          ex.redes_v2_set_link_cfg(id.ptr, id.len, m.ptr, m.len, vlan, a.ptr, a.len, up);
          return readLastJson(ex);
        });
        calls.v2Mutate += 1;
        if (!res.ok) return { ok: false, error: res.error, state };
        return { ok: true, state: decorateV2(res, -1) };
      },

      removeLink: (state, linkId) => {
        const res = withStrs([linkId], ([id]) => {
          ex.redes_v2_disconnect_link(id.ptr, id.len);
          return readLastJson(ex);
        });
        calls.v2Mutate += 1;
        if (!res.ok) return { ok: false, error: res.error, state };
        return { ok: true, state: decorateV2(res, -1) };
      },

      tracePing: (state, srcId, dstId) => {
        const res = withStrs([srcId, dstId], ([s, d]) => {
          ex.redes_v2_ping(s.ptr, s.len, d.ptr, d.len, 1);
          return readLastJson(ex);
        });
        calls.v2Ping += 1;
        const evLen = res.state?.simulation?.events?.length || 0;
        return { ok: Boolean(res.reached), summary: res.summary, state: decorateV2(res.state, evLen ? 0 : -1) };
      },

      tracePing6: (state, srcId, dstId) => {
        const res = withStrs([srcId, dstId], ([s, d]) => {
          ex.redes_v2_ping6(s.ptr, s.len, d.ptr, d.len, 1);
          return readLastJson(ex);
        });
        calls.v2Ping6 += 1;
        const evLen = res.state?.simulation?.events?.length || 0;
        return { ok: Boolean(res.reached), summary: res.summary, state: decorateV2(res.state, evLen ? 0 : -1) };
      },

      runDhcpLease: (state, clientId) => {
        const res = withStrs([clientId], ([c]) => {
          ex.redes_v2_dhcp_renew(c.ptr, c.len, 1);
          return readLastJson(ex);
        });
        calls.v2Dhcp += 1;
        return { ok: Boolean(res.ok), ip: res.ip || "", error: res.error || "", state: decorateV2(res.state, -1) };
      },

      resolveDns: (state, clientId, host) => {
        const res = withStrs([clientId, host], ([c, h]) => {
          ex.redes_v2_resolve_dns(c.ptr, c.len, h.ptr, h.len, 1);
          return readLastJson(ex);
        });
        calls.v2Dns += 1;
        return { ok: Boolean(res.ok), ip: res.ip || "", code: res.code || "", error: res.error || "", state: decorateV2(res.state, -1) };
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

      resetSimulation: (_state, opts = {}) => {
        ex.redes_v2_reset_sim(opts.clearCaches === false ? 0 : 1);
        return decorateV2(readLastJson(ex), -1);
      },

      broadcastDomain: (state, nodeId) => {
        const start = findNode(state, nodeId);
        if (!start) return null;
        const linkVlan = (l) => Number(l.vlan || 1);
        const startLink = (state.links || []).find((l) => l.up !== false && l.mode === "access" && (l.from === nodeId || l.to === nodeId));
        const vlan = startLink ? linkVlan(startLink) : Number(start.vlan || 1);
        const visited = new Set([nodeId]);
        const linkIds = [];
        const queue = [nodeId];
        while (queue.length) {
          const cur = queue.shift();
          for (const l of state.links || []) {
            if (l.up === false) continue;
            const ok = l.mode === "trunk" ? (l.allowedVlans || []).includes(vlan) : linkVlan(l) === vlan;
            if (!ok) continue;
            const next = l.from === cur ? l.to : (l.to === cur ? l.from : null);
            if (!next) continue;
            linkIds.push(l.id);
            if (!visited.has(next)) { visited.add(next); queue.push(next); }
          }
        }
        return { nodeIds: [...visited], linkIds, vlan };
      },

      effectiveLinkState: (_state, link) => ({
        status: link?.up !== false ? "up" : "down",
        up: link?.up !== false,
        reason: link?.up !== false ? "Enlace activo (Rust/WASM v2)." : "Enlace desconectado.",
      }),

      runCommand: (state, nodeId, rawCmd) => {
        const cmd = String(rawCmd || "").trim();
        const log = (consoleLogs[nodeId] = consoleLogs[nodeId] || []);
        log.push(`> ${cmd}`);
        const parts = cmd.split(/\s+/);
        const head = (parts[0] || "").toLowerCase();
        const n = findNode(state, nodeId);

        if (head === "ping" && parts[1]) {
          const target = (state.nodes || []).find((x) => x.ip === parts[1] || x.label.toLowerCase() === parts[1].toLowerCase() || x.id === parts[1]);
          if (!target) {
            log.push(`Destino no encontrado: ${parts[1]}`);
            return { ok: false, state: readV2State(null) };
          }
          const res = adapter.tracePing(state, nodeId, target.id);
          const done = adapter.runAll(res.state);
          log.push(res.summary || (res.ok ? "Respuesta recibida." : "Sin respuesta."));
          return { ok: res.ok, state: { ...done, consoleHistory: { ...done.consoleHistory, [nodeId]: log.map((t) => ({ kind: t.startsWith("> ") ? "cmd" : "out", text: t })) } } };
        }
        if (head === "ping6" && parts[1]) {
          const target = (state.nodes || []).find((x) => (x.ipv6 || "").toLowerCase() === parts[1].toLowerCase() || x.label.toLowerCase() === parts[1].toLowerCase() || x.id === parts[1]);
          if (!target) {
            log.push(`Destino IPv6 no encontrado: ${parts[1]}`);
            return { ok: false, state: readV2State(null) };
          }
          const res = adapter.tracePing6(state, nodeId, target.id);
          const done = adapter.runAll(res.state);
          log.push(res.summary || (res.ok ? "ICMPv6 Echo Reply recibido." : "Sin respuesta IPv6."));
          return { ok: res.ok, state: { ...done, consoleHistory: { ...done.consoleHistory, [nodeId]: log.map((t) => ({ kind: t.startsWith("> ") ? "cmd" : "out", text: t })) } } };
        }
        if (head === "dhcp" && (parts[1] || "").toLowerCase() === "renew") {
          const res = adapter.runDhcpLease(state, nodeId);
          log.push(res.ok ? `DHCP ACK: ${res.ip}` : (res.error || "Error DHCP."));
          return { ok: res.ok, state: { ...res.state, consoleHistory: { ...res.state.consoleHistory, [nodeId]: log.map((t) => ({ kind: t.startsWith("> ") ? "cmd" : "out", text: t })) } } };
        }
        if (head === "nslookup" && parts[1]) {
          const res = adapter.resolveDns(state, nodeId, parts[1]);
          log.push(res.ok ? `${parts[1]} → ${res.ip}` : (res.error || "NXDOMAIN"));
          return { ok: res.ok, state: { ...res.state, consoleHistory: { ...res.state.consoleHistory, [nodeId]: log.map((t) => ({ kind: t.startsWith("> ") ? "cmd" : "out", text: t })) } } };
        }
        if (head === "ipconfig") {
          log.push(n ? `${n.label}: IPv4 ${n.ip || "sin asignar"}/${n.prefix ?? 24} (${n.ipSource || "static"}) GW ${n.gateway || "-"} DNS ${typeof n.dns === "string" && n.dns ? n.dns : "-"} IPv6 ${n.ipv6 || "-"}` : "Sin equipo.");
          return { ok: true, state: readV2State(null) };
        }
        if (cmd.toLowerCase() === "arp -a") {
          const entries = Object.entries(n?.arpCache || {});
          log.push(entries.length ? entries.map(([ip, mac]) => `  ${ip}  ${mac}  dinámica`).join("\n") : "  (Caché ARP vacía)");
          return { ok: true, state: readV2State(null) };
        }
        if (cmd.toLowerCase() === "show mac address-table" && n?.type === "switch") {
          const entries = Object.entries(n?.macTable || {});
          log.push(entries.length ? entries.map(([mac, port]) => `  ${mac}  DYNAMIC  ${port}`).join("\n") : "  (Tabla MAC vacía)");
          return { ok: true, state: readV2State(null) };
        }
        if (cmd.toLowerCase() === "show ip route" && n?.type === "router") {
          (n.interfaces || []).filter((i) => i.up).forEach((i) => log.push(`  C  ${i.ip}/${i.prefix} conectado (${i.name})`));
          (n.staticRoutes || []).forEach((r) => log.push(`  S  ${r.dst}/${r.prefix} vía ${r.nextHop}`));
          if (!(n.staticRoutes || []).length) log.push("  (Sin rutas estáticas configuradas)");
          return { ok: true, state: readV2State(null) };
        }
        if (cmd.toLowerCase() === "show ip interface brief" && n?.type === "router") {
          (n.interfaces || []).forEach((i) => log.push(`  ${i.name}  ${i.ip}/${i.prefix}  ${i.up ? "up/up" : "administratively down"}`));
          return { ok: true, state: readV2State(null) };
        }
        if (cmd.toLowerCase() === "show vlan brief") {
          const acc = (state.links || []).filter((l) => l.mode === "access").map((l) => `${l.id}: VLAN ${l.vlan}`).join(" | ");
          const trk = (state.links || []).filter((l) => l.mode === "trunk").map((l) => `${l.id}: trunk allowed ${(l.allowedVlans || []).join(",")}`).join(" | ");
          log.push(acc || "(Sin enlaces de acceso)");
          if (trk) log.push(trk);
          return { ok: true, state: readV2State(null) };
        }
        log.push("Comandos Rust/WASM v2: ping <ip|nombre>, ping6 <ipv6|nombre>, ipconfig, dhcp renew, nslookup <host>, show ip route, show ip interface brief, show vlan brief.");
        return { ok: true, state: readV2State(null) };
      },
    };
    return adapter;
  }

  let initPromise = null;
  let activeAdapter = null;
  let wasmExportsPromise = null;
  let activeV2Adapter = null;

  async function loadExports(customUrl) {
    if (wasmExportsPromise) return wasmExportsPromise;
    const defaultUrl = typeof document !== "undefined" && document.baseURI
      ? new URL("assets/redes_wasm.wasm", document.baseURI).href
      : "assets/redes_wasm.wasm";
    const url = customUrl || window.REDES_WASM_URL || defaultUrl;
    calls.wasmUrl = url;
    wasmExportsPromise = (async () => {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ${url}`);
      let inst;
      if (WebAssembly.instantiateStreaming && (res.headers.get("content-type") || "").includes("wasm")) {
        inst = await WebAssembly.instantiateStreaming(res, {});
      } else {
        const buf = await res.arrayBuffer();
        inst = await WebAssembly.instantiate(buf, {});
      }
      return inst.instance.exports;
    })().catch((err) => {
      wasmExportsPromise = null;
      throw err;
    });
    return wasmExportsPromise;
  }

  async function init(customUrl) {
    if (activeAdapter) return activeAdapter;
    if (initPromise) return initPromise;
    initPromise = (async () => {
      const ex = await loadExports(customUrl);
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

  async function initV2(customUrl) {
    if (activeV2Adapter) return activeV2Adapter;
    const ex = await loadExports(customUrl);
    if (typeof ex.redes_contract_version !== "function" || typeof ex.redes_v2_evaluate !== "function") {
      throw new Error("El binario assets/redes_wasm.wasm no incluye el evaluador v2 (requiere recompilar rust/redes-wasm con toolchain 1.82.0).");
    }
    const cver = ex.redes_contract_version();
    if (cver !== 2) throw new Error(`Versión de contrato v2 inesperada: ${cver}`);
    calls.loaded = true;
    calls.backend = "rust-wasm";
    calls.contractVersion = cver;
    activeV2Adapter = buildV2Adapter(ex);
    return activeV2Adapter;
  }

  window.RedesWasmBridge = {
    init,
    initV2,
    getAdapter: () => activeAdapter,
    getV2Adapter: () => activeV2Adapter,
    calls,
  };
})();
