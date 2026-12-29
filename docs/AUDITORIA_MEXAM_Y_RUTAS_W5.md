# Exámenes acumulativos (`mexam`) y separación de rutas (`mdb` vs. `Bases de datos`)

- **SHA de partida:** `0f27d2d` (`main`)
- **Archivos:** `content/mexam/mexam-{fundamentos,programador,profesional,algoritmico,experto}.html`, `content/mdb/mdb-leccion-1.html`, `content/mdb/mdb-resumen.html`

## 1. Mapa de cobertura por examen y correspondencia con el primer playground

| Examen | Prerrequisitos explícitos | Traza + restricción concreta | Playground 1 coincide | Salida original → corregida (Python 3.12.10) |
| --- | --- | --- | :---: | --- |
| `mexam-fundamentos` | M1–M7 | Alias `b = a` vs copia sin `copy` | Sí (`mexam-fundamentos_borrador_1.py`) | `[1, 2, 3] [1, 2, 3, 4]` → `[1, 2] [1, 2, 3] [1, 2, 4]` |
| `mexam-programador` | M7, M8–M12 | Default mutable `acc=[]` sin globales | Sí (`mexam-programador_borrador_1.py`) | `[1, 2] [1, 2]` → `[1] [2]` |
| `mexam-profesional` | M12-L4, M13–M15 | Generador agotado sin evaluar dos veces | Sí (`mexam-profesional_borrador_1.py`) | `5 0` → `5 5` |
| `mexam-algoritmico` | M7, M12, M16 | `fib(5)` en `O(n)` tiempo / `O(1)` espacio sin recursión | Sí (`mexam-algoritmico_borrador_1.py`) | `5 15` → `5` (`fib_iter(10) == 55`) |
| `mexam-experto` | M12-L2, M17–M18 | *Late binding* sin clases ni `functools` | Sí (`mexam-experto_borrador_1.py`) | `[2, 2, 2]` → `[0, 1, 2]` |

## 2. Aparición de funciones (`def`) frente a prerrequisitos reales

- `mexam-fundamentos` evalúa **M1–M7** (incluyendo M7, donde se enseñan `def` y valores por defecto en `M7-L1`–`M7-L2`); su pregunta 7 (`def f(items=[]):`) y `mexam-programador` (`def agregar`) **no** presentan brecha de prerrequisitos.
- Se sustituyeron los 5 placeholders genéricos `Prerrequisito: Bloque correspondiente` por enlaces exactos a los módulos requeridos.
- Se reemplazó el párrafo genérico repetido (*"Al resolver los ejercicios del examen, tómate un minuto..."*, que además contenía un punto intruso) por una lista específica de verificación por examen.

## 3. Separación de rutas introductorias frente al curso completo de Bases de datos

- **`mdb` (5 lecciones + Mini Banco v7):** ruta introductoria de `sqlite3` desde Python (enfocada en persistencia de Mini Banco v7).
- **`#db-bienvenida` (Bases de datos y diseño de datos):** curso completo independiente (modelado ER, normalización, transacciones avanzadas y laboratorio SQLite dedicado).
- Se agregaron avisos y enlaces directos desde `content/mdb/mdb-leccion-1.html` y `content/mdb/mdb-resumen.html` hacia `#db-bienvenida` sin duplicar contenido.
