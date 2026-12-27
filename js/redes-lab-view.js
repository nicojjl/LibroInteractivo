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

  // Familia original de iconos vectoriales fieles a los bocetos del usuario y adaptables a los 4 temas (--pt-*).
  function deviceIcon(type) {
    const st = { stroke: "var(--pt-stroke)", "stroke-width": "2.4", "stroke-linejoin": "round", "stroke-linecap": "round" };

    if (type === "switch") {
      const svg = svgEl("svg", { viewBox: "0 0 140 72", width: "96", height: "49", class: "pt-dev-svg", "aria-hidden": "true", focusable: "false" });
      // Chasis superior en perspectiva + frontal
      svg.appendChild(svgEl("polygon", { points: "22,9 118,9 132,33 8,33", fill: "var(--pt-fill-top)", ...st }));
      svg.appendChild(svgEl("rect", { x: "8", y: "33", width: "124", height: "31", rx: "4", fill: "var(--pt-fill-side)", ...st }));
      // 4 flechas huecas escalonadas (izq/izq, der/der)
      const swArrow = (pts) => svg.appendChild(svgEl("polygon", { points: pts, fill: "var(--pt-arrow-fill)", stroke: "var(--pt-stroke)", "stroke-width": "1.6", "stroke-linejoin": "round" }));
      swArrow("67,17 44,17 46,13.5 34,18.2 44,22.5 42,19.4 67,19.4");
      swArrow("73,16.4 96,16.4 94,13 106,17.6 96,22 98,18.8 73,18.8");
      swArrow("62,25.5 38,25.5 40,22.2 27,26.8 38,31.2 36,28 62,28");
      swArrow("74,25.5 99,25.5 97,22.2 110,26.8 99,31.2 101,28 74,28");
      // Bahía de puertos 2x8 RJ-45 muescados
      svg.appendChild(svgEl("rect", { x: "13", y: "38", width: "92", height: "21", rx: "2", fill: "var(--pt-port-bg)", stroke: "var(--pt-stroke)", "stroke-width": "1.6" }));
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 8; c++) {
          const px = 16.5 + c * 10.8;
          const py = 40.5 + r * 9;
          svg.appendChild(svgEl("path", {
            d: `M${px},${py} h8.4 v5.4 h-1.9 v1.8 h-4.6 v-1.8 h-1.9 z`,
            fill: "var(--pt-fill-top)",
            stroke: "var(--pt-stroke)",
            "stroke-width": "1.2",
            "stroke-linejoin": "round",
          }));
        }
      }
      // 2 LEDs redondos + 3 ranuras SFP/consola a la derecha
      svg.appendChild(svgEl("circle", { cx: "112", cy: "43", r: "1.9", fill: "var(--pt-port-up)", stroke: "var(--pt-stroke)", "stroke-width": "1.1" }));
      svg.appendChild(svgEl("circle", { cx: "118.5", cy: "43", r: "1.9", fill: "var(--pt-port-up)", stroke: "var(--pt-stroke)", "stroke-width": "1.1" }));
      svg.appendChild(svgEl("rect", { x: "123", y: "40", width: "6", height: "6", rx: "0.8", fill: "var(--pt-fill-top)", stroke: "var(--pt-stroke)", "stroke-width": "1.3" }));
      svg.appendChild(svgEl("rect", { x: "110.5", y: "51", width: "7", height: "5", rx: "0.8", fill: "var(--pt-fill-top)", stroke: "var(--pt-stroke)", "stroke-width": "1.3" }));
      svg.appendChild(svgEl("rect", { x: "122", y: "51", width: "7", height: "5", rx: "0.8", fill: "var(--pt-fill-top)", stroke: "var(--pt-stroke)", "stroke-width": "1.3" }));
      return svg;
    }

    if (type === "router") {
      const svg = svgEl("svg", { viewBox: "0 0 124 80", width: "86", height: "55", class: "pt-dev-svg", "aria-hidden": "true", focusable: "false" });
      // Cilindro 3D: lateral + tapa elíptica
      svg.appendChild(svgEl("path", { d: "M12 29 v23 c0 11.5 22.4 20.5 50 20.5 s50 -9 50 -20.5 v-23 z", fill: "var(--pt-fill-side)", ...st }));
      svg.appendChild(svgEl("ellipse", { cx: "62", cy: "29", rx: "50", ry: "20.5", fill: "var(--pt-fill-top)", ...st }));
      // 4 flechas gruesas en ángulo (2 entrantes + 2 salientes)
      const rArrow = (pts) => svg.appendChild(svgEl("polygon", { points: pts, fill: "var(--pt-arrow-fill)", stroke: "var(--pt-stroke)", "stroke-width": "1.8", "stroke-linejoin": "round" }));
      rArrow("31,18 37,15 51,22 55,19 58,27 45,28 49,25");
      rArrow("66,22 81,16 77,13 92,15 86,23 83,20 71,26");
      rArrow("55,33 43,39 46,42 32,43 37,34 40,37 51,31");
      rArrow("92,41 86,44 72,36 68,39 65,31 78,30 74,33");
      // 3 indicadores ovalados en el frente derecho
      svg.appendChild(svgEl("ellipse", { cx: "84", cy: "59", rx: "2.3", ry: "3.4", fill: "var(--pt-port-up)", stroke: "var(--pt-stroke)", "stroke-width": "1.3" }));
      svg.appendChild(svgEl("ellipse", { cx: "93", cy: "56.5", rx: "2.3", ry: "3.4", fill: "var(--pt-arrow)", stroke: "var(--pt-stroke)", "stroke-width": "1.3" }));
      svg.appendChild(svgEl("ellipse", { cx: "102", cy: "53", rx: "2.3", ry: "3.4", fill: "var(--pt-arrow-fill)", stroke: "var(--pt-stroke)", "stroke-width": "1.3" }));
      return svg;
    }

    if (type === "cloud") {
      const svg = svgEl("svg", { viewBox: "0 0 124 72", width: "86", height: "50", class: "pt-dev-svg", "aria-hidden": "true", focusable: "false" });
      svg.appendChild(svgEl("path", {
        d: "M34 60 h58 c14 0 24 -8.2 24 -19 c0 -10.2 -8.6 -17.5 -20 -18 c-2.5 -10.8 -12.8 -18 -25.4 -18 c-9.6 0 -18.2 4.6 -22.8 11.4 c-2.2 -.6 -4.6 -.8 -7 -.8 c-11 0 -20.2 7.2 -21.2 16.4 C10.4 33.8 6 40 6 46.8 C6 54.4 16.4 60 34 60 z",
        fill: "var(--pt-fill-top)",
        ...st,
      }));
      // Arcos internos suaves de brillo
      svg.appendChild(svgEl("path", { d: "M73 11 c9.6 1 16.6 6.8 18 14.5", fill: "none", stroke: "var(--pt-arrow)", "stroke-width": "1.7", "stroke-linecap": "round", opacity: "0.7" }));
      svg.appendChild(svgEl("path", { d: "M108 38 c1.6 7 -3.2 14.5 -12.2 16.2 h-16", fill: "none", stroke: "var(--pt-arrow)", "stroke-width": "1.7", "stroke-linecap": "round", opacity: "0.7" }));
      svg.appendChild(svgEl("line", { x1: "64", y1: "54.2", x2: "73", y2: "54.2", stroke: "var(--pt-arrow)", "stroke-width": "1.7", "stroke-linecap": "round", opacity: "0.7" }));
      return svg;
    }

    if (type === "server") {
      const svg = svgEl("svg", { viewBox: "0 0 80 92", width: "56", height: "64", class: "pt-dev-svg", "aria-hidden": "true", focusable: "false" });
      // Chasis vertical redondeado
      svg.appendChild(svgEl("rect", { x: "10", y: "6", width: "60", height: "80", rx: "8", fill: "var(--pt-fill-side)", ...st }));
      // Bisel frontal interior
      svg.appendChild(svgEl("rect", { x: "16", y: "12", width: "48", height: "52", rx: "5", fill: "var(--pt-fill-top)", stroke: "var(--pt-stroke)", "stroke-width": "1.9" }));
      // 3 bahías horizontales
      [20, 33, 46].forEach((y) => {
        svg.appendChild(svgEl("rect", { x: "22", y: String(y), width: "36", height: "7.8", rx: "1.6", fill: "var(--pt-fill-side)", stroke: "var(--pt-stroke)", "stroke-width": "1.7" }));
      });
      // Ranura óptica inferior izquierda + LED circular inferior derecho
      svg.appendChild(svgEl("rect", { x: "21", y: "71", width: "19", height: "5.2", rx: "1.2", fill: "var(--pt-fill-top)", stroke: "var(--pt-stroke)", "stroke-width": "1.7" }));
      svg.appendChild(svgEl("circle", { cx: "56", cy: "73.6", r: "3.2", fill: "var(--pt-port-up)", stroke: "var(--pt-stroke)", "stroke-width": "1.7" }));
      return svg;
    }

    // PC: monitor widescreen + base + teclado + ratón (sin torre, silueta limpia)
    const svg = svgEl("svg", { viewBox: "0 0 100 68", width: "78", height: "53", class: "pt-dev-svg", "aria-hidden": "true", focusable: "false" });
    svg.appendChild(svgEl("rect", { x: "14", y: "6", width: "68", height: "40", rx: "4.5", fill: "var(--pt-fill)", ...st }));
    svg.appendChild(svgEl("rect", { x: "20", y: "11", width: "56", height: "29", rx: "2", fill: "var(--pt-screen)", stroke: "var(--pt-stroke)", "stroke-width": "1.3" }));
    svg.appendChild(svgEl("line", { x1: "28", y1: "20", x2: "48", y2: "20", stroke: "var(--pt-arrow)", "stroke-width": "1.8", opacity: "0.45", "stroke-linecap": "round" }));
    svg.appendChild(svgEl("line", { x1: "28", y1: "27", x2: "60", y2: "27", stroke: "var(--pt-stroke)", "stroke-width": "1.5", opacity: "0.28", "stroke-linecap": "round" }));
    svg.appendChild(svgEl("path", { d: "M42 46 l-2 6 h16 l-2 -6 M33 52 h30", fill: "none", ...st }));
    svg.appendChild(svgEl("polygon", { points: "16,56 72,56 78,64 10,64", fill: "var(--pt-fill-top)", ...st, "stroke-width": "1.8" }));
    svg.appendChild(svgEl("ellipse", { cx: "88", cy: "60", rx: "6.5", ry: "4.2", fill: "var(--pt-fill-top)", ...st, "stroke-width": "1.8" }));
    return svg;
  }

  // Ilustración original del panel frontal/trasero para ubicar puertos en el inspector
  function deviceHardwareSvg(node, portStatuses) {
    const portColor = (p) => {
      if (!p) return "var(--pt-fill-side)";
      if (p.status === "incompatible") return "var(--pt-arrow-fill)";
      if (p.status === "occupied") return p.up === false ? "var(--pt-port-down)" : "var(--pt-port-up)";
      return p.up === false ? "var(--pt-port-down)" : "var(--pt-fill-side)";
    };
    const svg = svgEl("svg", { viewBox: "0 0 280 68", class: "pt-hw-svg", role: "img", "aria-label": `Panel de puertos de ${node.label}` });
    svg.appendChild(svgEl("rect", { x: "6", y: "10", width: "268", height: "48", rx: "6", fill: "var(--pt-port-bg)", stroke: "var(--pt-stroke)", "stroke-width": "1.8" }));

    if (node.type === "pc") {
      const fe = portStatuses.find((p) => p.name === "FastEthernet0");
      const rs = portStatuses.find((p) => p.name === "RS 232");
      svg.appendChild(svgEl("text", { x: "18", y: "26", fill: "#cbd5e1", "font-size": "9", "font-family": "system-ui, sans-serif" })).textContent = "PANEL TRASERO · PC";
      svg.appendChild(svgEl("rect", { x: "20", y: "32", width: "28", height: "18", rx: "3", fill: portColor(fe), stroke: "#cbd5e1", "stroke-width": "1.2" }));
      svg.appendChild(svgEl("text", { x: "55", y: "44", fill: "#f8fafc", "font-size": "9.5", "font-family": "monospace" })).textContent = "Fa0";
      svg.appendChild(svgEl("rect", { x: "96", y: "34", width: "30", height: "14", rx: "3", fill: portColor(rs), stroke: "#cbd5e1", "stroke-width": "1.2" }));
      svg.appendChild(svgEl("text", { x: "132", y: "44", fill: "#cbd5e1", "font-size": "9", "font-family": "monospace" })).textContent = "RS 232";
      svg.appendChild(svgEl("circle", { cx: "248", cy: "34", r: "7", fill: "var(--pt-port-up)", stroke: "#cbd5e1", "stroke-width": "1.2" }));
      return svg;
    }

    if (node.type === "server") {
      const fe = portStatuses.find((p) => p.name === "FastEthernet0");
      const cs = portStatuses.find((p) => p.name === "Console");
      svg.appendChild(svgEl("text", { x: "18", y: "24", fill: "#cbd5e1", "font-size": "8.5", "font-family": "system-ui, sans-serif" })).textContent = "FRONTAL RACK · SERVER";
      for (let b = 0; b < 3; b++) {
        svg.appendChild(svgEl("rect", { x: String(18 + b * 46), y: "30", width: "40", height: "20", rx: "2", fill: "var(--pt-fill-side)", opacity: "0.28", stroke: "#94a3b8", "stroke-width": "1" }));
      }
      svg.appendChild(svgEl("rect", { x: "172", y: "31", width: "22", height: "18", rx: "2.5", fill: portColor(fe), stroke: "#cbd5e1", "stroke-width": "1.2" }));
      svg.appendChild(svgEl("text", { x: "198", y: "43", fill: "#f8fafc", "font-size": "9", "font-family": "monospace" })).textContent = "Fa0";
      svg.appendChild(svgEl("rect", { x: "226", y: "31", width: "18", height: "18", rx: "2.5", fill: portColor(cs), stroke: "#cbd5e1", "stroke-width": "1.2" }));
      svg.appendChild(svgEl("text", { x: "247", y: "43", fill: "#cbd5e1", "font-size": "8.2", "font-family": "monospace" })).textContent = "Con";
      return svg;
    }

    if (node.type === "router") {
      const eth = portStatuses.filter((p) => p.kind === "ethernet");
      const cs = portStatuses.find((p) => p.name === "Console");
      svg.appendChild(svgEl("text", { x: "18", y: "23", fill: "#cbd5e1", "font-size": "8.5", "font-family": "system-ui, sans-serif" })).textContent = "PANEL TRASERO · ROUTER";
      eth.slice(0, 3).forEach((p, idx) => {
        const x = 18 + idx * 62;
        svg.appendChild(svgEl("rect", { x: String(x), y: "30", width: "26", height: "18", rx: "3", fill: portColor(p), stroke: "#cbd5e1", "stroke-width": "1.2" }));
        svg.appendChild(svgEl("text", { x: String(x + 30), y: "42", fill: "#f8fafc", "font-size": "8.5", "font-family": "monospace" })).textContent = `G0/${idx}`;
      });
      svg.appendChild(svgEl("rect", { x: "212", y: "30", width: "22", height: "18", rx: "3", fill: portColor(cs), stroke: "#cbd5e1", "stroke-width": "1.2" }));
      svg.appendChild(svgEl("text", { x: "238", y: "42", fill: "#cbd5e1", "font-size": "8", "font-family": "monospace" })).textContent = "Con";
      return svg;
    }

    if (node.type === "switch") {
      svg.appendChild(svgEl("text", { x: "16", y: "21", fill: "#cbd5e1", "font-size": "8", "font-family": "system-ui, sans-serif" })).textContent = "FRONTAL · SWITCH 24 PUERTOS + 2 UPLINK";
      for (let i = 0; i < 24; i++) {
        const row = i < 12 ? 0 : 1;
        const col = i % 12;
        const p = portStatuses.find((x) => x.name === `FastEthernet0/${i + 1}`);
        svg.appendChild(svgEl("rect", { x: String(16 + col * 16), y: String(26 + row * 14), width: "12", height: "10", rx: "1.5", fill: portColor(p), stroke: "#94a3b8", "stroke-width": "0.9" }));
      }
      ["GigabitEthernet0/1", "GigabitEthernet0/2"].forEach((name, idx) => {
        const p = portStatuses.find((x) => x.name === name);
        svg.appendChild(svgEl("rect", { x: String(216 + idx * 18), y: "28", width: "14", height: "12", rx: "1.5", fill: portColor(p), stroke: "#cbd5e1", "stroke-width": "1" }));
      });
      const cs = portStatuses.find((x) => x.name === "Console");
      svg.appendChild(svgEl("rect", { x: "254", y: "38", width: "12", height: "12", rx: "1.5", fill: portColor(cs), stroke: "#cbd5e1", "stroke-width": "1" }));
      return svg;
    }

    svg.appendChild(svgEl("text", { x: "18", y: "24", fill: "#cbd5e1", "font-size": "8.5", "font-family": "system-ui, sans-serif" })).textContent = "NUBE · ACCESOS WAN/LAN";
    portStatuses.slice(0, 4).forEach((p, idx) => {
      svg.appendChild(svgEl("rect", { x: String(20 + idx * 60), y: "30", width: "26", height: "18", rx: "3", fill: portColor(p), stroke: "#cbd5e1", "stroke-width": "1.2" }));
      svg.appendChild(svgEl("text", { x: String(50 + idx * 60), y: "42", fill: "#f8fafc", "font-size": "8.5", "font-family": "monospace" })).textContent = `F0/${idx}`;
    });
    return svg;
  }

  function mount(container, { lab, savedAttempt, onSave, onComplete, announce, isFreeLab = false, isPractice = false, engineOverride = null, wasmError = "", onRetryWasm = null } = {}) {
    if (wasmError && !isFreeLab && !isPractice) {
      const card = el("section", "rlab-card");
      card.setAttribute("aria-label", lab?.title || "Laboratorio Redes");
      const box = el("div", "rlab-wasm-error");
      box.setAttribute("role", "alert");
      box.append(
        el("strong", "", `No se pudo iniciar el evaluador Rust/WASM para ${lab?.title || "este certamen"}`),
        el("p", "", `Motivo: ${wasmError}`),
        el("p", "", "Por contrato de verificación, no se calcula ni guarda una calificación usando el motor JavaScript como respaldo.")
      );
      if (typeof onRetryWasm === "function") {
        const retry = el("button", "rlab-btn rlab-btn-primary", "Reintentar carga");
        retry.type = "button";
        retry.id = "rlab-retry-wasm";
        retry.addEventListener("click", () => onRetryWasm());
        box.appendChild(retry);
      }
      if (savedAttempt?.lastResult) {
        const hist = el("p", "rlab-delivered-note", `Último intento guardado en historial: ${savedAttempt.lastResult.total}/100 (solo lectura).`);
        box.appendChild(hist);
      }
      card.appendChild(box);
      container.replaceChildren(card);
      return () => {};
    }

    const E = engineOverride || window.RedesEngine;
    const G = window.RedesGrader;
    if (!E || (!G && !E.isV2)) {
      container.replaceChildren(el("p", "", "No se pudo cargar el motor de Redes."));
      return () => {};
    }

    const variants = Array.isArray(lab.variants) && lab.variants.length ? lab.variants : null;
    let variantId = savedAttempt?.variantId || variants?.[0]?.id || "A";
    const activityVersion = savedAttempt?.activityVersion || `${lab.id}-v2`;
    const isLegacyAttempt = Boolean(savedAttempt && !savedAttempt.activityVersion && !savedAttempt.contractVersion);
    const pickInitialTopo = () => {
      if (variants) return variants.find((v) => v.id === variantId)?.initialTopology || lab.initialTopology;
      return lab.initialTopology || E.createState({ nodes: [], links: [] });
    };

    let state = E.isV2 && typeof E.loadLab === "function"
      ? E.loadLab(lab, variantId, savedAttempt)
      : (savedAttempt?.topology ? E.createState(savedAttempt.topology) : E.createState(pickInitialTopo()));
    let evidence = savedAttempt?.evidence ? { ...savedAttempt.evidence } : {};
    let freeReport = savedAttempt?.freeReport || "";
    let lastResult = savedAttempt?.lastResult || null;
    let progressResult = E.isV2 && typeof E.evaluateLab === "function" ? E.evaluateLab(evidence) : null;
    let submitted = Boolean(savedAttempt?.submitted);
    let progressExpanded = false;

    let activeTab = "topology";
    let inspectorTab = "config";
    let showDeviceBar = true;
    let showCanvasDevices = true;
    let tool = "select";
    let cableType = null;
    let selectedId = null;
    let selectedLinkId = null;
    let cableSrc = null; // { nodeId, portId, portName }
    let cableSrcId = null;
    let broadcastView = null;
    let consoleNodeId = state.nodes.find((n) => n.type === "pc")?.id || state.nodes[0]?.id || null;
    let feedbackBanner = "";
    let activeCtxMenu = null;
    let activePortMenu = null;
    let lastPortTriggerId = null;
    let activeCanvasRef = null;
    let activeWorkspaceRef = null;
    let activePosMapRef = null;
    let activeLinkCache = null; // Map linkId -> { l, nA, nB, line, hit, triA, triB }
    let dragRafId = null;
    let dragPending = null;
    let dragState = null;
    const caps = lab.capabilities || {};

    function closeCtxMenu() {
      if (activeCtxMenu) {
        activeCtxMenu.remove();
        activeCtxMenu = null;
      }
    }

    function closePortMenu(restoreFocus = false) {
      if (activePortMenu) {
        activePortMenu.remove();
        activePortMenu = null;
      }
      if (restoreFocus && lastPortTriggerId) {
        const target = container.querySelector(`.rlab-node[data-node-id="${lastPortTriggerId}"]`);
        target?.focus();
      }
    }

    function cancelCableMode(msg = "Conexión cancelada.", restoreFocus = false) {
      const had = tool === "cable" || cableSrc || activePortMenu;
      closePortMenu(false);
      tool = "select";
      cableType = null;
      cableSrc = null;
      cableSrcId = null;
      if (had) feedbackBanner = msg;
      render();
      if (restoreFocus && lastPortTriggerId) {
        container.querySelector(`.rlab-node[data-node-id="${lastPortTriggerId}"]`)?.focus();
      }
    }

    function updatePreviewLine(clientX, clientY) {
      if (!activeCanvasRef || !cableSrc || !activePosMapRef) return;
      const svg = activeCanvasRef.querySelector(".rlab-links-svg");
      if (!svg) return;
      let pl = svg.querySelector(".rlab-link-preview");
      if (!pl) {
        pl = svgEl("line", { class: "rlab-link-preview", "aria-hidden": "true" });
        svg.appendChild(pl);
      }
      const rect = activeCanvasRef.getBoundingClientRect();
      const pSrc = activePosMapRef.get(cableSrc.nodeId);
      if (!pSrc) return;
      const x1 = (pSrc.x / 100) * rect.width;
      const y1 = (pSrc.y / 100) * rect.height - 16;
      const x2 = Math.min(rect.width, Math.max(0, clientX - rect.left));
      const y2 = Math.min(rect.height, Math.max(0, clientY - rect.top));
      pl.setAttribute("x1", x1.toFixed(1));
      pl.setAttribute("y1", y1.toFixed(1));
      pl.setAttribute("x2", x2.toFixed(1));
      pl.setAttribute("y2", y2.toFixed(1));
    }

    function openPortMenu(node, anchorBtn) {
      closeCtxMenu();
      closePortMenu(false);
      lastPortTriggerId = node.id;
      const cType = cableType || "auto";
      const isDest = Boolean(cableSrc && cableSrc.nodeId !== node.id);
      const statuses = E.getPortStatuses(state, node.id, cType);

      const menu = el("div", "pt-port-menu");
      menu.setAttribute("role", "menu");
      menu.dataset.portMenuNode = node.id;
      menu.setAttribute("aria-label", `${isDest ? "Puerto de destino" : "Puerto de origen"} en ${node.label}`);

      const head = el("div", "pt-port-head");
      const titleRow = el("div", "pt-port-title-row");
      const cIco = svgEl("svg", { viewBox: "0 0 24 24", width: "18", height: "18", fill: "none", stroke: "var(--accent)", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" });
      cIco.appendChild(svgEl("path", { d: "M7 7h10v4H7zM9 11v6M15 11v6M5 17h14" }));
      titleRow.append(cIco, el("strong", "pt-port-title", `${isDest ? "Destino" : "Origen"} · ${node.label}`));
      head.append(
        titleRow,
        el("span", "pt-port-sub", `${modelForType(node.type)} · Cable ${cType === "auto" ? "Automático" : "Ethernet"}`)
      );
      menu.appendChild(head);

      const list = el("div", "pt-port-list");
      const pickPort = (portInfo) => {
        if (portInfo.status !== "free") {
          feedbackBanner = `${portInfo.name} (${portInfo.statusLabel}): ${portInfo.reason}`;
          announce?.(feedbackBanner);
          const msgEl = menu.querySelector(".pt-port-msg");
          if (msgEl) {
            msgEl.textContent = feedbackBanner;
            msgEl.hidden = false;
          }
          return;
        }
        if (!cableSrc || cableSrc.nodeId === node.id) {
          cableSrc = { nodeId: node.id, portId: portInfo.id, portName: portInfo.name };
          cableSrcId = node.id;
          selectedId = null;
          selectedLinkId = null;
          feedbackBanner = `Origen: ${node.label} (${portInfo.name}). Elige equipo de destino o pulsa Esc para cancelar.`;
          announce?.(feedbackBanner);
          closePortMenu(false);
          render();
          return;
        }
        const res = E.connectNodes(state, cableSrc.nodeId, node.id, {
          cableType: cType,
          fromPort: cableSrc.portId,
          toPort: portInfo.id,
        });
        const srcNode = E.findNode(state, cableSrc.nodeId);
        if (!res.ok) {
          feedbackBanner = res.error;
          announce?.(feedbackBanner);
          const msgEl = menu.querySelector(".pt-port-msg");
          if (msgEl) { msgEl.textContent = res.error; msgEl.hidden = false; }
          return;
        }
        const fromLabel = srcNode ? `${srcNode.label} (${cableSrc.portName})` : cableSrc.nodeId;
        state = res.state;
        cableSrc = null;
        cableSrcId = null;
        tool = "select";
        cableType = null;
        selectedLinkId = res.linkId;
        feedbackBanner = `Conectado: ${fromLabel} ↔ ${node.label} (${portInfo.name}).`;
        announce?.(feedbackBanner);
        closePortMenu(false);
        persist();
        render();
      };

      if (cType === "auto") {
        const firstFree = statuses.find((p) => p.status === "free");
        if (firstFree) {
          const autoBtn = el("button", "pt-port-item is-auto");
          autoBtn.type = "button";
          autoBtn.setAttribute("role", "menuitem");
          const topAuto = el("span", "pt-port-row");
          topAuto.append(
            el("span", "pt-port-name", `Automático (${firstFree.name})`),
            el("span", "pt-port-badge is-free", "● Libre")
          );
          autoBtn.appendChild(topAuto);
          autoBtn.addEventListener("click", (e) => { e.stopPropagation(); pickPort(firstFree); });
          list.appendChild(autoBtn);
        }
      }

      statuses.forEach((p, idx) => {
        const btn = el("button", `pt-port-item is-${p.status}`);
        btn.type = "button";
        btn.setAttribute("role", "menuitem");
        btn.dataset.portId = p.id;
        btn.dataset.portName = p.name;
        btn.dataset.portStatus = p.status;
        if (p.status !== "free") btn.setAttribute("aria-disabled", "true");
        const reasonId = `pt-pr-${node.id}-${idx}`;
        btn.setAttribute("aria-describedby", reasonId);
        const badgeTxt = p.status === "free" ? `● ${p.statusLabel}` : (p.status === "incompatible" ? `× ${p.statusLabel}` : `● ${p.statusLabel}`);
        const top = el("span", "pt-port-row");
        top.append(
          el("span", "pt-port-name", p.name),
          el("span", `pt-port-badge is-${p.status}`, badgeTxt)
        );
        const rsn = el("span", "pt-port-reason", p.reason);
        rsn.id = reasonId;
        btn.append(top, rsn);
        btn.addEventListener("click", (e) => {
          e.stopPropagation();
          pickPort(p);
        });
        list.appendChild(btn);
      });

      const msgEl = el("p", "pt-port-msg", "");
      msgEl.hidden = true;
      msgEl.setAttribute("role", "status");
      msgEl.setAttribute("aria-live", "polite");

      const foot = el("div", "pt-port-foot");
      const cancelBtn = el("button", "rlab-btn", "Cancelar conexión");
      cancelBtn.type = "button";
      cancelBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        cancelCableMode("Conexión cancelada.", true);
      });
      foot.appendChild(cancelBtn);

      menu.append(list, msgEl, foot);
      menu.addEventListener("click", (e) => e.stopPropagation());
      menu.addEventListener("keydown", (e) => {
        const items = [...menu.querySelectorAll('[role="menuitem"]')];
        const i = items.indexOf(document.activeElement);
        if (e.key === "ArrowDown") {
          e.preventDefault();
          items[(i + 1) % items.length]?.focus();
        } else if (e.key === "ArrowUp") {
          e.preventDefault();
          items[(i - 1 + items.length) % items.length]?.focus();
        } else if (e.key === "Home") {
          e.preventDefault();
          items[0]?.focus();
        } else if (e.key === "End") {
          e.preventDefault();
          items[items.length - 1]?.focus();
        } else if (e.key === "Escape") {
          e.preventDefault();
          e.stopPropagation();
          cancelCableMode("Conexión cancelada.", true);
        }
      });

      // Anclar junto al equipo sin reconstruir el lienzo
      document.body.appendChild(menu);
      const rect = anchorBtn.getBoundingClientRect();
      const mr = menu.getBoundingClientRect();
      let left = rect.right + 8;
      if (left + mr.width > window.innerWidth - 12) left = Math.max(12, rect.left - mr.width - 8);
      if (left + mr.width > window.innerWidth - 12) left = Math.max(12, window.innerWidth - mr.width - 12);
      const top = Math.min(window.innerHeight - mr.height - 12, Math.max(12, rect.top - 10));
      menu.style.left = `${left}px`;
      menu.style.top = `${top}px`;
      activePortMenu = menu;
      const firstFocus = menu.querySelector('[role="menuitem"]');
      firstFocus?.focus();
    }

    function refreshProgress(expand = false) {
      if (!E.isV2 || typeof E.evaluateLab !== "function" || isFreeLab || isPractice) return;
      progressResult = E.evaluateLab(evidence);
      if (expand) progressExpanded = true;
    }

    function persist() {
      if (isFreeLab || isPractice) return;
      refreshProgress(false);
      onSave?.({
        activityVersion,
        contractVersion: E.isV2 ? 2 : 1,
        variantId,
        topologyRev: Number.isInteger(state.topologyRev) ? state.topologyRev : 1,
        topology: state,
        evidenceLog: Array.isArray(state.evidenceLog) ? state.evidenceLog : [],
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

    function isMobile() {
      return window.matchMedia("(max-width: 680px)").matches;
    }

    function nodePos(n) {
      if (isMobile()) {
        const switches = state.nodes.filter((x) => x.type === "switch" || x.type === "router");
        const others = state.nodes.filter((x) => x.type !== "switch" && x.type !== "router");
        if (state.nodes.length >= 3 && switches.length === 1 && others.length >= 2) {
          if (n.id === switches[0].id) return { x: 50, y: 48 };
          const idx = others.findIndex((x) => x.id === n.id);
          const half = Math.ceil(others.length / 2);
          const isTop = idx < half;
          const row = isTop ? others.slice(0, half) : others.slice(half);
          const ri = row.findIndex((x) => x.id === n.id);
          return {
            x: row.length === 1 ? 50 : 25 + (50 * ri) / (row.length - 1),
            y: isTop ? 18 : 80,
          };
        }
        const ordered = [...state.nodes].sort((a, b) => a.y - b.y || a.x - b.x);
        const i = ordered.findIndex((x) => x.id === n.id);
        const count = Math.max(1, ordered.length);
        if (count >= 4) {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const rows = Math.ceil(count / 2);
          return { x: col === 0 ? 27 : 73, y: rows === 1 ? 50 : 18 + (64 * row) / (rows - 1) };
        }
        return { x: 50, y: count === 1 ? 50 : 16 + (68 * i) / (count - 1) };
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

      // Submenú rápido: enlazar cable directamente por interfaz
      addItem("Enlazar cable Ethernet (elegir puerto)...", () => {
        tool = "cable";
        cableType = "ethernet";
        cableSrc = null;
        cableSrcId = null;
        selectedId = node.id;
        render();
        const anchor = container.querySelector(`.rlab-node[data-node-id="${node.id}"]`);
        if (anchor) openPortMenu(node, anchor);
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
        addItem("Abrir consola", () => { selectedId = node.id; inspectorTab = "console"; activeTab = "topology"; render(); });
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

    // Calcula estado real de un enlace: "up" (triángulo verde), "warn" (amarillo: negociando/OSPF/ARP) o "down" (rojo: error/down)
    function linkEndpointStatus(link, nodeId) {
      const ev = activeEvent();
      const node = E.findNode(state, nodeId);
      const otherId = link.from === nodeId ? link.to : link.from;
      const other = E.findNode(state, otherId);
      if (ev && ev.linkId === link.id) {
        if (!ev.ok) return "down";
        if (ev.protocol === "ARP" || ev.protocol === "NDP" || ev.protocol === "DHCP" || ev.protocol === "DNS") return "warn";
        return "up";
      }
      if (node?.type === "router" && Array.isArray(node.interfaces)) {
        const downIf = node.interfaces.some((i) => !i.up);
        if (downIf && other?.type === "router") return "down";
      }
      if (other?.type === "router" && Array.isArray(other.interfaces) && other.interfaces.some((i) => !i.up) && node?.type === "router") {
        return "down";
      }
      if (link.mode === "trunk" && Array.isArray(link.allowedVlans) && link.allowedVlans.length < 2) {
        return "warn";
      }
      if (node?.type === "pc" && (!node.ip || (node.ipSource !== "dhcp" && caps.dhcpDns))) {
        return "warn";
      }
      return "up";
    }

    function statusColor(st) {
      if (st === "down") return "var(--pt-port-down)";
      if (st === "warn") return "var(--pt-port-warn)";
      return "var(--pt-port-up)";
    }

    function updateSingleLink(entry, posMap, cw, ch) {
      const { l, nA, nB, line, hit, triA, triB } = entry;
      const pA = posMap.get(l.from);
      const pB = posMap.get(l.to);
      if (!pA || !pB) return;

      const clipToBox = (cx, cy, vx, vy, halfW, halfH) => {
        const sx = Math.abs(vx) > 0.001 ? halfW / Math.abs(vx) : Infinity;
        const sy = Math.abs(vy) > 0.001 ? halfH / Math.abs(vy) : Infinity;
        const t = Math.min(sx, sy);
        return { x: cx + vx * t, y: cy + vy * t };
      };
      const iconBounds = (node) => {
        if (node?.type === "switch") return { hw: 48, hh: 25 };
        if (node?.type === "router") return { hw: 43, hh: 27 };
        if (node?.type === "cloud") return { hw: 43, hh: 25 };
        if (node?.type === "server") return { hw: 28, hh: 32 };
        return { hw: 39, hh: 24 };
      };
      const triPoints = (x, y, ux, uy, size = 6.8) => {
        const px = -uy;
        const py = ux;
        const tipX = x + ux * (size * 1.15);
        const tipY = y + uy * (size * 1.15);
        const b1x = x - ux * (size * 0.45) + px * (size * 0.65);
        const b1y = y - uy * (size * 0.45) + py * (size * 0.65);
        const b2x = x - ux * (size * 0.45) - px * (size * 0.65);
        const b2y = y - uy * (size * 0.45) - py * (size * 0.65);
        return `${tipX.toFixed(1)},${tipY.toFixed(1)} ${b1x.toFixed(1)},${b1y.toFixed(1)} ${b2x.toFixed(1)},${b2y.toFixed(1)}`;
      };

      const cAx = (pA.x / 100) * cw;
      const cAy = (pA.y / 100) * ch - 9;
      const cBx = (pB.x / 100) * cw;
      const cBy = (pB.y / 100) * ch - 9;
      const dx = cBx - cAx;
      const dy = cBy - cAy;
      const dist = Math.hypot(dx, dy) || 1;
      const ux = dx / dist;
      const uy = dy / dist;
      const bA = iconBounds(nA);
      const bB = iconBounds(nB);
      const extraBottomA = uy > 0.55 ? 24 : 0;
      const extraBottomB = uy < -0.55 ? 24 : 0;
      const start = clipToBox(cAx, cAy, ux, uy, bA.hw + 3, bA.hh + 3 + extraBottomA);
      const end = clipToBox(cBx, cBy, -ux, -uy, bB.hw + 3, bB.hh + 3 + extraBottomB);

      const x1 = start.x.toFixed(1);
      const y1 = start.y.toFixed(1);
      const x2 = end.x.toFixed(1);
      const y2 = end.y.toFixed(1);
      line.setAttribute("x1", x1); line.setAttribute("y1", y1); line.setAttribute("x2", x2); line.setAttribute("y2", y2);
      if (hit) { hit.setAttribute("x1", x1); hit.setAttribute("y1", y1); hit.setAttribute("x2", x2); hit.setAttribute("y2", y2); }
      const showTri = Math.hypot(end.x - start.x, end.y - start.y) > 40;
      if (triA && triB) {
        if (showTri) {
          triA.setAttribute("points", triPoints(start.x + ux * 12, start.y + uy * 12, ux, uy));
          triB.setAttribute("points", triPoints(end.x - ux * 12, end.y - uy * 12, ux, uy));
          triA.removeAttribute("visibility");
          triB.removeAttribute("visibility");
        } else {
          triA.setAttribute("visibility", "hidden");
          triB.setAttribute("visibility", "hidden");
        }
      }
    }

    function updateLinksForNode(nodeId, posMap) {
      if (!activeCanvasRef || !activeLinkCache) return;
      const cw = activeCanvasRef.clientWidth || 800;
      const ch = activeCanvasRef.clientHeight || 360;
      for (const entry of activeLinkCache.values()) {
        if (entry.l.from === nodeId || entry.l.to === nodeId) {
          updateSingleLink(entry, posMap, cw, ch);
        }
      }
    }

    function updateLinkHighlights() {
      if (!activeLinkCache) return;
      for (const entry of activeLinkCache.values()) {
        entry.line.classList.toggle("is-selected-link", selectedLinkId === entry.l.id);
      }
    }

    function refreshInspectorOnly() {
      if (!activeWorkspaceRef) { render(); return; }
      const oldInsp = activeWorkspaceRef.querySelector(".pt-inspector");
      const newInsp = buildInspector();
      if (oldInsp) oldInsp.remove();
      activeWorkspaceRef.classList.toggle("has-inspector", Boolean(newInsp));
      if (newInsp) activeWorkspaceRef.appendChild(newInsp);
      activeWorkspaceRef.querySelectorAll(".rlab-node").forEach((b) => {
        b.classList.toggle("is-selected", b.dataset.nodeId === selectedId);
      });
      updateLinkHighlights();
      if (activeCanvasRef && activePosMapRef) {
        requestAnimationFrame(() => syncLinkGeometry(activeCanvasRef, activePosMapRef));
      }
    }

    // Dibuja/sincroniza cables recortados en píxeles reales reutilizando nodos SVG cuando existen
    function syncLinkGeometry(canvas, posMap) {
      const svg = canvas.querySelector(".rlab-links-svg");
      if (!svg) return;
      const cw = canvas.clientWidth || 800;
      const ch = canvas.clientHeight || 360;
      svg.setAttribute("viewBox", `0 0 ${cw} ${ch}`);
      svg.setAttribute("preserveAspectRatio", "xMidYMid meet");

      if (activeLinkCache && activeCanvasRef === canvas && activeLinkCache.size === state.links.length && svg.childElementCount > 0) {
        for (const entry of activeLinkCache.values()) {
          updateSingleLink(entry, posMap, cw, ch);
        }
        updateLinkHighlights();
        return;
      }

      svg.replaceChildren();
      const cache = new Map();
      const ev = activeEvent();
      for (const l of state.links) {
        const nA = E.findNode(state, l.from);
        const nB = E.findNode(state, l.to);
        if (!nA || !nB) continue;

        const stA = linkEndpointStatus(l, l.from);
        const stB = linkEndpointStatus(l, l.to);
        const isDashed = stA === "down" || stB === "down" || (ev && ev.linkId === l.id && (ev.protocol === "ARP" || ev.protocol === "NDP"));

        const cls = ["rlab-link"];
        if (l.mode === "trunk") cls.push("is-trunk");
        else if (Number(l.vlan) === 10) cls.push("is-v10");
        else if (Number(l.vlan) === 20) cls.push("is-v20");
        if (broadcastView?.linkIds?.includes(l.id)) cls.push("is-broadcast");
        if (selectedLinkId === l.id) cls.push("is-selected-link");
        if (ev && ev.linkId === l.id) cls.push(`is-${String(ev.protocol || "").toLowerCase()}`);

        const line = svgEl("line", { class: cls.join(" "), "data-link-id": l.id });
        if (isDashed) line.setAttribute("stroke-dasharray", "6 5");
        svg.appendChild(line);

        const pNameA = E.portDisplayName(nA, l.fromPort);
        const pNameB = E.portDisplayName(nB, l.toPort);
        const hit = svgEl("line", {
          class: "rlab-link-hit",
          "data-link-hit": l.id,
          role: "button",
          tabindex: "0",
          "aria-label": `Cable de ${nA.label} (${pNameA}) a ${nB.label} (${pNameB})`,
        });
        const selectLink = (evt) => {
          evt.stopPropagation();
          closeCtxMenu();
          closePortMenu(false);
          if (tool === "delete") {
            state = E.removeLink(state, l.id).state;
            selectedLinkId = null;
            feedbackBanner = `Cable desconectado: ${nA.label} (${pNameA}) ↔ ${nB.label} (${pNameB}).`;
            persist();
            render();
            return;
          }
          selectedId = null;
          selectedLinkId = selectedLinkId === l.id ? null : l.id;
          render();
        };
        hit.addEventListener("click", selectLink);
        hit.addEventListener("keydown", (evt) => {
          if (evt.key === "Enter" || evt.key === " ") {
            evt.preventDefault();
            selectLink(evt);
          }
        });
        svg.appendChild(hit);

        const triA = svgEl("polygon", { fill: statusColor(stA), "data-tri": `${l.id}-a` });
        const triB = svgEl("polygon", { fill: statusColor(stB), "data-tri": `${l.id}-b` });
        svg.append(triA, triB);

        const entry = { l, nA, nB, line, hit, triA, triB };
        updateSingleLink(entry, posMap, cw, ch);
        cache.set(l.id, entry);
      }
      activeLinkCache = cache;
    }

    function buildCanvas() {
      const canvas = el("div", `rlab-canvas${showCanvasDevices ? "" : " is-hide-devices"}`);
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

      const svg = svgEl("svg", { class: "rlab-links-svg", "aria-hidden": "false" });
      canvas.appendChild(svg);
      const posMap = new Map(state.nodes.map((n) => [n.id, nodePos(n)]));
      activeCanvasRef = canvas;
      activePosMapRef = posMap;
      const ev = activeEvent();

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
          el("span", "pt-name-label", n.label)
        );
        if ((n.type === "pc" || n.type === "server") && n.ip) {
          btn.appendChild(el("span", "pt-ip-pill", n.ip));
        }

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
          dragPending = { btn, nodeId: n.id, nx, ny };
          if (dragRafId === null) {
            dragRafId = requestAnimationFrame(() => {
              dragRafId = null;
              if (!dragPending) return;
              const p = dragPending;
              dragPending = null;
              p.btn.style.left = `${p.nx}%`;
              p.btn.style.top = `${p.ny}%`;
              posMap.set(p.nodeId, { x: p.nx, y: p.ny });
              updateLinksForNode(p.nodeId, posMap);
            });
          }
        });

        btn.addEventListener("pointerup", (e) => {
          if (!dragState || dragState.id !== n.id) return;
          if (dragRafId !== null) { cancelAnimationFrame(dragRafId); dragRafId = null; }
          dragPending = null;
          const d = dragState;
          dragState = null;
          if (d.moved) {
            const nx = Math.min(92, Math.max(8, d.origX + ((e.clientX - d.startX) / d.rect.width) * 100));
            const ny = Math.min(84, Math.max(16, d.origY + ((e.clientY - d.startY) / d.rect.height) * 100));
            btn.style.left = `${nx}%`;
            btn.style.top = `${ny}%`;
            posMap.set(n.id, { x: nx, y: ny });
            updateLinksForNode(n.id, posMap);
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
          const curNode = E.findNode(state, n.id) || n;
          const res = E.moveNode(state, n.id, curNode.x + dx, curNode.y + dy);
          if (res.ok) {
            state = res.state;
            const moved = E.findNode(state, n.id);
            btn.style.left = `${moved.x}%`;
            btn.style.top = `${moved.y}%`;
            posMap.set(n.id, { x: moved.x, y: moved.y });
            updateLinksForNode(n.id, posMap);
            persist();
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
            openPortMenu(n, btn);
            return;
          }
          selectedLinkId = null;
          selectedId = selectedId === n.id ? null : n.id;
          if (n.type !== "cloud") consoleNodeId = n.id;
          refreshInspectorOnly();
        });

        canvas.appendChild(btn);
      }

      canvas.addEventListener("pointermove", (e) => {
        if (tool === "cable" && cableSrc && !isMobile()) {
          updatePreviewLine(e.clientX, e.clientY);
        }
      });

      canvas.addEventListener("click", () => {
        closeCtxMenu();
        closePortMenu(false);
        if (selectedId || selectedLinkId) {
          selectedId = null;
          selectedLinkId = null;
          render();
        }
      });

      // Ajustar cables y triángulos de inmediato y refinar en el siguiente frame con medidas reales en px
      syncLinkGeometry(canvas, posMap);
      requestAnimationFrame(() => syncLinkGeometry(canvas, posMap));
      return canvas;
    }

    function buildInspector() {
      if (!selectedId) return null;
      const n = E.findNode(state, selectedId);
      if (!n) return null;

      const portStatuses = E.getPortStatuses(state, n.id, "ethernet");
      const availTabs = n.type === "cloud"
        ? [["interfaces", "Interfaces"]]
        : [["interfaces", "Interfaces"], ["config", "Configuración"], ["console", "Consola"]];
      if (!availTabs.some(([id]) => id === inspectorTab)) inspectorTab = availTabs[0][0];

      const panel = el("aside", "rlab-panel pt-inspector");
      panel.setAttribute("aria-label", `Inspector de ${n.label}`);

      const head = el("div", "pt-insp-head");
      const titleBox = el("div", "pt-insp-title");
      const wIco = svgEl("svg", { viewBox: "0 0 24 24", width: "16", height: "16", fill: "none", stroke: "var(--accent)", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true" });
      wIco.appendChild(svgEl("path", { d: "M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z" }));
      const titleLine = el("div", "pt-insp-title-line");
      titleLine.append(
        wIco,
        el("span", "pt-insp-prefix", "Propiedades de"),
        el("strong", "", n.label),
        el("span", "pt-port-sub", `(${modelForType(n.type)}${n.ip ? ` · ${n.ip}/${n.prefix ?? 24}` : ""})`)
      );
      titleBox.appendChild(titleLine);

      const iTabs = el("div", "pt-insp-tabs");
      iTabs.setAttribute("role", "tablist");
      iTabs.setAttribute("aria-label", "Secciones del inspector");
      availTabs.forEach(([id, lbl]) => {
        const tb = el("button", "pt-insp-tab", lbl);
        tb.type = "button";
        tb.setAttribute("role", "tab");
        tb.dataset.inspTab = id;
        tb.setAttribute("aria-selected", String(inspectorTab === id));
        tb.addEventListener("click", () => { inspectorTab = id; render(); });
        iTabs.appendChild(tb);
      });

      const closeBtn = el("button", "rlab-btn pt-insp-close", "Cerrar");
      closeBtn.type = "button";
      closeBtn.setAttribute("aria-label", "Cerrar inspector");
      closeBtn.addEventListener("click", () => { selectedId = null; refreshInspectorOnly(); });
      head.append(titleBox, iTabs, closeBtn);
      panel.appendChild(head);

      if (inspectorTab === "interfaces") {
        panel.appendChild(deviceHardwareSvg(n, portStatuses));
        const list = el("div", "pt-iface-list");
        portStatuses.forEach((p) => {
          const isLinked = p.status === "occupied";
          const row = el(isLinked ? "button" : "div", `pt-iface-row is-${p.status}${selectedLinkId && p.linkId === selectedLinkId ? " is-active" : ""}`);
          if (isLinked) {
            row.type = "button";
            row.dataset.highlightLink = p.linkId;
            row.setAttribute("aria-label", `Resaltar cable de ${p.name} hacia ${p.peerLabel}`);
            row.addEventListener("click", () => {
              selectedLinkId = selectedLinkId === p.linkId ? null : p.linkId;
              render();
            });
          }
          const top = el("span", "pt-port-row");
          const stateText = isLinked ? (p.up === false ? "Down" : "Activo") : (p.status === "incompatible" ? "Serie" : (p.up === false ? "Down" : "Libre"));
          top.append(
            el("span", "pt-port-name", p.name),
            el("span", `pt-port-badge is-${isLinked && p.up !== false ? "free" : (p.status === "incompatible" ? "incompatible" : (p.up === false ? "incompatible" : "occupied"))}`, stateText)
          );
          const subTxt = isLinked ? `→ ${p.peerLabel} (${p.peerPort})` : (p.detail || p.reason);
          row.append(top, el("span", "pt-port-reason", subTxt));
          list.appendChild(row);
        });
        panel.appendChild(list);
        return panel;
      }

      if (inspectorTab === "console" && n.type !== "cloud") {
        const cmdBox = buildCmdPrompt(n, {
          inputId: "pt-insp-con-input",
          showPicker: false,
          extraTermCls: "pt-insp-term",
          onClose: () => { inspectorTab = "config"; render(); },
        });
        panel.appendChild(cmdBox);
        return panel;
      }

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
        if (caps.ipv6 && (!E.isWasm || E.isV2)) {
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
          const cur = n.dnsConfig || (n.dns && typeof n.dns === "object" ? n.dns : { enabled: true, records: {} });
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

    function miniIcon(pathD, extra = {}) {
      const s = svgEl("svg", { viewBox: "0 0 24 24", width: "15", height: "15", fill: "none", stroke: "currentColor", "stroke-width": "2", "stroke-linecap": "round", "stroke-linejoin": "round", "aria-hidden": "true", ...extra });
      s.appendChild(svgEl("path", { d: pathD }));
      return s;
    }

    function buildActions() {
      const pcs = state.nodes.filter((n) => n.type === "pc" || n.type === "server");
      const row = el("div", "rlab-actions pt-sim-bar");
      const selSrc = el("select", "pt-sim-select");
      selSrc.setAttribute("aria-label", "Origen de prueba");
      const selDst = el("select", "pt-sim-select");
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

      const pingBtn = el("button", "rlab-btn rlab-btn-primary pt-sim-btn");
      pingBtn.type = "button";
      pingBtn.id = "rlab-ping-btn";
      pingBtn.disabled = pcs.length < 2;
      pingBtn.append(miniIcon("M13 2L3 14h9l-1 8 10-12h-9l1-8z"), el("span", "", "Enviar ping"));
      pingBtn.addEventListener("click", () => {
        broadcastView = null;
        const prep = E.tracePing(state, selSrc.value, selDst.value);
        state = prep.state;
        if (state.simulation.events.length) state = E.runAll(state);
        feedbackBanner = state.simulation.summary || "";
        announce?.(state.simulation.summary);
        persist();
        render();
      });

      const stepBtn = el("button", "rlab-btn pt-sim-btn");
      stepBtn.type = "button";
      stepBtn.id = "rlab-step-btn";
      stepBtn.disabled = pcs.length < 2 && !state.simulation.events.length;
      stepBtn.append(miniIcon("M5 4l10 8-10 8V4zM19 5v14"), el("span", "", "Paso a paso"));
      stepBtn.addEventListener("click", () => {
        if (!state.simulation.events.length) state = E.tracePing(state, selSrc.value, selDst.value).state;
        state = E.stepSimulation(state).state;
        feedbackBanner = state.simulation.summary || "";
        announce?.(state.simulation.summary);
        persist();
        render();
      });

      const resetBtn = el("button", "rlab-btn pt-sim-btn");
      resetBtn.type = "button";
      resetBtn.append(miniIcon("M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"), el("span", "", "Reiniciar ejecución"));
      resetBtn.addEventListener("click", () => {
        broadcastView = null;
        state = E.resetSimulation(state, { clearCaches: true });
        feedbackBanner = "Ejecución y cachés reiniciadas. Tu topología se conservó.";
        persist();
        render();
      });

      const simLbl = el("span", "pt-sim-label", "Simular Ping:");
      const fromLbl = el("span", "pt-sim-sub", "Desde");
      const toLbl = el("span", "pt-sim-sub", "Hacia");
      row.append(simLbl, fromLbl, selSrc, el("span", "pt-sim-arrow", "→"), toLbl, selDst, pingBtn, stepBtn, resetBtn);

      if (caps.ipv6 && (!E.isWasm || E.isV2)) {
        const p6Btn = el("button", "rlab-btn pt-sim-btn", "Enviar ping6");
        p6Btn.type = "button";
        p6Btn.id = "rlab-ping6-btn";
        p6Btn.disabled = pcs.length < 2;
        p6Btn.addEventListener("click", () => {
          const prep = E.tracePing6(state, selSrc.value, selDst.value);
          state = prep.state;
          if (state.simulation.events.length) state = E.runAll(state);
          feedbackBanner = state.simulation.summary || "";
          announce?.(state.simulation.summary);
          persist();
          render();
        });
        row.appendChild(p6Btn);
      }

      const restoreBtn = el("button", "rlab-btn pt-sim-btn");
      restoreBtn.type = "button";
      restoreBtn.append(miniIcon("M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"), el("span", "", isFreeLab ? "Vaciar lienzo" : "Restaurar escenario"));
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

    function buildCmdPrompt(curNode, { inputId = "rlab-con-input", showPicker = true, extraTermCls = "", onClose = null } = {}) {
      const wrap = el("div", "pt-cmd-wrap");
      const nodes = state.nodes.filter((x) => x.type !== "cloud");
      const promptName = curNode.label || "PC-1";

      const top = el("div", "pt-con-toolbar");
      if (showPicker) {
        const fNode = el("div", "pt-con-node-wrap");
        const lNode = el("label", "pt-con-lbl", "Equipo:");
        lNode.htmlFor = "rlab-con-node";
        const sel = el("select", "pt-con-select");
        sel.id = "rlab-con-node";
        nodes.forEach((n) => {
          const opt = el("option", "", n.label);
          opt.value = n.id;
          if (n.id === curNode.id) opt.selected = true;
          sel.appendChild(opt);
        });
        sel.addEventListener("change", () => { consoleNodeId = sel.value; render(); });
        fNode.append(lNode, sel);
        top.appendChild(fNode);
      }

      ["ipconfig", "ping", "arp -a", "show mac address-table", "show ip route", "help"].forEach((q) => {
        const qb = el("button", "rlab-btn pt-con-chip", q);
        qb.type = "button";
        qb.addEventListener("click", () => {
          if (q === "ping") {
            const peer = state.nodes.find((o) => o.id !== curNode.id && o.ip);
            const inpEl = container.querySelector(`#${inputId}`);
            if (peer) {
              state = E.runCommand(state, curNode.id, `ping ${peer.ip}`).state;
              persist();
              render();
              container.querySelector(`#${inputId}`)?.focus();
            } else if (inpEl) {
              inpEl.value = "ping ";
              inpEl.focus();
            }
            return;
          }
          state = E.runCommand(state, curNode.id, q).state;
          persist();
          render();
          container.querySelector(`#${inputId}`)?.focus();
        });
        top.appendChild(qb);
      });

      const win = el("div", "pt-cmd-win");
      const bar = el("div", "pt-cmd-bar");
      const barTitle = el("span", "pt-cmd-title", curNode.type === "pc" || curNode.type === "server" ? `Command Prompt — ${promptName}` : `CLI — ${promptName}`);
      const barClose = el("button", "pt-cmd-close", "X");
      barClose.type = "button";
      barClose.setAttribute("aria-label", "Cerrar consola");
      barClose.title = "Cerrar consola";
      barClose.addEventListener("click", () => {
        if (typeof onClose === "function") onClose();
        else { activeTab = "topology"; render(); }
      });
      bar.append(barTitle, barClose);

      const term = el("div", `rlab-term pt-cmd-body ${extraTermCls}`.trim());
      term.setAttribute("role", "log");
      term.setAttribute("aria-live", "polite");
      const lines = state.consoleHistory[curNode.id] || [];
      if (!lines.length) {
        term.appendChild(el("p", "pt-cmd-hint", `Escribe un comando (ej. help, ping 192.168.1.20).`));
      }
      lines.forEach((item) => {
        const text = item.kind === "cmd" && item.text.startsWith("> ")
          ? `${promptName}> ${item.text.slice(2)}`
          : item.text;
        term.appendChild(el("p", `is-${item.kind}`, text));
      });
      const caretLine = el("p", "pt-cmd-caret-line");
      caretLine.setAttribute("aria-hidden", "true");
      caretLine.append(el("span", "", `${promptName}> `), el("span", "pt-cmd-cursor", "_"));
      term.appendChild(caretLine);
      win.append(bar, term);

      const form = el("form", "pt-cmd-form");
      const pLbl = el("label", "pt-cmd-prompt", `${promptName}>`);
      pLbl.htmlFor = inputId;
      const inp = el("input", "pt-cmd-input");
      inp.type = "text";
      inp.id = inputId;
      inp.placeholder = "escribe un comando (ej. help, ping 192.168.1.20)";
      inp.setAttribute("aria-label", `Comando en ${promptName}`);
      const sub = el("button", "rlab-btn rlab-btn-primary pt-cmd-run", "Ejecutar");
      sub.type = "submit";
      form.append(pLbl, inp, sub);
      form.addEventListener("submit", (e) => {
        e.preventDefault();
        state = E.runCommand(state, curNode.id, inp.value).state;
        persist();
        render();
        container.querySelector(`#${inputId}`)?.focus();
      });

      wrap.append(top, win, form);
      return wrap;
    }

    function buildEvidenceAndSubmit() {
      const wrap = el("div", "rlab-panel");
      const curRev = Number.isInteger(state.topologyRev) ? state.topologyRev : 1;
      const evLog = Array.isArray(state.evidenceLog) ? state.evidenceLog : [];
      wrap.appendChild(el("strong", "", `Evidencias de verificación (30 pts = 20 práctica registrada + 10 interpretación) · Revisión actual #${curRev}`));

      const logBox = el("div", "rlab-panel");
      logBox.appendChild(el("strong", "", `Acciones registradas en el simulador (${evLog.length})`));
      if (!evLog.length) {
        logBox.appendChild(el("p", "", "Aún no has ejecutado pruebas en esta revisión. Las opciones marcadas no acreditan los 20 pts prácticos hasta ejecutar los comandos/pings requeridos."));
      } else {
        const ul = el("ul", "rlab-log-list");
        evLog.slice(-8).reverse().forEach((rec) => {
          const fresh = rec.topologyRev === curRev;
          const li = el("li", `rlab-log-item ${rec.ok ? "" : "is-error"}`);
          li.textContent = `${rec.ok ? "✓" : "✗"} [${rec.kind}] ${rec.cmd} — rev #${rec.topologyRev} ${fresh ? "(vigente)" : "(obsoleta: cambió la topología)"}`;
          ul.appendChild(li);
        });
        logBox.appendChild(ul);
      }
      wrap.appendChild(logBox);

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
        if (E.isV2 && typeof E.evaluateLab === "function") {
          lastResult = E.evaluateLab(evidence);
          progressResult = lastResult;
        } else {
          lastResult = G.gradeLab(lab, state, evidence);
        }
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
        const evDetail = s.evidence.practical !== undefined
          ? ` (práctica ${s.evidence.practical}/${s.evidence.practicalMax ?? 20} + interpretación ${s.evidence.interpretive ?? 0}/${s.evidence.interpretiveMax ?? 10})`
          : " (intento previo)";
        const engineTag = lastResult.engine === "rust-wasm" ? " [Rust/WASM v2]" : " [intento previo]";
        wrap.appendChild(el("p", lastResult.passed ? "rlab-ok" : "rlab-err", `Nota entregada${engineTag}: ${lastResult.total}/100 · Funcionamiento ${s.functioning.points}/40 · Restricciones ${s.constraints.points}/30 · Evidencias ${s.evidence.points}/30${evDetail}`));
        if (isLegacyAttempt) {
          wrap.appendChild(el("p", "rlab-delivered-note", "Intento legado conservado: no se acreditan operaciones cuya evidencia no quedó registrada."));
        }
        const tbl = el("table", "rlab-rubric-table");
        const thead = el("thead"); const htr = el("tr");
        ["Criterio", "Estado", "Puntaje", "Detalle"].forEach((h) => htr.appendChild(el("th", "", h)));
        thead.appendChild(htr); tbl.appendChild(thead);
        const tb = el("tbody");
        lastResult.checks.forEach((c) => {
          const stText = c.statusLabel || (c.ok ? "Completado" : "Pendiente");
          const stCls = c.status === "completed" || c.ok ? "rlab-ok" : "rlab-err";
          const tr = el("tr");
          tr.append(el("td", "", c.label), el("td", stCls, stText), el("td", "", `${c.points}/${c.max}`), el("td", "", c.reason || c.detail));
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

    function buildProgressBar() {
      if (isFreeLab || isPractice || !E.isV2 || !progressResult) return null;
      const pct = Number(progressResult.percent ?? progressResult.total ?? 0);
      const blockedCount = (progressResult.checks || []).filter((c) => c.status === "blocked").length;
      const pendingCount = (progressResult.checks || []).filter((c) => c.status === "pending").length;

      const wrap = el("div", "rlab-eval-wrap");
      const bar = el("div", "rlab-progress-bar");
      bar.setAttribute("role", "region");
      bar.setAttribute("aria-label", "Avance del laboratorio");

      const meta = el("div", "rlab-progress-meta");
      const pillCls = pct >= 100 ? "rlab-progress-pill is-done" : (blockedCount > 0 ? "rlab-progress-pill is-blocked" : "rlab-progress-pill");
      const pill = el("span", pillCls, `Avance: ${pct}%`);
      pill.id = "rlab-progress-pct";
      meta.appendChild(pill);

      if (blockedCount > 0) meta.appendChild(el("span", "rlab-status-chip is-blocked", `${blockedCount} bloqueado${blockedCount === 1 ? "" : "s"}`));
      if (pendingCount > 0) meta.appendChild(el("span", "rlab-status-chip is-pending", `${pendingCount} pendiente${pendingCount === 1 ? "" : "s"}`));
      if (submitted && lastResult) {
        meta.appendChild(el("span", "rlab-delivered-note", `Nota entregada: ${lastResult.total}/100`));
      }

      const btns = el("div", "rlab-actions");
      const chkBtn = el("button", "rlab-btn rlab-btn-primary", "Comprobar avance");
      chkBtn.type = "button";
      chkBtn.id = "rlab-check-progress-btn";
      chkBtn.addEventListener("click", () => {
        refreshProgress(true);
        announce?.(`Avance comprobado: ${progressResult.percent}% (${progressResult.total}/100).`);
        render();
      });
      btns.appendChild(chkBtn);
      if (progressExpanded) {
        const hideBtn = el("button", "rlab-btn", "Ocultar detalle");
        hideBtn.type = "button";
        hideBtn.addEventListener("click", () => { progressExpanded = false; render(); });
        btns.appendChild(hideBtn);
      }
      bar.append(meta, btns);
      wrap.appendChild(bar);

      if (progressExpanded) {
        const panel = el("section", "rlab-eval-panel");
        panel.id = "rlab-eval-panel";
        panel.setAttribute("aria-label", "Detalle de criterios");

        // En M05 agrupamos por Acceso / Troncal / Pruebas; en los demás: Bloqueado / Pendiente / Completado
        const checks = progressResult.checks || [];
        const hasM05Groups = lab.moduleId === "redes-m05" || checks.some((c) => c.group === "Troncal");
        const buckets = hasM05Groups
          ? [
              ["Acceso", checks.filter((c) => c.group === "Acceso")],
              ["Troncal", checks.filter((c) => c.group === "Troncal")],
              ["Pruebas", checks.filter((c) => c.group !== "Acceso" && c.group !== "Troncal")],
            ]
          : [
              ["Bloqueado", checks.filter((c) => c.status === "blocked")],
              ["Pendiente", checks.filter((c) => c.status === "pending")],
              ["Completado", checks.filter((c) => c.status === "completed")],
            ];

        buckets.forEach(([title, list]) => {
          if (!list.length) return;
          const grp = el("div", "rlab-eval-group");
          grp.appendChild(el("h2", "rlab-eval-group-title", `${title} (${list.length})`));
          const ul = el("ul", "rlab-crit-list");
          list.forEach((c) => {
            const st = c.status || (c.ok ? "completed" : "pending");
            const li = el("li", `rlab-crit-item is-${st}`);
            li.dataset.criterionId = c.id;
            li.dataset.criterionStatus = st;
            const head = el("div", "rlab-crit-head");
            head.append(
              el("strong", "", c.label),
              el("span", `rlab-status-chip is-${st}`, `${c.statusLabel || st} · ${c.points}/${c.max}`)
            );
            li.appendChild(head);
            if (c.blockedBy) {
              li.appendChild(el("div", "", `Causa que bloquea: ${c.blockedBy}`));
            }
            li.appendChild(el("div", "", c.reason || c.detail || ""));
            if (c.target) {
              const tRow = el("div");
              tRow.appendChild(el("span", "rlab-target-chip", `Equipo/enlace: ${c.target}`));
              li.appendChild(tRow);
            }
            if (isPractice && c.hint && st !== "completed") {
              li.appendChild(el("div", "rlab-delivered-note", `Pista: ${c.hint}`));
            }
            ul.appendChild(li);
          });
          grp.appendChild(ul);
          panel.appendChild(grp);
        });
        wrap.appendChild(panel);
      }
      return wrap;
    }

    function render() {
      closeCtxMenu();
      const card = el("section", "rlab-card");
      card.setAttribute("aria-label", lab.title);

      const head = el("header", "rlab-head");
      const headTop = el("div", "rlab-head-top");
      headTop.appendChild(el("h1", "", `${lab.code || "Laboratorio"} · ${lab.title}`));
      if (isFreeLab || E.isV2) {
        const badge = el("span", "rlab-badge", E.isWasm ? `Motor: Rust/WASM (v${E.contractVersion || E.schemaVersion || 1})` : "Motor: JavaScript");
        badge.id = "rlab-engine-badge";
        badge.dataset.engineBackend = E.isWasm ? "rust-wasm" : "js";
        headTop.appendChild(badge);
      }

      const tabList = isFreeLab || isPractice
        ? []
        : [
            ["topology", "Topología"],
            ["rubric", "Evidencias y entrega"],
          ];
      if (tabList.length) {
        const tabs = el("div", "rlab-tabs");
        tabs.setAttribute("role", "tablist");
        tabList.forEach(([id, lbl]) => {
          const t = el("button", "rlab-tab", lbl);
          t.type = "button";
          t.setAttribute("role", "tab");
          t.setAttribute("aria-selected", String(activeTab === id));
          t.dataset.rlabTab = id;
          t.addEventListener("click", () => { activeTab = id; tool = "select"; cableSrcId = null; render(); });
          tabs.appendChild(t);
        });
        head.append(headTop, tabs);
      } else {
        head.append(headTop);
      }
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
            state = E.isV2 && typeof E.loadLab === "function"
              ? E.loadLab(lab, variantId, null)
              : E.createState(v.initialTopology);
            selectedId = null; submitted = false; lastResult = null;
            refreshProgress(false);
            persist();
            render();
          });
          vRow.appendChild(vb);
        });
        card.appendChild(vRow);
      }

      if (lab.brief && !isFreeLab) card.appendChild(el("p", "", lab.brief));
      const pBar = buildProgressBar();
      if (pBar) card.appendChild(pBar);
      if (feedbackBanner) card.appendChild(el("p", "pt-feedback-banner", feedbackBanner));

      if (activeTab === "topology") {
        // Barra superior compacta para mostrar/ocultar la paleta de dispositivos y los equipos del diagrama
        const diagBar = el("div", "pt-diagram-bar");
        const barToggle = el("button", "rlab-btn pt-diagram-toggle", showDeviceBar ? "▾ Ocultar dispositivos" : "▸ Mostrar dispositivos");
        barToggle.type = "button";
        barToggle.id = "rlab-toggle-devices";
        barToggle.setAttribute("aria-expanded", String(showDeviceBar));
        barToggle.addEventListener("click", () => { showDeviceBar = !showDeviceBar; render(); });

        const visToggle = el("button", "rlab-btn pt-diagram-toggle", showCanvasDevices ? `Ver equipos en diagrama (${state.nodes.length})` : `Equipos ocultos (${state.nodes.length})`);
        visToggle.type = "button";
        visToggle.id = "rlab-toggle-canvas-devices";
        visToggle.setAttribute("aria-pressed", String(showCanvasDevices));
        visToggle.addEventListener("click", () => { showCanvasDevices = !showCanvasDevices; render(); });
        diagBar.append(barToggle, visToggle);
        card.appendChild(diagBar);

        const tb = el("div", "rlab-toolbar");
        const addBtn = (lbl, type) => {
          const b = el("button", "rlab-btn", lbl);
          b.type = "button";
          b.addEventListener("click", () => {
            const count = state.nodes.length;
            const opts = isFreeLab ? { x: 18 + ((count % 3) * 32), y: 34 + (Math.floor(count / 3) * 30) } : {};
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

        const cablePalette = el("div", "pt-cable-palette");
        cablePalette.setAttribute("role", "toolbar");
        cablePalette.setAttribute("aria-label", "Paleta de cables");
        cablePalette.appendChild(el("span", "pt-cable-lbl", "Cables:"));
        E.CABLE_TYPES.forEach((ct) => {
          const b = el("button", "rlab-btn pt-cable-btn", ct.label);
          b.type = "button";
          b.dataset.cableTool = ct.id;
          b.title = ct.desc;
          b.setAttribute("aria-pressed", String(tool === "cable" && cableType === ct.id));
          b.addEventListener("click", () => {
            if (tool === "cable" && cableType === ct.id) {
              cancelCableMode("Modo cable desactivado.");
              return;
            }
            tool = "cable";
            cableType = ct.id;
            cableSrc = null;
            cableSrcId = null;
            selectedLinkId = null;
            feedbackBanner = `Cable ${ct.label}: pulsa el equipo de origen para elegir su puerto.`;
            render();
          });
          cablePalette.appendChild(b);
        });
        if (tool === "cable") {
          const cancelBtn = el("button", "rlab-btn pt-cable-cancel", "Cancelar conexión");
          cancelBtn.type = "button";
          cancelBtn.id = "rlab-cancel-cable";
          cancelBtn.addEventListener("click", () => cancelCableMode("Conexión cancelada.", true));
          cablePalette.appendChild(cancelBtn);
        }

        const db = el("button", "rlab-btn", "Eliminar"); db.type = "button"; db.setAttribute("aria-pressed", String(tool === "delete"));
        db.addEventListener("click", () => {
          closePortMenu(false);
          cableSrc = null;
          cableSrcId = null;
          cableType = null;
          tool = tool === "delete" ? "select" : "delete";
          render();
        });
        tb.append(db);

        const insp = buildInspector();
        const ws = el("div", `rlab-workspace ${insp ? "has-inspector" : ""}`.trim());
        activeWorkspaceRef = ws;
        ws.appendChild(buildCanvas());
        if (insp) ws.appendChild(insp);
        if (showDeviceBar) card.append(tb, cablePalette);
        card.appendChild(ws);
        if (selectedLinkId) {
          const lnk = E.findLink(state, selectedLinkId);
          if (lnk) {
            const nA = E.findNode(state, lnk.from);
            const nB = E.findNode(state, lnk.to);
            const pA = nA ? E.portDisplayName(nA, lnk.fromPort) : lnk.fromPort;
            const pB = nB ? E.portDisplayName(nB, lnk.toPort) : lnk.toPort;
            const bar = el("div", "pt-link-bar");
            bar.setAttribute("role", "region");
            bar.setAttribute("aria-label", "Cable seleccionado");
            bar.append(
              el("span", "", `Cable seleccionado: ${nA?.label || lnk.from} (${pA}) ↔ ${nB?.label || lnk.to} (${pB})`),
              (() => {
                const disc = el("button", "rlab-btn is-danger-btn", "Desconectar");
                disc.type = "button";
                disc.addEventListener("click", () => {
                  state = E.removeLink(state, lnk.id).state;
                  selectedLinkId = null;
                  feedbackBanner = `Cable desconectado: ${nA?.label || lnk.from} (${pA}) ↔ ${nB?.label || lnk.to} (${pB}).`;
                  persist();
                  render();
                });
                return disc;
              })()
            );
            card.appendChild(bar);
          }
        }
        const _oldInspSlot = null;
        void _oldInspSlot;
        card.appendChild(buildActions());
        if ((state.simulation?.events || []).length) {
          const traceDet = el("details", "pt-trace-details");
          traceDet.id = "rlab-trace-details";
          traceDet.appendChild(el("summary", "pt-trace-summary", `Ver traza de paquetes (${state.simulation.events.length})`));
          traceDet.appendChild(buildEventsPanel(true));
          card.appendChild(traceDet);
        }
      } else {
        card.appendChild(buildEvidenceAndSubmit());
      }

      if (activeTab !== "topology") activeWorkspaceRef = null;
      container.replaceChildren(card);
    }

    const onGlobalClick = () => { closeCtxMenu(); closePortMenu(false); };
    const onGlobalKey = (e) => {
      if (e.key === "Escape") {
        if (activeCtxMenu) { closeCtxMenu(); return; }
        if (activePortMenu || tool === "cable" || cableSrc) {
          cancelCableMode("Conexión cancelada.", true);
        }
      }
    };
    document.addEventListener("click", onGlobalClick);
    document.addEventListener("keydown", onGlobalKey);
    render();

      return () => {
        if (dragRafId !== null) { cancelAnimationFrame(dragRafId); dragRafId = null; }
        closeCtxMenu();
        closePortMenu(false);
        document.removeEventListener("click", onGlobalClick);
        document.removeEventListener("keydown", onGlobalKey);
      };
  }

  window.RedesLabView = { mount };
})();
