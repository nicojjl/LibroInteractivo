# NotaClave · Paquete local de evaluación reproducible (v2.4)

> **Transparencia:** este paquete ejecuta **comprobaciones deterministas sobre fixtures locales**. No realiza ni presenta salidas simuladas como llamadas reales a un modelo LLM externo.

## Contenido

- `corpus/v2.4/manifest.json` — corpus versionado (10 documentos: vigentes, obsoletos y borrador, incluidos dos pares casi idénticos: `limites-rate-v1/v2` y `politica-sesion-n14` vs `borrador`).
- `fixtures/cases.json` — 8 casos públicos + 4 casos reservados (`res-wrong-citation`, `res-near-dup-version`, `res-near-dup-draft`, `res-missing-source`).
- `run-evals.mjs` — ejecutor reproducible por criterio (`recuperacion`, `cita_exacta`, `vigencia`, `abstencion`, `regresion`).

## Comando reproducible

```bash
node ia/notaclave-eval-pack/run-evals.mjs
```

Para evaluar una entrega propia en JSON (`{ "answers": { "<caseId>": { "docId": "docs/..." | null, "answer": "..." } } }`):

```bash
node ia/notaclave-eval-pack/run-evals.mjs --submission ruta/entrega.json
```

## Automático vs. revisión humana

- **Verificación automática:** existencia del `docId`, vigencia (`status === "vigente"`), coincidencia con la fuente que respalda la afirmación, términos obligatorios y abstención explícita (`Sin evidencia suficiente`) cuando no hay fuente.
- **Revisión humana explícita:** calidad de la justificación, riesgos señalados y claridad para quien mantiene el código. Ningún caso pasa a aprobado definitivo solo con una alternativa acertada.
