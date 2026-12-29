# Optimización · W5: Legibilidad del desarrollo (verificado en Chromium)

- **SHA de partida:** `fd6f969` (`main`)
- **Archivos:** `css/lecciones.css`, `js/optimizacion-templates.js` (+ `styles.css`, `index.html`, `data/manifest.js`, `sw.js` regenerados)
- **Viewport y escala de prueba:** `390 × 844` y `1280 × 800`, con texto ampliado (`documentElement.style.fontSize = 20px`)

## 1. Barreras didácticas observables encontradas y corregidas

| Barrera observada en Chromium (`#opt-o3-1`, 390 px, 20 px) | Antes | Después |
| --- | --- | --- |
| Título de tabla Simplex (`<caption>`) recortado a la derecha | `Tabla de simplex · Paso 1 de` (cortado) | `Tabla de simplex · Paso 1 de 3` (alineado a la izquierda, completo) |
| Columna `Base` se pierde al desplazar hacia `LD` y `Razón` (`overflowPx = 84 px`) | `position: static` | `position: sticky; left: 0; background: var(--table-header-bg)` |
| Celdas y pivote `2` desalineados verticalmente | `vertical-align: top` | `vertical-align: middle; text-align: center; font-variant-numeric: tabular-nums` |
| Envoltorio de `renderSimplexTableau()` sin acceso por teclado | `<div class="opt-table-wrap">` | `<div class="opt-table-wrap" tabindex="0" role="region" aria-label="Tabla de simplex desplazable">` |

## 2. Capturas antes y después

- **Antes:** [o3-1-simplex-before.png](file:///d:/----/opt-auditoria-0f1b6c6/test-results/opt-w5-shots/o3-1-simplex-before.png)
- **Después:** [o3-1-simplex-after.png](file:///d:/----/opt-auditoria-0f1b6c6/test-results/opt-w5-shots/o3-1-simplex-after.png)

## 3. Verificación en 5 rutas con texto ampliado (`20 px`)

- `#opt-o1-1`, `#opt-o2-1`, `#opt-o3-1`, `#opt-o3-2`, `#opt-o5-1`: **`docOverflow = 0`**, **`badTables = []`**, **`badPres = 0`** tanto a `390 px` como a `1280 px`.
- `npm run test:optimizacion` → 34/34 suites OK.
- `npm run test:css` → OK (`styles.css` regenerado desde 6 parciales).
- `npm run test:budget` → `shell=908.7 KB / 1536 KB`, `núcleo JS=119.9 KB / 120 KB`.
