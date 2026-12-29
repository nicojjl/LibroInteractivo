# Auditoría de feedback y `data-misconception` (Python · M1–M18)

- **SHA de partida:** `f9f7736` (`main`)
- **Fuentes editadas:** `content/mod-1/m1-resumen.html` … `content/mod-18/m18-resumen.html`, 9 archivos de lección/proyecto con etiquetas mal asignadas, `js/backup.js`
- **Derivados regenerados:** `data/mod*_part*.js`, `data/search-index.json`, `data/manifest.js`, `index.html`, `sw.js`, `lecciones/` (nunca editados a mano)

## 1. Hallazgos confirmados

1. **Feedback de plantilla en los 18 resúmenes (`m1-resumen.html` … `m18-resumen.html`):**
   - 180 preguntas (10 por módulo): **360 opciones incorrectas** usaban `"Incorrecto: «X» no responde a lo planteado en «…». La respuesta correcta se apoya en «Y» (revisa el Módulo N)."` y **180 opciones correctas** usaban `"¡Correcto! «Y» es la respuesta exacta para: …"`.
   - Total reemplazado: **540 strings de plantilla** → **0 restantes** en todo `content/`.
2. **Mal etiquetado masivo de `data-misconception`:**
   - En `M1–M10` (resúmenes), **149** opciones incorrectas tenían `division-entera-vs-flotante` como valor por defecto (incluyendo PEP 8, `unittest`, funciones `def` y diccionarios).
   - En `M11–M18` (resúmenes), **160/160** opciones incorrectas no tenían `data-misconception`.
   - Fuera de los resúmenes, se corrigieron **15** etiquetas erróneas en `m1-leccion-3`, `m3-leccion-3`, `m6-proyecto-2`, `m7-leccion-6` (incluyendo `uso-de-diccionarios-y-claves` en `int("hola")`), `m8-leccion-6`, `m9-leccion-3`, `m9-leccion-4` y `m10-leccion-1`/`m10-leccion-2` (`poo-clase-vs-instancia` en `self.assertIn`).
3. **Bug real de navegación en `js/backup.js`:**
   - `js/app/render.js` llama `PyBook.backup.recordMisconception(misc, feedback, activeChapter)` pasando IDs sin prefijo (ej. `"m10-resumen"`).
   - `resolveChapterHashForItem("m10-resumen")` solo aceptaba prefijos `ej:` y `quiz:`, por lo que **todos** los enlaces «Repasar en …» dentro del modal de Leitner caían en `#portada`.
   - Corrección: se agregó `MISCONCEPTION_TARGETS` (mapa canónico de 32 etiquetas → lección real) y resolución de IDs planos en `resolveChapterHashForItem`.
4. **Bug real de arranque en `#m10-resumen` (y `mod2–mod14`) detectado en Chromium:**
   - `js/widgets/mod2,3,5,6,7,8,9,10,11,12,13,14.js` desestructuraban `const { getSolvedSet } = PyBook;` antes de cargar `js/judge.js`, lanzando `TypeError: getSolvedSet is not a function` y abortando `initQuiz()`.
   - Corrección: guardia `const getSolvedSet = () => (typeof PyBook.getSolvedSet === "function" ? PyBook.getSolvedSet() : new Set());` alineada con `mod15–mod18`.
   - Verificado en Chromium: `#m10-resumen` renderiza los 13 `<fieldset>`, al fallar `m10q1=a` muestra el feedback concreto + `· Patrón: pruebas y depuracion`, guarda `pruebas-y-depuracion`, y el enlace del modal Leitner navega a `#m10-leccion-1` («Lección 1. Probar una función»).

## 2. Antes y después por módulo (resúmenes M1–M18)

| Módulo | Plantillas antes (W/R) | Plantillas después | Sin `data-misconception` antes | Después | `division-entera-vs-flotante` antes | Después |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| M1 | 20 / 10 | 0 / 0 | 0 | 0 | 12 | 3 |
| M2 | 20 / 10 | 0 / 0 | 0 | 0 | 14 | 2 |
| M3 | 20 / 10 | 0 / 0 | 0 | 0 | 10 | 0 |
| M4 | 20 / 10 | 0 / 0 | 0 | 0 | 13 | 0 |
| M5 | 20 / 10 | 0 / 0 | 0 | 0 | 17 | 0 |
| M6 | 20 / 10 | 0 / 0 | 0 | 0 | 11 | 2 |
| M7 | 20 / 10 | 0 / 0 | 0 | 0 | 15 | 0 |
| M8 | 20 / 10 | 0 / 0 | 0 | 0 | 19 | 0 |
| M9 | 20 / 10 | 0 / 0 | 0 | 0 | 20 | 0 |
| M10 | 20 / 10 | 0 / 0 | 0 | 0 | 18 | 0 |
| M11 | 20 / 10 | 0 / 0 | 20 | 0 | 0 | 0 |
| M12 | 20 / 10 | 0 / 0 | 20 | 0 | 0 | 0 |
| M13 | 20 / 10 | 0 / 0 | 20 | 0 | 0 | 0 |
| M14 | 20 / 10 | 0 / 0 | 20 | 0 | 0 | 0 |
| M15 | 20 / 10 | 0 / 0 | 20 | 0 | 0 | 0 |
| M16 | 20 / 10 | 0 / 0 | 20 | 0 | 0 | 0 |
| M17 | 20 / 10 | 0 / 0 | 20 | 0 | 0 | 0 |
| M18 | 20 / 10 | 0 / 0 | 20 | 0 | 0 | 0 |
| **Total** | **360 / 180** | **0 / 0** | **160** | **0** | **149** | **7** |

Cada una de las 360 opciones incorrectas ahora explica: (1) qué supuesto la vuelve atractiva, (2) qué regla de Python aplica y (3) qué salida o error mínimo la refuta.

## 3. Inventario de etiquetas `data-misconception` (32 en uso, 0 sin correspondencia)

| Etiqueta | Ocurrencias en `content/` | Lección destino (`MISCONCEPTION_TARGETS`) |
| --- | ---: | --- |
| `confundir-tipo-str-y-numero` | 52 | `m1-leccion-4` |
| `lectura-y-escritura-de-archivos` | 49 | `m9-leccion-1` |
| `uso-de-diccionarios-y-claves` | 45 | `m5-leccion-1` |
| `poo-clase-vs-instancia` | 44 | `m8-leccion-1` |
| `metodos-de-listas-in-place` | 43 | `m2-leccion-2` |
| `control-de-flujo-en-bucles` | 42 | `m6-leccion-2` |
| `sintaxis-antes-de-ejecucion` | 41 | `m1-leccion-1` |
| `pruebas-y-depuracion` | 39 | `m10-leccion-1` |
| `indice-base-uno-o-limite-exclusivo` | 26 | `m2-leccion-1` |
| `manejo-de-excepciones` | 26 | `m9-leccion-3` |
| `ejecucion-y-errores-basicos` | 25 | `m1-leccion-1` |
| `importacion-y-entorno` | 25 | `m7-leccion-6` |
| `ignorar-inmutabilidad` | 25 | `m3-leccion-5` |
| `logica-condicional` | 21 | `m4-leccion-3` |
| `pep8-y-legibilidad` *(nueva)* | 20 | `m8-leccion-6` |
| `regex-y-codificacion` *(nueva)* | 20 | `m17-leccion-2` |
| `complejidad-y-algoritmos` *(nueva)* | 18 | `m16-leccion-1` |
| `confundir-retorno-y-print` | 17 | `m7-leccion-2` |
| `evaluacion-booleana-y-cortocircuito` | 17 | `m4-leccion-2` |
| `uso-de-funciones-y-retorno` | 17 | `m7-leccion-1` |
| `propiedades-de-conjuntos` | 16 | `m11-leccion-2` |
| `concurrencia-y-perfilado` *(nueva)* | 15 | `m18-leccion-1` |
| `alias-o-referencia-compartida` | 15 | `m1-leccion-2` |
| `alcance-local-vs-global` | 14 | `m12-leccion-2` |
| `confundir-asignacion-y-comparacion` | 14 | `m4-leccion-1` |
| `generadores-y-decoradores` *(nueva)* | 11 | `m12-leccion-3` |
| `division-entera-vs-flotante` | 10 | `m1-leccion-4` |
| `tipos-y-expresiones` | 7 | `m1-leccion-4` |
| `argumento-por-defecto-mutable` | 4 | `m7-leccion-2` |
| `mutar-lista-en-iteracion` | 3 | `m3-leccion-2` |
| `colecciones-e-indices` | 3 | `m2-leccion-1` |
| `manejo-de-excepciones-y-modulos` | 2 | `m9-leccion-3` |

*Etiquetas sin correspondencia en `MISCONCEPTION_TARGETS`:* **0** (las 32 etiquetas apuntan a lecciones existentes en `content/`).

## 4. Muestra de refutaciones ejecutadas en Python 3.12.10

```text
1_usuario syntax                       => SyntaxError: invalid decimal literal (<x>, line 1)
nombre usuario syntax                  => SyntaxError: invalid syntax (<x>, line 1)
'ada lovelace'.title()                 => 'Ada Lovelace'
'  hi  '.lstrip()                      => 'hi  '
'  hi  '.rstrip()                      => '  hi'
3 ** 2 vs 3 * 2                        => (9, 6)
'edad: ' // 20                         => TypeError: unsupported operand type(s) for //: 'str' and 'int'
xs.remove(1) solo primera              => [2, 1]
r = xs.sort()                          => ([1, 3], None)
a.reverse() no ordena                  => ['c', 'a', 'b']
type((3)) vs type((3,))                => ('int', 'tuple')
d.get conserva clave                   => (5, {'puntos': 5})
d.copy() es superficial                => [1, 2]
17 % 5 vs 17 // 5 vs 17 / 5            => (2, 3, 3.4)
'5' + '3'                              => '53'
int('veinte')                          => ValueError: invalid literal for int() with base 10: 'veinte'
dict + dict                            => TypeError: unsupported operand type(s) for +: 'dict' and 'dict'
dict | dict                            => {'a': 1, 'b': 2}
next(iter([]))                         => StopIteration:
json.dumps('ñ', indent=2)              => '"\\u00f1"'
json.dumps('ñ', ensure_ascii=False)    => '"ñ"'
'hola'.decode()                        => AttributeError: 'str' object has no attribute 'decode'
re.search vs fullmatch                 => ('123', None)
int & None                             => TypeError: unsupported operand type(s) for &: 'type' and 'NoneType'
const=True dataclass                   => TypeError: dataclass() got an unexpected keyword argument 'const'
```
