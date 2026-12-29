# Piloto de certámenes en papel (M1, M2 y M7)

- **SHA de partida:** `6892ed6` (`main`)
- **Archivos:** `data/certamenes/m1.js`, `data/certamenes/m2.js`, `data/certamenes/m7.js`, `js/certamen-access.js`

## 1. Adaptación de esquema (100 % retrocompatible)

El esquema productivo validado por `tools/validate-certamenes.mjs` exige `moduleId`, `titulo`, `duracion: 90`, `problemas` (exactamente 2 problemas) y `revisiones`. Para no romper intentos previos, `test:certamenes` ni las rutas actuales:

- Se **conservan intactos** `problemas`, `revision`, `revisiones` y `testsOcultos` en `m1.js`, `m2.js` y `m7.js`.
- Se añade la propiedad opcional de primer nivel **`examenPapel`** (`version: 1`, `duracionMin: 60`, `puntajeTotal: 100`, `formas: { A, B }`).
- En `js/certamen-access.js` (fuera del presupuesto `núcleo JS`), `renderPreparation()` despliega la sección **Piloto en papel (Forma A y B)** con pautas plegables por pasos, crédito parcial y salidas ejecutadas.
- Los problemas de desarrollo del piloto sustituyen cadenas artificiales (`total = "27"` o lectura de múltiples líneas por `input()`) por **contratos simples** (enteros, listas y tuplas directas, funciones reutilizables con `return`).

## 2. Estructura comparable Forma A / Forma B (100 pts cada una)

| Consigna | Tipo | Puntaje | M1 (A / B) | M2 (A / B) | M7 (A / B) |
| --- | --- | ---: | --- | --- | --- |
| 1 | Seguimiento manual | 20 | `//` y `%` + reasignación | `pop`/`insert`/`append` | Función con default (`tarifa` / `envio`) |
| 2 | Completar código | 20 | `int()` + `:.2f` | `sorted()` + rebanado `:2` | Parámetro por defecto + `return` |
| 3 | Explicar y corregir error | 20 | `TypeError` (`str + int`) / `ValueError` (`int("6.5")`) | `IndexError` / `.sort() -> None` | `print` vs `return` / lista mutable por defecto `[]` |
| 4 | Desarrollo con contrato simple | 40 | Sobres de folios / Cajas de botellas | Fila de atención / Cola de despacho | `cobrar()` / `valor_cuota()` |

## 3. Respuestas verificadas en Python 3.12.10

| Módulo / Forma | Traza | Completar | Error → Corregido | Desarrollo (normal / borde) |
| --- | --- | --- | --- | --- |
| M1 · A | `6 3 8` | `Total: $3750.00` | `TypeError` → `Pago: 2000` | `SOBRES: 5 \| SUELTOS: 7 / COSTO: 2250` · borde `0 \| 0 / 1000` |
| M1 · B | `5 5 15` | `Pagar: $3920.00` | `ValueError` → `6` *(redondeo bancario)* | `CAJAS: 4 \| SUELTAS: 5 / COSTO: 3100` · borde `0 \| 5 / 1500` |
| M2 · A | `leche pan 4` | `[70, 60] 60` | `IndexError` → `b` | `ATENCION: ana mar sol / COLA: ana sol mar eva` · borde `dos uno / uno dos` |
| M2 · B | `C D 4` | `[12, 15] 18` | `res=None, xs=[1, 2, 3]` → `[1, 2, 3] [3, 1, 2]` | `DESPACHO: p1 p9 / ORDEN: p9 p1 p3` · borde `x z / z x` |
| M7 · A | `1000 1700 2700` | `9000 8000` | `imprime=7, retorna=None` → `14` | `MONTOS: [90, 50] / TOTAL: 140` · borde `[0, 100] / 100` |
| M7 · B | `1500 2700 4200` | `11900 11000` | `r1=['a', 'b'], r2=['a', 'b']` → `['a'] ['b']` | `MONTOS: [68, 35] / TOTAL: 103` · borde `[0, 80] / 80` |
