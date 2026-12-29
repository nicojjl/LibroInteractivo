# Inventario y progresión A1–C2 · Anki por temas

Fecha: 2026-12-29 · Reutiliza el mismo componente desplegable dentro de cada tarjeta de nivel (`#ingles-anki`), sin cambiar de ruta, con carga bajo demanda de `ingles/data/anki-{nivel}-topics.json` y de cada diagrama SVG.

## 1. Inventario global por nivel

| Nivel | Temas `ready` | Vocab reutilizadas | Vocab nuevas | Total Vocab | Audio reutilizados | Audio nuevos | Total Audio | Total nivel | Apoyo visual SVG |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| **A1** | 6 | 119 | 16 | **135** | 56 | 6 | **62** | **197** | 6 escenas de `La casa` + `prendas-clima.svg` (`3 KB`) |
| **A2** | 6 | 100 | 12 | **112** | 40 | 6 | **46** | **158** | — |
| **B1** | 8 | 100 | 96 | **196** | 40 | 28 | **68** | **264** | `estacion-andenes.svg` + `esquina-ciudad.svg` (`6 KB`) |
| **B2** | 6 | 100 | 12 | **112** | 40 | 6 | **46** | **158** | — |
| **C1** | 6 | 100 | 12 | **112** | 40 | 6 | **46** | **158** | — |
| **C2** | 6 | 100 | 12 | **112** | 40 | 6 | **46** | **158** | — |
| **Total** | **38** | **619** | **160** | **779** | **256** | **58** | **314** | **1 093** | **9 SVGs bajo demanda** |

- **Temas en borrador (`planned`):** `0` en los 38 temas publicados; todos cuentan con tarjetas verificadas de Vocabulario y Listening.
- **Preservación de datos:** se conservaron todos los `guid` históricos (`a1v-*`, `a1l-*`, `a2v-*`, `a2l-*`, `b1v-*`, `b1l-*`, `b2v-*`, `b2l-*`, `c1v-*`, `c1l-*`, `c2v-*`, `c2l-*`), subiendo `version` para que IndexedDB actualice contenido manteniendo el historial FSRS.
- **Limpieza de metadatos:** se eliminaron los campos sintéticos defectuosos (`wordFamily`, `collocation` de relleno y `phrasalVerb` no relacionado) en A1, A2, B1, B2, C1 y C2.
- **Cobertura por modalidad:**
  - **Reconocimiento + colocaciones + notas de uso** en los 6 niveles.
  - **Producción / completar hueco** (`cardMode: "produce"` con `acceptedAnswers`) en A2, B1 y B2.
  - **Dictado con voz del navegador** (`audioMode: "browser"`, sin autoplay y transcripción oculta hasta responder) en los 6 niveles.
  - **Comprensión auditiva** (`activityType: "comprehension"` con pregunta, alternativas, pista explícita y transcripción oculta hasta comprobar) en A1–C2.
  - **Variantes `en-US` / `en-GB`:** solo se etiquetan cuando el navegador ofrece una voz real coincidente (`resolvePronunciationVariant`); el progreso FSRS es compartido entre variantes.
  - **«Estudiar todo {nivel}» y mazos importados `.apkg`:** se mantienen disponibles en todos los niveles y sin cambios de flujo.

## 2. Progresión entre niveles (qué tarea nueva podrá hacer el alumno)

| Eje temático | A1 · Nombrar y ubicar | A2 · Resolver situaciones | B1 · Explicar y coordinar | B2 · Comparar y negociar | C1 · Matizar y adaptar | C2 · Precisar tono y efecto |
| --- | --- | --- | --- | --- | --- | --- |
| **Vivienda y convivencia** | Nombra habitaciones, muebles y objetos (`La casa`). | Describe un desperfecto simple (`not working`, `broken`). | Pide una reparación, reparte tareas y reprograma visitas. | Negocia una solución fijando condiciones (`on condition that`). | Evalúa acuerdos y riesgos con cautela y salvedades (`caveat`). | Pondera tono y diplomacia en una revisión o acuerdo (`candid vs blunt`). |
| **Compras, comida y servicios** | Reconoce alimentos, precios y pedidos simples. | Pide talla, entiende condiciones de devolución (`as long as`, plazo) y cambia hora de reserva. | Contrasta cambio (`exchange`) vs reembolso (`refund`) y resuelve confusiones ofrecido/elegido. | Evalúa consumo, publicidad y reclamaciones comparando costos y valor. | Formula críticas y condiciones en registro profesional (`stop short of`). | Distingue connotación exacta (`frugal vs stingy`) según audiencia. |
| **Viajes y ciudad** | Ubica lugares y medios de transporte; sigue 2 indicaciones simples. | Pide indicaciones (`turn left at`, `straight ahead`) y maneja datos de reserva. | Interpreta anuncios con hora inicial vs confirmada, desvíos y reprogramaciones (`rebook`). | Compara impacto y viabilidad de opciones de movilidad (`carbon footprint`, `trade-off`). | Contextualiza políticas de acceso e infraestructura urbana. | Usa precisión editorial y síntesis al evaluar impactos y contradicciones. |
| **Salud, rutinas y clima** | Identifica clima, colores y prendas necesarias (`prendas-clima.svg`). | Cambia una cita médica, anota sala y hora y habla de molestias básicas. | Recomienda hábitos (`cut down on`, `get enough sleep`) y adapta planes por pronóstico. | Argumenta medidas ambientales y equilibrio trabajo-vida (`work-life balance`). | Gradúa certeza sobre hallazgos y tendencias (`tentatively`, `bear out`). | Distingue escepticismo fundado de cinismo (`skeptical vs cynical`). |
| **Estudios, trabajo y tecnología** | Reconoce objetos de clase y acciones básicas. | Organiza horarios, pide aclaración y cuenta experiencias pasadas. | Distingue requisitos de ventajas laborales y reporta fallos digitales. | Analiza fuentes, titulares engañosos y decisiones técnicas. | Adapta registro académico/ejecutivo y distingue afirmación cautelosa de categórica. | Construye síntesis matizadas (`nuanced vs vague`, `measured vs evasive`) y detecta ironía. |
| **Opinión, acuerdos y relación** | Saluda, agradece y expresa gustos básicos. | Invita (`would you like to`) y confirma planes simples. | Compara opciones, sugiere, se disculpa y discrepa con cortesía (`I see your point, but`). | Reconoce posturas opuestas, reformula (`in other words`) y negocia compromisos. | Expresa acuerdo parcial (`to some extent`), propósito y postura implícita. | Maneja implicaturas, retórica, cambios de registro e idiomatismos en contexto. |

## 3. Reglas de publicación y peso

- Todos los archivos `anki-{nivel}-topics.json` se cargan **bajo demanda** solo al desplegar el panel del nivel correspondiente (no bloquean la portada).
- Todas las escenas SVG se cargan **bajo demanda** solo al estudiar la tarjeta que las utiliza.
- Ningún binario MP3 fue agregado al repositorio; el audio reutiliza la síntesis de voz del navegador y sus controles compartidos (`Reproducir`, `Repetir`, `0.75× Lento`, `Volumen`).
