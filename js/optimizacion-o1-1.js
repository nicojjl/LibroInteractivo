(function () {
  "use strict";

  const PyBook = (window.PyBook = window.PyBook || {});
  PyBook.optLessonSpecs = PyBook.optLessonSpecs || {};

  const O11_ANIMATION = {
    id: "opt-o1-1-anim",
    title: "Paso del encargo a un modelo matemático verificable",
    kind: "compare",
    steps: [
      {
        say: "Fijamos datos conocidos y unidades antes de elegir variables.",
        items: [
          { label: "Decisión matemática", detail: "Separar parámetros fijos de las incógnitas y unificar unidades por fila.", active: true },
          { label: "Estado del modelo", detail: "c = (50, 40) pts/h; topes b = (100 kWh, 90 min, min 5 h)" },
          { label: "Por qué cambia el estado", detail: "Sin fijar parámetros y unidades primero, los coeficientes mezclarían horas con minutos." },
        ],
        textAlternative: "Paso 1: Se extraen los datos fijos del problema (50 y 40 puntos/h; 100 kWh y 90 min de límite; mínimo 5 h de FPGA) con sus unidades explícitas para evitar errores dimensionales en las ecuaciones posteriores.",
      },
      {
        say: "Definimos variables continuas y restringimos su dominio físico.",
        changed: "Se agregaron x1 >= 0 [h GPU] y x2 >= 0 [h FPGA] sobre los parámetros fijados en el paso 1.",
        items: [
          { label: "Decisión matemática", detail: "Elegir x1 (h GPU) y x2 (h FPGA) con dominio x1 >= 0, x2 >= 0.", active: true },
          { label: "Estado del modelo", detail: "Variables activas: x1 >= 0 [h], x2 >= 0 [h]" },
          { label: "Por qué cambia el estado", detail: "Queda delimitado el cuadrante no negativo donde las horas tienen sentido físico." },
        ],
        textAlternative: "Paso 2: Se definen x1 como las horas semanales de GPU y x2 como las horas de FPGA, imponiendo x1 >= 0 y x2 >= 0 porque las horas de uso no pueden ser negativas.",
      },
      {
        say: "Traducimos topes y cuotas mínimas en desigualdades consistentes.",
        changed: "El dominio x1, x2 >= 0 se recorta con 3 desigualdades (2 límites <= y 1 cuota mínima >=).",
        items: [
          { label: "Decisión matemática", detail: "Asignar <= a límites máximos (energía, calibración) y >= a cuotas mínimas (FPGA).", active: true },
          { label: "Estado del modelo", detail: "4x1 + 2x2 <= 100 [kWh]; 2x1 + 3x2 <= 90 [min]; x2 >= 5 [h]" },
          { label: "Por qué cambia el estado", detail: "Cada restricción recorta el cuadrante no negativo formando la región factible poliedral." },
        ],
        textAlternative: "Paso 3: Los topes máximos se expresan con menor o igual (4x1 + 2x2 <= 100 kWh y 2x1 + 3x2 <= 90 min) y el mínimo contractual con mayor o igual (x2 >= 5 h), reduciendo el espacio a la región factible.",
      },
      {
        say: "Cerramos el modelo con una función objetivo lineal en puntos.",
        changed: "Se añade max Z = 50x1 + 40x2 [puntos] para ordenar los planes que ya cumplen la región factible.",
        items: [
          { label: "Decisión matemática", detail: "Maximizar la suma ponderada Z = 50x1 + 40x2 sobre la región factible.", active: true },
          { label: "Estado del modelo", detail: "max Z = 50x1 + 40x2 sujeto a las 3 restricciones y x1, x2 >= 0" },
          { label: "Por qué cambia el estado", detail: "Ahora es posible ordenar los planes factibles y seleccionar el óptimo (15, 20) con Z* = 1550." },
        ],
        textAlternative: "Paso 4: Se incorpora la función objetivo max Z = 50x1 + 40x2 [puntos], completando el modelo de programación lineal listo para resolverse.",
      },
    ],
  };

  function mountO11Guided(root) {
    if (!root) return;
    const { html } = PyBook._ctx;
    PyBook.setSafeHtml(
      root,
      html`
        <div class="opt-guided-check">
          <p><strong>Comprueba antes de seguir:</strong> Si un técnico solo dispone de <code>2 h</code> semanales y cada hora GPU exige <code>20 min</code> de revisión, ¿qué lado derecho corresponde si multiplicas por <code>20</code> en el lado izquierdo?</p>
          <div class="opt-guided-actions">
            <button type="button" class="code-btn" data-g-ans="units">20 x1 <= 2</button>
            <button type="button" class="code-btn" data-g-ans="ok">20 x1 <= 120</button>
            <button type="button" class="code-btn" data-g-ans="ineq">20 x1 >= 120</button>
          </div>
          <p class="opt-feedback" aria-live="polite"></p>
        </div>
      `
    );
    const fb = root.querySelector(".opt-feedback");
    root.querySelectorAll("[data-g-ans]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.gAns;
        if (k === "ok") {
          fb.textContent = "Correcto: 20 [min/h] · x1 [h] = 20·x1 [min], consistente con 2 h = 120 [min] y tope <=.";
          fb.dataset.state = "ok";
        } else if (k === "units") {
          fb.textContent = "Error de unidades: el lado izquierdo queda en minutos (20·x1) y el derecho en horas (2). Convierte 2 h a 120 min o usa (1/3)·x1 <= 2.";
          fb.dataset.state = "err";
        } else {
          fb.textContent = "Error de desigualdad: 'solo dispone de 2 h' impone un límite máximo (<=), no un mínimo (>=).";
          fb.dataset.state = "err";
        }
      });
    });
  }

  function mountO11Exercises(root) {
    if (!root) return;
    const { html } = PyBook._ctx;
    PyBook.setSafeHtml(
      root,
      html`
        <div class="opt-ex-stack">
          <section class="opt-ex-card" data-ex="1">
            <h3>Ejercicio 1 (Nivel inicial) · Unidades, dominio y sentido</h3>
            <p>Un respaldo automático tarda <strong>15 minutos por cada hora de GPU</strong> (<span data-opt-math>x_1</span>) y hay a lo más <strong>6 horas semanales</strong> de ventana de respaldo. ¿Qué formulación es correcta?</p>
            <div class="opt-ex-options">
              <label><input type="radio" name="o11-ex1" value="units" /> <span data-opt-math>15 x_1 &lt;= 6</span>, con <span data-opt-math>x_1 &gt;= 0</span></label>
              <label><input type="radio" name="o11-ex1" value="ineq" /> <span data-opt-math>0,25 x_1 &gt;= 6</span>, con <span data-opt-math>x_1 &gt;= 0</span></label>
              <label><input type="radio" name="o11-ex1" value="domain" /> <span data-opt-math>0,25 x_1 &lt;= 6</span>, con <span data-opt-math>x_1 ∈ ℝ</span></label>
              <label><input type="radio" name="o11-ex1" value="ok" /> <span data-opt-math>0,25 x_1 &lt;= 6</span>, con <span data-opt-math>x_1 &gt;= 0</span></label>
            </div>
            <button type="button" class="code-btn" data-check-ex1>Verificar Ejercicio 1</button>
            <p class="opt-feedback" data-fb-ex1 aria-live="polite"></p>
          </section>

          <section class="opt-ex-card" data-ex="2">
            <h3>Ejercicio 2 (Nivel intermedio) · Traducción con datos heterogéneos</h3>
            <p>Se exige que el clúster ejecute <strong>al menos 12 horas combinadas</strong> entre GPU (<span data-opt-math>x_1</span>) y FPGA (<span data-opt-math>x_2</span>), y que las horas de GPU no superen el doble de las horas de FPGA. Selecciona el operador y la cota de cada regla:</p>
            <div class="opt-ex2-grid">
              <label>Cuota combinada: <span data-opt-math>x_1 + x_2</span>
                <select data-ex2-op1 aria-label="Operador cuota combinada">
                  <option value="">-- elegir --</option>
                  <option value="<=">≤ (menor o igual)</option>
                  <option value=">=">≥ (mayor o igual)</option>
                </select>
                <input type="number" data-ex2-rhs1 value="12" aria-label="Cota cuota combinada" /> horas
              </label>
              <label>Balance GPU/FPGA: <span data-opt-math>x_1 - 2 x_2</span>
                <select data-ex2-op2 aria-label="Operador balance GPU y FPGA">
                  <option value="">-- elegir --</option>
                  <option value="<=">≤ (menor o igual)</option>
                  <option value=">=">≥ (mayor o igual)</option>
                </select>
                <span data-opt-math>0</span>
              </label>
              <label>Dominio de ambas variables:
                <select data-ex2-dom aria-label="Dominio de variables">
                  <option value="">-- elegir --</option>
                  <option value="nonneg">Ambas variables son no negativas</option>
                  <option value="neg">Ambas variables son reales sin restricción de signo</option>
                </select>
              </label>
            </div>
            <button type="button" class="code-btn" data-check-ex2>Verificar Ejercicio 2</button>
            <p class="opt-feedback" data-fb-ex2 aria-live="polite"></p>
          </section>

          <section class="opt-ex-card" data-ex="3">
            <h3>Ejercicio 3 (Nivel avanzado) · Auditoría de un plan propuesto</h3>
            <p>Para el modelo principal (<span data-opt-math>4x_1 + 2x_2 &lt;= 100</span> kWh, <span data-opt-math>2x_1 + 3x_2 &lt;= 90</span> min, <span data-opt-math>x_2 &gt;= 5</span> h, <span data-opt-math>x_1, x_2 &gt;= 0</span>, <span data-opt-math>Z = 50x_1 + 40x_2</span>), ingresa un plan factible <span data-opt-math>(x_1, x_2)</span> que alcance el óptimo <span data-opt-math>Z* = 1550</span>:</p>
            <div class="opt-ex3-inputs">
              <label><span data-opt-math>x_1</span> (h GPU): <input type="number" step="0.5" data-ex3-x1 value="15" /></label>
              <label><span data-opt-math>x_2</span> (h FPGA): <input type="number" step="0.5" data-ex3-x2 value="20" /></label>
            </div>
            <button type="button" class="code-btn" data-check-ex3>Evaluar plan</button>
            <p class="opt-feedback" data-fb-ex3 aria-live="polite"></p>
          </section>
        </div>
      `
    );

    const fb1 = root.querySelector("[data-fb-ex1]");
    root.querySelector("[data-check-ex1]")?.addEventListener("click", () => {
      const val = root.querySelector('input[name="o11-ex1"]:checked')?.value;
      if (!val) {
        fb1.textContent = "Selecciona una alternativa antes de verificar.";
        fb1.dataset.state = "err";
      } else if (val === "ok") {
        fb1.textContent = "Correcto: 15 min = 0,25 h mantiene ambos lados en horas (<= 6 h) y x1 >= 0 respeta el dominio físico.";
        fb1.dataset.state = "ok";
      } else if (val === "units") {
        fb1.textContent = "Error de unidades: 15 x1 está en minutos y 6 está en horas. Convierte 15 min a 0,25 h o 6 h a 360 min.";
        fb1.dataset.state = "err";
      } else if (val === "ineq") {
        fb1.textContent = "Error de desigualdad: 'a lo más 6 horas' es un límite superior (<=), no >=.";
        fb1.dataset.state = "err";
      } else {
        fb1.textContent = "Error de dominio: x1 mide horas de cómputo semanales, por lo que no puede tomar valores negativos (x1 >= 0).";
        fb1.dataset.state = "err";
      }
    });

    const fb2 = root.querySelector("[data-fb-ex2]");
    root.querySelector("[data-check-ex2]")?.addEventListener("click", () => {
      const op1 = root.querySelector("[data-ex2-op1]")?.value;
      const rhs1 = Number(root.querySelector("[data-ex2-rhs1]")?.value);
      const op2 = root.querySelector("[data-ex2-op2]")?.value;
      const dom = root.querySelector("[data-ex2-dom]")?.value;
      if (!op1 || !op2 || !dom) {
        fb2.textContent = "Completa las tres selecciones para validar el modelo.";
        fb2.dataset.state = "err";
        return;
      }
      if (dom !== "nonneg") {
        fb2.textContent = "Error de dominio: las horas de GPU y FPGA deben ser no negativas (x1 >= 0, x2 >= 0).";
        fb2.dataset.state = "err";
        return;
      }
      if (rhs1 === 720) {
        fb2.textContent = "Error de unidades: ingresaste 720 minutos en una restricción escrita en horas (x1 + x2). Usa 12 horas.";
        fb2.dataset.state = "err";
        return;
      }
      if (op1 !== ">=" || op2 !== "<=" || rhs1 !== 12) {
        fb2.textContent = "Error de desigualdad o cota: 'al menos 12 h' requiere x1 + x2 >= 12 y 'no superen el doble' requiere x1 <= 2 x2 (es decir, x1 - 2 x2 <= 0).";
        fb2.dataset.state = "err";
        return;
      }
      fb2.textContent = "Correcto: ambas desigualdades, las unidades en horas y el dominio no negativo son consistentes.";
      fb2.dataset.state = "ok";
    });

    const fb3 = root.querySelector("[data-fb-ex3]");
    root.querySelector("[data-check-ex3]")?.addEventListener("click", () => {
      const x1 = Number(root.querySelector("[data-ex3-x1]")?.value);
      const x2 = Number(root.querySelector("[data-ex3-x2]")?.value);
      if (!Number.isFinite(x1) || !Number.isFinite(x2)) {
        fb3.textContent = "Ingresa valores numéricos válidos para x1 y x2.";
        fb3.dataset.state = "err";
        return;
      }
      if (x1 < 0 || x2 < 0) {
        fb3.textContent = "Error de dominio: x1 y x2 deben cumplir x1 >= 0 y x2 >= 0.";
        fb3.dataset.state = "err";
        return;
      }
      const kwh = 4 * x1 + 2 * x2;
      const cal = 2 * x1 + 3 * x2;
      if (kwh > 100 + 1e-9) {
        fb3.textContent = `Error de desigualdad (energía): 4(${x1}) + 2(${x2}) = ${kwh} kWh supera el tope de 100 kWh.`;
        fb3.dataset.state = "err";
        return;
      }
      if (cal > 90 + 1e-9) {
        fb3.textContent = `Error de desigualdad (calibración): 2(${x1}) + 3(${x2}) = ${cal} min supera los 90 min disponibles.`;
        fb3.dataset.state = "err";
        return;
      }
      if (x2 < 5 - 1e-9) {
        fb3.textContent = `Error de desigualdad (cuota FPGA): x2 = ${x2} h incumple el mínimo exigido de 5 h.`;
        fb3.dataset.state = "err";
        return;
      }
      const z = 50 * x1 + 40 * x2;
      if (Math.abs(z - 1550) < 1e-6) {
        fb3.textContent = `Óptimo verificado: (${x1}, ${x2}) cumple energía (${kwh}/100 kWh), calibración (${cal}/90 min), cuota FPGA (${x2} >= 5 h) y logra Z* = ${z}.`;
        fb3.dataset.state = "ok";
      } else {
        fb3.textContent = `Plan factible con Z = ${z} puntos, pero subóptimo respecto a Z* = 1550 (alcanzado en x1 = 15, x2 = 20).`;
        fb3.dataset.state = "err";
      }
    });

    const extra = document.createElement("section");
    extra.className = "opt-card";
    PyBook.setSafeHtml(
      extra,
      html`
        <h3>4. Produce el modelo desde cero y transfiere a otro contexto</h3>
        <p>Antes de abrir la pauta, escribe las <strong>variables y unidades</strong>, el <strong>dominio</strong>, las <strong>restricciones</strong> y el <strong>objetivo</strong> para este encargo de respaldo:</p>
        <p>Un centro de notas asigna cuotas de respaldo diario (<span data-opt-math>y_1</span> [GB]) y archivo semanal (<span data-opt-math>y_2</span> [GB]). Cada GB diario tarda <code>2 min</code> de ventana rápida y <code>1 min</code> de disco; cada GB de archivo tarda <code>1 min</code> de ventana rápida y <code>2 min</code> de disco. Hay <code>40 min</code> de ventana rápida, <code>35 min</code> de disco y una cuota mínima de <code>5 GB</code> diarios. El valor por GB es <code>3</code> (diario) y <code>2</code> (archivo).</p>
        <textarea class="opt-input" rows="4" aria-label="Formulación completa de respaldo" placeholder="Variables y unidades:&#10;Dominio:&#10;Restricciones:&#10;Objetivo:"></textarea>
        <details class="opt-details" style="margin-top:0.6rem;">
          <summary>Comparar con la pauta (incluye formulaciones equivalentes y Python)</summary>
          <p><strong>Variables:</strong> <span data-opt-math>y_1</span> [GB respaldo diario], <span data-opt-math>y_2</span> [GB archivo semanal]. <strong>Dominio:</strong> <span data-opt-math>y_1, y_2 \\ge 0</span>.</p>
          <p><strong>Modelo:</strong> <span data-opt-math>\\max Z = 3y_1 + 2y_2</span> sujeto a <span data-opt-math>2y_1 + y_2 \\le 40</span> [min], <span data-opt-math>y_1 + 2y_2 \\le 35</span> [min], <span data-opt-math>y_1 \\ge 5</span> [GB].</p>
          <p><strong>Formulaciones equivalentes válidas:</strong> reescalar una fila por una constante positiva (<span data-opt-math>2y_1 + y_2 \\le 40</span> ≡ <span data-opt-math>\\tfrac{1}{30}y_1 + \\tfrac{1}{60}y_2 \\le \\tfrac{2}{3}</span> en horas), o escribir <span data-opt-math>-y_1 \\le -5</span> en lugar de <span data-opt-math>y_1 \\ge 5</span>, o minimizar <span data-opt-math>-3y_1 - 2y_2</span>.</p>
          <p><strong>Verificación numérica:</strong> candidatos (5, 15) → Z=45 (factible); (20, 0) → Z=60 (factible); óptimo <strong>(15, 10)</strong> → ventana 40/40 min, disco 35/35 min, diario 15 ≥ 5 GB, <strong>Z* = 65</strong>.</p>
          <pre class="opt-code"><code>from scipy.optimize import linprog
res = linprog(c=[-3, -2], A_ub=[[2, 1], [1, 2], [-1, 0]], b_ub=[40, 35, -5], bounds=[(0, None), (0, None)])
print(res.x, -res.fun)  # [15. 10.] 65.0</code></pre>
        </details>
      `
    );
    root.appendChild(extra);
  }

  function mountO11RelatoMap(root) {
    if (!root) return;
    const { html } = PyBook._ctx;
    const items = [
      { id: "gpu-h", phrase: "«horas semanales en GPU»", kind: "Decisión", symbol: "x₁ ≥ 0", unit: "h", why: "El equipo elige cuántas horas asignar; no es un dato fijo del problema." },
      { id: "fpga-h", phrase: "«horas semanales en FPGA»", kind: "Decisión", symbol: "x₂ ≥ 0", unit: "h", why: "Segunda cantidad controlable; debe ser no negativa." },
      { id: "gpu-kwh", phrase: "«GPU consume 4 kWh/h»", kind: "Valor dado (parámetro)", symbol: "a₁₁ = 4", unit: "kWh/h", why: "Proviene de la ficha técnica del equipo; no se elige al optimizar." },
      { id: "cap-kwh", phrase: "«100 kWh semanales disponibles»", kind: "Límite / capacidad", symbol: "b₁ = 100", unit: "kWh", why: "Tope máximo del lado derecho; fija en qué unidad debe quedar la fila de energía." },
      { id: "unit-min", phrase: "«minutos de calibración»", kind: "Unidad", symbol: "[min]", unit: "min", why: "Indica la escala de la fila de calibración; obliga a mantener consistencia dimensional." },
      { id: "min-fpga", phrase: "«al menos 5 horas de FPGA»", kind: "Cuota mínima", symbol: "x₂ ≥ 5", unit: "h", why: "Restricción inferior (≥) impuesta por contrato de telemetría." },
    ];
    PyBook.setSafeHtml(
      root,
      html`
        <div class="opt-visual-card" data-opt-relato-map>
          <p class="opt-review-kicker">Mapa interactivo · Del relato a los símbolos</p>
          <p class="opt-visual-lead">Selecciona cada frase del caso para ver si corresponde a una <strong>decisión</strong>, un <strong>valor dado</strong> o una <strong>unidad</strong>:</p>
          <div class="opt-relato-grid">
            <div class="opt-relato-list" role="group" aria-label="Frases del caso">
              ${items.map((it, i) => html`
                <button type="button" class="opt-relato-btn ${i === 0 ? "is-active" : ""}" data-relato-id="${it.id}" aria-pressed="${i === 0 ? "true" : "false"}">${it.phrase}</button>
              `)}
            </div>
            <div class="opt-relato-detail" role="status" aria-live="polite" data-relato-detail></div>
          </div>
          <div class="opt-mini-check" data-relato-check>
            <p><strong>Comprobación:</strong> En la frase <em>«FPGA exige 3 min/h»</em>, ¿qué es el número <code>3</code>?</p>
            <div class="opt-guided-actions">
              <button type="button" class="code-btn" data-rc-ans="dec">Decisión</button>
              <button type="button" class="code-btn" data-rc-ans="param">Valor dado (parámetro)</button>
              <button type="button" class="code-btn" data-rc-ans="unit">Unidad</button>
            </div>
            <p class="opt-feedback" data-rc-fb aria-live="polite"></p>
          </div>
          <details class="opt-visual-alt">
            <summary>Ver correspondencia completa en tabla (alternativa textual)</summary>
            <div class="opt-table-wrap">
              <table class="opt-table">
                <thead><tr><th scope="col">Frase</th><th scope="col">Tipo</th><th scope="col">Símbolo</th><th scope="col">Unidad</th></tr></thead>
                <tbody>
                  ${items.map((it) => html`<tr><th scope="row">${it.phrase}</th><td>${it.kind}</td><td><code>${it.symbol}</code></td><td><code>${it.unit}</code></td></tr>`)}
                </tbody>
              </table>
            </div>
          </details>
        </div>
      `
    );
    const detail = root.querySelector("[data-relato-detail]");
    const drawDetail = (it) => {
      PyBook.setSafeHtml(detail, html`
        <p class="opt-relato-kind"><span class="opt-tag">${it.kind}</span> <code>${it.symbol}</code> <span class="opt-relato-unit">(${it.unit})</span></p>
        <p><strong>${it.phrase}</strong></p>
        <p>${it.why}</p>
      `);
    };
    drawDetail(items[0]);
    const btns = [...root.querySelectorAll("[data-relato-id]")];
    btns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const it = items.find((x) => x.id === btn.dataset.relatoId);
        if (!it) return;
        btns.forEach((b) => { b.classList.toggle("is-active", b === btn); b.setAttribute("aria-pressed", String(b === btn)); });
        drawDetail(it);
      });
    });
    const rcFb = root.querySelector("[data-rc-fb]");
    root.querySelectorAll("[data-rc-ans]").forEach((b) => {
      b.addEventListener("click", () => {
        const a = b.dataset.rcAns;
        if (a === "param") {
          rcFb.textContent = "✓ Correcto: 3 es un valor dado (coeficiente fijo). La unidad es [min/h] y la decisión es x₂ [h].";
          rcFb.dataset.state = "ok";
        } else if (a === "unit") {
          rcFb.textContent = "✗ No: [min/h] es la unidad; 3 es el valor numérico dado (parámetro).";
          rcFb.dataset.state = "err";
        } else {
          rcFb.textContent = "✗ No: el equipo no puede elegir cuánto tiempo de calibración exige la FPGA; es un parámetro fijo.";
          rcFb.dataset.state = "err";
        }
      });
    });
  }

  function mountO11ConstraintBuilder(root) {
    if (!root) return;
    const { html } = PyBook._ctx;
    PyBook.setSafeHtml(
      root,
      html`
        <div class="opt-visual-card" data-opt-constraint-builder>
          <p class="opt-review-kicker">Visual interactivo · Cómo nace una restricción</p>
          <p class="opt-visual-lead">Energía semanal disponible: <strong>100 kWh</strong>. Ajusta las horas de GPU (<span data-opt-math>x_1</span>) y FPGA (<span data-opt-math>x_2</span>) para ver consumo unitario → subtotal → suma frente al límite:</p>
          <div class="opt-guided-actions" role="group" aria-label="Casos rápidos de energía">
            <button type="button" class="code-btn" data-cb-preset="10,15">Interior (10, 15)</button>
            <button type="button" class="code-btn" data-cb-preset="15,20">En el borde (15, 20)</button>
            <button type="button" class="code-btn" data-cb-preset="22,15">Excede límite (22, 15)</button>
          </div>
          <div class="opt-cb-controls">
            <label><span>Horas GPU (<span data-opt-math>x_1</span>): <strong data-cb-x1-val>10</strong> h</span>
              <input type="range" min="0" max="30" step="1" value="10" data-cb-x1 />
            </label>
            <label><span>Horas FPGA (<span data-opt-math>x_2</span>): <strong data-cb-x2-val>15</strong> h</span>
              <input type="range" min="0" max="30" step="1" value="15" data-cb-x2 />
            </label>
          </div>
          <div class="opt-cb-breakdown" data-cb-breakdown role="status" aria-live="polite"></div>
          <div class="opt-cb-meter" aria-hidden="true">
            <div class="opt-cb-bar-gpu" data-cb-bar-gpu></div>
            <div class="opt-cb-bar-fpga" data-cb-bar-fpga></div>
          </div>
          <p class="opt-cb-eq">Ecuación: <span data-opt-math>4x_1 + 2x_2 \\le 100\\;\\text{[kWh]}</span></p>
        </div>
      `
    );
    const rx1 = root.querySelector("[data-cb-x1]");
    const rx2 = root.querySelector("[data-cb-x2]");
    const vx1 = root.querySelector("[data-cb-x1-val]");
    const vx2 = root.querySelector("[data-cb-x2-val]");
    const out = root.querySelector("[data-cb-breakdown]");
    const barG = root.querySelector("[data-cb-bar-gpu]");
    const barF = root.querySelector("[data-cb-bar-fpga]");
    const update = () => {
      const x1 = Number(rx1.value);
      const x2 = Number(rx2.value);
      const g = 4 * x1;
      const f = 2 * x2;
      const sum = g + f;
      const margin = 100 - sum;
      vx1.textContent = String(x1);
      vx2.textContent = String(x2);
      const state = margin > 0 ? "ok" : margin === 0 ? "edge" : "over";
      const label = margin > 0
        ? `✓ Dentro del límite · margen disponible: ${margin} kWh`
        : margin === 0
          ? `= En el borde (restricción activa) · margen: 0 kWh`
          : `✗ Excede la capacidad en ${Math.abs(margin)} kWh`;
      barG.style.width = `${Math.min(100, g)}%`;
      barF.style.width = `${Math.min(Math.max(0, 100 - g), f)}%`;
      out.dataset.state = state;
      PyBook.setSafeHtml(out, html`
        <div class="opt-cb-steps">
          <span>GPU: <code>4 kWh/h × ${x1} h = ${g} kWh</code></span>
          <span>FPGA: <code>2 kWh/h × ${x2} h = ${f} kWh</code></span>
          <span>Total: <code>${g} + ${f} = ${sum} kWh</code> vs <code>100 kWh</code></span>
        </div>
        <p class="opt-cb-status"><strong>${label}</strong></p>
      `);
    };
    rx1.addEventListener("input", update);
    rx2.addEventListener("input", update);
    root.querySelectorAll("[data-cb-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const [a, b] = btn.dataset.cbPreset.split(",");
        rx1.value = a;
        rx2.value = b;
        update();
      });
    });
    update();
  }

  function mountO11ObjectiveBuilder(root) {
    if (!root) return;
    const { html } = PyBook._ctx;
    const plans = [
      { id: "A", name: "Plan A", x1: 10, x2: 15 },
      { id: "B", name: "Plan B", x1: 15, x2: 20 },
      { id: "C", name: "Plan C (trampa)", x1: 22, x2: 15 },
    ];
    const evalPlan = ({ x1, x2 }) => {
      const kwh = 4 * x1 + 2 * x2;
      const cal = 2 * x1 + 3 * x2;
      const minOk = x2 >= 5;
      const feasible = x1 >= 0 && x2 >= 0 && kwh <= 100 && cal <= 90 && minOk;
      return { zGpu: 50 * x1, zFpga: 40 * x2, z: 50 * x1 + 40 * x2, kwh, cal, minOk, feasible };
    };
    PyBook.setSafeHtml(
      root,
      html`
        <div class="opt-visual-card" data-opt-objective-builder>
          <p class="opt-review-kicker">Comparador interactivo · Cómo se construye el objetivo</p>
          <p class="opt-visual-lead">Compara dos planes factibles (A y B) frente a un plan tentador pero inválido (C). Observa que <strong>puntaje Z</strong> y <strong>factibilidad</strong> se comprueban por separado:</p>
          <div class="opt-obj-grid">
            ${plans.map((p) => {
              const r = evalPlan(p);
              return html`
                <div class="opt-obj-card ${r.feasible ? "is-feasible" : "is-infeasible"}">
                  <div class="opt-obj-head">
                    <strong>${p.name} · (${p.x1}, ${p.x2})</strong>
                    <span class="opt-tag">${r.feasible ? "✓ Factible" : "✗ Infactible"}</span>
                  </div>
                  <p class="opt-obj-calc">GPU: <code>50 × ${p.x1} = ${r.zGpu}</code><br>FPGA: <code>40 × ${p.x2} = ${r.zFpga}</code><br><strong>Z = ${r.z} puntos</strong></p>
                  <p class="opt-obj-check">${r.kwh}/100 kWh · ${r.cal}/90 min · FPGA ${p.x2} ≥ 5 h</p>
                </div>
              `;
            })}
          </div>
          <div class="opt-mini-check" data-obj-check>
            <p><strong>Decisión:</strong> Entre los planes <em>factibles</em> A y B, ¿cuál aporta mayor valor? (No elijas C aunque sume 1700 puntos.)</p>
            <div class="opt-guided-actions">
              <button type="button" class="code-btn" data-obj-pick="A">Plan A (1100 pts)</button>
              <button type="button" class="code-btn" data-obj-pick="B">Plan B (1550 pts)</button>
              <button type="button" class="code-btn" data-obj-pick="C">Plan C (1700 pts)</button>
            </div>
            <p class="opt-feedback" data-obj-fb aria-live="polite"></p>
          </div>
          <div class="opt-mini-check">
            <p><strong>Cierre de transferencia:</strong> Si otro equipo administra CPU (<span data-opt-math>w_1</span> [h]) con <code>30</code> solicitudes/h y RAM (<span data-opt-math>w_2</span> [h]) con <code>45</code> solicitudes/h y busca <em>maximizar solicitudes</em>, escribe la expresión objetivo antes de revelar la solución:</p>
            <textarea class="opt-solver-textarea" rows="2" aria-label="Expresión objetivo para CPU y RAM" placeholder="max Z = ..."></textarea>
            <details class="opt-visual-alt"><summary>Comparar con la expresión resuelta</summary>
              <p><span data-opt-math>\\max Z = 30w_1 + 45w_2\\;\\text{[solicitudes]}</span>. Cada aporte unitario multiplica su variable y suma en la misma unidad (solicitudes procesadas).</p>
            </details>
          </div>
        </div>
      `
    );
    const fb = root.querySelector("[data-obj-fb]");
    root.querySelectorAll("[data-obj-pick]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const k = btn.dataset.objPick;
        if (k === "B") {
          fb.textContent = "✓ Correcto: Plan B es factible (100/100 kWh, 90/90 min, 20 ≥ 5 h) y supera a Plan A (1550 > 1100 puntos).";
          fb.dataset.state = "ok";
        } else if (k === "C") {
          fb.textContent = "✗ Plan C tiene Z más alto (1700), pero es infactible: consume 118 kWh (> 100 kWh).";
          fb.dataset.state = "err";
        } else {
          fb.textContent = "✗ Plan A es factible, pero obtiene menos puntos que Plan B (1100 < 1550).";
          fb.dataset.state = "err";
        }
      });
    });
  }

  PyBook.optLessonSpecs["opt-o1-1"] = {
    introduccion: {
      heading: "Del problema a la formulación",
      lead: "Para transformar un encargo en un modelo matemático, separa primero qué decide el equipo, qué datos vienen fijados y cómo se compararán los planes válidos.",
      sections: [
        {
          title: "1. Del encargo a las decisiones",
          question: "¿Qué cantidades puede elegir el equipo y cuáles son solo datos del caso?",
          paragraphs: [
            "Cuando un encargo pide «aprovechar mejor los recursos del clúster», todavía falta precisar qué se controla. Antes de escribir símbolos, distingue las variables de decisión (horas semanales en GPU y en FPGA) de los parámetros fijos (consumo por hora, capacidades y aportes).",
            "Cada variable necesita definición, unidad y dominio. Si repartes horas de uso, puedes usar valores continuos no negativos; si cuentas equipos completos, exige integralidad desde el principio porque cambia el tipo de modelo.",
          ],
          summaryNote: "Define primero la decisión con su unidad y dominio físico; nunca confundas un parámetro fijo con una incógnita.",
          mountId: "opt-o1-1-relato-map",
          retrieval: {
            prompt: "Clasifica la condición «el clúster debe instalar un número entero no negativo de nodos GPU»: ¿define un dominio o una capacidad? Justifica en una frase.",
            hint: "Pregúntate si limita un recurso compartido entre variables o qué valores individuales puede tomar una variable.",
            answer: "Define el dominio (x ∈ ℤ≥0): restringe el conjunto de valores admisibles de la variable individual, no el consumo de un recurso compartido.",
          },
        },
        {
          title: "2. Reglas, unidades y conjunto factible",
          question: "¿Cómo asegurar que cada desigualdad respeta el recurso real y sus unidades?",
          paragraphs: [
            "Cada regla física compara un consumo total (suma de consumo unitario × cantidad) contra una capacidad en la misma unidad. Sumar kilovatios hora con minutos invalida la restricción aunque el álgebra parezca ordenada.",
            "El sentido de la desigualdad refleja la política operativa: «hasta 100» permite igualdad (≤), «al menos 5» admite el borde inferior (≥) y «exactamente» exige igualdad (=). Al reunir todas las reglas queda definido el conjunto factible: solo los planes que cumplen todas a la vez.",
          ],
          summaryNote: "Prueba siempre un valor pequeño y un valor en el borde contra la frase original para confirmar el sentido de ≤, ≥ o =.",
          mountId: "opt-o1-1-constraint-builder",
          retrieval: {
            prompt: "En la fila «2x₁ + 3x₂ ≤ 90», el lado izquierdo combina [min/h]·[h] y el derecho está en [h]. ¿Por qué falla esa fila aunque ambos lados usen números positivos?",
            hint: "Multiplica explícitamente las unidades de cada término antes de comparar con 90.",
            answer: "Falla por inconsistencia dimensional: 2x₁ + 3x₂ está en minutos y no puede compararse con 90 horas (habría que convertir 90 h a 5400 min o pasar los coeficientes a horas/hora).",
          },
        },
        {
          title: "3. Cómo se construye el objetivo",
          question: "¿Cómo elegir el mejor plan entre dos opciones igualmente factibles?",
          paragraphs: [
            "Un plan factible solo garantiza que no se rompe ninguna regla. Para ordenarlos, el objetivo asigna un puntaje (o costo) a cada plan combinando el aporte unitario por la cantidad elegida.",
            "Puntaje alto y factibilidad son verificaciones distintas: una propuesta puede prometer más puntos y aun así quedar descartada si excede la energía o los minutos de calibración. Antes de confiar en un modelo, explica cada símbolo, rechaza un plan inválido y recalcula un plan válido.",
          ],
          summaryNote: "Verifica primero la factibilidad en todas las restricciones y recién después compara el valor de la función objetivo.",
          mountId: "opt-o1-1-objective-builder",
        },
      ],
      summary: [
        "Decisiones: horas semanales (x1, x2 ≥ 0) que puedes asignar",
        "Datos: consumos por hora, topes semanales y aportes fijos",
        "Control: valida unidades por fila, sentido (≤/≥) y borde",
      ],
      glossaryTerms: [
        { term: "variables de decisión", english: "decision variables", definition: "Cantidades controlables que el modelo debe determinar, cada una con significado, unidad y dominio físico.", lessonId: "opt-o1-1" },
        { term: "parámetros fijos", english: "parameters", definition: "Datos conocidos del caso (consumos unitarios, capacidades, aportes) que no se eligen durante la optimización.", lessonId: "opt-o1-1" },
        { term: "conjunto factible", english: "feasible region", definition: "Conjunto de todos los planes que satisfacen simultáneamente todas las restricciones y el dominio.", lessonId: "opt-o1-3" },
        { term: "restricción", english: "constraint", definition: "Regla matemática (≤, ≥ o =) que limita los valores permitidos por capacidad, cuota o balance.", lessonId: "opt-o1-1" },
        { term: "integralidad", english: "integrality", definition: "Exigencia de que una variable tome solo valores enteros (por ejemplo, número de equipos completos).", lessonId: "opt-o4-1" },
        { term: "función objetivo", english: "objective function", definition: "Expresión que asigna un puntaje o costo numérico a cada plan factible para ordenarlos.", lessonId: "opt-o1-1" },
      ],
    },
    layoutMode: "modelamiento",
    preguntaInicial: {
      prompt: "¿Cuántas horas semanales conviene asignar a nodos GPU (x1) y a nodos FPGA (x2) en un clúster de laboratorio para maximizar el puntaje de cómputo sin exceder la energía ni el tiempo de calibración?",
      context: "Consulta los consumos por hora, los aportes y las condiciones semanales en la tabla antes de escribir el modelo:",
      dataTable: {
        caption: "Parámetros semanales del clúster GPU / FPGA (sin revelar el modelo ni el óptimo)",
        columns: ["Tecnología", "Energía (disponible: 100 kWh/sem)", "Calibración (disponible: 90 min/sem)", "Reserva mínima semanal", "Aporte de cómputo"],
        rows: [
          ["Nodos GPU (x1)", "4 kWh por hora", "2 min por hora", "Sin mínimo adicional", "50 puntos por hora"],
          ["Nodos FPGA (x2)", "2 kWh por hora", "3 min por hora", "Al menos 5 h (contrato telemetría)", "40 puntos por hora"],
        ],
        note: "Las cantidades de horas semanales se expresan en la misma escala de turno (no pueden ser negativas).",
      },
    },
    notacion: {
      summary: "Separamos primero los parámetros fijos, luego las variables continuas no negativas, después las restricciones con unidades homogéneas y finalmente la función objetivo.",
      formula: "max Z = 50 x1 + 40 x2\ns.a.  4 x1 + 2 x2 <= 100   [kWh]\n      2 x1 + 3 x2 <= 90    [min]\n      x2 >= 5              [h]\n      x1 >= 0,  x2 >= 0    [h]",
      caption: "Modelo lineal completo — Clúster GPU/FPGA",
      translationRows: [
        { enunciado: "Horas semanales en GPU y FPGA", ecuacion: "x1 >= 0, x2 >= 0", rol: "Variables de decisión y dominio" },
        { enunciado: "Tope eléctrico de 100 kWh/sem", ecuacion: "4 x1 + 2 x2 <= 100", rol: "Restricción energética [kWh]" },
        { enunciado: "Tope de calibración de 90 min/sem", ecuacion: "2 x1 + 3 x2 <= 90", rol: "Restricción de calibración [min]" },
        { enunciado: "Contrato mínimo de telemetría", ecuacion: "x2 >= 5", rol: "Restricción de cuota mínima [h]" },
        { enunciado: "Puntaje semanal ponderado", ecuacion: "max Z = 50 x1 + 40 x2", rol: "Función objetivo [puntos]" },
      ],
    },
    ejemploResuelto: {
      statement: "Al intersectar las dos restricciones de capacidad activa (4x1 + 2x2 = 100 y 2x1 + 3x2 = 90) y evaluar los vértices factibles obtenemos el plan óptimo:",
      steps: [
        "Simplificando 4x1 + 2x2 = 100 resulta x2 = 50 - 2x1. Al sustituir en 2x1 + 3(50 - 2x1) = 90 se obtiene 150 - 4x1 = 90, luego x1 = 15 h y x2 = 20 h.",
        "Chequeo de unidades en (15, 20): energía = (4 kWh/h)(15 h) + (2 kWh/h)(20 h) = 100 kWh <= 100 kWh; calibración = (2 min/h)(15 h) + (3 min/h)(20 h) = 90 min <= 90 min; cuota = 20 h >= 5 h.",
        "Comparación de vértices: Z(0, 5) = 200; Z(0, 30) = 1200; Z(22.5, 5) = 1325; Z(15, 20) = 50(15) + 40(20) = 1550.",
      ],
      conclusion: "El plan óptimo asigna 15 h a GPU y 20 h a FPGA, logrando Z* = 1550 puntos.",
    },
    visualizacion: {
      title: "Animación: del enunciado al modelo",
      summary: "Recorre paso a paso cómo cada frase del encargo se traduce en parámetros, dominio, desigualdades y objetivo.",
      interactiveMountId: "opt-o1-1-anim",
    },
    intuicion: "Un modelo falla antes de resolverse cuando mezcla parámetros con variables, omite el dominio físico (x >= 0) o suma magnitudes con unidades incompatibles (horas con minutos). Verificar las dimensiones de cada fila garantiza que el solver resuelva el problema real y no un artefacto algebraico.",
    practicaGuiada: {
      prompt: "Antes de pasar a los ejercicios autónomos, valida cómo evitar el error más común al convertir minutos y horas:",
      interactiveMountId: "opt-o1-1-prac",
      hint: "Multiplica la unidad de la variable [h] por la unidad del coeficiente [min/h]: el resultado [min] debe coincidir con la unidad del lado derecho.",
    },
    ejerciciosMountId: "opt-o1-1-ejercicios",
    resumen: [
      { title: "Parámetros y variables de decisión", text: "Todo modelo parte identificando parámetros fijos (datos) y variables de decisión con su dominio físico." },
      { title: "Consistencia dimensional y sentido", text: "Cada restricción exige consistencia dimensional entre lado izquierdo y derecho, además del sentido correcto (<= para topes, >= para mínimos)." },
      { title: "Validación y prevención de errores", text: "Comprobar una solución candidata contra todas las restricciones y unidades previene errores silenciosos." },
    ],
    cierre: "Cierre: ya cuentas con un protocolo verificable para pasar de un encargo verbal a un modelo matemático consistente. En la siguiente clase distinguirás cuándo basta encontrar una solución factible (CSP) y cuándo optimizar un objetivo (COP).",
    nextLesson: { id: "opt-o1-2", label: "Continuar con O1-2: CSP vs. COP →" },
    mount(article) {
      const cat = PyBook._ctx?.optCatalog;
      const spec = PyBook.optLessonSpecs["opt-o1-1"];
      PyBook.optTemplates.mountIntroGlossary(article, cat, spec.introduccion?.glossaryTerms);
      mountO11RelatoMap(article.querySelector("#opt-o1-1-relato-map"));
      mountO11ConstraintBuilder(article.querySelector("#opt-o1-1-constraint-builder"));
      mountO11ObjectiveBuilder(article.querySelector("#opt-o1-1-objective-builder"));
      PyBook.optTemplates.mountOptStepper(article.querySelector("#opt-o1-1-anim"), O11_ANIMATION);
      mountO11Guided(article.querySelector("#opt-o1-1-prac"));
      mountO11Exercises(article.querySelector("#opt-o1-1-ejercicios"));
      const exRoot = article.querySelector("#opt-o1-1-ejercicios");
      if (exRoot && !article.querySelector("#opt-o1-1-hoja-blanca")) {
        const { html } = PyBook._ctx;
        const box = document.createElement("details");
        box.id = "opt-o1-1-hoja-blanca";
        box.className = "opt-card";
        PyBook.setSafeHtml(
          box,
          html`<summary><strong>Práctica desde hoja en blanco (sin variables dadas): Taller de kits + variante MILP</strong></summary>
            <p>Un taller arma kits Básico (2 h ensamblaje, 45 min prueba, venta $50 mil, costo variable $38 mil, mínimo 4) y Pro (3 h ensamblaje, 30 min prueba, venta $42 mil, costo variable $22 mil, mínimo 2). Disponibilidad semanal: 36 h ensamblaje y 12 h prueba. Define conjuntos, parámetros, variables con unidad y dominio, objetivo y restricciones.</p>
            <p><strong>Contraste (modelo factible, objetivo erróneo):</strong> maximizar ingresos brutos (<code>50x_B + 42x_P</code>) cumple todas las cotas pero elige <code>(14.4, 2.4)</code> con margen real <code>$220.8</code> mil, perdiendo <code>$13.87</code> mil/sem frente al óptimo de margen neto <code>(4, 28/3) → $234.67</code> mil.</p>
            <p><strong>Variante (setup fijo + binarias):</strong> con costos fijos <code>(30, 40)</code> mil y demanda condicional <code>x_i ≥ d_i y_i</code>, el óptimo cambia a producir solo Pro: <code>(0, 12, y_B=0, y_P=1) → $200</code> mil vs. <code>$162</code> mil activando ambas líneas. La rúbrica separa error de modelo (90 pts) de error aritmético (10 pts).</p>`
        );
        exRoot.after(box);
      }
    },
  };
})();
