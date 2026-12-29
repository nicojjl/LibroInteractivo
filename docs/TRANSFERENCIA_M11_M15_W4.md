# Transferencia y dificultad alta (M11 y M15)

- **SHA de partida:** `d8b1287` (`main`)
- **Archivos:** `data/python-transfer.json`, `content/mod-11/m11-resumen.html`, `content/mod-15/m15-resumen.html`

## 1. M11 · Bodega comunitaria (`tr-m11-bodega`)

- **Piezas integradas:** listas (`M2-L1`), diccionarios (`M5-L1`), funciones (`M7-L1`), archivos (`M9-L1`), `set`/comprensiones (`M11-L2`), `match/case` (`M11-L4`).
- **Decisión de estrategia:** mantener un `dict` en una sola pasada `O(n)` frente a re-escanear listas `O(n²)`.
- **Variante de supuesto:** eventos fuera de orden con `event_id` duplicado → exige deduplicar con `set` y ordenar por `(ts, event_id)` antes de aplicar `SET`/`OUT`.
- **Solución alternativa verificada:** `if/elif` explícito sin `match/case` == referencia (`ref == alt`).
- **Casos borde y costo (Python 3.12.10):**
  - Vacío → `({}, [])`; `OUT` exacto a cero → `{'A': 0}`.
  - Base: `({'SKU-1': 6, 'SKU-2': 5}, [(3, 'SKU-1', 'STOCK_INSUFICIENTE'), (6, 'BAD,LINE', 'FORMATO_INVALIDO'), (7, 'IN,SKU-2,0', 'FORMATO_INVALIDO')])`.
  - Variante: `({'SKU-1': 2}, [])`.
  - **Costo:** `20 000` eventos / `200` SKUs en **`13.0 ms`**.

## 2. M15 · Auditoría de logs (`tr-m15-logs`)

- **Piezas integradas:** diccionarios (`M5-L1`), retorno puro (`M7-L3`), excepciones específicas (`M9-L3`), `pathlib`/`csv` (`M14-L5`), depuración (`M15-L2`), `pytest` (`M15-L5`).
- **Decisión de estrategia:** desacoplar lectura UTF-8 del parseo puro (`io.StringIO`) y contabilizar líneas corruptas en vez de abortar el lote.
- **Variante de supuesto:** reintentos por `(servicio, req_id)` → exige retener el evento de mayor `ts` en un `dict` antes de promediar latencia y contar errores.
- **Solución alternativa verificada:** `csv.reader(..., delimiter='|')` + `try/except ValueError` == parser manual (`ref == alt`).
- **Casos borde y costo (Python 3.12.10):**
  - Solo comentarios `#` → `({}, 0)`.
  - Base: `({'auth': {'total': 2, 'error': 1, 'lat_prom': 80.0}, 'pagos': {'total': 1, 'error': 0, 'lat_prom': 80.0}}, 2)`.
  - Variante: `({'auth': {'total': 1, 'error': 0, 'lat_prom': 40.0}, 'pagos': {'total': 1, 'error': 0, 'lat_prom': 80.0}}, 2)`.
  - **Costo:** `20 000` logs con deduplicación en **`24.3 ms`**.
