---
name: diseno-didactico
description: >-
  Guía operativa para diseñar y revisar lecciones, diagramas, animaciones y ejercicios
  interactivos en LibroInteractivo. Úsala al crear o reconstruir clases, widgets,
  comparativas visuales, prácticas guiadas o preguntas de evaluación.
---

# Diseño didáctico para LibroInteractivo

Aplica esta guía antes de escribir una clase, widget o certamen. Complementa las
reglas visuales de [AGENTS.md](../../../AGENTS.md).

## 1. Elegir el formato adecuado

Escoge la representación mínima que haga visible la relación que el alumno debe
usar para resolver un caso nuevo.

| Relación que enseñar | Formato recomendado | Cuándo evitarlo |
| --- | --- | --- |
| Definición breve, restricción o justificación | **Texto** en párrafos cortos | Cuando hay más de 3 atributos paralelos que comparar |
| Comparar criterios, casos, costos o permisos | **Tabla** con columnas alineadas | Cuando importa el orden temporal o causal paso a paso |
| Relación espacial, capas, límites o flujo | **Diagrama** SVG/HTML/CSS | Cuando solo encierra en cajas el mismo texto del párrafo |
| Secuencia cuyo orden cambia el resultado | **Animación / stepper manual** | Cuando la idea es estática y no hay transiciones |
| Decidir, diagnosticar o aplicar a un caso nuevo | **Ejercicio** verificable | Cuando basta con pulsar «Siguiente» sin razonar |

## 2. Ejemplo bueno vs. prescindible por formato

### Texto
- **Bueno:** explicitar el supuesto («Supuesto del ejercicio: límite de 16 000 tokens») y distinguir entrada, reserva de salida y lo que no se puede afirmar universalmente.
- **Prescindible:** repetir con otras palabras la introducción del módulo antes de entrar al caso.

### Tabla
- **Bueno:** comparar dos versiones de un flujo sobre los mismos casos (caso, V1, V2, costo, latencia, regresión oculta por el promedio).
- **Prescindible:** una tabla de una sola columna o con celdas que copian un párrafo entero sin contraste comparable.

### Diagrama (SVG / HTML / CSS)
- **Bueno:** un flujo `Pregunta → Recuperación → Contexto → Respuesta` donde cambiar qué fragmentos entran actualiza qué evidencia está disponible para responder.
- **Prescindible:** tres rectángulos conectados por flechas que solo repiten el subtítulo de la sección sin mostrar datos, límites ni decisiones.

### Animación / recorrido paso a paso
- **Bueno:** un ciclo de agente (`Inspeccionar → Solicitar herramienta → Leer salida → Decidir si continuar o detenerse`) con avance manual, retroceso, reinicio y registro textual equivalente de qué cambió.
- **Prescindible:** animar en bucle un punto o brillo decorativo que no corresponde a ningún evento del modelo.

### Ejercicio
- **Bueno:** entregar un diff corto, una prueba que falla y un reporte de usuario; pedir hipótesis, prueba discriminante y comentario de revisión antes de revelar la pauta.
- **Prescindible:** una pregunta donde el distractor es absurdo o la respuesta correcta se identifica por ser la única opción larga.

## 3. Contrato de una clase y una pregunta

1. **Secuencia de clase:** pregunta concreta → ejemplo resuelto (mostrando cómo se llegó al resultado) → práctica guiada → transferencia a un caso nuevo sin solución visible antes de intentar.
2. **Duración honesta:** desglosar lectura estimada y práctica estimada por separado.
3. **Preguntas y mezcla:**
   - Distractores basados en errores reales del tema, con nivel de detalle comparable.
   - Usar IDs estables para corregir (`option.id === q.answer`), nunca el índice visual tras mezclar.
   - Mezclar con semilla persistida por intento para conservar orden al recargar o revisar.
   - Auditar ventaja por elegir siempre A, patrón A–B–C o elegir la opción más larga frente al azar esperado.
4. **Certámenes:** reservar la mayor parte del puntaje para producir, resolver o justificar un problema nuevo, no para repetir preguntas de práctica.

## 4. Accesibilidad y legibilidad

- **Teclado:** todo control interactivo (`button`, `input`, `select`, `details`) alcanzable con `Tab`, operable con `Enter`/`Espacio` y con `:focus-visible` nítido.
- **Movimiento reducido:** respetar `prefers-reduced-motion: reduce` y `[data-motion-off="1"]`; los cambios de paso deben funcionar instantáneamente sin depender de transiciones.
- **Equivalente textual:** todo diagrama o simulación incluye una descripción o estado textual equivalente (`aria-label`, `figcaption` o lista accesible).
- **No depender solo del color:** combinar color con texto, icono (`✓`/`✗`/`!`), forma o trazo.
- **Temas y tamaños:** usar variables CSS del libro (`--bg`, `--fg`, `--fg-muted`, `--accent`, `--border`, `--code-card-bg`) y comprobar los cuatro temas (`paper`, `light`, `coal`, `ayu`) en escritorio y móvil (390 px sin overflow horizontal).
- **Sin generativos ni dependencias externas:** solo HTML, CSS y SVG propios del proyecto.

## 5. Lista de verificación

1. ¿El visual aporta algo que el texto solo no muestra?
2. ¿Cada control cambia el estado real que anuncia y produce un resultado verificable?
3. ¿Se puede avanzar, retroceder y reiniciar manualmente en todo recorrido paso a paso?
4. ¿El alumno puede intentar el caso nuevo antes de ver la solución?
5. ¿Pasa sin overflow en 390 px y con contraste legible en los 4 temas?
6. ¿Se capturaron escritorio y móvil con una interacción ya ejecutada para cambios visuales?
7. ¿Están ejecutadas las pruebas unitarias, de sesgo y de navegador correspondientes?
