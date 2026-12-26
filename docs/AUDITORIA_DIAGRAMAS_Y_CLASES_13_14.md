# Auditoría de introducciones y diagramas por propósito (Encargos 13–14)

Criterio editorial aplicado sobre clases representativas de los 5 cursos: abrir con una situación concreta, presentar el ejemplo cuando el alumno lo necesita y conservar únicamente diagramas que respondan una pregunta o muestren una relación que el párrafo por sí solo no resuelve.

## 1. Clases representativas revisadas (Encargo 13)

| Curso | Ruta representativa | Estado observado | Acción / propuesta |
| --- | --- | --- | --- |
| **Python** | `#m0-leccion-1` | Entrada clara con `Resumen en 5 líneas`, pero 100 botones en el DOM por controles de ejercicios/pistas/ejecución. | Mantener acción principal destacada junto al editor; revisión editorial por lotes de ejercicios (pendiente). |
| **Inglés** | `#ingles-diagnostico` | Carga diferida (`manifest` + módulos); conviene entrada directa a nivel/destreza. | Conservar estímulo + controles de audio juntos en Reading/Listening/Speaking. |
| **Optimización** | `#optimizacion-bienvenida` | Modelo, datos y gráficos geométricos bien diferenciados. | Reducir recuadros anidados en repasos cuando se intervenga `optimizacion/` en lote dedicado. |
| **Aplicación web** | `#tel335-bienvenida` | 74 enlaces simultáneos visibles en la bienvenida. | Agrupar los 14 módulos en `<details>` desplegables en lote editorial posterior. |
| **Redes** | `#redes-m08-l1` | Ya cuenta con secuencia de 6 bloques y práctica PEOE inline (**Predecir → Ejecutar → Observar → Explicar**) distinta del certamen. | Mantener este patrón como referencia para otros cursos. |

## 2. Inventario de diagramas por propósito (Encargo 14)

| Familia de diagrama | Qué pregunta responde | Decisión | Accesibilidad verificada |
| --- | --- | --- | --- |
| Flujo / arquitectura en **Aplicación web** (56 clases, 6 tipos `diagram.type`) | ¿Qué capas y decisiones participan en una petición, estado o despliegue? | **Conservar** (SVG/HTML propio) | Incluye `<title>`, `<desc>` y alternativa textual equivalente; sin imágenes generativas. |
| Esquema visual en **Redes** (32 clases) + lienzo interactivo | ¿Cómo viajan tramas ARP/ICMP, VLAN, rutas, DHCP/DNS e IPv6? | **Conservar** | `<title>`, `<desc>`, alternativa textual desplegable y registro `aria-live` de eventos. |
| Región factible / semiplano en **Optimización** | ¿Dónde se cruzan las restricciones y qué vértice optimiza la función objetivo? | **Conservar** | `alt` / descripción textual + tabla de datos en el repo. |
| Iconos decorativos en barras y botones | Refuerzo visual de acción o tema. | **Simplificar / marcar decorativo** | `aria-hidden="true" focusable="false"`; el nombre accesible vive en el texto o `aria-label`. |
| Recuadro `"En 30 segundos"` en `#portada` | Repetía el subtítulo y los 3 pasos de *Cómo estudiar a tu ritmo*. | **Retirado (Encargo 11)** | Reduce ruido en la portada preservando las 5 tarjetas de curso y la guía de 3 pasos. |
