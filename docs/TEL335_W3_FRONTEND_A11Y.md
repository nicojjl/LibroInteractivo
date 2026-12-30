# Aplicación web (TEL335) · W3: Frontend y accesibilidad aplicada

**Base:** `8026a10` (`main`). **Archivos:** [frontend-a11y-reservas.html](file:///d:/----/opt-auditoria-0f1b6c6/tel335/laboratorios/frontend-a11y-reservas.html) · [frontend-a11y-lab.json](file:///d:/----/opt-auditoria-0f1b6c6/tel335/data/frontend-a11y-lab.json) · [test-tel335-frontend-a11y.mjs](file:///d:/----/opt-auditoria-0f1b6c6/tools/test-tel335-frontend-a11y.mjs).

Se agregó un laboratorio interactivo autónomo (sin dependencias externas, sin `innerHTML` y con `0` bytes añadidos al presupuesto `core JS`) para construir el formulario de reservas y la lista filtrable de `ReservaSala`.

## Qué practica el laboratorio

1. **Etiquetas y áreas táctiles:** `<label for>` explícito en los 6 controles (`f-room`, `f-date`, `f-slot`, `f-email`, `q-search`, `q-status`) y altura mínima de `44 px`.
2. **Eventos y estado inmutable:** Alta por `submit`, filtrado combinado (`input` + `change`) con `filter()`, cancelación con `map()` y detección de doble reserva en el mismo bloque (`409`).
3. **Teclado y gestión de foco:** `Enter` envía el formulario y enfoca el primer campo inválido (`aria-invalid="true"`); `Escape` en el buscador limpia filtros; al cancelar una fila, el foco pasa al siguiente botón `Cancelar` (o al buscador si no quedan).
4. **Región en vivo y movimiento reducido:** `role="status" aria-live="polite" aria-atomic="true"` y respeto a `prefers-reduced-motion: reduce`.
5. **Revisión «visualmente igual vs. falla por comportamiento»:** Tabla comparativa con 5 fallos ocultos frecuentes (`<div onclick>`, solo `placeholder`, error sin foco/`aria-live`, `splice()` destructivo e `innerHTML` vulnerable a XSS).
6. **Variante sin código inicial:** Consigna cerrada con 5 criterios comprobables desde un HTML vacío.

## Verificación en Chromium

- `node tools/test-tel335-frontend-a11y.mjs`: **PASS** (`labels`, `>=44px`, `Enter`/`Escape`, foco en error y tras cancelar, conflicto `409`, filtro inmutable, `1280×800` y `390×844` sin overflow horizontal, `0` errores JS/consola).
- **Capturas:** [frontend-a11y-1280.png](file:///d:/----/opt-auditoria-0f1b6c6/test-results/tel335-w3/frontend-a11y-1280.png) · [frontend-a11y-390.png](file:///d:/----/opt-auditoria-0f1b6c6/test-results/tel335-w3/frontend-a11y-390.png).
