# Auditoría temática de Anki (A1–C2)

Inventario de las **875 tarjetas oficiales** vigentes (`619` de Vocabulario + `256` de Listening) frente al temario interno de 36 temas en `ingles/data/anki-syllabus.json`.

## Resumen por nivel

| Nivel | Vocabulario | Listening | Total | Estado de navegación temática |
| --- | ---: | ---: | ---: | --- |
| **A1** | 119 | 56 | 175 | **Piloto activo** (5 temas listos + 1 planificado) |
| **A2** | 100 | 40 | 140 | Temario interno (`planned`), acceso directo vigente |
| **B1** | 100 | 40 | 140 | Temario interno (`planned`), acceso directo vigente |
| **B2** | 100 | 40 | 140 | Temario interno (`planned`), acceso directo vigente |
| **C1** | 100 | 40 | 140 | Temario interno (`planned`), acceso directo vigente |
| **C2** | 100 | 40 | 140 | Temario interno (`planned`), acceso directo vigente |
| **Total** | **619** | **256** | **875** | **100 % con traducciones contextuales en Vocabulario** |

## Clasificación detallada de A1 (reutilización por ID)

Cada tema agrupa tarjetas existentes de `deck:a1-vocab-100` y `deck:a1-listening-40` **sin duplicar IDs ni historiales FSRS**. Vocabulario y Listening conservan sus historiales separados por mazo.

| Tema A1 | Estado | Vocabulario | Listening | Tarjetas compartidas / notas |
| --- | --- | ---: | ---: | --- |
| **La casa y sus objetos** (`la-casa`) | `ready` | 30 | 20 | 6 escenas SVG reutilizables (`20.87 KB`). Comparte `a1v-044` (`clock`) con Rutina. |
| **Familia y personas** (`familia-y-personas`) | `ready` | 15 | 10 | Comparte `a1l-037` con Comida y compras. |
| **Rutina, horas y fechas** (`rutina-y-horas`) | `ready` | 22 | 9 | Comparte `a1v-044`, `a1l-007`, `a1l-018`, `a1l-030`, `a1l-033`. |
| **Comida y compras** (`comida-y-compras`) | `ready` | 20 | 8 | Comparte `a1v-065`/`a1v-066` con Ciudad y `a1l-007`/`a1l-033`/`a1l-037`. |
| **Ciudad y direcciones** (`ciudad-y-direcciones`) | `ready` | 16 | 7 | Comparte `a1v-065`/`a1v-066`, `a1l-018`, `a1l-030`. |
| **Ropa, clima y colores** (`ropa-clima-colores`) | `planned` | — | — | Solo existen `a1v-097`/`a1v-098` (`hot`/`cold`) y `a1l-020`/`a1l-025`/`a1l-039`; se mantiene interno hasta agregar prendas y colores. |

### Tarjetas A1 sin tema (siempre accesibles vía «Repasar todo A1»)

- **Vocabulario (19):** `a1v-006` (`yes`), `a1v-007` (`no`), `a1v-040` (`bag`), `a1v-041` (`book`), `a1v-042` (`pen`), `a1v-043` (`phone`), `a1v-077` (`come`), `a1v-078` (`see`), `a1v-079` (`look`), `a1v-081` (`speak`), `a1v-089` (`like`), `a1v-090` (`want`), `a1v-091` (`good`), `a1v-092` (`bad`), `a1v-093` (`big`), `a1v-094` (`small`), `a1v-095` (`new`), `a1v-096` (`old`), `a1v-100` (`easy`).
- **Listening (7):** `a1l-017`, `a1l-019`, `a1l-020`, `a1l-022`, `a1l-025`, `a1l-034`, `a1l-035`.

## Variantes de pronunciación (fase posterior)

`resolvePronunciationVariant(preferredVariant, voices, fallbackLang)` en `ingles/js/anki-ui.js` deja preparada la asociación de variantes (`en-US`, `en-GB`) sobre la **misma tarjeta e historial FSRS**, devolviendo `{ requested, actualLang, voice, usedFallback }`. En este lote se conserva el comportamiento de voz actual (`en-US`).
