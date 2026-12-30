# Registro de órdenes de servicio técnico (Básico alto · M7–M10)

Proyecto guiado en Python usando solo la biblioteca estándar (`dataclasses`, `json`, `pathlib`, `tempfile`, `unittest`).

## Entorno local e instalación

Si aún no tienes Python 3.12+ o VS Code instalado, sigue la guía oficial del primer proyecto (**Cierre de caja de un restaurante** → Paso 1, ruta `#proy-cierre-caja` en LibroInteractivo, o descarga desde <https://www.python.org/downloads/> y <https://code.visualstudio.com/>).

Abre la carpeta `ordenes-servicio/` como directorio de trabajo en VS Code y selecciona tu intérprete Python 3.12+ (`Ctrl+Shift+P` → **Python: Select Interpreter**).

## Formato de intercambio (JSON UTF-8)

El archivo persiste una **lista JSON UTF-8** de objetos con los tres campos de cada `Orden`:

```json
[
  { "id": "O01", "equipo": "Router", "estado": "pendiente" },
  { "id": "O02", "equipo": "Estación de soldadura", "estado": "cerrada" }
]
```

## Estructura (rutas relativas)

- `main.py`: clase `Orden`, funciones `registrar_orden`, `cerrar_orden`, `buscar_orden`, `cargar_ordenes` y `guardar_ordenes` usando ruta relativa (`ordenes.json` por defecto).
- `solucion_referencia.py`: solución alternativa con `@dataclass` y escritura con `encoding="utf-8"` / `ensure_ascii=False`.
- `datos/ordenes_tildes.json`: fixture UTF-8 válido con tildes (`Estación de soldadura`, `Cámara térmica`).
- `datos/ordenes_danadas.json`: fixture con JSON inválido para comprobar que no se sobrescribe.
- `tests/test_ordenes.py`: pruebas con `unittest` (incluye dos pruebas con `tempfile.TemporaryDirectory()`).

## Comando de arranque y pruebas (desde `ordenes-servicio/`)

```bash
python main.py
python -m unittest discover -s tests -v
```
