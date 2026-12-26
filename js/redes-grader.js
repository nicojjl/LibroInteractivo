/* Evaluador determinista puro de los 8 certámenes prácticos de Redes de computadoras.
 * Rúbrica estándar: 40 pts funcionamiento + 30 pts restricciones + 30 pts evidencias = 100 pts.
 */
(function (root, factory) {
  const api = factory(
    typeof module === "object" && module.exports ? require("./redes-engine.js") : root.RedesEngine
  );
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.RedesGrader = api;
})(typeof globalThis !== "undefined" ? globalThis : window, function (E) {
  "use strict";

  function pingOk(state, srcId, dstId) {
    const prep = E.tracePing(E.resetSimulation(state, { clearCaches: true }), srcId, dstId);
    if (!prep.ok) return { ok: false, last: null };
    const end = E.runAll(prep.state);
    return {
      ok: end.simulation.status === "done",
      events: end.simulation.events,
      last: end.simulation.events[end.simulation.events.length - 1] || null,
    };
  }

  function ping6Ok(state, srcId, dstId) {
    const prep = E.tracePing6(E.resetSimulation(state, { clearCaches: true }), srcId, dstId);
    if (!prep.ok) return { ok: false, last: null };
    const end = E.runAll(prep.state);
    return {
      ok: end.simulation.status === "done",
      events: end.simulation.events,
      last: end.simulation.events[end.simulation.events.length - 1] || null,
    };
  }

  function scoreEvidence(lab, answers) {
    const prompts = lab.evidencePrompts || [];
    const maxPts = 30;
    if (!prompts.length) return { points: maxPts, max: maxPts, checks: [] };
    const per = maxPts / prompts.length;
    let earned = 0;
    const checks = prompts.map((p) => {
      const picked = answers?.[p.id] || "";
      const ok = Boolean(picked && picked === p.correct);
      if (ok) earned += per;
      return {
        section: "evidence",
        label: p.prompt,
        ok,
        points: ok ? Math.round(per) : 0,
        max: Math.round(per),
        detail: ok ? "Evidencia correcta." : `Pendiente de sustentar: ${p.hint || "revisa la salida del simulador."}`,
      };
    });
    return { points: Math.round(earned), max: maxPts, checks };
  }

  function buildCheck(section, label, ok, max, detail) {
    return { section, label, ok: Boolean(ok), points: ok ? max : 0, max, detail };
  }

  function evaluateM01(state) {
    const func = [];
    const cons = [];
    const p12 = pingOk(state, "pc-1", "pc-2");
    const p13 = pingOk(state, "pc-1", "pc-3");
    func.push(buildCheck("functioning", "PC-1 comunica con PC-2 por ICMP", p12.ok, 20, p12.ok ? "Echo Reply recibido." : (p12.last?.reason || "Sin comunicación.")));
    func.push(buildCheck("functioning", "PC-1 comunica con PC-3 por ICMP", p13.ok, 20, p13.ok ? "Echo Reply recibido." : (p13.last?.reason || "Conecta y configura PC-3.")));

    const pcs = ["pc-1", "pc-2", "pc-3"].map((id) => E.findNode(state, id)).filter(Boolean);
    const sameNet = pcs.length === 3 && pcs.every((p) => p.ip && p.prefix === 24 && E.sameSubnet(p.ip, p.prefix, "192.168.10.1", 24));
    const uniqueIps = new Set(pcs.map((p) => p.ip)).size === 3;
    const connected = pcs.every((p) => state.links.some((l) => l.from === p.id || l.to === p.id));
    cons.push(buildCheck("constraints", "Los 3 PCs están en 192.168.10.0/24 con IP única", sameNet && uniqueIps, 15, sameNet && uniqueIps ? "Subred /24 y direcciones únicas correctas." : "Revisa que las 3 IPs sean distintas y pertenezcan a 192.168.10.0/24."));
    cons.push(buildCheck("constraints", "Los 3 PCs están cableados al switch (cualquier puerto válido)", connected, 15, connected ? "Enlaces activos en todos los PCs." : "Falta cablear al menos un PC."));
    return { func, cons };
  }

  function evaluateM02(state) {
    const func = [];
    const cons = [];
    const p = pingOk(state, "pc-1", "pc-2");
    func.push(buildCheck("functioning", "LAN reparada: PC-1 → Switch-0 → PC-2 responde ping", p.ok, 25, p.ok ? "Conectividad restaurada." : (p.last?.reason || "Falta reparar el enlace.")));
    const secondRun = (() => {
      let s = E.resetSimulation(state, { clearCaches: true });
      s = E.runAll(E.tracePing(s, "pc-1", "pc-2").state);
      const firstArp = s.simulation.events.some((e) => e.kind === "ARP_REQUEST");
      s = E.runAll(E.tracePing(s, "pc-1", "pc-2").state);
      const secondArp = s.simulation.events.some((e) => e.kind === "ARP_REQUEST");
      return { firstArp, secondArp, learned: Object.keys(s.macTables["sw-0"]?.["1"] || {}).length >= 2 };
    })();
    func.push(buildCheck("functioning", "Switch aprende MACs y el 2.º ping omite ARP", secondRun.firstArp && !secondRun.secondArp, 15, secondRun.firstArp && !secondRun.secondArp ? "1.º ping usó ARP; 2.º reutilizó caché." : "Asegura conectividad para poblar caché ARP y tabla MAC."));

    cons.push(buildCheck("constraints", "Tabla MAC del switch con origen aprendido", secondRun.learned, 15, secondRun.learned ? "El switch aprendió al menos 2 MACs." : "Falta tráfico bidireccional por Switch-0."));
    const sameNet = E.sameSubnet(E.findNode(state, "pc-1")?.ip, 24, E.findNode(state, "pc-2")?.ip, 24);
    cons.push(buildCheck("constraints", "Ambos equipos permanecen en la misma subred LAN", sameNet, 15, sameNet ? "Dominio de broadcast válido." : "Ambos PCs deben estar en la misma subred."));
    return { func, cons };
  }

  function evaluateM03(state) {
    const func = [];
    const cons = [];
    const l1a = E.findNode(state, "pc-a1");
    const l1b = E.findNode(state, "pc-a2");
    const l2a = E.findNode(state, "pc-b1");
    const l2b = E.findNode(state, "pc-b2");
    const pa = pingOk(state, "pc-a1", "pc-a2");
    const pb = pingOk(state, "pc-b1", "pc-b2");
    func.push(buildCheck("functioning", "Laboratorio A comunica internamente", pa.ok, 20, pa.ok ? "Ping A1 ↔ A2 OK." : (pa.last?.reason || "Revisa subred A.")));
    func.push(buildCheck("functioning", "Laboratorio B comunica internamente", pb.ok, 20, pb.ok ? "Ping B1 ↔ B2 OK." : (pb.last?.reason || "Revisa subred B.")));

    const infoA = l1a && E.ipv4Info(l1a.ip, l1a.prefix);
    const infoB = l2a && E.ipv4Info(l2a.ip, l2a.prefix);
    const inside = Boolean(infoA && infoB && E.subnetInside(infoA.network, infoA.prefix, "10.20.0.0", 24) && E.subnetInside(infoB.network, infoB.prefix, "10.20.0.0", 24));
    const capOk = Boolean(infoA && infoB && infoA.usableHosts >= 50 && infoB.usableHosts >= 25);
    const disjoint = Boolean(infoA && infoB && !E.subnetsOverlap(infoA.network, infoA.prefix, infoB.network, infoB.prefix));
    const pairConsistent = Boolean(l1a && l1b && l2a && l2b && E.sameSubnet(l1a.ip, l1a.prefix, l1b.ip, l1b.prefix) && E.sameSubnet(l2a.ip, l2a.prefix, l2b.ip, l2b.prefix) && l1a.ip !== l1b.ip && l2a.ip !== l2b.ip);
    const notNetOrBcast = [l1a, l1b, l2a, l2b].every((p) => {
      if (!p) return false;
      const inf = E.ipv4Info(p.ip, p.prefix);
      return inf && p.ip !== inf.network && p.ip !== inf.broadcast;
    });
    cons.push(buildCheck("constraints", "Ambas subredes están dentro de 10.20.0.0/24 y son disjuntas", inside && disjoint, 15, inside && disjoint ? `A=${infoA.network}/${infoA.prefix}, B=${infoB.network}/${infoB.prefix} sin solapamiento.` : "Las subredes deben caber en 10.20.0.0/24 y NO solaparse."));
    cons.push(buildCheck("constraints", "Capacidad suficiente (A≥50, B≥25 hosts) y direcciones de host válidas", capOk && pairConsistent && notNetOrBcast, 15, capOk && pairConsistent && notNetOrBcast ? "Prefijos y hosts válidos." : "Revisa prefijos (ej. /26 y /27), consistencia interna y que no sean red/broadcast."));
    return { func, cons };
  }

  function evaluateM04(state) {
    const func = [];
    const cons = [];
    const fwd = pingOk(state, "pc-norte", "pc-sur");
    const rev = pingOk(state, "pc-sur", "pc-norte");
    func.push(buildCheck("functioning", "Ping bidireccional Norte → Sur", fwd.ok, 20, fwd.ok ? "Ida y retorno operativos." : (fwd.last?.label || "Falló la ruta.")));
    func.push(buildCheck("functioning", "Ping bidireccional Sur → Norte", rev.ok, 20, rev.ok ? "Retorno y entrada confirmados." : (rev.last?.label || "Falló la ruta de retorno.")));

    const r1 = E.findNode(state, "r-norte");
    const r2 = E.findNode(state, "r-sur");
    const ifUp = Boolean(r1 && r2 && r1.interfaces.every((i) => i.up) && r2.interfaces.every((i) => i.up));
    const hasRoutes = Boolean(r1?.staticRoutes?.length >= 1 && r2?.staticRoutes?.length >= 1);
    cons.push(buildCheck("constraints", "Interfaces activas (up) en ambos routers", ifUp, 15, ifUp ? "Todas las interfaces en estado up." : "Activa las interfaces caídas en los routers."));
    cons.push(buildCheck("constraints", "Rutas estáticas presentes en ambos sentidos", hasRoutes, 15, hasRoutes ? "Ambos routers conocen la sede remota." : "Configurar solo la ida no basta: añade la ruta de retorno."));
    return { func, cons };
  }

  function evaluateM05(state) {
    const func = [];
    const cons = [];
    const v10 = pingOk(state, "pc-v10-a", "pc-v10-b");
    const v20 = pingOk(state, "pc-v20-a", "pc-v20-b");
    func.push(buildCheck("functioning", "VLAN 10 comunica entre ambos switches", v10.ok, 20, v10.ok ? "Tráfico VLAN 10 cruza el troncal." : (v10.last?.reason || "Revisa puerto de acceso o VLAN 10 en el troncal.")));
    func.push(buildCheck("functioning", "VLAN 20 comunica entre ambos switches", v20.ok, 20, v20.ok ? "Tráfico VLAN 20 cruza el troncal." : (v20.last?.reason || "Revisa puerto de acceso o VLAN 20 en el troncal.")));

    const iso = pingOk(state, "pc-v10-a", "pc-v20-b");
    const trunk = E.findLink(state, "lnk-trunk");
    const trunkOk = Boolean(trunk && trunk.mode === "trunk" && trunk.allowedVlans?.includes(10) && trunk.allowedVlans?.includes(20));
    const sameNetConstraint = E.nodeVlan(state, "pc-v10-a") === 10 && E.nodeVlan(state, "pc-v10-b") === 10 && E.nodeVlan(state, "pc-v20-a") === 20 && E.nodeVlan(state, "pc-v20-b") === 20;
    cons.push(buildCheck("constraints", "Aislamiento efectivo entre VLAN 10 y VLAN 20", !iso.ok && sameNetConstraint, 15, !iso.ok && sameNetConstraint ? "No hay cruce de capa 2 entre departamentos." : "Las VLAN 10 y 20 deben quedar aisladas en L2."));
    cons.push(buildCheck("constraints", "Enlace troncal permite VLAN 10 y 20", trunkOk, 15, trunkOk ? "Troncal 802.1Q correcto." : "Habilita modo trunk y permite VLAN 10 y 20."));
    return { func, cons };
  }

  function evaluateM06(state) {
    const func = [];
    const cons = [];
    const c1 = E.findNode(state, "pc-c1");
    const c2 = E.findNode(state, "pc-c2");
    const p1 = pingOk(state, "pc-c1", "srv-1");
    const p2 = pingOk(state, "pc-c2", "srv-1");
    const dns1 = c1 ? E.resolveDns(state, "pc-c1", "portal.sala.example") : { ok: false };
    func.push(buildCheck("functioning", "Ambos clientes alcanzan el servidor por IP", p1.ok && p2.ok, 20, p1.ok && p2.ok ? "Alcance L2/L3 OK." : "Falta conectividad con el servidor."));
    func.push(buildCheck("functioning", "Resolución DNS de portal.sala.example exitosa", dns1.ok && dns1.ip === "192.168.30.10", 20, dns1.ok ? `Resuelto a ${dns1.ip}.` : (dns1.error || "Falta DNS o registro A.")));

    const dhcpOk = Boolean(c1 && c2 && c1.ipSource === "dhcp" && c2.ipSource === "dhcp" && c1.ip !== c2.ip && c1.ip && c2.ip);
    const paramsOk = Boolean(c1 && c2 && c1.gateway === "192.168.30.1" && c1.dns === "192.168.30.10" && c2.gateway === "192.168.30.1" && c2.dns === "192.168.30.10");
    cons.push(buildCheck("constraints", "IPs distintas obtenidas por DHCP (no manuales)", dhcpOk, 15, dhcpOk ? `Concesiones DHCP activas: ${c1.ip} y ${c2.ip}.` : "Una IP escrita manualmente no acredita DHCP. Ejecuta 'dhcp renew' o el botón DHCP."));
    cons.push(buildCheck("constraints", "Parámetros gateway y DNS correctos en clientes", paramsOk, 15, paramsOk ? "Parámetros DHCP entregados correctamente." : "Verifica gateway 192.168.30.1 y DNS 192.168.30.10 en el ámbito."));
    return { func, cons };
  }

  function evaluateM07(state) {
    const func = [];
    const cons = [];
    const v6 = ping6Ok(state, "pc-1", "pc-2");
    const v4 = pingOk(state, "pc-1", "pc-2");
    func.push(buildCheck("functioning", "Comunicación IPv6 operativa (NDP + ICMPv6)", v6.ok, 25, v6.ok ? "ICMPv6 Echo Reply recibido." : (v6.last?.reason || "Revisa IPv6 en ambos PCs.")));
    func.push(buildCheck("functioning", "Continuidad del servicio IPv4 (doble pila)", v4.ok, 15, v4.ok ? "IPv4 sigue operativo." : "IPv4 dejó de funcionar."));

    const p1 = E.findNode(state, "pc-1");
    const p2 = E.findNode(state, "pc-2");
    const dups = E.findDuplicateIpv6(state);
    const valid = Boolean(p1?.ipv6 && p2?.ipv6 && E.isValidIpv6(p1.ipv6) && E.isValidIpv6(p2.ipv6) && E.sameIpv6Prefix64(p1.ipv6, "2001:db8:10::1") && E.sameIpv6Prefix64(p2.ipv6, "2001:db8:10::1"));
    cons.push(buildCheck("constraints", "Direcciones IPv6 válidas dentro de 2001:db8:10::/64", valid, 15, valid ? "Prefijo /64 válido (se aceptan formas equivalentes)." : "Configura direcciones únicas en 2001:db8:10::/64."));
    cons.push(buildCheck("constraints", "Sin direcciones IPv6 duplicadas (DAD limpio)", dups.length === 0, 15, dups.length === 0 ? "Sin conflictos DAD." : `Conflicto detectado en ${dups[0].ip}.`));
    return { func, cons };
  }

  function evaluateM08(state) {
    const func = [];
    const cons = [];
    const pV10 = pingOk(state, "pc-adm1", "pc-adm2");
    const dnsOk = E.resolveDns(state, "pc-adm1", "intranet.oficina.example");
    func.push(buildCheck("functioning", "Conectividad interna de Administración (VLAN 10)", pV10.ok, 20, pV10.ok ? "VLAN 10 operativa entre switches." : (pV10.last?.reason || "Revisa enlaces y VLAN 10.")));
    func.push(buildCheck("functioning", "Servicio DNS intranet.oficina.example operativo", dnsOk.ok, 20, dnsOk.ok ? `Resuelto a ${dnsOk.ip}.` : (dnsOk.error || "Falta parámetro DNS o registro.")));

    const iso = pingOk(state, "pc-adm1", "pc-vis1");
    const c = E.findNode(state, "pc-adm2");
    const dhcpOk = Boolean(c && c.ipSource === "dhcp" && E.sameSubnet(c.ip, c.prefix, "192.168.10.1", 24));
    cons.push(buildCheck("constraints", "Visitantes (VLAN 20) aislado de Administración (VLAN 10)", !iso.ok, 15, !iso.ok ? "Aislamiento correcto." : "Visitantes no debe alcanzar VLAN 10."));
    cons.push(buildCheck("constraints", "Servicio DHCP activo y sin conflictos en PC-Adm2", dhcpOk, 15, dhcpOk ? `Concesión válida: ${c.ip}.` : "PC-Adm2 debe obtener IP válida por DHCP."));
    return { func, cons };
  }

  function gradeLab(lab, state, evidenceAnswers) {
    let base = { func: [], cons: [] };
    switch (lab.moduleId) {
      case "redes-m01": base = evaluateM01(state); break;
      case "redes-m02": base = evaluateM02(state); break;
      case "redes-m03": base = evaluateM03(state); break;
      case "redes-m04": base = evaluateM04(state); break;
      case "redes-m05": base = evaluateM05(state); break;
      case "redes-m06": base = evaluateM06(state); break;
      case "redes-m07": base = evaluateM07(state); break;
      case "redes-m08": base = evaluateM08(state); break;
      default: break;
    }
    const fPts = base.func.reduce((s, c) => s + c.points, 0);
    const cPts = base.cons.reduce((s, c) => s + c.points, 0);
    const ev = scoreEvidence(lab, evidenceAnswers);
    const total = fPts + cPts + ev.points;
    return {
      total,
      max: 100,
      passed: total >= 70 && fPts >= 30 && cPts >= 20,
      sections: {
        functioning: { points: fPts, max: 40, label: "Funcionamiento" },
        constraints: { points: cPts, max: 30, label: "Restricciones de red" },
        evidence: { points: ev.points, max: 30, label: "Evidencias de verificación" },
      },
      checks: [...base.func, ...base.cons, ...ev.checks],
    };
  }

  return { gradeLab, pingOk, ping6Ok };
});
