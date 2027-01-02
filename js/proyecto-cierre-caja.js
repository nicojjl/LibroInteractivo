/* Proyecto guiado: Cierre de caja de un restaurante (Básico · M0–M3 + extensión M4).
 * Reutiliza el runtime Pyodide existente (js/pyodide.js) sin duplicarlo.
 * Persiste borrador y paso activo por ID de proyecto en PyBook.storage / localStorage.
 */
(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const ROUTE_ID = "proy-cierre-caja";
  const STORE_KEY = "pybook_proy_cierre_caja_v1";
  const EXEC_TIMEOUT_MS = 6000;

  const STARTER_CODE = [
    "# Bloque editable de datos de prueba (pesos enteros)",
    "VENTAS_DEMO = [4500, 3200, 8800, 3500]",
    "",
    "def calcular_cierre(ventas):",
    "    # Completa contador, acumulador y promedio sin dividir por cero.",
    "    cantidad = 0",
    "    total = 0",
    "    for monto in ventas:",
    "        cantidad += 1",
    "        total += monto",
    "    promedio = 0.0 if cantidad == 0 else total / cantidad",
    "    return cantidad, total, promedio",
    "",
    "def calcular_cierre_con_descuento(ventas, umbral=20000, porcentaje=10):",
    "    # Extension M4: 10% desde 20000 inclusive (resultado entero en ejemplos).",
    "    cantidad, total, promedio = calcular_cierre(ventas)",
    "    descuento = (total * porcentaje) // 100 if total >= umbral else 0",
    "    return cantidad, total, descuento, total - descuento, promedio",
    "",
    "def formatear_resumen(cantidad, total, promedio):",
    "    return f\"Cantidad: {cantidad}\\nTotal: {total}\\nPromedio: {promedio:.2f}\"",
    "",
    "if __name__ == \"__main__\":",
    "    print(formatear_resumen(*calcular_cierre(VENTAS_DEMO)))",
  ].join("\n");

  const REFERENCE_SOLUTION = [
    "VENTAS_DEMO = [4500, 3200, 8800, 3500]",
    "",
    "def calcular_cierre(ventas):",
    "    cantidad = len(ventas)",
    "    total = sum(ventas)",
    "    promedio = total / cantidad if cantidad else 0.0",
    "    return cantidad, total, promedio",
    "",
    "def calcular_cierre_con_descuento(ventas, umbral=20000, porcentaje=10):",
    "    cantidad, total, promedio = calcular_cierre(ventas)",
    "    descuento = (total * porcentaje) // 100 if total >= umbral else 0",
    "    return cantidad, total, descuento, total - descuento, promedio",
    "",
    "def formatear_resumen(cantidad, total, promedio):",
    "    return f\"Cantidad: {cantidad}\\nTotal: {total}\\nPromedio: {promedio:.2f}\"",
    "",
    "if __name__ == \"__main__\":",
    "    print(formatear_resumen(*calcular_cierre(VENTAS_DEMO)))",
  ].join("\n");

  const STEPS = [
    {
      id: "paso-1",
      title: "Paso 1 · Instalar y comprobar el entorno",
      file: "Terminal / VS Code (sin editar código aún)",
      prompt: "Instala Python 3.12+ y VS Code usando las guías oficiales, abre la carpeta cierre-caja-restaurante/ y verifica python --version.",
      observe: "La terminal muestra Python 3.12.x (o superior) y VS Code indica ese mismo intérprete abajo a la derecha.",
      commonError: "En Windows, olvidar marcar 'Add python.exe to PATH' produce 'python no se reconoce como un comando'. Comprueba con py --version o reinstala activando PATH.",
      hint: "Si tienes varias versiones, usa Ctrl+Shift+P → Python: Select Interpreter dentro de VS Code.",
      answerExplain: "Comprobar versión e intérprete antes de escribir código evita ejecutar archivos con otro entorno o desde una carpeta distinta.",
      snippet: "python --version\npython -m unittest discover -s tests -v",
      expected: "Python 3.12.x\nRan 7 tests in 0.001s\nOK",
      aiPrompt: "Paso 1 (entorno Python/VS Code). No tengo datos privados. Al ejecutar `python --version` en mi terminal obtuve: [PEGA AQUÍ TU SALIDA]. Dame solo una pista breve para detectar el fallo más probable antes de avanzar.",
      tryCode: "import sys\nprint('Python listo:', sys.version.split()[0])",
    },
    {
      id: "paso-2",
      title: "Paso 2 · Crear main.py y leer una lista pequeña",
      file: "main.py (bloque VENTAS_DEMO)",
      prompt: "Declara la lista VENTAS_DEMO = [4500, 3200, 8800, 3500] en pesos enteros e imprímela para confirmar el dato de entrada.",
      observe: "Se imprime exactamente [4500, 3200, 8800, 3500] sin comas extras ni cadenas de texto.",
      commonError: "Escribir montos como texto ('4500') o usar punto de miles (4.500, que en Python es decimal 4.5).",
      hint: "En Python los enteros no llevan separador de miles: escribe 4500, no 4.500.",
      answerExplain: "Representar ventas como int evita errores de precisión y distingue claramente los datos de entrada de la lógica de cálculo.",
      snippet: "VENTAS_DEMO = [4500, 3200, 8800, 3500]\nprint(VENTAS_DEMO)",
      expected: "[4500, 3200, 8800, 3500]",
      aiPrompt: "Paso 2 (lista pequeña en main.py). Consigna: declarar ventas enteras [4500, 3200, 8800, 3500]. Mi salida/error es: [PEGA AQUÍ]. Dame solo una pista sobre tipos de datos antes de dar la solución.",
      tryCode: "VENTAS_DEMO = [4500, 3200, 8800, 3500]\nprint('Entrada:', VENTAS_DEMO, 'tipo elemento:', type(VENTAS_DEMO[0]).__name__)",
    },
    {
      id: "paso-3",
      title: "Paso 3 · Contar y acumular manualmente en una tabla de trazas",
      file: "main.py (función calcular_cierre)",
      prompt: "Inicializa cantidad = 0 y total = 0. Recorre ventas sumando 1 a cantidad y monto a total en cada iteración.",
      observe: "Iteración 1: (1, 4500) · Iteración 2: (2, 7700) · Iteración 3: (3, 16500) · Iteración 4: (4, 20000).",
      commonError: "Reiniciar total = 0 dentro del for o escribir total = monto en lugar de total += monto.",
      hint: "Las variables acumuladoras se inicializan UNA sola vez antes del ciclo for.",
      answerExplain: "Separar contador (+1) y acumulador (+monto) permite comprobar manualmente qué cambia en cada vuelta incluso cuando aparece una venta de valor 0.",
      snippet: "cantidad = 0\ntotal = 0\nfor monto in [4500, 3200, 8800, 3500]:\n    cantidad += 1\n    total += monto\n    print(cantidad, total)",
      expected: "1 4500\n2 7700\n3 16500\n4 20000",
      aiPrompt: "Paso 3 (traza de contador y acumulador). Consigna: recorrer [4500, 3200, 8800, 3500] contando cantidad y acumulando total. Revisa cómo cambian contador y acumulador en las dos primeras iteraciones de este código e indica dónde aparece la primera diferencia: [PEGA AQUÍ TU CÓDIGO]. Solo pista, sin reescribir todo.",
      tryCode: "cantidad = 0\ntotal = 0\nfor monto in [4500, 3200, 8800, 3500]:\n    cantidad += 1\n    total += monto\n    print(f'Venta {monto} -> cantidad={cantidad}, total={total}')",
    },
    {
      id: "paso-4",
      title: "Paso 4 · Calcular el promedio sin dividir por cero",
      file: "main.py (función calcular_cierre)",
      prompt: "Si cantidad == 0 devuelve promedio = 0.0; en caso contrario calcula total / cantidad.",
      observe: "Para [] devuelve (0, 0, 0.0) sin ZeroDivisionError; para [4500, 3200, 8800, 3500] devuelve (4, 20000, 5000.0).",
      commonError: "Dividir antes de preguntar si cantidad == 0, o usar // (división entera) truncando decimales reales.",
      hint: "Protege la división con if cantidad == 0: promedio = 0.0.",
      answerExplain: "Comprobar la lista vacía evita excepciones en días sin ventas y / conserva decimales reales antes del formateo.",
      snippet: "promedio = 0.0 if cantidad == 0 else total / cantidad\nprint(cantidad, total, promedio)",
      expected: "4 20000 5000.0",
      aiPrompt: "Paso 4 (promedio sin dividir por cero). Consigna: lista vacía devuelve 0.0 y otras listas usan total / cantidad. Con esta salida/error: [PEGA AQUÍ], dame solo una pista sobre la condición borde.",
      tryCode: "for caso in [[], [7500], [4500, 3200, 8800, 3500]]:\n    c, t = len(caso), sum(caso)\n    p = 0.0 if c == 0 else t / c\n    print(caso, '->', (c, t, p))",
    },
    {
      id: "paso-5",
      title: "Paso 5 · Presentar el resumen en tres líneas",
      file: "main.py (función formatear_resumen)",
      prompt: "Formatea exactamente tres líneas: Cantidad (entero), Total (entero) y Promedio con dos decimales ({promedio:.2f}).",
      observe: "Cantidad: 4\nTotal: 20000\nPromedio: 5000.00",
      commonError: "Imprimir 5000.0 (un decimal) o incluir texto extra en una cuarta línea.",
      hint: "Usa f-string con especificador :.2f únicamente para el promedio.",
      answerExplain: "Separar formatear_resumen() de calcular_cierre() permite probar la lógica sin capturar stdout y garantiza formato estable.",
      snippet: "def formatear_resumen(cantidad, total, promedio):\n    return f\"Cantidad: {cantidad}\\nTotal: {total}\\nPromedio: {promedio:.2f}\"",
      expected: "Cantidad: 4\nTotal: 20000\nPromedio: 5000.00",
      aiPrompt: "Paso 5 (resumen en tres líneas). Consigna: Cantidad entera, Total entero y Promedio con dos decimales. Mi salida fue: [PEGA AQUÍ]. Dame solo una pista sobre el formato.",
      tryCode: "print(f'Cantidad: {4}\\nTotal: {20000}\\nPromedio: {5000.0:.2f}')",
    },
    {
      id: "paso-6",
      title: "Paso 6 · Extensión M4: descuento condicional por umbral",
      file: "main.py (función calcular_cierre_con_descuento)",
      prompt: "Después de comprobar el resultado base, aplica 10 % entero al total cuando total >= 20000 inclusive.",
      observe: "19990 → desc 0 (final 19990) · 20000 → desc 2000 (final 18000) · 20010 → desc 2001 (final 18009).",
      commonError: "Usar > en vez de >= (falla el borde exacto 20000) o mezclar esta regla dentro de calcular_cierre rompiendo el contrato base.",
      hint: "Evalúa total >= umbral antes de calcular (total * porcentaje) // 100.",
      answerExplain: "Mantener el descuento en una función separada protege el contrato base M0–M3 y permite probar los tres valores borde 19990, 20000 y 20010.",
      snippet: "descuento = (total * 10) // 100 if total >= 20000 else 0\ntotal_final = total - descuento",
      expected: "(2, 19990, 0, 19990, 9995.0)\n(2, 20000, 2000, 18000, 10000.0)\n(2, 20010, 2001, 18009, 10005.0)",
      aiPrompt: "Paso 6 (extensión M4 umbral 20000). Consigna: 10% entero desde 20000 inclusive. En los bordes 19990/20000/20010 obtuve: [PEGA AQUÍ]. Dame solo una pista sobre la comparación del umbral.",
      tryCode: "for xs in [[10000, 9990], [12000, 8000], [15000, 5010]]:\n    t = sum(xs)\n    d = (t * 10) // 100 if t >= 20000 else 0\n    print(t, '-> desc:', d, 'final:', t - d)",
    },
  ];

  // Casos de verificación ejecutados en el mismo worker aislado (Pyodide).
  const TEST_GROUPS = [
    {
      id: "ejemplo-publico",
      label: "Ejemplo público ([4500, 3200, 8800, 3500])",
      stepLink: "paso-5",
      inputDesc: "ventas = [4500, 3200, 8800, 3500]",
      expectedDesc: "(4, 20000, 5000.0) y resumen exacto de 3 líneas",
      checkExpr: "c,t,p = calcular_cierre([4500,3200,8800,3500]); assert (c,t,round(p,2))==(4,20000,5000.0), (c,t,p); assert formatear_resumen(c,t,p)=='Cantidad: 4\\nTotal: 20000\\nPromedio: 5000.00', repr(formatear_resumen(c,t,p))",
    },
    {
      id: "lista-vacia",
      label: "Lista vacía ([])",
      stepLink: "paso-4",
      inputDesc: "ventas = []",
      expectedDesc: "(0, 0, 0.0) sin ZeroDivisionError",
      checkExpr: "r = calcular_cierre([]); assert r[0]==0 and r[1]==0 and r[2]==0, r",
    },
    {
      id: "una-venta",
      label: "Una sola venta ([7500])",
      stepLink: "paso-4",
      inputDesc: "ventas = [7500]",
      expectedDesc: "(1, 7500, 7500.0)",
      checkExpr: "r = calcular_cierre([7500]); assert (r[0],r[1],round(r[2],2))==(1,7500,7500.0), r",
    },
    {
      id: "repetidos-orden",
      label: "Montos repetidos y orden distinto",
      stepLink: "paso-3",
      inputDesc: "[2000,5000,2000,3000] vs [5000,3000,2000,2000]",
      expectedDesc: "Ambos devuelven (4, 12000, 3000.0)",
      checkExpr: "r1=calcular_cierre([2000,5000,2000,3000]); r2=calcular_cierre([5000,3000,2000,2000]); assert (r1[0],r1[1],round(r1[2],2))==(4,12000,3000.0), r1; assert r1==r2, (r1,r2)",
    },
    {
      id: "venta-cero",
      label: "Venta con valor cero ([4000, 0, 2000])",
      stepLink: "paso-3",
      inputDesc: "ventas = [4000, 0, 2000]",
      expectedDesc: "(3, 6000, 2000.0) (el cero cuenta como venta)",
      checkExpr: "r=calcular_cierre([4000,0,2000]); assert (r[0],r[1],round(r[2],2))==(3,6000,2000.0), r",
    },
    {
      id: "fixture-externa",
      label: "Fixture controlada por el verificador (datos/ventas_demo.json)",
      stepLink: "paso-2",
      inputDesc: "fixture_verificador = [6000, 6000, 0, 8000]",
      expectedDesc: "(4, 20000, 5000.0) sin depender de VENTAS_DEMO",
      checkExpr: "import json; _fx=json.loads(open('datos/ventas_demo.json').read())['fixture_verificador']; r=calcular_cierre(_fx); assert (r[0],r[1],round(r[2],2))==(4,20000,5000.0), r",
    },
    {
      id: "extension-m4",
      label: "Extensión M4: descuento desde 20000 inclusive",
      stepLink: "paso-6",
      inputDesc: "19990, 20000 y 20010",
      expectedDesc: "desc 0 (19990), desc 2000 (18000), desc 2001 (18009)",
      checkExpr: "assert calcular_cierre_con_descuento([10000,9990])[:4]==(2,19990,0,19990), 'fallo 19990'; assert calcular_cierre_con_descuento([12000,8000])[:4]==(2,20000,2000,18000), 'fallo 20000'; assert calcular_cierre_con_descuento([15000,5010])[:4]==(2,20010,2001,18009), 'fallo 20010'",
    },
  ];

  const VFS_FIXTURES = {
    "datos/ventas_demo.json": JSON.stringify({
      descripcion: "Ventas ficticias en pesos enteros",
      ejemplo_publico: [4500, 3200, 8800, 3500],
      fixture_verificador: [6000, 6000, 0, 8000],
    }, null, 2),
  };

  function el(tag, attrs = {}, children = []) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (k.startsWith("on") && typeof v === "function") n.addEventListener(k.slice(2), v);
      else if (v !== null && v !== undefined && v !== false) n.setAttribute(k, v === true ? "" : String(v));
    }
    for (const ch of children) {
      if (ch === null || ch === undefined || ch === false) continue;
      n.appendChild(typeof ch === "string" ? document.createTextNode(ch) : ch);
    }
    return n;
  }

  function loadState() {
    try {
      const raw = PyBook.storage?.get ? PyBook.storage.get(STORE_KEY, null) : JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (raw && typeof raw === "object") {
        return {
          draft: typeof raw.draft === "string" ? raw.draft : STARTER_CODE,
          activeStep: typeof raw.activeStep === "string" ? raw.activeStep : "paso-1",
          prediction: typeof raw.prediction === "string" ? raw.prediction : "",
        };
      }
    } catch { /* fallback */ }
    return { draft: STARTER_CODE, activeStep: "paso-1", prediction: "" };
  }

  function saveState(st) {
    try {
      if (PyBook.storage?.set) PyBook.storage.set(STORE_KEY, st);
      else localStorage.setItem(STORE_KEY, JSON.stringify(st));
    } catch { /* ignore quota */ }
  }

  function loadCss(href) {
    if (document.querySelector(`link[data-proy-css="${href}"]`)) return;
    document.head.appendChild(el("link", { rel: "stylesheet", href, "data-proy-css": href }));
  }

  function renderProyectoCierreCaja(token) {
    const ctx = PyBook._ctx;
    const article = ctx?.els?.article;
    if (!article) return;
    loadCss("css/proyecto-guiado.css");
    ctx.currentChapterId = ROUTE_ID;
    ctx.expandedNodes?.add("course-python");
    ctx.expandedNodes?.add("track-proyectos");
    ctx.expandedNodes?.add("proy-basico");
    if (ctx.els.topbarTitle) ctx.els.topbarTitle.textContent = "Cierre de caja de un restaurante";
    if (ctx.els.markCompleteBtn) ctx.els.markCompleteBtn.hidden = true;
    if (ctx.els.prevLink) ctx.els.prevLink.href = "#m3-resumen";
    if (ctx.els.prevTitle) ctx.els.prevTitle.textContent = "Módulo 3";
    if (ctx.els.nextLink) ctx.els.nextLink.href = "#m4-leccion-1";
    if (ctx.els.nextTitle) ctx.els.nextTitle.textContent = "Módulo 4 (extensión)";

    const state = loadState();
    const shell = el("div", { class: "proy-shell", "data-proyecto-id": ROUTE_ID });

    // Portada del proyecto (enunciado y ejemplos públicos siempre visibles sin abrir ayudas)
    shell.appendChild(el("section", { class: "proy-hero" }, [
      el("span", { class: "proy-kicker", text: "Python → Proyectos guiados → Básico (M0–M3 · extensión M4)" }),
      el("h1", { text: "Cierre de caja de un restaurante" }),
      el("p", { text: "La encargada recibe una lista de ventas en pesos enteros: 4500, 3200, 8800 y 3500. Debe obtener cantidad, total y ticket promedio. Una lista vacía debe devolver cantidad 0, total 0 y promedio 0. El cierre usa pesos enteros para el total y dos decimales para el promedio. Ejemplo público: 4 ventas, total 20000 y promedio 5000.00. En la extensión (M4), aplica 10 % al total desde 20000 inclusive." }),
      el("div", { class: "proy-meta" }, [
        el("span", { class: "proy-pill", text: "Ejemplo público: 4 · 20000 · 5000.00" }),
        el("span", { class: "proy-pill", text: "Extensión M4: 19990 / 20000 / 20010" }),
        el("span", { class: "proy-pill", text: "Solo biblioteca estándar" }),
      ]),
      el("div", { class: "proy-links" }, [
        el("a", { class: "proy-btn", href: "assets/proyectos/cierre-caja-restaurante.zip", download: "cierre-caja-restaurante.zip", text: "Descargar proyecto (.zip, 5.4 KB)" }),
        el("a", { class: "proy-btn", href: "#m0-leccion-1", text: "Ir a M0" }),
        el("a", { class: "proy-btn", href: "#m1-leccion-1", text: "Ir a M1" }),
        el("a", { class: "proy-btn", href: "#m3-leccion-1", text: "Ir a M3" }),
        el("a", { class: "proy-btn", href: "#m4-leccion-1", text: "Ir a M4 (extensión)" }),
      ]),
      el("p", { style: "margin:10px 0 0;font-size:0.86rem;", text: "En VS Code / IDE local: abre cierre-caja-restaurante/ y ejecuta python main.py o python -m unittest discover -s tests -v (guía de instalación incluida en el README del ZIP y en el Paso 1)." }),
    ]));

    // Área de ejecución reutilizando js/pyodide.js (carga diferida al ejecutar/verificar)
    const editor = el("textarea", {
      id: "proy-editor",
      class: "proy-editor",
      spellcheck: "false",
      "aria-label": "Editor de código Python del proyecto Cierre de caja",
    });
    editor.value = state.draft;
    editor.addEventListener("input", () => {
      state.draft = editor.value;
      saveState(state);
    });

    const outStatus = el("div", { id: "proy-run-status", role: "status", "aria-live": "polite", style: "font-size:0.9rem;font-weight:600;" }, ["Listo (el motor Python aislado se carga al pulsar Ejecutar o Verificar proyecto)."]);
    const outBox = el("pre", { id: "proy-stdout", class: "proy-pre", "aria-label": "Salida estándar y errores" }, ["(sin salida aún)"]);
    const verifySummary = el("div", { id: "proy-verify-summary", role: "status", "aria-live": "polite", style: "font-weight:700;" }, ["Estado de verificación: No ejecutado"]);
    const verifyTableBody = el("tbody", { id: "proy-verify-body" });
    const failingDetail = el("div", { id: "proy-failing-detail" });

    let running = false;
    let cancelledByUser = false;

    async function ensureRuntime() {
      outStatus.textContent = "Cargando entorno aislado Python (Pyodide)...";
      if (!PyBook.ensurePyodide && PyBook.ensurePyodideRuntime) {
        await PyBook.ensurePyodideRuntime();
      }
      if (PyBook.ensurePyodide) await PyBook.ensurePyodide();
    }

    function setButtonsBusy(busy) {
      running = busy;
      btnRun.disabled = busy;
      btnVerify.disabled = busy;
      btnCancel.disabled = !busy;
    }

    async function runEditorOnly() {
      if (running) return;
      cancelledByUser = false;
      setButtonsBusy(true);
      outBox.classList.remove("is-error");
      try {
        await ensureRuntime();
        outStatus.textContent = "Ejecutando en entorno aislado (sin shell ni red)...";
        const res = await PyBook.runPythonCode(editor.value, [], { files: VFS_FIXTURES, timeoutMs: EXEC_TIMEOUT_MS });
        if (cancelledByUser) return;
        outBox.textContent = res.output || "(sin salida)";
        outBox.classList.toggle("is-error", !res.ok);
        outStatus.textContent = res.ok ? "Ejecución completada." : "Ejecución finalizada con error.";
      } catch (e) {
        outBox.textContent = String(e.message || e);
        outBox.classList.add("is-error");
        outStatus.textContent = "No se pudo ejecutar en el navegador. Usa el comando local: python -m unittest discover -s tests -v";
      } finally {
        setButtonsBusy(false);
      }
    }

    function renderVerifyRows(results) {
      verifyTableBody.textContent = "";
      for (const r of results) {
        const cls = r.status === "Pasó" ? "proy-status-pass" : r.status === "Falló" ? "proy-status-fail" : "proy-status-skip";
        verifyTableBody.appendChild(el("tr", {}, [
          el("td", { "data-label": "Criterio", text: r.label }),
          el("td", { "data-label": "Estado", class: cls, text: r.status }),
          el("td", { "data-label": "Observación", text: r.detail }),
        ]));
      }
    }

    async function verifyProject() {
      if (running) return;
      cancelledByUser = false;
      setButtonsBusy(true);
      failingDetail.textContent = "";
      const results = TEST_GROUPS.map((g) => ({ id: g.id, label: g.label, status: "No ejecutado", detail: "Pendiente." }));
      renderVerifyRows(results);

      try {
        await ensureRuntime();
        outStatus.textContent = "Verificando contratos de comportamiento...";
        let failedAny = false;
        let aborted = false;

        for (let i = 0; i < TEST_GROUPS.length; i++) {
          if (cancelledByUser) { aborted = true; break; }
          const g = TEST_GROUPS[i];
          const harness = `${editor.value}\n\n# --- Verificador (${g.id}) ---\n${g.checkExpr}\nprint("CHECK_OK:${g.id}")\n`;
          const res = await PyBook.runPythonCode(harness, [], { files: VFS_FIXTURES, timeoutMs: EXEC_TIMEOUT_MS });
          if (cancelledByUser) { aborted = true; break; }

          if (res.ok && String(res.output || "").includes(`CHECK_OK:${g.id}`)) {
            results[i].status = "Pasó";
            results[i].detail = "Contrato cumplido.";
          } else {
            const msg = String(res.output || "Error o tiempo agotado.").trim();
            const isSyntaxOrTimeout = /SyntaxError|IndentationError|cancelada|Tiempo límite|tiempo agotado|excedió/i.test(msg);
            results[i].status = isSyntaxOrTimeout ? "No ejecutado" : "Falló";
            results[i].detail = msg.slice(0, 220);
            failedAny = true;
            if (!failingDetail.childElementCount) {
              failingDetail.appendChild(el("div", { class: "proy-panel-sub" }, [
                el("p", { style: "margin:0 0 4px;", text: `Primer caso fallido: ${g.label}` }),
                el("p", { style: "margin:0 0 4px;", text: `Entrada: ${g.inputDesc}` }),
                el("p", { style: "margin:0 0 4px;", text: `Esperado: ${g.expectedDesc}` }),
                el("p", { style: "margin:0 0 4px;", text: `Observado: ${msg}` }),
                el("a", { href: `#${g.stepLink}`, onclick: (ev) => { ev.preventDefault(); openStep(g.stepLink); }, text: `Ir al paso relacionado (${g.stepLink})` }),
              ]));
            }
            if (isSyntaxOrTimeout) {
              aborted = true;
              outBox.textContent = msg;
              outBox.classList.add("is-error");
              break;
            }
          }
          renderVerifyRows(results);
        }
        renderVerifyRows(results);
        if (aborted) {
          verifySummary.textContent = "Resumen: No se pudo verificar";
          outStatus.textContent = "Verificación detenida por error de sintaxis, cancelación o tiempo agotado (grupos restantes quedaron como No ejecutado).";
        } else if (failedAny) {
          verifySummary.textContent = "Resumen: Por corregir";
          outStatus.textContent = "Verificación completada con casos pendientes.";
        } else {
          verifySummary.textContent = "Resumen: Proyecto aprobado";
          outStatus.textContent = "Todos los criterios base y extensión M4 pasaron en entorno aislado.";
        }
      } catch (e) {
        verifySummary.textContent = "Resumen: No se pudo verificar";
        outBox.textContent = String(e.message || e);
        outBox.classList.add("is-error");
        outStatus.textContent = "Usa el comando local: python -m unittest discover -s tests -v";
      } finally {
        setButtonsBusy(false);
      }
    }

    function cancelOrReset(isReset) {
      cancelledByUser = true;
      if (PyBook.resetPyodideWorker) {
        PyBook.resetPyodideWorker(isReset ? "Entorno reiniciado (tu borrador se conservó)." : "Ejecución cancelada.");
      }
      if (PyBook.resetVfsFiles) PyBook.resetVfsFiles();
      outStatus.textContent = isReset ? "Entorno reiniciado (borrador conservado)." : "Ejecución cancelada por el usuario.";
      if (isReset) {
        outBox.textContent = "(entorno reiniciado)";
        outBox.classList.remove("is-error");
        verifySummary.textContent = "Estado de verificación: No ejecutado";
        renderVerifyRows(TEST_GROUPS.map((g) => ({ label: g.label, status: "No ejecutado", detail: "Reiniciado." })));
      }
      setButtonsBusy(false);
    }

    const btnRun = el("button", { type: "button", id: "proy-btn-run", class: "proy-btn proy-btn-primary", text: "Ejecutar", onclick: runEditorOnly });
    const btnVerify = el("button", { type: "button", id: "proy-btn-verify", class: "proy-btn", text: "Verificar proyecto", onclick: verifyProject });
    const btnCancel = el("button", { type: "button", id: "proy-btn-cancel", class: "proy-btn", text: "Cancelar", disabled: true, onclick: () => cancelOrReset(false) });
    const btnResetEnv = el("button", { type: "button", id: "proy-btn-reset-env", class: "proy-btn", text: "Reiniciar entorno", onclick: () => cancelOrReset(true) });

    shell.appendChild(el("section", { class: "proy-card", "aria-labelledby": "proy-exec-h" }, [
      el("h2", { id: "proy-exec-h", style: "margin:0 0 8px;", text: "Área de ejecución aislada (Python / Pyodide)" }),
      el("p", { style: "margin:0 0 10px;font-size:0.88rem;", text: "Sin shell, sin red y sin acceso a tu equipo. Archivos virtuales disponibles: datos/ventas_demo.json." }),
      editor,
      el("div", { class: "proy-actions", style: "margin:10px 0;" }, [btnRun, btnVerify, btnCancel, btnResetEnv]),
      outStatus,
      outBox,
      el("div", { style: "margin-top:12px;" }, [
        verifySummary,
        el("div", { class: "proy-table-wrap" }, [
          el("table", { class: "proy-table" }, [
            el("thead", {}, [el("tr", {}, [el("th", { scope: "col", text: "Criterio" }), el("th", { scope: "col", text: "Estado" }), el("th", { scope: "col", text: "Observación" })])]),
            verifyTableBody,
          ]),
        ]),
        failingDetail,
      ]),
    ]));
    renderVerifyRows(TEST_GROUPS.map((g) => ({ label: g.label, status: "No ejecutado", detail: "Pulsa Verificar proyecto." })));

    // 6 pasos desplegables con Ver pista, Ver respuesta (snippet + prompt IA) y Probar este paso
    const stepEls = new Map();
    function openStep(stepId) {
      state.activeStep = stepId;
      saveState(state);
      const det = stepEls.get(stepId);
      if (det) {
        det.open = true;
        det.scrollIntoView({ behavior: "auto", block: "nearest" });
        det.querySelector("summary")?.focus();
      }
    }

    const stepsContainer = el("div", { class: "proy-steps" });
    for (const s of STEPS) {
      const hintBox = el("div", { class: "proy-panel-sub", hidden: true }, [el("p", { style: "margin:0;", text: `Pista: ${s.hint}` })]);
      const ansBox = el("div", { class: "proy-panel-sub", hidden: true }, [
        el("p", { style: "margin:0 0 6px;", text: s.answerExplain }),
        el("pre", { class: "proy-pre", text: s.snippet }),
        el("p", { style: "margin:6px 0 4px;font-weight:600;font-size:0.86rem;", text: "Resultado esperado:" }),
        el("pre", { class: "proy-pre", text: s.expected }),
        el("p", { style: "margin:6px 0 4px;font-weight:600;font-size:0.86rem;", text: "Prompt de ayuda para copiar a una IA (no envía datos desde este sitio):" }),
        el("pre", { class: "proy-pre", text: s.aiPrompt }),
      ]);
      const det = el("details", { class: "proy-step", id: `det-${s.id}`, open: state.activeStep === s.id }, [
        el("summary", { text: s.title }),
        el("div", { class: "proy-step-body" }, [
          el("p", { style: "margin:0;", text: `Archivo: ${s.file}` }),
          el("p", { style: "margin:0;", text: s.prompt }),
          el("p", { style: "margin:0;font-size:0.9rem;", text: `Qué observar: ${s.observe}` }),
          el("p", { style: "margin:0;font-size:0.9rem;", text: `Error plausible: ${s.commonError}` }),
          el("div", { class: "proy-actions" }, [
            el("button", { type: "button", class: "proy-btn", text: "Ver pista", onclick: () => { hintBox.hidden = !hintBox.hidden; } }),
            el("button", { type: "button", class: "proy-btn", text: "Ver respuesta", onclick: () => { ansBox.hidden = !ansBox.hidden; } }),
            el("button", { type: "button", class: "proy-btn proy-btn-primary", text: "Probar este paso", onclick: () => {
              editor.value = s.tryCode;
              state.draft = s.tryCode;
              state.activeStep = s.id;
              saveState(state);
              runEditorOnly();
              editor.scrollIntoView({ behavior: "auto", block: "center" });
            } }),
          ]),
          hintBox,
          ansBox,
        ]),
      ]);
      det.addEventListener("toggle", () => {
        if (det.open) { state.activeStep = s.id; saveState(state); }
      });
      stepEls.set(s.id, det);
      stepsContainer.appendChild(det);
    }

    shell.appendChild(el("section", { class: "proy-card", "aria-labelledby": "proy-steps-h" }, [
      el("h2", { id: "proy-steps-h", style: "margin:0 0 12px;", text: "Pasos para desarrollar y presentar" }),
      stepsContainer,
    ]));

    // Solución completa (revelado separado) + Variante final con cambio de regla
    const predInput = el("textarea", { class: "proy-editor", style: "min-height:80px;", placeholder: "Antes de editar: ¿qué pruebas dejarán de pasar si cambia el umbral a 25000 y 15 % o si el cero se excluye del promedio?" });
    predInput.value = state.prediction;
    predInput.addEventListener("input", () => { state.prediction = predInput.value; saveState(state); });

    shell.appendChild(el("section", { class: "proy-card" }, [
      el("h2", { style: "margin:0 0 8px;", text: "Solución completa y alternativa" }),
      el("details", { class: "proy-step" }, [
        el("summary", { text: "Revelar solución completa de referencia (separada de los pasos)" }),
        el("div", { class: "proy-step-body" }, [
          el("p", { style: "margin:0;", text: "Alternativa con len() y sum(): resume el bucle for una vez que dominas el conteo y la acumulación manual (paso 3). Ambas soluciones cumplen exactamente el mismo contrato." }),
          el("pre", { class: "proy-pre", text: REFERENCE_SOLUTION }),
        ]),
      ]),
      el("h3", { style: "margin:16px 0 6px;font-size:1.05rem;", text: "Variante autónoma (incluida en el ZIP)" }),
      el("p", { style: "margin:0 0 8px;", text: "Tras completar los pasos guiados como preparación, resuelve sin ayudas variante_autonoma.py usando datos/variante_autonoma.json: cierre_turno_autonomo(ventas, incluir_propina=False) con descuento del 10 % desde 30000 inclusive, propina opcional del 10 % sobre total_neto, manejo de lista vacía y ValueError ante montos negativos o bool." }),
      el("pre", { class: "proy-pre", text: "python -m unittest discover -s tests -v" }),
      el("p", { style: "margin:6px 0 12px;font-size:0.86rem;color:var(--fg-muted);", text: "Los resultados del verificador se muestran separados de las pistas y de la solución completa. En el ZIP también encontrarás evaluación de bordes y contratos de Funciones en proyectos-guiados/evaluacion-funciones/ del repositorio." }),
      el("h3", { style: "margin:16px 0 6px;font-size:1.05rem;", text: "Variante final (cambio de regla de negocio)" }),
      el("p", { style: "margin:0 0 8px;", text: "Si la encargada cambia la regla a: «15 % desde 25000 inclusive y excluir ventas de monto 0 del promedio», predice primero qué pruebas dejan de pasar y escribe tu propia prueba antes de modificar la solución." }),
      predInput,
    ]));

    article.textContent = "";
    article.appendChild(shell);
    PyBook.nav?.renderSidebar?.();
    if (token !== undefined) window.scrollTo({ top: 0, behavior: "auto" });
  }

  PyBook._renderProyectoCierreCaja = renderProyectoCierreCaja;
})();
