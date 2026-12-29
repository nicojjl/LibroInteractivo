# Plan e inventario · Anki B1 (Vocabulario y Listening por tema)

Fecha: 2026-12-29 · Base: `85f528a` (`main`)

## 1. Fuentes oficiales consultadas

- **Cambridge English — B1 Preliminary Vocabulary List** (formato PDF con lista principal A–Z, categorías gramaticales, ejemplos de desambiguación, phrasal verbs idiomáticos, *Appendix 1: Word Sets* y *Appendix 2: Topic Lists*):
  `https://www.cambridgeenglish.org/images/506886-b1-preliminary-vocabulary-list.pdf`
  (referenciada en resultados oficiales de `cambridgeenglish.org` — vocabulario receptivo y productivo para Reading, Listening, Writing y Speaking).
- **Cambridge English — B1 Preliminary Exam Format**:
  `https://www.cambridgeenglish.org/exams-and-tests/preliminary/exam-format/`
  - **Reading** (45 min, 6 partes, 32 preguntas): avisos, folletos, textos cortos, comprensión de ideas principales, emparejamiento y relleno de huecos.
  - **Writing** (45 min, 2 partes): correo de ~100 palabras a partir de consignas e indicaciones; artículo o historia.
  - **Listening** (~30 min, 4 partes, 25 preguntas): anuncios, diálogos breves, mensajes de voz, entrevistas y comparaciones; comprensión de idea principal, detalle, actitud e intención.
  - **Speaking** (10–12 min): entrevista, turno largo, tarea colaborativa (comparar opciones, sugerir, acordar, discrepar con cortesía) y conversación general.

> **Originalidad:** Todos los ejemplos, diálogos, anuncios, mensajes de voz, preguntas, respuestas aceptadas y notas de uso se escriben desde cero para LibroInteractivo, inspirados únicamente en los temas y tipos de tarea del formato oficial.

## 2. Inventario inicial de Anki (antes de intervenir B1)

| Nivel | Mazo Vocabulario (`deckId`) | Tarjetas | Bytes JSON | Mazo Listening (`deckId`) | Tarjetas | Bytes JSON |
| --- | --- | ---: | ---: | --- | ---: | ---: |
| A1 | `deck:a1-vocab-100` | 119 | 52 124 | `deck:a1-listening-40` | 56 | 14 370 |
| A2 | `deck:a2-vocab-100` | 100 | 49 594 | `deck:a2-listening-40` | 40 | 14 030 |
| **B1** | **`deck:b1-vocab-100`** | **100** | **54 160** | **`deck:b1-listening-40`** | **40** | **16 899** |
| B2 | `deck:b2-vocab-100` | 100 | 56 882 | `deck:b2-listening-40` | 40 | 18 717 |
| C1 | `deck:c1-vocab-100` | 100 | 65 718 | `deck:c1-listening-40` | 40 | 21 008 |
| C2 | `deck:c2-vocab-100` | 100 | 66 789 | `deck:c2-listening-40` | 40 | 20 582 |
| **Total** | | **619** | | | **256** | **875 tarjetas** |

### Diagnóstico de calidad del B1 existente
- **Sin clasificar por tema:** 100/100 tarjetas `b1v-*` y 40/40 tarjetas `b1l-*` no tenían asignación temática ni panel desplegable en `#ingles-anki`.
- **Tarjetas aprovecha­bles con limpieza necesaria:**
  - En `anki-b1-vocab.json`, las palabras base, significados y ejemplos (`word`, `meaningEs`, `example`, `exampleEs`) son útiles y se **conservan todos los `guid` (`b1v-001`…`b1v-100`)**.
  - Sin embargo, varias tarjetas arrastraban metadatos automáticos defectuosos que se limpian en los temas intervenidos:
    - `wordFamily` sintético inválido (ej. `"ambition (n), ambie (v), ambiive (adj)"`).
    - `collocation` genérico o truncado (ej. `"use \"candidate\" in context"` o `"to achieve her language"`).
    - `phrasalVerb` no relacionado pegado mecánicamente (ej. `"carry on"` en `achieve`).
- **Tarjetas generales / conectores que permanecen accesibles desde «Estudiar todo B1»:**
  - Conectores y adjetivos transversales (`although`, `however`, `therefore`, `instead`, `obvious`, `possible`, `average`, `government`, `industry`, `population`, etc.) se conservan en el mazo general con etiquetas funcionales cuando corresponde.
- **Brechas de contenido B1 Preliminary detectadas:**
  - Faltaban bloques completos de **viajes y transporte**, **rutinas/relaciones/vivienda**, **compras/comida/servicios** (incluyendo contraste *exchange* vs *refund*), **salud y hábitos**, **ocio y deporte**, y **clima/entorno**.
  - Faltaban actividades de audio B1 con formato realista: **anuncio con hora anunciada vs confirmada**, **diálogo comparando opciones**, **mensaje de voz inferencial**, **conversación de compra**, **cambio de cita**, **confusión entre lo ofrecido y lo elegido**, y **comprensión de idea principal, detalle e intención**.
  - Faltaban tarjetas de **producción / completar hueco** con variantes válidas (`acceptedAnswers`) y etiquetas transversales reutilizables (`comparar`, `opinar`, `justificar`, `sugerir`, `acordar`, `discrepar con cortesía`, `contar una experiencia`, `pedir aclaración`).

## 3. Arquitectura técnica, IDs, FSRS y funcionamiento sin conexión

- **IDs preservados:** `deck:b1-vocab-100` (`b1v-001`…) y `deck:b1-listening-40` (`b1l-001`…). `noteId` y `cardId` se derivan de `deckId + guid`, por lo que clasificar, corregir o añadir campos con `version: 3` actualiza el contenido sin borrar el historial FSRS existente.
- **Almacenamiento FSRS:** IndexedDB (`ankiDB`), compartido entre `Estudiar todo B1` y cada tema.
- **Rutas:** `#ingles-anki` sin cambios de ruta; el panel desplegable B1 reutiliza el mismo componente de A1 (`EXPANDABLE_LEVELS`, `.anki-inline-panel-shell`, `280 ms` apertura / `250 ms` cierre, `aria-expanded`, `aria-controls`, `inert`/`hidden`, restauración de foco y `scrollY`, respeto a `data-motion-on` / `data-motion-off` / `prefers-reduced-motion`).
- **Carga bajo demanda:** `ingles/data/anki-b1-topics.json` se descarga solo al abrir un panel de B1 (no se precarga en portada ni al abrir A1). Las escenas SVG de apoyo de B1 se cargan bajo demanda solo al abrir la tarjeta que las referencia.
- **Audio y variantes `en-US` / `en-GB`:** Se mantiene `audioMode: "browser"` reutilizando `speechSynthesis` (`Reproducir`, `Repetir`, `0.75× Lento`, `Volumen`), evitando agregar binarios MP3 pesados. La etiqueta `en-US` o `en-GB` se muestra **únicamente** cuando `resolvePronunciationVariant()` encuentra una voz real coincidente en el navegador; el progreso FSRS es compartido independientemente de la variante de voz.
- **Línea base del paquete offline (`sw.js`):** `440` archivos en `OFFLINE_ENGLISH_ASSETS`, `10 899 854` bytes (`10.39 MB`). `shell=907.9 KB / 1536 KB`, `núcleo JS=119.9 KB / 120 KB`.

## 4. Matriz de cobertura B1 por tema y habilidad

| Tema (`id`) | Estado objetivo | Vocab (meta) | Audio (meta) | Dictado | Comprensión | Producción / escritura | Etiquetas clave | Apoyo visual |
| --- | --- | ---: | ---: | :---: | :---: | :---: | --- | --- |
| `viajes-y-transporte` *(piloto)* | `ready` | 24 | 10 | Sí | Anuncio, diálogo, hora inicial vs confirmada | Completar expresiones y aviso | `pedir aclaración`, `reprogramar`, `contar una experiencia` | `estacion-andenes.svg` |
| `rutinas-relaciones-vivienda` | `ready` | 22 | 9 | Sí | Mensaje de voz inferencial y cambio de plan | Responder una invitación y disculparse | `sugerir`, `disculparse`, `acordar`, `reprogramar` | — |
| `compras-comida-y-servicios` | `ready` | 22 | 9 | Sí | Conversación de compra y confusión ofrecido/elegido | Pedir cambio vs devolución (`exchange` vs `refund`) | `pedir aclaración`, `comparar`, `justificar` | — |
| `salud-y-habitos` | `ready` | 18 | 8 | Sí | Cambio de cita médica e indicaciones | Recomendar hábitos | `sugerir`, `justificar`, `acordar` | — |
| `estudios-y-trabajo` | `ready` | 24 | 9 | Sí | Requisitos vs preferencias, emparejar necesidades | Completar postulación / solicitud | `opinar`, `justificar`, `contar una experiencia` | — |
| `ocio-y-deporte` | `ready` | 18 | 8 | Sí | Diálogo de 2 personas comparando opciones | Elegir actividad con pista | `comparar`, `sugerir`, `acordar`, `discrepar con cortesía` | — |
| `ciudad-y-tecnologia` | `ready` | 22 | 9 | Sí | Instrucciones digitales y servicios locales | Explicar un fallo técnico | `pedir aclaración`, `sugerir`, `justificar` | `esquina-ciudad.svg` |
| `clima-y-entorno` | `ready` | 18 | 8 | Sí | Pronóstico y cambio de actividad | Proponer alternativa por clima | `comparar`, `sugerir`, `opinar` | — |

*(Además, las tarjetas generales `b1v-*` y `b1l-*` no asignadas a un único tema siguen accesibles desde **«Estudiar todo B1»**.)*
