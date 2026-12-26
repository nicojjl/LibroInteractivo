/* Vista interactiva de laboratorios y certámenes de "Redes de computadoras".
 * Consume RedesEngine y RedesGrader; construye el DOM sin innerHTML inseguro.
 */
(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";

  function el(tag, cls, text) {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text !== undefined && text !== null) n.textContent = String(text);
    return n;
  }

  function svgEl(tag, attrs = {}) {
    const n = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
    return n;
  }

  function deviceIcon(type) {
    const svg = svgEl("svg", { viewBox: "0 0 64 40", width: "54", height: "34", "aria-hidden": "true", focusable: "false" });
    if (type === "switch") {
      svg.appendChild(svgEl("rect", { x: "4", y: "10", width: "56", height: "20", rx: "3", fill: "#ebe7df", stroke: "#4a4642", "stroke-width": "2" }));
      for (let i = 0; i < 6; i++) svg.appendChild(svgEl("rect", { x: String(10 + i * 7), y: "16", width: "4.5", height: "8", rx: "0.8", fill: "#2e2a27" }));
    } else if (type === "router") {
      svg.appendChild(svgEl("ellipse", { cx: "32", cy: "20", rx: "20", ry: "13", fill: "#ebe7df", stroke: "#4a4642", "stroke-width": "2" }));
      svg.appendChild(svgEl("path", { d: "M22 20h20M32 11v18M25 16l-4 4 4 4M39 16l4 4-4 4", fill: "none", stroke: "#963f0e", "stroke-width": "2", "stroke-linecap": "round" }));
    } else if (type === "server") {
      svg.appendChild(svgEl("rect", { x: "16", y: "4", width: "32", height: "32", rx: "3", fill: "#ebe7df", stroke: "#4a4642", "stroke-width": "2" }));
      svg.appendChild(svgEl("line", { x1: "22", y1: "12", x2: "42", y2: "12", stroke: "#4a4642", "stroke-width": "2" }));
      svg.appendChild(svgEl("line", { x1: "22", y1: "20", x2: "42", y2: "20", stroke: "#4a4642", "stroke-width": "2" }));
      svg.appendChild(svgEl("circle", { cx: "38", cy: "29", r: "2.4", fill: "#1f8a5b" }));
    } else {
      svg.appendChild(svgEl("rect", { x: "8", y: "5", width: "34", height: "22", rx: "3", fill: "#ebe7df", stroke: "#4a4642", "stroke-width": "2" }));
      svg.appendChild(svgEl("rect", { x: "12", y: "9", width: "26", height: "14", rx: "1.5", fill: "#fffcf7", stroke: "#9c948b", "stroke-width": "1" }));
      svg.appendChild(svgEl("line", { x1: "18", y1: "32", x2: "34", y2: "32", stroke: "#4a4642", "stroke-width": "2.2" }));
      svg.appendChild(svgEl("rect", { x: "45", y: "5", width: "12", height: "28", rx: "2", fill: "#ebe7df", stroke: "#4a4642", "stroke-width": "2" }));
    }
    return svg;
  }

  function mount(container, { lab, savedAttempt, onSave, onComplete, announce, isFreeLab = false } = {}) {
    const E = window.RedesEngine;
    const G = window.RedesGrader;
    if (!E || !G) {
      container.replaceChildren(el("p", "", "No se pudo cargar el motor de Redes."));
      return () => {};
    }

    const variants = Array.isArray(lab.variants) && lab.variants.length ? lab.variants : null;
    let variantId = savedAttempt?.variantId || variants?.[0]?.id || "A";
    const pickInitialTopo = () => {
      if (variants) return variants.find((v) => v.id === variantId)?.initialTopology || lab.initialTopology;
      return lab.initialTopology || E.defaultLan();
    };

    let state = savedAttempt?.topology ? E.createState(savedAttempt.topology) : E.createState(pickInitialTopo());
    let evidence = savedAttempt?.evidence ? { ...savedAttempt.evidence } : {};
    let freeReport = savedAttempt?.freeReport || "";
    let lastResult = savedAttempt?.lastResult || null;
    let submitted = Boolean(savedAttempt?.submitted);

    let activeTab = "topology"; // topology | events | console | rubric
    let tool = "select"; // select | cable | delete
    let selectedId = null;
    let cableSrcId = null;
    let broadcastView = null;
    let consoleNodeId = state.nodes.find((n) => n.type === "pc")?.id || state.nodes[0]?.id || null;
    let feedbackBanner = "";
    const caps = lab.capabilities || {};

    function persist() {
      onSave?.({
        variantId,
        topology: state,
        evidence,
        freeReport,
        submitted,
        lastResult,
        updatedAt: Date.now(),
      });
    }

    function activeEvent() {
      const s = state.simulation;
      return s && s.cursor >= 0 && s.cursor < s.events.length ? s.events[s.cursor] : null;
    }

    function nodePos(n) {
      if (window.matchMedia("(max-width: 680px)").matches) {
        const ordered = [...state.nodes].sort((a, b) => a.y - b.y || a.x - b.x);
        const i = ordered.findIndex((x) => x.id === n.id);
        const count = Math.max(1, ordered.length);
        const cols = count >= 5 ? 2 : 1;
        if (cols === 2) {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const rows = Math.ceil(count / 2);
          return { x: col === 0 ? 27 : 73, y: rows === 1 ? 50 : 16 + (68 * row) / (rows - 1) };
        }
        return { x: 50, y: count === 1 ? 50 : 14 + (72 * i) / (count - 1) };
      }
      return { x: n.x, y: n.y };
    }

    function buildCanvas() {
      const canvas = el("div", "rlab-canvas");
      canvas.setAttribute("role", "region");
      canvas.setAttribute("aria-label", `Topología de ${lab.title}`);

      const svg = svgEl("svg", { class: "rlab-links-svg", viewBox: "0 0 100 100", preserveAspectRatio: "none", "aria-hidden": "true" });
      const posMap = new Map(state.nodes.map((n) => [n.id, nodePos(n)]));
      const ev = activeEvent();

      for (const l of state.links) {
        const a = posMap.get(l.from);
        const b = posMap.get(l.to);
        if (!a || !b) continue;
        const cls = ["rlab-link"];
        if (l.mode === "trunk") cls.push("is-trunk");
        else if (Number(l.vlan) === 10) cls.push("is-v10");
        else if (Number(l.vlan) === 20) cls.push("is-v20");
        if (broadcastView?.linkIds?.includes(l.id)) cls.push("is-broadcast");
        if (ev && ev.linkId === l.id) cls.push(`is-${String(ev.protocol || "").toLowerCase()}`);

        const line = svgEl("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: cls.join(" ") });
        line.setAttribute("vector-effect", "non-scaling-stroke");
        svg.appendChild(line);
      }
      canvas.appendChild(svg);

      for (const n of state.nodes) {
        const p = posMap.get(n.id);
        const btn = el("button", "rlab-node");
        btn.type = "button";
        btn.dataset.nodeId = n.id;
        btn.style.left = `${p.x}%`;
        btn.style.top = `${p.y}%`;
        if (selectedId === n.id) btn.classList.add("is-selected");
        if (cableSrcId === n.id) btn.classList.add("is-cable-src");
        if (broadcastView?.nodeIds?.includes(n.id)) btn.classList.add("is-broadcast");
        if (ev && !ev.ok && ev.to === n.id) btn.classList.add("is-error");

        const subText = n.type === "pc" || n.type === "server"
          ? `${n.ip || "sin IP"}${n.ipv6 ? " · v6" : ""}`
          : n.type === "router"
            ? `${(n.interfaces || []).length} ifaces`
            : `${n.ports || 24}p LAN`;
        btn.setAttribute("aria-label", `${n.label}: ${subText}`);
        btn.append(deviceIcon(n.type), el("span", "rlab-node-title", n.label), el("span", "rlab-node-sub", subText));

        btn.addEventListener("click", () => {
          if (tool === "delete") {
            const res = E.removeNode(state, n.id);
            if (res.ok) {
              state = res.state;
              if (selectedId === n.id) selectedId = null;
              feedbackBanner = `Equipo ${n.label} eliminado junto con sus cables.`;
              persist();
              render();
            }
            return;
          }
          if (tool === "cable") {
            if (!cableSrcId) {
              cableSrcId = n.id;
              selectedId = n.id;
              feedbackBanner = `Origen de cable: ${n.label}. Elige el destino.`;
              render();
              return;
            }
            const res = E.connectNodes(state, cableSrcId, n.id);
            cableSrcId = null;
            feedbackBanner = res.ok ? `Conectado con ${n.label}.` : res.error;
            if (res.ok) { state = res.state; persist(); }
            render();
            return;
          }
          selectedId = selectedId === n.id ? null : n.id;
          if (n.type === "pc" || n.type === "server" || n.type === "router" || n.type === "switch") consoleNodeId = n.id;
          render();
        });
        canvas.appendChild(btn);
      }

      return canvas;
    }

    function buildInspector() {
      if (!selectedId) return null;
      const n = E.findNode(state, selectedId);
      if (!n) return null;

      const panel = el("section", "rlab-panel");
      panel.setAttribute("aria-label", `Configuración de ${n.label}`);
      panel.appendChild(el("strong", "", `Configuración · ${n.label} (${n.type.toUpperCase()})`));

      const fields = el("div", "rlab-fields");
      const errP = el("p", "rlab-err", "");
      errP.hidden = true;

      const mkInput = (labelTxt, val, type = "text", width = "128px") => {
        const f = el("div", "rlab-field");
        const id = `rlab-f-${labelTxt.replace(/[^a-z0-9]/gi, "").toLowerCase()}`;
        const l = el("label", "", labelTxt);
        l.htmlFor = id;
        const inp = el("input");
        inp.id = id;
        inp.type = type;
        inp.value = val ?? "";
        inp.style.width = width;
        f.append(l, inp);
        return { f, inp };
      };

      const fLbl = mkInput("Nombre", n.label, "text", "105px");
      fields.appendChild(fLbl.f);
      let fIp; let fPre; let fGw; let fDns; let fV6;
      if (n.type === "pc" || n.type === "server") {
        fIp = mkInput("IPv4", n.ip, "text", "124px");
        fPre = mkInput("Prefijo", n.prefix ?? 24, "number", "60px");
        fGw = mkInput("Gateway", n.gateway, "text", "120px");
        fields.append(fIp.f, fPre.f, fGw.f);
        if (n.type === "pc" && caps.dhcpDns) {
          fDns = mkInput("DNS", typeof n.dns === "string" ? n.dns : "", "text", "120px");
          fields.appendChild(fDns.f);
        }
        if (caps.ipv6) {
          fV6 = mkInput("IPv6 (/64)", n.ipv6, "text", "180px");
          fields.appendChild(fV6.f);
        }
      }

      const applyBtn = el("button", "rlab-btn rlab-btn-primary", "Aplicar");
      applyBtn.type = "button";
      applyBtn.addEventListener("click", () => {
        const patch = { label: fLbl.inp.value };
        if (fIp) patch.ip = fIp.inp.value;
        if (fPre) patch.prefix = Number(fPre.inp.value);
        if (fGw) patch.gateway = fGw.inp.value;
        if (fDns) patch.dns = fDns.inp.value;
        if (fV6) patch.ipv6 = fV6.inp.value;
        const res = E.updateNode(state, n.id, patch);
        if (!res.ok) { errP.textContent = res.error; errP.hidden = false; return; }
        state = res.state;
        feedbackBanner = `Cambios aplicados en ${patch.label}.`;
        persist();
        render();
      });
      fields.appendChild(applyBtn);

      if (n.type === "pc" && caps.dhcpDns) {
        const dhcpBtn = el("button", "rlab-btn", "Solicitar DHCP");
        dhcpBtn.type = "button";
        dhcpBtn.addEventListener("click", () => {
          const res = E.runDhcpLease(state, n.id);
          state = res.state;
          feedbackBanner = res.ok ? `DHCP ACK en ${n.label}: ${res.ip}` : res.error;
          announce?.(feedbackBanner);
          persist();
          render();
        });
        fields.appendChild(dhcpBtn);
      }

      // Conectar por teclado
      const others = state.nodes.filter((o) => o.id !== n.id);
      if (others.length) {
        const fc = el("div", "rlab-field");
        const lc = el("label", "", "Conectar con (teclado)");
        lc.htmlFor = "rlab-conn-sel";
        const sel = el("select");
        sel.id = "rlab-conn-sel";
        others.forEach((o) => {
          const opt = el("option", "", o.label);
          opt.value = o.id;
          sel.appendChild(opt);
        });
        fc.append(lc, sel);
        const cb = el("button", "rlab-btn", "Conectar");
        cb.type = "button";
        cb.addEventListener("click", () => {
          const res = E.connectNodes(state, n.id, sel.value);
          feedbackBanner = res.ok ? `Cable creado desde ${n.label}.` : res.error;
          if (res.ok) { state = res.state; persist(); }
          render();
        });
        fields.append(fc, cb);
      }

      panel.append(fields, errP);

      // Enlaces del equipo (desconectar / configurar VLAN o Trunk)
      const myLinks = state.links.filter((l) => l.from === n.id || l.to === n.id);
      if (myLinks.length) {
        const linkRow = el("div", "rlab-fields");
        myLinks.forEach((l) => {
          const peer = E.findNode(state, l.from === n.id ? l.to : l.from)?.label || "?";
          const wrap = el("span", "rlab-actions");
          wrap.appendChild(el("span", "", `${l.mode === "trunk" ? "Trunk" : `VLAN ${l.vlan || 1}`} ↔ ${peer}`));
          if (caps.vlans) {
            if (l.mode === "trunk") {
              const inp = el("input");
              inp.type = "text";
              inp.value = (l.allowedVlans || [1]).join(",");
              inp.style.width = "74px";
              inp.setAttribute("aria-label", `VLAN permitidas en troncal con ${peer}`);
              const saveV = el("button", "rlab-btn", "OK");
              saveV.type = "button";
              saveV.addEventListener("click", () => {
                const vlans = inp.value.split(",").map((x) => Number(x.trim())).filter(Boolean);
                state = E.updateLink(state, l.id, { mode: "trunk", allowedVlans: vlans }).state;
                feedbackBanner = `Troncal actualizado: VLANs ${vlans.join(", ")}.`;
                persist();
                render();
              });
              wrap.append(inp, saveV);
            } else {
              const vsel = el("select");
              vsel.setAttribute("aria-label", `VLAN de acceso hacia ${peer}`);
              [1, 10, 20, 30].forEach((v) => {
                const opt = el("option", "", `VLAN ${v}`);
                opt.value = String(v);
                if (Number(l.vlan || 1) === v) opt.selected = true;
                vsel.appendChild(opt);
              });
              vsel.addEventListener("change", () => {
                state = E.updateLink(state, l.id, { mode: "access", vlan: Number(vsel.value) }).state;
                feedbackBanner = `Puerto hacia ${peer} movido a VLAN ${vsel.value}.`;
                persist();
                render();
              });
              wrap.appendChild(vsel);
            }
          }
          const rm = el("button", "rlab-btn", "Desconectar");
          rm.type = "button";
          rm.addEventListener("click", () => {
            state = E.removeLink(state, l.id).state;
            feedbackBanner = `Cable hacia ${peer} desconectado.`;
            persist();
            render();
          });
          wrap.appendChild(rm);
          linkRow.appendChild(wrap);
        });
        panel.appendChild(linkRow);
      }

      // Panel de Router (interfaces up/down + rutas estáticas)
      if (n.type === "router") {
        const rBox = el("div", "rlab-fields");
        (n.interfaces || []).forEach((iface, idx) => {
          const toggle = el("button", "rlab-btn", `${iface.name} ${iface.ip}/${iface.prefix} (${iface.up ? "UP" : "DOWN"})`);
          toggle.type = "button";
          toggle.addEventListener("click", () => {
            const nextIfs = n.interfaces.map((it, i) => i === idx ? { ...it, up: !it.up } : it);
            state = E.updateNode(state, n.id, { interfaces: nextIfs }).state;
            feedbackBanner = `${n.label} ${iface.name}: ${!iface.up ? "up" : "down"}.`;
            persist();
            render();
          });
          rBox.appendChild(toggle);
        });
        const fDst = mkInput("Red destino", "", "text", "118px");
        const fP = mkInput("Prefijo", "24", "number", "54px");
        const fNh = mkInput("Vía (next-hop)", "", "text", "118px");
        const addRt = el("button", "rlab-btn", "Añadir ruta");
        addRt.type = "button";
        addRt.addEventListener("click", () => {
          if (!E.parseIpv4(fDst.inp.value) || !E.parseIpv4(fNh.inp.value)) {
            errP.textContent = "Red destino y next-hop deben ser IPv4 válidas.";
            errP.hidden = false;
            return;
          }
          const routes = [...(n.staticRoutes || []), { dst: fDst.inp.value.trim(), prefix: Number(fP.inp.value) || 24, nextHop: fNh.inp.value.trim() }];
          state = E.updateNode(state, n.id, { staticRoutes: routes }).state;
          feedbackBanner = `Ruta estática añadida en ${n.label}.`;
          persist();
          render();
        });
        panel.append(rBox, el("div", "rlab-fields"));
        panel.lastChild.append(fDst.f, fP.f, fNh.f, addRt);
        if ((n.staticRoutes || []).length) {
          const rList = el("div", "rlab-actions");
          n.staticRoutes.forEach((rt, idx) => {
            const rb = el("button", "rlab-btn", `✕ S ${rt.dst}/${rt.prefix} vía ${rt.nextHop}`);
            rb.type = "button";
            rb.addEventListener("click", () => {
              const routes = n.staticRoutes.filter((_, i) => i !== idx);
              state = E.updateNode(state, n.id, { staticRoutes: routes }).state;
              persist();
              render();
            });
            rList.appendChild(rb);
          });
          panel.appendChild(rList);
        }
      }

      // Panel de Servidor (DHCP / DNS)
      if (n.type === "server" && caps.dhcpDns) {
        const sRow = el("div", "rlab-fields");
        if (n.dhcp) {
          const tDhcp = el("button", "rlab-btn", `DHCP: ${n.dhcp.enabled ? "ACTIVO" : "APAGADO"}`);
          tDhcp.type = "button";
          tDhcp.addEventListener("click", () => {
            state = E.updateNode(state, n.id, { dhcp: { ...n.dhcp, enabled: !n.dhcp.enabled } }).state;
            persist();
            render();
          });
          const fGwS = mkInput("GW ámbito", n.dhcp.gateway || "", "text", "114px");
          const fDnsS = mkInput("DNS ámbito", n.dhcp.dns || "", "text", "114px");
          const saveS = el("button", "rlab-btn", "Guardar ámbito");
          saveS.type = "button";
          saveS.addEventListener("click", () => {
            state = E.updateNode(state, n.id, { dhcp: { ...n.dhcp, gateway: fGwS.inp.value.trim(), dns: fDnsS.inp.value.trim() } }).state;
            feedbackBanner = "Ámbito DHCP actualizado.";
            persist();
            render();
          });
          sRow.append(tDhcp, fGwS.f, fDnsS.f, saveS);
        }
        panel.appendChild(sRow);

        const dRow = el("div", "rlab-fields");
        const recName = mkInput("Registro DNS", "portal.sala.example", "text", "160px");
        const recIp = mkInput("IP destino", n.ip || "", "text", "118px");
        const saveDns = el("button", "rlab-btn", "Guardar registro A");
        saveDns.type = "button";
        saveDns.addEventListener("click", () => {
          if (!E.parseIpv4(recIp.inp.value)) { errP.textContent = "IP DNS inválida."; errP.hidden = false; return; }
          const cur = n.dns || { enabled: true, records: {} };
          const recs = { ...(cur.records || {}), [recName.inp.value.trim().toLowerCase()]: recIp.inp.value.trim() };
          state = E.updateNode(state, n.id, { dnsConfig: { enabled: true, records: recs } }).state;
          feedbackBanner = `Registro DNS ${recName.inp.value.trim()} → ${recIp.inp.value.trim()} guardado.`;
          persist();
          render();
        });
        dRow.append(recName.f, recIp.f, saveDns);
        panel.appendChild(dRow);
      }

      if (caps.vlans && n.type === "pc") {
        const bBtn = el("button", "rlab-btn", broadcastView ? "Ocultar difusión" : "Ver alcance de broadcast");
        bBtn.type = "button";
        bBtn.addEventListener("click", () => {
          broadcastView = broadcastView ? null : E.broadcastDomain(state, n.id);
          render();
        });
        panel.appendChild(bBtn);
      }

      return panel;
    }

    function buildActions() {
      const pcs = state.nodes.filter((n) => n.type === "pc" || n.type === "server");
      const row = el("div", "rlab-actions");
      const selSrc = el("select");
      selSrc.setAttribute("aria-label", "Origen de prueba");
      const selDst = el("select");
      selDst.setAttribute("aria-label", "Destino de prueba");
      pcs.forEach((p, idx) => {
        const o1 = el("option", "", p.label); o1.value = p.id;
        const o2 = el("option", "", p.label); o2.value = p.id;
        if (idx === 0) o1.selected = true;
        if (idx === 1) o2.selected = true;
        selSrc.appendChild(o1);
        selDst.appendChild(o2);
      });
      if (state.simulation.sourceId) selSrc.value = state.simulation.sourceId;
      if (state.simulation.targetId) selDst.value = state.simulation.targetId;

      const pingBtn = el("button", "rlab-btn rlab-btn-primary", "Enviar ping");
      pingBtn.type = "button";
      pingBtn.id = "rlab-ping-btn";
      pingBtn.addEventListener("click", () => {
        broadcastView = null;
        const prep = E.tracePing(state, selSrc.value, selDst.value);
        state = prep.state;
        if (state.simulation.events.length) state = E.stepSimulation(state).state;
        announce?.(state.simulation.summary);
        persist();
        render();
      });

      const stepBtn = el("button", "rlab-btn", "Paso a paso");
      stepBtn.type = "button";
      stepBtn.id = "rlab-step-btn";
      stepBtn.addEventListener("click", () => {
        if (!state.simulation.events.length) state = E.tracePing(state, selSrc.value, selDst.value).state;
        state = E.stepSimulation(state).state;
        announce?.(state.simulation.summary);
        persist();
        render();
      });

      const resetBtn = el("button", "rlab-btn", "Reiniciar ejecución");
      resetBtn.type = "button";
      resetBtn.addEventListener("click", () => {
        broadcastView = null;
        state = E.resetSimulation(state, { clearCaches: true });
        feedbackBanner = "Ejecución y cachés reiniciadas. Tu topología se conservó.";
        persist();
        render();
      });

      row.append(selSrc, el("span", "", "→"), selDst, pingBtn, stepBtn, resetBtn);

      if (caps.ipv6) {
        const p6Btn = el("button", "rlab-btn", "Enviar ping6");
        p6Btn.type = "button";
        p6Btn.addEventListener("click", () => {
          const prep = E.tracePing6(state, selSrc.value, selDst.value);
          state = prep.state;
          if (state.simulation.events.length) state = E.stepSimulation(state).state;
          announce?.(state.simulation.summary);
          persist();
          render();
        });
        row.appendChild(p6Btn);
      }

      const restoreBtn = el("button", "rlab-btn", "Restaurar escenario");
      restoreBtn.type = "button";
      restoreBtn.addEventListener("click", () => {
        state = E.createState(pickInitialTopo());
        selectedId = null;
        cableSrcId = null;
        broadcastView = null;
        feedbackBanner = "Escenario inicial restaurado.";
        persist();
        render();
      });
      row.appendChild(restoreBtn);
      return row;
    }

    function buildEventsPanel(expanded) {
      const box = el("section", "rlab-panel");
      box.setAttribute("aria-label", "Registro textual de eventos");
      box.appendChild(el("strong", "", `Eventos · ${state.simulation.summary}`));
      const visible = expanded
        ? state.simulation.events.slice(0, Math.max(0, state.simulation.cursor + 1))
        : (activeEvent() ? [activeEvent()] : []);
      if (!visible.length) {
        box.appendChild(el("p", "", "Sin eventos activos. Pulsa Enviar ping o Paso a paso."));
        return box;
      }
      const list = el("ol", "rlab-log-list");
      visible.forEach((ev) => {
        const li = el("li", `rlab-log-item is-${String(ev.protocol || "").toLowerCase()}`);
        li.append(
          el("div", "", `[${ev.protocol}] ${ev.timestamp} · ${ev.label}${ev.vlan ? ` (VLAN ${ev.vlan})` : ""}${ev.ttl ? ` (TTL ${ev.ttl})` : ""}`),
          el("div", "", `Salió: ${ev.sent}`),
          el("div", "", `Recibió: ${ev.received}`),
          el("div", "", `Motivo: ${ev.reason}`)
        );
        list.appendChild(li);
      });
      box.appendChild(list);
      return box;
    }

    function buildConsole() {
      const wrap = el("div", "rlab-panel");
      const top = el("div", "rlab-fields");
      const fNode = el("div", "rlab-field");
      const lNode = el("label", "", "Equipo");
      lNode.htmlFor = "rlab-con-node";
      const sel = el("select");
      sel.id = "rlab-con-node";
      state.nodes.forEach((n) => {
        const opt = el("option", "", n.label);
        opt.value = n.id;
        if (n.id === consoleNodeId) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener("change", () => { consoleNodeId = sel.value; render(); });
      fNode.append(lNode, sel);
      top.appendChild(fNode);

      const quick = ["ipconfig", "arp -a", "show mac address-table", "show vlan brief", "show ip interface brief", "show ip route", "help"];
      quick.forEach((q) => {
        const qb = el("button", "rlab-btn", q);
        qb.type = "button";
        qb.addEventListener("click", () => {
          state = E.runCommand(state, consoleNodeId, q).state;
          persist();
          render();
        });
        top.appendChild(qb);
      });

      const term = el("div", "rlab-term");
      term.setAttribute("role", "log");
      term.setAttribute("aria-live", "polite");
      const lines = state.consoleHistory[consoleNodeId] || [];
      if (!lines.length) term.appendChild(el("p", "", "Escribe un comando (ej. help, ping 192.168.1.20)."));
      lines.forEach((item) => term.appendChild(el("p", `is-${item.kind}`, item.text)));

      const form = el("form", "rlab-fields");
      const inp = el("input");
      inp.type = "text";
      inp.id = "rlab-con-input";
      inp.placeholder = "ping ... / show ip route / dhcp renew";
      inp.style.flex = "1";
      inp.style.minWidth = "200px";
      inp.setAttribute("aria-label", "Comando de consola");
      const sub = el("button", "rlab-btn rlab-btn-primary", "Ejecutar");
      sub.type = "submit";
      form.append(inp, sub);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        state = E.runCommand(state, consoleNodeId, inp.value).state;
        persist();
        render();
        container.querySelector("#rlab-con-input")?.focus();
      });

      wrap.append(top, term, form);
      return wrap;
    }

    function buildEvidenceAndSubmit() {
      const wrap = el("div", "rlab-panel");
      if (isFreeLab) {
        wrap.appendChild(el("p", "", "Laboratorio libre: experimenta con PCs, switches, routers, VLANs, DHCP/DNS e IPv6."));
        return wrap;
      }

      wrap.appendChild(el("strong", "", "Evidencias de verificación (30 pts)"));
      (lab.evidencePrompts || []).forEach((p) => {
        const fs = el("fieldset", "redes-quiz");
        fs.appendChild(el("legend", "", p.prompt));
        (p.options || []).forEach((opt) => {
          const lbl = el("label", "quiz-option");
          const rad = el("input");
          rad.type = "radio";
          rad.name = `rlab-ev-${lab.id}-${p.id}`;
          rad.value = opt.id;
          if (evidence[p.id] === opt.id) rad.checked = true;
          rad.addEventListener("change", () => {
            evidence[p.id] = opt.id;
            persist();
          });
          lbl.append(rad, el("span", "", opt.text));
          fs.appendChild(lbl);
        });
        wrap.appendChild(fs);
      });

      if (lab.freeReportPrompt) {
        const f = el("div", "rlab-field");
        const l = el("label", "", `${lab.freeReportPrompt} (revisión con pauta separada de la nota automática)`);
        l.htmlFor = "rlab-free-report";
        const ta = el("textarea", "rlab-textarea");
        ta.id = "rlab-free-report";
        ta.value = freeReport;
        ta.placeholder = "Registra síntoma, prueba, causa identificada y verificación posterior...";
        ta.addEventListener("input", () => { freeReport = ta.value; persist(); });
        f.append(l, ta);
        wrap.appendChild(f);
      }

      const evalBtn = el("button", "rlab-btn rlab-btn-primary", "Corregir certamen");
      evalBtn.type = "button";
      evalBtn.id = "rlab-grade-btn";
      evalBtn.addEventListener("click", () => {
        lastResult = G.gradeLab(lab, state, evidence);
        submitted = true;
        persist();
        if (lastResult.passed) onComplete?.();
        announce?.(`Certamen evaluado: ${lastResult.total}/100 puntos.`);
        activeTab = "rubric";
        render();
      });
      wrap.appendChild(evalBtn);

      if (lastResult) {
        const s = lastResult.sections;
        const head = el("p", lastResult.passed ? "rlab-ok" : "rlab-err", `Resultado automático: ${lastResult.total}/100 · Funcionamiento ${s.functioning.points}/40 · Restricciones ${s.constraints.points}/30 · Evidencias ${s.evidence.points}/30`);
        wrap.appendChild(head);
        const tbl = el("table", "rlab-rubric-table");
        const thead = el("thead");
        const htr = el("tr");
        ["Criterio", "Estado", "Puntaje", "Detalle"].forEach((h) => htr.appendChild(el("th", "", h)));
        thead.appendChild(htr);
        tbl.appendChild(thead);
        const tb = el("tbody");
        lastResult.checks.forEach((c) => {
          const tr = el("tr");
          tr.append(
            el("td", "", c.label),
            el("td", c.ok ? "rlab-ok" : "rlab-err", c.ok ? "✓ Cumple" : "✗ Pendiente"),
            el("td", "", `${c.points}/${c.max}`),
            el("td", "", c.detail)
          );
          tb.appendChild(tr);
        });
        tbl.appendChild(tb);
        wrap.appendChild(tbl);
      }

      if (submitted && lab.referenceSolution) {
        const det = el("details", "redes-details");
        det.open = true;
        det.appendChild(el("summary", "", "Solución de referencia (desbloqueada tras entregar)"));
        det.appendChild(el("p", "", lab.referenceSolution.summary));
        const ol = el("ol");
        (lab.referenceSolution.steps || []).forEach((st) => ol.appendChild(el("li", "", st)));
        det.appendChild(ol);
        if (lab.referenceSolution.expectedOutput) {
          det.appendChild(el("pre", "redes-pre", lab.referenceSolution.expectedOutput));
        }
        wrap.appendChild(det);
      }
      if (submitted && lab.freeReportRubric) {
        const pdet = el("details", "redes-details");
        pdet.appendChild(el("summary", "", "Pauta de revisión del informe libre (no automática)"));
        const ul = el("ul");
        lab.freeReportRubric.forEach((item) => ul.appendChild(el("li", "", item)));
        pdet.appendChild(ul);
        wrap.appendChild(pdet);
      }
      return wrap;
    }

    function render() {
      const card = el("section", "rlab-card");
      card.setAttribute("aria-label", lab.title);

      const head = el("header", "rlab-head");
      head.appendChild(el("h1", "", `${lab.code || "Laboratorio"} · ${lab.title}`));

      const tabs = el("div", "rlab-tabs");
      tabs.setAttribute("role", "tablist");
      const tabList = [
        ["topology", "Topología"],
        ["events", "Eventos"],
        ["console", "Consola"],
        ...(isFreeLab ? [] : [["rubric", "Evidencias y entrega"]]),
      ];
      tabList.forEach(([id, lbl]) => {
        const t = el("button", "rlab-tab", lbl);
        t.type = "button";
        t.setAttribute("role", "tab");
        t.setAttribute("aria-selected", String(activeTab === id));
        t.dataset.rlabTab = id;
        t.addEventListener("click", () => { activeTab = id; tool = "select"; cableSrcId = null; render(); });
        tabs.appendChild(t);
      });
      head.appendChild(tabs);
      card.appendChild(head);

      if (variants) {
        const vRow = el("div", "rlab-actions");
        vRow.appendChild(el("strong", "", "Variante:"));
        variants.forEach((v) => {
          const vb = el("button", "rlab-btn", v.label);
          vb.type = "button";
          vb.setAttribute("aria-pressed", String(variantId === v.id));
          vb.addEventListener("click", () => {
            variantId = v.id;
            state = E.createState(v.initialTopology);
            selectedId = null;
            submitted = false;
            lastResult = null;
            persist();
            render();
          });
          vRow.appendChild(vb);
        });
        card.appendChild(vRow);
      }

      if (lab.brief && !isFreeLab) card.appendChild(el("p", "", lab.brief));
      if (feedbackBanner) card.appendChild(el("p", "netsim-mode-hint", feedbackBanner));

      if (activeTab === "topology") {
        const tb = el("div", "rlab-toolbar");
        if (caps.addPc !== false) {
          const b = el("button", "rlab-btn", "+ PC"); b.type = "button";
          b.addEventListener("click", () => { const r = E.addNode(state, "pc"); if (r.ok) { state = r.state; selectedId = r.nodeId; persist(); render(); } });
          tb.appendChild(b);
        }
        if (caps.addSwitch !== false) {
          const b = el("button", "rlab-btn", "+ Switch"); b.type = "button";
          b.addEventListener("click", () => { const r = E.addNode(state, "switch"); if (r.ok) { state = r.state; selectedId = r.nodeId; persist(); render(); } });
          tb.appendChild(b);
        }
        if (caps.addRouter) {
          const b = el("button", "rlab-btn", "+ Router"); b.type = "button";
          b.addEventListener("click", () => { const r = E.addNode(state, "router"); if (r.ok) { state = r.state; selectedId = r.nodeId; persist(); render(); } });
          tb.appendChild(b);
        }
        const cb = el("button", "rlab-btn", "Cable"); cb.type = "button"; cb.setAttribute("aria-pressed", String(tool === "cable"));
        cb.addEventListener("click", () => { tool = tool === "cable" ? "select" : "cable"; cableSrcId = null; render(); });
        const db = el("button", "rlab-btn", "Eliminar"); db.type = "button"; db.setAttribute("aria-pressed", String(tool === "delete"));
        db.addEventListener("click", () => { tool = tool === "delete" ? "select" : "delete"; cableSrcId = null; render(); });
        tb.append(cb, db);
        card.append(tb, buildCanvas());
        const insp = buildInspector();
        if (insp) card.appendChild(insp);
        card.append(buildActions(), buildEventsPanel(false));
      } else if (activeTab === "events") {
        card.append(buildCanvas(), buildActions(), buildEventsPanel(true));
      } else if (activeTab === "console") {
        card.append(buildConsole(), buildEventsPanel(false));
      } else {
        card.appendChild(buildEvidenceAndSubmit());
      }

      container.replaceChildren(card);
    }

    render();
    return () => {};
  }

  window.RedesLabView = { mount };
})();
