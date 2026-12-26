/* Motor determinista de simulación para el curso "Redes de computadoras".
 * 100% JSON serializable, sin DOM ni localStorage, diseñado para portarse a Rust/WASM.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.RedesEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  const clone = (x) => JSON.parse(JSON.stringify(x));

  // ---------- IPv4 ----------
  function parseIpv4(str) {
    if (typeof str !== "string") return null;
    const parts = str.trim().split(".");
    if (parts.length !== 4) return null;
    let out = 0;
    for (const p of parts) {
      if (!/^\d{1,3}$/.test(p)) return null;
      const n = Number(p);
      if (n < 0 || n > 255) return null;
      out = ((out << 8) | n) >>> 0;
    }
    return out;
  }

  function formatIpv4(num) {
    const n = num >>> 0;
    return [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255].join(".");
  }

  function isValidPrefix(p) {
    const n = Number(p);
    return Number.isInteger(n) && n >= 8 && n <= 30;
  }

  function maskFromPrefix(p) {
    const n = Number(p);
    if (!Number.isInteger(n) || n <= 0) return 0;
    if (n >= 32) return 0xffffffff;
    return (0xffffffff << (32 - n)) >>> 0;
  }

  function ipv4Info(ip, prefix) {
    const addr = parseIpv4(ip);
    const p = Number(prefix);
    if (addr === null || !Number.isInteger(p) || p < 0 || p > 32) return null;
    const mask = maskFromPrefix(p);
    const net = (addr & mask) >>> 0;
    const bcast = (net | (~mask >>> 0)) >>> 0;
    const total = Math.pow(2, 32 - p);
    const usableHosts = p >= 31 ? 0 : Math.max(0, total - 2);
    return {
      ip: formatIpv4(addr),
      prefix: p,
      mask: formatIpv4(mask),
      network: formatIpv4(net),
      networkInt: net,
      broadcast: formatIpv4(bcast),
      broadcastInt: bcast,
      firstHost: p >= 31 ? formatIpv4(net) : formatIpv4((net + 1) >>> 0),
      lastHost: p >= 31 ? formatIpv4(bcast) : formatIpv4((bcast - 1) >>> 0),
      usableHosts,
      totalAddresses: total,
    };
  }

  function sameSubnet(ipA, prefA, ipB, prefB) {
    const a = parseIpv4(ipA);
    const b = parseIpv4(ipB);
    if (a === null || b === null) return false;
    const mA = maskFromPrefix(prefA);
    const mB = maskFromPrefix(prefB);
    return ((a & mA) >>> 0) === ((b & mA) >>> 0) && ((a & mB) >>> 0) === ((b & mB) >>> 0);
  }

  function subnetsOverlap(ipA, prefA, ipB, prefB) {
    const a = ipv4Info(ipA, prefA);
    const b = ipv4Info(ipB, prefB);
    if (!a || !b) return false;
    return a.networkInt <= b.broadcastInt && b.networkInt <= a.broadcastInt;
  }

  function subnetInside(childIp, childPref, parentIp, parentPref) {
    const c = ipv4Info(childIp, childPref);
    const p = ipv4Info(parentIp, parentPref);
    if (!c || !p) return false;
    return c.networkInt >= p.networkInt && c.broadcastInt <= p.broadcastInt;
  }

  // ---------- IPv6 ----------
  function expandIpv6(raw) {
    if (typeof raw !== "string") return null;
    const s = raw.trim().toLowerCase().split("/")[0];
    if (!s || s.includes("%") || (s.match(/::/g) || []).length > 1) return null;
    const halves = s.split("::");
    const left = halves[0] ? halves[0].split(":") : [];
    const right = halves.length === 2 && halves[1] ? halves[1].split(":") : [];
    const missing = halves.length === 2 ? 8 - (left.length + right.length) : 0;
    if (halves.length === 2 ? missing < 1 : left.length !== 8) return null;
    const groups = [...left, ...Array(missing).fill("0"), ...right];
    if (groups.length !== 8) return null;
    const expanded = [];
    for (const g of groups) {
      if (!/^[0-9a-f]{1,4}$/.test(g)) return null;
      expanded.push(g.padStart(4, "0"));
    }
    return expanded.join(":");
  }

  function sameIpv6(a, b) {
    const ea = expandIpv6(a);
    const eb = expandIpv6(b);
    return Boolean(ea && eb && ea === eb);
  }

  function isValidIpv6(s) {
    return expandIpv6(s) !== null;
  }

  function sameIpv6Prefix64(a, b) {
    const ea = expandIpv6(a);
    const eb = expandIpv6(b);
    if (!ea || !eb) return false;
    return ea.split(":").slice(0, 4).join(":") === eb.split(":").slice(0, 4).join(":");
  }

  function compressIpv6(raw) {
    const exp = expandIpv6(raw);
    if (!exp) return null;
    const parts = exp.split(":").map((g) => g.replace(/^0+/, "") || "0");
    let bestStart = -1;
    let bestLen = 0;
    for (let i = 0; i < parts.length; i++) {
      if (parts[i] !== "0") continue;
      let j = i;
      while (j < parts.length && parts[j] === "0") j++;
      if (j - i > bestLen && j - i > 1) {
        bestStart = i;
        bestLen = j - i;
      }
      i = j;
    }
    if (bestStart === -1) return parts.join(":");
    const left = parts.slice(0, bestStart).join(":");
    const right = parts.slice(bestStart + bestLen).join(":");
    return `${left}::${right}`;
  }

  // ---------- Helpers ----------
  function findNode(state, id) {
    return (state.nodes || []).find((n) => n.id === id) || null;
  }

  function findLink(state, id) {
    return (state.links || []).find((l) => l.id === id) || null;
  }

  function macForSeq(n) {
    const hex = Math.max(1, Number(n) || 1).toString(16).toUpperCase().padStart(2, "0");
    return `02:AA:00:00:00:${hex}`;
  }

  function makeEvent(index, spec) {
    const baseSec = 10 * 3600 + 15 * 60 + index;
    const hh = String(Math.floor(baseSec / 3600) % 24).padStart(2, "0");
    const mm = String(Math.floor((baseSec % 3600) / 60)).padStart(2, "0");
    const ss = String(baseSec % 60).padStart(2, "0");
    return {
      index,
      timestamp: `${hh}:${mm}:${ss}`,
      protocol: spec.protocol, // ARP | ICMP | ROUTER | VLAN | DHCP | DNS | NDP | ICMPv6 | ERROR
      kind: spec.kind,
      label: spec.label,
      from: spec.from || null,
      to: spec.to || null,
      port: spec.port || null,
      linkId: spec.linkId || null,
      vlan: spec.vlan ?? null,
      ttl: spec.ttl ?? null,
      broadcast: Boolean(spec.broadcast),
      sent: spec.sent || "",
      received: spec.received || "",
      reason: spec.reason || "",
      ok: spec.ok !== false,
    };
  }

  function emptySim() {
    return {
      status: "idle",
      events: [],
      cursor: -1,
      error: null,
      summary: "Listo para probar la red.",
      lastStopNodeId: null,
      sourceId: null,
      targetId: null,
      kind: null,
      host: null,
      hasArp: false,
      hasIcmp: false,
      cacheHit: false,
    };
  }

  function createState(seed) {
    const base = seed ? clone(seed) : {};
    return {
      version: 2,
      topologyRev: Number.isInteger(base.topologyRev) && base.topologyRev >= 1 ? base.topologyRev : 1,
      nextNodeSeq: base.nextNodeSeq || (base.nodes?.length || 0) + 10,
      nextLinkSeq: base.nextLinkSeq || (base.links?.length || 0) + 10,
      nodes: Array.isArray(base.nodes) ? base.nodes : [],
      links: Array.isArray(base.links) ? base.links : [],
      arpCache: base.arpCache || {},
      ndpCache: base.ndpCache || {},
      macTables: base.macTables || {},
      simulation: base.simulation || emptySim(),
      consoleHistory: base.consoleHistory || {},
      eventLog: Array.isArray(base.eventLog) ? base.eventLog : [],
      evidenceLog: Array.isArray(base.evidenceLog) ? base.evidenceLog : [],
    };
  }

  function bumpRev(state) {
    state.topologyRev = (Number.isInteger(state.topologyRev) ? state.topologyRev : 1) + 1;
  }

  function recordEvidence(state, entry) {
    state.evidenceLog = Array.isArray(state.evidenceLog) ? state.evidenceLog : [];
    const rec = {
      kind: entry.kind,
      srcId: entry.srcId || null,
      dstId: entry.dstId || null,
      host: entry.host || null,
      cmd: entry.cmd || entry.kind,
      ok: Boolean(entry.ok),
      hasArp: Boolean(entry.hasArp),
      hasIcmp: Boolean(entry.hasIcmp),
      cacheHit: Boolean(entry.cacheHit),
      topologyRev: Number.isInteger(state.topologyRev) ? state.topologyRev : 1,
      timestamp: entry.timestamp || new Date().toISOString().slice(11, 19),
    };
    state.evidenceLog.push(rec);
    if (state.evidenceLog.length > 120) state.evidenceLog.splice(0, state.evidenceLog.length - 120);
  }

  function defaultLan() {
    return createState({
      nodes: [
        { id: "pc-1", type: "pc", label: "PC-1", ip: "192.168.1.10", prefix: 24, gateway: "", dns: "", ipSource: "static", mac: macForSeq(1), x: 18, y: 50 },
        { id: "sw-0", type: "switch", label: "Switch-0", ports: 24, mac: macForSeq(100), x: 50, y: 50 },
        { id: "pc-2", type: "pc", label: "PC-2", ip: "192.168.1.20", prefix: 24, gateway: "", dns: "", ipSource: "static", mac: macForSeq(2), x: 82, y: 50 },
      ],
      links: [
        { id: "lnk-1", from: "pc-1", to: "sw-0", fromPort: "Fa0/1", toPort: "Fa0/1", mode: "access", vlan: 1 },
        { id: "lnk-2", from: "sw-0", to: "pc-2", fromPort: "Fa0/2", toPort: "Fa0/2", mode: "access", vlan: 1 },
      ],
    });
  }

  const CABLE_TYPES = [
    { id: "auto", label: "Automático", desc: "Elige el primer par de puertos Ethernet libres y compatibles." },
    { id: "ethernet", label: "Ethernet", desc: "Cable de cobre directo para interfaces FastEthernet / GigabitEthernet." },
  ];

  function portCanonicalId(nodeOrType, portId) {
    const type = typeof nodeOrType === "string" ? nodeOrType : nodeOrType?.type;
    const raw = String(portId || "").trim();
    if (!raw) return "";
    if (type === "pc" || type === "server") {
      if (/^(fa0\/\d+|fastethernet0)$/i.test(raw)) return "FastEthernet0";
      if (/^rs\s*232$/i.test(raw)) return "RS 232";
      if (/^console$/i.test(raw)) return "Console";
    }
    if (type === "router") {
      const m = raw.match(/^gi(?:gabitethernet)?0\/(?:0\/)?(\d+)$/i);
      if (m) return `GigabitEthernet0/0/${m[1]}`;
      if (/^console$/i.test(raw)) return "Console";
    }
    if (type === "switch") {
      const mf = raw.match(/^fa(?:stethernet)?0\/(\d+)$/i);
      if (mf) return `FastEthernet0/${mf[1]}`;
      const mg = raw.match(/^gi(?:gabitethernet)?0\/(\d+)$/i);
      if (mg) return `GigabitEthernet0/${mg[1]}`;
      if (/^console$/i.test(raw)) return "Console";
    }
    if (type === "cloud") {
      const mc = raw.match(/^fa(?:stethernet)?0\/(\d+)$/i);
      if (mc) return `FastEthernet0/${mc[1]}`;
    }
    return raw;
  }

  function portDisplayName(nodeOrType, portId) {
    return portCanonicalId(nodeOrType, portId) || String(portId || "");
  }

  function listInterfaces(state, nodeId) {
    const n = findNode(state, nodeId);
    if (!n) return [];
    const list = [];
    if (n.type === "pc") {
      list.push({ id: "FastEthernet0", name: "FastEthernet0", kind: "ethernet", up: true, detail: "NIC 100 Mbps" });
      list.push({ id: "RS 232", name: "RS 232", kind: "serial-console", up: true, detail: "Serie de consola" });
    } else if (n.type === "server") {
      list.push({ id: "FastEthernet0", name: "FastEthernet0", kind: "ethernet", up: true, detail: "NIC 1 Gbps" });
      list.push({ id: "Console", name: "Console", kind: "serial-console", up: true, detail: "Gestión serie" });
    } else if (n.type === "router") {
      const ifs = Array.isArray(n.interfaces) && n.interfaces.length
        ? n.interfaces
        : [{ id: "gi0", name: "Gi0/0", ip: "", prefix: 24, up: true }, { id: "gi1", name: "Gi0/1", ip: "", prefix: 30, up: true }];
      ifs.forEach((iface) => {
        const full = portDisplayName(n, iface.name);
        list.push({
          id: iface.name,
          canonical: full,
          name: full,
          kind: "ethernet",
          up: Boolean(iface.up),
          ip: iface.ip || "",
          prefix: iface.prefix ?? null,
          detail: iface.ip ? `${iface.ip}/${iface.prefix}` : (iface.up ? "Sin IP" : "Apagada"),
        });
      });
      list.push({ id: "Console", name: "Console", kind: "serial-console", up: true, detail: "Gestión serie" });
    } else if (n.type === "switch") {
      const count = Math.min(24, Number(n.ports) || 24);
      for (let i = 1; i <= count; i++) {
        list.push({ id: `Fa0/${i}`, canonical: `FastEthernet0/${i}`, name: `FastEthernet0/${i}`, kind: "ethernet", up: true, detail: "Acceso / Trunk" });
      }
      for (let g = 1; g <= 2; g++) {
        list.push({ id: `Gi0/${g}`, canonical: `GigabitEthernet0/${g}`, name: `GigabitEthernet0/${g}`, kind: "ethernet", up: true, detail: "Uplink 1 Gbps" });
      }
      list.push({ id: "Console", name: "Console", kind: "serial-console", up: true, detail: "Gestión serie" });
    } else if (n.type === "cloud") {
      for (let i = 0; i < 4; i++) {
        list.push({ id: `Fa0/${i}`, canonical: `FastEthernet0/${i}`, name: `FastEthernet0/${i}`, kind: "ethernet", up: true, detail: "Acceso WAN/LAN" });
      }
    }
    return list;
  }

  function getPortStatuses(state, nodeId, cableType = "auto") {
    const n = findNode(state, nodeId);
    if (!n) return [];
    const ifaces = listInterfaces(state, nodeId);
    const links = state.links || [];
    const byCanon = new Map();
    for (const l of links) {
      if (l.from === nodeId) {
        const key = portCanonicalId(n, l.fromPort);
        const peer = findNode(state, l.to);
        byCanon.set(key, { link: l, peer, peerPort: peer ? portDisplayName(peer, l.toPort) : l.toPort });
      } else if (l.to === nodeId) {
        const key = portCanonicalId(n, l.toPort);
        const peer = findNode(state, l.from);
        byCanon.set(key, { link: l, peer, peerPort: peer ? portDisplayName(peer, l.fromPort) : l.fromPort });
      }
    }
    return ifaces.map((it) => {
      const canon = it.canonical || portCanonicalId(n, it.id);
      const occ = byCanon.get(canon);
      const compatible = it.kind === "ethernet" && (cableType === "auto" || cableType === "ethernet");
      if (occ) {
        return {
          ...it,
          canonical: canon,
          status: "occupied",
          statusLabel: "Ocupado",
          reason: `Conectado a ${occ.peer?.label || occ.link.to} (${occ.peerPort}).`,
          linkId: occ.link.id,
          peerId: occ.peer?.id || null,
          peerLabel: occ.peer?.label || null,
          peerPort: occ.peerPort,
          mode: occ.link.mode || "access",
          vlan: occ.link.vlan ?? 1,
          allowedVlans: occ.link.allowedVlans || null,
        };
      }
      if (!compatible) {
        return {
          ...it,
          canonical: canon,
          status: "incompatible",
          statusLabel: "No compatible",
          reason: it.kind === "serial-console"
            ? "Puerto serie/consola: no admite cable Ethernet."
            : `No compatible con cable ${cableType}.`,
          linkId: null,
          peerId: null,
          peerLabel: null,
          peerPort: null,
        };
      }
      return {
        ...it,
        canonical: canon,
        status: "free",
        statusLabel: "Libre",
        reason: it.up === false ? "Disponible (interfaz administrativamente down)." : "Disponible para conectar.",
        linkId: null,
        peerId: null,
        peerLabel: null,
        peerPort: null,
      };
    });
  }

  function nextFreePort(state, nodeId, cableType = "auto") {
    const free = getPortStatuses(state, nodeId, cableType).find((p) => p.status === "free");
    return free ? free.id : null;
  }

  function canConnectPort(state, nodeId, portId, cableType = "auto") {
    const n = findNode(state, nodeId);
    if (!n) return { ok: false, status: "missing", reason: "Equipo inexistente." };
    const canon = portCanonicalId(n, portId);
    const info = getPortStatuses(state, nodeId, cableType).find((p) => p.id === portId || p.canonical === canon);
    if (!info) return { ok: false, status: "missing", reason: `Puerto '${portId}' no existe en ${n.label}.` };
    if (info.status === "occupied") return { ok: false, status: "occupied", reason: `Puerto ${info.name} ocupado: ${info.reason}`, iface: info };
    if (info.status === "incompatible") return { ok: false, status: "incompatible", reason: `Puerto ${info.name} no compatible: ${info.reason}`, iface: info };
    return { ok: true, status: "free", reason: "Disponible", iface: info };
  }

  function addNode(state, type, opts = {}) {
    const next = clone(state);
    const seq = next.nextNodeSeq++;
    const label = opts.label || `${type === "pc" ? "PC" : type === "switch" ? "Switch" : type === "router" ? "Router" : type === "cloud" ? "Cloud" : "Server"}${seq}`;
    const id = opts.id || `${type}-${seq}`;
    const x = opts.x ?? Math.min(86, Math.max(14, 24 + ((seq * 17) % 60)));
    const y = opts.y ?? (type === "pc" ? 70 : type === "cloud" ? 24 : 46);
    if (type === "pc") {
      next.nodes.push({
        id, type: "pc", label,
        ip: opts.ip || `192.168.1.${Math.min(250, 20 + seq)}`,
        prefix: opts.prefix ?? 24,
        gateway: opts.gateway || "",
        dns: opts.dns || "",
        ipSource: opts.ipSource || "static",
        ipv6: opts.ipv6 || "",
        ipv6Prefix: opts.ipv6Prefix ?? 64,
        linkLocal: opts.linkLocal || `fe80::${seq}`,
        mac: opts.mac || macForSeq(seq),
        x, y,
      });
    } else if (type === "switch") {
      next.nodes.push({ id, type: "switch", label, ports: 24, mac: macForSeq(100 + seq), x, y });
    } else if (type === "router") {
      next.nodes.push({
        id, type: "router", label,
        interfaces: opts.interfaces || [
          { id: "gi0", name: "Gi0/0", ip: `192.168.${Math.min(250, seq)}.1`, prefix: 24, up: true },
          { id: "gi1", name: "Gi0/1", ip: `10.0.${Math.min(250, seq)}.1`, prefix: 30, up: true },
          { id: "gi2", name: "Gi0/2", ip: "", prefix: 24, up: false },
        ],
        staticRoutes: opts.staticRoutes || [], mac: macForSeq(200 + seq), x, y,
      });
    } else if (type === "server") {
      next.nodes.push({ id, type: "server", label, ip: opts.ip || "192.168.1.2", prefix: opts.prefix ?? 24, gateway: opts.gateway || "", mac: macForSeq(150 + seq), dhcp: opts.dhcp || { enabled: false, poolStart: "192.168.1.100", poolEnd: "192.168.1.120", prefix: 24, gateway: "", dns: "", leases: {} }, dns: opts.dns || { enabled: true, records: {} }, x, y });
    } else if (type === "cloud") {
      next.nodes.push({ id, type: "cloud", label, ports: 4, mac: macForSeq(220 + seq), x, y });
    } else {
      return { ok: false, state, error: `Tipo no soportado: ${type}` };
    }
    bumpRev(next);
    return { ok: true, state: next, nodeId: id };
  }

  function moveNode(state, nodeId, x, y) {
    const next = clone(state);
    const n = findNode(next, nodeId);
    if (!n) return { ok: false, state, error: "Nodo no encontrado." };
    n.x = Math.min(92, Math.max(8, Math.round(Number(x) * 10) / 10));
    n.y = Math.min(84, Math.max(16, Math.round(Number(y) * 10) / 10));
    return { ok: true, state: next };
  }

  function connectNodes(state, idA, idB, opts = {}) {
    if (!idA || !idB || idA === idB) return { ok: false, state, error: "Elige dos equipos distintos." };
    const cableType = opts.cableType || "auto";
    if (cableType !== "auto" && cableType !== "ethernet") {
      return { ok: false, state, error: `Tipo de cable no soportado: ${cableType}.` };
    }
    const next = clone(state);
    const nA = findNode(next, idA);
    const nB = findNode(next, idB);
    if (!nA || !nB) return { ok: false, state, error: "Equipo inexistente." };
    const dup = next.links.some((l) => (l.from === idA && l.to === idB) || (l.from === idB && l.to === idA));
    if (dup) return { ok: false, state, error: "Ya existe un cable entre esos equipos." };

    let fromPort = opts.fromPort || null;
    let toPort = opts.toPort || null;
    if (fromPort) {
      const checkA = canConnectPort(next, idA, fromPort, cableType);
      if (!checkA.ok) return { ok: false, state, error: checkA.reason };
      fromPort = checkA.iface.id;
    } else {
      fromPort = nextFreePort(next, idA, cableType);
      if (!fromPort) return { ok: false, state, error: `${nA.label} no tiene puertos Ethernet libres.` };
    }
    if (toPort) {
      const checkB = canConnectPort(next, idB, toPort, cableType);
      if (!checkB.ok) return { ok: false, state, error: checkB.reason };
      toPort = checkB.iface.id;
    } else {
      toPort = nextFreePort(next, idB, cableType);
      if (!toPort) return { ok: false, state, error: `${nB.label} no tiene puertos Ethernet libres.` };
    }

    const link = {
      id: opts.id || `lnk-${next.nextLinkSeq++}`,
      from: idA,
      to: idB,
      fromPort,
      toPort,
      cableType: cableType === "auto" ? "ethernet" : cableType,
      mode: opts.mode || "access",
      vlan: opts.vlan ?? 1,
      allowedVlans: Array.isArray(opts.allowedVlans) ? [...opts.allowedVlans] : undefined,
    };
    next.links.push(link);
    bumpRev(next);
    return { ok: true, state: next, linkId: link.id, link };
  }

  function removeLink(state, linkId) {
    const next = clone(state);
    const before = next.links.length;
    next.links = next.links.filter((l) => l.id !== linkId);
    if (next.links.length === before) return { ok: false, state, error: "Cable no encontrado." };
    next.simulation = emptySim();
    bumpRev(next);
    return { ok: true, state: next };
  }

  function removeNode(state, nodeId) {
    const next = clone(state);
    if (!findNode(next, nodeId)) return { ok: false, state, error: "Equipo no encontrado." };
    next.nodes = next.nodes.filter((n) => n.id !== nodeId);
    next.links = next.links.filter((l) => l.from !== nodeId && l.to !== nodeId);
    delete next.arpCache[nodeId];
    delete next.ndpCache[nodeId];
    delete next.macTables[nodeId];
    next.simulation = emptySim();
    bumpRev(next);
    return { ok: true, state: next };
  }

  function updateNode(state, nodeId, patch) {
    const next = clone(state);
    const n = findNode(next, nodeId);
    if (!n) return { ok: false, state, error: "Equipo no encontrado." };
    if (typeof patch.label === "string" && patch.label.trim()) n.label = patch.label.trim().slice(0, 24);
    if (n.type === "pc" || n.type === "server") {
      if (patch.ip !== undefined) {
        if (patch.ip !== "" && parseIpv4(patch.ip) === null) return { ok: false, state, error: "IPv4 inválida." };
        n.ip = String(patch.ip).trim();
        if (patch.ipSource) n.ipSource = patch.ipSource;
        else if (n.type === "pc" && patch.ip !== "") n.ipSource = "static";
      }
      if (patch.prefix !== undefined) {
        if (!isValidPrefix(patch.prefix)) return { ok: false, state, error: "Prefijo debe estar entre 8 y 30." };
        n.prefix = Number(patch.prefix);
      }
      if (patch.gateway !== undefined) {
        const g = String(patch.gateway).trim();
        if (g && parseIpv4(g) === null) return { ok: false, state, error: "Gateway IPv4 inválido." };
        n.gateway = g;
      }
      if (patch.dns !== undefined && n.type === "pc") {
        const d = String(patch.dns).trim();
        if (d && parseIpv4(d) === null) return { ok: false, state, error: "DNS IPv4 inválido." };
        n.dns = d;
      }
      if (patch.ipv6 !== undefined) {
        const v6 = String(patch.ipv6).trim();
        if (v6 && !isValidIpv6(v6)) return { ok: false, state, error: "Dirección IPv6 inválida." };
        n.ipv6 = v6;
      }
      if (patch.ipv6Prefix !== undefined) n.ipv6Prefix = Number(patch.ipv6Prefix) || 64;
      if (patch.linkLocal !== undefined) {
        const ll = String(patch.linkLocal).trim();
        if (ll && !isValidIpv6(ll)) return { ok: false, state, error: "Link-local IPv6 inválida." };
        n.linkLocal = ll;
      }
    }
    if (n.type === "server") {
      if (patch.dhcp !== undefined) n.dhcp = patch.dhcp ? clone(patch.dhcp) : null;
      if (patch.dnsConfig !== undefined) n.dns = patch.dnsConfig ? clone(patch.dnsConfig) : null;
    }
    if (n.type === "router") {
      if (Array.isArray(patch.interfaces)) n.interfaces = clone(patch.interfaces);
      if (Array.isArray(patch.staticRoutes)) n.staticRoutes = clone(patch.staticRoutes);
    }
    next.simulation = emptySim();
    bumpRev(next);
    return { ok: true, state: next };
  }

  function updateLink(state, linkId, patch) {
    const next = clone(state);
    const l = findLink(next, linkId);
    if (!l) return { ok: false, state, error: "Cable no encontrado." };
    if (patch.mode === "access" || patch.mode === "trunk") l.mode = patch.mode;
    if (patch.vlan !== undefined) l.vlan = Math.max(1, Number(patch.vlan) || 1);
    if (Array.isArray(patch.allowedVlans)) {
      l.allowedVlans = [...new Set(patch.allowedVlans.map(Number).filter((v) => Number.isInteger(v) && v >= 1 && v <= 4094))].sort((a, b) => a - b);
    }
    next.simulation = emptySim();
    bumpRev(next);
    return { ok: true, state: next };
  }

  function linkAllowsVlan(link, vlan) {
    if (!link) return false;
    const v = Number(vlan) || 1;
    if (link.mode === "trunk") {
      const allowed = Array.isArray(link.allowedVlans) ? link.allowedVlans : [1];
      return allowed.includes(v);
    }
    return Number(link.vlan || 1) === v;
  }

  function nodeVlan(state, nodeId) {
    const links = state.links.filter((l) => (l.from === nodeId || l.to === nodeId) && l.mode !== "trunk");
    if (!links.length) return 1;
    return Number(links[0].vlan || 1);
  }

  // BFS de capa 2 respetando VLAN de acceso y allowedVlans en troncales
  function findL2Path(state, srcId, dstId, forcedVlan = null) {
    const srcNode = findNode(state, srcId);
    const dstNode = findNode(state, dstId);
    if (!srcNode || !dstNode) return { found: false, hops: [], vlan: null };
    const startVlan = forcedVlan ?? (srcNode.type === "router" ? null : nodeVlan(state, srcId));

    const queue = [{ id: srcId, vlan: startVlan, hops: [] }];
    const visited = new Set([`${srcId}@${startVlan ?? "*"}`]);

    while (queue.length) {
      const cur = queue.shift();
      for (const l of state.links) {
        let nextId = null; let fromPort = null; let toPort = null;
        if (l.from === cur.id) { nextId = l.to; fromPort = l.fromPort; toPort = l.toPort; }
        else if (l.to === cur.id) { nextId = l.from; fromPort = l.toPort; toPort = l.fromPort; }
        if (!nextId) continue;

        let nextVlan = cur.vlan;
        if (l.mode === "trunk") {
          if (nextVlan === null) continue;
          if (!linkAllowsVlan(l, nextVlan)) continue;
        } else {
          const lv = Number(l.vlan || 1);
          if (nextVlan === null) nextVlan = lv;
          else if (nextVlan !== lv) continue;
        }

        const hop = { from: cur.id, to: nextId, linkId: l.id, fromPort, toPort, vlan: nextVlan, mode: l.mode || "access" };
        if (nextId === dstId) return { found: true, hops: [...cur.hops, hop], vlan: nextVlan };
        const neighbor = findNode(state, nextId);
        if (neighbor && neighbor.type === "switch") {
          const key = `${nextId}@${nextVlan}`;
          if (!visited.has(key)) {
            visited.add(key);
            queue.push({ id: nextId, vlan: nextVlan, hops: [...cur.hops, hop] });
          }
        }
      }
    }
    return { found: false, hops: [], vlan: startVlan };
  }

  // Devuelve nodos y enlaces que reciben un broadcast enviado desde srcId
  function broadcastDomain(state, srcId) {
    const startVlan = nodeVlan(state, srcId);
    const reachedNodes = new Set([srcId]);
    const reachedLinks = new Set();
    const queue = [srcId];
    const visitedSw = new Set();

    while (queue.length) {
      const cur = queue.shift();
      for (const l of state.links) {
        const nextId = l.from === cur ? l.to : l.to === cur ? l.from : null;
        if (!nextId) continue;
        if (!linkAllowsVlan(l, startVlan)) continue;
        reachedLinks.add(l.id);
        reachedNodes.add(nextId);
        const nb = findNode(state, nextId);
        if (nb && nb.type === "switch" && !visitedSw.has(nextId)) {
          visitedSw.add(nextId);
          queue.push(nextId);
        }
      }
    }
    return { vlan: startVlan, nodeIds: [...reachedNodes], linkIds: [...reachedLinks] };
  }

  // Aprendizaje de MAC en un switch
  function learnMac(state, switchId, vlan, mac, port) {
    if (!switchId || !mac || !port) return;
    const v = Number(vlan) || 1;
    state.macTables[switchId] = state.macTables[switchId] || {};
    state.macTables[switchId][v] = state.macTables[switchId][v] || {};
    state.macTables[switchId][v][mac] = port;
  }

  // ---------- Enrutamiento L3 ----------
  function findRouterForHost(state, hostNode) {
    for (const r of state.nodes.filter((n) => n.type === "router")) {
      for (const iface of r.interfaces || []) {
        if (!iface.up || !iface.ip) continue;
        if (hostNode.gateway && iface.ip === hostNode.gateway && sameSubnet(hostNode.ip, hostNode.prefix, iface.ip, iface.prefix)) {
          const path = findL2Path(state, hostNode.id, r.id);
          if (path.found) return { router: r, iface, hops: path.hops };
        }
      }
    }
    return null;
  }

  function lookupRoute(state, router, dstIp) {
    const candidates = [];
    for (const iface of router.interfaces || []) {
      if (!iface.up || !iface.ip) continue;
      if (sameSubnet(iface.ip, iface.prefix, dstIp, iface.prefix)) {
        candidates.push({ type: "C", prefix: Number(iface.prefix), iface, nextHop: null });
      }
    }
    for (const rt of router.staticRoutes || []) {
      const info = ipv4Info(rt.dst, rt.prefix);
      const d = parseIpv4(dstIp);
      if (info && d !== null && ((d & maskFromPrefix(rt.prefix)) >>> 0) === info.networkInt) {
        candidates.push({ type: "S", prefix: Number(rt.prefix), nextHop: rt.nextHop });
      }
    }
    candidates.sort((a, b) => b.prefix - a.prefix);
    return candidates[0] || null;
  }

  function findNextHopRouter(state, fromRouter, nextHopIp) {
    for (const r of state.nodes.filter((n) => n.type === "router" && n.id !== fromRouter.id)) {
      for (const iface of r.interfaces || []) {
        if (!iface.up) continue;
        if (iface.ip === nextHopIp) {
          const path = findL2Path(state, fromRouter.id, r.id);
          if (path.found) return { router: r, iface, hops: path.hops };
        }
      }
    }
    return null;
  }

  function traceL3OneWay(state, srcNode, dstIp, dstNode, labelPrefix) {
    const events = [];
    const first = findRouterForHost(state, srcNode);
    if (!first) {
      return {
        ok: false,
        lastNodeId: srcNode.id,
        events: [
          makeEvent(0, {
            protocol: "ERROR",
            kind: "ERROR_NO_GATEWAY",
            label: "Sin puerta de enlace alcanzable",
            from: srcNode.id,
            to: srcNode.id,
            ok: false,
            sent: `${srcNode.label} necesita salir hacia ${dstIp}, pero no alcanza su gateway (${srcNode.gateway || "sin configurar"}).`,
            received: `Paquete descartado en ${srcNode.label}.`,
            reason: srcNode.gateway
              ? `Verifica que la interfaz ${srcNode.gateway} del router esté activa (up) y conectada en la misma subred.`
              : `Configura una puerta de enlace válida en ${srcNode.label} para alcanzar redes remotas.`,
          }),
        ],
      };
    }

    let ttl = 64;
    let curRouter = first.router;
    const visitedRouters = new Set([curRouter.id]);

    for (const h of first.hops) {
      events.push(makeEvent(events.length, {
        protocol: "ICMP", kind: "ICMP_ECHO_REQUEST", label: `${labelPrefix} hacia gateway`,
        from: h.from, to: h.to, linkId: h.linkId, port: h.fromPort, vlan: h.vlan, ttl,
        sent: `${findNode(state, h.from).label} reenvía hacia el gateway ${first.iface.ip}.`,
        received: `${findNode(state, h.to).label} (${h.toPort}) recibió la trama.`,
        reason: "El destino está en otra subred: el host entrega el paquete a su puerta de enlace.",
      }));
    }

    while (true) {
      const route = lookupRoute(state, curRouter, dstIp);
      if (!route) {
        events.push(makeEvent(events.length, {
          protocol: "ERROR", kind: "ERROR_NO_ROUTE", label: "Sin ruta",
          from: curRouter.id, to: curRouter.id, ok: false, ttl,
          sent: `${curRouter.label} buscó una ruta hacia ${dstIp} en su tabla.`,
          received: `Paquete descartado en ${curRouter.label} (no hay ruta conectada ni estática).`,
          reason: `Falta una ruta estática hacia la subred de ${dstIp} en ${curRouter.label}.`,
        }));
        return { ok: false, lastNodeId: curRouter.id, events };
      }

      if (route.type === "C") {
        if (!dstNode) {
          events.push(makeEvent(events.length, {
            protocol: "ERROR", kind: "ERROR_UNREACHABLE", label: "Destino inexistente",
            from: curRouter.id, to: curRouter.id, ok: false, ttl,
            sent: `${curRouter.label} buscó ${dstIp} en red conectada.`,
            received: "No respondió ningún host.",
            reason: "Revisa la dirección IP de destino.",
          }));
          return { ok: false, lastNodeId: curRouter.id, events };
        }
        const tail = findL2Path(state, curRouter.id, dstNode.id);
        if (!tail.found) {
          events.push(makeEvent(events.length, {
            protocol: "ERROR", kind: "ERROR_NO_LINK", label: "Enlace caído",
            from: curRouter.id, to: curRouter.id, ok: false, ttl,
            sent: `${curRouter.label} intentó entregar ${dstIp} por ${route.iface.name}.`,
            received: `No hay camino físico hacia ${dstNode.label}.`,
            reason: `Conecta ${dstNode.label} al switch de la red ${route.iface.ip}/${route.iface.prefix}.`,
          }));
          return { ok: false, lastNodeId: curRouter.id, events };
        }
        for (const h of tail.hops) {
          events.push(makeEvent(events.length, {
            protocol: "ICMP", kind: labelPrefix.includes("Reply") ? "ICMP_ECHO_REPLY" : "ICMP_ECHO_REQUEST",
            label: labelPrefix, from: h.from, to: h.to, linkId: h.linkId, port: h.fromPort, vlan: h.vlan, ttl,
            sent: `${findNode(state, h.from).label} entrega ${dstIp} por ruta conectada.`,
            received: `${findNode(state, h.to).label} (${h.toPort}) recibió el paquete.`,
            reason: `${curRouter.label} posee ruta conectada (C) hacia la red de destino.`,
          }));
        }
        return { ok: true, lastNodeId: dstNode.id, events };
      }

      // Ruta estática -> siguiente salto
      const nextHop = findNextHopRouter(state, curRouter, route.nextHop);
      if (!nextHop || visitedRouters.has(nextHop.router.id)) {
        events.push(makeEvent(events.length, {
          protocol: "ERROR", kind: "ERROR_NEXT_HOP", label: "Siguiente salto inaccesible",
          from: curRouter.id, to: curRouter.id, ok: false, ttl,
          sent: `${curRouter.label} intentó reenviar hacia next-hop ${route.nextHop}.`,
          received: `No se alcanzó un router operativo en ${route.nextHop}.`,
          reason: `Verifica el enlace de tránsito y que el router vecino tenga activa ${route.nextHop}.`,
        }));
        return { ok: false, lastNodeId: curRouter.id, events };
      }
      ttl -= 1;
      for (const h of nextHop.hops) {
        events.push(makeEvent(events.length, {
          protocol: "ROUTER", kind: "ROUTE_FORWARD", label: `Ruta estática → ${nextHop.router.label}`,
          from: h.from, to: h.to, linkId: h.linkId, port: h.fromPort, vlan: h.vlan, ttl,
          sent: `${curRouter.label} usó ruta estática (S) vía ${route.nextHop} (TTL=${ttl}).`,
          received: `${nextHop.router.label} (${nextHop.iface.name}) recibió el paquete.`,
          reason: `El prefijo /${route.prefix} coincidió en la tabla de enrutamiento de ${curRouter.label}.`,
        }));
      }
      curRouter = nextHop.router;
      visitedRouters.add(curRouter.id);
    }
  }

  // ---------- Ping IPv4 completo ----------
  function tracePing(state, sourceId, targetId) {
    const next = clone(state);
    const src = findNode(next, sourceId);
    const dst = findNode(next, targetId);
    if (!src || !dst || src.id === dst.id || !src.ip || !dst.ip) {
      next.simulation = { ...emptySim(), status: "error", error: "Selecciona origen y destino válidos con IPv4." };
      return { ok: false, state: next, error: next.simulation.error };
    }

    const events = [];
    if (sameSubnet(src.ip, src.prefix, dst.ip, dst.prefix)) {
      const path = findL2Path(next, src.id, dst.id);
      if (!path.found) {
        events.push(makeEvent(0, {
          protocol: "ERROR", kind: "ERROR_NO_LINK", label: "Sin enlace L2/VLAN",
          from: src.id, to: src.id, ok: false,
          sent: `${src.label} intentó alcanzar ${dst.ip} dentro de su subred.`,
          received: `No existe ruta de capa 2 en la VLAN ${nodeVlan(next, src.id)} hacia ${dst.label}.`,
          reason: "Revisa cables desconectados, pertenencia a VLAN o VLAN permitidas en el enlace troncal.",
        }));
        next.simulation = { status: "ready", events, cursor: -1, error: null, sourceId, targetId, kind: "ping", hasArp: false, hasIcmp: false, cacheHit: false, lastStopNodeId: src.id, summary: "Fallo de capa 2 o aislamiento VLAN." };
        return { ok: true, state: next };
      }

      const cachedMac = next.arpCache[src.id]?.[dst.ip];
      const revHops = [...path.hops].reverse().map((h) => ({ from: h.to, to: h.from, linkId: h.linkId, fromPort: h.toPort, toPort: h.fromPort, vlan: h.vlan }));

      if (!cachedMac) {
        for (const h of path.hops) {
          events.push(makeEvent(events.length, {
            protocol: "ARP", kind: "ARP_REQUEST", label: "ARP Request",
            from: h.from, to: h.to, linkId: h.linkId, port: h.fromPort, vlan: h.vlan, broadcast: true,
            sent: `${findNode(next, h.from).label} (${h.fromPort}) difundió ARP Request: ¿quién tiene ${dst.ip}?`,
            received: findNode(next, h.to).type === "switch"
              ? `${findNode(next, h.to).label} (${h.toPort}) aprendió la MAC de origen y difundió en VLAN ${h.vlan}.`
              : `${findNode(next, h.to).label} (${h.toPort}) reconoció su propia IP ${dst.ip}.`,
            reason: `Caché ARP de ${src.label} vacía para ${dst.ip}: necesita resolver la MAC destino.`,
          }));
        }
        for (const h of revHops) {
          events.push(makeEvent(events.length, {
            protocol: "ARP", kind: "ARP_REPLY", label: "ARP Reply",
            from: h.from, to: h.to, linkId: h.linkId, port: h.fromPort, vlan: h.vlan,
            sent: `${findNode(next, h.from).label} respondió en unicast: ${dst.ip} está en ${dst.mac}.`,
            received: h.to === src.id
              ? `${src.label} guardó ${dst.ip} → ${dst.mac} en su caché ARP.`
              : `${findNode(next, h.to).label} aprendió la MAC de ${dst.label} y reenvió la respuesta.`,
            reason: "Con la MAC aprendida, los siguientes pings evitan volver a difundir ARP.",
          }));
        }
      }

      for (const h of path.hops) {
        events.push(makeEvent(events.length, {
          protocol: "ICMP", kind: "ICMP_ECHO_REQUEST", label: "ICMP Echo Request",
          from: h.from, to: h.to, linkId: h.linkId, port: h.fromPort, vlan: h.vlan, ttl: 64,
          sent: `${findNode(next, h.from).label} (${h.fromPort}) envió ICMP Echo Request hacia ${dst.ip}.`,
          received: `${findNode(next, h.to).label} (${h.toPort}) recibió la trama ICMP.`,
          reason: cachedMac ? `Reutilizó caché ARP (${dst.ip} → ${cachedMac}) sin difundir solicitud.` : "Resolución ARP completada; inicia prueba ICMP.",
        }));
      }
      for (const h of revHops) {
        events.push(makeEvent(events.length, {
          protocol: "ICMP", kind: "ICMP_ECHO_REPLY", label: "ICMP Echo Reply",
          from: h.from, to: h.to, linkId: h.linkId, port: h.fromPort, vlan: h.vlan, ttl: 64,
          sent: `${findNode(next, h.from).label} (${h.fromPort}) envió ICMP Echo Reply hacia ${src.ip}.`,
          received: h.to === src.id ? `${src.label} recibió Echo Reply (1 ms). Ping exitoso.` : `${findNode(next, h.to).label} reenvió la respuesta.`,
          reason: "Confirma conectividad bidireccional completa.",
        }));
      }
      next.simulation = { status: "ready", events, cursor: -1, error: null, sourceId, targetId, kind: "ping", hasArp: !cachedMac, hasIcmp: true, cacheHit: Boolean(cachedMac), lastStopNodeId: null, summary: `${events.length} eventos preparados (${cachedMac ? "ARP en caché" : "ARP + ICMP"}).` };
      return { ok: true, state: next };
    }

    // Remoto (L3)
    const fwd = traceL3OneWay(next, src, dst.ip, dst, "ICMP Echo Request");
    if (!fwd.ok) {
      next.simulation = { status: "ready", events: fwd.events.map((e, i) => ({ ...e, index: i })), cursor: -1, error: null, sourceId, targetId, kind: "ping", hasArp: false, hasIcmp: false, cacheHit: false, lastStopNodeId: fwd.lastNodeId, summary: "Fallo en ruta de ida." };
      return { ok: true, state: next };
    }
    const back = traceL3OneWay(next, dst, src.ip, src, "ICMP Echo Reply");
    const combined = [...fwd.events, ...back.events.map((e) => !e.ok ? { ...e, label: `Retorno: ${e.label}` } : e)].map((e, i) => ({ ...e, index: i }));
    next.simulation = {
      status: "ready",
      events: combined,
      cursor: -1,
      error: null,
      sourceId,
      targetId,
      kind: "ping",
      hasArp: false,
      hasIcmp: true,
      cacheHit: false,
      lastStopNodeId: back.ok ? null : back.lastNodeId,
      summary: back.ok ? `Ruta bidireccional OK (${combined.length} eventos).` : "La ida llegó, pero falló la ruta de retorno.",
    };
    return { ok: true, state: next };
  }

  // ---------- DHCP (DORA) y DNS ----------
  function findReachableServer(state, pcId, predicate) {
    const pc = findNode(state, pcId);
    if (!pc) return null;
    for (const s of state.nodes.filter((n) => n.type === "server" && predicate(n))) {
      const l2 = findL2Path(state, pcId, s.id);
      if (l2.found) return { server: s, hops: l2.hops, via: "l2" };
      if (pc.ip && s.ip && !sameSubnet(pc.ip, pc.prefix, s.ip, s.prefix)) {
        const l3 = traceL3OneWay(state, pc, s.ip, s, "DNS");
        if (l3.ok) return { server: s, hops: [], via: "l3" };
      }
    }
    return null;
  }

  function runDhcpLease(state, pcId) {
    const next = clone(state);
    const pc = findNode(next, pcId);
    if (!pc || pc.type !== "pc") return { ok: false, state, error: "PC inválido." };
    const found = findReachableServer(next, pcId, (s) => s.dhcp && s.dhcp.enabled);
    if (!found) {
      const ev = makeEvent(0, {
        protocol: "ERROR", kind: "ERROR_NO_DHCP", label: "Sin servidor DHCP",
        from: pc.id, to: pc.id, ok: false,
        sent: `${pc.label} envió DHCP DISCOVER en difusión.`,
        received: "Ningún servidor DHCP respondió en esta LAN.",
        reason: "Verifica que el servidor DHCP esté habilitado y conectado en la misma VLAN.",
      });
      next.simulation = { status: "error", events: [ev], cursor: 0, error: ev.reason, sourceId: pc.id, targetId: null, lastStopNodeId: pc.id, summary: "DHCP sin respuesta." };
      return { ok: false, state: next, error: ev.reason };
    }
    const srv = found.server;
    const scope = srv.dhcp;
    scope.leases = scope.leases || {};
    let assignedIp = scope.leases[pc.mac];
    if (!assignedIp) {
      const start = parseIpv4(scope.poolStart);
      const end = parseIpv4(scope.poolEnd);
      const used = new Set(Object.values(scope.leases));
      // No asignar IPs ya usadas por el servidor u otros clientes estáticos
      for (const n of next.nodes) if (n.ip && n.id !== pc.id) used.add(n.ip);
      for (let ip = start; ip <= end; ip++) {
        const cand = formatIpv4(ip);
        if (!used.has(cand)) { assignedIp = cand; break; }
      }
    }
    if (!assignedIp) {
      return { ok: false, state, error: "Ámbito DHCP agotado: no quedan direcciones libres." };
    }
    scope.leases[pc.mac] = assignedIp;
    pc.ip = assignedIp;
    pc.prefix = Number(scope.prefix || 24);
    pc.gateway = scope.gateway || "";
    pc.dns = scope.dns || "";
    pc.ipSource = "dhcp";

    const events = [
      makeEvent(0, { protocol: "DHCP", kind: "DHCP_DISCOVER", label: "DHCP DISCOVER", from: pc.id, to: srv.id, broadcast: true, sent: `${pc.label} solicitó configuración automática (broadcast).`, received: `${srv.label} recibió DISCOVER.`, reason: "El cliente aún no tiene IP asignada por DHCP." }),
      makeEvent(1, { protocol: "DHCP", kind: "DHCP_OFFER", label: "DHCP OFFER", from: srv.id, to: pc.id, sent: `${srv.label} ofreció ${assignedIp}/${pc.prefix} (GW ${pc.gateway || "—"}, DNS ${pc.dns || "—"}).`, received: `${pc.label} recibió la oferta.`, reason: "Reserva temporal de una IP libre del ámbito." }),
      makeEvent(2, { protocol: "DHCP", kind: "DHCP_REQUEST", label: "DHCP REQUEST", from: pc.id, to: srv.id, sent: `${pc.label} confirmó aceptar ${assignedIp}.`, received: `${srv.label} validó la solicitud.`, reason: "Evita que dos clientes usen la misma dirección." }),
      makeEvent(3, { protocol: "DHCP", kind: "DHCP_ACK", label: "DHCP ACK", from: srv.id, to: pc.id, sent: `${srv.label} confirmó concesión ${assignedIp}/${pc.prefix}.`, received: `${pc.label} aplicó IP, máscara, gateway y DNS.`, reason: "Concesión DHCP completada (origen: dhcp)." }),
    ];
    next.simulation = { status: "done", events, cursor: events.length - 1, error: null, sourceId: pc.id, targetId: srv.id, kind: "dhcp", lastStopNodeId: null, summary: `${pc.label} obtuvo ${assignedIp}/${pc.prefix} por DHCP.` };
    recordEvidence(next, { kind: "dhcp", srcId: pc.id, dstId: srv.id, cmd: `dhcp renew (${pc.label} -> ${assignedIp})`, ok: true });
    return { ok: true, state: next, ip: assignedIp, events };
  }

  function resolveDns(state, pcId, hostname) {
    const next = clone(state);
    const pc = findNode(next, pcId);
    const cleanHost = String(hostname || "").trim().toLowerCase().replace(/\.$/, "");
    if (!pc || pc.type !== "pc") return { ok: false, state, error: "PC inválido." };
    if (!pc.dns) {
      const ev = makeEvent(0, { protocol: "ERROR", kind: "ERROR_NO_DNS", label: "Sin DNS configurado", from: pc.id, to: pc.id, ok: false, sent: `${pc.label} intentó resolver ${cleanHost}.`, received: "Consulta abortada localmente.", reason: `${pc.label} no tiene servidor DNS configurado (recuerda: IP puede funcionar aunque DNS falle).` });
      next.simulation = { status: "error", events: [ev], cursor: 0, error: ev.reason, sourceId: pc.id, targetId: null, lastStopNodeId: pc.id, summary: "Sin servidor DNS." };
      return { ok: false, state: next, error: ev.reason };
    }
    const srv = next.nodes.find((n) => n.type === "server" && n.ip === pc.dns && n.dns && n.dns.enabled);
    if (!srv) {
      const ev = makeEvent(0, { protocol: "ERROR", kind: "ERROR_DNS_UNREACHABLE", label: "DNS inaccesible", from: pc.id, to: pc.id, ok: false, sent: `${pc.label} envió consulta DNS a ${pc.dns}.`, received: "Tiempo de espera agotado.", reason: `No se encontró un servicio DNS activo en ${pc.dns}.` });
      next.simulation = { status: "error", events: [ev], cursor: 0, error: ev.reason, sourceId: pc.id, targetId: null, lastStopNodeId: pc.id, summary: "Servidor DNS inaccesible." };
      return { ok: false, state: next, error: ev.reason };
    }
    const l2 = findL2Path(next, pc.id, srv.id);
    if (!l2.found && !traceL3OneWay(next, pc, srv.ip, srv, "DNS").ok) {
      return { ok: false, state, error: `No hay conectividad hacia el DNS ${pc.dns}.` };
    }
    const ip = srv.dns.records?.[cleanHost] || srv.dns.records?.[hostname] || null;
    if (!ip) {
      const ev = makeEvent(0, { protocol: "ERROR", kind: "ERROR_NXDOMAIN", label: "NXDOMAIN", from: srv.id, to: pc.id, ok: false, sent: `${pc.label} consultó '${cleanHost}' en ${srv.label}.`, received: `${srv.label} respondió NXDOMAIN (registro inexistente).`, reason: `La red y el servidor DNS responden, pero falta el registro A para '${cleanHost}'.` });
      next.simulation = { status: "error", events: [ev], cursor: 0, error: ev.reason, sourceId: pc.id, targetId: srv.id, lastStopNodeId: srv.id, summary: `Nombre no resuelto: ${cleanHost}.` };
      return { ok: false, state: next, error: ev.reason };
    }
    const events = [
      makeEvent(0, { protocol: "DNS", kind: "DNS_QUERY", label: "DNS Query", from: pc.id, to: srv.id, sent: `${pc.label} preguntó a ${srv.ip}: ¿IP de ${cleanHost}?`, received: `${srv.label} buscó en sus registros.`, reason: "Antes de conectar por nombre, el cliente traduce el dominio a IP." }),
      makeEvent(1, { protocol: "DNS", kind: "DNS_RESPONSE", label: "DNS Response", from: srv.id, to: pc.id, sent: `${srv.label} respondió ${cleanHost} → ${ip}.`, received: `${pc.label} puede abrir ahora la conexión hacia ${ip}.`, reason: "Resolución de nombre exitosa." }),
    ];
    next.simulation = { status: "done", events, cursor: 1, error: null, sourceId: pc.id, targetId: srv.id, kind: "dns", host: cleanHost, lastStopNodeId: null, summary: `${cleanHost} resuelto a ${ip}.` };
    recordEvidence(next, { kind: "dns", srcId: pc.id, dstId: srv.id, host: cleanHost, cmd: `nslookup ${cleanHost}`, ok: true });
    return { ok: true, state: next, ip, events };
  }

  // ---------- IPv6 / NDP / DAD ----------
  function findDuplicateIpv6(state) {
    const conflicts = [];
    const hosts = state.nodes.filter((n) => (n.type === "pc" || n.type === "server") && n.ipv6 && isValidIpv6(n.ipv6));
    for (let i = 0; i < hosts.length; i++) {
      for (let j = i + 1; j < hosts.length; j++) {
        if (sameIpv6(hosts[i].ipv6, hosts[j].ipv6) && findL2Path(state, hosts[i].id, hosts[j].id).found) {
          conflicts.push({ a: hosts[i].id, b: hosts[j].id, ip: compressIpv6(hosts[i].ipv6) });
        }
      }
    }
    return conflicts;
  }

  function tracePing6(state, sourceId, targetIpv6OrId) {
    const next = clone(state);
    const src = findNode(next, sourceId);
    if (!src || !src.ipv6 || !isValidIpv6(src.ipv6)) {
      const ev = makeEvent(0, { protocol: "ERROR", kind: "ERROR_NO_IPV6", label: "Sin IPv6 local", from: sourceId, to: sourceId, ok: false, sent: "Intento de ICMPv6 cancelado.", received: "El equipo origen no tiene dirección IPv6 válida.", reason: "Configura una dirección /64 válida en el equipo origen." });
      next.simulation = { status: "ready", events: [ev], cursor: -1, error: null, sourceId, targetId: null, lastStopNodeId: sourceId, summary: "Origen sin IPv6." };
      return { ok: false, state: next, error: ev.reason };
    }
    const dst = findNode(next, targetIpv6OrId) || next.nodes.find((n) => n.ipv6 && sameIpv6(n.ipv6, targetIpv6OrId)) || next.nodes.find((n) => n.linkLocal && sameIpv6(n.linkLocal, targetIpv6OrId));
    if (!dst || !dst.ipv6) {
      const ev = makeEvent(0, { protocol: "ERROR", kind: "ERROR_IPV6_TARGET", label: "Destino IPv6 no encontrado", from: src.id, to: src.id, ok: false, sent: `Búsqueda IPv6 hacia ${targetIpv6OrId}.`, received: "Sin respuesta.", reason: "Revisa la dirección IPv6 (se aceptan formas equivalentes comprimidas o expandidas)." });
      next.simulation = { status: "ready", events: [ev], cursor: -1, error: null, sourceId, targetId: null, lastStopNodeId: src.id, summary: "Destino IPv6 no encontrado." };
      return { ok: false, state: next, error: ev.reason };
    }

    const dups = findDuplicateIpv6(next);
    const srcConflict = dups.find((c) => c.a === src.id || c.b === src.id || c.a === dst.id || c.b === dst.id);
    if (srcConflict) {
      const ev = makeEvent(0, {
        protocol: "ERROR", kind: "ERROR_IPV6_DUP", label: "Conflicto DAD (IPv6 duplicada)",
        from: src.id, to: dst.id, ok: false,
        sent: `Detección de dirección duplicada (DAD) para ${srcConflict.ip}.`,
        received: "Dos equipos en la misma LAN comparten la misma dirección IPv6 canónica.",
        reason: "Asigna una dirección IPv6 única por equipo (recuerda que formas expandidas y comprimidas equivalentes colisionan).",
      });
      next.simulation = { status: "ready", events: [ev], cursor: -1, error: null, sourceId: src.id, targetId: dst.id, lastStopNodeId: dst.id, summary: `Conflicto DAD: ${srcConflict.ip} duplicada.` };
      return { ok: true, state: next };
    }

    const targetIp = sameIpv6(targetIpv6OrId, dst.linkLocal) ? dst.linkLocal : dst.ipv6;
    const isLocal = sameIpv6Prefix64(src.ipv6, targetIp) || targetIp.toLowerCase().startsWith("fe80:");
    if (!isLocal) {
      const ev = makeEvent(0, { protocol: "ERROR", kind: "ERROR_IPV6_PREFIX", label: "Prefijo /64 distinto", from: src.id, to: src.id, ok: false, sent: `${src.label} comparó ${compressIpv6(src.ipv6)}/64 con ${compressIpv6(targetIp)}/64.`, received: "Se detuvo en origen.", reason: "En una LAN IPv6 sin router, ambos equipos deben compartir el mismo prefijo /64." });
      next.simulation = { status: "ready", events: [ev], cursor: -1, error: null, sourceId: src.id, targetId: dst.id, lastStopNodeId: src.id, summary: "Prefijos /64 distintos." };
      return { ok: true, state: next };
    }

    const path = findL2Path(next, src.id, dst.id);
    if (!path.found) {
      const ev = makeEvent(0, { protocol: "ERROR", kind: "ERROR_NO_LINK", label: "Sin enlace L2 IPv6", from: src.id, to: src.id, ok: false, sent: `${src.label} envió Neighbor Solicitation.`, received: "No alcanzó el destino.", reason: "Verifica cableado y VLAN en la LAN." });
      next.simulation = { status: "ready", events: [ev], cursor: -1, error: null, sourceId: src.id, targetId: dst.id, lastStopNodeId: src.id, summary: "Sin enlace L2." };
      return { ok: true, state: next };
    }

    const rev = [...path.hops].reverse().map((h) => ({ from: h.to, to: h.from, linkId: h.linkId, fromPort: h.toPort, toPort: h.fromPort, vlan: h.vlan }));
    const canonDst = compressIpv6(targetIp);
    const cached = next.ndpCache[src.id]?.[expandIpv6(targetIp)];
    const events = [];
    if (!cached) {
      for (const h of path.hops) {
        events.push(makeEvent(events.length, { protocol: "NDP", kind: "NDP_NS", label: "NDP Neighbor Solicitation", from: h.from, to: h.to, linkId: h.linkId, port: h.fromPort, vlan: h.vlan, broadcast: true, sent: `${findNode(next, h.from).label} envió NS preguntando por ${canonDst}.`, received: `${findNode(next, h.to).label} procesó el descubrimiento de vecinos.`, reason: "IPv6 reemplaza ARP por NDP (Neighbor Discovery Protocol)." }));
      }
      for (const h of rev) {
        events.push(makeEvent(events.length, { protocol: "NDP", kind: "NDP_NA", label: "NDP Neighbor Advertisement", from: h.from, to: h.to, linkId: h.linkId, port: h.fromPort, vlan: h.vlan, sent: `${findNode(next, h.from).label} respondió NA: ${canonDst} → ${dst.mac}.`, received: h.to === src.id ? `${src.label} registró el vecino en su tabla NDP.` : `${findNode(next, h.to).label} reenvió NA.`, reason: "Permite enviar ICMPv6 de forma dirigida." }));
      }
    }
    for (const h of path.hops) {
      events.push(makeEvent(events.length, { protocol: "ICMPv6", kind: "ICMPV6_ECHO_REQUEST", label: "ICMPv6 Echo Request", from: h.from, to: h.to, linkId: h.linkId, port: h.fromPort, vlan: h.vlan, ttl: 64, sent: `${findNode(next, h.from).label} envió Echo Request IPv6 a ${canonDst}.`, received: `${findNode(next, h.to).label} recibió ICMPv6.`, reason: "Comprueba alcance IPv6 extremo a extremo." }));
    }
    for (const h of rev) {
      events.push(makeEvent(events.length, { protocol: "ICMPv6", kind: "ICMPV6_ECHO_REPLY", label: "ICMPv6 Echo Reply", from: h.from, to: h.to, linkId: h.linkId, port: h.fromPort, vlan: h.vlan, ttl: 64, sent: `${findNode(next, h.from).label} respondió Echo Reply IPv6.`, received: h.to === src.id ? `${src.label} recibió Echo Reply IPv6 (1 ms).` : `${findNode(next, h.to).label} reenvió la respuesta.`, reason: "Doble pila operativa por IPv6." }));
    }
    next.simulation = { status: "ready", events, cursor: -1, error: null, sourceId: src.id, targetId: dst.id, kind: "ping6", hasArp: !cached, hasIcmp: true, cacheHit: Boolean(cached), lastStopNodeId: null, summary: `${events.length} eventos IPv6 preparados.` };
    return { ok: true, state: next };
  }

  // ---------- Avance y reinicio ----------
  function stepSimulation(state) {
    const next = clone(state);
    const sim = next.simulation;
    if (!sim || !sim.events.length || sim.cursor >= sim.events.length - 1) {
      return { ok: false, state: next, event: null };
    }
    sim.cursor += 1;
    const ev = sim.events[sim.cursor];
    // Aprendizaje real de tabla MAC del switch en el evento recibido
    const fromNode = findNode(next, ev.from);
    const toNode = findNode(next, ev.to);
    const link = findLink(next, ev.linkId);
    if (toNode && toNode.type === "switch" && fromNode?.mac && link) {
      const ingressPort = link.from === toNode.id ? link.fromPort : link.toPort;
      learnMac(next, toNode.id, ev.vlan || 1, fromNode.mac, ingressPort);
    }
    if (ev.kind === "ARP_REPLY" && ev.to === sim.sourceId) {
      const dst = findNode(next, sim.targetId);
      if (dst?.ip && dst?.mac) {
        next.arpCache[sim.sourceId] = { ...(next.arpCache[sim.sourceId] || {}), [dst.ip]: dst.mac };
      }
    }
    if (ev.kind === "NDP_NA" && ev.to === sim.sourceId) {
      const dst = findNode(next, sim.targetId);
      if (dst?.ipv6 && dst?.mac) {
        next.ndpCache[sim.sourceId] = { ...(next.ndpCache[sim.sourceId] || {}), [expandIpv6(dst.ipv6)]: dst.mac };
      }
    }
    next.eventLog.push(ev);
    if (!ev.ok) {
      sim.status = "error";
      sim.error = ev.reason;
      sim.summary = `Detenido: ${ev.label}.`;
      if (sim.kind === "ping" || sim.kind === "ping6") {
        recordEvidence(next, { kind: sim.kind, srcId: sim.sourceId, dstId: sim.targetId, cmd: `${sim.kind} ${findNode(next, sim.sourceId)?.label || sim.sourceId} -> ${findNode(next, sim.targetId)?.label || sim.targetId}`, ok: false, hasArp: sim.hasArp, hasIcmp: false, cacheHit: sim.cacheHit });
      }
    } else if (sim.cursor === sim.events.length - 1) {
      sim.status = "done";
      sim.summary = `Completado (${sim.events.length} eventos).`;
      if (sim.kind === "ping" || sim.kind === "ping6") {
        recordEvidence(next, { kind: sim.kind, srcId: sim.sourceId, dstId: sim.targetId, cmd: `${sim.kind} ${findNode(next, sim.sourceId)?.label || sim.sourceId} -> ${findNode(next, sim.targetId)?.label || sim.targetId}`, ok: true, hasArp: sim.hasArp, hasIcmp: true, cacheHit: sim.cacheHit });
      }
    } else {
      sim.status = "running";
      sim.summary = `Paso ${sim.cursor + 1}/${sim.events.length}: ${ev.label}.`;
    }
    return { ok: true, state: next, event: ev };
  }

  function runAll(state) {
    let cur = clone(state);
    while (cur.simulation.cursor < cur.simulation.events.length - 1) {
      cur = stepSimulation(cur).state;
    }
    return cur;
  }

  function resetSimulation(state, { clearCaches = true } = {}) {
    const next = clone(state);
    next.simulation = emptySim();
    if (clearCaches) {
      next.arpCache = {};
      next.ndpCache = {};
      next.macTables = {};
    }
    return next;
  }

  // ---------- Consola didáctica (subconjunto inspirado en IOS / cliente) ----------
  function runCommand(state, nodeId, rawCmd) {
    let next = clone(state);
    const node = findNode(next, nodeId);
    const cmd = String(rawCmd || "").trim();
    if (!node) return { ok: false, state, output: "Equipo no encontrado." };
    const push = (kind, text) => {
      next.consoleHistory[nodeId] = next.consoleHistory[nodeId] || [];
      next.consoleHistory[nodeId].push({ kind, text });
    };
    push("cmd", `${node.label}> ${cmd}`);
    if (!cmd) return { ok: true, state: next, output: "" };
    const low = cmd.toLowerCase();

    if (low === "clear" || low === "cls") {
      next.consoleHistory[nodeId] = [];
      return { ok: true, state: next, output: "" };
    }
    if (low === "help") {
      const txt = "Comandos: ping <ip|host>, ping6 <ipv6|host>, ipconfig, arp -a, ipv6 neighbors, dhcp renew, nslookup <nombre>, show mac address-table, show vlan brief, show ip interface brief, show ip route, clear";
      push("out", txt);
      return { ok: true, state: next, output: txt };
    }
    if (low === "ipconfig" || low === "ip a") {
      const txt = node.type === "pc" || node.type === "server"
        ? `${node.label}: IPv4 ${node.ip || "sin asignar"}/${node.prefix || 24} (${node.ipSource || "static"}) · GW ${node.gateway || "—"} · DNS ${node.dns && typeof node.dns === "string" ? node.dns : "—"} · IPv6 ${node.ipv6 ? `${compressIpv6(node.ipv6)}/${node.ipv6Prefix || 64}` : "—"}`
        : `${node.label}: equipo de red (${node.type})`;
      push("out", txt);
      return { ok: true, state: next, output: txt };
    }
    if (low === "arp -a" || low === "arp") {
      const tbl = next.arpCache[nodeId] || {};
      const lines = Object.entries(tbl).map(([ip, mac]) => `  ${ip.padEnd(15, " ")} ${mac}  dinámica`);
      const txt = lines.length ? lines.join("\n") : "Tabla ARP vacía.";
      push("out", txt);
      return { ok: true, state: next, output: txt };
    }
    if (low === "ipv6 neighbors") {
      const tbl = next.ndpCache[nodeId] || {};
      const lines = Object.entries(tbl).map(([ip, mac]) => `  ${compressIpv6(ip)}  ${mac}  REACHABLE`);
      const txt = lines.length ? lines.join("\n") : "Tabla de vecinos NDP vacía.";
      push("out", txt);
      return { ok: true, state: next, output: txt };
    }
    if (low === "show mac address-table") {
      const sw = node.type === "switch" ? node : next.nodes.find((n) => n.type === "switch");
      const tbl = (sw && next.macTables[sw.id]) || {};
      const lines = [];
      for (const [vlan, entries] of Object.entries(tbl)) {
        for (const [mac, port] of Object.entries(entries)) lines.push(`  VLAN ${vlan}  ${mac}  DYNAMIC  ${port}`);
      }
      const txt = lines.length ? `${sw.label}:\n${lines.join("\n")}` : `${sw?.label || "Switch"}: tabla MAC vacía (envía tráfico para aprender).`;
      push("out", txt);
      return { ok: true, state: next, output: txt };
    }
    if (low === "show vlan brief") {
      const sw = node.type === "switch" ? node : next.nodes.find((n) => n.type === "switch");
      if (!sw) { push("err", "No hay switch en la topología."); return { ok: false, state: next }; }
      const lines = next.links.filter((l) => l.from === sw.id || l.to === sw.id).map((l) => {
        const port = l.from === sw.id ? l.fromPort : l.toPort;
        const peer = findNode(next, l.from === sw.id ? l.to : l.from)?.label || "?";
        return l.mode === "trunk"
          ? `  ${port} -> ${peer}  TRUNK  allowed=${(l.allowedVlans || [1]).join(",")}`
          : `  ${port} -> ${peer}  ACCESS VLAN ${l.vlan || 1}`;
      });
      const txt = `${sw.label}:\n${lines.join("\n") || "  (sin enlaces)"}`;
      push("out", txt);
      return { ok: true, state: next, output: txt };
    }
    if (low === "show ip interface brief") {
      const r = node.type === "router" ? node : next.nodes.find((n) => n.type === "router");
      if (!r) { push("err", "No hay router en la topología."); return { ok: false, state: next }; }
      const lines = (r.interfaces || []).map((i) => `  ${i.name.padEnd(8, " ")} ${(i.ip || "unassigned").padEnd(16, " ")} /${i.prefix || "-"}  ${i.up ? "up/up" : "down/down"}`);
      const txt = `${r.label}:\n${lines.join("\n") || "  (sin interfaces)"}`;
      push("out", txt);
      return { ok: true, state: next, output: txt };
    }
    if (low === "show ip route") {
      const r = node.type === "router" ? node : next.nodes.find((n) => n.type === "router");
      if (!r) { push("err", "No hay router en la topología."); return { ok: false, state: next }; }
      const lines = [];
      for (const i of r.interfaces || []) {
        if (i.up && i.ip) {
          const info = ipv4Info(i.ip, i.prefix);
          if (info) lines.push(`  C  ${info.network}/${info.prefix} conectada (${i.name})`);
        }
      }
      for (const rt of r.staticRoutes || []) {
        lines.push(`  S  ${rt.dst}/${rt.prefix} vía ${rt.nextHop}`);
      }
      const txt = `${r.label}:\n${lines.join("\n") || "  (sin rutas)"}`;
      push("out", txt);
      return { ok: true, state: next, output: txt };
    }
    if (low === "dhcp renew") {
      const res = runDhcpLease(next, node.id);
      next = res.state;
      const msg = res.ok ? `DHCP ACK: ${res.ip} asignada correctamente.` : `DHCP fallo: ${res.error}`;
      next.consoleHistory[nodeId] = next.consoleHistory[nodeId] || [];
      next.consoleHistory[nodeId].push({ kind: res.ok ? "ok" : "err", text: msg });
      return { ok: res.ok, state: next, output: msg };
    }
    const nsMatch = cmd.match(/^nslookup\s+(\S+)$/i);
    if (nsMatch) {
      const res = resolveDns(next, node.id, nsMatch[1]);
      next = res.state;
      const msg = res.ok ? `${nsMatch[1]} -> ${res.ip}` : `DNS fallo: ${res.error}`;
      next.consoleHistory[nodeId] = next.consoleHistory[nodeId] || [];
      next.consoleHistory[nodeId].push({ kind: res.ok ? "ok" : "err", text: msg });
      return { ok: res.ok, state: next, output: msg };
    }
    const ping6Match = cmd.match(/^ping6\s+(\S+)$/i);
    if (ping6Match) {
      const arg = ping6Match[1];
      const byName = next.nodes.find((n) => n.label.toLowerCase() === arg.toLowerCase());
      const res = tracePing6(next, node.id, byName ? byName.id : arg);
      next = runAll(res.state);
      const last = next.simulation.events[next.simulation.events.length - 1];
      const ok = next.simulation.status === "done";
      const msg = ok ? `ICMPv6 Echo Reply recibido desde ${arg} (1 ms).` : `ICMPv6 fallo (${last?.label || "Error"}): ${last?.reason || ""}`;
      next.consoleHistory[nodeId] = next.consoleHistory[nodeId] || [];
      next.consoleHistory[nodeId].push({ kind: ok ? "ok" : "err", text: msg });
      return { ok, state: next, output: msg };
    }
    const pingMatch = cmd.match(/^ping\s+(\S+)$/i);
    if (pingMatch) {
      const arg = pingMatch[1];
      const target = next.nodes.find((n) => (n.ip && n.ip === arg) || n.label.toLowerCase() === arg.toLowerCase() || n.id === arg.toLowerCase());
      if (!target) {
        const msg = `No se encontró el destino '${arg}'.`;
        push("err", msg);
        return { ok: false, state: next, output: msg };
      }
      const res = tracePing(next, node.id, target.id);
      next = runAll(res.state);
      const last = next.simulation.events[next.simulation.events.length - 1];
      const ok = next.simulation.status === "done";
      const msg = ok ? `Respuesta desde ${target.ip}: tiempo=1ms TTL=${last?.ttl || 64}` : `Fallo (${last?.label || "Error"}): ${last?.reason || ""}`;
      next.consoleHistory[nodeId] = next.consoleHistory[nodeId] || [];
      next.consoleHistory[nodeId].push({ kind: ok ? "ok" : "err", text: msg });
      return { ok, state: next, output: msg };
    }

    const msg = `Comando no reconocido: '${cmd}'. Escribe 'help'.`;
    push("err", msg);
    return { ok: false, state: next, output: msg };
  }

  return {
    parseIpv4, formatIpv4, isValidPrefix, ipv4Info, sameSubnet, subnetsOverlap, subnetInside,
    expandIpv6, compressIpv6, sameIpv6, isValidIpv6, sameIpv6Prefix64,
    CABLE_TYPES, portCanonicalId, portDisplayName, listInterfaces, getPortStatuses, canConnectPort, nextFreePort,
    createState, defaultLan, emptySim, findNode, findLink,
    addNode, moveNode, connectNodes, removeLink, removeNode, updateNode, updateLink,
    linkAllowsVlan, nodeVlan, findL2Path, broadcastDomain, findDuplicateIpv6,
    tracePing, tracePing6, runDhcpLease, resolveDns, stepSimulation, runAll, resetSimulation, runCommand, recordEvidence,
  };
});
