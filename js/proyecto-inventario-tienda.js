/* Proyecto guiado: Inventario de una tienda (Básico · M4–M6, con repaso de listas y bucles).
 * Reutiliza el runtime Pyodide existente (js/pyodide.js) y los estilos de css/proyecto-guiado.css.
 * Persiste borrador, entradas de menú, paso activo y entregables por ID de proyecto.
 */
(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const ROUTE_ID = "proy-inventario-tienda";
  const STORE_KEY = "pybook_proy_inventario_tienda_v1";
  const EXEC_TIMEOUT_MS = 6000;

  const DEFAULT_STDIN = [
    "3", "taza", "2",
    "3", "TAZA", "4",
    "2", " vaso ", "3",
    "1", "TAZA",
    "1", "VASO",
    "4",
  ].join("\n");

  const STARTER_CODE = [
    "INVENTARIO_INICIAL = {",
    "    \"TAZA\": 5,",
    "    \"VASO\": 0,",
    "}",
    "",
    "def normalizar_sku(texto):",
    "    return texto.strip().upper()",
    "",
    "def parsear_cantidad_positiva(texto):",
    "    limpio = texto.strip()",
    "    if not limpio or not limpio.isascii() or not limpio.isdigit():",
    "        return None",
    "    cantidad = int(limpio)",
    "    if cantidad <= 0:",
    "        return None",
    "    return cantidad",
    "",
    "def consultar_stock(inventario, sku_raw):",
    "    sku = normalizar_sku(sku_raw)",
    "    if sku not in inventario:",
    "        return False, f\"SKU no existe: {sku or '(vacío)'}\"",
    "    return True, f\"Stock de {sku}: {inventario[sku]}\"",
    "",
    "def ingresar_stock(inventario, sku_raw, cantidad_raw):",
    "    sku = normalizar_sku(sku_raw)",
    "    if sku not in inventario:",
    "        return False, f\"SKU no existe: {sku or '(vacío)'}\"",
    "    cantidad = parsear_cantidad_positiva(cantidad_raw)",
    "    if cantidad is None:",
    "        return False, \"Cantidad inválida: ingresa un entero positivo.\"",
    "    inventario[sku] += cantidad",
    "    return True, f\"Ingreso OK. {sku}: {inventario[sku]}\"",
    "",
    "def vender_stock(inventario, sku_raw, cantidad_raw):",
    "    sku = normalizar_sku(sku_raw)",
    "    if sku not in inventario:",
    "        return False, f\"SKU no existe: {sku or '(vacío)'}\"",
    "    cantidad = parsear_cantidad_positiva(cantidad_raw)",
    "    if cantidad is None:",
    "        return False, \"Cantidad inválida: ingresa un entero positivo.\"",
    "    stock_actual = inventario[sku]",
    "    if cantidad > stock_actual:",
    "        return False, f\"Venta rechazada: stock insuficiente de {sku} (actual: {stock_actual}).\"",
    "    inventario[sku] = stock_actual - cantidad",
    "    return True, f\"Venta OK. {sku}: {inventario[sku]}\"",
    "",
    "def ejecutar_menu(inventario):",
    "    while True:",
    "        print(\"\\n=== Menú Inventario ===\")",
    "        print(\"1) Consultar  2) Ingresar  3) Vender  4) Salir\")",
    "        opcion = input(\"Opción: \").strip()",
    "        if opcion == \"1\":",
    "            _, mensaje = consultar_stock(inventario, input(\"SKU: \"))",
    "            print(mensaje)",
    "        elif opcion == \"2\":",
    "            sku_raw = input(\"SKU: \")",
    "            cantidad_raw = input(\"Cantidad a ingresar: \")",
    "            _, mensaje = ingresar_stock(inventario, sku_raw, cantidad_raw)",
    "            print(mensaje)",
    "        elif opcion == \"3\":",
    "            sku_raw = input(\"SKU: \")",
    "            cantidad_raw = input(\"Cantidad a vender: \")",
    "            _, mensaje = vender_stock(inventario, sku_raw, cantidad_raw)",
    "            print(mensaje)",
    "        elif opcion == \"4\":",
    "            print(\"Saliendo del inventario.\")",
    "            break",
    "        else:",
    "            print(\"Opción inválida. Elige 1, 2, 3 o 4.\")",
    "",
    "if __name__ == \"__main__\":",
    "    ejecutar_menu(dict(INVENTARIO_INICIAL))",
  ].join("\n");

  const REFERENCE_SOLUTION = [
    "STOCK_BASE = {\"TAZA\": 5, \"VASO\": 0}",
    "",
    "def normalizar_sku(texto):",
    "    return str(texto).strip().upper()",
    "",
    "def leer_entero_positivo(texto):",
    "    s = str(texto).strip()",
    "    return int(s) if s and s.isascii() and s.isdigit() and int(s) > 0 else None",
    "",
    "def aplicar_operacion(inventario, opcion, sku_raw, cantidad_raw=None):",
    "    sku = normalizar_sku(sku_raw)",
    "    if sku not in inventario:",
    "        return f\"No existe el SKU {sku or '(vacío)'}.\"",
    "    if opcion == \"1\":",
    "        return f\"{sku} -> {inventario[sku]}\"",
    "    cantidad = leer_entero_positivo(cantidad_raw)",
    "    if cantidad is None:",
    "        return \"Cantidad inválida: debe ser un entero positivo.\"",
    "    if opcion == \"2\":",
    "        inventario[sku] += cantidad",
    "        return f\"Ingreso aplicado. {sku}: {inventario[sku]}\"",
    "    if cantidad <= inventario[sku]:",
    "        inventario[sku] -= cantidad",
    "        return f\"Venta aplicada. {sku}: {inventario[sku]}\"",
    "    return f\"Venta rechazada por falta de stock. {sku}: {inventario[sku]}\"",
    "",
    "def main():",
    "    inventario = dict(STOCK_BASE)",
    "    while True:",
    "        print(\"1. Consultar | 2. Ingresar | 3. Vender | 4. Salir\")",
    "        op = input(\"Opción: \").strip()",
    "        if op == \"4\":",
    "            print(\"Sesión finalizada.\")",
    "            return",
    "        if op not in (\"1\", \"2\", \"3\"):",
    "            print(\"Opción inválida.\")",
    "            continue",
    "        sku = input(\"SKU: \")",
    "        cant = None if op == \"1\" else input(\"Cantidad: \")",
    "        print(aplicar_operacion(inventario, op, sku, cant))",
    "",
    "if __name__ == \"__main__\":",
    "    main()",
  ].join("\n");

  const STEPS = [
    {
      id: "paso-1",
      title: "Paso 1 · Dibuja las transiciones del menú",
      file: "main.py (notas iniciales o comentarios sobre ejecutar_menu)",
      prompt: "Antes de programar operaciones, traza qué pasa desde Menú con las opciones 1, 2, 3, 4 y cualquier entrada inválida.",
      observe: "Cada opción (1, 2, 3 y otra) vuelve al Menú después de mostrar su resultado; solo 4 termina el programa.",
      commonError: "Salir del ciclo con una opción inválida o dejar una rama sin volver al menú.",
      hint: "Dibuja el estado inicial 'Menú' con 5 flechas: 1→Consultar→Menú, 2→Ingresar→Menú, 3→Vender→Menú, inválida→Aviso→Menú y 4→Fin.",
      answerExplain: "Definir las transiciones antes de escribir código evita bucles sin salida y asegura que ningún error cierre la sesión por accidente.",
      snippet: "# Transiciones del menú\n# [Menú] --'1'--> Consultar --> [Menú]\n# [Menú] --'2'--> Ingresar  --> [Menú]\n# [Menú] --'3'--> Vender    --> [Menú]\n# [Menú] --otro--> Aviso opción inválida --> [Menú]\n# [Menú] --'4'--> Salida limpia (Fin)",
      expected: "5 transiciones explícitas y un único estado final ('4').",
      aiPrompt: "Paso 1 (diagrama de transiciones del menú). Consigna: menú con opciones 1 Consultar, 2 Ingresar, 3 Vender, 4 Salir e inválida. Esto es lo que planteé: [PEGA AQUÍ]. Dame solo una pista si falta alguna transición o salida.",
      tryCode: "transiciones = [\n    ('1', 'Consultar -> Menú'),\n    ('2', 'Ingresar -> Menú'),\n    ('3', 'Vender -> Menú'),\n    ('otra', 'Opción inválida -> Menú'),\n    ('4', 'Salir -> Fin'),\n]\nfor op, destino in transiciones:\n    print(f'[{op}] => {destino}')",
    },
    {
      id: "paso-2",
      title: "Paso 2 · Construye consultar con un SKU conocido y uno ausente",
      file: "main.py (normalizar_sku y consultar_stock)",
      prompt: "Normaliza el SKU con .strip().upper() y comprueba si existe en el diccionario antes de indexarlo.",
      observe: "'  taza  ' devuelve Stock de TAZA: 5; 'PLATO' avisa que no existe y no lanza KeyError.",
      commonError: "Acceder a inventario[sku] sin comprobar 'sku not in inventario' u olvidar .strip().upper().",
      hint: "Usa if sku not in inventario: antes de leer inventario[sku].",
      answerExplain: "Normalizar una sola vez y validar pertenencia al diccionario protege la consulta y evita crear claves accidentales.",
      snippet: "def normalizar_sku(texto):\n    return texto.strip().upper()\n\ndef consultar_stock(inventario, sku_raw):\n    sku = normalizar_sku(sku_raw)\n    if sku not in inventario:\n        return False, f\"SKU no existe: {sku or '(vacío)'}\"\n    return True, f\"Stock de {sku}: {inventario[sku]}\"",
      expected: "(True, 'Stock de TAZA: 5')\n(False, 'SKU no existe: PLATO')",
      aiPrompt: "Paso 2 (consulta y normalización de SKU). Consigna: normalizar a mayúsculas sin espacios exteriores y avisar si no existe. Con este código o error: [PEGA AQUÍ], dame solo una pista breve.",
      tryCode: "inv = {'TAZA': 5, 'VASO': 0}\nfor raw in ['  taza  ', 'VASO', 'plato', '   ']:\n    sku = raw.strip().upper()\n    if sku in inv:\n        print(f'Stock de {sku}: {inv[sku]}')\n    else:\n        print(f\"SKU no existe: {sku or '(vacío)'}\")",
    },
    {
      id: "paso-3",
      title: "Paso 3 · Agrega ingreso después de validar",
      file: "main.py (parsear_cantidad_positiva e ingresar_stock)",
      prompt: "Valida que el texto sea un entero positivo (ASCII dígitos > 0, sin exigir try/except) y que el SKU exista antes de sumar.",
      observe: "Ingresar '3' a ' vaso ' deja VASO: 3. '', 'abc', '0' y '-2' se rechazan sin tocar el stock.",
      commonError: "Llamar a int(texto) antes de validar (crashea con ValueError) o aceptar '0' / negativos.",
      hint: "Comprueba limpio != '', limpio.isascii(), limpio.isdigit() y int(limpio) > 0.",
      answerExplain: "Validar la cadena antes de convertir evita ValueError sin necesitar try/except todavía, y mantiene el diccionario limpio ante entradas vacías o negativas.",
      snippet: "def parsear_cantidad_positiva(texto):\n    limpio = texto.strip()\n    if not limpio or not limpio.isascii() or not limpio.isdigit():\n        return None\n    cantidad = int(limpio)\n    return cantidad if cantidad > 0 else None",
      expected: "'3' -> 3 · '' -> None · 'abc' -> None · '0' -> None · '-2' -> None",
      aiPrompt: "Paso 3 (ingreso con validación sin try/except). Consigna: aceptar solo enteros positivos y rechazar '', 'abc', '0' y negativos. Revisa mi resultado: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "def parsear(t):\n    s = t.strip()\n    if not s or not s.isascii() or not s.isdigit(): return None\n    n = int(s)\n    return n if n > 0 else None\nfor c in ['', 'abc', '0', '-2', '3', ' 12 ']:\n    print(repr(c), '->', parsear(c))",
    },
    {
      id: "paso-4",
      title: "Paso 4 · Separa validación y mutación en venta",
      file: "main.py (función vender_stock)",
      prompt: "Antes de restar del diccionario, revisa la condición que autoriza una venta y explica en qué momento exacto debe modificarse el stock.",
      observe: "TAZA=5: vender 2 deja 3; vender 4 después se rechaza y sigue en 3; vender 3 exacto deja 0; VASO=0 rechaza vender 1.",
      commonError: "Usar cantidad < stock_actual (impide vender el saldo exacto) o restar antes de comprobar si alcanza.",
      hint: "Revisa la condición que autoriza la venta: cantidad <= stock_actual (o rechazar cuando cantidad > stock_actual). El stock SOLO se modifica después de que pasan SKU, entero positivo y saldo suficiente.",
      answerExplain: "Separar todas las validaciones de la mutación (inventario[sku] = stock_actual - cantidad) impide estados inconsistentes o stocks negativos.",
      snippet: "stock_actual = inventario[sku]\nif cantidad > stock_actual:\n    return False, f\"Venta rechazada: stock insuficiente de {sku} (actual: {stock_actual}).\"\n# Mutar SOLO aquí, cuando todas las validaciones pasaron:\ninventario[sku] = stock_actual - cantidad",
      expected: "TAZA 5 - 2 -> 3 · TAZA 3 - 4 -> rechazada (sigue 3) · TAZA 3 - 3 -> 0",
      aiPrompt: "Paso 4 (separar validación y mutación en venta). Consigna: explicar en qué momento debe modificarse el stock y revisar la condición que autoriza la venta. Mi código/salida es: [PEGA AQUÍ]. Dame solo una pista sin escribir la solución completa.",
      tryCode: "inv = {'TAZA': 5, 'VASO': 0}\nfor sku, q in [('TAZA', 2), ('TAZA', 4), ('TAZA', 3), ('VASO', 1)]:\n    if q <= inv[sku]:\n        inv[sku] -= q\n        print(f'Venta OK. {sku}: {inv[sku]}')\n    else:\n        print(f'Venta rechazada. {sku}: {inv[sku]}')",
    },
    {
      id: "paso-5",
      title: "Paso 5 · Incorpora repetición y salida",
      file: "main.py (función ejecutar_menu)",
      prompt: "Envuelve el menú en un while True:, aplica .strip() a la opción elegida y sal limpiamente con break al recibir '4'.",
      observe: "Opciones '9', 'x' o '' muestran aviso y repiten el menú; '4' imprime despedida y termina sin pedir más entradas.",
      commonError: "Olvidar el break en la opción '4' (el programa sigue pidiendo input hasta EOFError o timeout).",
      hint: "Evalúa opcion == '4' con print(...) seguido de break (o return).",
      answerExplain: "Una salida explícita y predecible permite automatizar pruebas de sesión completa sin depender de Ctrl+C.",
      snippet: "while True:\n    print('1) Consultar  2) Ingresar  3) Vender  4) Salir')\n    opcion = input('Opción: ').strip()\n    if opcion == '4':\n        print('Saliendo del inventario.')\n        break",
      expected: "Al ingresar '4' termina el ciclo inmediatamente con mensaje de salida.",
      aiPrompt: "Paso 5 (bucle y salida del menú). Consigna: repetir hasta elegir '4' y avisar opciones inválidas. Esto obtuve: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "for op in ['9', '1', '4', '2']:\n    if op == '4':\n        print('Saliendo del inventario.')\n        break\n    print('Procesar opción:', op)",
    },
    {
      id: "paso-6",
      title: "Paso 6 · Prueba la sesión completa desde el menú",
      file: "main.py y caja de Entradas de prueba / tests/test_inventario.py",
      prompt: "Ejecuta la secuencia pública completa terminada en '4' y comprueba también bordes: SKU ausente, cantidades inválidas, saldo exacto y sin stock.",
      observe: "Tras vender 2 TAZA, rechazar 4 TAZA e ingresar 3 VASO, consultar ambos devuelve TAZA: 3 y VASO: 3.",
      commonError: "Mutar INVENTARIO_INICIAL directamente (usar dict(INVENTARIO_INICIAL)) o olvidar la entrada final '4' en las pruebas.",
      hint: "Usa el campo 'Entradas de prueba' arriba y el botón 'Verificar proyecto' para revisar los 8 criterios.",
      answerExplain: "Probar secuencias completas verifica que el menú, la normalización, las validaciones y el estado del diccionario funcionan juntos.",
      snippet: "# Secuencia pública (una línea por input)\n3\ntaza\n2\n3\nTAZA\n4\n2\n vaso \n3\n1\nTAZA\n1\nVASO\n4",
      expected: "Venta rechazada para 4 TAZA; consultas finales TAZA: 3 y VASO: 3; salida limpia.",
      aiPrompt: "Paso 6 (sesión completa del menú). Consigna: probar flujo completo desde menú con entradas terminadas en '4'. Mi salida fue: [PEGA AQUÍ]. Dame solo una pista sobre el primer error que observes.",
      tryCode: "inv = {'TAZA': 5, 'VASO': 0}\ninv['TAZA'] -= 2\nprint('Tras vender 2 TAZA:', inv)\nprint('Intentar vender 4 TAZA:', 4 <= inv['TAZA'], '-> sigue', inv['TAZA'])\ninv['VASO'] += 3\nprint('Tras ingresar 3 VASO:', inv)",
    },
  ];

  // Contrato de menú por entradas/salidas; cada secuencia termina con '4' (salir).
  const TEST_GROUPS = [
    {
      id: "ejemplo-publico",
      label: "Ejemplo público (TAZA 5→3, rechaza 4, VASO 0→3)",
      stepLink: "paso-6",
      inputs: ["3", "taza", "2", "3", "TAZA", "4", "2", " vaso ", "3", "1", "TAZA", "1", "VASO", "4"],
      expectedDesc: "Rechaza venta de 4 TAZA; consultas finales muestran TAZA: 3 y VASO: 3.",
      assertPy: `assert "RECHAZ" in _OUT_UP, "Faltó mensaje de venta rechazada para 4 TAZA"\nassert _has_stock(_OUT_UP, "TAZA", 3), "No se observó TAZA con stock final 3"\nassert _has_stock(_OUT_UP, "VASO", 3), "No se observó VASO con stock final 3"`,
    },
    {
      id: "sku-inexistente",
      label: "SKU ausente no muta ni se crea (PLATO)",
      stepLink: "paso-2",
      inputs: ["1", "plato", "2", "PLATO", "5", "3", "plato", "1", "1", "TAZA", "4"],
      expectedDesc: "Tres avisos de SKU inexistente y TAZA sigue en 5.",
      assertPy: `assert _OUT_UP.count("NO EXISTE") >= 3, "Faltan avisos de SKU inexistente (se esperaban 3)"\nassert _has_stock(_OUT_UP, "TAZA", 5), "TAZA debió mantenerse en 5"`,
    },
    {
      id: "opcion-invalida",
      label: "Opciones inválidas vuelven al menú (9, x, vacío)",
      stepLink: "paso-1",
      inputs: ["9", "x", "", "1", "TAZA", "4"],
      expectedDesc: "Avisa opción inválida al menos 3 veces, consulta TAZA=5 y sale con 4.",
      assertPy: `assert _OUT_UP.count("INV") >= 3, "Debía avisar opción inválida en las 3 entradas"\nassert _has_stock(_OUT_UP, "TAZA", 5), "Debía volver al menú y consultar TAZA=5"`,
    },
    {
      id: "cantidades-invalidas",
      label: "Cantidades vacías, alfabéticas, cero y negativas",
      stepLink: "paso-3",
      inputs: ["2", "TAZA", "", "2", "TAZA", "abc", "2", "TAZA", "0", "2", "TAZA", "-3", "3", "TAZA", "", "3", "TAZA", "dos", "3", "TAZA", "0", "3", "TAZA", "-1", "1", "TAZA", "1", "VASO", "4"],
      expectedDesc: "Rechaza las 8 cantidades inválidas; TAZA sigue en 5 y VASO en 0.",
      assertPy: `assert _OUT_UP.count("INV") >= 8, "Debía rechazar las 8 cantidades inválidas"\nassert _has_stock(_OUT_UP, "TAZA", 5), "TAZA debió seguir en 5"\nassert _has_stock(_OUT_UP, "VASO", 0), "VASO debió seguir en 0"`,
    },
    {
      id: "venta-exacta",
      label: "Venta exacta del saldo (TAZA 5 - 5 = 0)",
      stepLink: "paso-4",
      inputs: ["3", "TAZA", "5", "1", "TAZA", "4"],
      expectedDesc: "Permite vender el saldo exacto y deja TAZA en 0 sin rechazar.",
      assertPy: `assert "RECHAZ" not in _OUT_UP, "No debe rechazar vender exactamente el saldo (5 de 5)"\nassert _has_stock(_OUT_UP, "TAZA", 0), "TAZA debió quedar en 0"`,
    },
    {
      id: "venta-sin-stock",
      label: "Venta sin stock (VASO 0 - 1 rechazada)",
      stepLink: "paso-4",
      inputs: ["3", "VASO", "1", "1", "VASO", "4"],
      expectedDesc: "Rechaza vender 1 VASO cuando hay 0 y mantiene VASO en 0.",
      assertPy: `assert "RECHAZ" in _OUT_UP, "Debe rechazar vender cuando stock es 0"\nassert _has_stock(_OUT_UP, "VASO", 0), "VASO debió mantenerse en 0"`,
    },
    {
      id: "normalizacion-espacios",
      label: "Normalización de SKUs ('  tAzA  ', ' vAsO ')",
      stepLink: "paso-2",
      inputs: ["1", "  tAzA  ", "2", " vAsO ", "2", "1", "vaso", "4"],
      expectedDesc: "Reconoce TAZA=5 e ingresa 2 en VASO dejándolo en 2.",
      assertPy: `assert _has_stock(_OUT_UP, "TAZA", 5), "No normalizó '  tAzA  '"\nassert _has_stock(_OUT_UP, "VASO", 2), "No normalizó ' vAsO ' al ingresar 2"`,
    },
    {
      id: "salida-limpia",
      label: "Salida limpia inmediata (opción 4)",
      stepLink: "paso-5",
      inputs: ["4"],
      expectedDesc: "Termina de inmediato imprimiendo despedida sin pedir más entradas.",
      assertPy: `assert _RAW_OUT.strip(), "Debe emitir un mensaje antes de cerrar"`,
    },
  ];

  const VFS_FIXTURES = {
    "datos/inventario_demo.json": JSON.stringify({
      descripcion: "Inventario inicial ficticio (SKU -> cantidad entera)",
      inventario_inicial: { TAZA: 5, VASO: 0 },
      secuencia_publica: ["3", "taza", "2", "3", "TAZA", "4", "2", " vaso ", "3", "1", "TAZA", "1", "VASO", "4"],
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
          stdinText: typeof raw.stdinText === "string" ? raw.stdinText : DEFAULT_STDIN,
          activeStep: typeof raw.activeStep === "string" ? raw.activeStep : "paso-1",
          testLog: typeof raw.testLog === "string" ? raw.testLog : "",
          prediction: typeof raw.prediction === "string" ? raw.prediction : "",
        };
      }
    } catch { /* fallback */ }
    return { draft: STARTER_CODE, stdinText: DEFAULT_STDIN, activeStep: "paso-1", testLog: "", prediction: "" };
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

  function renderProyectoInventarioTienda(token) {
    const ctx = PyBook._ctx;
    const article = ctx?.els?.article;
    if (!article) return;
    loadCss("css/proyecto-guiado.css");
    ctx.currentChapterId = ROUTE_ID;
    ctx.expandedNodes?.add("course-python");
    ctx.expandedNodes?.add("track-proyectos");
    ctx.expandedNodes?.add("proy-basico-m4");
    if (ctx.els.topbarTitle) ctx.els.topbarTitle.textContent = "Inventario de una tienda";
    if (ctx.els.markCompleteBtn) ctx.els.markCompleteBtn.hidden = true;
    if (ctx.els.prevLink) ctx.els.prevLink.href = "#proy-cierre-caja";
    if (ctx.els.prevTitle) ctx.els.prevTitle.textContent = "Cierre de caja";
    if (ctx.els.nextLink) ctx.els.nextLink.href = "#m6-resumen";
    if (ctx.els.nextTitle) ctx.els.nextTitle.textContent = "Módulo 6";

    const state = loadState();
    const shell = el("div", { class: "proy-shell", "data-proyecto-id": ROUTE_ID });

    // Portada con enunciado y ejemplos públicos siempre visibles
    shell.appendChild(el("section", { class: "proy-hero" }, [
      el("span", { class: "proy-kicker", text: "Python → Proyectos guiados → Básico (M4–M6 · repaso listas y bucles)" }),
      el("h1", { text: "Inventario de una tienda" }),
      el("p", { text: "Gestiona un diccionario SKU → cantidad con opciones 1) Consultar, 2) Ingresar, 3) Vender y 4) Salir. Desde TAZA=5 y VASO=0, vender 2 TAZA deja 3; intentar vender 4 después se rechaza y deja 3; ingresar 3 VASO deja 3. Normaliza los SKUs a mayúsculas sin espacios exteriores, avisa si el código no existe y vuelve al menú. Acepta solo cantidades enteras positivas sin exigir excepciones (try/except)." }),
      el("div", { class: "proy-meta" }, [
        el("span", { class: "proy-pill", text: "Inicial: TAZA=5 · VASO=0" }),
        el("span", { class: "proy-pill", text: "Ejemplo: TAZA 5→3 (rechaza 4) · VASO 0→3" }),
        el("span", { class: "proy-pill", text: "Sin try/except obligatorio" }),
        el("span", { class: "proy-pill", text: "Solo biblioteca estándar" }),
      ]),
      el("div", { class: "proy-links" }, [
        el("a", { class: "proy-btn", href: "assets/proyectos/inventario-tienda.zip", download: "inventario-tienda.zip", text: "Descargar proyecto (.zip, 4.8 KB)" }),
        el("a", { class: "proy-btn", href: "#proy-cierre-caja", text: "Guía Python / VS Code (Proyecto 1)" }),
        el("a", { class: "proy-btn", href: "#m2-leccion-1", text: "Repaso M2 (listas)" }),
        el("a", { class: "proy-btn", href: "#m3-leccion-1", text: "Repaso M3 (bucles)" }),
        el("a", { class: "proy-btn", href: "#m4-leccion-1", text: "M4" }),
        el("a", { class: "proy-btn", href: "#m5-leccion-1", text: "M5" }),
        el("a", { class: "proy-btn", href: "#m6-leccion-1", text: "M6" }),
      ]),
      el("p", { style: "margin:10px 0 0;font-size:0.86rem;", text: "En VS Code / IDE local: abre inventario-tienda/ y ejecuta python main.py o python -m unittest discover -s tests -v." }),
    ]));

    // Área de ejecución aislada (con campo de entradas de menú para «Ejecutar»)
    const editor = el("textarea", {
      id: "proy-editor",
      class: "proy-editor",
      spellcheck: "false",
      "aria-label": "Editor de código Python del proyecto Inventario de una tienda",
    });
    editor.value = state.draft;
    editor.addEventListener("input", () => { state.draft = editor.value; saveState(state); });

    const stdinBox = el("textarea", {
      id: "proy-stdin",
      class: "proy-editor",
      style: "min-height:110px;",
      spellcheck: "false",
      "aria-label": "Entradas de prueba (una línea por cada input del menú)",
    });
    stdinBox.value = state.stdinText;
    stdinBox.addEventListener("input", () => { state.stdinText = stdinBox.value; saveState(state); });

    const outStatus = el("div", { id: "proy-run-status", role: "status", "aria-live": "polite", style: "font-size:0.9rem;font-weight:600;" }, ["Listo (el motor Python aislado se carga al pulsar Ejecutar o Verificar proyecto)."]);
    const outBox = el("pre", { id: "proy-stdout", class: "proy-pre", "aria-label": "Salida estándar y errores" }, ["(sin salida aún)"]);
    const verifySummary = el("div", { id: "proy-verify-summary", role: "status", "aria-live": "polite", style: "font-weight:700;" }, ["Estado de verificación: No ejecutado"]);
    const verifyTableBody = el("tbody", { id: "proy-verify-body" });
    const failingDetail = el("div", { id: "proy-failing-detail" });

    let running = false;
    let cancelledByUser = false;

    async function ensureRuntime() {
      outStatus.textContent = "Cargando entorno aislado Python (Pyodide)...";
      if (!PyBook.ensurePyodide && PyBook.ensurePyodideRuntime) await PyBook.ensurePyodideRuntime();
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
        const lines = stdinBox.value.split(/\r?\n/);
        const res = await PyBook.runPythonCode(editor.value, lines, { files: VFS_FIXTURES, timeoutMs: EXEC_TIMEOUT_MS });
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
        outStatus.textContent = "Verificando contratos de menú (cada caso termina con '4')...";
        let failedAny = false;
        let aborted = false;

        for (let i = 0; i < TEST_GROUPS.length; i++) {
          if (cancelledByUser) { aborted = true; break; }
          const g = TEST_GROUPS[i];
          const userRes = await PyBook.runPythonCode(editor.value, g.inputs, { files: VFS_FIXTURES, timeoutMs: EXEC_TIMEOUT_MS });
          if (cancelledByUser) { aborted = true; break; }

          const rawOut = String(userRes.ok ? (userRes.rawOutput || userRes.output || "") : (userRes.output || userRes.rawOutput || ""));
          if (!userRes.ok) {
            const isSyntaxOrTimeout = /SyntaxError|IndentationError|cancelada|Tiempo límite|tiempo agotado|excedió|Se agotó/i.test(rawOut);
            results[i].status = isSyntaxOrTimeout ? "No ejecutado" : "Falló";
            results[i].detail = rawOut.trim().slice(0, 220) || "Error de ejecución.";
            failedAny = true;
            if (!failingDetail.childElementCount) {
              failingDetail.appendChild(el("div", { class: "proy-panel-sub" }, [
                el("p", { style: "margin:0 0 4px;", text: `Primer caso fallido: ${g.label}` }),
                el("p", { style: "margin:0 0 4px;", text: `Entradas: ${JSON.stringify(g.inputs)}` }),
                el("p", { style: "margin:0 0 4px;", text: `Esperado: ${g.expectedDesc}` }),
                el("p", { style: "margin:0 0 4px;", text: `Observado: ${rawOut.trim()}` }),
                el("a", { href: `#${g.stepLink}`, onclick: (ev) => { ev.preventDefault(); openStep(g.stepLink); }, text: `Ir al paso relacionado (${g.stepLink})` }),
              ]));
            }
            if (isSyntaxOrTimeout) {
              aborted = true;
              outBox.textContent = rawOut.trim();
              outBox.classList.add("is-error");
              break;
            }
            renderVerifyRows(results);
            continue;
          }

          // Evaluar contrato sobre stdout capturado (sin depender de adornos del menú)
          const checker = [
            "import re as _re",
            `_RAW_OUT = ${JSON.stringify(rawOut)}`,
            "_OUT_UP = _RAW_OUT.upper()",
            "def _has_stock(_o, _s, _q):",
            "    return bool(_re.search(rf'\\b{_re.escape(_s.upper())}\\b\\s*(?:[:=]|->|ACTUAL:?|STOCK:?|\\s)*\\b{_q}\\b', _o.upper()))",
            g.assertPy,
            `print("CHECK_OK:${g.id}")`,
          ].join("\n");
          const chkRes = await PyBook.runPythonCode(checker, [], { timeoutMs: EXEC_TIMEOUT_MS });
          if (cancelledByUser) { aborted = true; break; }

          if (chkRes.ok && String(chkRes.output || "").includes(`CHECK_OK:${g.id}`)) {
            results[i].status = "Pasó";
            results[i].detail = "Contrato cumplido.";
          } else {
            const msg = String(chkRes.output || "No cumplió el contrato esperado.").trim();
            results[i].status = "Falló";
            results[i].detail = msg.slice(0, 220);
            failedAny = true;
            if (!failingDetail.childElementCount) {
              failingDetail.appendChild(el("div", { class: "proy-panel-sub" }, [
                el("p", { style: "margin:0 0 4px;", text: `Primer caso fallido: ${g.label}` }),
                el("p", { style: "margin:0 0 4px;", text: `Entradas: ${JSON.stringify(g.inputs)}` }),
                el("p", { style: "margin:0 0 4px;", text: `Esperado: ${g.expectedDesc}` }),
                el("p", { style: "margin:0 0 4px;", text: `Observado (detalle): ${msg}` }),
                el("a", { href: `#${g.stepLink}`, onclick: (ev) => { ev.preventDefault(); openStep(g.stepLink); }, text: `Ir al paso relacionado (${g.stepLink})` }),
              ]));
            }
          }
          renderVerifyRows(results);
        }

        renderVerifyRows(results);
        if (aborted) {
          verifySummary.textContent = "Resumen: No se pudo verificar";
          outStatus.textContent = "Verificación detenida por error de sintaxis, cancelación o tiempo agotado (grupos restantes en No ejecutado).";
        } else if (failedAny) {
          verifySummary.textContent = "Resumen: Por corregir";
          outStatus.textContent = "Verificación completada con casos pendientes.";
        } else {
          verifySummary.textContent = "Resumen: Proyecto aprobado";
          outStatus.textContent = "Todos los criterios del menú (8/8) pasaron en entorno aislado.";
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
      el("p", { style: "margin:0 0 10px;font-size:0.88rem;", text: "Sin shell, sin red y sin acceso a tu equipo. Archivos virtuales disponibles: datos/inventario_demo.json. Cada verificación termina con la opción '4' (salir)." }),
      editor,
      el("label", { for: "proy-stdin", style: "display:block;font-weight:600;font-size:0.88rem;margin:10px 0 4px;", text: "Entradas de prueba para Ejecutar (una línea por input, termina en 4):" }),
      stdinBox,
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
        el("p", { style: "margin:8px 0 0;font-size:0.82rem;", text: "Nota: las pruebas del navegador verifican bordes por contrato de entrada/salida y su contenido es accesible; no sustituyen una evaluación de alto impacto." }),
      ]),
    ]));
    renderVerifyRows(TEST_GROUPS.map((g) => ({ label: g.label, status: "No ejecutado", detail: "Pulsa Verificar proyecto." })));

    // 6 pasos desplegables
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

    // Entregables del alumno + Solución completa (revelado separado) + Variante final
    const testLogInput = el("textarea", {
      id: "proy-test-log",
      class: "proy-editor",
      style: "min-height:80px;",
      placeholder: "Anota los casos que probaste y explica una decisión (ej. por qué validas antes de mutar el diccionario o cómo evitas try/except).",
    });
    testLogInput.value = state.testLog;
    testLogInput.addEventListener("input", () => { state.testLog = testLogInput.value; saveState(state); });

    const predInput = el("textarea", {
      id: "proy-prediction",
      class: "proy-editor",
      style: "min-height:80px;",
      placeholder: "Antes de editar la solución: predice qué pruebas dejarán de pasar y escribe una prueba propia para la nueva regla.",
    });
    predInput.value = state.prediction;
    predInput.addEventListener("input", () => { state.prediction = predInput.value; saveState(state); });

    shell.appendChild(el("section", { class: "proy-card" }, [
      el("h2", { style: "margin:0 0 8px;", text: "Solución completa, entregables y variante final" }),
      el("details", { class: "proy-step" }, [
        el("summary", { text: "Revelar solución completa de referencia (separada de los pasos)" }),
        el("div", { class: "proy-step-body" }, [
          el("p", { style: "margin:0;", text: "Alternativa con función única aplicar_operacion() y retorno temprano: muestra cómo reducir código duplicado al compartir normalización y validación de cantidad entre ingresar y vender. Ambas cumplen el mismo contrato de entrada/salida." }),
          el("pre", { class: "proy-pre", text: REFERENCE_SOLUTION }),
        ]),
      ]),
      el("h3", { style: "margin:16px 0 6px;font-size:1.05rem;", text: "Entregables del alumno (registro y decisión)" }),
      testLogInput,
      el("h3", { style: "margin:16px 0 6px;font-size:1.05rem;", text: "Variante final (cambio de regla de negocio)" }),
      el("p", { style: "margin:0 0 8px;", text: "Regla nueva: «Al ingresar (opción 2), si el SKU no existe se crea automáticamente con la cantidad ingresada; al consultar (1) o vender (3), sigue avisando que no existe». Predice primero qué pruebas dejarán de pasar (revisa sku-inexistente) y agrega tu propia prueba antes de editar la solución." }),
      predInput,
    ]));

    article.textContent = "";
    article.appendChild(shell);
    PyBook.nav?.renderSidebar?.();
    if (token !== undefined) window.scrollTo({ top: 0, behavior: "auto" });
  }

  PyBook._renderProyectoInventarioTienda = renderProyectoInventarioTienda;
})();
