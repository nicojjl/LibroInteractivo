# Auditoría de Inglés por destreza (A1–C2 · Encargos 41–50)

- **Rama:** `cursos-bd-ia`
- **Validadores ejecutados (100 % en verde):** `validate-reading`, `validate-listening`, `validate-speaking`, `test-speaking-score` (64/64), `test-speaking-lexicon` (2572 palabras), `test-tts-voices`, `test-speaking-sim`, `test-writing-course` (21 tareas), `validate-exams`, `test-exam-workspace` y 9 suites Anki.

## 41 · Matriz de progresión A1–C2 (verificada sobre `ingles/data/`)

| Nivel | Reading (`lessons.json`) | Listening (`listening.json`) | Speaking (`speaking.json`) | Anki (`anki-*`) | Qué debe poder hacer el estudiante al cerrar |
|---|---|---|---|---|---|
| **A1** | 12 u. / 31 l. (`80–193 pal.`) | 4 u. / 10 l. | 4 u. / 10 l. | 100 vocab + 40 listen | Presentarse, captar horarios/lugares básicos y responder mensajes simples. |
| **A2** | 14 u. / 37 l. (`100–250 pal.`, NGSL 1.2) | 5 u. / 12 l. | 5 u. / 12 l. | 100 vocab + 40 listen | Relatar hechos cotidianos, pedir cambios sencillos y resolver trámites en tienda/servicio. |
| **B1** | 13 u. / 41 l. (`250–500 pal.`, Not Given) | 5 u. / 10 l. | 4 u. / 10 l. | 100 vocab + 40 listen | Extraer condiciones, seguir entrevistas/llamadas y proponer alternativas justificadas. |
| **B2** | 13 u. / 41 l. (`500–900 pal.`, NAWL 1.2) | 5 u. / 10 l. | 4 u. / 10 l. | 100 vocab + 40 listen | Analizar postura e inferencias, participar en reuniones técnicas y defender opciones. |
| **C1** | 12 u. / 37 l. (`900–1500 pal.`) | 5 u. / 10 l. | 4 u. / 10 l. | 100 vocab + 40 listen | Inferir actitud, cohesión compleja y matices en debates especializados (ej. IA/evaluación). |
| **C2** | 12 u. / 31 l. (`1500–2500 pal.`) | 5 u. / 10 l. | 4 u. / 10 l. | 100 vocab + 40 listen | Evaluar registros finos, omisiones documentales y sesgos con precisión léxica. |

**Hallazgos concretos observados:**
- **Sesgo de longitud en Reading:** `222/1240 (17.9%) <= 40%` — equilibrado globalmente, por unidad y por archivo.
- **Brecha de integración inter-destrezas (cerrada con encargo 42):** Reading, Listening y Speaking estaban bien validados por separado, pero faltaba una unidad modelo explícita que encadene las tres destrezas más transferencia y tarjetas Anki en un solo hilo.
- **Nomenclatura de IDs de nivel:** En `lessons.json`, A1–B1 usan `a1/a2/b1` mientras B2–C2 usan `ingles-b2/ingles-c1/ingles-c2` (documentado para evitar romper claves de progreso ya guardadas).

## 42 · Unidad integrada de referencia

Implementada en [unidad-integrada-referencia.json](file:///d:/----/opt-auditoria-0f1b6c6/ingles/data/unidad-integrada-referencia.json) (**B1 · Rescheduling an Appointment**):
1. **Reading:** Notice de *Harbour Clinic* con glosas puntuales, pregunta de detalle (excepción de tarifa) e idea principal con evidencia literal.
2. **Listening:** Mensaje de voz que cambia horario/sala (jueves 15:00, Sala 4) y ofrece alternativa si llamas antes de las 16:00 (`transcriptRevealPolicy: "after_attempt"`).
3. **Speaking:** 30 s preparación + 60 s respuesta oral, lista de autocomprobación y rúbrica `1/3/5`.
4. **Transfer:** Nuevo escenario (entrega de laboratorio de electrónica: martes 11:00 Gate A → miércoles 14:30 Gate C, regla de 12 h).
5. **Anki:** 4 expresiones reutilizables (`reschedule free of charge`, `open cancellation`, `hold a slot`, `attend a session`).

## 43–49 · Estado por destreza y simulacros

- **Reading inicial y avanzado (43–44):** 218 lecciones verificadas por `validate-reading.mjs` con cobertura léxica `>= 95–98%`, `Not Given` obligatorio desde B1 y rangos `80–2500` palabras.
- **Listening (45):** 62 lecciones A1–C2 verificadas por `validate-listening.mjs` y `test-anki-listening.mjs` (control de velocidad `0.75×/1×`, privacidad y revelación de transcripción).
- **Speaking (46):** 62 lecciones A1–C2 verificadas por `validate-speaking.mjs`, `test-speaking-score.mjs` (64/64) y `test-speaking-sim.mjs`.
- **Writing y uso de inglés (47):** 21 tareas A1–C2 verificadas por `test-writing-course.mjs`.
- **Anki (48):** 600 tarjetas de vocabulario + 240 de listening (A1–C2), FSRS con reloj fijo, importación `.apkg` segura y respaldo completo verificado.
- **Simulacros (49):** 6 niveles y 18 versiones verificadas (`validate-exams` + `test-exam-workspace`), incluyendo A2 Key (59 ítems), B2 extendido (52 ítems, 70 pts), bloqueo < 75 %, sincronización entre dos pestañas y **rúbrica formativa 0–5 declarada explícitamente** para Writing/Speaking.

## 50 · Distinción de verificación de audio

- **Comprobado automáticamente (doble de prueba / mock):** llamadas a `speechSynthesis` (`test-tts-voices.mjs`, `test-ui-lote2.mjs`), contador de reproducciones (máx. 2 escuchas persistido tras recarga), velocidad `0.75×/1×` y fallo tardío sin descontar segunda escucha (`test-exam-workspace.mjs`).
- **Pendiente de prueba humana:** reproducción audible real por altavoz/auriculares y claridad prosódica de las voces del sistema operativo del estudiante.
