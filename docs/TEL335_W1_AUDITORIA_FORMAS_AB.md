# Aplicación web (TEL335) · W1: Auditoría de las formas A/B

**Base:** `be0b571` (`main`). **Archivo modificado:** [evaluaciones.json](file:///d:/----/opt-auditoria-0f1b6c6/tel335/data/evaluaciones.json).

Se revisaron los **112 ítems de opción múltiple** de los 14 certámenes (28 formas: `M01-A`..`M14-B`), preservando todos los IDs, enunciados, puntajes (`40 MC + 60 desarrollo`), claves (`ok`) y nombres públicos del curso.

## 1. Hallazgo crítico corregido

- **`M13-A · m13a-q1` (`barber.example`):** El enunciado preguntaba por el *margen de contribución unitario* (`$12.000 − $3.000 − $12.000 = -$3.000`), y su retroalimentación (`fb`) coincidía con ese cálculo, pero los textos visibles de `a/b/c` correspondían por error a otra pregunta (landing page, versión de Node.js y cantidad de archivos). Se restauraron las tres alternativas numéricas coherentes con el `caseBrief` y `fb`:
  - `a*`: `-$3.000/cliente ($12.000 − $3.000 − $12.000).`
  - `b`: `+$9.000/cliente ($12.000 − $3.000 de infra).`
  - `c`: `+$12.000/cliente (ingreso bruto mensual).`

## 2. Sustitución de distractores descartables

En la lectura ciega de las 28 formas se detectaron distractores fuera de dominio o absurdamente descartables sin estudiar el módulo (por ejemplo: «DNS» o «CSS Grid» en preguntas de JSON/SQL, «Git impide pasar de 100 commits», «Android funciona nativamente en iOS», «popularidad en redes sociales», «mostrar solo el logo del servicio», o «ninguna/ninguno» en `m10b-q4` y `m13b-q3`).

- **Ítems actualizados:** **88 / 112** (**194 opciones** en la pasada de contenido + ajuste fino de equilibrio léxico en 45 ítems y 4 formas finales).
- **Criterio aplicado:** Cada distractor pasó a representar una decisión técnica plausible del mismo dominio acompañada de la condición concreta que la invalida en ese escenario (con su `fb` específico).
- **Preservación de contrato:** Sin cambios en `id`, `prompt`, `points`, ni distribución de claves `a/b/c` (`{"a":38,"b":37,"c":37}`).

## 3. Equilibrio de claves y longitud (antes vs. después)

Medición con `node tools/check-tel335-bias.mjs --check`:

| Métrica (certámenes, n = 112) | Antes (`be0b571`) | Después (W1) |
| --- | ---: | ---: |
| Posición de claves `a / b / c` | `38 / 37 / 37` | `38 / 37 / 37` |
| Única más larga (`uL`) | `22 (19.6%)` | `17 (15.2%)` |
| Bot «siempre la más larga» (`botL`) | `26 (23.2%)` | **`21 (18.8%)`** |
| Bot esperado más larga | `27.0 (24.1%)` | `20.8 (18.6%)` |
| Bot «siempre la más corta» (`botS`) | `29 (25.9%)` | **`27 (24.1%)`** |
| Bot esperado más corta | `33.0 (29.5%)` | `28.8 (25.7%)` |
| Ítems con brecha notable | `19` (`6 L / 13 S`) | `24` (`7 L / 17 S`) |
| Formas con `⚠️` (`botL ≥ 50%` o `botS ≥ 50%`) | **9 / 28** (`M03-B`, `M05-B`, `M06-A`, `M06-B`, `M08-B`, `M09-B`, `M12-B`, `M14-A`, `M14-B`) | **0 / 28** (todas `≤ 25%` en `L` y `S`) |

## 4. Lectura ciega por módulo (A y B)

- **M01-A / M01-B:** Distractores de validación cliente (`HMAC` local, `totalClp > 0`, `toFixed(2)`, `input hidden`) ya no pueden descartarse por ser absurdos.
- **M02-A / M02-B:** Se reemplazan menciones ajenas (DNS/favicon) por fallos reales de etapa HTTP/TLS (`401`, `502`, fragmento `#indice`, `crawlers` sobre `GET`, compresión/cookies).
- **M03-A / M03-B:** Se contrastan reglas reales de CSS/WCAG (`width: 390px`, `object-fit`, `will-change`, umbral `3.0:1` de texto grande vs `4.5:1`).
- **M04-A / M04-B:** Errores plausibles de JS (`res.json() === null`, `catch` en `async`, `setTimeout(100)`, `JSON.parse`).
- **M05-A / M05-B:** Se oponen categorías de seguridad/API reales (`SQLi`/`CSRF` vs `mass assignment`, `pool TLS`/`429` vs event loop, `GET /create`, `RPC`, `JWT` vs contrato).
- **M06-A / M06-B:** Se confrontan `422` vs `409`, snapshot vs índice único, SQL vs documental, conversión in-place vs Expand–Migrate–Contract, transacción global vs idempotencia por lotes.
- **M07-A / M07-B:** Se corrigen afirmaciones imposibles en Android/iOS por confusiones reales de capas, unidades `dp/sp`, recreación de `Activity` y manejo de nulos.
- **M08-A / M08-B:** `SocketTimeoutException` / cleartext / UUID nuevo / reintentos ciegos ante `502`.
- **M09-A / M09-B:** `git reset --hard`, estilo vs seguridad, `add .` vs `.gitignore`, tree-shaking y CDN sin SRI.
- **M10-A / M10-B:** Tolerancia `±2 días`, retries que tapan flakiness, expectativas falsas en Network/E2E sin «ninguna llamada fetch».
- **M11-A / M11-B:** Seguridad por oscuridad (`27018`, header `X-App`), confusión entre principios (`idempotencia`/`integridad`/`consistencia`/`separación`), MD5 determinista.
- **M12-A / M12-B:** Confusión `RPO`/`SLO`/`RTO`, minificación sin lazy loading, HTTP/3 vs peso de JS, source maps.
- **M13-A / M13-B:** Reparado `m13a-q1` (`-$3.000` vs `+$9.000` vs `+$12.000`), métricas vanidosas, competidores SaaS/ERP vs hábito manual.
- **M14-A / M14-B:** Decisiones de proyecto realistas (cronograma sin criterios, 100% QA al final, benchmarks genéricos, credenciales en controlador UI, JS modular sin riesgos documentados).

## 5. Verificación

- `node tools/check-tel335-bias.mjs --check`: **PASS** (0 formas `⚠️`, certamen `L=18.8%`, `S=24.1%`).
- `npm run test:aplicacion-web`: **PASS** (`14 módulos y 56 clases`, `14 certámenes 90 min`, `0 solapamiento`, `0 prefijos rotos`, `0/56→1/56`).
- `node tools/test-tel335-multitab.mjs`: **PASS** (inicio simultáneo, edición cruzada, **orden y respuesta preservados al recargar**, entrega y vencimiento, `0` errores JS/consola).
