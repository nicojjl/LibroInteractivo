# Inglés · W1: Mapa de habilidades A1–C2

**Base:** `30e7011` (`main`). **Archivos:** [mapa-habilidades-a1-c2.json](file:///d:/----/opt-auditoria-0f1b6c6/ingles/data/mapa-habilidades-a1-c2.json) · [test-mapa-habilidades.mjs](file:///d:/----/opt-auditoria-0f1b6c6/ingles/tools/test-mapa-habilidades.mjs).

## Conteos reales verificados (dependencias Anki/Cambridge intactas)

| Nivel | Reading | Listening | Speaking | Writing | Anki Vocab (dep.) | Anki Listening (dep.) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| **A1** | 31 | 10 | 10 | **1** | 135 | 62 |
| **A2** | 37 | 12 | 12 | **2** | 112 | 46 |
| **B1** | 41 | 10 | 10 | **3** | 196 | 68 |
| **B2** | 41 | 10 | 10 | 5 | 112 | 46 |
| **C1** | 37 | 10 | 10 | 5 | 112 | 46 |
| **C2** | 31 | 10 | 10 | 5 | 112 | 46 |
| **Total** | **218** | **62** | **62** | **21** | **779** | **314** |

- **Hallazgo real detectado:** Reading es sólido en los seis niveles (`218` lecciones, sesgo `18.0 %`); el desequilibrio principal está en **Writing inicial (`A1=1`, `A2=2`, `B1=3`)**.
- **Nota sobre `validate-reading.mjs`:** reporta `--reading-font-family` indefinida en `ingles/css/anki.css:1878`; dicha variable **sí existe** en `css/temas.css:55` (el validador solo escanea `ingles/css/`). Se conserva `anki.css` sin reabrir cambios aprobados.
- **Productos verificables oral y escrito** definidos por nivel en [mapa-habilidades-a1-c2.json](file:///d:/----/opt-auditoria-0f1b6c6/ingles/data/mapa-habilidades-a1-c2.json) sin duplicar tarjetas Anki ni simulacros de `b1-preliminary.json`.

## Verificación

- `node ingles/tools/test-mapa-habilidades.mjs`: **PASS**.
