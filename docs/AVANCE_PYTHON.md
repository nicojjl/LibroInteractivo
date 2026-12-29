# Avance · Curso **Python**

Seguimiento módulo a módulo según el plan de calidad universitaria.

## Base y estado de ramas

- **Fase 1 (inventario solo lectura):** completada sobre `16b9742` (`27` módulos, `165` capítulos, `376` ejercicios, `23` certámenes).
- **Fase 2 (este lote, rama `python/fase2-m7-mexam`):**
  - Eliminada la pregunta de relleno *«Si repruebas una pregunta del examen, ¿qué debes revisar primero según la retroalimentación?»* en los **5 exámenes acumulativos** (`content/mexam/`), reemplazada por trazas verificadas en Python 3:
    - `mexam-fundamentos.html`: alias vs. copia superficial (`a[:]`) → `[1, 2, 3] [1, 2, 3, 4]`.
    - `mexam-programador.html`: argumento mutable por defecto (`acc=[]`) → `[1]` y `[1, 2]`.
    - `mexam-profesional.html`: generador consumido una sola vez (`sum(g), sum(g)`) → `5 0`.
    - `mexam-algoritmico.html`: conteo de llamadas de `fib(5)` ingenuo → valor `5`, **`15` llamadas**.
    - `mexam-experto.html`: captura tardía (*late binding*) en cierres dentro de bucle → `[2, 2, 2]`.
  - Reemplazado el ejercicio trivial `segundos(minutos)` en `data/certamenes/m7.js` por `descuento_tramo(monto, umbral=10000, pct=10)` con prueba de bordes (`9999`, `10000`, `15000` → `9999 9000 13500`), verificado en Python 3.
  - Actualizados únicamente los 5 hashes de `mexam-*` en `tools/baseline/snapshot.json` y regenerados `data/mod_evaluacion.js`, `data/manifest.js`, `index.html` y `sw.js`.

## Qué sigue (requiere aprobación)

- **Esquema de certámenes (`3–4` problemas + Forma A/B explícita):** `tools/validate-certamenes.mjs` exige hoy `problemas.length === 2` (regla intacta, no debilitada). Expandir a 3–4 problemas y formas A/B requiere aprobar un cambio de esquema en `validate-certamenes.mjs` y `js/certamen-route.js`.
- **Volumen de ejercicios (`mod-7` tiene `18`, meta ref. `≥20`):** añadir 2 ejercicios de transferencia y actualizar explícitamente `tools/baseline/snapshot.json` (conteos `376→378`).
- **Siguientes módulos prioritarios:** `mod-0` (`9` ej.), `mod-10` (`9` ej.), `mod-11` (`9` ej.), `mportafolio` (`3` proyectos integradores con rúbrica de diseño y legibilidad).
- **Verificación humana pendiente:** prueba con 3–5 estudiantes (prueba de entrada → módulo → Forma B a 7 días).
