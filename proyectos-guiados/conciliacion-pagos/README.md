# Conciliación de pagos de un negocio (Intermedio)

Proyecto guiado en Python usando solo la biblioteca estándar (`csv`, `json`, `pathlib`, `tempfile`, `unittest`).

## Entorno local e instalación

Si aún no tienes Python 3.12+ o VS Code instalado, sigue la guía oficial del primer proyecto (**Cierre de caja de un restaurante** → Paso 1, ruta `#proy-cierre-caja` en LibroInteractivo, o descarga desde <https://www.python.org/downloads/> y <https://code.visualstudio.com/>).

Abre la carpeta `conciliacion-pagos/` como directorio de trabajo en VS Code y selecciona tu intérprete Python 3.12+ (`Ctrl+Shift+P` → **Python: Select Interpreter**).

## Contrato de entrada y salida

- Entradas: `ventas.csv` y `pagos.csv` en UTF-8 con encabezado obligatorio `id,monto` (montos enteros no negativos).
- Signo de la diferencia: **`pago - venta`** (ej.: venta `V01=1200`, pago `V01=1100` → diferencia **`-100`**).
- **Duplicados:** si un ID válido aparece más de una vez en una fuente, se reporta en `duplicados` con `{fuente, id, lineas}` y **se excluye ese ID ambiguo de todas las categorías de conciliación** (`coincidencias`, `ventas_sin_pago`, `pagos_sin_venta` y `diferencias`).
- **Filas inválidas:** se registran en `filas_invalidas` con `{fuente, linea, motivo, crudo}` y no cancelan el resto del archivo.
- **Archivo sin encabezado o columnas faltantes:** lanza `ValueError` explícito.

## Estructura (rutas relativas)

- `main.py`: implementación modular de lectura CSV, validación por línea, detección de duplicados, conciliación y formateo de informe.
- `solucion_referencia.py`: solución alternativa concisa con operaciones de conjuntos (`&`, `-`) y la misma salida ordenada.
- `datos/ventas.csv`, `datos/pagos.csv` e `datos/informe_publico_esperado.json`: caso público con ejemplo `V01` (`-100`), coincidencia, faltante, sobrante, duplicado y fila inválida.
- `datos/eval_ventas.csv`, `datos/eval_pagos.csv`: caso adicional de evaluación sintética (20 registros por fuente).
- `tests/test_conciliacion.py`: pruebas con `unittest` (diferencia con signo, duplicados, montos inválidos, sin encabezado, estabilidad por orden y muestra sintética).

## Comando de arranque y pruebas (desde `conciliacion-pagos/`)

```bash
python main.py
python -m unittest discover -s tests -v
```
