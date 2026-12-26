# Informe de equilibrio de longitud, certámenes en dos pestañas y piloto humano · Aplicación web

- **Rama:** `tel-335-curso-completo`
- **Commits de referencia previos verificados:** `5050d14`, `09fb0de`, `12d708c`
- **Alcance excluido (intacto):** `docs/AUDITORIA_M1_M12.md` (sin stage ni revert) y saltos de línea de `content/mod-2/m2-leccion-1.html`.
- **Publicación:** solo commits locales; sin `push` ni `merge`.

## 1. Eliminación de la pista de longitud en preguntas

### Herramienta reproducible

- Se creó [`tools/check-tel335-bias.mjs`](../tools/check-tel335-bias.mjs) y se integró en `npm run test:aplicacion-web` (`node tools/test-tel335.mjs && node tools/check-tel335-bias.mjs --check`).
- **Regla explícita del bot de longitud:** selecciona la opción con más caracteres; en empate, elige la primera opción empatada (`botFirst`). También se reporta el valor esperado con desempate uniforme (`botExpected`) y el control simétrico inverso (`botShort`, elegir la opción más corta) para descartar el sesgo opuesto.
- **Umbral exigido:** `< 40%` en `botFirst` y `botExpected` (y además `< 40%` en `botShort`) por separado en práctica (168) y certámenes (112).

### Comparativa global antes vs. después

| Conjunto | Momento | Única más larga | Empatada más larga | Bot más larga (1.ª en empate) | Bot más larga (desempate uniforme) | Bot más corta (1.ª en empate) | Posiciones (`a`/`b`/`c`) |
|---|---|---:|---:|---:|---:|---:|---|
| **Práctica (168)** | Antes (`12d708c`) | 96 (57.1%) | 15 (8.9%) | **104 (61.9%)** | 103.2 (61.4%) | 26 (15.5%) | `56 / 56 / 56` |
| **Práctica (168)** | Después (`7829857`) | 40 (23.8%) | 15 (8.9%) | **48 (28.6%)** ✅ | 47.2 (28.1%) ✅ | **55 (32.7%)** ✅ | `56 / 56 / 56` |
| **Certámenes (112)** | Antes (`12d708c`) | 81 (72.3%) | 8 (7.1%) | **85 (75.9%)** | 85.0 (75.9%) | 9 (8.0%) | `38 / 37 / 37` |
| **Certámenes (112)** | Después (`7829857`) | 22 (19.6%) | 10 (8.9%) | **26 (23.2%)** ✅ | 27.0 (24.1%) ✅ | **29 (25.9%)** ✅ | `38 / 37 / 37` |

### Desglose por módulo en práctica (12 preguntas por módulo)

| Módulo | Antes (`uL` / `tL` / `botL` / `botS`) | Después (`uL` / `tL` / `botL` / `botS`) | Posiciones (`a/b/c`) |
|---|---|---|---|
| M01 | 6/12 · tL=1 · 58.3% · S=33.3% | 2/12 · tL=1 · **25.0%** · S=33.3% | `4/4/4` |
| M02 | 4/12 · tL=2 · 41.7% · S=25.0% | 3/12 · tL=2 · **33.3%** · S=33.3% | `4/4/4` |
| M03 | 5/12 · tL=0 · 41.7% · S=16.7% | 3/12 · tL=0 · **25.0%** · S=25.0% | `4/4/4` |
| M04 | 8/12 · tL=0 · 66.7% · S=8.3% | 3/12 · tL=0 · **25.0%** · S=41.7% | `4/4/4` |
| M05 | 5/12 · tL=3 · 58.3% · S=25.0% | 1/12 · tL=3 · **25.0%** · S=33.3% | `4/4/4` |
| M06 | 3/12 · tL=2 · 25.0% · S=33.3% | 3/12 · tL=2 · **25.0%** · S=33.3% | `4/4/4` |
| M07 | 8/12 · tL=0 · 66.7% · S=25.0% | 3/12 · tL=0 · **25.0%** · S=33.3% | `4/4/4` |
| M08 | 9/12 · tL=1 · 75.0% · S=8.3% | 3/12 · tL=1 · **25.0%** · S=25.0% | `4/4/4` |
| M09 | 5/12 · tL=2 · 58.3% · S=16.7% | 1/12 · tL=2 · **25.0%** · S=33.3% | `4/4/4` |
| M10 | 10/12 · tL=1 · 91.7% · S=8.3% | 3/12 · tL=1 · **33.3%** · S=33.3% | `4/4/4` |
| M11 | 6/12 · tL=2 · 58.3% · S=8.3% | 3/12 · tL=2 · **33.3%** · S=33.3% | `4/4/4` |
| M12 | 9/12 · tL=0 · 75.0% · S=0.0% | 4/12 · tL=0 · **33.3%** · S=33.3% | `4/4/4` |
| M13 | 10/12 · tL=1 · 83.3% · S=8.3% | 4/12 · tL=1 · **33.3%** · S=33.3% | `4/4/4` |
| M14 | 8/12 · tL=0 · 66.7% · S=0.0% | 4/12 · tL=0 · **33.3%** · S=33.3% | `4/4/4` |

### Desglose por forma en certámenes (4 preguntas por forma)

| Forma | Antes (`uL` / `tL` / `botL` / `botS`) | Después (`uL` / `tL` / `botL` / `botS`) | Posiciones (`a/b/c`) |
|---|---|---|---|
| M01-A | 3/4 · tL=0 · 75% · S=25% | 1/4 · tL=0 · **25%** · S=25% | `2/1/1` |
| M01-B | 4/4 · tL=0 · 100% · S=0% | 1/4 · tL=0 · **25%** · S=25% | `1/2/1` |
| M02-A | 1/4 · tL=1 · 25% · S=0% | 0/4 · tL=1 · **0%** · S=25% | `1/1/2` |
| M02-B | 1/4 · tL=1 · 25% · S=25% | 0/4 · tL=1 · **0%** · S=25% | `2/1/1` |
| M03-A | 3/4 · tL=1 · 75% · S=0% | 1/4 · tL=1 · **25%** · S=25% | `1/2/1` |
| M03-B | 3/4 · tL=0 · 75% · S=0% | 1/4 · tL=0 · **25%** · S=50% | `1/1/2` |
| M04-A | 4/4 · tL=0 · 100% · S=0% | 1/4 · tL=0 · **25%** · S=0% | `2/1/1` |
| M04-B | 4/4 · tL=0 · 100% · S=0% | 1/4 · tL=1 · **25%** · S=0% | `1/2/1` |
| M05-A | 3/4 · tL=0 · 75% · S=25% | 1/4 · tL=0 · **25%** · S=25% | `1/1/2` |
| M05-B | 3/4 · tL=0 · 75% · S=25% | 1/4 · tL=0 · **25%** · S=50% | `2/1/1` |
| M06-A | 2/4 · tL=0 · 50% · S=50% | 1/4 · tL=0 · **25%** · S=50% | `1/2/1` |
| M06-B | 4/4 · tL=0 · 100% · S=0% | 1/4 · tL=0 · **25%** · S=50% | `1/1/2` |
| M07-A | 4/4 · tL=0 · 100% · S=0% | 1/4 · tL=0 · **25%** · S=25% | `2/1/1` |
| M07-B | 2/4 · tL=0 · 50% · S=0% | 1/4 · tL=0 · **25%** · S=25% | `1/2/1` |
| M08-A | 3/4 · tL=0 · 75% · S=0% | 1/4 · tL=0 · **25%** · S=0% | `1/1/2` |
| M08-B | 4/4 · tL=0 · 100% · S=0% | 1/4 · tL=0 · **25%** · S=50% | `2/1/1` |
| M09-A | 3/4 · tL=0 · 75% · S=0% | 1/4 · tL=0 · **25%** · S=25% | `1/2/1` |
| M09-B | 3/4 · tL=0 · 75% · S=25% | 1/4 · tL=0 · **25%** · S=50% | `1/1/2` |
| M10-A | 2/4 · tL=1 · 75% · S=0% | 0/4 · tL=1 · **25%** · S=0% | `2/1/1` |
| M10-B | 3/4 · tL=1 · 75% · S=0% | 0/4 · tL=1 · **0%** · S=0% | `1/2/1` |
| M11-A | 1/4 · tL=1 · 50% · S=0% | 0/4 · tL=1 · **25%** · S=0% | `1/1/2` |
| M11-B | 2/4 · tL=0 · 50% · S=25% | 0/4 · tL=1 · **25%** · S=25% | `2/1/1` |
| M12-A | 4/4 · tL=0 · 100% · S=0% | 1/4 · tL=0 · **25%** · S=0% | `1/2/1` |
| M12-B | 4/4 · tL=0 · 100% · S=0% | 1/4 · tL=1 · **25%** · S=50% | `1/1/2` |
| M13-A | 2/4 · tL=1 · 75% · S=0% | 0/4 · tL=1 · **25%** · S=25% | `2/1/1` |
| M13-B | 2/4 · tL=0 · 50% · S=25% | 1/4 · tL=0 · **25%** · S=25% | `1/2/1` |
| M14-A | 4/4 · tL=0 · 100% · S=0% | 2/4 · tL=0 · **50%** · S=25% | `1/1/2` |
| M14-B | 3/4 · tL=1 · 100% · S=0% | 1/4 · tL=0 · **25%** · S=50% | `2/1/1` |

**Casos sin superar umbral:** ninguno (`> 50%`: **0 formas** y **0 módulos** en ambas métricas). Se conservaron las 112 preguntas inéditas, la equivalencia A/B, la retroalimentación y los puntajes.

Nota editorial: en el paso intermedio de certámenes se detectó una sobrecorrección (`botL = 4.5%`, `botS = 78.6%`); se rebalanceó simétricamente antes del commit `7829857` restaurando redacción natural en los ítems de margen pequeño y ajustando distractores a longitud media.

## 2. Certamen en dos pestañas (Playwright)

### Fallos reales detectados y corregidos en [`js/tel335-route.js`](../js/tel335-route.js)

1. **Snapshot obsoleto al guardar:** `persistCode` reutilizaba `currentCodes` copiado al dibujar; guardar en la pestaña 2 borraba la respuesta previa de la pestaña 1. Ahora relee el intento vigente y fusiona únicamente el slot editado; si el intento ya se entregó o venció, bloquea la escritura y actualiza la vista.
2. **Caché `memStore` por pestaña en `js/storage.js`:** `js/storage.js` solo invalida `memStore` para `pybook_certamen_v1` (Python), no para `pybook_tel335_certamen_v1`. Para mantener intacto el presupuesto de 120 KB del núcleo JS, `examStorageAdapter()` en `js/tel335-route.js` lee directamente desde `window.localStorage` (con respaldo a `PyBook.storage` si está bloqueado) y propaga el valor booleano de escritura en `set()`.
3. **Sincronización entre pestañas y entrega única:** se añadió listener `storage` (con guarda para mocks sin `addEventListener`/`removeEventListener` y limpieza en `clearExamTimer()`) que sincroniza campos no enfocados sin quitar el cursor, y protege `submitExam()` contra doble entrega concurrente o vencimiento simultáneo.

### Resultado de [`tools/test-tel335-multitab.mjs`](../tools/test-tel335-multitab.mjs)

1. Inicio casi simultáneo (incluyendo Forma B en pestaña 2) conserva un único intento, mismo `id` y mismo `fin_absoluto`. ✅
2. Edición cruzada (opción MC en pestaña 1 + desarrollo en pestaña 2) preserva ambas respuestas y sobrevive a la recarga. ✅
3. Entrega casi simultánea deja 1 resultado, conserva el texto guardado y muestra el mismo puntaje tras recargar. ✅
4. Vencimiento del plazo (`fin_absoluto = Date.now() - 3000`, sin esperas reales largas) con ambas pestañas abiertas entrega una sola vez (`2/3` intentos). ✅
5. Historial (3 intentos) y límite máximo `3/3` deshabilitan el inicio. ✅
- **Errores JS / consola:** `0`.

## 3. Piloto humano de duración

- Guion versionado en [`docs/PILOTO_HUMANO_APLICACION_WEB.md`](PILOTO_HUMANO_APLICACION_WEB.md).
- Cubre tres clases representativas: **Conceptual** (`#tel335-m01-l1`), **Diagnóstico** (`#tel335-m02-l4`) y **Aplicación** (`#tel335-m08-l4`).
- Distingue explícitamente **26 min estimados** (`7 + 8 + 6 + 5`) frente al tiempo observado.
- **Estado:** **PENDIENTE** (no se ha ejecutado con participantes humanos).

## 4. Pruebas ejecutadas y resultados

| Comando | Resultado |
|---|---|
| `npm run stamp` | ✅ `index.html` y 150 recursos en `data/manifest.js` actualizados |
| `npm run build:sw` | ✅ `sw.js` generado (`v=3c2175b589`, shell=71, inglés opcional=431, data=150) |
| `npm run test:aplicacion-web` | ✅ `test-tel335.mjs` OK + `check-tel335-bias.mjs --check` OK (`L=28.6%, S=32.7%` práctica; `L=23.2%, S=25.9%` certamen) |
| `npm run test:budget` | ✅ `shell=1407.5 KB / 1536 KB`, `núcleo JS=119.9 KB / 120 KB` |
| `npm run test:sw` | ✅ `shell=71`, `1462251 bytes`, `inglés opcional=431`, `data=150` |
| `npm run test:stamp` | ✅ `18` referencias en `index.html` y `150` en `assetHashes` |
| `npm run test:manifest` | ✅ `165` capítulos, `376` ejercicios |
| `npm run test:xss` | ✅ OK |
| `npm run test:a11y` | ✅ `test-a11y-static.mjs` OK + `test-html-sinks.mjs` OK (`172` escrituras HTML, `61` de código propio) |
| `node tools/test-tel335-multitab.mjs` | ✅ 5/5 escenarios OK, `0` errores JS/consola |

## 5. Commits locales y pendientes

- `7829857` — `fix(aplicacion-web): equilibrar longitud en práctica (168) y certámenes (112) bajo 40%`
- `1652f8a` — `fix(aplicacion-web): sincronizar certámenes entre dos pestañas y añadir test Playwright`
- `0ab7dc4` — `docs(aplicacion-web): añadir guion de piloto humano de duración (pendiente)`
- Commit siguiente (este cierre): guarda de `window.addEventListener` en `js/tel335-route.js`, artefactos recompilados (`index.html`, `data/manifest.js`, `sw.js`) e informe final.

### Pendientes explícitos

1. Ejecutar el piloto humano descrito en [`docs/PILOTO_HUMANO_APLICACION_WEB.md`](PILOTO_HUMANO_APLICACION_WEB.md) para sustituir los **26 min estimados** por tiempos observados reales.
2. Mantener aparte los cambios ajenos (`docs/AUDITORIA_M1_M12.md`) y el asunto de saltos de línea de `content/mod-2/m2-leccion-1.html`.
