# Entrega y evidencia · Anki A1–C2 y Preparación B1 Preliminary

Fecha: 2026-12-29 · Rama: `main` (commits locales pendientes de push)

## 1. Resumen de lotes y SHAs

| Lote | Commit local | Alcance |
| --- | --- | --- |
| Panel inline A1 | `9bf43ac` | Despliegue dentro de tarjeta A1 con árbol vertical y estado restaurado |
| Animación A1 | `b3e35b4` | Expansión/contracción en flujo real (`280 / 250 ms`), interrupción y accesibilidad |
| Fix movimiento + specs | `85f528a` | Respeta `data-motion-on` en `.anki-shell` y adapta specs de Playwright |
| B1 Preliminary en Anki | `ebd9e7b` | 8 temas B1 (196 vocab + 68 audio), SVGs `estacion-andenes.svg` / `esquina-ciudad.svg`, etiquetas y comprensión |
| Extensión A1–C2 | `3c1ed1f` | 38 temas `ready` en los 6 niveles (1 093 tarjetas), `prendas-clima.svg`, limpieza de metadatos sintéticos |
| Sección B1 Preliminary | *(este commit)* | Diagnóstico inicial, práctica por partes, Simulacros A y B, rúbricas y revisión humana explícita |

## 2. Matriz de cobertura por nivel (Anki)

| Nivel | Temas `ready` | Vocab reutilizada | Vocab nueva | Listening (total) | Apoyo visual SVG | Bytes JSON / SVG clave |
| --- | ---: | ---: | ---: | ---: | --- | --- |
| A1 | 6 | 119 | 16 | 62 | 6 escenas `La casa` + `prendas-clima.svg` | `prendas-clima.svg` ~3 KB |
| A2 | 6 | 100 | 12 | 46 | — | carga bajo demanda |
| B1 | 8 | 100 | 96 | 68 | `estacion-andenes.svg` + `esquina-ciudad.svg` | `estacion` `3 053 B` + `ciudad` `3 044 B` |
| B2 | 6 | 100 | 12 | 46 | — | carga bajo demanda |
| C1 | 6 | 100 | 12 | 46 | — | carga bajo demanda |
| C2 | 6 | 100 | 12 | 46 | — | carga bajo demanda |
| **Total** | **38** | **619** | **160** | **314** | **9 SVGs** | **1 093 tarjetas totales** |

## 3. Matriz de Simulacros B1 Preliminary (Formas A y B)

Fuente de estructura: `https://www.cambridgeenglish.org/exams-and-tests/preliminary/format/` (consultada `2026-12-29`). Resultado presentado como **diagnóstico de preparación**, sin afiliación ni equivalencia oficial Cambridge.

| Prueba | Partes oficiales | Preguntas Forma A | Preguntas Forma B | Tiempo | Evaluación |
| --- | ---: | ---: | ---: | ---: | --- |
| **Reading** | 6 | 32 | 32 | 45 min | Automática con cita de evidencia al entregar |
| **Listening** | 4 | 25 | 25 | 30 min (máx. 2 escuchas) | Automática con transcripción y evidencia al entregar |
| **Writing** | 2 (Email + Artículo/Historia) | 2 | 2 | 45 min | **Pendiente de revisión humana** (rúbrica 4 criterios) |
| **Speaking** | 4 (Personal, Foto, Decisión, Conversación) | 4 | 4 | 10–12 min | **Pendiente de revisión humana** (simulación + consigna en pareja) |

### Auditoría automática de calidad (A y B)
- **Preguntas repetidas entre Forma A y Forma B:** `0`.
- **Distribución de claves correctas (A + B):** `a = 26`, `b = 28`, `c = 29`, `d = 7` (P2/P5 usan 4 opciones; resto 3 opciones).
- **Sesgo de opción más larga única:** reducido de **`62% (56/90)`** a **`17% (15/90)`** tras equilibrar distractores y reescribir los distractores de Reading Parte 4 con cohesión temática real.
- **Presupuesto inicial (`shell`):** **+0 B** (`907.9 KB / 1536 KB`, `núcleo JS = 119.9 KB / 120 KB`).
- **Paquete offline (`sw.js`):** `451` archivos opcionales de inglés (incluye `b1-preliminary.json`, `b1-preliminary.js`, `b1-preliminary.css`, todos los `anki-{nivel}-topics.json` y todos los SVGs).

## 4. Separación entre implementación, verificación automática y validación humana

- **Implementación:** completada en código y datos locales (`9bf43ac`..actual).
- **Verificación automática (pasada):**
  - `npm run test:ingles:anki` (9/9 suites, 10/10 en validador de mazos).
  - `npm run test:sw`, `npm run test:a11y`, `npm run test:budget`.
  - `node tools/test-ui-lote2.mjs`.
  - Playwright (`anki-listening.spec.mjs` + `anki-blood-scheduler.spec.mjs`): 4/4 aprobados.
  - Chromium end-to-end (`verify-b1p-full.mjs`): perfil limpio B1, persistencia al recargar, audio Listening, restauración de scroll, enlace desde Anki B1, Diagnóstico con error breakdown, Simulacro A ocultando transcripción/evidencia antes de entregar, persistencia al recargar, corrección al entregar, `390 px` sin overflow y verificación de activos en `sw.js`.
- **Pendiente de revisión humana / validación con estudiantes:**
  - Revisión editorial nativa/docente de los ejemplos comentados de Writing y de los 4 criterios de Speaking.
  - Calificación humana de respuestas reales de Writing y Speaking en los simulacros.
  - Prueba real con estudiantes (tiempos efectivos de 45/30/45 min, dificultad percibida comparada entre Forma A y Forma B, y escucha real de voces `en-US` / `en-GB` en distintos dispositivos).
