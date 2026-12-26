# Jerarquía de información y pantallas piloto (Encargo 02)

Criterio aplicado antes de modificar las vistas compartidas: distinguir **(A) información necesaria para actuar**, **(B) contenido que enseña** y **(C) ayuda secundaria**. Eliminar duplicados y frases que solo describen lo que ya dice el botón.

## 1. Matriz por pantalla representativa

| Pantalla | Qué viene a hacer el estudiante | Próxima acción única | (A) Necesario para actuar | (B) Enseña | (C) Ayuda secundaria / ocultable |
| --- | --- | --- | --- | --- | --- |
| **Índice lateral** | Elegir curso o módulo y volver a su lección | Pulsar el curso o la lección | Nombre del libro, fila `Progreso ▸` plegada por defecto, lista clara de cursos/módulos | Estado `✓` en lecciones completadas | Barras/porcentajes detallados (dentro de `Progreso`), herramientas del curso |
| **Barra superior** | Ubicar dónde está, buscar y ajustar su lectura | Abrir índice, buscar o `Personalizar` | Botón índice, Buscar, título actual, botón `Personalizar` | — | Tema, ancho, fuente, animaciones (agrupados en `Personalizar`), Pomodoro y GitHub (ocultables) |
| **Portada** | Elegir un curso o retomar el último | Abrir un curso | Título y 1 acción clara por tarjeta | Breve descripción de qué cubre cada curso | Bloque `"En 30 segundos"` (duplicado con subtítulo) |
| **Clase (Python/Opt/Web)** | Leer un concepto y resolver su práctica | Avanzar al ejercicio o marcar completada | Título real, consigna, restricciones, botón principal | Ejemplo, explicación, diagrama | Pistas desplegables y detalles avanzados |
| **Certamen** | Rendir una evaluación con reglas claras | `Iniciar certamen` / `Entregar` | Duración, requisitos, reloj, guardado, entrega | Caso o enunciado inédito | Solución/pauta (solo tras entregar) |
| **Anki** | Repasar tarjetas pendientes | Mostrar respuesta / calificar | Estímulo, audio/velocidad, botones de calificación | Ejemplo/traducción al revelar | Estadísticas extensas del mazo |
| **Redes (en paralelo)** | Construir/probar topologías y certámenes | Elegir cable o equipo | Paleta compacta, lienzo, puertos e inspector | Eventos y consola | Paneles secundarios plegables (se tocará cuando cierre rama Redes) |

## 2. Aplicación piloto en dos pantallas compartidas

### Piloto A — Encabezado del índice lateral (Encargo 03)

- **Antes (`before-sidebar-390.png` / `before-portada-1280.png`):** `247 px` ocupados permanentemente por 5 barras de progreso (`Python: 0 / 165`, `Inglés: 0/343`, etc.) con formato inconsistente y sin porcentajes alineados.
- **Después (Encargo 03):** fila compacta `Progreso` + chevrón (~`36 px`, **plegada en primera visita**). Al desplegar, muestra los 5 cursos con barra limpia y `%` alineado a la derecha (`Python · 0/165` → `0%`) más enlace a `Ver estadísticas detalladas` (`#mi-progreso`).
- **Por qué un estudiante nuevo no se pierde:** al abrir la página ve primero el nombre **LibroInteractivo**, luego **`Progreso ▸`** y de inmediato los **5 cursos** para empezar sin hacer scroll.

### Piloto B — Barra superior y personalización (Encargos 05–06)

- **Antes:** controles de apariencia repartidos en 3 botones separados (`Cambiar tema` a la izquierda, `Lectura y enfoque` a la derecha, `Animaciones` a la derecha) más `Pomodoro` y `GitHub` siempre visibles.
- **Después:** un único botón **`Personalizar`** en la barra superior que abre un panel ordenado en **Apariencia**, **Lectura** e **Índice** con perfiles rápidos **`Lectura`** y **`Compacto`**, opción para ocultar herramientas secundarias de la barra (`Pomodoro`, `GitHub`) y **`Restaurar apariencia`** (revierte solo preferencias visuales, preservando progreso, intentos y respaldos). Los botones previos se mantienen accesibles o integrados sin romper compatibilidad.
