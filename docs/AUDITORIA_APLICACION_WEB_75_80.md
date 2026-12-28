# Auditoría de Aplicación web · Proyecto continuo «Pulso» (Encargos 75–80)

- **Estado verificado por `npm run test:aplicacion-web`:** **14 módulos**, **56 clases** (`5+8+7+5 = 25 min` planificados), **14 certámenes de 90 min** (formas A/B inéditas, rúbrica `3×10`, 0 solapamiento).
- **Sesgo de longitud (`check-tel335-bias.mjs --check`):**
  - Práctica (168 ítems): `L=28.6%`, `S=32.7%` (`pos={"a":56,"b":56,"c":56}`) — **OK < 40 %**.
  - Certámenes (112 ítems): `L=23.2%`, `S=25.9%` (`pos={"a":38,"b":37,"c":37}`) — **OK < 40 %**.
  - Formas individuales `> 50 %`: **ninguna**. Módulos `> 50 %`: **ninguno**.
- **Hilo conductor continuo (encargo 75):** definido en [proyecto-continuo.json](file:///d:/----/opt-auditoria-0f1b6c6/tel335/data/proyecto-continuo.json) (**«Pulso — Tablero de Tickets de Soporte»**), conectando los 14 módulos sin alterar `pybook_tel335_progress_v1` ni los 14 certámenes existentes.
- **Regresión corregida en esta rama (`7382d7a`):** `tools/test-tel335.mjs:107` fallaba al leer la expresión literal `/pybook_tel335_progress_v1/` tras generalizar `js/app/progress.js` a ``pybook_${p}_progress_v1``; actualizado para validar el patrón real y preservado el test de progreso `0/56 → 1/56`.
- **Recorrido real verificado (`test-ui-lote2.mjs`):** `#tel335-bienvenida` (14 módulos, expandir/contraer, retomar dinámico), `#tel335-m02-l1` (stepper DNS y feedback textual ✓/✗), `#tel335-m01-certamen` (iniciar → responder → recargar → reanudar → entregar) y móvil 390 px sin overflow.
