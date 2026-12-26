# Guion de piloto humano de duración · Aplicación web

**Estado:** **PENDIENTE** (no se ha ejecutado aún con participantes humanos; todos los tiempos actuales son estimaciones de diseño).

## Objetivo

Contrastar los **26 minutos estimados** por clase (`7 min` lectura + `8 min` diagrama y ejemplo guiado + `6 min` resolución + `5 min` corrección) frente al **tiempo observado** real en tres tipos de clase distintos, identificando puntos de atasco y si la persona logra explicar el concepto al cierre.

## Reglas de aplicación (1 sesión por participante o 3 sesiones breves)

1. Abrir el sitio compilado en un navegador limpio (escritorio o móvil según la prueba).
2. Pedir a la persona que use cronómetro por bloque y piense en voz alta sin recibir pistas durante la resolución.
3. No modificar los datos de progreso ni usar notas previas.
4. Registrar por separado **tiempo estimado (26 min)** y **tiempo observado (min:seg)**.

## Clases seleccionadas

| Tipo | Ruta | Código y título | Diagrama | Tarea que debe intentar la persona |
|---|---|---|---|---|
| **Conceptual** | `#tel335-m01-l1` | M01 · C1 — Problema, usuarios y necesidades reales (`RF-101 · Estudio Mirador (.example)`) | Flujo (`flow`, 5 pasos) | Leer el planteamiento y la evidencia, recorrer los 5 pasos del diagrama, completar el ejercicio de transferencia *Estudio de tatuajes con turnos por WhatsApp* (antes de abrir la solución), resolver *Ordena el descubrimiento de producto* y responder las 3 preguntas. |
| **Diagnóstico** | `#tel335-m02-l4` | M02 · C4 — Navegador, caché y el recorrido completo de una petición web (`BFN-204 · biblio.faronorte.example`) | Secuencia (`sequence`, 7 pasos) | Seguir el caso `BFN-204` con el diagrama interactivo (7 pasos) y su alternativa textual, analizar *Caché HTTP con ETag y 304 Not Modified*, ordenar los 6 hitos del recorrido y responder las 3 preguntas identificando la capa exacta de cada fallo. |
| **Aplicación** | `#tel335-m08-l4` | M08 · C4 — Conflictos, reintentos seguros e idempotencia (caso reserva lenta) (`MOB-804 · Reserva duplicada por timeout`) | Secuencia (`sequence`, 5 pasos) | Inspeccionar la secuencia de reserva lenta y `Idempotency-Key`, resolver el caso de transferencia *Pago duplicado en máquina de autoservicio*, ordenar el flujo seguro ante una respuesta lenta y responder las 3 preguntas. |

## Plantilla de registro de tiempos

> Copiar una fila por participante. No sobrescribir la columna de **estimado**; dejar vacío o `PENDIENTE` hasta medir en persona.

| Clase | Bloque | Estimado | Observado (min:seg) | Diferencia | ¿Se atascó? (dónde / por qué) |
|---|---|---:|---:|---:|---|
| M01 · C1 (Conceptual) | Lectura (planteamiento + evidencia) | 7 min | PENDIENTE | PENDIENTE | — |
| M01 · C1 (Conceptual) | Diagrama + ejemplo guiado | 8 min | PENDIENTE | PENDIENTE | — |
| M01 · C1 (Conceptual) | Resolución (transferencia + orden + quiz) | 6 min | PENDIENTE | PENDIENTE | — |
| M01 · C1 (Conceptual) | Corrección (solución razonada + feedback) | 5 min | PENDIENTE | PENDIENTE | — |
| **M01 · C1** | **Total** | **26 min** | **PENDIENTE** | **PENDIENTE** | — |
| M02 · C4 (Diagnóstico) | Lectura (planteamiento + evidencia) | 7 min | PENDIENTE | PENDIENTE | — |
| M02 · C4 (Diagnóstico) | Diagrama + ejemplo guiado | 8 min | PENDIENTE | PENDIENTE | — |
| M02 · C4 (Diagnóstico) | Resolución (transferencia + orden + quiz) | 6 min | PENDIENTE | PENDIENTE | — |
| M02 · C4 (Diagnóstico) | Corrección (solución razonada + feedback) | 5 min | PENDIENTE | PENDIENTE | — |
| **M02 · C4** | **Total** | **26 min** | **PENDIENTE** | **PENDIENTE** | — |
| M08 · C4 (Aplicación) | Lectura (planteamiento + evidencia) | 7 min | PENDIENTE | PENDIENTE | — |
| M08 · C4 (Aplicación) | Diagrama + ejemplo guiado | 8 min | PENDIENTE | PENDIENTE | — |
| M08 · C4 (Aplicación) | Resolución (transferencia + orden + quiz) | 6 min | PENDIENTE | PENDIENTE | — |
| M08 · C4 (Aplicación) | Corrección (solución razonada + feedback) | 5 min | PENDIENTE | PENDIENTE | — |
| **M08 · C4** | **Total** | **26 min** | **PENDIENTE** | **PENDIENTE** | — |

## Pauta de observación y cierre

Para cada clase, al terminar la lectura y las actividades, pedir a la persona que responda en voz alta (sin mirar la pantalla):

1. **Dónde se atascó:**
   - ¿El enunciado o el diagrama tuvieron un término confuso?
   - ¿Necesitó abrir la alternativa textual o releer un bloque más de una vez?
   - ¿Alguna opción de pregunta pareció ambigua o demasiado obvia por redacción?
   - ¿Hubo fricción de interacción (botones `Subir`/`Bajar`, foco de teclado, scroll móvil)?
2. **Qué pudo explicar al terminar:**
   - **M01 · C1:** Distinguir síntoma, causa raíz y necesidad verificable en un caso distinto al del estudio.
   - **M02 · C4:** Explicar qué capa (DNS, TCP/TLS, HTTP, caché o aplicación) falla según la evidencia observada y por qué un `304` no reenvía el cuerpo completo.
   - **M08 · C4:** Explicar por qué un timeout deja resultado desconocido y qué debe garantizar la API con `Idempotency-Key` para impedir duplicados al reintentar.
3. **Criterio de ajuste posterior al piloto:**
   - Si el total observado queda bajo **20 min**, falta profundidad o un paso guiado adicional.
   - Si el total observado supera **35 min**, dividir lectura o simplificar la redacción sin quitar rigor.
