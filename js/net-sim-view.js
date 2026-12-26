/* Vista interactiva del Simulador de red.
 * Usa exclusivamente la interfaz pura de window.NetSimEngine.
 */
(function () {
  "use strict";

  const SVG_NS = "http://www.w3.org/2000/svg";
  const MOBILE_MQ = "(max-width: 680px)";

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = String(text);
    return node;
  }

  function svgEl(tag, attrs = {}) {
    const node = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
    return node;
  }

  function iconPath(d, viewBox = "0 0 24 24", extra = {}) {
    const svg = svgEl("svg", { viewBox, "aria-hidden": "true", focusable: "false", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round", ...extra });
    svg.appendChild(svgEl("path", { d }));
    return svg;
  }

  function makePcSvg() {
    const st = { stroke: "var(--pt-stroke)", "stroke-width": "2", "stroke-linejoin": "round", "stroke-linecap": "round" };
    const svg = svgEl("svg", { viewBox: "0 0 112 68", class: "netsim-node-icon", "aria-hidden": "true", focusable: "false" });
    svg.appendChild(svgEl("rect", { x: "8", y: "6", width: "56", height: "36", rx: "4", fill: "var(--pt-fill)", ...st }));
    svg.appendChild(svgEl("rect", { x: "13", y: "11", width: "46", height: "26", rx: "2", fill: "var(--pt-screen)", stroke: "var(--pt-stroke)", "stroke-width": "1.2" }));
    svg.appendChild(svgEl("path", { d: "M30 42 l-2 7 h16 l-2 -7 M22 49 h28", fill: "none", ...st }));
    svg.appendChild(svgEl("rect", { x: "72", y: "6", width: "26", height: "45", rx: "3", fill: "var(--pt-fill)", ...st }));
    svg.appendChild(svgEl("line", { x1: "78", y1: "14", x2: "92", y2: "14", stroke: "var(--pt-stroke)", "stroke-width": "1.6" }));
    svg.appendChild(svgEl("line", { x1: "78", y1: "20", x2: "92", y2: "20", stroke: "var(--pt-stroke)", "stroke-width": "1.6" }));
    svg.appendChild(svgEl("circle", { cx: "85", cy: "41", r: "2.4", fill: "var(--pt-arrow)" }));
    svg.appendChild(svgEl("polygon", { points: "10,55 62,55 68,63 4,63", fill: "var(--pt-fill-top)", ...st, "stroke-width": "1.7" }));
    svg.appendChild(svgEl("ellipse", { cx: "85", cy: "59", rx: "7", ry: "4.5", fill: "var(--pt-fill-top)", ...st, "stroke-width": "1.7" }));
    return svg;
  }

  function makeSwitchSvg() {
    const st = { stroke: "var(--pt-stroke)", "stroke-width": "2", "stroke-linejoin": "round", "stroke-linecap": "round" };
    const svg = svgEl("svg", { viewBox: "0 0 112 52", class: "netsim-node-icon", "aria-hidden": "true", focusable: "false" });
    svg.appendChild(svgEl("polygon", { points: "14,6 98,6 108,22 4,22", fill: "var(--pt-fill-top)", ...st }));
    svg.appendChild(svgEl("rect", { x: "4", y: "22", width: "104", height: "23", rx: "2.5", fill: "var(--pt-fill-side)", ...st }));
    const arrow = (x1, y1, x2, y2, dir) => {
      svg.appendChild(svgEl("line", { x1, y1, x2, y2, stroke: "var(--pt-arrow)", "stroke-width": "2", "stroke-linecap": "round" }));
      svg.appendChild(svgEl("polyline", { points: dir > 0 ? `${x2 - 5},${y2 - 3.5} ${x2},${y2} ${x2 - 5},${y2 + 3.5}` : `${x2 + 5},${y2 - 3.5} ${x2},${y2} ${x2 + 5},${y2 + 3.5}`, fill: "none", stroke: "var(--pt-arrow)", "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round" }));
    };
    arrow(52, 11, 28, 11, -1);
    arrow(58, 11, 82, 11, 1);
    arrow(46, 17, 22, 17, -1);
    arrow(64, 17, 88, 17, 1);
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 10; col++) {
        svg.appendChild(svgEl("rect", { x: String(11 + col * 7.8), y: String(27 + row * 7.5), width: "5.2", height: "5.2", rx: "0.8", fill: "var(--pt-port-bg)" }));
      }
    }
    svg.appendChild(svgEl("circle", { cx: "95", cy: "30", r: "2", fill: "var(--pt-port-up)" }));
    svg.appendChild(svgEl("circle", { cx: "95", cy: "37", r: "2", fill: "var(--pt-port-up)" }));
    return svg;
  }

  function mount(container, { announce } = {}) {
    const engine = window.NetSimEngine;
    if (!engine) {
      container.replaceChildren(el("p", "", "No se pudo cargar el motor de simulación."));
      return () => {};
    }

    let state = engine.createDefaultState();
    let activeTab = "topology"; // topology | simulation | console
    let tool = "select"; // select | cable | delete
    let selectedNodeId = null;
    let cableSourceId = null;
    let consolePcId = "pc-1";
    let statusBanner = "";
    let dragging = null;

    const mq = window.matchMedia(MOBILE_MQ);
    let isMobile = mq.matches;

    function say(msg) {
      if (typeof announce === "function") announce(msg);
    }

    function getNodePos(node, idx, allNodes) {
      if (!isMobile) return { x: node.x, y: node.y };
      // En móvil: ordenar verticalmente con separación clara y sin scroll horizontal
      const ordered = [...allNodes].sort((a, b) => a.x - b.x || a.y - b.y);
      const posIdx = ordered.findIndex((n) => n.id === node.id);
      const count = Math.max(1, ordered.length);
      const top = 16;
      const bottom = 84;
      const y = count === 1 ? 50 : top + ((bottom - top) * posIdx) / (count - 1);
      return { x: 50, y };
    }

    function getNodeById(id) {
      return state.nodes.find((n) => n.id === id) || null;
    }

    function ensureValidConsolePc() {
      const pcs = state.nodes.filter((n) => n.type === "pc");
      if (!pcs.some((p) => p.id === consolePcId)) {
        consolePcId = pcs[0]?.id || null;
      }
    }

    function statusMeta(sim) {
      switch (sim.status) {
        case "ready": return { cls: "is-ready", text: "Simulación lista" };
        case "running": return { cls: "is-running", text: "Simulación en curso" };
        case "done": return { cls: "is-done", text: "Ping completado" };
        case "error": return { cls: "is-error", text: "Error detectado" };
        default: return { cls: "", text: "Listo" };
      }
    }

    function activeEvent() {
      const sim = state.simulation;
      if (sim.cursor >= 0 && sim.cursor < sim.events.length) return sim.events[sim.cursor];
      return null;
    }

    function buildCanvas() {
      const wrap = el("div", "netsim-canvas-wrap");
      const canvas = el("div", "netsim-canvas");
      canvas.setAttribute("role", "region");
      canvas.setAttribute("aria-label", "Lienzo de topología LAN");

      const svg = svgEl("svg", {
        class: "netsim-links-svg",
        viewBox: "0 0 100 100",
        preserveAspectRatio: "none",
        "aria-hidden": "true",
      });

      const ev = activeEvent();
      const posMap = new Map();
      state.nodes.forEach((n, idx) => posMap.set(n.id, getNodePos(n, idx, state.nodes)));

      // Dibujar cables
      for (const link of state.links) {
        const pA = posMap.get(link.from);
        const pB = posMap.get(link.to);
        if (!pA || !pB) continue;
        const isActive = ev && ev.linkId === link.id;
        const cls = [
          "netsim-link-line",
          isActive && ev.protocol === "ARP" ? "is-active-arp" : "",
          isActive && ev.protocol === "ICMP" ? "is-active-icmp" : "",
          isActive && ev.protocol === "ERROR" ? "is-active-error" : "",
        ].filter(Boolean).join(" ");

        const line = svgEl("line", { x1: pA.x, y1: pA.y, x2: pB.x, y2: pB.y, class: cls, "data-ns-link": link.id });
        line.setAttribute("vector-effect", "non-scaling-stroke");
        svg.appendChild(line);

        // Área clicable para eliminar cables
        const hit = svgEl("line", { x1: pA.x, y1: pA.y, x2: pB.x, y2: pB.y, class: "netsim-link-hit" });
        hit.setAttribute("vector-effect", "non-scaling-stroke");
        hit.style.pointerEvents = tool === "delete" ? "stroke" : "none";
        hit.addEventListener("mouseenter", () => { if (tool === "delete") line.classList.add("is-delete-hover"); });
        hit.addEventListener("mouseleave", () => line.classList.remove("is-delete-hover"));
        hit.addEventListener("click", (e) => {
          if (tool !== "delete") return;
          e.stopPropagation();
          const res = engine.removeLink(state, link.id);
          if (res.ok) {
            state = res.state;
            statusBanner = "Cable desconectado.";
            say(statusBanner);
            render();
          }
        });
        svg.appendChild(hit);

        // Puntos de puerto HTML (circulares sin distorsión en cualquier proporción)
        const dx = pB.x - pA.x;
        const dy = pB.y - pA.y;
        const dist = Math.hypot(dx, dy) || 1;
        const offset = Math.min(isMobile ? 12 : 9.5, dist * 0.28);
        const dotCls = isActive && ev.protocol === "ERROR" ? "netsim-port-dot-html is-error" : "netsim-port-dot-html";
        const px1 = pA.x + (dx / dist) * offset;
        const py1 = pA.y + (dy / dist) * offset;
        const px2 = pB.x - (dx / dist) * offset;
        const py2 = pB.y - (dy / dist) * offset;
        const d1 = el("span", dotCls);
        d1.dataset.nsDot = `${link.id}-a`;
        d1.style.left = `${px1}%`;
        d1.style.top = `${py1}%`;
        const d2 = el("span", dotCls);
        d2.dataset.nsDot = `${link.id}-b`;
        d2.style.left = `${px2}%`;
        d2.style.top = `${py2}%`;
        canvas.append(d1, d2);
      }

      canvas.appendChild(svg);

      // Etiqueta y marcador circular de paquete activo (ARP / ICMP / ERROR) con dirección
      if (ev && ev.from && ev.to) {
        const pFrom = posMap.get(ev.from);
        const pTo = posMap.get(ev.to);
        if (pFrom && pTo) {
          const sameNode = ev.from === ev.to;
          const mx = sameNode ? pFrom.x : (pFrom.x + pTo.x) / 2;
          const my = sameNode ? pFrom.y : (pFrom.y + pTo.y) / 2;
          const kindCls = ev.protocol === "ARP" ? "is-arp" : ev.protocol === "ERROR" ? "is-error" : "is-icmp";

          if (!sameNode) {
            const halo = el("span", `netsim-packet-halo-html ${kindCls}`);
            halo.style.left = `${mx}%`;
            halo.style.top = `${my}%`;
            const dot = el("span", `netsim-packet-dot-html ${kindCls}`);
            dot.style.left = `${mx}%`;
            dot.style.top = `${my}%`;
            canvas.append(halo, dot);

            // Chevron de dirección con proporción fija
            const angleDeg = (Math.atan2(pTo.y - pFrom.y, pTo.x - pFrom.x) * 180) / Math.PI;
            const arrow = svgEl("svg", { viewBox: "0 0 24 24", class: `netsim-packet-arrow ${kindCls}`, "aria-hidden": "true" });
            arrow.appendChild(svgEl("path", { d: "M9 6l6 6-6 6", fill: "none", stroke: "currentColor", "stroke-width": "2.6", "stroke-linecap": "round", "stroke-linejoin": "round" }));
            const shiftX = isMobile ? 0 : (pTo.x >= pFrom.x ? 2.6 : -2.6);
            const shiftY = isMobile ? (pTo.y >= pFrom.y ? 4.2 : -4.2) : 0;
            arrow.style.left = `${mx + shiftX}%`;
            arrow.style.top = `${my + shiftY}%`;
            arrow.style.transform = `translate(-50%, -50%) rotate(${angleDeg}deg)`;
            canvas.appendChild(arrow);
          }

          const arrowTxt = ev.from === ev.to ? "■" : ev.broadcast ? "⇄" : "→";
          const pill = el("div", `netsim-packet-pill ${kindCls}`, `${arrowTxt} ${ev.label}`);
          pill.style.left = `${mx}%`;
          pill.style.top = `${my}%`;
          canvas.appendChild(pill);
        }
      }

      // Nodos (botones accesibles con teclado + arrastre con puntero)
      for (const node of state.nodes) {
        const pos = posMap.get(node.id);
        const btn = el("button", "netsim-node");
        btn.type = "button";
        btn.dataset.nodeId = node.id;
        btn.style.left = `${pos.x}%`;
        btn.style.top = `${pos.y}%`;
        if (selectedNodeId === node.id) btn.classList.add("is-selected");
        if (cableSourceId === node.id) btn.classList.add("is-cable-source");
        if (state.simulation.status === "error" && ev?.to === node.id) btn.classList.add("is-error-stop");

        const desc = node.type === "pc" ? `${node.label}, ${node.ip}/${node.prefix}` : `${node.label}, ${node.ports || 24} puertos LAN`;
        btn.setAttribute("aria-label", desc);
        btn.setAttribute("aria-pressed", String(selectedNodeId === node.id));

        btn.appendChild(node.type === "pc" ? makePcSvg() : makeSwitchSvg());
        btn.appendChild(el("span", "netsim-node-label", node.label));
        btn.appendChild(el("span", "netsim-node-sub", node.type === "pc" ? node.ip : `${node.ports || 24} puertos · LAN`));

        btn.addEventListener("pointerdown", (e) => {
          if (activeTab !== "topology" || isMobile || tool !== "select") return;
          if (e.button !== 0) return;
          dragging = { id: node.id, moved: false, startX: e.clientX, startY: e.clientY, origX: node.x, origY: node.y, rect: canvas.getBoundingClientRect() };
          btn.setPointerCapture?.(e.pointerId);
        });

        btn.addEventListener("pointermove", (e) => {
          if (!dragging || dragging.id !== node.id) return;
          const dx = e.clientX - dragging.startX;
          const dy = e.clientY - dragging.startY;
          if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragging.moved = true;
          if (!dragging.moved) return;
          const nx = Math.min(92, Math.max(8, dragging.origX + (dx / dragging.rect.width) * 100));
          const ny = Math.min(84, Math.max(16, dragging.origY + (dy / dragging.rect.height) * 100));
          btn.style.left = `${nx}%`;
          btn.style.top = `${ny}%`;
          posMap.set(node.id, { x: nx, y: ny });
          state.links.forEach((lk) => {
            const a = posMap.get(lk.from);
            const b = posMap.get(lk.to);
            const lEl = svg.querySelector(`line[data-ns-link="${lk.id}"]`);
            if (!a || !b || !lEl) return;
            lEl.setAttribute("x1", String(a.x)); lEl.setAttribute("y1", String(a.y));
            lEl.setAttribute("x2", String(b.x)); lEl.setAttribute("y2", String(b.y));
            const ldx = b.x - a.x; const ldy = b.y - a.y; const ld = Math.hypot(ldx, ldy) || 1;
            const lo = Math.min(isMobile ? 12 : 9.5, ld * 0.28);
            const da = canvas.querySelector(`[data-ns-dot="${lk.id}-a"]`);
            const db = canvas.querySelector(`[data-ns-dot="${lk.id}-b"]`);
            if (da) { da.style.left = `${a.x + (ldx / ld) * lo}%`; da.style.top = `${a.y + (ldy / ld) * lo}%`; }
            if (db) { db.style.left = `${b.x - (ldx / ld) * lo}%`; db.style.top = `${b.y - (ldy / ld) * lo}%`; }
          });
        });

        btn.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          e.stopPropagation();
          document.querySelectorAll(".pt-ctx-menu").forEach((m) => m.remove());
          const menu = el("div", "pt-ctx-menu");
          menu.setAttribute("role", "menu");
          menu.appendChild(el("div", "pt-ctx-head", node.label));
          const addItem = (txt, fn, cls = "") => {
            const mb = el("button", `pt-ctx-item ${cls}`.trim(), txt);
            mb.type = "button";
            mb.addEventListener("click", (ev2) => { ev2.stopPropagation(); menu.remove(); fn(); });
            menu.appendChild(mb);
          };
          addItem("Enlazar cable...", () => { tool = "cable"; cableSourceId = node.id; selectedNodeId = node.id; statusBanner = `Origen de cable: ${node.label}. Elige el destino.`; render(); });
          addItem("Configurar", () => { selectedNodeId = node.id; activeTab = "topology"; render(); });
          if (node.type === "pc") {
            addItem("Abrir consola", () => { consolePcId = node.id; activeTab = "console"; render(); });
          }
          addItem(`Eliminar ${node.label}`, () => {
            const res = engine.removeNode(state, node.id);
            if (res.ok) { state = res.state; if (selectedNodeId === node.id) selectedNodeId = null; ensureValidConsolePc(); render(); }
          }, "is-danger");
          document.body.appendChild(menu);
          const mr = menu.getBoundingClientRect();
          menu.style.left = `${Math.min(window.innerWidth - mr.width - 12, Math.max(12, e.clientX))}px`;
          menu.style.top = `${Math.min(window.innerHeight - mr.height - 12, Math.max(12, e.clientY))}px`;
          const dismiss = () => { menu.remove(); document.removeEventListener("click", dismiss); };
          setTimeout(() => document.addEventListener("click", dismiss), 0);
        });

        btn.addEventListener("pointerup", (e) => {
          if (!dragging || dragging.id !== node.id) return;
          const d = dragging;
          dragging = null;
          if (d.moved) {
            const nx = d.origX + ((e.clientX - d.startX) / d.rect.width) * 100;
            const ny = d.origY + ((e.clientY - d.startY) / d.rect.height) * 100;
            const res = engine.moveNode(state, node.id, nx, ny);
            if (res.ok) state = res.state;
            render();
          }
        });

        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (tool === "delete") {
            const res = engine.removeNode(state, node.id);
            if (res.ok) {
              state = res.state;
              if (selectedNodeId === node.id) selectedNodeId = null;
              if (cableSourceId === node.id) cableSourceId = null;
              ensureValidConsolePc();
              statusBanner = `Se eliminó ${res.removedLabel} y sus enlaces dependientes.`;
              say(statusBanner);
              render();
            }
            return;
          }
          if (tool === "cable") {
            if (!cableSourceId) {
              cableSourceId = node.id;
              selectedNodeId = node.id;
              statusBanner = `Origen de cable: ${node.label}. Elige ahora el equipo destino.`;
              say(statusBanner);
              render();
              return;
            }
            const res = engine.connectNodes(state, cableSourceId, node.id);
            cableSourceId = null;
            if (res.ok) {
              state = res.state;
              statusBanner = `Enlace conectado con ${node.label}.`;
            } else {
              statusBanner = res.error;
            }
            say(statusBanner);
            render();
            return;
          }
          selectedNodeId = selectedNodeId === node.id ? null : node.id;
          if (node.type === "pc") consolePcId = node.id;
          render();
        });

        btn.addEventListener("keydown", (e) => {
          if (activeTab !== "topology" || isMobile) return;
          const step = e.shiftKey ? 6 : 2;
          let dx = 0; let dy = 0;
          if (e.key === "ArrowLeft") dx = -step;
          else if (e.key === "ArrowRight") dx = step;
          else if (e.key === "ArrowUp") dy = -step;
          else if (e.key === "ArrowDown") dy = step;
          else return;
          e.preventDefault();
          const res = engine.moveNode(state, node.id, node.x + dx, node.y + dy);
          if (res.ok) {
            state = res.state;
            render();
            container.querySelector(`.netsim-node[data-node-id="${node.id}"]`)?.focus();
          }
        });

        canvas.appendChild(btn);
      }

      canvas.addEventListener("click", () => {
        if (selectedNodeId || cableSourceId) {
          selectedNodeId = null;
          cableSourceId = null;
          render();
        }
      });

      wrap.appendChild(canvas);
      return wrap;
    }

    function buildInspector() {
      if (activeTab !== "topology" || !selectedNodeId) return null;
      const node = getNodeById(selectedNodeId);
      if (!node) return null;

      const box = el("section", "netsim-inspector");
      box.setAttribute("aria-label", `Detalles de ${node.label}`);

      const fLabel = el("div", "netsim-field");
      const lLbl = el("label", "", "Equipo");
      lLbl.htmlFor = "netsim-edit-label";
      const iLbl = el("input");
      iLbl.id = "netsim-edit-label";
      iLbl.dataset.field = "label";
      iLbl.type = "text";
      iLbl.value = node.label;
      fLabel.append(lLbl, iLbl);
      box.appendChild(fLabel);

      let iIp = null;
      let iPrefix = null;
      const errMsg = el("p", "netsim-inspector-msg", "");
      errMsg.hidden = true;

      if (node.type === "pc") {
        const fIp = el("div", "netsim-field");
        const lIp = el("label", "", "IPv4");
        lIp.htmlFor = "netsim-edit-ip";
        iIp = el("input");
        iIp.id = "netsim-edit-ip";
        iIp.dataset.field = "ip";
        iIp.type = "text";
        iIp.value = node.ip;
        fIp.append(lIp, iIp);

        const fPre = el("div", "netsim-field");
        const lPre = el("label", "", "Prefijo /");
        lPre.htmlFor = "netsim-edit-prefix";
        iPrefix = el("input");
        iPrefix.id = "netsim-edit-prefix";
        iPrefix.dataset.field = "prefix";
        iPrefix.type = "number";
        iPrefix.min = "8";
        iPrefix.max = "30";
        iPrefix.value = String(node.prefix);
        fPre.append(lPre, iPrefix);

        box.append(fIp, fPre);
      }

      const applyBtn = el("button", "netsim-btn", "Aplicar");
      applyBtn.type = "button";
      applyBtn.addEventListener("click", () => {
        const patch = { label: iLbl.value };
        if (iIp && iPrefix) {
          patch.ip = iIp.value;
          patch.prefix = Number(iPrefix.value);
        }
        const res = engine.updateNodeConfig(state, node.id, patch);
        if (!res.ok) {
          errMsg.textContent = res.error;
          errMsg.hidden = false;
          return;
        }
        state = res.state;
        statusBanner = `Configuración guardada en ${patch.label}.`;
        say(statusBanner);
        render();
      });

      // Alternativa por teclado para conectar equipos
      const others = state.nodes.filter((n) => n.id !== node.id);
      const fConn = el("div", "netsim-field");
      const lConn = el("label", "", "Conectar con (teclado)");
      lConn.htmlFor = "netsim-connect-target";
      const selConn = el("select");
      selConn.id = "netsim-connect-target";
      others.forEach((o) => {
        const opt = el("option", "", o.label);
        opt.value = o.id;
        selConn.appendChild(opt);
      });
      fConn.append(lConn, selConn);

      const connBtn = el("button", "netsim-btn", "Conectar");
      connBtn.type = "button";
      connBtn.disabled = others.length === 0;
      connBtn.addEventListener("click", () => {
        const res = engine.connectNodes(state, node.id, selConn.value);
        if (!res.ok) {
          errMsg.textContent = res.error;
          errMsg.hidden = false;
          return;
        }
        state = res.state;
        statusBanner = `Cable conectado desde ${node.label}.`;
        say(statusBanner);
        render();
      });

      // Botón rápido para desconectar enlaces de este equipo
      const nodeLinks = state.links.filter((l) => l.from === node.id || l.to === node.id);
      const actions = el("div", "netsim-inspector-actions");
      actions.append(applyBtn, connBtn);

      if (nodeLinks.length) {
        const discBtn = el("button", "netsim-btn netsim-btn-subtle", `Quitar cable (${nodeLinks.length})`);
        discBtn.type = "button";
        discBtn.addEventListener("click", () => {
          const targetLink = nodeLinks[nodeLinks.length - 1];
          const res = engine.removeLink(state, targetLink.id);
          if (res.ok) {
            state = res.state;
            statusBanner = `Se desconectó un cable de ${node.label}.`;
            say(statusBanner);
            render();
          }
        });
        actions.appendChild(discBtn);
      }

      const delBtn = el("button", "netsim-btn netsim-btn-subtle", "Eliminar equipo");
      delBtn.type = "button";
      delBtn.addEventListener("click", () => {
        const res = engine.removeNode(state, node.id);
        if (res.ok) {
          state = res.state;
          selectedNodeId = null;
          ensureValidConsolePc();
          statusBanner = `Equipo ${res.removedLabel} eliminado.`;
          say(statusBanner);
          render();
        }
      });
      actions.appendChild(delBtn);

      box.append(fConn, actions, errMsg);
      return box;
    }

    function buildToolbar() {
      const bar = el("div", "netsim-toolbar");
      bar.setAttribute("role", "toolbar");
      bar.setAttribute("aria-label", "Herramientas de topología");

      const addPc = el("button", "netsim-tool-btn");
      addPc.type = "button";
      addPc.append(iconPath("M4 5h16v11H4zM8 20h8M12 16v4"), document.createTextNode("PC"));
      addPc.addEventListener("click", () => {
        const res = engine.addNode(state, "pc");
        if (res.ok) {
          state = res.state;
          selectedNodeId = res.nodeId;
          statusBanner = "PC agregado a la topología.";
          say(statusBanner);
          render();
        }
      });

      const addSw = el("button", "netsim-tool-btn");
      addSw.type = "button";
      addSw.append(iconPath("M3 9h18v6H3zM7 12h.01M11 12h.01M15 12h.01M18 12h.01"), document.createTextNode("Switch"));
      addSw.addEventListener("click", () => {
        const res = engine.addNode(state, "switch");
        if (res.ok) {
          state = res.state;
          selectedNodeId = res.nodeId;
          statusBanner = "Switch agregado a la topología.";
          say(statusBanner);
          render();
        }
      });

      const routerBtn = el("button", "netsim-tool-btn");
      routerBtn.type = "button";
      routerBtn.disabled = true;
      routerBtn.setAttribute("aria-describedby", "netsim-router-note");
      routerBtn.append(iconPath("M12 3a9 9 0 1 0 0 18a9 9 0 0 0 0-18zM3 12h18M12 3a15 15 0 0 1 0 18M12 3a15 15 0 0 0 0 18"), document.createTextNode("Router"));

      const routerNote = el("span", "netsim-router-note", "Router: próximamente (solo LAN capa 2)");
      routerNote.id = "netsim-router-note";

      const cableBtn = el("button", "netsim-tool-btn");
      cableBtn.type = "button";
      cableBtn.setAttribute("aria-pressed", String(tool === "cable"));
      cableBtn.append(iconPath("M13 2L4 14h7l-1 8 9-12h-7l1-8z"), document.createTextNode("Cable"));
      cableBtn.addEventListener("click", () => {
        tool = tool === "cable" ? "select" : "cable";
        cableSourceId = null;
        statusBanner = tool === "cable" ? "Modo cable: selecciona el equipo de origen y luego el destino." : "";
        say(statusBanner || "Modo selección activo.");
        render();
      });

      const delBtn = el("button", "netsim-tool-btn");
      delBtn.type = "button";
      delBtn.setAttribute("aria-pressed", String(tool === "delete"));
      delBtn.append(iconPath("M3 6h18M8 6V4h8v2M6 6l1 14h10l1-14"), document.createTextNode("Eliminar"));
      delBtn.addEventListener("click", () => {
        tool = tool === "delete" ? "select" : "delete";
        cableSourceId = null;
        statusBanner = tool === "delete" ? "Modo eliminar: haz clic en un nodo o cable para borrarlo." : "";
        say(statusBanner || "Modo selección activo.");
        render();
      });

      bar.append(addPc, addSw, routerBtn, cableBtn, delBtn, routerNote);
      return bar;
    }

    function buildActions() {
      const row = el("div", "netsim-actions");
      const main = el("div", "netsim-actions-main");

      const pingBtn = el("button", "netsim-btn netsim-btn-primary");
      pingBtn.type = "button";
      pingBtn.id = "netsim-ping-btn";
      pingBtn.append(iconPath("M13 2L4 14h7l-1 8 9-12h-7l1-8z"), document.createTextNode("Enviar ping"));
      pingBtn.addEventListener("click", () => {
        const pcs = state.nodes.filter((n) => n.type === "pc");
        const srcId = (selectedNodeId && getNodeById(selectedNodeId)?.type === "pc") ? selectedNodeId : (pcs[0]?.id || "pc-1");
        const dstId = pcs.find((p) => p.id !== srcId)?.id || srcId;
        const prep = engine.preparePing(state, srcId, dstId);
        state = prep.state;
        // Mostrar inmediatamente el primer evento para retroalimentación clara
        if (state.simulation.events.length > 0) {
          state = engine.stepSimulation(state).state;
        }
        statusBanner = "";
        say(state.simulation.summary);
        render();
      });

      const resetBtn = el("button", "netsim-btn");
      resetBtn.type = "button";
      resetBtn.id = "netsim-reset-btn";
      resetBtn.append(iconPath("M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"), document.createTextNode("Reiniciar"));
      resetBtn.addEventListener("click", () => {
        state = engine.resetSimulation(state).state;
        statusBanner = "Simulación reiniciada. Tu topología se conservó.";
        say(statusBanner);
        render();
      });

      const stepBtn = el("button", "netsim-btn");
      stepBtn.type = "button";
      stepBtn.id = "netsim-step-btn";
      stepBtn.append(iconPath("M5 4l10 8-10 8V4zM19 5v14"), document.createTextNode("Paso a paso"));
      const hasMore = state.simulation.events.length > 0 && state.simulation.cursor < state.simulation.events.length - 1;
      stepBtn.disabled = state.simulation.events.length > 0 && !hasMore;
      stepBtn.addEventListener("click", () => {
        if (state.simulation.events.length === 0) {
          const pcs = state.nodes.filter((n) => n.type === "pc");
          state = engine.preparePing(state, pcs[0]?.id, pcs[1]?.id).state;
        }
        const res = engine.stepSimulation(state);
        state = res.state;
        statusBanner = "";
        say(state.simulation.summary);
        render();
      });

      main.append(pingBtn, resetBtn, stepBtn);

      const restoreBtn = el("button", "netsim-btn netsim-btn-subtle", "Restaurar ejemplo");
      restoreBtn.type = "button";
      restoreBtn.id = "netsim-restore-btn";
      restoreBtn.addEventListener("click", () => {
        state = engine.createDefaultState();
        selectedNodeId = null;
        cableSourceId = null;
        tool = "select";
        consolePcId = "pc-1";
        statusBanner = "Ejemplo inicial restaurado (PC-1 → Switch-0 → PC-2).";
        say(statusBanner);
        render();
      });

      row.append(main, restoreBtn);
      return row;
    }

    function buildLogCard(expanded) {
      const box = el("section", "netsim-log");
      box.setAttribute("aria-label", "Registro de eventos");

      const head = el("div", "netsim-log-head");
      head.appendChild(el("h3", "netsim-log-title", "Registro de eventos · Simulación"));
      const meta = statusMeta(state.simulation);
      const pill = el("span", `netsim-status-pill ${meta.cls}`, `● ${meta.text}`);
      head.appendChild(pill);
      box.appendChild(head);

      const ev = activeEvent();
      if (!expanded) {
        if (!ev) {
          box.appendChild(el("p", "netsim-log-line", state.simulation.summary));
        } else {
          const protoCls = ev.protocol === "ARP" ? "is-arp" : ev.protocol === "ERROR" ? "is-error" : "is-icmp";
          const line = el("p", "netsim-log-line");
          line.appendChild(el("span", `netsim-proto-tag ${protoCls}`, ev.protocol));
          line.appendChild(document.createTextNode(`${ev.timestamp} · ${ev.label} (${state.simulation.cursor + 1}/${state.simulation.events.length})`));
          box.appendChild(line);

          const detail = el("div", "netsim-log-detail");
          detail.appendChild(el("span", "", `Salió: ${ev.sent}`));
          detail.appendChild(el("span", "", `Recibió: ${ev.received}`));
          detail.appendChild(el("span", "", `Por qué: ${ev.reason}`));
          box.appendChild(detail);
        }
        return box;
      }

      // Vista expandida para pestaña Simulación de paquetes
      if (state.simulation.events.length === 0) {
        box.appendChild(el("p", "netsim-log-line", "Pulsa Enviar ping o Paso a paso para generar la secuencia ARP → ICMP."));
        return box;
      }
      const list = el("ol", "netsim-log-list");
      const visible = state.simulation.events.slice(0, Math.max(0, state.simulation.cursor + 1));
      visible.forEach((item) => {
        const cls = item.protocol === "ARP" ? "is-arp" : item.protocol === "ERROR" ? "is-error" : "is-icmp";
        const li = el("li", `netsim-log-item ${cls}${item.index === state.simulation.cursor ? " is-current" : ""}`);
        const top = el("div", "");
        top.appendChild(el("span", `netsim-proto-tag ${cls}`, item.protocol));
        top.appendChild(el("strong", "", `${item.timestamp} · ${item.label}`));
        li.append(top, el("div", "", `Salió: ${item.sent}`), el("div", "", `Recibió: ${item.received}`), el("div", "", `Por qué: ${item.reason}`));
        list.appendChild(li);
      });
      box.appendChild(list);
      return box;
    }

    function buildConnSummary() {
      if (!state.links.length) {
        return el("p", "netsim-conn-summary", "Conexiones: ninguna (todos los equipos están desconectados).");
      }
      const parts = state.links.map((l) => {
        const a = getNodeById(l.from)?.label || l.from;
        const b = getNodeById(l.to)?.label || l.to;
        return `${a} (${l.fromPort}) ↔ ${b} (${l.toPort})`;
      });
      return el("p", "netsim-conn-summary", `Conexiones (${state.links.length}): ${parts.join(" · ")}`);
    }

    function buildConsoleView() {
      ensureValidConsolePc();
      const wrap = el("div", "");
      wrap.style.display = "flex";
      wrap.style.flexDirection = "column";
      wrap.style.gap = "0.75rem";

      const pcs = state.nodes.filter((n) => n.type === "pc");
      const bar = el("div", "netsim-console-bar");
      const fSel = el("div", "netsim-field");
      const lSel = el("label", "", "Equipo activo");
      lSel.htmlFor = "netsim-console-pc";
      const sel = el("select");
      sel.id = "netsim-console-pc";
      pcs.forEach((pc) => {
        const opt = el("option", "", `${pc.label} (${pc.ip}/${pc.prefix})`);
        opt.value = pc.id;
        if (pc.id === consolePcId) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener("change", () => {
        consolePcId = sel.value;
        render();
      });
      fSel.append(lSel, sel);

      const otherPc = pcs.find((p) => p.id !== consolePcId);
      const chips = el("div", "netsim-console-chips");
      const quickCmds = [
        ...(otherPc ? [`ping ${otherPc.ip}`] : []),
        "ipconfig",
        "arp -a",
        "clear",
      ];
      for (const qCmd of quickCmds) {
        const cb = el("button", "netsim-tool-btn", qCmd);
        cb.type = "button";
        cb.addEventListener("click", () => {
          state = engine.runConsoleCommand(state, consolePcId, qCmd).state;
          render();
          container.querySelector("#netsim-console-input")?.focus();
        });
        chips.appendChild(cb);
      }
      bar.append(fSel, chips);

      const term = el("div", "netsim-terminal");
      term.setAttribute("role", "log");
      term.setAttribute("aria-live", "polite");
      const lines = state.consoleHistory[consolePcId] || [];
      if (!lines.length) {
        term.appendChild(el("p", "netsim-term-line", "(consola limpia)"));
      } else {
        for (const item of lines) {
          term.appendChild(el("p", `netsim-term-line is-${item.kind}`, item.text));
        }
      }

      const form = el("form", "netsim-console-form");
      const inp = el("input", "netsim-console-input");
      inp.id = "netsim-console-input";
      inp.type = "text";
      inp.autocomplete = "off";
      inp.placeholder = otherPc ? `ping ${otherPc.ip}` : "help";
      inp.setAttribute("aria-label", "Comando de consola");

      const runBtn = el("button", "netsim-btn netsim-btn-primary", "Ejecutar");
      runBtn.type = "submit";
      form.append(inp, runBtn);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        const cmd = inp.value;
        state = engine.runConsoleCommand(state, consolePcId, cmd).state;
        say(`Comando ejecutado en ${getNodeById(consolePcId)?.label || "PC"}.`);
        render();
        container.querySelector("#netsim-console-input")?.focus();
      });

      wrap.append(bar, term, form);
      return wrap;
    }

    function render() {
      const shell = el("div", "netsim-shell");
      const card = el("section", "netsim-card");
      card.setAttribute("aria-label", "Simulador de red");

      // Cabecera
      const header = el("header", "netsim-header");
      const heading = el("h1", "netsim-heading");
      heading.append(iconPath("M9 3h6v4H9zM3 17h6v4H3zM15 17h6v4h-6zM12 7v5M6 17v-5h12v5"), document.createTextNode("Topología básica · LAN inicial"));

      const tabs = el("div", "netsim-tabs");
      tabs.setAttribute("role", "tablist");
      tabs.setAttribute("aria-label", "Vistas del simulador");
      const tabDefs = [
        { id: "topology", label: "Topología" },
        { id: "simulation", label: "Simulación de paquetes" },
        { id: "console", label: "Consola" },
      ];
      for (const def of tabDefs) {
        const t = el("button", "netsim-tab", def.label);
        t.type = "button";
        t.setAttribute("role", "tab");
        t.setAttribute("aria-selected", String(activeTab === def.id));
        t.dataset.netsimTab = def.id;
        t.addEventListener("click", () => {
          activeTab = def.id;
          tool = "select";
          cableSourceId = null;
          render();
        });
        tabs.appendChild(t);
      }
      header.append(heading, tabs);
      card.appendChild(header);

      if (activeTab === "topology") {
        card.appendChild(buildToolbar());
        if (statusBanner) {
          card.appendChild(el("p", "netsim-mode-hint", statusBanner));
        }
        card.appendChild(buildCanvas());
        const insp = buildInspector();
        if (insp) card.appendChild(insp);
        card.appendChild(buildConnSummary());
        card.appendChild(buildActions());
        card.appendChild(buildLogCard(false));
      } else if (activeTab === "simulation") {
        card.appendChild(buildCanvas());
        card.appendChild(buildConnSummary());
        card.appendChild(buildActions());
        card.appendChild(buildLogCard(true));
      } else {
        card.appendChild(buildConsoleView());
        card.appendChild(buildLogCard(false));
      }

      shell.appendChild(card);
      container.replaceChildren(shell);
    }

    const onMq = (e) => {
      isMobile = e.matches;
      render();
    };
    mq.addEventListener?.("change", onMq);
    render();

    return () => {
      mq.removeEventListener?.("change", onMq);
    };
  }

  window.NetSimView = { mount };
})();
