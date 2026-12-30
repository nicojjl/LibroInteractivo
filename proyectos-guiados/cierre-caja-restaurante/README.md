# Cierre de caja de un restaurante (Básico · M0–M3 + extensión M4)

Proyecto guiado en Python usando solo la biblioteca estándar.

## Instalación de Python y VS Code (guía oficial)

1. **Python 3.12+:** descarga desde <https://www.python.org/downloads/>. En Windows marca **«Add python.exe to PATH»**. Verifica con `python --version` (o `python3 --version` en macOS/Linux).
2. **VS Code:** descarga desde <https://code.visualstudio.com/> e instala la extensión oficial **Python** de Microsoft.
3. **Abrir el proyecto:** en VS Code elige **File → Open Folder…** y selecciona la carpeta `cierre-caja-restaurante/` (tu directorio de trabajo).
4. **Elegir intérprete:** abre `main.py`, pulsa `Ctrl+Shift+P` (`Cmd+Shift+P` en macOS), busca **Python: Select Interpreter** y selecciona tu Python 3.12+.
5. **Ejecutar el archivo:** usa `python main.py` desde la terminal integrada ubicada en `cierre-caja-restaurante/`.

## Estructura (rutas relativas)

- `main.py`: archivo inicial con el bloque editable `VENTAS_DEMO` y funciones a completar.
- `solucion_referencia.py`: solución oficial de referencia (stdlib).
- `datos/ventas_demo.json`: fixture ficticio de ventas en pesos enteros.
- `tests/test_cierre_caja.py`: pruebas con `unittest` (base, bordes y extensión de descuento M4).

## Comando de arranque y pruebas (desde `cierre-caja-restaurante/`)

```bash
python main.py
python -m unittest discover -s tests -v
```
