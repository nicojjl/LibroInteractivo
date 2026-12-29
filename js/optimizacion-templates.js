(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});

  const DEFAULT_SECTION_ORDER = [
    "preguntaInicial",
    "intuicion",
    "notacion",
    "ejemploResuelto",
    "visualizacion",
    "practicaGuiada",
    "ejerciciosAutonomos",
    "resumen",
  ];

  const LAYOUT_PRESETS = {
    estandar: DEFAULT_SECTION_ORDER,
    grafico: [
      "preguntaInicial",
      "visualizacion",
      "intuicion",
      "notacion",
      "ejemploResuelto",
      "practicaGuiada",
      "ejerciciosAutonomos",
      "resumen",
    ],
    simplex: [
      "preguntaInicial",
      "ejemploResuelto",
      "visualizacion",
      "intuicion",
      "notacion",
      "practicaGuiada",
      "ejerciciosAutonomos",
      "resumen",
    ],
    modelamiento: [
      "preguntaInicial",
      "intuicion",
      "notacion",
      "ejemploResuelto",
      "visualizacion",
      "practicaGuiada",
      "ejerciciosAutonomos",
      "resumen",
    ],
  };

  function categoryLabel(cat) {
    if (cat === "repaso_previo") return "Repaso previo";
    if (cat === "extension") return "Extensión del curso";
    return "Oficial INF30625";
  }

  function categoryBadgeClass(cat) {
    if (cat === "repaso_previo") return "opt-badge opt-badge-prep";
    if (cat === "extension") return "opt-badge opt-badge-ext";
    return "opt-badge opt-badge-official";
  }

  function formatWeeks(weeks) {
    if (!Array.isArray(weeks) || !weeks.length) return "";
    return weeks.length === 1 ? `Semana ${weeks[0]}` : `Semanas ${weeks[0]}–${weeks[weeks.length - 1]}`;
  }

  function resolveSectionOrder(spec = {}) {
    if (Array.isArray(spec.sectionOrder) && spec.sectionOrder.length) {
      const seen = new Set();
      const custom = [];
      for (const key of spec.sectionOrder) {
        if (DEFAULT_SECTION_ORDER.includes(key) && !seen.has(key)) {
          seen.add(key);
          custom.push(key);
        }
      }
      for (const key of DEFAULT_SECTION_ORDER) {
        if (!seen.has(key)) custom.push(key);
      }
      return custom;
    }
    const mode = spec.layoutMode && LAYOUT_PRESETS[spec.layoutMode] ? spec.layoutMode : "estandar";
    return LAYOUT_PRESETS[mode];
  }

  function renderFormulaBlock(html, formula, caption = "") {
    if (!formula) return "";
    return html`
      <div class="opt-formula-wrap" role="region" aria-label="${caption || "Expresión matemática"}">
        ${caption ? html`<div class="opt-formula-caption">${caption}</div>` : ""}
        <div class="opt-formula-block" data-opt-math="block">${formula}</div>
      </div>
    `;
  }

  function renderMatrixReview(html, { caption, matrices, compact }) {
    return html`
      <div class="opt-formula-wrap opt-matrix-review">
        <h3>${caption}</h3>
        <div class="opt-matrix-parts">
          ${matrices.map(({ expression, label }) => html`
            <figure>
              <div class="opt-formula-block" data-opt-math="block">${expression}</div>
              <figcaption>${label}</figcaption>
            </figure>
          `)}
        </div>
        <p>Sistema compacto <span data-opt-math>${compact}</span></p>
      </div>
    `;
  }

  function renderModelReview(html, { caption, definitions, objective, constraints }) {
    return html`
      <div class="opt-model-review">
        <h3>${caption}</h3>
        <ul>${definitions.map(([label, equation]) => html`<li>${label} <span data-opt-math>${equation}</span></li>`)}</ul>
        <dl class="opt-model-equations">
          <div><dt>Minimizar</dt><dd><span data-opt-math>${objective}</span></dd></div>
          ${constraints.map(([formula, domain, meaning], index) => html`
            <div>
              <dt>${index === 0 ? "Sujeto a" : ""}</dt>
              <dd><span data-opt-math>${formula}</span> <span data-opt-math>${domain}</span><small>${meaning}</small></dd>
            </div>
          `)}
        </dl>
      </div>
    `;
  }

  function renderNotationRows(html, notation) {
    return html`
      <div class="opt-notation-sheet" role="group" aria-label="${notation.caption}">
        <p class="opt-notation-caption">${notation.caption}</p>
        <dl class="opt-notation-list">
          ${notation.rows.map(({ label, expression, code, description }) => html`
            <div class="opt-notation-row">
              <dt><span>${label}</span></dt>
              <dd>${code ? html`<code>${code}</code>` : html`<span data-opt-math>${expression}</span>`}</dd>
              <dd>${description}</dd>
            </div>
          `)}
        </dl>
      </div>
    `;
  }

  function renderTranslationTable(html, rows) {
    if (!Array.isArray(rows) || !rows.length) return "";
    return html`
      <div class="opt-table-wrap">
        <table class="opt-table opt-translation-table">
          <thead>
            <tr>
              <th scope="col">Enunciado</th>
              <th scope="col">Expresión matemática</th>
              <th scope="col">Rol en el modelo</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map(
              (r) => html`
                <tr>
                  <td>${r.enunciado}</td>
                  <td><span class="opt-formula-inline" data-opt-math>${r.ecuacion}</span></td>
                  <td>${r.rol || "Restricción"}</td>
                </tr>
              `
            )}
          </tbody>
        </table>
      </div>
    `;
  }

  function renderSimplexTableau(html, tableau) {
    if (!tableau || !Array.isArray(tableau.columns) || !Array.isArray(tableau.rows)) return "";
    const pRow = Number.isInteger(tableau.pivotRow) ? tableau.pivotRow : -1;
    const pCol = Number.isInteger(tableau.pivotCol) ? tableau.pivotCol : -1;
    return html`
      <div class="opt-simplex-panel">
        ${tableau.title ? html`<div class="opt-panel-title">${tableau.title}</div>` : ""}
        <div class="opt-table-wrap" tabindex="0" role="region" aria-label="Tabla de simplex desplazable">
          <table class="opt-table opt-simplex-table">
            <thead>
              <tr>
                ${tableau.columns.map((col, cIdx) => {
                  const isPCol = cIdx === pCol;
                  return html`<th scope="col" class="${isPCol ? "is-pivot-col" : ""}">${col}${isPCol ? html` <span class="opt-pivot-tag">Entra</span>` : ""}</th>`;
                })}
              </tr>
            </thead>
            <tbody>
              ${tableau.rows.map((row, rIdx) => {
                const isPRow = rIdx === pRow;
                return html`
                  <tr class="${isPRow ? "is-pivot-row" : ""}">
                    ${row.map((cell, cIdx) => {
                      const isPCol = cIdx === pCol;
                      const isPCell = isPRow && isPCol;
                      const cls = [isPRow ? "is-pivot-row" : "", isPCol ? "is-pivot-col" : "", isPCell ? "is-pivot-cell" : ""]
                        .filter(Boolean)
                        .join(" ");
                      if (cIdx === 0) {
                        return html`<th scope="row" class="${cls}">${cell}${isPRow ? html` <span class="opt-pivot-tag">Sale</span>` : ""}</th>`;
                      }
                      return html`<td class="${cls}"><code>${cell}</code>${isPCell ? html` <span class="opt-pivot-tag">Pivote</span>` : ""}</td>`;
                    })}
                  </tr>
                `;
              })}
            </tbody>
          </table>
        </div>
        ${tableau.note ? html`<p class="opt-panel-note">${tableau.note}</p>` : ""}
      </div>
    `;
  }

  function renderGraphStage(html, raw, graph) {
    if (!graph) return "";
    const vertices = Array.isArray(graph.vertices) ? graph.vertices : [];
    return html`
      <div class="opt-graph-stage">
        <div class="opt-panel-title">${graph.title || "Región factible y recta de nivel"}</div>
        <div class="opt-graph-canvas" id="${graph.mountId || "opt-graph-mount"}" role="region" aria-label="${graph.title || "Región factible"}">
          ${graph.svg ? raw(graph.svg) : html`<p class="opt-graph-placeholder">${graph.summary || "Espacio principal reservado para la región factible interactiva."}</p>`}
        </div>
        ${vertices.length
          ? html`
              <div class="opt-table-wrap" tabindex="0" role="region" aria-label="Tabla de simplex desplazable">
                <table class="opt-table">
                  <thead>
                    <tr>
                      <th scope="col">Vértice</th>
                      <th scope="col">Coordenadas</th>
                      <th scope="col">Valor objetivo Z</th>
                      <th scope="col">Estado</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${vertices.map(
                      (v) => html`
                        <tr class="${v.optimal ? "is-optimal-row" : ""}">
                          <th scope="row">${v.label}</th>
                          <td><code>${v.coords}</code></td>
                          <td><code>${v.z}</code></td>
                          <td>${v.optimal ? "Óptimo" : v.status || "Factible"}</td>
                        </tr>
                      `
                    )}
                  </tbody>
                </table>
              </div>
            `
          : ""}
      </div>
    `;
  }

  function renderBreadcrumb(html, catalog, sectionLabel) {
    return html`
      <nav class="opt-breadcrumb" aria-label="Ruta del curso">
        <a href="#${catalog.welcomeId || "optimizacion-bienvenida"}">Optimización (INF30625)</a>
        <span aria-hidden="true"> / </span>
        <span>${sectionLabel}</span>
      </nav>
    `;
  }

  function renderLesson(catalog, lesson, spec = {}) {
    const { html, raw } = PyBook._ctx;
    const layoutMode = spec.layoutMode || "estandar";
    const pilot = lesson.lessonPilot || spec.lessonPilot;
    const sequence = lesson.sequence;
    const order = spec.lessonPilot ? DEFAULT_SECTION_ORDER : resolveSectionOrder(spec);
    const modGlossary = spec.introduccion?.glossaryTerms?.length
      ? spec.introduccion.glossaryTerms
      : (OPT_MODULE_GLOSSARY[lesson.moduleCode] || []);
    const hasGlossary = modGlossary.length > 0;
    const officialTags = (lesson.officialIds || []).length
      ? lesson.officialIds.map((id) => html`<span class="opt-tag">${id}</span>`)
      : [];

    const blocks = {
      preguntaInicial: () => {
        const q = spec.preguntaInicial || {
          prompt: lesson.objetivoVerificable,
          context: `En esta clase abordarás ${lesson.rawTitle.toLowerCase()} desde un problema concreto de ingeniería.`,
        };
        return html`
          <section class="callout opt-block opt-block-pregunta" data-opt-section="preguntaInicial">
            <header class="opt-question-heading">
              <span class="opt-question-icon" aria-hidden="true">?</span>
              <h2>Situación problema</h2>
            </header>
            <p class="opt-question-prompt">${pilot?.motivation || q.prompt}</p>
            ${q.context ? html`<p class="opt-question-context">${q.context}</p>` : ""}
            ${q.dataTable ? html`
              <div class="opt-table-wrap opt-data-table-wrap" role="region" aria-label="${q.dataTable.caption || "Datos del problema"}">
                <table class="opt-table opt-data-table">
                  ${q.dataTable.caption ? html`<caption>${q.dataTable.caption}</caption>` : ""}
                  <thead>
                    <tr>
                      ${q.dataTable.columns.map((col) => html`<th scope="col">${col}</th>`)}
                    </tr>
                  </thead>
                  <tbody>
                    ${q.dataTable.rows.map((row) => html`
                      <tr>
                        ${row.map((cell, idx) => idx === 0
                          ? html`<th scope="row">${cell}</th>`
                          : html`<td data-label="${q.dataTable.columns[idx]}">${cell}</td>`)}
                      </tr>
                    `)}
                  </tbody>
                </table>
              </div>
              ${q.dataTable.note ? html`<p class="opt-data-table-note">${q.dataTable.note}</p>` : ""}
            ` : ""}
            ${q.translationRows ? renderTranslationTable(html, q.translationRows) : ""}
          </section>
        `;
      },
      intuicion: () => {
        const text = spec.intuicion || `La idea central de ${lesson.rawTitle} es traducir restricciones operativas y una meta cuantificable en una estructura matemática verificable.`;
        return html`
          <section class="opt-meta-card opt-block opt-block-intuicion" data-opt-section="intuicion">
            <h2>Intuición</h2>
            <p>${text}</p>
          </section>
        `;
      },
      notacion: () => {
        const n = spec.notacion || {};
        return html`
          <section class="opt-meta-card opt-block opt-block-notacion ${layoutMode === "modelamiento" ? "opt-focus-primary" : ""}" data-opt-section="notacion">
            <h2>Formulación y notación</h2>
            ${n.summary ? html`<p>${n.summary}</p>` : ""}
            ${n.model ? renderModelReview(html, { ...n.model, caption: n.caption }) : n.matrices ? renderMatrixReview(html, n) : n.rows?.length
              ? renderNotationRows(html, n) : renderFormulaBlock(html, n.formula, n.caption || "Modelo matemático")}
            ${renderTranslationTable(html, n.translationRows)}
          </section>
        `;
      },
      ejemploResuelto: () => {
        const ex = spec.ejemploResuelto || {};
        const steps = Array.isArray(ex.steps) ? ex.steps : [];
        return html`
          <section class="opt-meta-card opt-block opt-block-ejemplo ${layoutMode === "simplex" ? "opt-focus-primary" : ""}" data-opt-section="ejemploResuelto">
            <h2>Ejemplo resuelto</h2>
            ${ex.statement ? html`<p>${ex.statement}</p>` : ""}
            ${renderSimplexTableau(html, ex.tableau)}
            ${steps.length ? html`<ol class="opt-step-list">${steps.map((s) => html`<li>${s}</li>`)}</ol>` : ""}
            ${ex.conclusion ? html`<p class="opt-conclusion"><strong>Conclusión:</strong> ${ex.conclusion}</p>` : ""}
            ${sequence ? html`
              <h3>Caso resuelto paso a paso</h3>
              <p>${sequence.full.statement}</p>
              <p>${sequence.full.prompt}</p>
              <p><strong>Resultado</strong> ${sequence.full.answer}</p>
              ${sequence.contrast ? html`
                <div class="opt-ex-card" data-opt-self-explain>
                  <p class="opt-review-kicker">Explica y compara</p>
                  <p>${sequence.explanation.prompt}</p>
                  <details><summary>Ver justificación</summary><p>${sequence.explanation.answer}</p></details>
                  <p><strong>Caso de contraste</strong> ${sequence[sequence.contrast.stage].statement}</p>
                  <p>${sequence.contrast.question}</p>
                  <details><summary>Ver comparación</summary>
                    <p>${sequence[sequence.contrast.stage].answer}</p>
                    <p>${sequence.contrast.answer}</p>
                  </details>
                </div>` : ""}` : ""}
          </section>
        `;
      },
      visualizacion: () => {
        const viz = spec.visualizacion || {
          title: `Visualización · ${lesson.code}`,
          summary: `Espacio visual para explorar ${lesson.rawTitle}.`,
        };
        if (viz.interactiveMountId) {
          return html`
            <section class="opt-meta-card opt-block opt-block-visualizacion" data-opt-section="visualizacion">
              <h2>${viz.title || "Visualización interactiva"}</h2>
              ${viz.summary ? html`<p>${viz.summary}</p>` : ""}
              ${PyBook.optVisualizations?.render(html, viz.interactiveMountId) ?? html`<div id="${viz.interactiveMountId}" class="opt-interactive-mount"></div>`}
            </section>
          `;
        }
        return html`
          <section class="opt-block opt-block-visualizacion ${layoutMode === "grafico" ? "opt-focus-primary" : ""}" data-opt-section="visualizacion">
            ${viz.tableau ? renderSimplexTableau(html, viz.tableau) : renderGraphStage(html, raw, viz)}
          </section>
        `;
      },
      practicaGuiada: () => {
        const g = spec.practicaGuiada || {
          prompt: lesson.practica,
          hint: "Verifica unidades, sentido de desigualdades y variables básicas antes de iterar.",
        };
        return html`
          <section class="opt-meta-card opt-block opt-block-practica" data-opt-section="practicaGuiada">
            <h2>Comprobación guiada</h2>
            <p>${g.prompt}</p>
            ${g.interactiveMountId ? (PyBook.optVisualizations?.render(html, g.interactiveMountId) ?? html`<div id="${g.interactiveMountId}" class="opt-interactive-mount"></div>`) : ""}
            ${g.hint ? html`<details class="opt-hint-details"><summary>Ver pista</summary><p>${g.hint}</p></details>` : ""}
          </section>
        `;
      },
      ejerciciosAutonomos: () => {
        if (spec.ejerciciosMountId) {
          return html`
            <section class="opt-meta-card opt-block opt-block-autonomos" data-opt-section="ejerciciosAutonomos" data-opt-activity="${lesson.ejercicioComprobacion}">
              <h2>Ejercicios autónomos</h2>
              <div id="${spec.ejerciciosMountId}" class="opt-interactive-mount"></div>
            </section>
          `;
        }
        const items = Array.isArray(spec.ejerciciosAutonomos) && spec.ejerciciosAutonomos.length
          ? spec.ejerciciosAutonomos
          : [{ id: lesson.ejercicioComprobacion, prompt: lesson.objetivoVerificable }];
        return html`
          <section class="opt-meta-card opt-block opt-block-autonomos" data-opt-section="ejerciciosAutonomos" data-opt-activity="${lesson.ejercicioComprobacion}">
            <h2>Ejercicios autónomos</h2>
            <ul class="opt-exercise-list">
              ${items.map(
                (item) => html`<li><code>${item.id}</code> — ${item.prompt}</li>`
              )}
            </ul>
          </section>
        `;
      },
      resumen: () => {
        const points = pilot?.recap || (Array.isArray(spec.resumen) && spec.resumen.length
          ? spec.resumen
          : [
              `Objetivo: ${lesson.objetivoVerificable}`,
              `Práctica asociada: ${lesson.practica}`,
              `Evaluación: ${lesson.evaluacion}`,
            ]);
        return html`
          <section class="callout opt-block opt-block-resumen" data-opt-section="resumen">
            <h2>Resumen y cierre</h2>
            <ul class="opt-summary-list">
              ${points.map((point) => html`
                <li>
                  <span class="opt-summary-check" aria-hidden="true">✓</span>
                  <div>${point.title ? html`<strong>${point.title}</strong>` : ""}<p>${point.text ?? point}</p></div>
                </li>
              `)}
            </ul>
            ${lesson.practiceRoute ? html`<p><a href="#${lesson.practiceRoute}">Practicar · ${lesson.practica}</a></p>` : ""}
            ${spec.cierre ? html`<p class="opt-cierre-note">${spec.cierre.replace(/^Cierre:\s*/i, "")}</p>` : ""}
            ${spec.nextLesson && !pilot ? html`<p><a href="#${spec.nextLesson.id}" class="code-btn opt-primary-btn opt-continue">✓ Marcar completada y continuar <span aria-hidden="true">→</span></a></p>` : ""}
          </section>
        `;
      },
    };

    const renderedSections = order
      .filter((key) => {
        if (spec.hiddenSections && spec.hiddenSections.includes(key)) return false;
        return typeof blocks[key] === "function";
      })
      .map((key) => html`${blocks[key]()}
        ${key === "ejemploResuelto" && sequence ? html`
          <section class="opt-meta-card opt-block" data-opt-section="ejemploIncompleto">
            <h2>Completa el paso</h2>
            <p>${sequence.guided.statement}</p>
            <p>${sequence.guided.prompt}</p>
            <details><summary>Comparar con el paso resuelto</summary><p>${sequence.guided.answer}</p></details>
            ${sequence.contrast ? "" : html`<p>${sequence.explanation.prompt}</p>
            <details><summary>Comparar con la explicación experta</summary><p>${sequence.explanation.answer}</p></details>`}
          </section>` : ""}
        ${key === "ejerciciosAutonomos" && lesson.miniLab ? html`
          <section class="opt-meta-card opt-block" data-opt-mini-lab>
            <h2>Mini-lab de Python</h2>
            <button type="button" class="code-btn" data-opt-mini-lab-open>Empezar práctica</button>
            <p role="status" aria-live="polite"></p>
          </section>` : ""}
        ${key === "ejerciciosAutonomos" && lesson.extension ? html`
          <section class="opt-meta-card opt-block" data-opt-section="extension">
            <h2>${lesson.extension.title}</h2>
            <p>${lesson.extension.example}</p>
            <p>${lesson.extension.rule}</p>
            <p class="opt-review-kicker">Práctica de aplicación</p><p>${lesson.extension.practice}</p>
            <details><summary>Ver solución</summary><p>${lesson.extension.answer}</p></details>
          </section>` : ""}
        ${key === "ejerciciosAutonomos" && (sequence || pilot) ? html`
          <div class="opt-closing-pair">
            ${sequence ? html`
              <section class="opt-meta-card opt-block opt-block-transferencia" data-opt-section="problemaTransferencia">
                <h2>Problema nuevo sin pistas</h2>
                ${sequence.new.level ? html`<p class="opt-review-kicker">Transferencia ${sequence.new.level}</p>` : ""}
                <p>${sequence.new.statement}</p>
                <p>${sequence.new.prompt}</p>
                <details><summary>Verificar después de resolver</summary><p>${sequence.new.answer}</p></details>
              </section>` : ""}
            ${pilot ? html`
              <section class="opt-meta-card opt-block opt-block-error" data-opt-section="errorComun" aria-label="Error común">
                ${spec.lessonPilot ? html`<h2>Error común</h2>` : html`<p class="opt-review-kicker">Error común</p>`}
                ${pilot.errorId ? renderRemediation(catalog, pilot) : html`<p>${pilot.error}</p>`}
              </section>` : ""}
          </div>` : ""}
        ${key === "resumen" && pilot ? html`
          <section class="opt-meta-card opt-block" data-opt-section="ticketSalida">
            <h2>Ticket de salida</h2>
            <ol>${pilot.ticket.map(([prompt, answer]) => html`<li>
              <p>${prompt}</p><details><summary>Ver respuesta</summary><p>${answer}</p></details>
            </li>`)}</ol>
            ${spec.nextLesson ? html`<a href="#${spec.nextLesson.id}" class="code-btn opt-primary-btn opt-continue">✓ Marcar completada y continuar →</a>` : ""}
          </section>` : ""}
        ${key === "ejemploResuelto" && spec.guidedProof ? html`
          <details class="opt-meta-card opt-block" data-opt-proof>
            <summary>Demostración guiada · ${spec.guidedProof.title}</summary>
            <p>${spec.guidedProof.claim}</p>
            <ol>${spec.guidedProof.gaps.map((gap, i) => html`<li>
              <label>${gap}<textarea class="opt-solver-textarea" rows="2"></textarea></label>
              <details><summary>Ver este paso</summary><p>${spec.guidedProof.solution[i]}</p></details>
            </li>`)}</ol>
            <p><strong>Demuestra o refuta</strong> ${spec.guidedProof.challenge}</p>
            <details><summary>Ver pauta</summary><p>${spec.guidedProof.answer}</p></details>
          </details>` : ""}
        ${key === "ejemploResuelto" && spec.advancedNote ? html`
          <details class="opt-meta-card opt-block" id="${spec.advancedNote.id || "extension-avanzada"}">
            <summary>Extensión avanzada · ${spec.advancedNote.title}</summary>
            ${spec.advancedNote.paragraphs.map((paragraph) => html`<p>${paragraph}</p>`)}
            ${spec.advancedNote.code ? html`<pre><code class="language-python">${spec.advancedNote.code}</code></pre>` : ""}
            ${spec.advancedNote.prompt ? html`<p>${spec.advancedNote.prompt}</p>
              <details><summary>Ver respuesta</summary><p>${spec.advancedNote.answer}</p></details>` : ""}
            ${spec.advancedNote.link ? html`<a href="#${spec.advancedNote.link.id}">${spec.advancedNote.link.label}</a>` : ""}
          </details>` : ""}
        ${key === "ejemploResuelto" && spec.computationalPrimer ? html`
          <section class="opt-meta-card opt-block" aria-label="${spec.computationalPrimer.title}">
            <h2>${spec.computationalPrimer.title}</h2>
            <ol>${spec.computationalPrimer.steps.map((step) => html`<li>${step}</li>`)}</ol>
            <pre><code class="language-python">${spec.computationalPrimer.code}</code></pre>
          </section>` : ""}`);

    return html`
      <article class="opt-lesson-shell opt-layout-${layoutMode}">
        ${renderBreadcrumb(html, catalog, lesson.moduleTitle)}
        <header class="opt-lesson-header">
          <div class="opt-lesson-badges opt-header-meta">
            <span class="${categoryBadgeClass(lesson.category)}">${categoryLabel(lesson.category)}</span>
            <span class="opt-tag">${formatWeeks(lesson.weeks)}</span>
            ${officialTags}
            <a class="opt-header-glossary" href="#opt-glosario">Glosario</a>
          </div>
          <h1>${lesson.title}</h1>
          ${lesson.alignment ? html`<p class="opt-lead">${lesson.objetivoVerificable}</p>` : ""}
          ${pilot ? "" : html`<p class="opt-prereq-inline">
            <strong>Prerrequisitos:</strong> ${(lesson.prerrequisitos || []).join(" · ") || "Ninguno"}
          </p>`}
        </header>
        <div class="opt-sections-flow" ${pilot ? html`data-opt-pilot="v2"` : ""}>
          ${pilot ? html`<details class="opt-prereq-details" data-opt-section="mapaPrerrequisitos">
            <summary>Prerrequisitos (${lesson.prerequisiteMap.length})</summary>
            <ul>${lesson.prerequisiteMap.map(({ source, skill }) => html`<li>
              ${source.startsWith("O") ? html`<a href="#opt-${source.toLowerCase()}">${source}</a>` : html`<strong>${source}</strong>`}
              <span> · ${skill}</span>
            </li>`)}</ul>
          </details>` : ""}
          ${spec.introduccion ? html`
            <section class="opt-introduction" aria-label="Desarrollo del ejemplo" data-opt-intro>
              <div class="opt-intro-header-row">
                <h2>${spec.introduccion.heading || "Del problema a la formulación"}</h2>
                ${hasGlossary ? html`
                  <button type="button" class="code-btn opt-gloss-toggle" data-opt-gloss-toggle aria-expanded="false" aria-controls="opt-gloss-panel-${lesson.id}">
                    Glosario de la clase (${modGlossary.length})
                  </button>` : ""}
              </div>
              <p class="opt-intro-lead">${spec.introduccion.lead}</p>
              <div class="opt-intro-layout ${lesson.id === "opt-o0-2" ? "has-aside" : ""}" data-opt-intro-layout>
                <div class="opt-intro-reading">
                  ${spec.introduccion.sections.map(({ title, question, paragraphs, mountId, summaryNote, retrieval }, idx) => html`
                    <section class="opt-intro-tramo" data-tramo="${idx + 1}">
                      <h3>${title}</h3>
                      ${question ? html`<p class="opt-tramo-question"><strong>Pregunta guía:</strong> ${question}</p>` : ""}
                      ${paragraphs.map((paragraph) => html`<p>${paragraph}</p>`)}
                      ${mountId ? html`<div id="${mountId}" class="opt-tramo-mount"></div>` : ""}
                      ${retrieval ? html`
                        <div class="opt-mini-check opt-retrieval-box" data-opt-retrieval>
                          <p class="opt-review-kicker">Recuperación activa</p>
                          <p>${retrieval.prompt}</p>
                          <label class="sr-only" for="ret-${lesson.id}-${idx}">Tu motivo antes de ver la pauta</label>
                          <textarea id="ret-${lesson.id}-${idx}" class="opt-solver-textarea" rows="2" placeholder="Escribe primero tu respuesta y el motivo…"></textarea>
                          <div class="opt-guided-actions">
                            ${retrieval.hint ? html`<details class="opt-visual-alt"><summary>Ver pista</summary><p>${retrieval.hint}</p></details>` : ""}
                            <button type="button" class="code-btn" data-opt-reveal>Comprobar pauta</button>
                          </div>
                          <div class="opt-retrieval-answer" data-opt-answer hidden>
                            <p><strong>Pauta:</strong> ${retrieval.answer}</p>
                          </div>
                        </div>` : ""}
                      ${idx === spec.introduccion.sections.length - 1 && !retrieval && OPT_INTRO_RETRIEVAL[lesson.id] ? (() => {
                      const ret = OPT_INTRO_RETRIEVAL[lesson.id];
                      return html`
                        <div class="opt-mini-check opt-retrieval-box" data-opt-retrieval>
                          <p class="opt-review-kicker">Recuperación activa · ${lesson.code}</p>
                          <p>${ret.prompt}</p>
                          <label class="sr-only" for="ret-auto-${lesson.id}">Tu motivo antes de ver la pauta</label>
                          <textarea id="ret-auto-${lesson.id}" class="opt-solver-textarea" rows="2" placeholder="Escribe primero tu respuesta y el motivo…"></textarea>
                          <div class="opt-guided-actions">
                            <details class="opt-visual-alt"><summary>Ver pista</summary><p>${ret.hint}</p></details>
                            <button type="button" class="code-btn" data-opt-reveal>Comprobar pauta</button>
                          </div>
                          <div class="opt-retrieval-answer" data-opt-answer hidden>
                            <p><strong>Pauta:</strong> ${ret.answer}</p>
                          </div>
                        </div>`;
                    })() : ""}
                    ${summaryNote ? html`<p class="opt-tramo-takeaway"><strong>Idea clave:</strong> ${summaryNote}</p>` : ""}
                    </section>
                  `)}
                </div>
                ${(lesson.id === "opt-o0-2" || hasGlossary) ? html`
                <aside class="opt-intro-aside ${lesson.id === "opt-o0-2" ? "" : "is-glossary-drawer"}" aria-label="Apoyo visual y glosario" id="opt-gloss-panel-${lesson.id}" ${lesson.id === "opt-o0-2" ? "" : "hidden"}>
                  ${lesson.id === "opt-o0-2" ? html`
                    <figure class="opt-intro-figure">
                      <img src="optimizacion/semiplano.svg" width="300" height="328"
                        alt="Región factible triangular 2x₁ + x₂ ≤ 10 en el primer cuadrante con vértices (0,0), (5,0) y (0,10). Eje horizontal x₁ (flujo 1), eje vertical x₂ (flujo 2). Se distinguen (2,3) dentro (uso 7), (3,4) en el borde (uso 10) y (4,4) fuera (uso 12).">
                      <figcaption>Gráfico de <code>2x₁ + x₂ ≤ 10</code>: (2, 3) dentro, (3, 4) borde y (4, 4) fuera.</figcaption>
                    </figure>` : ""}
                  <div class="opt-intro-gloss-box" data-opt-gloss-box hidden></div>
                  ${lesson.id === "opt-o0-2" && spec.introduccion.summary?.length ? html`
                  <div class="opt-intro-map">
                    <p class="opt-review-kicker">Claves del ejemplo</p>
                    <dl>${spec.introduccion.summary.map((item) => {
                      const colon = item.indexOf(": ");
                      return html`<div><dt>${item.slice(0, colon)}</dt><dd>${item.slice(colon + 2)}</dd></div>`;
                    })}</dl>
                  </div>` : ""}
                </aside>` : ""}
              </div>
              ${spec.introduccion.summary?.length && lesson.id !== "opt-o0-2" ? html`
                <div class="opt-intro-map opt-intro-summary-strip" aria-label="Claves del ejemplo">
                  <p class="opt-review-kicker">Claves del ejemplo</p>
                  <dl>${spec.introduccion.summary.map((item) => {
                    const colon = item.indexOf(": ");
                    return html`<div><dt>${item.slice(0, colon)}</dt><dd>${item.slice(colon + 2)}</dd></div>`;
                  })}</dl>
                </div>` : ""}
            </section>
          ` : ""}
          ${renderedSections}
        </div>
      </article>
    `;
  }

  function renderRemediation(catalog, option) {
    const mistake = catalog.misconceptions?.[option?.errorId];
    if (!mistake) return "";
    const { html } = PyBook._ctx;
    const unit = mistake.lesson.split("-")[0].toLowerCase();
    return html`
      <p><strong>Qué revisar</strong> ${mistake.title}.</p>
      <p><a href="#opt-${mistake.lesson.toLowerCase()}">Repasar <code>${mistake.lesson}</code></a> ·
        <a href="#opt-${unit}-prep">Practicar <code>${mistake.practice}</code></a></p>`;
  }

  function renderPrep(catalog, prepSpec) {
    const { html } = PyBook._ctx;
    const targetHref = prepSpec.targetId ? `#${prepSpec.targetId}` : `#${catalog.welcomeId || "optimizacion-bienvenida"}`;
    return html`
      <article class="opt-lesson-shell opt-template-prep">
        ${renderBreadcrumb(html, catalog, "Preparación evaluativa")}
        <header class="opt-lesson-header">
          <div class="opt-lesson-badges">
            <span class="opt-badge opt-badge-prep">Preparación</span>
            ${prepSpec.week ? html`<span class="opt-tag">Semana ${prepSpec.week}</span>` : ""}
          </div>
          <h1>${prepSpec.title}</h1>
          <p class="opt-lead">${prepSpec.summary || "Guía de repaso y verificación previa a la evaluación."}</p>
        </header>
        <section class="opt-meta-grid">
          <div class="opt-meta-card">
            <h2>Lista de verificación</h2>
            <ul>${(prepSpec.checklist || []).map((item) => html`<li>${item}</li>`)}</ul>
          </div>
          <div class="opt-meta-card">
            <h2>Errores frecuentes a evitar</h2>
            <ul>${(prepSpec.pitfalls || []).map((item) => html`<li>${item}</li>`)}</ul>
          </div>
        </section>
        ${prepSpec.warmupFormula ? renderFormulaBlock(html, prepSpec.warmupFormula, "Ejercicio de calentamiento") : ""}
        <p><a href="${targetHref}" class="code-btn opt-primary-btn">Ir a la evaluación →</a></p>
      </article>
    `;
  }

  function renderControl(catalog, ctrl, spec = {}) {
    const { html } = PyBook._ctx;
    const unitLinks = (ctrl.units || []).map((unitCode) => {
      const mod = (catalog.modules || []).find((m) => m.code === unitCode);
      const targetId = mod?.lessons?.[0]?.id || catalog.welcomeId || "optimizacion-bienvenida";
      return html`<li><a href="#${targetId}">${mod ? mod.title : unitCode}</a></li>`;
    });
    const questions = Array.isArray(spec.items) ? spec.items : [
      { label: "Ítem 1 · Modelamiento y formulación", points: 50, prompt: ctrl.focus },
      { label: "Ítem 2 · Resolución y verificación", points: 50, prompt: "Justifica cada paso y verifica factibilidad e interpretación." },
    ];
    return html`
      <article class="opt-lesson-shell opt-template-control">
        ${renderBreadcrumb(html, catalog, "Controles (Con · 50%)")}
        <header class="opt-lesson-header">
          <div class="opt-lesson-badges">
            <span class="opt-badge opt-badge-official">Control ${ctrl.code}</span>
            <span class="opt-tag">Semana ${ctrl.week}</span>
            ${(ctrl.officialIds || []).map((id) => html`<span class="opt-tag">${id}</span>`)}
          </div>
          <h1>${ctrl.title}</h1>
          <p class="opt-lead">Regla INF30625: promedio de controles Con ≥ 50 para aprobar el componente teórico.</p>
        </header>
        <section class="opt-meta-grid">
          <div class="opt-meta-card">
            <h2>Unidades evaluadas</h2>
            <ul>${unitLinks}</ul>
          </div>
          <div class="opt-meta-card">
            <h2>Estructura del control</h2>
            <ul>
              ${questions.map((q) => html`<li><strong>${q.label}</strong> (${q.points} pts): ${q.prompt}</li>`)}
            </ul>
          </div>
        </section>
        ${spec.prepId ? html`<p><a href="#${spec.prepId}" class="code-btn">Abrir guía de preparación</a></p>` : ""}
      </article>
    `;
  }

  function renderResult(catalog, resultSpec) {
    const { html } = PyBook._ctx;
    const score = Number(resultSpec.score ?? 0);
    const minPass = Number(resultSpec.minPass ?? 50);
    const passed = score >= minPass;
    const criteria = Array.isArray(resultSpec.criteria) ? resultSpec.criteria : [];
    return html`
      <article class="opt-lesson-shell opt-template-result">
        ${renderBreadcrumb(html, catalog, "Resultado e informe")}
        <header class="opt-lesson-header">
          <div class="opt-lesson-badges">
            <span class="${passed ? "opt-badge opt-badge-official" : "opt-badge opt-badge-ext"}">${passed ? "Aprobado" : "Requiere refuerzo"}</span>
            <span class="opt-tag">Puntaje: ${score}/100 (mínimo ${minPass})</span>
          </div>
          <h1>${resultSpec.title}</h1>
        </header>
        ${criteria.length
          ? html`
              <div class="opt-table-wrap" tabindex="0" role="region" aria-label="Tabla de simplex desplazable">
                <table class="opt-table">
                  <thead>
                    <tr>
                      <th scope="col">Criterio</th>
                      <th scope="col">Puntaje</th>
                      <th scope="col">Retroalimentación</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${criteria.map(
                      (c) => html`
                        <tr>
                          <th scope="row">${c.name}</th>
                          <td><code>${c.earned}/${c.max}</code></td>
                          <td>${c.feedback}</td>
                        </tr>
                      `
                    )}
                  </tbody>
                </table>
              </div>
            `
          : ""}
        ${Array.isArray(resultSpec.nextSteps) && resultSpec.nextSteps.length
          ? html`
              <section class="callout">
                <div class="callout-title">Siguientes pasos recomendados</div>
                <ul>${resultSpec.nextSteps.map((s) => html`<li>${s}</li>`)}</ul>
              </section>
            `
          : ""}
      </article>
    `;
  }

  function renderProject(catalog, proj, spec = {}) {
    const { html } = PyBook._ctx;
    const unitLinks = (proj.units || []).map((unitCode) => {
      const mod = (catalog.modules || []).find((m) => m.code === unitCode);
      const targetId = mod?.lessons?.[0]?.id || catalog.welcomeId || "optimizacion-bienvenida";
      return html`<li><a href="#${targetId}">${mod ? mod.title : unitCode}</a></li>`;
    });
    const rubric = Array.isArray(spec.rubric) && spec.rubric.length
      ? spec.rubric
      : [
          { criterion: "Formulación matemática exacta", weight: "35%" },
          { criterion: "Implementación reproducible en Python", weight: "35%" },
          { criterion: "Análisis de resultados e interpretación", weight: "30%" },
        ];
    return html`
      <article class="opt-lesson-shell opt-template-project">
        ${renderBreadcrumb(html, catalog, "Proyectos aplicados (Pro · 50%)")}
        <header class="opt-lesson-header">
          <div class="opt-lesson-badges">
            <span class="opt-badge opt-badge-official">Proyecto ${proj.code}</span>
            <span class="opt-tag">Semana ${proj.week}</span>
            ${(proj.officialIds || []).map((id) => html`<span class="opt-tag">${id}</span>`)}
          </div>
          <h1>${proj.title}</h1>
          <p class="opt-lead">Regla INF30625: promedio de proyectos Pro ≥ 50 y reproducibilidad computacional completa.</p>
        </header>
        <section class="opt-meta-grid">
          <div class="opt-meta-card">
            <h2>Unidades integradas</h2>
            <ul>${unitLinks}</ul>
          </div>
          <div class="opt-meta-card">
            <h2>Entregables esperados</h2>
            <ul>${(proj.deliverables || []).map((d) => html`<li>${d}</li>`)}</ul>
          </div>
        </section>
        <div class="opt-table-wrap" tabindex="0" role="region" aria-label="Tabla de simplex desplazable">
          <table class="opt-table">
            <thead>
              <tr>
                <th scope="col">Criterio de rúbrica</th>
                <th scope="col">Ponderación</th>
              </tr>
            </thead>
            <tbody>
              ${rubric.map(
                (r) => html`
                  <tr>
                    <th scope="row">${r.criterion}</th>
                    <td><code>${r.weight}</code></td>
                  </tr>
                `
              )}
            </tbody>
          </table>
        </div>
      </article>
    `;
  }

  async function mountOptStepper(root, animation) {
    if (!root || !animation) return;
    root.classList.add("pb-stepper", "opt-stepper");
    if (typeof PyBook.mountStepper !== "function" && typeof PyBook.ensureWidgets === "function") {
      await PyBook.ensureWidgets(["stepper"]);
    }
    if (typeof PyBook.mountStepper === "function" && root.isConnected !== false) {
      PyBook.mountStepper(root, {
        eyebrow: "Optimización · Animación didáctica",
        allowStepPlayback: true,
        ...animation,
      });
    }
  }

  function mountIntroGlossary(article, catalog, glossaryTerms) {
    if (!article || !Array.isArray(glossaryTerms) || !glossaryTerms.length) return;
    const intro = article.querySelector("[data-opt-intro]");
    if (!intro || intro.dataset.glossBound) return;
    intro.dataset.glossBound = "1";
    const layout = intro.querySelector("[data-opt-intro-layout]");
    const aside = intro.querySelector(".opt-intro-aside");
    const box = intro.querySelector("[data-opt-gloss-box]");
    const toggle = intro.querySelector("[data-opt-gloss-toggle]");
    if (!layout || !aside || !box) return;

    const catByName = new Map((catalog?.glossary || []).map((g) => [g.term.toLowerCase(), g]));
    const defs = glossaryTerms.map((item) => {
      const term = typeof item === "string" ? item : item.term;
      const fromCat = catByName.get(term.toLowerCase());
      return {
        term,
        english: (typeof item === "object" && item.english) || fromCat?.english || "",
        definition: (typeof item === "object" && item.definition) || fromCat?.definition || "",
        lessonId: (typeof item === "object" && item.lessonId) || fromCat?.lessonId || "opt-glosario",
      };
    });
    const byTerm = new Map(defs.map((d) => [d.term.toLowerCase(), d]));
    let lastTrigger = null;
    let inlineNode = null;

    function isNarrow() {
      return intro.getBoundingClientRect().width < 580 || window.innerWidth < 680;
    }

    function clearInline() {
      if (inlineNode) { inlineNode.remove(); inlineNode = null; }
    }

    function closeGlossary({ returnFocus = false } = {}) {
      clearInline();
      box.hidden = true;
      box.replaceChildren();
      if (!layout.classList.contains("has-aside")) {
        aside.hidden = true;
      }
      layout.classList.remove("is-glossary-open");
      if (toggle) toggle.setAttribute("aria-expanded", "false");
      if (returnFocus && lastTrigger && lastTrigger.isConnected) lastTrigger.focus();
      lastTrigger = null;
    }

    function buildDefCard(entry, showIndexBtn = false) {
      const card = document.createElement("div");
      card.className = "opt-gloss-card";
      card.setAttribute("role", "region");
      card.setAttribute("aria-label", entry ? `Definición: ${entry.term}` : "Índice de términos");

      const head = document.createElement("div");
      head.className = "opt-gloss-card-head";
      const strong = document.createElement("strong");
      strong.textContent = entry ? entry.term : "Glosario de la clase";
      head.append(strong);
      if (entry?.english) {
        const en = document.createElement("span");
        en.setAttribute("lang", "en");
        en.className = "opt-gloss-en";
        en.textContent = ` (${entry.english})`;
        strong.append(en);
      }
      const closeBtn = document.createElement("button");
      closeBtn.type = "button";
      closeBtn.className = "code-btn opt-gloss-close";
      closeBtn.setAttribute("aria-label", "Cerrar glosario");
      closeBtn.textContent = "Cerrar";
      closeBtn.addEventListener("click", () => closeGlossary({ returnFocus: true }));
      head.append(closeBtn);
      card.append(head);

      if (entry) {
        const p = document.createElement("p");
        p.textContent = entry.definition;
        card.append(p);
        const foot = document.createElement("p");
        foot.className = "opt-gloss-foot";
        const link = document.createElement("a");
        link.href = `#${entry.lessonId}`;
        link.textContent = entry.lessonId === "opt-glosario" ? "Ver glosario completo" : "Ver clase de origen";
        foot.append(link);
        if (showIndexBtn) {
          const allBtn = document.createElement("button");
          allBtn.type = "button";
          allBtn.className = "code-btn";
          allBtn.textContent = "Todos los términos";
          allBtn.addEventListener("click", () => openIndex(lastTrigger));
          foot.append(" ", allBtn);
        }
        card.append(foot);
      } else {
        const list = document.createElement("ul");
        list.className = "opt-gloss-index";
        for (const d of defs) {
          const li = document.createElement("li");
          const b = document.createElement("button");
          b.type = "button";
          b.className = "opt-gloss-index-btn";
          b.textContent = d.term;
          b.addEventListener("click", () => openTerm(d, lastTrigger || toggle));
          li.append(b);
          list.append(li);
        }
        card.append(list);
      }
      return { card, closeBtn };
    }

    function openTerm(entry, trigger) {
      clearInline();
      lastTrigger = trigger || toggle;
      const { card, closeBtn } = buildDefCard(entry, true);
      if (isNarrow() && trigger && trigger.closest("p")) {
        inlineNode = document.createElement("div");
        inlineNode.className = "opt-gloss-inline";
        inlineNode.setAttribute("data-gloss-inline", "");
        inlineNode.append(card);
        trigger.closest("p").insertAdjacentElement("afterend", inlineNode);
        if (!layout.classList.contains("has-aside")) aside.hidden = true;
        layout.classList.remove("is-glossary-open");
        closeBtn.focus({ preventScroll: true });
      } else {
        box.replaceChildren(card);
        box.hidden = false;
        aside.hidden = false;
        layout.classList.add("is-glossary-open");
        if (toggle) toggle.setAttribute("aria-expanded", "true");
        closeBtn.focus({ preventScroll: true });
      }
    }

    function openIndex(trigger) {
      clearInline();
      lastTrigger = trigger || toggle;
      const { card, closeBtn } = buildDefCard(null, false);
      box.replaceChildren(card);
      box.hidden = false;
      aside.hidden = false;
      layout.classList.add("is-glossary-open");
      if (toggle) toggle.setAttribute("aria-expanded", "true");
      closeBtn.focus({ preventScroll: true });
    }

    toggle?.addEventListener("click", () => {
      if (!box.hidden && layout.classList.contains("is-glossary-open")) closeGlossary({ returnFocus: true });
      else openIndex(toggle);
    });

    intro.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && (!box.hidden || inlineNode)) {
        e.preventDefault();
        closeGlossary({ returnFocus: true });
      }
    });

    // Recuperación activa se monta por mountRetrieval(article) para aplicar a todas las clases.
    mountRetrieval(article);

    // Convertir TODAS las apariciones de cada término en prosa (incluso repetidas).
    const sorted = [...defs].sort((a, b) => b.term.length - a.term.length);
    const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(`(^|[^\\p{L}\\p{N}_])(${sorted.map((d) => esc(d.term)).join("|")})(?=[^\\p{L}\\p{N}_]|$)`, "giu");
    intro.querySelectorAll(".opt-intro-reading p:not(.opt-tramo-question):not(.opt-tramo-takeaway)").forEach((p) => {
      const walker = document.createTreeWalker(p, NodeFilter.SHOW_TEXT);
      const nodes = [];
      let n;
      while ((n = walker.nextNode())) {
        if (!n.parentElement?.closest("button, a, code, math") && n.nodeValue?.trim()) nodes.push(n);
      }
      for (const tn of nodes) {
        const val = tn.nodeValue;
        rx.lastIndex = 0;
        let lastIdx = 0;
        let m;
        let changed = false;
        const frag = document.createDocumentFragment();
        while ((m = rx.exec(val)) !== null) {
          const entry = byTerm.get(m[2].toLowerCase());
          if (!entry) continue;
          changed = true;
          const start = m.index + m[1].length;
          if (start > lastIdx) frag.append(document.createTextNode(val.slice(lastIdx, start)));
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "opt-gloss-term";
          btn.dataset.optTerm = entry.term.toLowerCase();
          btn.setAttribute("aria-haspopup", "region");
          btn.textContent = m[2];
          btn.addEventListener("click", () => openTerm(entry, btn));
          frag.append(btn);
          lastIdx = start + m[2].length;
        }
        if (changed) {
          if (lastIdx < val.length) frag.append(document.createTextNode(val.slice(lastIdx)));
          tn.replaceWith(frag);
        }
      }
    });
  }

  function mountRetrieval(article) {
    if (!article) return;
    article.querySelectorAll("[data-opt-retrieval]").forEach((card) => {
      if (card.dataset.retBound) return;
      card.dataset.retBound = "1";
      const btn = card.querySelector("[data-opt-reveal]");
      const ans = card.querySelector("[data-opt-answer]");
      const hint = card.querySelector("details");
      hint?.addEventListener("toggle", () => {
        if (hint.open && ans) ans.hidden = true;
      });
      btn?.addEventListener("click", () => {
        if (hint) hint.open = false;
        if (ans) ans.hidden = false;
        btn.disabled = true;
      });
    });
  }

  const OPT_MODULE_GLOSSARY = {
    O0: [
      { term: "intersección", english: "intersection", definition: "Punto que satisface simultáneamente dos o más ecuaciones lineales del sistema.", lessonId: "opt-o0-1" },
      { term: "semiplano", english: "half-plane", definition: "Región a un lado de una recta definida por una desigualdad lineal (≤ o ≥); incluye la frontera si la desigualdad no es estricta.", lessonId: "opt-o0-2" },
    ],
    O1: [
      { term: "holgura", english: "slack", definition: "Capacidad sin utilizar en una restricción ≤: vale b − aᵀx y es 0 cuando la restricción está activa.", lessonId: "opt-o3-1" },
      { term: "conjunto factible", english: "feasible region", definition: "Conjunto de todos los planes que cumplen simultáneamente todas las restricciones y el dominio.", lessonId: "opt-o1-3" },
      { term: "función objetivo", english: "objective function", definition: "Expresión que asigna un puntaje o costo numérico a cada plan factible para ordenarlos.", lessonId: "opt-o1-1" },
    ],
    O2: [
      { term: "recta de nivel", english: "level line / isoprofit", definition: "Recta donde la función objetivo mantiene un valor constante Z; desplazarla en paralelo revela el vértice óptimo.", lessonId: "opt-o2-1" },
      { term: "vértice", english: "corner point", definition: "Punto extremo donde se cruzan restricciones activas; en PL acotada, al menos un óptimo se alcanza en un vértice.", lessonId: "opt-o2-1" },
    ],
    O3: [
      { term: "holgura", english: "slack", definition: "Variable no negativa agregada a una restricción ≤ para convertirla en igualdad estándar.", lessonId: "opt-o3-1" },
      { term: "pivote", english: "pivot element", definition: "Elemento en la intersección de columna entrante y fila saliente que se normaliza a 1 para actualizar la base.", lessonId: "opt-o3-1" },
    ],
    O4: [
      { term: "relajación", english: "relaxation", definition: "Modelo obtenido al retirar la exigencia de integralidad, ampliando el conjunto factible.", lessonId: "opt-o4-1" },
      { term: "integralidad", english: "integrality", definition: "Condición de que una variable solo tome valores enteros (o binarios {0,1}).", lessonId: "opt-o4-1" },
    ],
    O5: [
      { term: "incumbente", english: "incumbent", definition: "Mejor solución entera factible encontrada hasta ahora; sirve para podar ramas cuya cota no la mejora.", lessonId: "opt-o5-1" },
      { term: "cota", english: "bound", definition: "Límite garantizado para el óptimo dentro de un subproblema (superior en max, inferior en min).", lessonId: "opt-o5-1" },
    ],
    O6: [
      { term: "propagación", english: "domain propagation", definition: "Eliminación de valores incompatibles de los dominios de las variables sin explorar aún el árbol de búsqueda.", lessonId: "opt-o6-1" },
      { term: "dominio", english: "domain", definition: "Conjunto finito de valores permitidos para una variable en programación con restricciones.", lessonId: "opt-o6-1" },
    ],
    O7: [
      { term: "balance", english: "flow balance", definition: "Igualdad o desigualdad que asegura que los envíos salientes no excedan la oferta ni falten en la demanda.", lessonId: "opt-o7-1" },
      { term: "capacidad", english: "arc capacity", definition: "Flujo máximo permitido en una ruta específica entre origen y destino.", lessonId: "opt-o7-2" },
    ],
    O8: [
      { term: "transbordo", english: "transshipment", definition: "Nodo intermedio (hub) cuyo flujo entrante iguala exactamente al saliente cuando no almacena ni consume.", lessonId: "opt-o8-1" },
      { term: "balance", english: "conservation of flow", definition: "Regla entradas − salidas = demanda local en cada nodo de la red.", lessonId: "opt-o8-1" },
    ],
    O9: [
      { term: "asignación", english: "assignment", definition: "Emparejamiento uno a uno entre agentes y tareas respetando compatibilidades.", lessonId: "opt-o9-1" },
      { term: "cota", english: "lower bound", definition: "En minimización, la suma de mínimos por fila da una cota inferior válida, aunque no siempre factible.", lessonId: "opt-o9-1" },
    ],
    O10: [
      { term: "subciclo", english: "subtour", definition: "Ciclo cerrado que visita solo parte de los nodos y rompe la condición de un único recorrido TSP.", lessonId: "opt-o10-1" },
      { term: "cota", english: "bound", definition: "Un tour factible da una cota superior; la relajación sin subciclos completos da una cota inferior.", lessonId: "opt-o10-2" },
    ],
    O11: [
      { term: "relajación", english: "relaxation", definition: "Solución continua del solver que no certifica integralidad en problemas MILP.", lessonId: "opt-o11-1" },
      { term: "residuo", english: "feasibility residual", definition: "Desviación numérica al reevaluar la solución devuelta en las restricciones originales.", lessonId: "opt-o11-2" },
    ],
    O12: [
      { term: "holgura", english: "slack", definition: "Margen sin consumir de un recurso; distingue restricciones activas (cuellos de botella) de las holgadas.", lessonId: "opt-o12-1" },
      { term: "cota", english: "bound", definition: "Límite o brecha certificada que acompaña la recomendación técnica al defender el modelo.", lessonId: "opt-o12-2" },
    ],
  };

  const OPT_INTRO_RETRIEVAL = {
    "opt-o0-1": { prompt: "Tras eliminar una variable en un sistema 2×2, ¿por qué debes sustituir la solución encontrada en ambas ecuaciones originales?", hint: "Piensa si un error aritmético en una sola fila podría seguir satisfaciendo la ecuación modificada.", answer: "Porque comprobar en ambas ecuaciones originales garantiza que la equivalencia algebraica no introdujo un error y confirma que el par es realmente la intersección." },
    "opt-o0-2": { prompt: "Para saber de qué lado de 2x₁ + x₂ ≤ 10 queda el punto (3, 4), ¿basta con mirar el signo de los coeficientes?", hint: "Evalúa la suma del lado izquierdo y compárala exactamente con 10.", answer: "No: sustituye (3, 4) → 2(3) + 4 = 10 ≤ 10. Como coincide con el límite e incluye ≤, el punto pertenece a la frontera factible." },
    "opt-o1-2": { prompt: "Si retiras la función objetivo de un modelo COP y conservas todas sus restricciones, ¿en qué tipo de problema se convierte?", hint: "Compara si todavía puedes ordenar soluciones por costo o solo comprobar si cumplen reglas.", answer: "Se convierte en un CSP (satisfacción de restricciones): el conjunto factible no cambia, pero cualquier solución válida sirve sin optimizar un costo." },
    "opt-o1-3": { prompt: "Un plan cumple todas las restricciones y supera a sus vecinos cercanos. ¿Eso demuestra que es el óptimo global?", hint: "Piensa si podrían existir otros valles o vértices fuera de ese vecindario local.", answer: "No en general: solo certifica un óptimo local. Para garantizar globalidad se requiere convexidad/linealidad o revisar todo el conjunto factible." },
    "opt-o2-1": { prompt: "En el método gráfico, ¿por qué evaluamos los vértices y no solo puntos interiores?", hint: "Observa qué ocurre cuando desplazas la recta de nivel hasta el último punto que toca el polígono.", answer: "En programación lineal el objetivo es lineal: al mover la recta de nivel dentro de un polígono acotado, el máximo o mínimo se alcanza siempre en la frontera (y en al menos un vértice)." },
    "opt-o2-2": { prompt: "Si la recta de nivel es paralela a una arista de la región factible, ¿cuándo existen infinitos óptimos?", hint: "Distingue entre una arista cualquiera y la arista donde la función objetivo alcanza su extremo.", answer: "Solo cuando esa arista es precisamente la última que toca la recta de nivel al optimizar; entonces ambos vértices extremos y todo el segmento entre ellos empatan." },
    "opt-o2-3": { prompt: "Una región factible no tiene límite superior. ¿Implica necesariamente que el problema no tenga óptimo finito?", hint: "Evalúa el sentido (minimizar vs maximizar) junto con los signos del objetivo.", answer: "No: por ejemplo, al minimizar un costo con coeficientes positivos sobre x₁ + x₂ ≥ 4, crecer indefinidamente empeora el costo y sí existe un mínimo finito." },
    "opt-o3-1": { prompt: "En la prueba de razón mínima del Simplex, ¿por qué ignoramos los coeficientes negativos o cero de la columna entrante?", hint: "Analiza cómo cambia cada variable básica cuando la variable entrante crece.", answer: "Un coeficiente ≤ 0 indica que esa holgura o variable básica no disminuye (se mantiene o crece) al aumentar la entrante, por lo que no impone tope de factibilidad." },
    "opt-o3-2": { prompt: "Si una base actual es factible, ¿basta eso para detener el Simplex?", hint: "Revisa qué informa la fila de costos reducidos (fila Z).", answer: "No: una base factible solo representa un vértice válido. Hay que comprobar en la fila Z que ninguna variable no básica pueda mejorar el objetivo." },
    "opt-o4-1": { prompt: "¿Por qué redondear la solución óptima continua de un problema entero puede fallar?", hint: "Piensa en dos posibles fallos: factibilidad y valor del objetivo.", answer: "El punto redondeado puede quedar fuera de la región factible (violar una restricción) o ser factible pero subóptimo frente a otro punto entero." },
    "opt-o4-2": { prompt: "En una restricción de activación x ≤ My con y ∈ {0, 1}, ¿qué ocurre si solo impones x ≤ M?", hint: "Prueba evaluar y = 0 (instalación cerrada).", answer: "Sin multiplicar por y, el modelo permitiría enviar flujo x > 0 incluso cuando y = 0, evitando pagar el costo fijo de apertura." },
    "opt-o4-3": { prompt: "En asignación de turnos con binarias, ¿qué distingue una exclusión mutua (y₁ + y₂ ≤ 1) de una elección obligatoria (y₁ + y₂ = 1)?", hint: "Prueba el par (0, 0) en ambas expresiones.", answer: "En y₁ + y₂ ≤ 1 se admite no elegir ninguna (0, 0); en y₁ + y₂ = 1 se obliga a elegir exactamente una." },
    "opt-o5-1": { prompt: "En maximización, si la incumbente vale 39 y una rama tiene cota superior relajada 41, ¿puedes podarla?", hint: "Compara si la rama todavía podría contener una solución entera mejor que 39.", answer: "No: 41 > 39 deja margen para encontrar una solución entera superior a la incumbente actual; debe seguir explorándose." },
    "opt-o5-2": { prompt: "¿Por qué nunca se reporta el valor de la relajación continua de un nodo como si fuera un plan entero?", hint: "Distingue entre cota garantizada y solución implementable.", answer: "Porque la relajación puede violar integralidad: sirve como cota para podar, no como solución factible del problema entero." },
    "opt-o6-1": { prompt: "En AllDifferent({x₁, x₂, x₃}), si propagación fija x₁ = 2, ¿qué cambio ocurre en los dominios restantes?", hint: "Aplica la definición de valores distintos por pares.", answer: "Se elimina el valor 2 de los dominios de x₂ y x₃; si alguno queda con un solo valor, la propagación continúa en cadena." },
    "opt-o6-2": { prompt: "Al modelar no solapamiento entre dos tareas A y B con duraciones dₐ y dᵦ, ¿por qué usamos un «o» lógico?", hint: "Comprueba si una tarea podría exigir simultáneamente ir antes y después de la otra.", answer: "Porque basta que A termine antes de iniciar B O que B termine antes de iniciar A; exigir ambas condiciones con «y» haría el problema infactible." },
    "opt-o7-1": { prompt: "En una tabla de transporte, si subes 10 unidades en una celda (origen i, destino j), ¿qué debes ajustar para mantener el balance?", hint: "Revisa tanto la suma de la fila i como la suma de la columna j.", answer: "Debes restar 10 en otra celda de la misma fila i y compensar en la columna j (y en otra fila) para preservar todas las sumas de oferta y demanda." },
    "opt-o7-2": { prompt: "Si la oferta total supera a la demanda exacta, ¿qué error cometes al escribir «=» en la oferta?", hint: "Comprueba si la suma de las filas podría igualar a la suma de las columnas.", answer: "Se vuelve infactible: si obligas a despachar toda la oferta excedente pero las demandas son exactas, no existe flujo que cumpla ambas igualdades." },
    "opt-o8-1": { prompt: "En un nodo puro de transbordo (sin oferta ni demanda local), ¿cuál es el balance entre entradas y salidas?", hint: "Piensa si el hub puede crear o retener carga.", answer: "El flujo entrante debe igualar exactamente al flujo saliente (entradas − salidas = 0)." },
    "opt-o8-2": { prompt: "¿Por qué en un caso telemático puede convenir pasar por un hub en lugar de usar un enlace directo?", hint: "Compara capacidad del enlace directo y costo combinado de los dos tramos.", answer: "Cuando el enlace directo está saturado o tiene mayor costo unitario que la suma de los tramos pasando por el hub dentro de su capacidad." },
    "opt-o9-1": { prompt: "¿Por qué elegir el mínimo de cada fila no garantiza una asignación óptima válida?", hint: "Comprueba qué pasa cuando dos personas eligen la misma tarea.", answer: "Porque dos filas pueden colisionar en la misma columna, violando la asignación uno a uno. La suma de mínimos sirve solo como cota inferior." },
    "opt-o9-2": { prompt: "En una asignación rectangular (4 técnicos, 3 tareas obligatorias), ¿por qué no puedes exigir igualdad en filas y columnas?", hint: "Compara el número de técnicos disponibles con el número de tareas.", answer: "Un técnico necesariamente queda sin tarea: las filas llevan ≤ 1 y las tareas obligatorias llevan = 1." },
    "opt-o10-1": { prompt: "Dos ciclos separados (1→2→1 y 3→4→3) cumplen grado 1 por nodo. ¿Por qué no son un tour válido de TSP?", hint: "Sigue el recorrido partiendo del nodo 1.", answer: "No conectan todos los nodos en un solo recorrido cerrado: forman subciclos desconectados que violan la condición de tour único." },
    "opt-o10-2": { prompt: "¿Qué diferencia existe entre presentar un tour válido y demostrar que es óptimo?", hint: "Piensa en el rol de la cota superior y la cota inferior.", answer: "Un tour válido solo da una cota superior del costo mínimo; demostrar optimalidad requiere cerrar la brecha contra una cota inferior válida." },
    "opt-o11-1": { prompt: "Cuando un solver devuelve «límite de tiempo alcanzado», ¿equivale a que el modelo es infactible?", hint: "Distingue entre falta de solución y falta de tiempo para demostrar optimalidad.", answer: "No: solo indica que la búsqueda se detuvo antes de cerrar la brecha; puede existir una incumbente válida o incluso soluciones aún no exploradas." },
    "opt-o11-2": { prompt: "Tras obtener una solución de un solver, ¿qué verificación independiente conviene ejecutar antes de entregarla?", hint: "No dependas únicamente del texto de estado del solver.", answer: "Reevaluar el vector solución directamente en las restricciones originales (residuos y dominio) y recalcular el valor objetivo." },
    "opt-o12-1": { prompt: "Cuando la fuente más barata ya está saturada y sube la demanda, ¿qué costo explica el aumento marginal?", hint: "Identifica qué recurso absorbe la siguiente unidad de demanda.", answer: "La tarifa de la siguiente fuente disponible con capacidad libre, mientras no se agote también." },
    "opt-o12-2": { prompt: "Al defender un modelo ante un equipo no técnico, ¿por qué debes declarar sus supuestos junto al resultado?", hint: "Piensa qué cambia si varían los datos de entrada.", answer: "Porque la solución solo es válida bajo los supuestos declarados (capacidades, linealidad, integralidad y horizonte); ocultarlos induce decisiones riesgosas." },
  };

  PyBook.optTemplates = {
    DEFAULT_SECTION_ORDER,
    LAYOUT_PRESETS,
    OPT_MODULE_GLOSSARY,
    resolveSectionOrder,
    renderLesson,
    renderPrep,
    renderRemediation,
    renderControl,
    renderResult,
    renderProject,
    renderFormulaBlock,
    renderTranslationTable,
    renderSimplexTableau,
    renderGraphStage,
    mountOptStepper,
    mountIntroGlossary,
    mountRetrieval,
  };
})();
