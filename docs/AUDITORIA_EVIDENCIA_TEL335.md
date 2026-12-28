# Auditoría de desbordamientos en Aplicación web (Encargo 23)

Fecha: 2026-12-28 · Ancho móvil probado: `390×844` (Chromium real).

## 1. Resumen del barrido

- **Clases recorridas:** `56` (`tel335-m01-l1` … `tel335-m14-l4`)
- **Overflow de página (`PAGE_OV`):** **`0`**
- **Overflow dentro de tarjetas de evidencia (`CARD_OV` / `.tel335-io-card` / `.tel335-io-text`):** **`0`** (tras corregir `js/tel335-route.js` + `css/lecciones.css` en `0ae5130` y `7348fa1`).
- **Bloques de código independientes (`pre.code-block` fuera de `.tel335-io-card`) con scroll horizontal interno intencional:** **`10`** (`isIo: false`):
  - `tel335-m01-l2` (`567/332`), `tel335-m02-l2` (`457/332`), `tel335-m02-l3` (`744/332`), `tel335-m03-l2` (`488/332`), `tel335-m04-l1` (`496/332`), `tel335-m04-l3` (`614/332`), `tel335-m06-l3` (`535/332`), `tel335-m07-l2` (`583/332`), `tel335-m07-l3` (`386/332`), `tel335-m08-l4` (`423/332`).
  - Se conserva `overflow-x: auto` en esos bloques porque son **ejemplos reales de código/cabeceras/JSON/XML/CLI** donde mantener columnas e indentación facilita su lectura y copia fiel.

## 2. Causa raíz eliminada en «Evidencia simulada»

| Estado | Desktop (`1280×800`) | Móvil (`390×844`) |
| --- | --- | --- |
| Antes (`Enc. 20`) | Página sin overflow; tarjetas con `<pre>` en `white-space: pre`: `512/310` y `463/310` | Página sin overflow; tarjetas con `<pre>`: `512/264` y `463/264` |
| Después (`Enc. 21–22`) | Página sin overflow; tarjetas `.tel335-io-text`: `340/340` (`0` overflow) | Página sin overflow; tarjetas `.tel335-io-text`: `293/293` (`0` overflow) |

Capturas comparables (no versionadas): `test-results/opt-redesign/{before,after}/tel335-m01-l2-evidence-{desktop,mobile}.png`.
