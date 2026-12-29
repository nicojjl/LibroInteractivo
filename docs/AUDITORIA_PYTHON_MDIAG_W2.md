# Auditoría del diagnóstico inicial (`mdiag`) y modelo de objetos (`M1-L2`)

- **SHA de partida:** `0a82ec6` (`main`)
- **Fuentes editadas:** `content/mdiag/mdiag-inicial.html`, `js/widgets/core.js`, `content/mod-1/m1-leccion-2.html`
- **Derivados regenerados:** `data/mod1_part1.js`, `data/mdiag.js`, `data/manifest.js`, `data/search-index.json`, `index.html`, `sw.js`, `lecciones/`

## 1. Verificación de las 16 preguntas contra la lección real

| Pregunta | Concepto evaluado | Enlace anterior | Enlace corregido | Estado |
| --- | --- | --- | --- | --- |
| P1 | `print(2 + 3 * 4)` (precedencia) | `#m1-leccion-2` (Variables) | `#m1-leccion-4` (Números) | Corregido |
| P2 | `int('12.5')` (`ValueError`) | `#m2-leccion-1` (Listas) | `#m1-leccion-4` (Números) | Corregido |
| P3 | `nums[-1]` (índice negativo) | `#m3-leccion-1` (Bucle `for`) | `#m2-leccion-1` (Listas) | Corregido |
| P4 | `if/elif` vs múltiples `if` | `#m4-leccion-1` (Ejemplo simple) | `#m4-leccion-3` (Sentencias `if`) | Corregido |
| P5 | `d.get('clave', valor_defecto)` | `#m5-leccion-1` | `#m5-leccion-1` | Confirmado |
| P6 | `break` en `while` | `#m6-leccion-2` | `#m6-leccion-2` | Confirmado |
| P7 | Función sin `return` → `None` | `#m7-leccion-1` (Definir) | `#m7-leccion-3` (Valores de retorno) | Corregido |
| P8 | `super().__init__(...)` | `#m8-leccion-3` | `#m8-leccion-3` | Confirmado |
| P9 | `with open(...) as f:` | `#m9-leccion-1` | `#m9-leccion-1` | Confirmado |
| P10 | `self.assertEqual(a, b)` | `#m10-leccion-1` | `#m10-leccion-1` | Confirmado |
| P11 | `[x * 2 for x in range(3)]` | `#m11-leccion-2` | `#m11-leccion-2` | Confirmado |
| P12 | `yield` (generadores) | `#m12-leccion-3` (Decoradores) | `#m12-leccion-4` (Generadores) | Corregido |
| P13 | `@dataclass` | `#m13-leccion-4` | `#m13-leccion-4` | Confirmado |
| P14 | `Decimal` vs `float` | `#mdatos-leccion-1` / `#m14-leccion-4` *(sin Decimal)* | `#m1-leccion-4` / `#mdatos-leccion-1` | Corregido |
| P15 | `dict` O(1) vs `list` O(n) | `#m16-leccion-2` | `#m16-leccion-1` / `#m16-leccion-2` | Ampliado |
| P16 | `(?P<monto>\d+)` | `#m17-leccion-3` (Proyecto) | `#m17-l4` (Regex II: grupos) | Corregido |

## 2. Recomendador por bloques (reemplaza regla `5–9 → M7/M8`)

`#mdiag-quiz` ahora incluye botón **Comprobar diagnóstico** y `data-diagnostic-mode="blocks"` en `js/widgets/core.js` (fuera del presupuesto `núcleo JS`). En lugar de usar el puntaje total, localiza el **primer bloque con brecha** y enlaza a sus lecciones:

| Perfil probado en Chromium | Puntaje | Primera brecha recomendada |
| --- | ---: | --- |
| Todo erróneo | `0/16` | Bloque 1 · Fundamentos (`#m1-leccion-4`) |
| Solo avanzadas (P12–P16) | `5/16` | Bloque 1 · Fundamentos (`#m1-leccion-4`) |
| Solo base (P1–P5) | `5/16` | Bloque 2 · Control y colecciones (`#m6-leccion-2`) |
| Falla P2 y P16 | `14/16` | Bloque 1 · Fundamentos (`#m1-leccion-4`) |
| Todo correcto | `16/16` | Ruta avanzada (`#m16-leccion-1`, M17–M18 o Portafolio) |

Además, se verificó en Chromium la navegación real desde la recomendación al pulsar `#m1-leccion-4`.

## 3. Contraste del modelo de objetos en `M1-L2`

Se incorporó una tabla comparativa y el playground `contraste_reasignacion_vs_mutacion.py` (fusionado para respetar el rango de 3–4 playgrounds de `v2-playgrounds`), diferenciando **creación**, **alias**, **reasignación** y **mutación**.

Salida ejecutada en Python 3.12.10:

```text
Reasignación (int): mismo_id_inicial=True, mismo_id_final=False, a=2000, b=1000
Mutación (list): mismo_id=True, xs=[10, 20, 30], ys=[10, 20, 30]
Reasignar alias (list): mismo_id_xs_zs=False, xs=[10, 20, 30], zs=[99]
```
