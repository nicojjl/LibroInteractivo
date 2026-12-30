# Inventario de una tienda (Básico · M4–M6)

Proyecto guiado en Python usando solo la biblioteca estándar y sin exigir `try/except`.

## Entorno local e instalación

Si aún no tienes Python 3.12+ o VS Code instalado, sigue la guía oficial del primer proyecto (**Cierre de caja de un restaurante** → Paso 1, ruta `#proy-cierre-caja` en LibroInteractivo, o descarga directamente desde <https://www.python.org/downloads/> y <https://code.visualstudio.com/>).

Abre la carpeta `inventario-tienda/` como directorio de trabajo en VS Code y selecciona tu intérprete Python 3.12+ (`Ctrl+Shift+P` → **Python: Select Interpreter**).

## Estructura (rutas relativas)

- `main.py`: archivo inicial con el menú interactivo (`1` Consultar, `2` Ingresar, `3` Vender, `4` Salir) y funciones de validación separadas de la mutación.
- `solucion_referencia.py`: solución oficial alternativa que cumple el mismo contrato.
- `datos/inventario_demo.json`: estado inicial ficticio (`TAZA=5`, `VASO=0`) y secuencia pública de prueba.
- `tests/test_inventario.py`: suite `unittest` que ejecuta sesiones completas desde el menú (todas terminan con `4` y tienen `timeout`).

## Contrato del menú (sin adornos obligatorios)

- `1`: consultar stock por SKU.
- `2`: ingresar cantidad entera positiva a un SKU existente.
- `3`: vender cantidad entera positiva si hay stock suficiente (`cantidad <= stock_actual`).
- `4`: salir limpiamente del programa.
- Los SKUs se normalizan a mayúsculas sin espacios exteriores (`"  taza "` → `"TAZA"`).

## Comando de arranque y pruebas (desde `inventario-tienda/`)

```bash
python main.py
python -m unittest discover -s tests -v
```
