/* Proyecto guiado: Conciliación de pagos de un negocio (Intermedio).
 * Reutiliza el runtime Pyodide existente (js/pyodide.js) y los estilos de css/proyecto-guiado.css.
 * Persiste borrador, paso activo, registro/decisión y predicción por ID de proyecto.
 */
(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  const ROUTE_ID = "proy-conciliacion-pagos";
  const STORE_KEY = "pybook_proy_conciliacion_pagos_v1";
  const EXEC_TIMEOUT_MS = 6000;

  const STARTER_CODE = [
    "import csv",
    "import json",
    "from pathlib import Path",
    "",
    "COLUMNAS_REQUERIDAS = (\"id\", \"monto\")",
    "",
    "def leer_fuente_csv(ruta, fuente):",
    "    path = Path(ruta)",
    "    if not path.exists():",
    "        raise FileNotFoundError(f\"No existe el archivo '{path}'.\")",
    "    validos, lineas_por_id, invalidas = {}, {}, []",
    "    with path.open(\"r\", encoding=\"utf-8\", newline=\"\") as fh:",
    "        lector = csv.reader(fh)",
    "        encabezado = next(lector, None)",
    "        if not encabezado:",
    "            raise ValueError(f\"El archivo '{fuente}' no tiene encabezado.\")",
    "        cols = [c.strip().lower() for c in encabezado]",
    "        if any(req not in cols for req in COLUMNAS_REQUERIDAS):",
    "            raise ValueError(f\"Encabezado inválido en '{fuente}': se requieren id,monto.\")",
    "        idx_id, idx_monto = cols.index(\"id\"), cols.index(\"monto\")",
    "        for num_linea, fila in enumerate(lector, start=2):",
    "            crudo = \",\".join(fila)",
    "            if len(fila) <= max(idx_id, idx_monto):",
    "                invalidas.append({\"fuente\": fuente, \"linea\": num_linea, \"motivo\": \"columnas incompletas\", \"crudo\": crudo})",
    "                continue",
    "            rid = fila[idx_id].strip().upper()",
    "            monto_raw = fila[idx_monto].strip()",
    "            if not rid:",
    "                invalidas.append({\"fuente\": fuente, \"linea\": num_linea, \"motivo\": \"id vacío\", \"crudo\": crudo})",
    "                continue",
    "            try:",
    "                monto = int(monto_raw)",
    "            except ValueError:",
    "                invalidas.append({\"fuente\": fuente, \"linea\": num_linea, \"motivo\": \"monto inválido\", \"crudo\": crudo})",
    "                continue",
    "            if monto < 0:",
    "                invalidas.append({\"fuente\": fuente, \"linea\": num_linea, \"motivo\": \"monto inválido\", \"crudo\": crudo})",
    "                continue",
    "            lineas_por_id.setdefault(rid, []).append(num_linea)",
    "            validos[rid] = monto",
    "    duplicados = []",
    "    for rid in sorted(lineas_por_id):",
    "        if len(lineas_por_id[rid]) > 1:",
    "            duplicados.append({\"fuente\": fuente, \"id\": rid, \"lineas\": lineas_por_id[rid]})",
    "            validos.pop(rid, None)",
    "    return validos, duplicados, invalidas",
    "",
    "def conciliar_archivos(ruta_ventas, ruta_pagos):",
    "    ventas, dup_v, inv_v = leer_fuente_csv(ruta_ventas, \"ventas\")",
    "    pagos, dup_p, inv_p = leer_fuente_csv(ruta_pagos, \"pagos\")",
    "    duplicados = sorted(dup_v + dup_p, key=lambda d: (d[\"fuente\"], d[\"id\"]))",
    "    ids_ambiguos = {d[\"id\"] for d in duplicados}",
    "    ventas_limpias = {k: v for k, v in ventas.items() if k not in ids_ambiguos}",
    "    pagos_limpios = {k: v for k, v in pagos.items() if k not in ids_ambiguos}",
    "    coincidencias, ventas_sin_pago, pagos_sin_venta, diferencias = [], [], [], []",
    "    for rid in sorted(set(ventas_limpias) | set(pagos_limpios)):",
    "        if rid in ventas_limpias and rid in pagos_limpios:",
    "            mv, mp = ventas_limpias[rid], pagos_limpios[rid]",
    "            if mp == mv:",
    "                coincidencias.append({\"id\": rid, \"monto\": mv})",
    "            else:",
    "                diferencias.append({\"id\": rid, \"venta\": mv, \"pago\": mp, \"diferencia\": mp - mv})",
    "        elif rid in ventas_limpias:",
    "            ventas_sin_pago.append({\"id\": rid, \"monto\": ventas_limpias[rid]})",
    "        else:",
    "            pagos_sin_venta.append({\"id\": rid, \"monto\": pagos_limpios[rid]})",
    "    return {",
    "        \"coincidencias\": coincidencias,",
    "        \"ventas_sin_pago\": ventas_sin_pago,",
    "        \"pagos_sin_venta\": pagos_sin_venta,",
    "        \"diferencias\": diferencias,",
    "        \"duplicados\": duplicados,",
    "        \"filas_invalidas\": sorted(inv_v + inv_p, key=lambda r: (r[\"fuente\"], r[\"linea\"])),",
    "    }",
    "",
    "def formatear_informe(informe):",
    "    return json.dumps(informe, ensure_ascii=False, indent=2)",
    "",
    "if __name__ == \"__main__\":",
    "    print(formatear_informe(conciliar_archivos(Path(\"datos/ventas.csv\"), Path(\"datos/pagos.csv\"))))",
  ].join("\n");

  const REFERENCE_SOLUTION = [
    "import csv, json",
    "from pathlib import Path",
    "",
    "def _cargar(ruta, fuente):",
    "    with Path(ruta).open(\"r\", encoding=\"utf-8\", newline=\"\") as fh:",
    "        lector = csv.DictReader(fh)",
    "        if not lector.fieldnames:",
    "            raise ValueError(f\"Archivo '{fuente}' sin encabezado.\")",
    "        campos = {c.strip().lower(): c for c in lector.fieldnames if c}",
    "        if \"id\" not in campos or \"monto\" not in campos:",
    "            raise ValueError(f\"Faltan columnas id,monto en '{fuente}'.\")",
    "        valores, lineas, invalidas = {}, {}, []",
    "        for idx, row in enumerate(lector, start=2):",
    "            rid = (row.get(campos[\"id\"]) or \"\").strip().upper()",
    "            raw_m = (row.get(campos[\"monto\"]) or \"\").strip()",
    "            crudo = f\"{(row.get(campos['id']) or '').strip()},{raw_m}\"",
    "            if not rid:",
    "                invalidas.append({\"fuente\": fuente, \"linea\": idx, \"motivo\": \"id vacío\", \"crudo\": crudo})",
    "                continue",
    "            try:",
    "                monto = int(raw_m)",
    "                if monto < 0: raise ValueError(\"negativo\")",
    "            except ValueError:",
    "                invalidas.append({\"fuente\": fuente, \"linea\": idx, \"motivo\": \"monto inválido\", \"crudo\": crudo})",
    "                continue",
    "            lineas.setdefault(rid, []).append(idx)",
    "            valores[rid] = monto",
    "    dups = [{\"fuente\": fuente, \"id\": k, \"lineas\": v} for k, v in sorted(lineas.items()) if len(v) > 1]",
    "    for d in dups: valores.pop(d[\"id\"], None)",
    "    return valores, dups, invalidas",
    "",
    "def conciliar_archivos(ruta_ventas, ruta_pagos):",
    "    v, dv, iv = _cargar(ruta_ventas, \"ventas\")",
    "    p, dp, ip = _cargar(ruta_pagos, \"pagos\")",
    "    dups = sorted(dv + dp, key=lambda d: (d[\"fuente\"], d[\"id\"]))",
    "    amb = {d[\"id\"] for d in dups}",
    "    v = {k: val for k, val in v.items() if k not in amb}",
    "    p = {k: val for k, val in p.items() if k not in amb}",
    "    comunes = sorted(set(v) & set(p))",
    "    return {",
    "        \"coincidencias\": [{\"id\": k, \"monto\": v[k]} for k in comunes if p[k] == v[k]],",
    "        \"ventas_sin_pago\": [{\"id\": k, \"monto\": v[k]} for k in sorted(set(v) - set(p))],",
    "        \"pagos_sin_venta\": [{\"id\": k, \"monto\": p[k]} for k in sorted(set(p) - set(v))],",
    "        \"diferencias\": [{\"id\": k, \"venta\": v[k], \"pago\": p[k], \"diferencia\": p[k] - v[k]} for k in comunes if p[k] != v[k]],",
    "        \"duplicados\": dups,",
    "        \"filas_invalidas\": sorted(iv + ip, key=lambda r: (r[\"fuente\"], r[\"linea\"])),",
    "    }",
  ].join("\n");

  const STEPS = [
    {
      id: "paso-1",
      title: "Paso 1 · Lee encabezados con csv",
      file: "main.py (inicio de leer_fuente_csv)",
      prompt: "Abre el archivo en UTF-8 con newline='' y valida que exista el encabezado con columnas id y monto.",
      observe: "Un CSV vacío o con columnas 'codigo,valor' lanza ValueError; datos/ventas.csv pasa la validación.",
      commonError: "No validar encabezado o hacer split(',') manual rompiendo campos entrecomillados o espacios.",
      hint: "Usa csv.reader(fh) y next(lector, None) para detectar archivos vacíos o sin encabezado.",
      answerExplain: "Comprobar columnas al inicio falla rápido con un mensaje claro antes de recorrer el resto del archivo.",
      snippet: "encabezado = next(lector, None)\nif not encabezado:\n    raise ValueError(f\"El archivo '{fuente}' no tiene encabezado.\")\ncols = [c.strip().lower() for c in encabezado]",
      expected: "ValueError en archivo vacío; índices id y monto encontrados en ventas.csv.",
      aiPrompt: "Paso 1 (encabezados CSV). Consigna: validar columnas id,monto con módulo csv. Mi error/salida: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "import csv\nfrom pathlib import Path\nwith Path('datos/ventas.csv').open(encoding='utf-8', newline='') as fh:\n    r = csv.reader(fh)\n    print('Encabezado:', next(r, None))",
    },
    {
      id: "paso-2",
      title: "Paso 2 · Normaliza y valida cada fila con número de línea",
      file: "main.py (bucle for num_linea, fila en leer_fuente_csv)",
      prompt: "Recorre filas desde línea 2, normaliza IDs (.strip().upper()) y registra filas defectuosas sin cancelar las demás.",
      observe: "V05,abc (línea 7 de ventas) y V06,-50 (línea 6 de pagos) pasan a filas_invalidas; el resto se procesa.",
      commonError: "Dejar escapar ValueError al parsear int() deteniendo todo el archivo, o contar líneas desde 0.",
      hint: "Usa enumerate(lector, start=2) porque la línea 1 es el encabezado; separa las filas inválidas en su propia lista antes de comparar registros.",
      answerExplain: "Conservar las filas defectuosas en una lista aparte (filas_invalidas) evita contaminar los diccionarios que se van a conciliar.",
      snippet: "for num_linea, fila in enumerate(lector, start=2):\n    try:\n        monto = int(fila[idx_monto].strip())\n    except ValueError:\n        invalidas.append({'fuente': fuente, 'linea': num_linea, 'motivo': 'monto inválido', 'crudo': ','.join(fila)})\n        continue",
      expected: "Filas inválidas registradas con línea real y resto del archivo procesado.",
      aiPrompt: "Paso 2 (validación por fila). Consigna: separar filas inválidas con número de línea sin abortar. Esto obtuve: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "for n, fila in enumerate([['V01','1200'],['V05','abc'],['V06','-50']], start=2):\n    try:\n        m = int(fila[1])\n        if m < 0: raise ValueError('negativo')\n        print(n, 'VALIDA:', fila[0], m)\n    except ValueError:\n        print(n, 'INVALIDA:', fila)",
    },
    {
      id: "paso-3",
      title: "Paso 3 · Registra conflictos por ID",
      file: "main.py (bloque duplicados en leer_fuente_csv y conciliar_archivos)",
      prompt: "Registra cada línea donde aparece un ID válido. Si aparece más de una vez, repórtalo en duplicados y exclúyelo de ambos lados de la conciliación.",
      observe: "V04 (líneas 5 y 6 de ventas) aparece en duplicados y NO aparece en coincidencias, diferencias ni sin pago/venta.",
      commonError: "Quedarse con la última aparición de V04 (sobrescribiendo silenciosamente la primera) o excluirlo solo de un lado.",
      hint: "Calcula ids_ambiguos = {d['id'] for d in duplicados} y filtra ventas y pagos con ese conjunto antes de comparar.",
      answerExplain: "Excluir un ID ambiguo de la conciliación impide emitir falsos sobrantes o diferencias engañosas cuando el origen es contradictorio.",
      snippet: "ids_ambiguos = {d['id'] for d in duplicados}\nventas_limpias = {k: v for k, v in ventas.items() if k not in ids_ambiguos}\npagos_limpios = {k: v for k, v in pagos.items() if k not in ids_ambiguos}",
      expected: "duplicados = [{'fuente': 'ventas', 'id': 'V04', 'lineas': [5, 6]}]",
      aiPrompt: "Paso 3 (duplicados y exclusión). Consigna: reportar duplicados y excluir el ID ambiguo de la conciliación. Mi salida: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "lineas = {'V01': [2], 'V04': [5, 6]}\ndups = [{'id': k, 'lineas': v} for k, v in lineas.items() if len(v) > 1]\nprint('Duplicados:', dups)",
    },
    {
      id: "paso-4",
      title: "Paso 4 · Concilia con diccionarios",
      file: "main.py (función conciliar_archivos)",
      prompt: "Compara únicamente los diccionarios limpios (IDs válidos y no duplicados), calculando diferencia = pago - venta.",
      observe: "V01 (venta 1200, pago 1100) genera diferencia -100; V02 es coincidencia (500); V03 sin pago; P09 sin venta.",
      commonError: "Invertir el signo (venta - pago = +100) o mezclar filas inválidas dentro de los diccionarios.",
      hint: "Usa sorted(set(ventas_limpias) | set(pagos_limpios)) y diferencia = mp - mv (pago menos venta).",
      answerExplain: "Los registros que se comparan son solo los válidos únicos; un diccionario por ID hace la conciliación directa y O(n).",
      snippet: "if mp == mv:\n    coincidencias.append({'id': rid, 'monto': mv})\nelse:\n    diferencias.append({'id': rid, 'venta': mv, 'pago': mp, 'diferencia': mp - mv})",
      expected: "V01 -> diferencia: -100",
      aiPrompt: "Paso 4 (conciliación con diccionarios). Consigna: comparar solo válidos únicos y calcular pago menos venta. Mi salida: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "v, p = {'V01': 1200, 'V02': 500, 'V03': 800}, {'V01': 1100, 'V02': 500, 'P09': 700}\nfor k in sorted(set(v) | set(p)):\n    print(k, '->', (p[k] - v[k]) if k in v and k in p else ('sin pago' if k in v else 'sin venta'))",
    },
    {
      id: "paso-5",
      title: "Paso 5 · Produce un informe ordenado por criterio",
      file: "main.py (retorno de conciliar_archivos y formatear_informe)",
      prompt: "Ordena coincidencias, ventas_sin_pago, pagos_sin_venta y diferencias por ID; duplicados por (fuente, id); inválidas por (fuente, linea).",
      observe: "Reordenar las filas válidas en los CSV produce exactamente el mismo informe JSON.",
      commonError: "Depender del orden de aparición del archivo, causando resultados distintos al reordenar filas.",
      hint: "Ordena claves con sorted(...) antes de construir cada lista y usa ensure_ascii=False en json.dumps.",
      answerExplain: "Un informe determinista facilita auditar diferencias, comparar corridas y automatizar pruebas sin falsos negativos.",
      snippet: "duplicados = sorted(dup_v + dup_p, key=lambda d: (d['fuente'], d['id']))\nfilas_invalidas = sorted(inv_v + inv_p, key=lambda r: (r['fuente'], r['linea']))",
      expected: "Salidas idénticas ante cualquier permutación de filas válidas.",
      aiPrompt: "Paso 5 (informe ordenado y estable). Consigna: mantener resultados idénticos al reordenar filas válidas. Mi resultado: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "import json\na = sorted([('ventas',7),('pagos',6)])\nprint(json.dumps(a, ensure_ascii=False))",
    },
    {
      id: "paso-6",
      title: "Paso 6 · Ejecuta el flujo con ejemplo público y muestra sintética",
      file: "datos/ventas.csv, datos/pagos.csv, datos/eval_ventas.csv, datos/eval_pagos.csv",
      prompt: "Corre primero el caso público (comparándolo con informe_publico_esperado.json) y luego la muestra sintética de 20 registros.",
      observe: "Caso público exacto; muestra sintética: 15 coincidencias, 3 diferencias (S02=-100, S05=+150, S12=-50), 2 ventas sin pago, 2 pagos sin venta.",
      commonError: "No probar con archivos sin encabezado ni con muestras donde haya diferencias positivas y negativas.",
      hint: "Pulsa Verificar proyecto arriba para validar todos los criterios en carpetas temporales aisladas.",
      answerExplain: "Combinar un caso pequeño legible a mano con uno sintético de 20 filas detecta tanto errores de lógica como de ordenamiento.",
      snippet: "python main.py\npython -m unittest discover -s tests -v",
      expected: "Ran 6 tests — OK y 6/6 criterios aprobados en la página.",
      aiPrompt: "Paso 6 (pruebas pública y sintética). Consigna: validar caso público y muestra de 20 filas. Este es mi fallo: [PEGA AQUÍ]. Dame solo una pista.",
      tryCode: "from pathlib import Path\nprint('Filas eval_ventas:', len(Path('datos/eval_ventas.csv').read_text(encoding='utf-8').splitlines()) - 1)\nprint('Filas eval_pagos:', len(Path('datos/eval_pagos.csv').read_text(encoding='utf-8').splitlines()) - 1)",
    },
  ];

  const VFS_FIXTURES = {
    "datos/ventas.csv": "id,monto\nV01,1200\nV02,500\nV03,800\nV04,300\nV04,350\nV05,abc\n",
    "datos/pagos.csv": "id,monto\nV01,1100\nV02,500\nV04,300\nP09,700\nV06,-50\n",
    "datos/informe_publico_esperado.json": JSON.stringify({
      coincidencias: [{ id: "V02", monto: 500 }],
      ventas_sin_pago: [{ id: "V03", monto: 800 }],
      pagos_sin_venta: [{ id: "P09", monto: 700 }],
      diferencias: [{ id: "V01", venta: 1200, pago: 1100, diferencia: -100 }],
      duplicados: [{ fuente: "ventas", id: "V04", lineas: [5, 6] }],
      filas_invalidas: [
        { fuente: "pagos", linea: 6, motivo: "monto inválido", crudo: "V06,-50" },
        { fuente: "ventas", linea: 7, motivo: "monto inválido", crudo: "V05,abc" },
      ],
    }, null, 2),
    "datos/eval_ventas.csv": "id,monto\nS01,1000\nS02,2500\nS03,400\nS04,0\nS05,1500\nS06,900\nS07,3200\nS08,750\nS09,1800\nS10,600\nS11,4200\nS12,1100\nS13,500\nS14,2000\nS15,1300\nS16,950\nS17,2200\nS18,300\nS19,1600\nS20,1000\n",
    "datos/eval_pagos.csv": "id,monto\nS01,1000\nS02,2400\nS03,400\nS04,0\nS05,1650\nS06,900\nS07,3200\nS09,1800\nS10,600\nS11,4200\nS12,1050\nS13,500\nS14,2000\nS15,1300\nS16,950\nS17,2200\nS18,300\nS19,1600\nS21,850\nS22,400\n",
  };

  const TEST_GROUPS = [
    {
      id: "ejemplo-publico",
      label: "Ejemplo público (V01=-100, coincidencia, faltante, sobrante, duplicado, inválidas)",
      stepLink: "paso-4",
      inputDesc: "datos/ventas.csv y datos/pagos.csv",
      expectedDesc: "Coincide exactamente con datos/informe_publico_esperado.json (diferencia pago - venta = -100).",
      checkPy: `import json as _j\nfrom pathlib import Path as _P\n_esp = _j.loads(_P('datos/informe_publico_esperado.json').read_text(encoding='utf-8'))\n_obt = conciliar_archivos(_P('datos/ventas.csv'), _P('datos/pagos.csv'))\nassert _obt == _esp, f'Informe distinto: {_obt}'`,
    },
    {
      id: "duplicado-excluido",
      label: "Duplicado reportado y excluido de ambos lados (V04)",
      stepLink: "paso-3",
      inputDesc: "datos/ventas.csv con V04 repetido en líneas 5 y 6",
      expectedDesc: "V04 solo aparece en duplicados y NO en ninguna categoría de conciliación.",
      checkPy: `from pathlib import Path as _P\n_o = conciliar_archivos(_P('datos/ventas.csv'), _P('datos/pagos.csv'))\n_ids = {x['id'] for k in ('coincidencias','ventas_sin_pago','pagos_sin_venta','diferencias') for x in _o[k]}\nassert 'V04' not in _ids, _ids\nassert _o['duplicados'] == [{'fuente':'ventas','id':'V04','lineas':[5,6]}], _o['duplicados']`,
    },
    {
      id: "sin-encabezado",
      label: "Archivo sin encabezado o columnas faltantes lanza ValueError",
      stepLink: "paso-1",
      inputDesc: "Archivo vacío y archivo con encabezado 'codigo,valor'",
      expectedDesc: "Ambos lanzan ValueError explícito.",
      checkPy: `import tempfile as _tf\nfrom pathlib import Path as _P\nwith _tf.TemporaryDirectory() as _d:\n    _v,_p = _P(_d)/'v.csv', _P(_d)/'p.csv'\n    _v.write_text('', encoding='utf-8'); _p.write_text('id,monto\\nP1,100\\n', encoding='utf-8')\n    try:\n        conciliar_archivos(_v, _p); raise AssertionError('Debió fallar sin encabezado')\n    except ValueError: pass\n    _v.write_text('codigo,valor\\nV1,100\\n', encoding='utf-8')\n    try:\n        conciliar_archivos(_v, _p); raise AssertionError('Debió fallar sin id,monto')\n    except ValueError: pass`,
    },
    {
      id: "estabilidad-orden",
      label: "Resultados estables al reordenar entradas válidas",
      stepLink: "paso-5",
      inputDesc: "Dos permutaciones de A, B, C y D",
      expectedDesc: "Ambos informes son idénticos.",
      checkPy: `import tempfile as _tf\nfrom pathlib import Path as _P\nwith _tf.TemporaryDirectory() as _d:\n    v1,p1,v2,p2 = [_P(_d)/n for n in ('v1.csv','p1.csv','v2.csv','p2.csv')]\n    v1.write_text('id,monto\\nA,100\\nB,200\\nC,300\\n', encoding='utf-8')\n    p1.write_text('id,monto\\nA,100\\nB,250\\nD,50\\n', encoding='utf-8')\n    v2.write_text('id,monto\\nC,300\\nA,100\\nB,200\\n', encoding='utf-8')\n    p2.write_text('id,monto\\nD,50\\nB,250\\nA,100\\n', encoding='utf-8')\n    assert conciliar_archivos(v1, p1) == conciliar_archivos(v2, p2)`,
    },
    {
      id: "montos-invalidos-no-cancelan",
      label: "Montos inválidos se separan sin cancelar el resto",
      stepLink: "paso-2",
      inputDesc: "CSV con vacío, texto, negativo y fila válida",
      expectedDesc: "3 inválidas reportadas y la fila válida conciliada.",
      checkPy: `import tempfile as _tf\nfrom pathlib import Path as _P\nwith _tf.TemporaryDirectory() as _d:\n    v,p = _P(_d)/'v.csv', _P(_d)/'p.csv'\n    v.write_text('id,monto\\nOK,100\\nM1,\\nM2,abc\\nM3,-5\\n', encoding='utf-8')\n    p.write_text('id,monto\\nOK,100\\n', encoding='utf-8')\n    _r = conciliar_archivos(v, p)\n    assert _r['coincidencias'] == [{'id':'OK','monto':100}], _r\n    assert len(_r['filas_invalidas']) == 3, _r['filas_invalidas']`,
    },
    {
      id: "muestra-sintetica-20",
      label: "Muestra sintética de evaluación (20 filas por fuente)",
      stepLink: "paso-6",
      inputDesc: "datos/eval_ventas.csv y datos/eval_pagos.csv",
      expectedDesc: "15 coincidencias, 3 diferencias ([-100, 150, -50]), 2 sin pago, 2 sin venta.",
      checkPy: `from pathlib import Path as _P\n_r = conciliar_archivos(_P('datos/eval_ventas.csv'), _P('datos/eval_pagos.csv'))\nassert len(_r['coincidencias']) == 15, len(_r['coincidencias'])\nassert [d['id'] for d in _r['diferencias']] == ['S02','S05','S12'], _r['diferencias']\nassert [d['diferencia'] for d in _r['diferencias']] == [-100, 150, -50], _r['diferencias']\nassert [x['id'] for x in _r['ventas_sin_pago']] == ['S08','S20'], _r['ventas_sin_pago']\nassert [x['id'] for x in _r['pagos_sin_venta']] == ['S21','S22'], _r['pagos_sin_venta']`,
    },
  ];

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

  function renderProyectoConciliacionPagos(token) {
    const ctx = PyBook._ctx;
    const article = ctx?.els?.article;
    if (!article) return;
    loadCss("css/proyecto-guiado.css");
    ctx.currentChapterId = ROUTE_ID;
    ctx.expandedNodes?.add("course-python");
    ctx.expandedNodes?.add("track-proyectos");
    ctx.expandedNodes?.add("proy-intermedio");
    if (ctx.els.topbarTitle) ctx.els.topbarTitle.textContent = "Conciliación de pagos de un negocio";
    if (ctx.els.markCompleteBtn) ctx.els.markCompleteBtn.hidden = true;
    if (ctx.els.prevLink) ctx.els.prevLink.href = "#proy-ordenes-servicio";
    if (ctx.els.prevTitle) ctx.els.prevTitle.textContent = "Órdenes de servicio";
    if (ctx.els.nextLink) ctx.els.nextLink.href = "#mod-11";
    if (ctx.els.nextTitle) ctx.els.nextTitle.textContent = "Módulo 11";

    const state = loadState();
    const shell = el("div", { class: "proy-shell", "data-proyecto-id": ROUTE_ID });

    shell.appendChild(el("section", { class: "proy-hero" }, [
      el("span", { class: "proy-kicker", text: "Python → Proyectos guiados → Intermedio (archivos, excepciones, funciones y calidad de datos)" }),
      el("h1", { text: "Conciliación de pagos de un negocio" }),
      el("p", { text: "Recibe ventas.csv y pagos.csv con encabezado id,monto (pesos enteros no negativos). Emite coincidencias, ventas sin pago, pagos sin venta, diferencias (calculadas como pago - venta), duplicados (excluyendo el ID ambiguo de la conciliación) y filas inválidas (que no cancelan las demás). Ejemplo público: venta V01=1200 y pago V01=1100 generan una diferencia de -100." }),
      el("div", { class: "proy-meta" }, [
        el("span", { class: "proy-pill", text: "Ejemplo: V01 venta=1200, pago=1100 → -100" }),
        el("span", { class: "proy-pill", text: "Duplicado V04 excluido de ambos lados" }),
        el("span", { class: "proy-pill", text: "Solo biblioteca estándar" }),
      ]),
      el("div", { class: "proy-links" }, [
        el("a", { class: "proy-btn", href: "assets/proyectos/conciliacion-pagos.zip", download: "conciliacion-pagos.zip", text: "Descargar proyecto (.zip, 6.7 KB)" }),
        el("a", { class: "proy-btn", href: "#proy-cierre-caja", text: "Guía Python / VS Code (Proyecto 1)" }),
        el("a", { class: "proy-btn", href: "#m9-leccion-1", text: "M9 (archivos)" }),
        el("a", { class: "proy-btn", href: "#m10-leccion-1", text: "M10 (excepciones)" }),
        el("a", { class: "proy-btn", href: "#m11-leccion-1", text: "M11" }),
        el("a", { class: "proy-btn", href: "#m12-leccion-1", text: "M12" }),
      ]),
      el("p", { style: "margin:10px 0 0;font-size:0.86rem;", text: "En VS Code / IDE local: abre conciliacion-pagos/ y ejecuta python main.py o python -m unittest discover -s tests -v. Incluye datos/informe_publico_esperado.json y caso sintético de 20 filas." }),
    ]));

    const editor = el("textarea", {
      id: "proy-editor",
      class: "proy-editor",
      spellcheck: "false",
      "aria-label": "Editor de código Python del proyecto Conciliación de pagos",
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
        outStatus.textContent = "Verificando CSV, duplicados, estabilidad y muestra sintética...";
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
          outStatus.textContent = "Todos los criterios (6/6) pasaron en entorno aislado.";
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
      el("p", { style: "margin:0 0 10px;font-size:0.88rem;", text: "Sin shell, sin red y sin acceso a tu equipo. Fixtures virtuales restauradas entre verificaciones: datos/ventas.csv, datos/pagos.csv, datos/informe_publico_esperado.json y eval_*.csv (20 filas)." }),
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
        el("p", { style: "margin:8px 0 0;font-size:0.82rem;", text: "Nota: las pruebas del navegador verifican bordes sobre CSV virtuales y su contenido es accesible; no sustituyen una evaluación de alto impacto." }),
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
      placeholder: "Anota los casos probados y explica una decisión (ej. por qué excluyes ambos lados ante un ID duplicado o por qué mantienes filas_invalidas aparte).",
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
          el("p", { style: "margin:0;", text: "Alternativa con csv.DictReader y operaciones de conjuntos (&, -): ilustra cómo expresar la conciliación de forma declarativa una vez que entiendes la versión explícita por columna." }),
          el("pre", { class: "proy-pre", text: REFERENCE_SOLUTION }),
        ]),
      ]),
      el("h3", { style: "margin:16px 0 6px;font-size:1.05rem;", text: "Entregables del alumno (registro y decisión)" }),
      testLogInput,
      el("h3", { style: "margin:16px 0 6px;font-size:1.05rem;", text: "Variante final (cambio de regla de negocio)" }),
      el("p", { style: "margin:0 0 8px;", text: "Regla nueva: «Aceptar una tolerancia de ±50 pesos como coincidencia (en lugar de diferencia exacta 0), conservando el monto de la diferencia como observación». Predice primero qué pruebas dejarán de pasar (revisa S12=-50 en la muestra sintética) y agrega tu propia prueba antes de editar la solución." }),
      predInput,
    ]));

    article.textContent = "";
    article.appendChild(shell);
    PyBook.nav?.renderSidebar?.();
    if (token !== undefined) window.scrollTo({ top: 0, behavior: "auto" });
  }

  PyBook._renderProyectoConciliacionPagos = renderProyectoConciliacionPagos;
})();
