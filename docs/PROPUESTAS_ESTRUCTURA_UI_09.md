# Tres propuestas de reestructuración para vistas compartidas (Encargo 09)

Documento de decisión previa antes de alterar la estructura profunda de las vistas compartidas (encabezado de lección, barra lateral y barra superior en pantallas estrechas).

## Opción A — Shell actual simplificado (**implementada parcialmente en `ui-rediseno`**)

- **Acción dominante:** leer y avanzar en la lección; `Progreso ▸` plegado arriba en el índice y **`Personalizar`** único en la barra superior.
- **Contenido desplegable:** porcentajes por curso (al abrir `Progreso`), preferencias de tema/lectura/índice (al abrir `Personalizar`) y `Herramientas del curso` al pie del índice.
- **Pantalla estrecha (`390 px`):** menú cajón lateral limpio que muestra los 5 cursos sin scroll, barra superior compacta con iconos + `Personalizar` y desplazamiento principal único.
- **Ventaja:** 0 bytes extra en el núcleo JS (`119.7 KB / 120 KB`), preserva compatibilidad total con los 5 cursos y pruebas existentes.

## Opción B — Barra superior mínima con pestañas contextuales por curso

- **Acción dominante:** cambiar de módulo o ejercicio dentro del curso activo desde una fila de pestañas bajo la barra superior.
- **Contenido desplegable:** el índice lateral se oculta por defecto en escritorio y se abre bajo demanda.
- **Pantalla estrecha (`390 px`):** las pestañas contextuales requieren scroll horizontal propio o menú desplegable.
- **Riesgo:** oculta el acceso directo entre los 5 cursos en escritorio y aumenta la competencia visual arriba en lecciones con editores (Python) o lienzo (Redes).

## Opción C — Vista de estudio enfocada (dos columnas en escritorio)

- **Acción dominante:** resolver la actividad actual con la consigna y el área de trabajo (editor, audio o lienzo) fijadas lado a lado.
- **Contenido desplegable:** teoría extensa, glosario y pistas se despliegan en un cajón secundario.
- **Pantalla estrecha (`390 px`):** colapsa a una columna vertical, similar a la Opción A, pero exige rediseñar plantillas por curso (Python, Optimización, Inglés, Anki, Aplicación web y Redes).
- **Recomendación:** mantener **Opción A** como base compartida del libro y aplicar el patrón de dos columnas (ya usado en el inspector de **Redes**) solo dentro de herramientas interactivas que realmente se beneficien.
