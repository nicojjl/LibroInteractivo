# Reservas de equipos con SQLite (Intermedio)

Proyecto guiado en Python usando solo la biblioteca estándar (`sqlite3`, `datetime`, `json`, `pathlib`, `tempfile`, `unittest`).

## Prerrequisitos y entorno local

- **Prerrequisito SQL básico en LibroInteractivo:** `#db-m02-l1` (*Esquema y restricciones*) y `#db-m03-l1` (*Consultas SELECT*).
- Si aún no tienes Python 3.12+ o VS Code instalado, sigue la guía oficial del primer proyecto (`#proy-cierre-caja` → Paso 1, o <https://www.python.org/downloads/> y <https://code.visualstudio.com/>).
- Abre `reservas-sqlite/` como directorio de trabajo en VS Code y selecciona tu intérprete Python 3.12+.

## Modelo mínimo (base local de juguete `reservas.db`)

- `equipos(id TEXT PRIMARY KEY, nombre TEXT NOT NULL)`
- `reservas(id INTEGER PRIMARY KEY AUTOINCREMENT, equipo_id TEXT NOT NULL, fecha TEXT NOT NULL, solicitante TEXT NOT NULL, FOREIGN KEY (equipo_id) REFERENCES equipos(id), UNIQUE (equipo_id, fecha))`
- **`PRAGMA foreign_keys = ON;`** debe activarse en **cada conexión**.

## Estructura (rutas relativas)

- `main.py`: conexión con FK activadas, inicialización de esquema, carga de equipos demo, listado de disponibilidad, reserva parametrizada y cancelación por ID.
- `solucion_referencia.py`: solución alternativa con context manager y transacciones explícitas.
- `datos/equipos_demo.json`: equipos ficticios de TI (`EQ01`, `EQ02`, `EQ03`).
- `tests/test_reservas.py`: pruebas con `unittest` que verifican **estado real de la base SQLite** además del mensaje devuelto.

## Comando de arranque y pruebas (desde `reservas-sqlite/`)

```bash
python main.py
python -m unittest discover -s tests -v
```
