/* Vista interactiva estilo Cisco Packet Tracer para "Redes de computadoras".
 * - SVGs adaptables a los 4 temas (Papel, Claro, Oscuro, Noche) vía variables --pt-*.
 * - Arrastre libre en tiempo real (cables, puertos y etiquetas siguen al nodo).
 * - Menú contextual (clic derecho o Shift+F10) para enlazar, configurar, consola, ping o eliminar.
 * - Modo libre inicia vacío para construir desde cero.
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

  function modelForType(type) {
    switch (type) {
      case "pc": return "PC-PT";
      case "switch": return "2960-24TT";
      case "router": return "PT8200";
      case "server": return "Server-PT";
      case "cloud": return "Cloud-PT";
      default: return "Equipo";
    }
  }

  // Iconos vectoriales que cambian sus colores automáticamente según el tema activo (--pt-*).
  function deviceIcon(type) {
    const st = { stroke: "var(--pt-stroke)", "stroke-width": "2", "stroke-linejoin": "round", "stroke-linecap": "round" };

    if (type === "switch") {
      const svg = svgEl("svg", { viewBox: "0 0 112 52", width: "86", height: "40", "aria-hidden": "true", focusable: "false" });
      // Tapa superior en perspectiva
      svg.appendChild(svgEl("polygon", { points: "14,6 98,6 108,22 4,22", fill: "var(--pt-fill-top)", ...st }));
      // Frente del chasis
      svg.appendChild(svgEl("rect", { x: "4", y: "22", width: "104", height: "23", rx: "2.5", fill: "var(--pt-fill-side)", ...st }));
      // 4 flechas opuestas sobre la tapa (estilo 2960)
      const arrow = (x1, y1, x2, y2, dir) => {
        svg.appendChild(svgEl("line", { x1, y1, x2, y2, stroke: "var(--pt-arrow)", "stroke-width": "2", "stroke-linecap": "round" }));
        svg.appendChild(svgEl("polyline", { points: dir > 0 ? `${x2 - 5},${y2 - 3.5} ${x2},${y2} ${x2 - 5},${y2 + 3.5}` : `${x2 + 5},${y2 - 3.5} ${x2},${y2} ${x2 + 5},${y2 + 3.5}`, fill: "none", stroke: "var(--pt-arrow)", "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round" }));
      };
      arrow(52, 11, 28, 11, -1);
      arrow(58, 11, 82, 11, 1);
      arrow(46, 17, 22, 17, -1);
      arrow(64, 17, 88, 17, 1);
      // 2 filas de puertos RJ-45
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 10; c++) {
          svg.appendChild(svgEl("rect", { x: String(11 + c * 7.8), y: String(27 + r * 7.5), width: "5.2", height: "5.2", rx: "0.8", fill: "var(--pt-port-bg)" }));
        }
      }
      // LEDs laterales
      svg.appendChild(svgEl("circle", { cx: "95", cy: "30", r: "2", fill: "var(--pt-port-up)" }));
      svg.appendChild(svgEl("circle", { cx: "95", cy: "37", r: "2", fill: "var(--pt-port-up)" }));
      return svg;
    }

    if (type === "router") {
      const svg = svgEl("svg", { viewBox: "0 0 100 58", width: "78", height: "45", "aria-hidden": "true", focusable: "false" });
      // Cuerpo cilíndrico
      svg.appendChild(svgEl("path", { d: "M12 22 v16 c0 8.5 17 15 38 15 s38 -6.5 38 -15 v-16 z", fill: "var(--pt-fill-side)", ...st }));
      // Cara superior elíptica
      svg.appendChild(svgEl("ellipse", { cx: "50", cy: "22", rx: "38", ry: "15", fill: "var(--pt-fill-top)", ...st }));
      // 4 flechas cruzadas (estilo PT8200 / router Cisco)
      const diag = (pts) => svg.appendChild(svgEl("path", { d: pts, fill: "none", stroke: "var(--pt-arrow)", "stroke-width": "2.2", "stroke-linecap": "round", "stroke-linejoin": "round" }));
      diag("M29 14 L44 20 M38 20 L44 20 L42 15");
      diag("M71 14 L56 20 M62 20 L56 20 L58 15");
      diag("M45 24 L30 30 M32 25 L30 30 L36 30");
      diag("M55 24 L70 30 M68 25 L70 30 L64 30");
      // LEDs frontales
      [38, 46, 54, 62].forEach((cx, i) => {
        svg.appendChild(svgEl("circle", { cx: String(cx), cy: "44", r: "1.8", fill: i === 2 ? "var(--pt-arrow)" : "var(--pt-stroke)" }));
      });
      return svg;
    }

    if (type === "cloud") {
      const svg = svgEl("svg", { viewBox: "0 0 104 60", width: "82", height: "48", "aria-hidden": "true", focusable: "false" });
      svg.appendChild(svgEl("path", {
        d: "M27 50 h50 c12 0 21 -7 21 -16.5 c0 -8.5 -7.5 -15 -17 -15.5 c-2 -9.5 -11 -15 -22 -15 c-8.5 0 -16 4 -20.5 10.2 c-1.8 -.5 -3.7 -.7 -5.7 -.7 c-9.5 0 -17.3 6.2 -18.5 14.5 C9.5 29 5 33.8 5 39.5 C5 45.6 13.5 50 27 50 z",
        fill: "var(--pt-fill-top)",
        ...st,
      }));
      return svg;
    }

    if (type === "server") {
      const svg = svgEl("svg", { viewBox: "0 0 70 62", width: "54", height: "48", "aria-hidden": "true", focusable: "false" });
      svg.appendChild(svgEl("rect", { x: "14", y: "5", width: "42", height: "52", rx: "4", fill: "var(--pt-fill)", ...st }));
      [14, 23, 32].forEach((y) => {
        svg.appendChild(svgEl("rect", { x: "20", y: String(y), width: "30", height: "5.5", rx: "1", fill: "var(--pt-screen)", stroke: "var(--pt-stroke)", "stroke-width": "1.2" }));
      });
      svg.appendChild(svgEl("circle", { cx: "24", cy: "47", r: "2.3", fill: "var(--pt-port-up)" }));
      svg.appendChild(svgEl("circle", { cx: "32", cy: "47", r: "2.3", fill: "var(--pt-arrow)" }));
      return svg;
    }

    // PC-PT: Monitor + torre + teclado + ratón
    const svg = svgEl("svg", { viewBox: "0 0 112 68", width: "86", height: "52", "aria-hidden": "true", focusable: "false" });
    svg.appendChild(svgEl("rect", { x: "8", y: "6", width: "56", height: "36", rx: "4", fill: "var(--pt-fill)", ...st }));
    svg.appendChild(svgEl("rect", { x: "13", y: "11", width: "46", height: "26", rx: "2", fill: "var(--pt-screen)", stroke: "var(--pt-stroke)", "stroke-width": "1.2" }));
    // Base monitor
    svg.appendChild(svgEl("path", { d: "M30 42 l-2 7 h16 l-2 -7 M22 49 h28", fill: "none", ...st }));
    // Torre
    svg.appendChild(svgEl("rect", { x: "72", y: "6", width: "26", height: "45", rx: "3", fill: "var(--pt-fill)", ...st }));
    svg.appendChild(svgEl("line", { x1: "78", y1: "14", x2: "92", y2: "14", stroke: "var(--pt-stroke)", "stroke-width": "1.6" }));
    svg.appendChild(svgEl("line", { x1: "78", y1: "20", x2: "92", y2: "20", stroke: "var(--pt-stroke)", "stroke-width": "1.6" }));
    svg.appendChild(svgEl("circle", { cx: "85", cy: "41", r: "2.4", fill: "var(--pt-arrow)" }));
    // Teclado
    svg.appendChild(svgEl("polygon", { points: "10,55 62,55 68,63 4,63", fill: "var(--pt-fill-top)", ...st, "stroke-width": "1.7" }));
    // Ratón
    svg.appendChild(svgEl("ellipse", { cx: "85", cy: "59", rx: "7", ry: "4.5", fill: "var(--pt-fill-top)", ...st, "stroke-width": "1.7" }));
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
      return lab.initialTopology || E.createState({ nodes: [], links: [] });
    };

    let state = savedAttempt?.topology ? E.createState(savedAttempt.topology) : E.createState(pickInitialTopo());
    let evidence = savedAttempt?.evidence ? { ...savedAttempt.evidence } : {};
    let freeReport = savedAttempt?.freeReport || "";
    let lastResult = savedAttempt?.lastResult || null;
    let submitted = Boolean(savedAttempt?.submitted);

    let activeTab = "topology";
    let tool = "select";
    let selectedId = null;
    let cableSrcId = null;
    let broadcastView = null;
    let consoleNodeId = state.nodes.find((n) => n.type === "pc")?.id || state.nodes[0]?.id || null;
    let feedbackBanner = "";
    let activeCtxMenu = null;
    let dragState = null;
    const caps = lab.capabilities || {};

    function closeCtxMenu() {
      if (activeCtxMenu) {
        activeCtxMenu.remove();
        activeCtxMenu = null;
      }
    }

    function persist() {
      if (isFreeLab) return; // Modo libre inicia vacío cada sesión si no se guarda aparte
      onSave?.({ variantId, topology: state, evidence, freeReport, submitted, lastResult, updatedAt: Date.now() });
    }

    function activeEvent() {
      const s = state.simulation;
      return s && s.cursor >= 0 && s.cursor < s.events.length ? s.events[s.cursor] : null;
    }

    function isMobile() {
      return window.matchMedia("(max-width: 680px)").matches;
    }

    function nodePos(n) {
      if (isMobile()) {
        const ordered = [...state.nodes].sort((a, b) => a.y - b.y || a.x - b.x);
        const i = ordered.findIndex((x) => x.id === n.id);
        const count = Math.max(1, ordered.length);
        if (count >= 5) {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const rows = Math.ceil(count / 2);
          return { x: col === 0 ? 27 : 73, y: rows === 1 ? 50 : 16 + (68 * row) / (rows - 1) };
        }
        return { x: 50, y: count === 1 ? 50 : 14 + (72 * i) / (count - 1) };
      }
      return { x: n.x, y: n.y };
    }

    // Menú contextual flotante (clic derecho o Shift+F10)
    function openContextMenu(node, clientX, clientY) {
      closeCtxMenu();
      const menu = el("div", "pt-ctx-menu");
      menu.setAttribute("role", "menu");
      menu.setAttribute("aria-label", `Acciones para ${node.label}`);
      menu.appendChild(el("div", "pt-ctx-head", `${modelForType(node.type)} · ${node.label}`));

      const addItem = (txt, fn, cls = "") => {
        const b = el("button", `pt-ctx-item ${cls}`.trim(), txt);
        b.type = "button";
        b.setAttribute("role", "menuitem");
        b.addEventListener("click", (e) => {
          e.stopPropagation();
          closeCtxMenu();
          fn();
        });
        menu.appendChild(b);
        return b;
      };

      // Submenú rápido: enlazar cable directamente con otro equipo
      addItem("Enlazar cable (elegir destino)...", () => {
        tool = "cable";
        cableSrcId = node.id;
        selectedId = node.id;
        feedbackBanner = `Origen de cable: ${node.label}. Haz clic en el equipo destino.`;
        render();
      });

      const others = state.nodes.filter((o) => o.id !== node.id);
      if (others.length) {
        const sub = el("div", "pt-ctx-sub");
        others.slice(0, 6).forEach((o) => {
          const already = state.links.some((l) => (l.from === node.id && l.to === o.id) || (l.from === o.id && l.to === node.id));
          if (already) return;
          const ob = el("button", "pt-ctx-item", `→ Conectar con ${o.label}`);
          ob.type = "button";
          ob.addEventListener("click", (e) => {
            e.stopPropagation();
            closeCtxMenu();
            const res = E.connectNodes(state, node.id, o.id);
            feedbackBanner = res.ok ? `Cable conectado: ${node.label} ↔ ${o.label}.` : res.error;
            if (res.ok) { state = res.state; persist(); }
            render();
          });
          sub.appendChild(ob);
        });
        if (sub.childElementCount) menu.appendChild(sub);
      }

      menu.appendChild(el("div", "pt-ctx-sep"));
      addItem("Configurar equipo", () => { selectedId = node.id; activeTab = "topology"; render(); });
      if (node.type !== "cloud") {
        addItem("Abrir consola", () => { consoleNodeId = node.id; activeTab = "console"; render(); });
      }
      if (node.type === "pc") {
        const dst = state.nodes.find((o) => o.type === "pc" && o.id !== node.id);
        if (dst) {
          addItem(`Enviar ping a ${dst.label}`, () => {
            const prep = E.tracePing(state, node.id, dst.id);
            state = prep.state;
            if (state.simulation.events.length) state = E.stepSimulation(state).state;
            announce?.(state.simulation.summary);
            persist();
            render();
          });
        }
        if (caps.vlans) {
          addItem(broadcastView ? "Ocultar broadcast" : "Ver alcance de broadcast", () => {
            broadcastView = broadcastView ? null : E.broadcastDomain(state, node.id);
            render();
          });
        }
      }

      const myLinks = state.links.filter((l) => l.from === node.id || l.to === node.id);
      if (myLinks.length) {
        menu.appendChild(el("div", "pt-ctx-sep"));
        myLinks.forEach((l) => {
          const peer = E.findNode(state, l.from === node.id ? l.to : l.from)?.label || "?";
          addItem(`Desconectar de ${peer}`, () => {
            state = E.removeLink(state, l.id).state;
            feedbackBanner = `Cable hacia ${peer} desconectado.`;
            persist();
            render();
          }, "is-danger");
        });
      }

      menu.appendChild(el("div", "pt-ctx-sep"));
      addItem(`Eliminar ${node.label}`, () => {
        const res = E.removeNode(state, node.id);
        if (res.ok) {
          state = res.state;
          if (selectedId === node.id) selectedId = null;
          if (cableSrcId === node.id) cableSrcId = null;
          feedbackBanner = `${node.label} eliminado junto con sus enlaces.`;
          persist();
          render();
        }
      }, "is-danger");

      document.body.appendChild(menu);
      const rect = menu.getBoundingClientRect();
      const left = Math.min(window.innerWidth - rect.width - 12, Math.max(12, clientX));
      const top = Math.min(window.innerHeight - rect.height - 12, Math.max(12, clientY));
      menu.style.left = `${left}px`;
      menu.style.top = `${top}px`;
      activeCtxMenu = menu;
      menu.querySelector("button")?.focus();
    }

    // Actualiza visualmente cables, puntos de puerto y etiquetas durante arrastre en vivo
    function syncLinkGeometry(canvas, posMap) {
      const svg = canvas.querySelector(".rlab-links-svg");
      if (!svg) return;
      state.links.forEach((l) => {
        const a = posMap.get(l.from);
        const b = posMap.get(l.to);
        if (!a || !b) return;
        const line = svg.querySelector(`line[data-link-id="${l.id}"]`);
        if (line) {
          line.setAttribute("x1", String(a.x));
          line.setAttribute("y1", String(a.y));
          line.setAttribute("x2", String(b.x));
          line.setAttribute("y2", String(b.y));
        }
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy) || 1;
        const isVert = Math.abs(dy) > Math.abs(dx);
        const off = isVert ? Math.min(16, dist * 0.34) : Math.min(13, dist * 0.28);
        const p1 = { x: a.x + (dx / dist) * off, y: a.y + (dy / dist) * off };
        const p2 = { x: b.x - (dx / dist) * off, y: b.y - (dy / dist) * off };
        const d1 = canvas.querySelector(`[data-port-dot="${l.id}-a"]`);
        const d2 = canvas.querySelector(`[data-port-dot="${l.id}-b"]`);
        const l1 = canvas.querySelector(`[data-port-lbl="${l.id}-a"]`);
        const l2 = canvas.querySelector(`[data-port-lbl="${l.id}-b"]`);
        if (d1) { d1.style.left = `${p1.x}%`; d1.style.top = `${p1.y}%`; }
        if (d2) { d2.style.left = `${p2.x}%`; d2.style.top = `${p2.y}%`; }
        const nx = isVert ? 4.8 : 0;
        const ny = isVert ? 0 : -5.4;
        if (l1) { l1.style.left = `${p1.x + nx}%`; l1.style.top = `${p1.y + ny}%`; }
        if (l2) { l2.style.left = `${p2.x + nx}%`; l2.style.top = `${p2.y + ny}%`; }
      });
    }

    function buildCanvas() {
      const canvas = el("div", "rlab-canvas");
      canvas.setAttribute("role", "region");
      canvas.setAttribute("aria-label", `Topología de ${lab.title}`);

      if (!state.nodes.length) {
        const hint = el("div", "pt-empty-hint");
        hint.append(
          el("strong", "", "Lienzo vacío (Modo libre)"),
          el("span", "", "Agrega equipos con + PC, + Switch, + Router, + Servidor o + Nube."),
          el("span", "", "Arrastra cualquier equipo libremente o haz clic derecho para enlazar cables.")
        );
        canvas.appendChild(hint);
        return canvas;
      }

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

        const line = svgEl("line", { x1: a.x, y1: a.y, x2: b.x, y2: b.y, class: cls.join(" "), "data-link-id": l.id });
        line.setAttribute("vector-effect", "non-scaling-stroke");
        svg.appendChild(line);

        // Puntos de puerto y etiquetas Fa0/x, Gi0/x
        const isDown = ev && !ev.ok && ev.linkId === l.id;
        const dotCls = isDown ? "netsim-port-dot-html is-error" : "netsim-port-dot-html";
        const da = el("span", dotCls); da.dataset.portDot = `${l.id}-a`;
        const db = el("span", dotCls); db.dataset.portDot = `${l.id}-b`;
        const la = el("span", "pt-port-label", l.fromPort || "Fa0/1"); la.dataset.portLbl = `${l.id}-a`;
        const lb = el("span", "pt-port-label", l.toPort || "Fa0/1"); lb.dataset.portLbl = `${l.id}-b`;
        canvas.append(da, db, la, lb);
      }
      canvas.appendChild(svg);
      syncLinkGeometry(canvas, posMap);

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

        const sub = n.type === "pc" || n.type === "server"
          ? `${n.label}${n.ip ? ` · ${n.ip}` : ""}`
          : n.label;
        btn.setAttribute("aria-label", `${modelForType(n.type)} ${sub}`);
        btn.append(
          deviceIcon(n.type),
          el("span", "pt-model-label", modelForType(n.type)),
          el("span", "pt-name-label", n.label)
        );
        if (n.ip) btn.appendChild(el("span", "rlab-node-sub", `${n.ip}${n.ipv6 ? " · v6" : ""}`));

        // Arrastre libre con actualización instantánea de cables y etiquetas
        btn.addEventListener("pointerdown", (e) => {
          if (e.button !== 0 || isMobile() || tool !== "select") return;
          closeCtxMenu();
          dragState = {
            id: n.id,
            moved: false,
            startX: e.clientX,
            startY: e.clientY,
            origX: n.x,
            origY: n.y,
            rect: canvas.getBoundingClientRect(),
          };
          btn.setPointerCapture?.(e.pointerId);
        });

        btn.addEventListener("pointermove", (e) => {
          if (!dragState || dragState.id !== n.id) return;
          const dx = e.clientX - dragState.startX;
          const dy = e.clientY - dragState.startY;
          if (Math.abs(dx) > 4 || Math.abs(dy) > 4) dragState.moved = true;
          if (!dragState.moved) return;
          const nx = Math.min(92, Math.max(8, dragState.origX + (dx / dragState.rect.width) * 100));
          const ny = Math.min(84, Math.max(16, dragState.origY + (dy / dragState.rect.height) * 100));
          btn.style.left = `${nx}%`;
          btn.style.top = `${ny}%`;
          posMap.set(n.id, { x: nx, y: ny });
          syncLinkGeometry(canvas, posMap);
        });

        btn.addEventListener("pointerup", (e) => {
          if (!dragState || dragState.id !== n.id) return;
          const d = dragState;
          dragState = null;
          if (d.moved) {
            const nx = d.origX + ((e.clientX - d.startX) / d.rect.width) * 100;
            const ny = d.origY + ((e.clientY - d.startY) / d.rect.height) * 100;
            const res = E.moveNode(state, n.id, nx, ny);
            if (res.ok) {
              state = res.state;
              persist();
            }
            btn.dataset.justDragged = "1";
            setTimeout(() => { delete btn.dataset.justDragged; }, 60);
          }
        });

        // Clic derecho: abrir menú contextual
        btn.addEventListener("contextmenu", (e) => {
          e.preventDefault();
          e.stopPropagation();
          selectedId = n.id;
          openContextMenu(n, e.clientX, e.clientY);
        });

        // Teclado: flechas para mover libremente, Shift+F10 / ContextMenu para menú
        btn.addEventListener("keydown", (e) => {
          if (e.key === "ContextMenu" || (e.shiftKey && e.key === "F10")) {
            e.preventDefault();
            const r = btn.getBoundingClientRect();
            openContextMenu(n, r.left + r.width / 2, r.top + r.height / 2);
            return;
          }
          if (isMobile()) return;
          const step = e.shiftKey ? 6 : 2;
          let dx = 0; let dy = 0;
          if (e.key === "ArrowLeft") dx = -step;
          else if (e.key === "ArrowRight") dx = step;
          else if (e.key === "ArrowUp") dy = -step;
          else if (e.key === "ArrowDown") dy = step;
          else return;
          e.preventDefault();
          const res = E.moveNode(state, n.id, n.x + dx, n.y + dy);
          if (res.ok) {
            state = res.state;
            persist();
            render();
            container.querySelector(`.rlab-node[data-node-id="${n.id}"]`)?.focus();
          }
        });

        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          if (btn.dataset.justDragged) return;
          closeCtxMenu();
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
          if (n.type !== "cloud") consoleNodeId = n.id;
          render();
        });

        canvas.appendChild(btn);
      }

      canvas.addEventListener("click", () => {
        closeCtxMenu();
        if (selectedId || cableSrcId) {
          selectedId = null;
          cableSrcId = null;
          render();
        }
      });

      return canvas;
    }

    function buildInspector() {
      if (!selectedId) return null;
      const n = E.findNode(state, selectedId);
      if (!n) return null;

      const panel = el("section", "rlab-panel");
      panel.setAttribute("aria-label", `Configuración de ${n.label}`);
      panel.appendChild(el("strong", "", `Configuración · ${modelForType(n.type)} (${n.label})`));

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
        const rtRow = el("div", "rlab-fields");
        rtRow.append(fDst.f, fP.f, fNh.f, addRt);
        panel.append(rBox, rtRow);
        if ((n.staticRoutes || []).length) {
          const rList = el("div", "rlab-actions");
          n.staticRoutes.forEach((rt, idx) => {
            const rb = el("button", "rlab-btn", `✕ S ${rt.dst}/${rt.prefix} vía ${rt.nextHop}`);
            rb.type = "button";
            rb.addEventListener("click", () => {
              state = E.updateNode(state, n.id, { staticRoutes: n.staticRoutes.filter((_, i) => i !== idx) }).state;
              persist();
              render();
            });
            rList.appendChild(rb);
          });
          panel.appendChild(rList);
        }
      }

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
      if (state.simulation.sourceId && pcs.some((p) => p.id === state.simulation.sourceId)) selSrc.value = state.simulation.sourceId;
      if (state.simulation.targetId && pcs.some((p) => p.id === state.simulation.targetId)) selDst.value = state.simulation.targetId;

      const pingBtn = el("button", "rlab-btn rlab-btn-primary", "Enviar ping");
      pingBtn.type = "button";
      pingBtn.id = "rlab-ping-btn";
      pingBtn.disabled = pcs.length < 2;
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
      stepBtn.disabled = pcs.length < 2 && !state.simulation.events.length;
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
        p6Btn.disabled = pcs.length < 2;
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

      const restoreBtn = el("button", "rlab-btn", isFreeLab ? "Vaciar lienzo" : "Restaurar escenario");
      restoreBtn.type = "button";
      restoreBtn.addEventListener("click", () => {
        state = E.createState(pickInitialTopo());
        selectedId = null;
        cableSrcId = null;
        broadcastView = null;
        feedbackBanner = isFreeLab ? "Lienzo vacío listo para empezar." : "Escenario inicial restaurado.";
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
        box.appendChild(el("p", "", "Sin eventos activos. Pulsa Enviar ping o Paso a paso (clic derecho en un equipo para más acciones)."));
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
      const nodes = state.nodes.filter((n) => n.type !== "cloud");
      if (!nodes.length) {
        wrap.appendChild(el("p", "", "Agrega al menos un equipo en Topología para usar la consola."));
        return wrap;
      }
      if (!nodes.some((n) => n.id === consoleNodeId)) consoleNodeId = nodes[0].id;
      const top = el("div", "rlab-fields");
      const fNode = el("div", "rlab-field");
      const lNode = el("label", "", "Equipo");
      lNode.htmlFor = "rlab-con-node";
      const sel = el("select");
      sel.id = "rlab-con-node";
      nodes.forEach((n) => {
        const opt = el("option", "", n.label);
        opt.value = n.id;
        if (n.id === consoleNodeId) opt.selected = true;
        sel.appendChild(opt);
      });
      sel.addEventListener("change", () => { consoleNodeId = sel.value; render(); });
      fNode.append(lNode, sel);
      top.appendChild(fNode);

      ["ipconfig", "arp -a", "show mac address-table", "show vlan brief", "show ip interface brief", "show ip route", "help"].forEach((q) => {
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
          rad.addEventListener("change", () => { evidence[p.id] = opt.id; persist(); });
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
        wrap.appendChild(el("p", lastResult.passed ? "rlab-ok" : "rlab-err", `Resultado automático: ${lastResult.total}/100 · Funcionamiento ${s.functioning.points}/40 · Restricciones ${s.constraints.points}/30 · Evidencias ${s.evidence.points}/30`));
        const tbl = el("table", "rlab-rubric-table");
        const thead = el("thead"); const htr = el("tr");
        ["Criterio", "Estado", "Puntaje", "Detalle"].forEach((h) => htr.appendChild(el("th", "", h)));
        thead.appendChild(htr); tbl.appendChild(thead);
        const tb = el("tbody");
        lastResult.checks.forEach((c) => {
          const tr = el("tr");
          tr.append(el("td", "", c.label), el("td", c.ok ? "rlab-ok" : "rlab-err", c.ok ? "✓ Cumple" : "✗ Pendiente"), el("td", "", `${c.points}/${c.max}`), el("td", "", c.detail));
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
        if (lab.referenceSolution.expectedOutput) det.appendChild(el("pre", "redes-pre", lab.referenceSolution.expectedOutput));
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
      closeCtxMenu();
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
            selectedId = null; submitted = false; lastResult = null;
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
        const addBtn = (lbl, type) => {
          const b = el("button", "rlab-btn", lbl);
          b.type = "button";
          b.addEventListener("click", () => {
            const count = state.nodes.length;
            const opts = isFreeLab ? { x: 20 + ((count * 19) % 62), y: 24 + ((count * 21) % 52) } : {};
            const r = E.addNode(state, type, opts);
            if (r.ok) {
              state = r.state;
              selectedId = r.nodeId;
              if (type !== "cloud") consoleNodeId = r.nodeId;
              feedbackBanner = `${modelForType(type)} agregado. Arrástralo libremente o haz clic derecho para enlazar.`;
              persist();
              render();
            }
          });
          tb.appendChild(b);
        };
        if (caps.addPc !== false) addBtn("+ PC", "pc");
        if (caps.addSwitch !== false) addBtn("+ Switch", "switch");
        if (caps.addRouter) addBtn("+ Router", "router");
        if (caps.addServer) addBtn("+ Servidor", "server");
        if (caps.addCloud) addBtn("+ Nube", "cloud");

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

    const onGlobalClick = () => closeCtxMenu();
    const onGlobalKey = (e) => { if (e.key === "Escape") closeCtxMenu(); };
    document.addEventListener("click", onGlobalClick);
    document.addEventListener("keydown", onGlobalKey);
    render();

    return () => {
      closeCtxMenu();
      document.removeEventListener("click", onGlobalClick);
      document.removeEventListener("keydown", onGlobalKey);
    };
  }

  window.RedesLabView = { mount };
})();
