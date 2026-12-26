/* Motor de simulación de red (L2/L3 básico) desacoplado de la vista.
 * Diseñado con estructuras JSON puras y deterministas para facilitar
 * una futura migración directa a Rust / WebAssembly.
 */
(function (root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.NetSimEngine = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function () {
  "use strict";

  function parseIpv4(str) {
    if (typeof str !== "string") return null;
    const parts = str.trim().split(".");
    if (parts.length !== 4) return null;
    let out = 0;
    for (const part of parts) {
      if (!/^\d{1,3}$/.test(part)) return null;
      const n = Number(part);
      if (n < 0 || n > 255) return null;
      out = ((out << 8) | n) >>> 0;
    }
    return out;
  }

  function isValidPrefix(prefix) {
    const n = Number(prefix);
    return Number.isInteger(n) && n >= 8 && n <= 30;
  }

  function maskFromPrefix(prefix) {
    const p = isValidPrefix(prefix) ? Number(prefix) : 24;
    return p === 0 ? 0 : (0xffffffff << (32 - p)) >>> 0;
  }

  function sameSubnet(ipA, prefixA, ipB, prefixB) {
    const a = parseIpv4(ipA);
    const b = parseIpv4(ipB);
    if (a === null || b === null) return false;
    const mA = maskFromPrefix(prefixA);
    const mB = maskFromPrefix(prefixB);
    return ((a & mA) >>> 0) === ((b & mA) >>> 0) && ((a & mB) >>> 0) === ((b & mB) >>> 0);
  }

  function macForNumber(num) {
    const hex = Math.max(1, Number(num) || 1).toString(16).toUpperCase().padStart(2, "0");
    return `02:AA:00:00:00:${hex}`;
  }

  function cloneState(state) {
    return JSON.parse(JSON.stringify(state));
  }

  function formatStepTime(index) {
    const totalSec = 14 * 3600 + 23 * 60 + index;
    const hh = String(Math.floor(totalSec / 3600) % 24).padStart(2, "0");
    const mm = String(Math.floor((totalSec % 3600) / 60)).padStart(2, "0");
    const ss = String(totalSec % 60).padStart(2, "0");
    return `${hh}:${mm}:${ss}`;
  }

  function createIdleSimulation() {
    return {
      status: "idle", // idle | ready | running | done | error
      sourceId: "pc-1",
      targetId: "pc-2",
      events: [],
      cursor: -1,
      error: null,
      lastStopNodeId: null,
      summary: "Listo para iniciar una prueba de conectividad.",
    };
  }

  function createDefaultState() {
    return {
      version: 1,
      nextNodeSeq: 3,
      nextLinkSeq: 3,
      nodes: [
        {
          id: "pc-1",
          type: "pc",
          label: "PC-1",
          ip: "192.168.1.10",
          prefix: 24,
          gateway: "",
          mac: macForNumber(1),
          x: 18,
          y: 50,
        },
        {
          id: "sw-0",
          type: "switch",
          label: "Switch-0",
          ports: 24,
          mac: macForNumber(100),
          x: 50,
          y: 50,
        },
        {
          id: "pc-2",
          type: "pc",
          label: "PC-2",
          ip: "192.168.1.20",
          prefix: 24,
          gateway: "",
          mac: macForNumber(2),
          x: 82,
          y: 50,
        },
      ],
      links: [
        { id: "lnk-1", from: "pc-1", to: "sw-0", fromPort: "Fa0/1", toPort: "Fa0/1" },
        { id: "lnk-2", from: "sw-0", to: "pc-2", fromPort: "Fa0/2", toPort: "Fa0/2" },
      ],
      arpCache: {},
      simulation: createIdleSimulation(),
      consoleHistory: {
        "pc-1": [
          { kind: "out", text: "PC-1> Sesión iniciada en 192.168.1.10/24. Escribe 'ping 192.168.1.20' o 'help'." },
        ],
        "pc-2": [
          { kind: "out", text: "PC-2> Sesión iniciada en 192.168.1.20/24. Escribe 'ping 192.168.1.10' o 'help'." },
        ],
      },
    };
  }

  function nextFreePort(state, nodeId) {
    const used = new Set();
    for (const l of state.links) {
      if (l.from === nodeId) used.add(l.fromPort);
      if (l.to === nodeId) used.add(l.toPort);
    }
    for (let i = 1; i <= 24; i++) {
      const candidate = `Fa0/${i}`;
      if (!used.has(candidate)) return candidate;
    }
    return `Fa0/${used.size + 1}`;
  }

  function nextFreeIp(state) {
    const used = new Set(state.nodes.filter((n) => n.type === "pc").map((n) => n.ip));
    for (let host = 10; host <= 250; host += 10) {
      const candidate = `192.168.1.${host}`;
      if (!used.has(candidate)) return candidate;
    }
    for (let host = 1; host <= 254; host++) {
      const candidate = `192.168.1.${host}`;
      if (!used.has(candidate)) return candidate;
    }
    return "192.168.1.99";
  }

  function findNode(state, id) {
    return state.nodes.find((n) => n.id === id) || null;
  }

  function addNode(state, type) {
    if (type === "router") {
      return { ok: false, state, error: "Router está deshabilitado en esta primera versión (solo LAN capa 2)." };
    }
    if (type !== "pc" && type !== "switch") {
      return { ok: false, state, error: `Tipo de equipo no soportado: ${type}.` };
    }
    const next = cloneState(state);
    const seq = next.nextNodeSeq++;
    const xOffset = ((seq % 4) - 1.5) * 14;
    const yOffset = type === "pc" ? (seq % 2 === 0 ? 78 : 24) : 26;
    const x = Math.min(88, Math.max(12, Math.round(50 + xOffset)));
    const y = Math.min(82, Math.max(18, yOffset));

    if (type === "pc") {
      const existingPcs = next.nodes.filter((n) => n.type === "pc").length;
      const label = `PC-${existingPcs + 1}`;
      const id = `pc-${seq}`;
      const ip = nextFreeIp(next);
      next.nodes.push({
        id,
        type: "pc",
        label,
        ip,
        prefix: 24,
        gateway: "",
        mac: macForNumber(seq),
        x,
        y,
      });
      next.consoleHistory[id] = [
        { kind: "out", text: `${label}> Sesión iniciada en ${ip}/24. Escribe 'help' para ver comandos.` },
      ];
      return { ok: true, state: next, nodeId: id };
    }

    const existingSw = next.nodes.filter((n) => n.type === "switch").length;
    const label = `Switch-${existingSw}`;
    const id = `sw-${seq}`;
    next.nodes.push({
      id,
      type: "switch",
      label,
      ports: 24,
      mac: macForNumber(100 + seq),
      x,
      y,
    });
    return { ok: true, state: next, nodeId: id };
  }

  function moveNode(state, nodeId, x, y) {
    const next = cloneState(state);
    const node = findNode(next, nodeId);
    if (!node) return { ok: false, state, error: "Equipo no encontrado." };
    node.x = Math.min(92, Math.max(8, Math.round(Number(x) * 10) / 10));
    node.y = Math.min(84, Math.max(16, Math.round(Number(y) * 10) / 10));
    return { ok: true, state: next };
  }

  function connectNodes(state, idA, idB) {
    if (!idA || !idB || idA === idB) {
      return { ok: false, state, error: "Selecciona dos equipos distintos para conectarlos." };
    }
    const next = cloneState(state);
    const a = findNode(next, idA);
    const b = findNode(next, idB);
    if (!a || !b) return { ok: false, state, error: "Uno de los equipos ya no existe." };
    const dup = next.links.some(
      (l) => (l.from === idA && l.to === idB) || (l.from === idB && l.to === idA)
    );
    if (dup) return { ok: false, state, error: `${a.label} y ${b.label} ya están conectados.` };
    const link = {
      id: `lnk-${next.nextLinkSeq++}`,
      from: idA,
      to: idB,
      fromPort: nextFreePort(next, idA),
      toPort: nextFreePort(next, idB),
    };
    next.links.push(link);
    return { ok: true, state: next, linkId: link.id };
  }

  function removeLink(state, linkId) {
    const next = cloneState(state);
    const before = next.links.length;
    next.links = next.links.filter((l) => l.id !== linkId);
    if (next.links.length === before) return { ok: false, state, error: "Cable no encontrado." };
    next.simulation = createIdleSimulation();
    next.arpCache = {};
    return { ok: true, state: next };
  }

  function removeNode(state, nodeId) {
    const next = cloneState(state);
    const node = findNode(next, nodeId);
    if (!node) return { ok: false, state, error: "Equipo no encontrado." };
    next.nodes = next.nodes.filter((n) => n.id !== nodeId);
    next.links = next.links.filter((l) => l.from !== nodeId && l.to !== nodeId);
    delete next.consoleHistory[nodeId];
    delete next.arpCache[nodeId];
    if (next.simulation.sourceId === nodeId || next.simulation.targetId === nodeId) {
      next.simulation = createIdleSimulation();
    } else {
      next.simulation = createIdleSimulation();
    }
    return { ok: true, state: next, removedLabel: node.label };
  }

  function updateNodeConfig(state, nodeId, patch) {
    const next = cloneState(state);
    const node = findNode(next, nodeId);
    if (!node) return { ok: false, state, error: "Equipo no encontrado." };

    if (typeof patch.label === "string") {
      const clean = patch.label.trim().slice(0, 20);
      if (!clean) return { ok: false, state, error: "El nombre no puede quedar vacío." };
      node.label = clean;
    }

    if (node.type === "pc") {
      if (patch.ip !== undefined) {
        if (parseIpv4(String(patch.ip)) === null) {
          return { ok: false, state, error: "Dirección IPv4 inválida (usa formato 192.168.1.10)." };
        }
        node.ip = String(patch.ip).trim();
      }
      if (patch.prefix !== undefined) {
        const p = Number(patch.prefix);
        if (!isValidPrefix(p)) {
          return { ok: false, state, error: "El prefijo debe ser un entero entre 8 y 30." };
        }
        node.prefix = p;
      }
      if (patch.gateway !== undefined) {
        const gw = String(patch.gateway).trim();
        if (gw && parseIpv4(gw) === null) {
          return { ok: false, state, error: "Puerta de enlace IPv4 inválida." };
        }
        node.gateway = gw;
      }
    }

    next.simulation = createIdleSimulation();
    next.arpCache = {};
    return { ok: true, state: next };
  }

  // BFS estrictamente de capa 2: solo reenvía por switches (nunca atraviesa otro PC).
  function findL2Path(state, sourceId, targetId) {
    const queue = [{ nodeId: sourceId, hops: [] }];
    const visited = new Set([sourceId]);
    const adjacency = new Map();

    for (const l of state.links) {
      if (!adjacency.has(l.from)) adjacency.set(l.from, []);
      if (!adjacency.has(l.to)) adjacency.set(l.to, []);
      adjacency.get(l.from).push({ to: l.to, link: l, fromPort: l.fromPort, toPort: l.toPort });
      adjacency.get(l.to).push({ to: l.from, link: l, fromPort: l.toPort, toPort: l.fromPort });
    }

    while (queue.length) {
      const cur = queue.shift();
      const neighbors = adjacency.get(cur.nodeId) || [];
      for (const edge of neighbors) {
        if (visited.has(edge.to)) continue;
        const hop = { from: cur.nodeId, to: edge.to, linkId: edge.link.id, fromPort: edge.fromPort, toPort: edge.toPort };
        if (edge.to === targetId) return { found: true, hops: [...cur.hops, hop], lastNodeId: targetId };
        const neighborNode = findNode(state, edge.to);
        if (neighborNode && neighborNode.type === "switch") {
          visited.add(edge.to);
          queue.push({ nodeId: edge.to, hops: [...cur.hops, hop] });
        }
      }
    }

    return { found: false, hops: [], lastNodeId: sourceId, adjacency };
  }

  function makeEvent(index, spec) {
    return {
      index,
      timestamp: formatStepTime(index),
      protocol: spec.protocol,
      kind: spec.kind,
      label: spec.label,
      from: spec.from,
      to: spec.to,
      linkId: spec.linkId || null,
      broadcast: Boolean(spec.broadcast),
      ttl: spec.ttl ?? null,
      seq: spec.seq ?? null,
      sent: spec.sent,
      received: spec.received,
      reason: spec.reason,
      ok: spec.ok !== false,
    };
  }

  function preparePing(state, sourceId, targetId) {
    const next = cloneState(state);
    const pcs = next.nodes.filter((n) => n.type === "pc");
    const src = findNode(next, sourceId) || pcs[0] || null;
    const dst = findNode(next, targetId) || pcs.find((n) => n.id !== src?.id) || null;

    if (!src || !dst || src.id === dst.id) {
      const events = [
        makeEvent(0, {
          protocol: "ERROR",
          kind: "ERROR_INVALID_PAIR",
          label: "Sin destino",
          from: src?.id || null,
          to: src?.id || null,
          ok: false,
          sent: "No fue posible iniciar el ping.",
          received: "Se requieren al menos dos PCs distintos en la topología.",
          reason: "Agrega o conecta un segundo PC antes de enviar una prueba ICMP.",
        }),
      ];
      next.simulation = {
        status: "ready",
        sourceId: src?.id || null,
        targetId: dst?.id || null,
        events,
        cursor: -1,
        error: "Faltan dos PCs distintos.",
        lastStopNodeId: src?.id || null,
        summary: "No se encontraron dos PCs distintos para ejecutar ping.",
      };
      return { ok: false, state: next, error: next.simulation.error };
    }

    const events = [];
    // 1. Verificar subred y puerta de enlace (Capa 3)
    if (!sameSubnet(src.ip, src.prefix, dst.ip, dst.prefix)) {
      const reasonText = src.gateway
        ? `El destino (${dst.ip}/${dst.prefix}) está fuera de ${src.ip}/${src.prefix}. En esta versión inicial no hay router activo para reenviar hacia ${src.gateway}.`
        : `${src.label} (${src.ip}/${src.prefix}) y ${dst.label} (${dst.ip}/${dst.prefix}) pertenecen a subredes distintas y ${src.label} no tiene puerta de enlace configurada.`;
      events.push(
        makeEvent(events.length, {
          protocol: "ERROR",
          kind: "ERROR_NO_GATEWAY",
          label: "Subred distinta",
          from: src.id,
          to: src.id,
          ok: false,
          sent: `${src.label} intentó enviar un paquete ICMP hacia ${dst.ip}, fuera de su subred /${src.prefix}.`,
          received: `Se detuvo localmente en ${src.label}: no hay puerta de enlace ni router que reenvíe el tráfico.`,
          reason: reasonText,
        })
      );
      next.simulation = {
        status: "ready",
        sourceId: src.id,
        targetId: dst.id,
        events,
        cursor: -1,
        error: null,
        lastStopNodeId: src.id,
        summary: `Preparado: ${src.label} → ${dst.label} (se detendrá por subred distinta sin puerta de enlace).`,
      };
      return { ok: true, state: next };
    }

    // 2. Buscar camino de capa 2
    const pathRes = findL2Path(next, src.id, dst.id);
    if (!pathRes.found) {
      const firstNeighbors = pathRes.adjacency?.get(src.id) || [];
      if (firstNeighbors.length > 0) {
        const edge = firstNeighbors[0];
        const mid = findNode(next, edge.to);
        events.push(
          makeEvent(events.length, {
            protocol: "ARP",
            kind: "ARP_REQUEST",
            label: "ARP Request",
            from: src.id,
            to: edge.to,
            linkId: edge.link.id,
            broadcast: true,
            sent: `${src.label} envió ARP Request en difusión (FF:FF:FF:FF:FF:FF) preguntando quién tiene ${dst.ip}.`,
            received: `${mid ? mid.label : "El nodo vecino"} (${edge.toPort}) recibió la solicitud, pero no existe un camino completo hacia ${dst.label}.`,
            reason: `${src.label} necesita la MAC de ${dst.ip}, pero el cable hacia ${dst.label} está desconectado.`,
          })
        );
        events.push(
          makeEvent(events.length, {
            protocol: "ERROR",
            kind: "ERROR_NO_LINK",
            label: "Cable desconectado",
            from: edge.to,
            to: edge.to,
            ok: false,
            sent: `No llegó ninguna respuesta ARP para ${dst.ip}.`,
            received: `La simulación se detuvo en ${mid ? mid.label : src.label}: enlace hacia ${dst.label} interrumpido.`,
            reason: `Revisa y conecta un cable desde ${mid ? mid.label : src.label} hasta ${dst.label} para completar la LAN.`,
          })
        );
        next.simulation = {
          status: "ready",
          sourceId: src.id,
          targetId: dst.id,
          events,
          cursor: -1,
          error: null,
          lastStopNodeId: edge.to,
          summary: `Preparado: ${src.label} → ${dst.label} (cable desconectado).`,
        };
      } else {
        events.push(
          makeEvent(events.length, {
            protocol: "ERROR",
            kind: "ERROR_NO_LINK",
            label: "Sin enlace",
            from: src.id,
            to: src.id,
            ok: false,
            sent: `${src.label} intentó emitir ARP Request para ${dst.ip}.`,
            received: `No salió de ${src.label}: el equipo no tiene ningún cable conectado.`,
            reason: `Usa la herramienta Cable para conectar ${src.label} con un Switch o con ${dst.label}.`,
          })
        );
        next.simulation = {
          status: "ready",
          sourceId: src.id,
          targetId: dst.id,
          events,
          cursor: -1,
          error: null,
          lastStopNodeId: src.id,
          summary: `Preparado: ${src.label} no tiene cables conectados.`,
        };
      }
      return { ok: true, state: next };
    }

    // 3. Secuencia válida: ARP Request (broadcast) -> ARP Reply (unicast) -> ICMP Request -> ICMP Reply
    const hops = pathRes.hops;
    const revHops = [...hops].reverse().map((h) => ({
      from: h.to,
      to: h.from,
      linkId: h.linkId,
      fromPort: h.toPort,
      toPort: h.fromPort,
    }));

    // ARP Request por cada salto
    for (const h of hops) {
      const fromNode = findNode(next, h.from);
      const toNode = findNode(next, h.to);
      events.push(
        makeEvent(events.length, {
          protocol: "ARP",
          kind: "ARP_REQUEST",
          label: "ARP Request",
          from: h.from,
          to: h.to,
          linkId: h.linkId,
          broadcast: true,
          sent: `${fromNode.label} (${h.fromPort}) envió ARP Request en difusión (FF:FF:FF:FF:FF:FF): ¿quién tiene ${dst.ip}?`,
          received: toNode.type === "switch"
            ? `${toNode.label} (${h.toPort}) recibió la difusión y reenvía el ARP Request por sus puertos activos.`
            : `${toNode.label} (${h.toPort}) reconoció que ${dst.ip} es su propia IP.`,
          reason: `${src.label} necesita conocer la MAC de ${dst.label} antes de construir la trama ICMP.`,
        })
      );
    }

    // ARP Reply por camino inverso
    for (const h of revHops) {
      const fromNode = findNode(next, h.from);
      const toNode = findNode(next, h.to);
      events.push(
        makeEvent(events.length, {
          protocol: "ARP",
          kind: "ARP_REPLY",
          label: "ARP Reply",
          from: h.from,
          to: h.to,
          linkId: h.linkId,
          broadcast: false,
          sent: `${fromNode.label} (${h.fromPort}) envió ARP Reply unicast: ${dst.ip} está en ${dst.mac}.`,
          received: toNode.id === src.id
            ? `${toNode.label} (${h.toPort}) guardó ${dst.ip} → ${dst.mac} en su caché ARP.`
            : `${toNode.label} (${h.toPort}) aprendió la MAC de ${dst.label} y reenvió la respuesta hacia ${src.label}.`,
          reason: "Con la MAC aprendida, los siguientes paquetes ICMP viajan dirigidos sin inundar la red.",
        })
      );
    }

    // ICMP Echo Request
    for (const h of hops) {
      const fromNode = findNode(next, h.from);
      const toNode = findNode(next, h.to);
      events.push(
        makeEvent(events.length, {
          protocol: "ICMP",
          kind: "ICMP_ECHO_REQUEST",
          label: "ICMP Echo Request",
          from: h.from,
          to: h.to,
          linkId: h.linkId,
          ttl: 64,
          seq: 1,
          sent: `${fromNode.label} (${h.fromPort}) envió ICMP Echo Request (TTL 64, seq=1) de ${src.ip} a ${dst.ip}.`,
          received: toNode.id === dst.id
            ? `${toNode.label} (${h.toPort}) recibió la solicitud Echo y prepara la respuesta.`
            : `${toNode.label} (${h.toPort}) consultó su tabla MAC y reenvió la trama hacia ${dst.label}.`,
          reason: "Capa 3 comprueba que el destino responde a mensajes de diagnóstico ICMP.",
        })
      );
    }

    // ICMP Echo Reply
    for (const h of revHops) {
      const fromNode = findNode(next, h.from);
      const toNode = findNode(next, h.to);
      events.push(
        makeEvent(events.length, {
          protocol: "ICMP",
          kind: "ICMP_ECHO_REPLY",
          label: "ICMP Echo Reply",
          from: h.from,
          to: h.to,
          linkId: h.linkId,
          ttl: 64,
          seq: 1,
          sent: `${fromNode.label} (${h.fromPort}) envió ICMP Echo Reply (TTL 64, seq=1) hacia ${src.ip}.`,
          received: toNode.id === src.id
            ? `${toNode.label} (${h.toPort}) recibió la respuesta en 1 ms. Ping exitoso.`
            : `${toNode.label} (${h.toPort}) reenvió el Echo Reply hacia ${src.label}.`,
          reason: "Confirma conectividad bidireccional completa entre ambos equipos.",
        })
      );
    }

    next.simulation = {
      status: "ready",
      sourceId: src.id,
      targetId: dst.id,
      events,
      cursor: -1,
      error: null,
      lastStopNodeId: null,
      summary: `Simulación preparada (${events.length} eventos): ARP seguido de ICMP entre ${src.label} y ${dst.label}.`,
    };
    return { ok: true, state: next };
  }

  function stepSimulation(state) {
    const next = cloneState(state);
    const sim = next.simulation;
    if (!sim || !Array.isArray(sim.events) || sim.events.length === 0) {
      return { ok: false, state: next, event: null, error: "Primero pulsa Enviar ping para preparar la simulación." };
    }
    if (sim.cursor >= sim.events.length - 1) {
      return { ok: false, state: next, event: sim.events[sim.cursor], error: "No quedan más eventos en esta simulación." };
    }
    sim.cursor += 1;
    const ev = sim.events[sim.cursor];

    // Actualizar caché ARP cuando llega el ARP Reply al origen
    if (ev.kind === "ARP_REPLY" && ev.to === sim.sourceId) {
      const dst = findNode(next, sim.targetId);
      if (dst && dst.type === "pc") {
        next.arpCache[sim.sourceId] = { ...(next.arpCache[sim.sourceId] || {}), [dst.ip]: dst.mac };
      }
    }

    if (!ev.ok) {
      sim.status = "error";
      sim.error = ev.reason;
      sim.summary = `Detenido en ${findNode(next, ev.to)?.label || ev.to}: ${ev.label}.`;
    } else if (sim.cursor === sim.events.length - 1) {
      sim.status = "done";
      sim.error = null;
      sim.summary = `Ping completado (${sim.events.length} eventos): ARP resuelto e intercambio ICMP exitoso.`;
    } else {
      sim.status = "running";
      sim.error = null;
      sim.summary = `Paso ${sim.cursor + 1} de ${sim.events.length}: ${ev.label}.`;
    }
    return { ok: true, state: next, event: ev };
  }

  function resetSimulation(state) {
    const next = cloneState(state);
    next.arpCache = {};
    next.simulation = createIdleSimulation();
    return { ok: true, state: next };
  }

  function runConsoleCommand(state, pcId, rawCmd) {
    const cmd = String(rawCmd || "").trim();
    let next = cloneState(state);
    const pc = findNode(next, pcId);
    if (!pc || pc.type !== "pc") {
      return { ok: false, state: next, error: "Selecciona un PC válido." };
    }
    const log = (next.consoleHistory[pc.id] = next.consoleHistory[pc.id] || []);
    log.push({ kind: "cmd", text: `${pc.label}> ${cmd}` });

    if (!cmd) return { ok: true, state: next };
    const lower = cmd.toLowerCase();

    if (lower === "clear" || lower === "cls") {
      next.consoleHistory[pc.id] = [];
      return { ok: true, state: next };
    }

    if (lower === "help") {
      log.push({ kind: "out", text: "Comandos: ping <ip|nombre>, ipconfig, arp -a, clear, help" });
      return { ok: true, state: next };
    }

    if (lower === "ipconfig" || lower === "ip a") {
      log.push({ kind: "out", text: `${pc.label}: IPv4 ${pc.ip}/${pc.prefix} · MAC ${pc.mac} · Gateway ${pc.gateway || "(sin configurar)"}` });
      return { ok: true, state: next };
    }

    if (lower === "arp -a" || lower === "arp") {
      const table = next.arpCache[pc.id] || {};
      const entries = Object.entries(table);
      if (!entries.length) {
        log.push({ kind: "out", text: "Tabla ARP vacía. Ejecuta un ping para resolver direcciones." });
      } else {
        for (const [ip, mac] of entries) {
          log.push({ kind: "out", text: `  ${ip.padEnd(15, " ")} ${mac}   dinámica` });
        }
      }
      return { ok: true, state: next };
    }

    const pingMatch = cmd.match(/^ping\s+(\S+)$/i);
    if (pingMatch) {
      const targetArg = pingMatch[1];
      const target = next.nodes.find(
        (n) => n.type === "pc" && (n.ip === targetArg || n.label.toLowerCase() === targetArg.toLowerCase() || n.id === targetArg.toLowerCase())
      );
      if (!target) {
        log.push({ kind: "err", text: `No se encontró un PC con IP o nombre '${targetArg}'.` });
        return { ok: false, state: next, error: "Destino desconocido." };
      }
      const prep = preparePing(next, pc.id, target.id);
      next = prep.state;
      // Avanzar todos los eventos para dejar el resultado visible y sincronizado con las otras pestañas
      const total = next.simulation.events.length;
      for (let i = 0; i < total; i++) {
        next = stepSimulation(next).state;
      }
      const outLog = (next.consoleHistory[pc.id] = next.consoleHistory[pc.id] || []);
      const last = next.simulation.events[next.simulation.events.length - 1];
      if (next.simulation.status === "done") {
        outLog.push({ kind: "out", text: `Haciendo ping a ${target.ip} desde ${pc.ip}:` });
        outLog.push({ kind: "ok", text: `Respuesta desde ${target.ip}: bytes=32 tiempo=1ms TTL=64 (ARP resuelto -> ICMP OK)` });
        outLog.push({ kind: "out", text: `Paquetes: enviados = 1, recibidos = 1, perdidos = 0 (0% perdidos)` });
      } else {
        outLog.push({ kind: "out", text: `Haciendo ping a ${target.ip} desde ${pc.ip}:` });
        outLog.push({ kind: "err", text: `Fallo (${last?.label || "Error"}): ${last?.reason || next.simulation.summary}` });
      }
      return { ok: true, state: next };
    }

    log.push({ kind: "err", text: `Comando no reconocido: '${cmd}'. Escribe 'help'.` });
    return { ok: false, state: next };
  }

  return {
    parseIpv4,
    isValidPrefix,
    sameSubnet,
    createDefaultState,
    createIdleSimulation,
    addNode,
    moveNode,
    connectNodes,
    removeLink,
    removeNode,
    updateNodeConfig,
    findL2Path,
    preparePing,
    stepSimulation,
    resetSimulation,
    runConsoleCommand,
  };
});
