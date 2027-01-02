/* Proyecto guiado: Registro de órdenes de servicio técnico (Básico alto · M7–M10).
 * Reutiliza el runtime Pyodide existente (js/pyodide.js) y los estilos de css/proyecto-guiado.css.
 * Persiste borrador, paso activo, registro/decisión y predicción por ID de proyecto.
 */
(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const ROUTE_ID = "proy-ordenes-servicio";
  const STORE_KEY = "pybook_proy_ordenes_servicio_v1";
  const EXEC_TIMEOUT_MS = 6000;

  const STARTER_CODE = [
    "import json",
    "from pathlib import Path",
    "",
    "ESTADOS_VALIDOS = (\"pendiente\", \"cerrada\")",
    "RUTA_DEFAULT = Path(\"ordenes.json\")",
    "",
    "class Orden:",
    "    def __init__(self, orden_id, equipo, estado=\"pendiente\"):",
    "        orden_id = str(orden_id).strip()",
    "        equipo = str(equipo).strip()",
    "        if not orden_id:",
    "            raise ValueError(\"El ID de la orden no puede estar vacío.\")",
    "        if not equipo:",
    "            raise ValueError(\"El equipo no puede estar vacío.\")",
    "        if estado not in ESTADOS_VALIDOS:",
    "            raise ValueError(f\"Estado inválido: {estado}. Usa {ESTADOS_VALIDOS}.\")",
    "        self.id = orden_id",
    "        self.equipo = equipo",
    "        self.estado = estado",
    "",
    "    def a_dict(self):",
    "        return {\"id\": self.id, \"equipo\": self.equipo, \"estado\": self.estado}",
    "",
    "    @classmethod",
    "    def desde_dict(cls, data):",
    "        if not isinstance(data, dict):",
    "            raise ValueError(\"Cada orden en el JSON debe ser un objeto.\")",
    "        for clave in (\"id\", \"equipo\", \"estado\"):",
    "            if clave not in data:",
    "                raise ValueError(f\"Falta el campo obligatorio '{clave}'.\")",
    "        return cls(data[\"id\"], data[\"equipo\"], data[\"estado\"])",
    "",
    "    def __repr__(self):",
    "        return f\"Orden(id={self.id!r}, equipo={self.equipo!r}, estado={self.estado!r})\"",
    "",
    "def buscar_orden(ordenes, orden_id):",
    "    objetivo = str(orden_id).strip()",
    "    for orden in ordenes:",
    "        if orden.id == objetivo:",
    "            return orden",
    "    return None",
    "",
    "def registrar_orden(ordenes, orden_id, equipo):",
    "    objetivo = str(orden_id).strip()",
    "    if buscar_orden(ordenes, objetivo) is not None:",
    "        raise ValueError(f\"Ya existe una orden con ID '{objetivo}'.\")",
    "    nueva = Orden(objetivo, equipo, \"pendiente\")",
    "    ordenes.append(nueva)",
    "    return nueva",
    "",
    "def cerrar_orden(ordenes, orden_id):",
    "    orden = buscar_orden(ordenes, orden_id)",
    "    if orden is None:",
    "        return False",
    "    orden.estado = \"cerrada\"",
    "    return True",
    "",
    "def cargar_ordenes(ruta=RUTA_DEFAULT):",
    "    path = Path(ruta)",
    "    if not path.exists():",
    "        return []",
    "    contenido = path.read_text(encoding=\"utf-8\")",
    "    try:",
    "        datos = json.loads(contenido)",
    "    except json.JSONDecodeError as exc:",
    "        raise ValueError(f\"JSON inválido en '{path}': {exc.msg}\") from exc",
    "    if not isinstance(datos, list):",
    "        raise ValueError(\"El archivo JSON debe contener una lista de órdenes.\")",
    "    return [Orden.desde_dict(item) for item in datos]",
    "",
    "def guardar_ordenes(ordenes, ruta=RUTA_DEFAULT):",
    "    path = Path(ruta)",
    "    path.parent.mkdir(parents=True, exist_ok=True)",
    "    payload = [orden.a_dict() for orden in ordenes]",
    "    texto = json.dumps(payload, ensure_ascii=False, indent=2)",
    "    path.write_text(texto, encoding=\"utf-8\")",
    "",
    "if __name__ == \"__main__\":",
    "    lista = cargar_ordenes(Path(\"datos/ordenes_tildes.json\"))",
    "    for o in lista:",
    "        print(f\"{o.id} | {o.equipo} | {o.estado}\")",
  ].join("\n");

  const REFERENCE_SOLUTION = [
    "from dataclasses import asdict, dataclass",
    "import json",
    "from pathlib import Path",
    "",
    "ESTADOS_VALIDOS = (\"pendiente\", \"cerrada\")",
    "",
    "@dataclass",
    "class Orden:",
    "    id: str",
    "    equipo: str",
    "    estado: str = \"pendiente\"",
    "",
    "    def __post_init__(self):",
    "        self.id = str(self.id).strip()",
    "        self.equipo = str(self.equipo).strip()",
    "        if not self.id or not self.equipo:",
    "            raise ValueError(\"ID y equipo son obligatorios.\")",
    "        if self.estado not in ESTADOS_VALIDOS:",
    "            raise ValueError(f\"Estado inválido: {self.estado}\")",
    "",
    "    def a_dict(self):",
    "        return asdict(self)",
    "",
    "    @classmethod",
    "    def desde_dict(cls, data):",
    "        return cls(data[\"id\"], data[\"equipo\"], data[\"estado\"])",
    "",
    "def buscar_orden(ordenes, orden_id):",
    "    return next((o for o in ordenes if o.id == str(orden_id).strip()), None)",
    "",
    "def registrar_orden(ordenes, orden_id, equipo):",
    "    if buscar_orden(ordenes, orden_id) is not None:",
    "        raise ValueError(f\"ID duplicado: {orden_id}\")",
    "    orden = Orden(orden_id, equipo, \"pendiente\")",
    "    ordenes.append(orden)",
    "    return orden",
    "",
    "def cerrar_orden(ordenes, orden_id):",
    "    orden = buscar_orden(ordenes, orden_id)",
    "    if orden is None:",
    "        return False",
    "    orden.estado = \"cerrada\"",
    "    return True",
    "",
    "def cargar_ordenes(ruta=\"ordenes.json\"):",
    "    p = Path(ruta)",
    "    if not p.exists():",
    "        return []",
    "    try:",
    "        raw = json.loads(p.read_text(encoding=\"utf-8\"))",
    "    except json.JSONDecodeError as exc:",
    "        raise ValueError(f\"Archivo JSON dañado en {p}: {exc}\") from exc",
    "    if not isinstance(raw, list):",
    "        raise ValueError(\"Se esperaba una lista JSON de órdenes.\")",
    "    return [Orden.desde_dict(item) for item in raw]",
    "",
    "def guardar_ordenes(ordenes, ruta=\"ordenes.json\"):",
    "    p = Path(ruta)",
    "    p.parent.mkdir(parents=True, exist_ok=True)",
    "    p.write_text(json.dumps([o.a_dict() for o in ordenes], ensure_ascii=False, indent=2), encoding=\"utf-8\")",
  ].join("\n");

  const STEPS = [
    {
      id: "paso-1",
      title: "Paso 1 · Define la clase y su representación en JSON",
      file: "main.py (clase Orden, a_dict y desde_dict)",
      prompt: "Distingue el modelo de una orden (objeto Orden con id, equipo y estado) del formato de archivo usado para guardar varias órdenes (lista JSON UTF-8 de diccionarios).",
      observe: "Orden('O01', 'Router').a_dict() devuelve {'id': 'O01', 'equipo': 'Router', 'estado': 'pendiente'} y desde_dict reconstruye el objeto.",
      commonError: "Intentar pasar objetos Orden directamente a json.dumps() (TypeError: not serializable) o confundir una orden con el arreglo completo.",
      hint: "Orden modela UNA orden en memoria; el archivo JSON guarda una LISTA de diccionarios producidos por a_dict().",
      answerExplain: "Separar el modelo de dominio (Orden) de su representación serializada (dict / lista JSON) permite validar campos y cambiar el formato sin romper el resto del programa.",
      snippet: "def a_dict(self):\n    return {'id': self.id, 'equipo': self.equipo, 'estado': self.estado}\n\n@classmethod\ndef desde_dict(cls, data):\n    return cls(data['id'], data['equipo'], data['estado'])",
      expected: "{'id': 'O01', 'equipo': 'Router', 'estado': 'pendiente'}",
      aiPrompt: "Paso 1 (clase Orden vs formato JSON). Consigna: distinguir el modelo de una orden del formato JSON de varias órdenes. Mi código/error: [PEGA AQUÍ]. Dame solo una pista breve.",
      tryCode: "import json\nd = {'id': 'O01', 'equipo': 'Router', 'estado': 'pendiente'}\nprint('Lista JSON UTF-8:')\nprint(json.dumps([d], ensure_ascii=False, indent=2))",
    },
    {
      id: "paso-2",
      title: "Paso 2 · Implementa funciones para consultar y cambiar estado",
      file: "main.py (buscar_orden, registrar_orden, cerrar_orden)",
      prompt: "Rechaza IDs duplicados sin perder órdenes previas. Al cerrar una orden inexistente devuelve False sin alterar la lista.",
      observe: "Registrar O01 dos veces lanza ValueError y deja intacta la primera; cerrar O99 devuelve False y O01 sigue pendiente.",
      commonError: "Sobrescribir el elemento existente al registrar un ID repetido o lanzar KeyError al cerrar un ID que no existe.",
      hint: "Usa buscar_orden(ordenes, orden_id) antes de insertar o cambiar estado.",
      answerExplain: "Comprobar existencia antes de mutar protege la integridad de la lista en memoria y mantiene claros los contratos de error.",
      snippet: "if buscar_orden(ordenes, objetivo) is not None:\n    raise ValueError(f\"Ya existe una orden con ID '{objetivo}'.\")",
      expected: "Duplicado -> ValueError; cerrar('O99') -> False; cerrar('O01') -> True.",
      aiPrompt: "Paso 2 (consultar, registrar y cerrar). Consigna: rechazar ID duplicado y cerrar inexistente sin alterar datos. Con este resultado: [PEGA AQUÍ], dame solo una pista.",
      tryCode: "ordenes = [{'id': 'O01', 'equipo': 'Router', 'estado': 'pendiente'}]\nids = [o['id'] for o in ordenes]\nprint('O01 duplicado?', 'O01' in ids)\nprint('O99 existe?', 'O99' in ids)",
    },
    {
      id: "paso-3",
      title: "Paso 3 · Trabaja primero con memoria y después con una ruta relativa",
      file: "main.py (guardar_ordenes y cargar_ordenes)",
      prompt: "Serializa la lista con json.dumps(..., ensure_ascii=False, indent=2) y usa Path(ruta).write_text(..., encoding='utf-8').",
      observe: "Crear O01 Router, guardar en ruta relativa, volver a cargar y cerrar O01 conserva equipo y estado entre sesiones.",
      commonError: "Omitir encoding='utf-8' (rompe tildes en Windows) o escribir rutas absolutas ligadas a tu PC.",
      hint: "Siempre especifica encoding='utf-8' tanto al leer como al escribir, y usa ensure_ascii=False para conservar tildes legibles.",
      answerExplain: "Usar pathlib.Path relativo y UTF-8 hace que el proyecto funcione idéntico en Windows, macOS, Linux y Pyodide.",
      snippet: "texto = json.dumps([o.a_dict() for o in ordenes], ensure_ascii=False, indent=2)\nPath(ruta).write_text(texto, encoding='utf-8')",
      expected: "Estación de soldadura y Cámara térmica legibles al guardar y recargar.",
      aiPrompt: "Paso 3 (persistencia JSON UTF-8 con ruta relativa). Consigna: guardar y cargar tildes correctamente. Mi error/salida: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "import json\nfrom pathlib import Path\np = Path('datos/ordenes_tildes.json')\nprint(p.read_text(encoding='utf-8'))",
    },
    {
      id: "paso-4",
      title: "Paso 4 · Prueba archivo inexistente",
      file: "main.py (inicio de cargar_ordenes)",
      prompt: "Si Path(ruta).exists() es False, devuelve [] sin lanzar FileNotFoundError ni crear un archivo vacío.",
      observe: "En una carpeta vacía, cargar_ordenes('ordenes.json') retorna [] y path.exists() sigue siendo False.",
      commonError: "Crear automáticamente un archivo vacío (que luego falla al parsear JSON en la siguiente lectura).",
      hint: "Consulta if not path.exists(): return [] antes de read_text().",
      answerExplain: "Tratar la ausencia inicial del archivo como lista vacía permite arrancar la app desde una carpeta limpia sin intervención manual.",
      snippet: "path = Path(ruta)\nif not path.exists():\n    return []",
      expected: "cargar_ordenes(ruta_ausente) == [] y archivo no creado.",
      aiPrompt: "Paso 4 (archivo inexistente). Consigna: devolver [] sin crear el archivo. Mi salida: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "from pathlib import Path\np = Path('no_existe_demo.json')\nprint('Existe:', p.exists(), '-> resultado:', [] if not p.exists() else 'leer')",
    },
    {
      id: "paso-5",
      title: "Paso 5 · Maneja JSON inválido sin sobrescribirlo",
      file: "main.py (bloque try/except en cargar_ordenes)",
      prompt: "Captura json.JSONDecodeError y lanza ValueError explícito sin tocar ni sobrescribir el archivo dañado.",
      observe: "Al cargar datos/ordenes_danadas.json, se lanza ValueError y el archivo conserva exactamente sus bytes originales.",
      commonError: "Silenciar JSONDecodeError devolviendo []: el siguiente guardado borraría los datos recuperables del taller.",
      hint: "Nunca llames a guardar_ordenes() ni a write_text() dentro del except json.JSONDecodeError.",
      answerExplain: "Abortar con un error claro protege al usuario de perder datos por un corte de luz o una edición manual incompleta.",
      snippet: "try:\n    datos = json.loads(contenido)\nexcept json.JSONDecodeError as exc:\n    raise ValueError(f\"JSON inválido en '{path}': {exc.msg}\") from exc",
      expected: "ValueError lanzado; bytes del archivo intactos antes y después.",
      aiPrompt: "Paso 5 (JSON inválido sin sobrescribir). Consigna: lanzar ValueError y conservar intacto el archivo dañado. Mi código/error: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "import json\nfrom pathlib import Path\ntexto = Path('datos/ordenes_danadas.json').read_text(encoding='utf-8')\ntry:\n    json.loads(texto)\nexcept json.JSONDecodeError as e:\n    print('Detectado sin sobrescribir:', e.msg)\n    print('Contenido intacto:', repr(texto))",
    },
    {
      id: "paso-6",
      title: "Paso 6 · Añade dos pruebas con directorios temporales en el IDE y verifica aquí",
      file: "tests/test_ordenes.py (unittest con tempfile.TemporaryDirectory)",
      prompt: "Ejecuta en el IDE dos pruebas con tempfile.TemporaryDirectory() (dos sesiones sobre la misma carpeta y JSON dañado intacto) y pulsa Verificar proyecto arriba.",
      observe: "En el IDE: Ran 6 tests — OK. En la página: 6/6 criterios en Pasó (Proyecto aprobado).",
      commonError: "Escribir las pruebas sobre datos/ordenes_tildes.json real y contaminar los fixtures entre ejecuciones.",
      hint: "Usa with tempfile.TemporaryDirectory() as tmp: para crear una carpeta nueva en cada prueba.",
      answerExplain: "Las carpetas temporales garantizan pruebas reproducibles e independientes, tanto en tu equipo como en integración continua.",
      snippet: "with tempfile.TemporaryDirectory() as tmp:\n    archivo = Path(tmp) / 'ordenes.json'\n    # Sesión 1: registrar + guardar\n    # Sesión 2: cargar + cerrar + guardar",
      expected: "Ran 6 tests — OK y 6/6 criterios en la página.",
      aiPrompt: "Paso 6 (pruebas temporales). Consigna: verificar dos sesiones en carpeta temporal y JSON dañado intacto. Este es mi fallo: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "import tempfile\nfrom pathlib import Path\nwith tempfile.TemporaryDirectory() as tmp:\n    p = Path(tmp) / 'ordenes.json'\n    p.write_text('[]', encoding='utf-8')\n    print('Temporal OK:', p.name, p.read_text(encoding='utf-8'))",
    },
  ];

  const TEST_GROUPS = [
    {
      id: "dos-sesiones-carpeta",
      label: "Dos sesiones sobre la misma carpeta virtual (O01 Router)",
      stepLink: "paso-3",
      inputDesc: "Carpeta temporal vacía -> registrar O01 Router -> guardar -> cargar -> cerrar O01 -> guardar -> cargar",
      expectedDesc: "Sesión 1 guarda pendiente; Sesión 2 lee pendiente, cierra y persiste cerrada.",
      checkPy: `import tempfile as _tf\nfrom pathlib import Path as _P\nwith _tf.TemporaryDirectory() as _d:\n    _f = _P(_d) / 'ordenes.json'\n    _s1 = cargar_ordenes(_f)\n    assert _s1 == [], _s1\n    registrar_orden(_s1, 'O01', 'Router')\n    guardar_ordenes(_s1, _f)\n    _s2 = cargar_ordenes(_f)\n    assert len(_s2) == 1 and (_s2[0].id, _s2[0].equipo, _s2[0].estado) == ('O01', 'Router', 'pendiente'), _s2\n    assert cerrar_orden(_s2, 'O01') is True\n    guardar_ordenes(_s2, _f)\n    _s3 = cargar_ordenes(_f)\n    assert _s3[0].estado == 'cerrada', _s3`,
    },
    {
      id: "fixture-tildes-roundtrip",
      label: "Fixture con tildes UTF-8 (guardar/cargar)",
      stepLink: "paso-1",
      inputDesc: "datos/ordenes_tildes.json (Estación de soldadura, Cámara térmica)",
      expectedDesc: "Campos y tildes sobreviven al ciclo guardar/cargar en UTF-8.",
      checkPy: `import tempfile as _tf\nfrom pathlib import Path as _P\n_ls = cargar_ordenes(_P('datos/ordenes_tildes.json'))\nassert len(_ls) == 2 and _ls[0].equipo == 'Estación de soldadura' and _ls[1].equipo == 'Cámara térmica', _ls\nwith _tf.TemporaryDirectory() as _d:\n    _o = _P(_d) / 'copia.json'\n    guardar_ordenes(_ls, _o)\n    assert 'Estación de soldadura' in _o.read_text(encoding='utf-8')\n    _r = cargar_ordenes(_o)\n    assert [(x.id, x.equipo, x.estado) for x in _r] == [(x.id, x.equipo, x.estado) for x in _ls]`,
    },
    {
      id: "duplicado-rechazado",
      label: "ID repetido rechazado sin perder órdenes previas",
      stepLink: "paso-2",
      inputDesc: "registrar_orden('O01', 'Router') y luego registrar_orden('O01', 'Switch')",
      expectedDesc: "Lanza ValueError y mantiene solo O01 Router.",
      checkPy: `_xs = []\nregistrar_orden(_xs, 'O01', 'Router')\ntry:\n    registrar_orden(_xs, 'O01', 'Switch')\n    raise AssertionError('Debió rechazar ID duplicado')\nexcept ValueError:\n    pass\nassert len(_xs) == 1 and _xs[0].equipo == 'Router', _xs`,
    },
    {
      id: "cerrar-inexistente",
      label: "Cerrar orden inexistente no altera datos",
      stepLink: "paso-2",
      inputDesc: "cerrar_orden(ordenes, 'O99') sobre lista con O01 pendiente",
      expectedDesc: "Devuelve False y O01 continúa pendiente.",
      checkPy: `_xs = []\nregistrar_orden(_xs, 'O01', 'Router')\nassert cerrar_orden(_xs, 'O99') is False\nassert len(_xs) == 1 and _xs[0].estado == 'pendiente', _xs`,
    },
    {
      id: "archivo-inexistente",
      label: "Archivo inexistente devuelve [] sin crear archivo",
      stepLink: "paso-4",
      inputDesc: "cargar_ordenes(carpeta_tmp / 'no_existe.json')",
      expectedDesc: "Retorna [] y el archivo no se crea.",
      checkPy: `import tempfile as _tf\nfrom pathlib import Path as _P\nwith _tf.TemporaryDirectory() as _d:\n    _r = _P(_d) / 'no_existe.json'\n    assert cargar_ordenes(_r) == []\n    assert not _r.exists()`,
    },
    {
      id: "json-danado-intacto",
      label: "JSON inválido lanza error y permanece intacto",
      stepLink: "paso-5",
      inputDesc: "Copia temporal de datos/ordenes_danadas.json",
      expectedDesc: "Lanza ValueError y los bytes originales no cambian.",
      checkPy: `import shutil as _sh, tempfile as _tf\nfrom pathlib import Path as _P\nwith _tf.TemporaryDirectory() as _d:\n    _dst = _P(_d) / 'ordenes.json'\n    _sh.copyfile(_P('datos/ordenes_danadas.json'), _dst)\n    _antes = _dst.read_bytes()\n    try:\n        cargar_ordenes(_dst)\n        raise AssertionError('Debió lanzar ValueError ante JSON dañado')\n    except ValueError:\n        pass\n    assert _dst.read_bytes() == _antes, 'El archivo dañado fue modificado'`,
    },
  ];

  const VFS_FIXTURES = {
    "datos/ordenes_tildes.json": JSON.stringify([
      { id: "O10", equipo: "Estación de soldadura", estado: "pendiente" },
      { id: "O11", equipo: "Cámara térmica", estado: "cerrada" },
    ], null, 2),
    "datos/ordenes_danadas.json": "{ \"id\": \"O99\", \"equipo\": \"Archivo truncado\"\n",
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
          testLog: typeof raw.testLog === "string" ? raw.testLog : "",
          prediction: typeof raw.prediction === "string" ? raw.prediction : "",
        };
      }
    } catch { /* fallback */ }
    return { draft: STARTER_CODE, activeStep: "paso-1", testLog: "", prediction: "" };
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

  function renderProyectoOrdenesServicio(token) {
    const ctx = PyBook._ctx;
    const article = ctx?.els?.article;
    if (!article) return;
    loadCss("css/proyecto-guiado.css");
    ctx.currentChapterId = ROUTE_ID;
    ctx.expandedNodes?.add("course-python");
    ctx.expandedNodes?.add("track-proyectos");
    ctx.expandedNodes?.add("proy-basico-m7");
    if (ctx.els.topbarTitle) ctx.els.topbarTitle.textContent = "Registro de órdenes de servicio técnico";
    if (ctx.els.markCompleteBtn) ctx.els.markCompleteBtn.hidden = true;
    if (ctx.els.prevLink) ctx.els.prevLink.href = "#proy-inventario-tienda";
    if (ctx.els.prevTitle) ctx.els.prevTitle.textContent = "Inventario de una tienda";
    if (ctx.els.nextLink) ctx.els.nextLink.href = "#m10-resumen";
    if (ctx.els.nextTitle) ctx.els.nextTitle.textContent = "Módulo 10";

    const state = loadState();
    const shell = el("div", { class: "proy-shell", "data-proyecto-id": ROUTE_ID });

    shell.appendChild(el("section", { class: "proy-hero" }, [
      el("span", { class: "proy-kicker", text: "Python → Proyectos guiados → Básico alto (M7–M10)" }),
      el("h1", { text: "Registro de órdenes de servicio técnico" }),
      el("p", { text: "Modela cada Orden (id, equipo y estado: pendiente o cerrada) con funciones para registrar, cerrar, cargar y guardar. Un ID repetido se rechaza sin perder órdenes previas. Desde una carpeta sin archivo, crear O01 con equipo Router guarda una orden pendiente; al reiniciar se lee la misma orden y cerrar O01 persiste el cambio. Un archivo JSON dañado debe rechazarse sin sobrescribirse." }),
      el("pre", { class: "proy-pre", style: "margin:8px 0;", text: "Formato JSON UTF-8:\n[\n  {\"id\": \"O01\", \"equipo\": \"Router\", \"estado\": \"pendiente\"},\n  {\"id\": \"O02\", \"equipo\": \"Estación de soldadura\", \"estado\": \"cerrada\"}\n]" }),
      el("div", { class: "proy-meta" }, [
        el("span", { class: "proy-pill", text: "Estados: pendiente | cerrada" }),
        el("span", { class: "proy-pill", text: "JSON UTF-8 (ensure_ascii=False)" }),
        el("span", { class: "proy-pill", text: "Solo biblioteca estándar" }),
      ]),
      el("div", { class: "proy-links" }, [
        el("a", { class: "proy-btn", href: "assets/proyectos/ordenes-servicio.zip", download: "ordenes-servicio.zip", text: "Descargar proyecto (.zip, 6.4 KB)" }),
        el("a", { class: "proy-btn", href: "#proy-cierre-caja", text: "Guía Python / VS Code (Proyecto 1)" }),
        el("a", { class: "proy-btn", href: "#m7-leccion-1", text: "M7" }),
        el("a", { class: "proy-btn", href: "#m8-leccion-1", text: "M8" }),
        el("a", { class: "proy-btn", href: "#m9-leccion-1", text: "M9" }),
        el("a", { class: "proy-btn", href: "#m10-leccion-1", text: "M10" }),
      ]),
      el("p", { style: "margin:10px 0 0;font-size:0.86rem;", text: "En VS Code / IDE local: abre ordenes-servicio/ y ejecuta python main.py o python -m unittest discover -s tests -v (incluye dos pruebas con tempfile.TemporaryDirectory())." }),
    ]));

    const editor = el("textarea", {
      id: "proy-editor",
      class: "proy-editor",
      spellcheck: "false",
      "aria-label": "Editor de código Python del proyecto Órdenes de servicio técnico",
    });
    editor.value = state.draft;
    editor.addEventListener("input", () => { state.draft = editor.value; saveState(state); });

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
      if (PyBook.resetVfsFiles) PyBook.resetVfsFiles();
      const results = TEST_GROUPS.map((g) => ({ id: g.id, label: g.label, status: "No ejecutado", detail: "Pendiente." }));
      renderVerifyRows(results);

      try {
        await ensureRuntime();
        outStatus.textContent = "Verificando persistencia, tildes y bordes JSON (VFS determinista)...";
        let failedAny = false;
        let aborted = false;

        for (let i = 0; i < TEST_GROUPS.length; i++) {
          if (cancelledByUser) { aborted = true; break; }
          const g = TEST_GROUPS[i];
          const harness = `${editor.value}\n\n# --- Verificador (${g.id}) ---\n${g.checkPy}\nprint("CHECK_OK:${g.id}")\n`;
          const res = await PyBook.runPythonCode(harness, [], { files: VFS_FIXTURES, timeoutMs: EXEC_TIMEOUT_MS });
          if (cancelledByUser) { aborted = true; break; }

          const msg = String(res.ok ? (res.rawOutput || res.output || "") : (res.output || res.rawOutput || "")).trim();
          if (res.ok && msg.includes(`CHECK_OK:${g.id}`)) {
            results[i].status = "Pasó";
            results[i].detail = "Contrato cumplido.";
          } else {
            const isSyntaxOrTimeout = /SyntaxError|IndentationError|cancelada|Tiempo límite|tiempo agotado|excedió|Se agotó/i.test(msg);
            results[i].status = isSyntaxOrTimeout ? "No ejecutado" : "Falló";
            results[i].detail = (msg || "No cumplió el contrato.").slice(0, 220);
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
          outStatus.textContent = "Verificación detenida por error de sintaxis, cancelación o tiempo agotado (grupos restantes en No ejecutado).";
        } else if (failedAny) {
          verifySummary.textContent = "Resumen: Por corregir";
          outStatus.textContent = "Verificación completada con casos pendientes.";
        } else {
          verifySummary.textContent = "Resumen: Proyecto aprobado";
          outStatus.textContent = "Todos los criterios (6/6) pasaron en entorno aislado con fixtures UTF-8 restauradas.";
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
      outStatus.textContent = isReset ? "Entorno y fixtures restaurados (borrador conservado)." : "Ejecución cancelada por el usuario.";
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
      el("p", { style: "margin:0 0 10px;font-size:0.88rem;", text: "Sin shell, sin red y sin acceso a tu equipo. Fixtures virtuales restauradas entre verificaciones: datos/ordenes_tildes.json y datos/ordenes_danadas.json." }),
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
        el("p", { style: "margin:8px 0 0;font-size:0.82rem;", text: "Nota: las pruebas del navegador verifican bordes en carpetas temporales virtuales y su contenido es accesible; no sustituyen una evaluación de alto impacto." }),
      ]),
    ]));
    renderVerifyRows(TEST_GROUPS.map((g) => ({ label: g.label, status: "No ejecutado", detail: "Pulsa Verificar proyecto." })));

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

    const testLogInput = el("textarea", {
      id: "proy-test-log",
      class: "proy-editor",
      style: "min-height:80px;",
      placeholder: "Anota los casos probados y explica una decisión (ej. por qué no sobrescribes un JSON dañado o cómo separas Orden de la lista JSON).",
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
          el("p", { style: "margin:0;", text: "Alternativa con @dataclass y asdict(): ilustra cómo reducir código repetitivo en modelos de datos y validaciones en __post_init__ una vez que dominas __init__ manual." }),
          el("pre", { class: "proy-pre", text: REFERENCE_SOLUTION }),
        ]),
      ]),
      el("h3", { style: "margin:16px 0 6px;font-size:1.05rem;", text: "Entregables del alumno (registro y decisión)" }),
      testLogInput,
      el("h3", { style: "margin:16px 0 6px;font-size:1.05rem;", text: "Variante final (cambio de regla de negocio)" }),
      el("p", { style: "margin:0 0 8px;", text: "Regla nueva: «Agregar el estado 'en_revision' como paso intermedio entre 'pendiente' y 'cerrada', y prohibir volver a modificar una orden ya 'cerrada'». Predice primero qué pruebas dejarán de pasar y agrega tu propia prueba antes de editar la solución." }),
      predInput,
    ]));

    article.textContent = "";
    article.appendChild(shell);
    PyBook.nav?.renderSidebar?.();
    if (token !== undefined) window.scrollTo({ top: 0, behavior: "auto" });
  }

  PyBook._renderProyectoOrdenesServicio = renderProyectoOrdenesServicio;
})();
