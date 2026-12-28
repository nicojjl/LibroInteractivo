# Diseño propuesto del laboratorio futuro de Bases de datos (Encargo 35)

> Documento de especificación y criterios de aceptación. **No implementa código ni reactiva `#db-laboratorio`.**

## 1. Recorrido mínimo que justificaría construir un nuevo laboratorio

Un estudiante solo gana frente a los ejercicios de lectura/escritura en clase cuando el laboratorio ofrece **tres capacidades reales**:
1. **Modelado y restricciones:** crear tablas con `PK`, `UNIQUE`, `CHECK` y `FK` (`PRAGMA foreign_keys = ON`) e insertar una fila válida y otra rechazada recibiendo el nombre exacto de la restricción violada.
2. **Consultas sobre 2 datasets (normal + borde):** ejecutar su SQL contra un dataset visible (p. ej. `Taller Nexo` mínimo) y un dataset oculto de borde (`NULL`, cliente sin órdenes, cardinalidad `1:N`) para detectar respuestas fijas o `WHERE` mal ubicado.
3. **Dos sesiones y planes de ejecución:** comparar dos conexiones independientes sobre el mismo estado (o aclarar explícitamente cuando `:memory:` no simula bloqueo WAL en archivo) e inspeccionar `EXPLAIN QUERY PLAN` antes y después de crear un índice.

## 2. Arquitectura y alcance mínimo (Imprescindible vs. Pospuesto)

| Aspecto | Imprescindible (MVP) | Pospuesto |
| --- | --- | --- |
| Datos iniciales | Esquema + 5–10 filas deterministas cargadas desde JSON versionado | Subida de archivos `.sqlite` / `.csv` del usuario |
| Feedback | Comparación de columnas/filas ignorando orden si no hay `ORDER BY`, pista de causa (`NULL`, duplicados 1:N, FK) y diff legible | Corrector con LLM o pistas adaptativas |
| Reinicio | Botón «Restaurar dataset inicial» con confirmación y sin borrar historial de intentos aprobados | Snapshots múltiples / ramas SQL |
| Errores | Diferenciar `Error de sintaxis` vs. `Error de restricción` (`CHECK`/`UNIQUE`/`FK`) vs. `Timeout` | Depurador paso a paso de bytecode SQLite |
| Persistencia | Guardar borradores y estado de intentos por `exerciseId` en `localStorage` con versión de esquema | Sincronización en la nube |
| Accesibilidad | Editor operable por teclado, `Esc` para salir de atajos, tabla de resultados con `<th scope="col">`, `aria-live="polite"` para resultados y sin depender solo del color | Autocompletado avanzado estilo IDE |
| Offline | Reutilizar `sql-wasm.js` / `sql-wasm.wasm` ya incluido para Anki (precarga bajo demanda al abrir el curso) | Motor PostgreSQL WASM (alto peso) |

## 3. Criterios de aceptación para autorizar su implementación

1. Ejecutar los 3 flujos (modelado/FK, consultas con 2 datasets, `EXPLAIN QUERY PLAN`) **sin red** tras la primera carga.
2. Mantener el núcleo JS del libro bajo `120 KB` (carga bajo demanda).
3. Pasar `test-a11y-static`, `390 px` sin overflow en los 4 temas (`paper`, `light`, `coal`, `ayu`) y navegación completa por teclado.
4. No introducir regresiones en los datos de Anki ni compartir la base de datos de tarjetas con el entorno SQL del estudiante.
