/**
 * EVENT HORIZON — Physics Lab Drawer, Chapter 07 (Beyond Newton),
 * All 11 Experiments & 7-Stage Guided Exhibition Tour.
 *
 * Strictly zero external dependencies. Uses `window.HorizonPhysics` and
 * `window.HorizonCharts`, and connects to `static/app.js` via `window.HorizonApp`.
 */
(() => {
  "use strict";

  const HP = window.HorizonPhysics;
  const HC = window.HorizonCharts;
  if (!HP || !HC) {
    console.error("HorizonPhysics or HorizonCharts missing before lab_ui.js.");
    return;
  }

  // =========================================================================
  // 1. FORMATTING HELPERS
  // =========================================================================
  function fmtSci(val, dec = 3) {
    if (!Number.isFinite(val)) return "—";
    if (val === 0) return "0";
    const abs = Math.abs(val);
    if (abs >= 1e5 || abs < 1e-2) return val.toExponential(dec);
    if (abs >= 100) return val.toLocaleString(undefined, { maximumFractionDigits: 2 });
    return val.toFixed(dec);
  }

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // =========================================================================
  // 2. LAB SUBSYSTEM STATE (Isolated per Chapter / Experiment)
  // =========================================================================
  const labState = {
    open: false,
    lastFocusedBeforeOpen: null,
    activeChapter: 1,
    activeTab: {
      1: "exp01",
      2: "exp02",
      3: "exp03",
      4: "exp05",
      5: "exp07",
      6: "exp06_3d",
      7: "exp09",
    },

    // Exp 01 & 01B: Compress Earth
    exp01: {
      logT: 0.0, // 0 => 6371 km, 1 => exact Rs (8.87 mm)
      animating: false,
      detectorKm: 10000.0,
      plotMetric: "gravity", // gravity | escape | compactness
    },

    // Exp 02 & 02B: Velocity Verlet Orbit
    exp02: {
      startQ: 100,
      speedRatio: 1.0,
      angleDeg: 0,
      stepsPerT0: 1000,
      timeScale: 1.0,
      showTrail: true,
      showVectors: true,
      running: false,
      sim: null,
      accTime: 0,
      activePlot: "radius", // radius | K | U | E | h | conv
      convergenceRows: null,
    },

    // Exp 03 & 04: Tides
    exp03: {
      lengthM: 2.0,
      recordedPoints: [], // { massSolar, lengthM, q, rM, gN_m_s2, tidal_m_s2, gN_g, tidal_g }
      compareBefore: null,
      compareAfter: null,
      plotMode: "raw", // raw | loglog
    },
    exp04: {
      lockMode: "fixed_q", // fixed_q | fixed_r
      q: 2.0,
      rKm: 50000.0,
      massA: 10.0,
      massB: 50.0,
    },

    // Exp 05 & 06: Clocks & Redshift
    exp05: {
      rows: [],
    },
    exp06: {
      emittedNm: 550.0,
      plotMode: "wavelength", // wavelength | redshift
    },

    // Exp 07, 08 & Einstein Ring
    exp07: {
      B: 10.0,
      stepH: 0.002,
      result: null,
      animFrac: 1.0,
      animating: false,
      // Exp 08 binary search state
      bracketLo: 2.59,
      bracketHi: 2.61,
      trials: 0,
      lastTrial: null,
      plotMode: "vsB", // vsB | vsInvB
      // Optional Einstein ring
      ringMass: 10.0,
      ringDL: 500.0,
      ringDS: 1000.0,
      ringBeta: 0.0,
    },

    // Ch. 07 & Exp 09: Beyond Newton
    ch7: {
      q0: 4.0,
      deltaQ: -0.01,
      ds: 0.025,
      running: false,
      simGR: null,
      simNewton: null,
      showOverlay: true,
    },

    // Linear 8-Stage Professor Presentation Mode
    guided: {
      active: false,
      paused: false,
      stepIndex: 0,
      notesOpen: false,
      notesTab: "what", // what | how | qa
      savedSnapshot: null,
    },
  };

  function getActiveMassSolar() {
    if (window.HorizonApp && typeof window.HorizonApp.getActiveModel === "function") {
      return window.HorizonApp.getActiveModel().massSolar;
    }
    return 10.0;
  }

  function getActiveStellarMassSolar() {
    if (window.HorizonApp && typeof window.HorizonApp.getActiveModel === "function") {
      return window.HorizonApp.getActiveModel().stellarMassSolar;
    }
    return 10.0;
  }

  // =========================================================================
  // 3. THREE-LEVEL DEPTH HELPER (Visitor / Physics / Computation)
  // =========================================================================
  function depthLevelsHtml({ visitor, physics, computation }) {
    return (
      `<div class="lab-depth-stack">` +
      `<details class="lab-depth">` +
      `<summary class="lab-depth-sum mono">QUICK EXPLANATION (20&ndash;30 s)</summary>` +
      `<div class="lab-depth-body">${visitor}</div>` +
      `</details>` +
      `<details class="lab-depth">` +
      `<summary class="lab-depth-sum mono">PHYSICS &amp; DERIVATION</summary>` +
      `<div class="lab-depth-body">${physics}</div>` +
      `</details>` +
      `<details class="lab-depth">` +
      `<summary class="lab-depth-sum mono">CODE &amp; NUMERICAL METHOD</summary>` +
      `<div class="lab-depth-body">${computation}</div>` +
      `</details>` +
      `</div>`
    );
  }

  // =========================================================================
  // 4. EXPERIMENT RENDERERS (Chapters 01–07 inside Drawer)
  // =========================================================================
  function renderDrawerForChapter(chNum) {
    labState.activeChapter = chNum;
    const body = document.getElementById("lab-drawer-body");
    const titleEl = document.getElementById("lab-drawer-title");
    const tabsEl = document.getElementById("lab-drawer-tabs");
    if (!body || !titleEl || !tabsEl) return;

    const chapterTitles = {
      1: "Ch. 01 · Scale & Gravitational Collapse",
      2: "Ch. 02 · Escape & Orbital Mechanics",
      3: "Ch. 03 · Tidal Gravity & Mass Scaling",
      4: "Ch. 04 · Clocks & Gravitational Redshift",
      5: "Ch. 05 · Single Photon & Lensing Lab",
      6: "Ch. 06 · 3D Horizon Telemetry & Audit",
      7: "Ch. 07 · Beyond Newton Perturbation Lab",
    };
    titleEl.textContent = chapterTitles[chNum] || "Physics Lab";

    const tabDefs = {
      1: [
        ["exp01", "Exp 01 · Collapse"],
        ["exp01b", "Exp 01B · Detector"],
      ],
      2: [
        ["exp02", "Exp 02 · Verlet Orbit"],
        ["exp02b", "Exp 02B · Accuracy"],
      ],
      3: [
        ["exp03", "Exp 03 · Halve r"],
        ["exp04", "Exp 04 · BH Mass"],
      ],
      4: [
        ["exp05", "Exp 05 · Fixed r / q"],
        ["exp06", "Exp 06 · Redshift"],
      ],
      5: [
        ["exp07", "Exp 07 · Photon"],
        ["exp08", "Exp 08 · Capture"],
        ["einstein", "Einstein Ring"],
      ],
      6: [["exp06_3d", "3D Audit & Presets"]],
      7: [["exp09", "Exp 09 · Stability"]],
    };

    const defs = tabDefs[chNum] || [];
    if (!defs.some(([id]) => id === labState.activeTab[chNum])) {
      labState.activeTab[chNum] = defs[0]?.[0] || "";
    }
    const curTab = labState.activeTab[chNum];

    tabsEl.innerHTML = defs
      .map(
        ([id, lbl]) =>
          `<button type="button" class="lab-tab-btn${id === curTab ? " active" : ""}" data-lab-tab="${id}">${lbl}</button>`
      )
      .join("");
    tabsEl.querySelectorAll("[data-lab-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        labState.activeTab[chNum] = btn.dataset.labTab;
        renderDrawerForChapter(chNum);
      });
    });

    if (chNum === 1) renderCh1Lab(body, curTab);
    else if (chNum === 2) renderCh2Lab(body, curTab);
    else if (chNum === 3) renderCh3Lab(body, curTab);
    else if (chNum === 4) renderCh4Lab(body, curTab);
    else if (chNum === 5) renderCh5Lab(body, curTab);
    else if (chNum === 6) renderCh6Lab(body);
    else if (chNum === 7) renderCh7Lab(body);
  }

  // ---- CHAPTER 01: Exp 01 & Exp 01B ----
  function renderCh1Lab(container, tab) {
    const is01B = tab === "exp01b";
    container.innerHTML = `
      <div class="lab-card">
        <div class="lab-q mono">${is01B ? "EXP 01B · SHELL THEOREM" : "EXP 01 · GRAVITATIONAL COLLAPSE"}</div>
        <p class="lab-prompt">${
          is01B
            ? "Question: If Earth shrinks at constant mass, does a satellite detector fixed at 10,000 km feel stronger gravity?"
            : "Question: How small must Earth be compressed (at fixed mass) before its escape velocity reaches the speed of light?"
        }</p>

        <div class="lab-control-row">
          <div class="lab-slider-head">
            <label for="lab-e1-slider" class="mono">HYPOTHETICAL RADIUS R</label>
            <output id="lab-e1-r-out" class="mono">6,371.0 km</output>
          </div>
          <input type="range" id="lab-e1-slider" min="0" max="1" step="0.001" value="${labState.exp01.logT}">
        </div>

        <div class="lab-preset-row">
          <button type="button" class="lab-btn" data-e1-r="6371000">6,371 km</button>
          <button type="button" class="lab-btn" data-e1-r="1000000">1,000 km</button>
          <button type="button" class="lab-btn" data-e1-r="100000">100 km</button>
          <button type="button" class="lab-btn" data-e1-r="10000">10 km</button>
          <button type="button" class="lab-btn" data-e1-r="1000">1 km</button>
          <button type="button" class="lab-btn" data-e1-r="1">1 m</button>
          <button type="button" class="lab-btn accent" data-e1-r="${HP.RS_EARTH_EXACT_M}">Rₛ (8.87 mm)</button>
        </div>

        <div class="lab-action-row">
          ${
            is01B
              ? `<button type="button" id="lab-e1-halve" class="lab-btn primary">Halve R (Test 4× / √2× / 1×)</button>`
              : `<button type="button" id="lab-e1-compress" class="lab-btn primary">${labState.exp01.animating ? "Pause" : "Compress"}</button>`
          }
          <button type="button" id="lab-e1-reset" class="lab-btn">Reset</button>
        </div>

        <div id="lab-e1-readout" class="lab-metrics-grid mono"></div>
        <div id="lab-e1-status" class="lab-banner"></div>

        <div class="lab-plot-switch">
          <button type="button" class="lab-pill${labState.exp01.plotMetric === "gravity" ? " active" : ""}" data-e1-plot="gravity">1. Gravity vs R</button>
          <button type="button" class="lab-pill${labState.exp01.plotMetric === "escape" ? " active" : ""}" data-e1-plot="escape">2. Escape v vs R</button>
          <button type="button" class="lab-pill${labState.exp01.plotMetric === "compactness" ? " active" : ""}" data-e1-plot="compactness">3. Compactness vs R</button>
        </div>
        <canvas id="lab-e1-canvas" class="lab-chart-canvas" height="190"></canvas>

        ${
          is01B
            ? `<p class="lab-note"><strong>Solar Thought Experiment:</strong> Replacing the Sun with a spherical 1 M☉ black hole (Rₛ ≈ 2.95 km) leaves Earth's orbital gravity <em>GM<sub>☉</sub>/r²</em> unchanged at 1 AU (Newton's Shell Theorem), though sunlight would vanish immediately.</p>`
            : ""
        }

        ${depthLevelsHtml({
          visitor: is01B
            ? "<p><strong>Prediction:</strong> Halving R makes surface gravity 4× stronger and escape speed √2× faster, while the fixed detector at 10,000 km stays constant (3.99 m/s²).</p><p><strong>Why:</strong> Outside any spherically symmetric mass, gravity depends only on total enclosed mass M and distance from the center.</p>"
            : "<p><strong>Prediction:</strong> Compressing Earth's 5.97×10²⁴ kg mass without changing M raises escape speed as 1/√R until R = 8.87 mm, where v<sub>esc</sub> → c.</p><p><strong>Note:</strong> This is a thought experiment — real Earth cannot self-collapse because electromagnetic &amp; degeneracy pressure resist gravity.</p>",
          physics:
            "<p><strong>Controlled:</strong> M = 5.9722×10²⁴ kg (fixed), detector r<sub>det</sub> = 10,000 km.<br>" +
            "<strong>Independent:</strong> Spherical radius R ∈ [R<sub>s</sub>, 6,371 km].<br>" +
            "<strong>Dependent:</strong> g<sub>surf</sub> = GM/R², v<sub>esc</sub> = √(2GM/R), compactness C = R<sub>s</sub>/R, mean geometric density 3M/(4πR³).</p>" +
            "<p><strong>Derivation &amp; Limit:</strong> Setting ½mv² − GMm/R = 0 yields v<sub>esc</sub> = √(2GM/R). Although setting v<sub>esc</sub> = c gives the same coordinate value 2GM/c², Newtonian energy does <em>not</em> derive the relativistic horizon; the stationary surface model stops at R = R<sub>s</sub>.</p>",
          computation:
            "<p><strong>Functions:</strong> <code>HorizonPhysics.compressRadiusFromLogT</code> &amp; <code>evaluateCompressEarth</code> in <code>static/physics_lab.js</code>.<br>" +
            "<strong>Mapping:</strong> Logarithmic slider R = R<sub>init</sub>(R<sub>s</sub>/R<sub>init</sub>)<sup>t</sup> snapping exact endpoint t = 1 to R<sub>s</sub> = 2GM<sub>⊕</sub>/c² (never rounded 8.87 mm). Analytic SI evaluation.</p>",
        })}
      </div>
    `;

    const slider = container.querySelector("#lab-e1-slider");
    slider.addEventListener("input", () => {
      labState.exp01.animating = false;
      labState.exp01.logT = Number(slider.value);
      updateCh1UI();
    });
    container.querySelectorAll("[data-e1-r]").forEach((btn) => {
      btn.addEventListener("click", () => {
        labState.exp01.animating = false;
        const targetR = Number(btn.dataset.e1R);
        labState.exp01.logT = HP.logTFromCompressRadius(targetR);
        slider.value = String(labState.exp01.logT);
        updateCh1UI();
      });
    });
    container.querySelectorAll("[data-e1-plot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        labState.exp01.plotMetric = btn.dataset.e1Plot;
        container.querySelectorAll("[data-e1-plot]").forEach((b) => b.classList.toggle("active", b === btn));
        updateCh1UI();
      });
    });
    const compBtn = container.querySelector("#lab-e1-compress");
    if (compBtn) {
      compBtn.addEventListener("click", () => {
        if (labState.exp01.logT >= 0.999) labState.exp01.logT = 0.0;
        labState.exp01.animating = !labState.exp01.animating;
        compBtn.textContent = labState.exp01.animating ? "Pause" : "Compress";
      });
    }
    const halveBtn = container.querySelector("#lab-e1-halve");
    if (halveBtn) {
      halveBtn.addEventListener("click", () => {
        const curR = HP.compressRadiusFromLogT(labState.exp01.logT);
        const nextR = Math.max(HP.RS_EARTH_EXACT_M, curR * 0.5);
        labState.exp01.logT = HP.logTFromCompressRadius(nextR);
        slider.value = String(labState.exp01.logT);
        updateCh1UI();
      });
    }
    container.querySelector("#lab-e1-reset").addEventListener("click", () => {
      labState.exp01.animating = false;
      labState.exp01.logT = 0.0;
      slider.value = "0";
      if (compBtn) compBtn.textContent = "Compress";
      updateCh1UI();
    });

    updateCh1UI();
  }

  function formatLengthSI(m) {
    if (m >= 1000) return `${(m / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })} km`;
    if (m >= 1) return `${m.toFixed(2)} m`;
    return `${(m * 1000).toFixed(3)} mm`;
  }

  function updateCh1UI() {
    const rOut = document.getElementById("lab-e1-r-out");
    const grid = document.getElementById("lab-e1-readout");
    const status = document.getElementById("lab-e1-status");
    const cv = document.getElementById("lab-e1-canvas");
    if (!rOut || !grid || !cv) return;

    const rM = HP.compressRadiusFromLogT(labState.exp01.logT);
    const res = HP.evaluateCompressEarth(rM, labState.exp01.detectorKm * 1000);
    rOut.textContent = formatLengthSI(rM);

    const vStr = res.surfaceAvailable
      ? `${(res.escapeSpeed_m_s / 1000).toLocaleString(undefined, { maximumFractionDigits: 2 })} km/s (${res.escapeSpeed_pct_c.toFixed(3)}% c)`
      : "v_esc → c (exterior limit)";
    const gStr = res.surfaceAvailable
      ? `${fmtSci(res.surfaceField_m_s2, 2)} m/s² (${fmtSci(res.surfaceField_g, 2)} g)`
      : "Unavailable at R ≤ Rₛ";

    grid.innerHTML = `
      <div><span>Escape Speed</span><strong>${vStr}</strong></div>
      <div><span>Surface Field</span><strong>${gStr}</strong></div>
      <div><span>Compactness Rₛ/R</span><strong>${res.atHorizon ? "1.0000" : fmtSci(res.compactness, 3)}</strong></div>
      <div><span>Detector @ 10,000 km</span><strong>${res.detectorField_m_s2.toFixed(4)} m/s²</strong></div>
      <div><span>Compression R₀/R</span><strong>${fmtSci(res.compressionFactor, 2)}×</strong></div>
      <div><span>Mean Density (geom.)</span><strong>${fmtSci(res.geomMeanDensity_kg_m3, 2)} kg/m³</strong></div>
    `;
    status.textContent = res.statusLabel;
    status.className = `lab-banner ${res.atHorizon ? "warn" : "ok"}`;

    // Sample curve across t in [0, 0.995]
    const n = 90;
    const ptsSurf = [];
    const ptsDet = [];
    const ptsEsc = [];
    const ptsComp = [];
    for (let i = 0; i <= n; i++) {
      const t = (i / n) * 0.996;
      const rm = HP.compressRadiusFromLogT(t);
      const ev = HP.evaluateCompressEarth(rm, labState.exp01.detectorKm * 1000);
      if (ev.surfaceAvailable) {
        ptsSurf.push([rm, ev.surfaceField_m_s2]);
        ptsDet.push([rm, ev.detectorField_m_s2]);
        ptsEsc.push([rm, ev.escapeSpeed_m_s / 1000]);
        ptsComp.push([rm, ev.compactness]);
      }
    }

    const metric = labState.exp01.plotMetric;
    if (metric === "gravity") {
      HC.drawLinePlot(cv, {
        title: "GRAPH 01 · SURFACE & DETECTOR GRAVITY vs RADIUS (LOG-LOG)",
        xLabel: "Hypothetical Earth Radius R [m]",
        yLabel: "Field g [m/s²]",
        xLog: true,
        yLog: true,
        series: [
          { label: "Surface GM/R²", points: ptsSurf, color: "#ffffff" },
          { label: "Detector @ 10⁴ km", points: ptsDet, color: "#38bdf8", dash: [5, 4] },
        ],
        vLines: [{ x: HP.RS_EARTH_EXACT_M, label: "Rₛ 8.87mm", color: "#fb7185" }],
        markers: res.surfaceAvailable
          ? [{ x: rM, y: res.surfaceField_m_s2, label: "Now", color: "#fbbf24" }]
          : [],
      });
    } else if (metric === "escape") {
      HC.drawLinePlot(cv, {
        title: "GRAPH 02 · ESCAPE VELOCITY vs RADIUS (LOG-LOG)",
        xLabel: "Hypothetical Earth Radius R [m]",
        yLabel: "v_esc [km/s]",
        xLog: true,
        yLog: true,
        series: [{ label: "√(2GM/R)", points: ptsEsc, color: "#38bdf8" }],
        hLines: [{ y: HP.C / 1000, label: "c = 299,792 km/s", color: "#fb7185" }],
        vLines: [{ x: HP.RS_EARTH_EXACT_M, label: "Rₛ", color: "#fb7185" }],
        markers: res.surfaceAvailable
          ? [{ x: rM, y: res.escapeSpeed_m_s / 1000, label: `${(res.escapeSpeed_m_s / 1000).toFixed(1)}`, color: "#fbbf24" }]
          : [],
      });
    } else {
      HC.drawLinePlot(cv, {
        title: "GRAPH 03 · COMPACTNESS Rₛ/R vs RADIUS (LOG-LOG)",
        xLabel: "Hypothetical Earth Radius R [m]",
        yLabel: "Compactness Rₛ/R",
        xLog: true,
        yLog: true,
        series: [{ label: "C = Rₛ/R", points: ptsComp, color: "#fbbf24" }],
        hLines: [{ y: 1.0, label: "Horizon C = 1", color: "#fb7185" }],
        markers: [{ x: rM, y: Math.min(1, res.compactness), label: "Now", color: "#ffffff" }],
      });
    }
  }

  // ---- CHAPTER 02: Exp 02 & Exp 02B ----
  function initVerletSim() {
    labState.exp02.sim = HP.createVerletOrbitState({
      massSolar: getActiveStellarMassSolar(),
      startQ: labState.exp02.startQ,
      speedRatio: labState.exp02.speedRatio,
      angleDeg: labState.exp02.angleDeg,
      stepsPerT0: labState.exp02.stepsPerT0,
      cutoffQ: 20.0,
    });
    labState.exp02.accTime = 0;
  }

  function renderCh2Lab(container, tab) {
    if (!labState.exp02.sim) initVerletSim();
    const is02B = tab === "exp02b";

    container.innerHTML = `
      <div class="lab-card">
        <div class="lab-q mono">${is02B ? "EXP 02B · NUMERICAL ACCURACY & CONVERGENCE" : "EXP 02 · VELOCITY VERLET ORBITAL MECHANICS"}</div>
        <p class="lab-prompt">${
          is02B
            ? "Measure conservation of specific energy E, angular momentum h, interpolated period T, and return-position convergence across step counts."
            : "Integrate a Newtonian spacecraft orbit from r₀ = q₀Rₛ using Velocity Verlet. Test speed ratios s = v/v_c to produce ellipses, circles, parabolas, and hyperbolas."
        }</p>

        <div class="lab-form-grid">
          <label>Start q₀ (Rₛ)<input type="number" id="lab-e2-q0" min="30" max="500" step="5" value="${labState.exp02.startQ}"></label>
          <label>Speed s = v/v_c<input type="number" id="lab-e2-s" min="0" max="3" step="0.01" value="${labState.exp02.speedRatio.toFixed(4)}"></label>
          <label>Angle (° outward)<input type="number" id="lab-e2-ang" min="-89" max="89" step="1" value="${labState.exp02.angleDeg}"></label>
          <label>Steps / T₀<input type="number" id="lab-e2-steps" min="50" max="5000" step="50" value="${labState.exp02.stepsPerT0}"></label>
        </div>

        <div class="lab-preset-row">
          <button type="button" class="lab-btn" data-e2-s="0.8">0.8 (Inner)</button>
          <button type="button" class="lab-btn" data-e2-s="1.0">1.0 (Circle)</button>
          <button type="button" class="lab-btn" data-e2-s="1.2">1.2 (Outer)</button>
          <button type="button" class="lab-btn" data-e2-s="${Math.SQRT2}">√2 (Parabola)</button>
          <button type="button" class="lab-btn" data-e2-s="1.6">1.6 (Hyperbola)</button>
        </div>

        <div class="lab-action-row">
          <button type="button" id="lab-e2-play" class="lab-btn primary">${labState.exp02.running ? "Pause" : "Launch / Run"}</button>
          <button type="button" id="lab-e2-step" class="lab-btn">Single Step</button>
          <button type="button" id="lab-e2-reset" class="lab-btn">Reset</button>
          <button type="button" id="lab-e2-trail" class="lab-btn${labState.exp02.showTrail ? " active" : ""}">Trail</button>
          <button type="button" id="lab-e2-vec" class="lab-btn${labState.exp02.showVectors ? " active" : ""}">Vectors</button>
        </div>

        ${!is02B ? `<canvas id="lab-e2-orbit" class="lab-chart-canvas" height="225"></canvas>` : ""}
        <div id="lab-e2-readout" class="lab-metrics-grid mono"></div>
        <div id="lab-e2-status" class="lab-banner"></div>

        <div class="lab-plot-switch">
          <button type="button" class="lab-pill${labState.exp02.activePlot === "radius" ? " active" : ""}" data-e2-plot="radius">4. r(t)</button>
          <button type="button" class="lab-pill${labState.exp02.activePlot === "K" ? " active" : ""}" data-e2-plot="K">5. K(t)</button>
          <button type="button" class="lab-pill${labState.exp02.activePlot === "U" ? " active" : ""}" data-e2-plot="U">6. U(t)</button>
          <button type="button" class="lab-pill${labState.exp02.activePlot === "E" ? " active" : ""}" data-e2-plot="E">7. E(t)</button>
          <button type="button" class="lab-pill${labState.exp02.activePlot === "h" ? " active" : ""}" data-e2-plot="h">8. h(t)</button>
          <button type="button" class="lab-pill${labState.exp02.activePlot === "conv" ? " active" : ""}" data-e2-plot="conv">9. Error vs Δt</button>
        </div>
        <canvas id="lab-e2-plot" class="lab-chart-canvas" height="175"></canvas>

        ${
          is02B
            ? `<div class="lab-action-row"><button type="button" id="lab-e2-run-conv" class="lab-btn primary">Run 4-Step Convergence Test (100, 500, 1000, 5000)</button></div>
               <div id="lab-e2-conv-table" class="lab-mini-table"></div>`
            : ""
        }

        ${depthLevelsHtml({
          visitor:
            "<p><strong>Prediction:</strong> At speed ratio s = 1 (v = v<sub>c</sub>) with 0° launch angle, the orbit is circular. Below 1 it dips inward; at √2 ≈ 1.414 it reaches marginal parabolic escape; above √2 it escapes on a hyperbola.</p>",
          physics:
            "<p><strong>Equations:</strong> F = GMm/r² = mv²/r ⇒ v<sub>c</sub> = √(GM/r₀), v<sub>esc</sub> = √2 v<sub>c</sub>, circular period T₀ = 2π√(r₀³/GM). Central force satisfies r × F = 0, conserving specific angular momentum h = x v<sub>y</sub> − y v<sub>x</sub> (Kepler's 2nd Law).<br>" +
            "<strong>Scope:</strong> Weak-field Newtonian point-mass model with educational 20 R<sub>s</sub> cutoff (not an event horizon).</p>",
          computation:
            "<p><strong>Functions:</strong> <code>createVerletOrbitState</code>, <code>stepVerletOrbit</code>, <code>runVerletConvergenceTest</code> in <code>static/physics_lab.js</code>.<br>" +
            "<strong>Method:</strong> Symplectic Velocity Verlet (half-kick, drift, recompute a, finish kick). Period measured by same-direction y=0 crossing interpolation. Expected 2nd-order convergence O(Δt²).</p>",
        })}
      </div>
    `;

    const applyParams = (autoRun = false) => {
      labState.exp02.startQ = Math.max(30, Number(container.querySelector("#lab-e2-q0").value) || 100);
      labState.exp02.speedRatio = Math.max(0, Number(container.querySelector("#lab-e2-s").value));
      labState.exp02.angleDeg = Number(container.querySelector("#lab-e2-ang").value) || 0;
      labState.exp02.stepsPerT0 = Math.max(50, Math.min(5000, Number(container.querySelector("#lab-e2-steps").value) || 1000));
      initVerletSim();
      labState.exp02.running = autoRun;
      const playBtn = container.querySelector("#lab-e2-play");
      if (playBtn) playBtn.textContent = labState.exp02.running ? "Pause" : "Launch / Run";
      updateCh2UI();
    };

    ["#lab-e2-q0", "#lab-e2-s", "#lab-e2-ang", "#lab-e2-steps"].forEach((sel) => {
      container.querySelector(sel).addEventListener("change", () => applyParams(false));
    });
    container.querySelectorAll("[data-e2-s]").forEach((btn) => {
      btn.addEventListener("click", () => {
        container.querySelector("#lab-e2-s").value = Number(btn.dataset.e2S).toFixed(4);
        container.querySelector("#lab-e2-ang").value = "0";
        applyParams(true);
      });
    });
    container.querySelector("#lab-e2-play").addEventListener("click", (e) => {
      if (labState.exp02.sim.stopped) initVerletSim();
      labState.exp02.running = !labState.exp02.running;
      e.target.textContent = labState.exp02.running ? "Pause" : "Resume";
    });
    container.querySelector("#lab-e2-step").addEventListener("click", () => {
      labState.exp02.running = false;
      container.querySelector("#lab-e2-play").textContent = "Resume";
      HP.stepVerletOrbit(labState.exp02.sim, 1);
      updateCh2UI();
    });
    container.querySelector("#lab-e2-reset").addEventListener("click", () => applyParams(false));
    container.querySelector("#lab-e2-trail").addEventListener("click", (e) => {
      labState.exp02.showTrail = !labState.exp02.showTrail;
      e.target.classList.toggle("active", labState.exp02.showTrail);
      updateCh2UI();
    });
    container.querySelector("#lab-e2-vec").addEventListener("click", (e) => {
      labState.exp02.showVectors = !labState.exp02.showVectors;
      e.target.classList.toggle("active", labState.exp02.showVectors);
      updateCh2UI();
    });
    container.querySelectorAll("[data-e2-plot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        labState.exp02.activePlot = btn.dataset.e2Plot;
        if (labState.exp02.activePlot === "conv" && !labState.exp02.convergenceRows) {
          labState.exp02.convergenceRows = HP.runVerletConvergenceTest(getActiveStellarMassSolar(), labState.exp02.startQ);
        }
        container.querySelectorAll("[data-e2-plot]").forEach((b) => b.classList.toggle("active", b === btn));
        updateCh2UI();
      });
    });
    const convBtn = container.querySelector("#lab-e2-run-conv");
    if (convBtn) {
      convBtn.addEventListener("click", () => {
        labState.exp02.convergenceRows = HP.runVerletConvergenceTest(getActiveStellarMassSolar(), labState.exp02.startQ);
        labState.exp02.activePlot = "conv";
        container.querySelectorAll("[data-e2-plot]").forEach((b) => b.classList.toggle("active", b.dataset.e2Plot === "conv"));
        updateCh2UI();
      });
    }

    updateCh2UI();
  }

  function updateCh2UI() {
    const s = labState.exp02.sim;
    const grid = document.getElementById("lab-e2-readout");
    const status = document.getElementById("lab-e2-status");
    const orbitCv = document.getElementById("lab-e2-orbit");
    const plotCv = document.getElementById("lab-e2-plot");
    if (!s || !grid || !plotCv) return;

    if (orbitCv) {
      HC.drawOrbitCanvas(orbitCv, s, { showTrail: labState.exp02.showTrail, showVectors: labState.exp02.showVectors });
    }

    const rNow = Math.hypot(s.x, s.y);
    const vNow = Math.hypot(s.vx, s.vy);
    const aNow = Math.hypot(s.ax, s.ay);
    const periodStr = s.measuredPeriod_s !== null ? `${s.measuredPeriod_s.toFixed(4)} s` : "Awaiting orbit…";
    const retStr = s.returnPosErrorRel !== null ? `${(s.returnPosErrorRel * 100).toFixed(4)}%` : "At 1 T₀…";

    grid.innerHTML = `
      <div><span>Orbital Radius</span><strong>${(rNow / s.rsM).toFixed(2)} Rₛ</strong></div>
      <div><span>Speed (v_c = ${(s.vc / 1000).toFixed(0)} km/s)</span><strong>${(vNow / 1000).toFixed(0)} km/s</strong></div>
      <div><span>Elapsed / Period T₀</span><strong>${s.t.toFixed(3)} / ${s.T0.toFixed(3)} s</strong></div>
      <div><span>Measured Period</span><strong>${periodStr}</strong></div>
      <div><span>Return Error @ T₀</span><strong>${retStr}</strong></div>
      <div><span>Energy / Ang. Mom. Drift</span><strong>${fmtSci(s.maxEnergyError, 1)} / ${fmtSci(s.maxAngMomError, 1)}</strong></div>
    `;
    status.textContent = s.stopped ? s.stopReason : `${s.conic.label} · Steps: ${s.steps}`;
    status.className = `lab-banner ${s.stopped ? "warn" : "ok"}`;

    const hist = s.energyHistory || [];
    const mode = labState.exp02.activePlot;
    if (mode === "radius") {
      HC.drawLinePlot(plotCv, {
        title: "GRAPH 04 · ORBITAL RADIUS vs TIME",
        xLabel: "Time t [s]",
        yLabel: "Radius r [Rₛ]",
        series: [{ label: "r(t)", points: hist.map((p) => [p.t, p.rRs]), color: "#38bdf8" }],
        hLines: [{ y: s.startQ, label: "r₀", color: "rgba(255,255,255,0.3)" }],
      });
    } else if (mode === "K") {
      HC.drawLinePlot(plotCv, {
        title: "GRAPH 05 · SPECIFIC KINETIC ENERGY vs TIME",
        xLabel: "Time t [s]",
        yLabel: "K = ½v² [J/kg]",
        series: [{ label: "K(t)", points: hist.map((p) => [p.t, p.K]), color: "#34d399" }],
      });
    } else if (mode === "U") {
      HC.drawLinePlot(plotCv, {
        title: "GRAPH 06 · SPECIFIC POTENTIAL ENERGY vs TIME",
        xLabel: "Time t [s]",
        yLabel: "U = −GM/r [J/kg]",
        series: [{ label: "U(t)", points: hist.map((p) => [p.t, p.U]), color: "#fb7185" }],
      });
    } else if (mode === "E") {
      HC.drawLinePlot(plotCv, {
        title: "GRAPH 07 · SPECIFIC TOTAL ENERGY E = K + U vs TIME",
        xLabel: "Time t [s]",
        yLabel: "E [J/kg]",
        series: [{ label: "E(t)", points: hist.map((p) => [p.t, p.E]), color: "#fbbf24" }],
        hLines: [{ y: s.e0, label: "E₀", color: "rgba(255,255,255,0.4)" }],
      });
    } else if (mode === "h") {
      HC.drawLinePlot(plotCv, {
        title: "GRAPH 08 · SPECIFIC ANGULAR MOMENTUM h vs TIME",
        xLabel: "Time t [s]",
        yLabel: "h = x v_y − y v_x [m²/s]",
        series: [{ label: "h(t)", points: hist.map((p) => [p.t, p.h]), color: "#ffffff" }],
        hLines: [{ y: s.h0, label: "h₀", color: "rgba(255,255,255,0.4)" }],
      });
    } else if (mode === "conv") {
      const rows = labState.exp02.convergenceRows || [];
      HC.drawLinePlot(plotCv, {
        title: "GRAPH 09 · VERLET RETURN-POSITION ERROR vs STEP SIZE (LOG-LOG)",
        xLabel: "Time Step Δt [s]",
        yLabel: "Pos Error [%]",
        xLog: true,
        yLog: true,
        series: [
          {
            label: "|r(T₀)−r(0)|/r₀ %",
            points: rows.map((r) => [r.dt_s, (r.returnPosErrorRel || 0) * 100]),
            color: "#38bdf8",
            mode: "both",
            marker: "diamond",
          },
        ],
        emptyMessage: "Click 'Run 4-Step Convergence Test' to measure step refinement.",
      });
    }

    const convTable = document.getElementById("lab-e2-conv-table");
    if (convTable && labState.exp02.convergenceRows) {
      convTable.innerHTML =
        `<table class="lab-tbl mono"><thead><tr><th>Steps/T₀</th><th>Δt (s)</th><th>Pos Err %</th><th>Period Err %</th><th>Max ΔE</th></tr></thead><tbody>` +
        labState.exp02.convergenceRows
          .map(
            (r) =>
              `<tr><td>${r.stepsPerT0}</td><td>${r.dt_s.toExponential(2)}</td><td>${(r.returnPosErrorRel * 100).toFixed(4)}%</td><td>${r.periodErrorRel !== null ? (r.periodErrorRel * 100).toFixed(4) + "%" : "—"}</td><td>${r.maxEnergyDriftRel.toExponential(1)}</td></tr>`
          )
          .join("") +
        `</tbody></table>`;
    }
  }

  // ---- CHAPTER 03: Exp 03 & Exp 04 ----
  function renderCh3Lab(container, tab) {
    if (tab === "exp04") {
      renderCh3Exp04(container);
      return;
    }
    const appQ = window.HorizonApp ? window.HorizonApp.getStage3Q() : 4.0;
    const mSol = getActiveStellarMassSolar();

    container.innerHTML = `
      <div class="lab-card">
        <div class="lab-q mono">EXP 03 · INVERSE-SQUARE FIELD vs INVERSE-CUBE TIDE</div>
        <p class="lab-prompt">Question: When you halve the radius (4 Rₛ → 2 Rₛ) at fixed mass and test length L, how do Newtonian gravity g_N and radial tidal differential Δa scale?</p>

        <div class="lab-control-row">
          <div class="lab-slider-head">
            <label for="lab-e3-len" class="mono">TEST BODY LENGTH L</label>
            <output id="lab-e3-len-out" class="mono">${labState.exp03.lengthM.toFixed(1)} m</output>
          </div>
          <input type="range" id="lab-e3-len" min="0.5" max="20" step="0.5" value="${labState.exp03.lengthM}">
        </div>

        <div class="lab-action-row">
          <button type="button" id="lab-e3-halve" class="lab-btn primary">Run 4 Rₛ → 2 Rₛ (50 M☉ Check)</button>
          <button type="button" id="lab-e3-addpt" class="lab-btn">+ Add Current q (${appQ.toFixed(2)} Rₛ) to Fit</button>
          <button type="button" id="lab-e3-clearpts" class="lab-btn">Clear Fit</button>
        </div>

        <div id="lab-e3-readout" class="lab-metrics-grid mono"></div>
        <div id="lab-e3-fit-box" class="lab-banner ok"></div>

        <div class="lab-plot-switch">
          <button type="button" class="lab-pill${labState.exp03.plotMode === "raw" ? " active" : ""}" data-e3-plot="raw">10. Tide vs r (Raw)</button>
          <button type="button" class="lab-pill${labState.exp03.plotMode === "loglog" ? " active" : ""}" data-e3-plot="loglog">11. Log Tide &amp; Field vs Log r</button>
        </div>
        <canvas id="lab-e3-canvas" class="lab-chart-canvas" height="190"></canvas>

        ${depthLevelsHtml({
          visitor:
            "<p><strong>Prediction:</strong> Halving r makes field gravity 4× stronger (1/r²), but tidal stretching 8× stronger (1/r³). At 50 M☉, L = 2 m: 4 Rₛ → 2 Rₛ takes field from 1.939B g to 7.755B g (4×), and tide from 13,130 g to 105,038 g (8×).</p>",
          physics:
            "<p><strong>Derivation:</strong> Differentiating g<sub>N</sub> = GM/r² gives |dg<sub>N</sub>/dr| = 2GM/r³, so across radial separation L ≪ r, Δa ≈ 2GML/r³. Static hover acceleration a<sub>hover</sub> = g<sub>N</sub>/√(1−1/q) diverges as q → 1, whereas a freely falling accelerometer reads 0 proper acceleration (Equivalence Principle).</p>" +
            "<p><strong>Note:</strong> ISCO (3 Rₛ) marks orbital stability, <em>not</em> a tearing threshold.</p>",
          computation:
            "<p><strong>Functions:</strong> <code>evaluateTidalProfile</code> &amp; <code>fitLogLogTidalSlopes</code> in <code>static/physics_lab.js</code>. Slopes (−2 and −3) are computed via OLS linear regression on recorded log(r) points, rejecting &lt; 2 radii or mixed M/L.</p>",
        })}
      </div>
    `;

    const lenSlider = container.querySelector("#lab-e3-len");
    lenSlider.addEventListener("input", () => {
      labState.exp03.lengthM = Number(lenSlider.value);
      container.querySelector("#lab-e3-len-out").textContent = `${labState.exp03.lengthM.toFixed(1)} m`;
      if (window.HorizonApp && window.HorizonApp.setStage3Length) {
        window.HorizonApp.setStage3Length(labState.exp03.lengthM);
      }
      updateCh3Exp03UI();
    });

    container.querySelector("#lab-e3-halve").addEventListener("click", () => {
      const m = getActiveStellarMassSolar();
      const L = labState.exp03.lengthM;
      const p4 = HP.evaluateTidalProfile(m, 4.0, L);
      const p2 = HP.evaluateTidalProfile(m, 2.0, L);
      labState.exp03.compareBefore = p4;
      labState.exp03.compareAfter = p2;
      labState.exp03.recordedPoints = [p4, p2];
      if (window.HorizonApp && window.HorizonApp.setStage3Q) window.HorizonApp.setStage3Q(2.0);
      updateCh3Exp03UI();
    });

    container.querySelector("#lab-e3-addpt").addEventListener("click", () => {
      const qNow = window.HorizonApp ? window.HorizonApp.getStage3Q() : 4.0;
      const pt = HP.evaluateTidalProfile(getActiveStellarMassSolar(), qNow, labState.exp03.lengthM);
      labState.exp03.recordedPoints.push(pt);
      updateCh3Exp03UI();
    });

    container.querySelector("#lab-e3-clearpts").addEventListener("click", () => {
      labState.exp03.recordedPoints = [];
      labState.exp03.compareBefore = null;
      labState.exp03.compareAfter = null;
      updateCh3Exp03UI();
    });

    container.querySelectorAll("[data-e3-plot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        labState.exp03.plotMode = btn.dataset.e3Plot;
        container.querySelectorAll("[data-e3-plot]").forEach((b) => b.classList.toggle("active", b === btn));
        updateCh3Exp03UI();
      });
    });

    updateCh3Exp03UI();
  }

  function updateCh3Exp03UI() {
    const grid = document.getElementById("lab-e3-readout");
    const fitBox = document.getElementById("lab-e3-fit-box");
    const cv = document.getElementById("lab-e3-canvas");
    if (!grid || !fitBox || !cv) return;

    const mSol = getActiveStellarMassSolar();
    const qNow = window.HorizonApp ? window.HorizonApp.getStage3Q() : 4.0;
    const prof = HP.evaluateTidalProfile(mSol, qNow, labState.exp03.lengthM);

    const hoverTxt = prof.hover.available ? `${fmtSci(prof.hover.aHover_g, 2)} g` : "Unavailable (q ≤ 1)";
    grid.innerHTML = `
      <div><span>Primary · ${prof.lengthM} m Tidal Δa</span><strong>${fmtSci(prof.tidal_g, 3)} g</strong></div>
      <div><span>Newtonian Field g_N</span><strong>${fmtSci(prof.gN_g, 3)} g</strong></div>
      <div><span>Static Hover a_hover</span><strong>${hoverTxt}</strong></div>
      <div><span>Earth Ref. Tide</span><strong>${fmtSci(prof.earth.tidal_g, 2)} g</strong></div>
      <div><span>Tide vs. Earth</span><strong>${fmtSci(prof.tidalRatioVsEarth, 2)}×</strong></div>
      <div><span>Orbital Zone (q=${prof.q.toFixed(2)})</span><strong>${prof.zone.code.replace(/_/g, " ")}</strong></div>
    `;

    const fit = HP.fitLogLogTidalSlopes(labState.exp03.recordedPoints);
    if (fit.valid) {
      let ratioTxt = "";
      if (labState.exp03.compareBefore && labState.exp03.compareAfter) {
        const rg = labState.exp03.compareAfter.gN_g / labState.exp03.compareBefore.gN_g;
        const rt = labState.exp03.compareAfter.tidal_g / labState.exp03.compareBefore.tidal_g;
        ratioTxt = ` | 4Rₛ→2Rₛ Ratios: field ${rg.toFixed(2)}×, tide ${rt.toFixed(2)}×`;
      }
      fitBox.textContent = `OLS Fit (${fit.count} pts): field slope = ${fit.fieldSlope.toFixed(3)} (theory −2), tide slope = ${fit.tideSlope.toFixed(3)} (theory −3)${ratioTxt}`;
      fitBox.className = "lab-banner ok";
    } else {
      fitBox.textContent = fit.reason;
      fitBox.className = "lab-banner warn";
    }

    const ptsTide = [];
    const ptsField = [];
    for (let i = 0; i <= 70; i++) {
      const qv = 1.1 + (i / 70) * 8.9;
      const p = HP.evaluateTidalProfile(mSol, qv, labState.exp03.lengthM);
      ptsTide.push([p.rKm, p.tidal_g]);
      ptsField.push([p.rKm, p.gN_g]);
    }
    const recTide = labState.exp03.recordedPoints.map((p) => [p.rKm, p.tidal_g]);
    const recField = labState.exp03.recordedPoints.map((p) => [p.rKm, p.gN_g]);

    if (labState.exp03.plotMode === "raw") {
      HC.drawLinePlot(cv, {
        title: `GRAPH 10 · TIDAL ACCELERATION Δa vs RADIUS (${mSol} M☉, L=${labState.exp03.lengthM} m)`,
        xLabel: "Radius r [km]",
        yLabel: "Tidal Δa [g]",
        series: [
          { label: "Δa = 2GML/r³", points: ptsTide, color: "#fbbf24" },
          ...(recTide.length ? [{ label: "Recorded", points: recTide, color: "#ffffff", mode: "points", marker: "diamond" }] : []),
        ],
        markers: [{ x: prof.rKm, y: prof.tidal_g, label: `q=${prof.q.toFixed(2)}`, color: "#ffffff" }],
      });
    } else {
      HC.drawLinePlot(cv, {
        title: "GRAPH 11 · LOG TIDE & FIELD vs LOG RADIUS (SLOPES −3 & −2)",
        xLabel: "Radius r [km] (log)",
        yLabel: "Acceleration [g] (log)",
        xLog: true,
        yLog: true,
        series: [
          { label: "Field g_N (slope −2)", points: ptsField, color: "#38bdf8", dash: [4, 4] },
          { label: "Tide Δa (slope −3)", points: ptsTide, color: "#fbbf24" },
          ...(recTide.length ? [{ label: "Pts (Tide)", points: recTide, color: "#ffffff", mode: "points", marker: "diamond" }] : []),
          ...(recField.length ? [{ label: "Pts (Field)", points: recField, color: "#7dd3fc", mode: "points", marker: "square" }] : []),
        ],
      });
    }
  }

  function renderCh3Exp04(container) {
    const MASS_CATALOG = [
      { label: "Gaia BH1 (9.62 M☉)", m: 9.62 },
      { label: "10 M☉ Baseline", m: 10 },
      { label: "Cygnus X-1 (21.2 M☉)", m: 21.2 },
      { label: "Gaia BH3 (32.7 M☉)", m: 32.7 },
      { label: "50 M☉", m: 50 },
      { label: "100 M☉", m: 100 },
      { label: "1,000 M☉ IMBH", m: 1000 },
      { label: "Sagittarius A* (4.297e6 M☉)", m: 4.297e6 },
      { label: "Centaurus A (5.5e7 M☉)", m: 5.5e7 },
      { label: "M87* (6.5e9 M☉)", m: 6.5e9 },
    ];
    const optsHtml = (sel) =>
      MASS_CATALOG.map((o) => `<option value="${o.m}"${Math.abs(o.m - sel) / sel < 1e-4 ? " selected" : ""}>${o.label}</option>`).join("");

    const isFixedQ = labState.exp04.lockMode === "fixed_q";
    container.innerHTML = `
      <div class="lab-card">
        <div class="lab-q mono">EXP 04 · WHICH BLACK HOLE IS MORE DANGEROUS?</div>
        <p class="lab-prompt">Switch between locking dimensionless radius <strong>q = r/Rₛ</strong> (tide ∝ 1/M², slope −2) and locking physical distance <strong>r (km)</strong> (tide ∝ M, slope +1).</p>

        <div class="lab-plot-switch">
          <button type="button" class="lab-pill${isFixedQ ? " active" : ""}" id="lab-e4-lock-q">Lock Fixed q (∝ 1/M²)</button>
          <button type="button" class="lab-pill${!isFixedQ ? " active" : ""}" id="lab-e4-lock-r">Lock Fixed Physical r (∝ M)</button>
        </div>

        <div class="lab-form-grid">
          <label>Black Hole A<select id="lab-e4-ma">${optsHtml(labState.exp04.massA)}</select></label>
          <label>Black Hole B<select id="lab-e4-mb">${optsHtml(labState.exp04.massB)}</select></label>
          ${
            isFixedQ
              ? `<label>Locked q (Rₛ)<input type="number" id="lab-e4-q" min="1.05" max="20" step="0.1" value="${labState.exp04.q}"></label>`
              : `<label>Locked r (km)<input type="number" id="lab-e4-r" min="100" max="1e11" step="1000" value="${labState.exp04.rKm}"></label>`
          }
          <label>Test Body L (m)<input type="number" id="lab-e4-l" min="0.5" max="20" step="0.5" value="${labState.exp03.lengthM}"></label>
        </div>

        <div class="lab-action-row">
          <button type="button" id="lab-e4-10v50" class="lab-btn">10 vs 50 M☉ (25× / 5×)</button>
          <button type="button" id="lab-e4-sgrv10" class="lab-btn">10 M☉ vs Sgr A*</button>
        </div>

        <div id="lab-e4-compare" class="lab-metrics-grid mono"></div>
        <div id="lab-e4-slope" class="lab-banner ok"></div>
        <canvas id="lab-e4-canvas" class="lab-chart-canvas" height="190"></canvas>

        ${depthLevelsHtml({
          visitor:
            "<p><strong>Surprising Fact:</strong> At the same horizon multiple (e.g. q = 2 Rₛ), a 5× heavier black hole has <strong>25× weaker</strong> tidal stretching! You could cross M87*'s horizon with almost zero tidal stretch (~6.2×10⁻¹² g across 2 m), whereas a 10 M☉ black hole exerts 2.63 million g.</p>",
          physics:
            "<p><strong>Derivation:</strong> Substituting r = q R<sub>s</sub> = 2qGM/c² into Δa = 2GML/r³ gives Δa = c⁶L / (4q³G²M²) ∝ M⁻². Holding physical r fixed outside both horizons keeps Δa = 2GML/r³ ∝ M⁺¹.</p>",
          computation:
            "<p><strong>Functions:</strong> <code>compareMassTideScaling</code> &amp; <code>fitMassTideSlope</code> in <code>static/physics_lab.js</code> across 10 verified astrophysical masses from Gaia, LIGO, GRAVITY, and EHT.</p>",
        })}
      </div>
    `;

    container.querySelector("#lab-e4-lock-q").addEventListener("click", () => {
      labState.exp04.lockMode = "fixed_q";
      renderCh3Exp04(container);
    });
    container.querySelector("#lab-e4-lock-r").addEventListener("click", () => {
      labState.exp04.lockMode = "fixed_r";
      // Auto-pick a safe exterior common radius > 2 * max(Rs_A, Rs_B)
      const maxRsKm = Math.max(
        HP.schwarzschildRadiusFromSolar(labState.exp04.massA),
        HP.schwarzschildRadiusFromSolar(labState.exp04.massB)
      ) / 1000;
      if (labState.exp04.rKm <= maxRsKm * 1.1) {
        labState.exp04.rKm = Math.ceil(maxRsKm * 2.5);
      }
      renderCh3Exp04(container);
    });

    const syncInputs = () => {
      labState.exp04.massA = Number(container.querySelector("#lab-e4-ma").value);
      labState.exp04.massB = Number(container.querySelector("#lab-e4-mb").value);
      const qEl = container.querySelector("#lab-e4-q");
      const rEl = container.querySelector("#lab-e4-r");
      if (qEl) labState.exp04.q = Math.max(1.01, Number(qEl.value) || 2.0);
      if (rEl) labState.exp04.rKm = Math.max(10, Number(rEl.value) || 50000);
      labState.exp03.lengthM = Math.max(0.1, Number(container.querySelector("#lab-e4-l").value) || 2.0);
      updateCh3Exp04UI(MASS_CATALOG.map((x) => x.m));
    };

    ["#lab-e4-ma", "#lab-e4-mb", "#lab-e4-q", "#lab-e4-r", "#lab-e4-l"].forEach((s) => {
      const el = container.querySelector(s);
      if (el) el.addEventListener("change", syncInputs);
    });

    container.querySelector("#lab-e4-10v50").addEventListener("click", () => {
      labState.exp04.massA = 10;
      labState.exp04.massB = 50;
      if (labState.exp04.lockMode === "fixed_r") labState.exp04.rKm = 1000;
      renderCh3Exp04(container);
    });
    container.querySelector("#lab-e4-sgrv10").addEventListener("click", () => {
      labState.exp04.massA = 10;
      labState.exp04.massB = 4.297e6;
      if (labState.exp04.lockMode === "fixed_r") labState.exp04.rKm = 50000000;
      renderCh3Exp04(container);
    });

    updateCh3Exp04UI(MASS_CATALOG.map((x) => x.m));
  }

  function updateCh3Exp04UI(allMasses) {
    const grid = document.getElementById("lab-e4-compare");
    const slopeEl = document.getElementById("lab-e4-slope");
    const cv = document.getElementById("lab-e4-canvas");
    if (!grid || !slopeEl || !cv) return;

    const pair = HP.compareMassTideScaling({
      massesSolar: [labState.exp04.massA, labState.exp04.massB],
      lockMode: labState.exp04.lockMode,
      q: labState.exp04.q,
      rKm: labState.exp04.rKm,
      lengthM: labState.exp03.lengthM,
    });
    const allRows = HP.compareMassTideScaling({
      massesSolar: allMasses,
      lockMode: labState.exp04.lockMode,
      q: labState.exp04.q,
      rKm: labState.exp04.rKm,
      lengthM: labState.exp03.lengthM,
    });
    const slope = HP.fitMassTideSlope(allRows);

    const fmtRow = (r) => {
      if (!r.available) return `Inside Rₛ (${fmtSci(r.rsKm, 2)} km)`;
      return `${fmtSci(r.tidal_g, 2)} g`;
    };
    const ratio = pair[0].available && pair[1].available ? pair[1].tidal_g / pair[0].tidal_g : null;

    grid.innerHTML = `
      <div><span>BH A Tide (${fmtSci(pair[0].massSolar, 2)} M☉)</span><strong>${fmtRow(pair[0])}</strong></div>
      <div><span>BH B Tide (${fmtSci(pair[1].massSolar, 2)} M☉)</span><strong>${fmtRow(pair[1])}</strong></div>
      <div><span>Tide Ratio (B / A)</span><strong>${ratio !== null ? fmtSci(ratio, 3) + "×" : "Raise locked r"}</strong></div>
      <div><span>Radii (A / B)</span><strong>${fmtSci(pair[0].rKm, 2)} / ${fmtSci(pair[1].rKm, 2)} km</strong></div>
    `;

    if (slope.valid) {
      const expSlope = labState.exp04.lockMode === "fixed_q" ? -2.0 : 1.0;
      slopeEl.textContent = `Fitted Log-Log Slope (${slope.count} verified BHs): ${slope.slope.toFixed(3)} (exact theory: ${expSlope > 0 ? "+1.000" : "−2.000"})`;
      slopeEl.className = "lab-banner ok";
    } else {
      slopeEl.textContent = slope.reason;
      slopeEl.className = "lab-banner warn";
    }

    const validPts = allRows.filter((r) => r.available).map((r) => [r.massSolar, r.tidal_g]);
    HC.drawLinePlot(cv, {
      title: `GRAPH 12 · TIDAL ACCELERATION vs BLACK HOLE MASS (${labState.exp04.lockMode === "fixed_q" ? `FIXED q=${labState.exp04.q}` : `FIXED r=${fmtSci(labState.exp04.rKm, 2)} km`})`,
      xLabel: "Black Hole Mass M [M☉] (log)",
      yLabel: "Tidal Δa [g] (log)",
      xLog: true,
      yLog: true,
      series: [{ label: "Verified BHs", points: validPts, color: "#fbbf24", mode: "both", marker: "diamond" }],
      emptyMessage: "Increase locked r above the black hole Schwarzschild radii to compare exterior tides.",
    });
  }

  // ---- CHAPTER 04: Exp 05 & Exp 06 ----
  function renderCh4Lab(container, tab) {
    if (tab === "exp06") {
      renderCh4Exp06(container);
      return;
    }
    const checkpoints = [10, 5, 3, 2, 1.5, 1.1, 1.01];
    const mSol = getActiveStellarMassSolar();

    container.innerHTML = `
      <div class="lab-card">
        <div class="lab-q mono">EXP 05 · STATIONARY CLOCK CHECKPOINTS (FIXED q &amp; FIXED r)</div>
        <p class="lab-prompt">Compare analytic Schwarzschild predictions <em>60 √(1 − 1/q)</em> against accumulated clock readings across q = 10 → 1.01, and compare 5 M☉ vs 10 M☉ at fixed r = 100 km.</p>

        <div class="lab-action-row">
          <button type="button" id="lab-e5-runall" class="lab-btn primary">Run All 60 s Checkpoints</button>
          <button type="button" id="lab-e5-r100" class="lab-btn">Test 5 vs 10 M☉ @ 100 km</button>
        </div>

        <div id="lab-e5-table" class="lab-mini-table"></div>
        <canvas id="lab-e5-canvas" class="lab-chart-canvas" height="185"></canvas>

        ${depthLevelsHtml({
          visitor:
            "<p><strong>Key Insight:</strong> At fixed q = r/Rₛ (like q = 2), 60 distant seconds always correspond to 42.43 local seconds regardless of black hole mass. At fixed physical r = 100 km, a 10 M☉ black hole has a larger Rₛ (29.53 km) than 5 M☉ (14.77 km), so 10 M☉ ticks slower (50.37 s vs 55.39 s).</p>",
          physics:
            "<p><strong>Formula:</strong> dτ/dt = √(1 − Rₛ/r) = √(1 − 1/q) for stationary clocks at q &gt; 1. Earth is used as a distant-reference approximation (its own dilation is −0.022 s/yr). A freely falling observer crosses the horizon in finite proper time and requires a different geodesic formula.</p>",
          computation:
            "<p><strong>Functions:</strong> <code>stationaryClockFactor</code> in <code>static/physics_lab.js</code> &amp; <code>evaluate_clock_mode</code> in <code>physics_engine.py</code>. <code>Run 60 s</code> snaps cleanly to exact 60.00 reference seconds regardless of frame rate.</p>",
        })}
      </div>
    `;

    const drawE5 = () => {
      const tableEl = container.querySelector("#lab-e5-table");
      const cv = container.querySelector("#lab-e5-canvas");
      const rows = labState.exp05.rows;
      if (rows.length > 0) {
        tableEl.innerHTML =
          `<table class="lab-tbl mono"><thead><tr><th>Case</th><th>M (M☉)</th><th>q</th><th>r (km)</th><th>Theory (60s)</th><th>Δt_err</th></tr></thead><tbody>` +
          rows
            .map(
              (r) =>
                `<tr><td>${esc(r.label)}</td><td>${r.massSolar}</td><td>${r.q.toFixed(2)}</td><td>${r.rKm.toFixed(1)}</td><td>${r.theoryS.toFixed(2)} s</td><td>${r.errS.toExponential(1)}</td></tr>`
            )
            .join("") +
          `</tbody></table>`;
      } else {
        tableEl.innerHTML = `<p class="lab-note">Click <strong>Run All 60 s Checkpoints</strong> to populate the verified table.</p>`;
      }

      const curve = [];
      for (let i = 0; i <= 90; i++) {
        const qv = 1.01 + Math.pow(i / 90, 1.8) * 8.99;
        curve.push([qv, Math.sqrt(1 - 1 / qv)]);
      }
      HC.drawLinePlot(cv, {
        title: "GRAPH 13 · STATIONARY CLOCK RATE dτ/dt vs q = r/Rₛ",
        xLabel: "Dimensionless Radius q = r / Rₛ",
        yLabel: "Clock Rate dτ / dt",
        xDomain: [1.0, 10.0],
        yDomain: [0, 1.05],
        series: [
          { label: "√(1 − 1/q)", points: curve, color: "#ffffff" },
          ...(rows.length ? [{ label: "Checkpoints", points: rows.map((r) => [r.q, r.factor]), color: "#fbbf24", mode: "points", marker: "diamond" }] : []),
        ],
        vLines: [
          { x: 1.0, label: "Horizon (limit)", color: "#fb7185" },
          { x: 3.0, label: "3 Rₛ ISCO", color: "rgba(255,255,255,0.4)" },
        ],
      });
    };

    container.querySelector("#lab-e5-runall").addEventListener("click", () => {
      const rsKm = HP.schwarzschildRadiusFromSolar(mSol) / 1000;
      labState.exp05.rows = checkpoints.map((q) => {
        const f = HP.stationaryClockFactor(q).factor;
        // Discrete fixed-step accumulation over 1200 steps (dt = 0.05 s)
        let acc = 0;
        for (let i = 0; i < 1200; i++) acc += f * 0.05;
        return {
          label: `Fixed q=${q}`,
          massSolar: mSol,
          q,
          rKm: q * rsKm,
          factor: f,
          theoryS: 60.0 * f,
          simS: acc,
          errS: Math.abs(60.0 * f - acc),
        };
      });
      drawE5();
    });

    container.querySelector("#lab-e5-r100").addEventListener("click", () => {
      labState.exp05.rows = [
        ...[5, 10].map((m) => {
          const rsKm = HP.schwarzschildRadiusFromSolar(m) / 1000;
          const q = 100.0 / rsKm;
          const f = HP.stationaryClockFactor(q).factor;
          return { label: `r=100km (${m}M☉)`, massSolar: m, q, rKm: 100.0, factor: f, theoryS: 60 * f, simS: 60 * f, errS: 0 };
        }),
        ...[5, 10].map((m) => {
          const rsKm = HP.schwarzschildRadiusFromSolar(m) / 1000;
          const f = HP.stationaryClockFactor(2.0).factor;
          return { label: `q=2.0 (${m}M☉)`, massSolar: m, q: 2.0, rKm: 2 * rsKm, factor: f, theoryS: 60 * f, simS: 60 * f, errS: 0 };
        }),
      ];
      drawE5();
    });

    drawE5();
  }

  function renderCh4Exp06(container) {
    container.innerHTML = `
      <div class="lab-card">
        <div class="lab-q mono">EXP 06 · GRAVITATIONAL REDSHIFT</div>
        <p class="lab-prompt">A stationary laser near the black hole emits light of wavelength λ<sub>emit</sub>. Measure the received wavelength λ<sub>obs</sub> = λ<sub>emit</sub> / f and redshift z = 1/f − 1 far away.</p>

        <div class="lab-form-grid">
          <label>Emitted λ (nm)<input type="number" id="lab-e6-nm" min="100" max="2000" step="5" value="${labState.exp06.emittedNm}"></label>
          <label>Observer Radius q (Rₛ)<input type="number" id="lab-e6-q" min="1.01" max="10" step="0.05" value="${(window.HorizonApp ? window.HorizonApp.getStage4State().q : 2.0).toFixed(2)}"></label>
        </div>

        <div class="lab-preset-row">
          <button type="button" class="lab-btn" data-e6-nm="450">450 nm (Blue)</button>
          <button type="button" class="lab-btn" data-e6-nm="550">550 nm (Green)</button>
          <button type="button" class="lab-btn" data-e6-nm="656">656 nm (H-α Red)</button>
          <button type="button" class="lab-btn" data-e6-q="2.0">q = 2.0</button>
          <button type="button" class="lab-btn" data-e6-q="1.1">q = 1.1</button>
        </div>

        <div id="lab-e6-swatches" class="lab-swatch-row"></div>
        <div id="lab-e6-readout" class="lab-metrics-grid mono"></div>

        <div class="lab-plot-switch">
          <button type="button" class="lab-pill${labState.exp06.plotMode === "redshift" ? " active" : ""}" data-e6-plot="redshift">14. Redshift z vs q</button>
          <button type="button" class="lab-pill${labState.exp06.plotMode === "wavelength" ? " active" : ""}" data-e6-plot="wavelength">15. Received λ vs q</button>
        </div>
        <canvas id="lab-e6-canvas" class="lab-chart-canvas" height="185"></canvas>

        ${depthLevelsHtml({
          visitor:
            "<p><strong>Prediction:</strong> Green 550 nm light emitted from q = 2 Rₛ arrives at <strong>777.82 nm</strong> (z = 0.4142) — shifted completely out of the visible spectrum into invisible <strong>Infrared</strong>! Light still travels locally at speed c; its frequency decreases as it climbs out of the gravity well.</p>",
          physics:
            "<p><strong>Relations:</strong> ν<sub>obs</sub> = ν<sub>emit</sub> · √(1 − 1/q), λ<sub>obs</sub> = λ<sub>emit</sub> / √(1 − 1/q), z = (λ<sub>obs</sub> − λ<sub>emit</sub>)/λ<sub>emit</sub> = 1/f − 1. Invisible UV (&lt;380 nm) and Infrared (&gt;700 nm) are explicitly labeled rather than drawn as false visible colors.</p>",
          computation:
            "<p><strong>Functions:</strong> <code>evaluateGravitationalRedshift</code> &amp; <code>classifyEMBand</code> in <code>static/physics_lab.js</code>; verified against <code>gravitational_redshift</code> in <code>physics_formulas.py</code>.</p>",
        })}
      </div>
    `;

    const nmInput = container.querySelector("#lab-e6-nm");
    const qInput = container.querySelector("#lab-e6-q");
    const update = () => {
      labState.exp06.emittedNm = Math.max(10, Number(nmInput.value) || 550);
      const qVal = Math.max(1.01, Number(qInput.value) || 2.0);
      if (window.HorizonApp && window.HorizonApp.setStage4Q) window.HorizonApp.setStage4Q(qVal);
      updateCh4Exp06UI(qVal);
    };
    nmInput.addEventListener("change", update);
    qInput.addEventListener("change", update);
    container.querySelectorAll("[data-e6-nm]").forEach((b) => {
      b.addEventListener("click", () => {
        nmInput.value = b.dataset.e6Nm;
        update();
      });
    });
    container.querySelectorAll("[data-e6-q]").forEach((b) => {
      b.addEventListener("click", () => {
        qInput.value = b.dataset.e6Q;
        update();
      });
    });
    container.querySelectorAll("[data-e6-plot]").forEach((b) => {
      b.addEventListener("click", () => {
        labState.exp06.plotMode = b.dataset.e6Plot;
        container.querySelectorAll("[data-e6-plot]").forEach((x) => x.classList.toggle("active", x === b));
        updateCh4Exp06UI(Number(qInput.value) || 2.0);
      });
    });

    updateCh4Exp06UI(Number(qInput.value) || 2.0);
  }

  function wavelengthToCssSwatch(nm) {
    if (nm < 380 || nm > 700) {
      return "repeating-linear-gradient(45deg, #1b1b24, #1b1b24 5px, #3b1d28 5px, #3b1d28 10px)";
    }
    // Simple visible spectral mapping
    const hue = Math.max(0, Math.min(270, ((700 - nm) / (700 - 380)) * 270));
    return `hsl(${hue.toFixed(0)}, 90%, 55%)`;
  }

  function updateCh4Exp06UI(qVal) {
    const swEl = document.getElementById("lab-e6-swatches");
    const grid = document.getElementById("lab-e6-readout");
    const cv = document.getElementById("lab-e6-canvas");
    if (!swEl || !grid || !cv) return;

    const res = HP.evaluateGravitationalRedshift(qVal, labState.exp06.emittedNm);
    if (!res.available) {
      grid.innerHTML = `<div><span>Status</span><strong>${esc(res.reason)}</strong></div>`;
      return;
    }

    swEl.innerHTML = `
      <div class="lab-swatch-box">
        <span class="lab-swatch-chip" style="background:${wavelengthToCssSwatch(res.emittedWavelengthNm)}"></span>
        <div><small class="mono">EMITTED</small><br><strong>${res.emittedWavelengthNm.toFixed(1)} nm</strong><br><small>${esc(res.emittedBand.band)}</small></div>
      </div>
      <span class="mono" style="opacity:.6">→</span>
      <div class="lab-swatch-box">
        <span class="lab-swatch-chip" style="background:${wavelengthToCssSwatch(res.receivedWavelengthNm)}"></span>
        <div><small class="mono">RECEIVED (r → ∞)</small><br><strong>${res.receivedWavelengthNm.toFixed(2)} nm</strong><br><small>${esc(res.receivedBand.band)}</small></div>
      </div>
    `;

    grid.innerHTML = `
      <div><span>Redshift z = 1/f − 1</span><strong>${res.redshiftZ.toFixed(6)}</strong></div>
      <div><span>Clock Factor f</span><strong>${res.factor.toFixed(6)}</strong></div>
      <div><span>Emitted Freq ν_emit</span><strong>${(res.emittedFreqHz / 1e12).toFixed(2)} THz</strong></div>
      <div><span>Received Freq ν_obs</span><strong>${(res.receivedFreqHz / 1e12).toFixed(2)} THz</strong></div>
    `;

    const ptsZ = [];
    const ptsLam = [];
    for (let i = 0; i <= 85; i++) {
      const qv = 1.05 + Math.pow(i / 85, 1.8) * 8.95;
      const r = HP.evaluateGravitationalRedshift(qv, labState.exp06.emittedNm);
      ptsZ.push([qv, r.redshiftZ]);
      ptsLam.push([qv, r.receivedWavelengthNm]);
    }
    if (labState.exp06.plotMode === "redshift") {
      HC.drawLinePlot(cv, {
        title: "GRAPH 14 · GRAVITATIONAL REDSHIFT z vs RADIUS q",
        xLabel: "Radius q = r / Rₛ",
        yLabel: "Redshift z",
        series: [{ label: "z(q) = 1/√(1−1/q) − 1", points: ptsZ, color: "#fb7185" }],
        markers: [{ x: qVal, y: res.redshiftZ, label: `z=${res.redshiftZ.toFixed(2)}`, color: "#ffffff" }],
      });
    } else {
      HC.drawLinePlot(cv, {
        title: `GRAPH 15 · RECEIVED WAVELENGTH vs RADIUS q (λ_emit = ${labState.exp06.emittedNm} nm)`,
        xLabel: "Radius q = r / Rₛ",
        yLabel: "Received λ [nm]",
        series: [{ label: "λ_obs(q)", points: ptsLam, color: "#fbbf24" }],
        hLines: [{ y: 700, label: "IR Boundary 700 nm", color: "#fb7185" }],
        markers: [{ x: qVal, y: res.receivedWavelengthNm, label: `${res.receivedWavelengthNm.toFixed(0)} nm`, color: "#ffffff" }],
      });
    }
  }

  // ---- CHAPTER 05: Exp 07, Exp 08 & Optional Einstein Ring ----
  function renderCh5Lab(container, tab) {
    if (tab === "einstein") {
      renderCh5Einstein(container);
      return;
    }
    const is08 = tab === "exp08";
    if (!labState.exp07.result) {
      labState.exp07.result = HP.tracePhotonFromInfinity(labState.exp07.B, { baseDPhi: labState.exp07.stepH });
    }

    container.innerHTML = `
      <div class="lab-card">
        <div class="lab-q mono">${is08 ? "EXP 08 · CRITICAL CAPTURE BRACKETING" : "EXP 07 · SINGLE PHOTON RK4 LABORATORY"}</div>
        <p class="lab-prompt">${
          is08
            ? "Numerically bracket the critical capture impact parameter B_crit = 3√3/2 ≈ 2.598076 by firing photons from verified captured and scattered bounds."
            : "Integrate w'' + w = 1.5 w² (w = Rₛ/r) from infinity via RK4 for any impact parameter B = b/Rₛ. Compare weak-field bending 2/B against strong-field GR."
        }</p>

        <div class="lab-form-grid">
          <label>Impact Param B = b/Rₛ<input type="number" id="lab-e7-b" min="1.5" max="500" step="0.01" value="${labState.exp07.B}"></label>
          <label>RK4 Step h (rad)
            <select id="lab-e7-h">
              <option value="0.004"${labState.exp07.stepH === 0.004 ? " selected" : ""}>0.004</option>
              <option value="0.002"${labState.exp07.stepH === 0.002 ? " selected" : ""}>0.002</option>
              <option value="0.001"${labState.exp07.stepH === 0.001 ? " selected" : ""}>0.001 (Fine)</option>
            </select>
          </label>
        </div>

        <div class="lab-preset-row">
          ${[2.59, 2.61, 3, 5, 10, 50, 100, 500].map((b) => `<button type="button" class="lab-btn" data-e7-b="${b}">${b}</button>`).join("")}
        </div>

        <div class="lab-action-row">
          <button type="button" id="lab-e7-fire" class="lab-btn primary">Fire Photon</button>
          ${
            is08
              ? `<button type="button" id="lab-e8-bisect" class="lab-btn primary">Binary Search Step</button>
                 <button type="button" id="lab-e8-reset" class="lab-btn">Reset Bounds</button>`
              : `<button type="button" id="lab-e7-pause" class="lab-btn">Pause</button>`
          }
        </div>

        <canvas id="lab-e7-ray" class="lab-chart-canvas" height="210"></canvas>
        <div id="lab-e7-readout" class="lab-metrics-grid mono"></div>
        ${is08 ? `<div id="lab-e8-bracket" class="lab-banner ok"></div>` : ""}

        <div class="lab-plot-switch">
          <button type="button" class="lab-pill${labState.exp07.plotMode === "vsB" ? " active" : ""}" data-e7-plot="vsB">16. Δθ vs B</button>
          <button type="button" class="lab-pill${labState.exp07.plotMode === "vsInvB" ? " active" : ""}" data-e7-plot="vsInvB">17. Num vs Weak (1/B)</button>
        </div>
        <canvas id="lab-e7-plot" class="lab-chart-canvas" height="175"></canvas>

        ${depthLevelsHtml({
          visitor:
            "<p><strong>Distinction:</strong> B = b/Rₛ is the incoming asymptotic impact parameter (not closest approach). Rays with B &lt; 2.598 Rₛ cross the 1.5 Rₛ photon sphere and are captured — creating the dark shadow radius 2.598 Rₛ.</p>",
          physics:
            "<p><strong>ODE:</strong> With w = Rₛ/r, w'' + w = 1.5 w², starting at w = 0, w' = 1/B. Weak-field bending is Δθ<sub>weak</sub> = 2/B rad (this is light deflection, <em>not</em> an Einstein ring angle). At B = 10, weak predicts 11.46° while numerical GR yields 13.53° (+15.3% strong-field excess).</p>",
          computation:
            "<p><strong>Function:</strong> <code>tracePhotonFromInfinity</code> in <code>static/physics_lab.js</code> (4th-order Runge-Kutta with adaptive refinement near w ≈ 2/3 and root-bisection exit interpolation). Validated by null-geodesic invariant (w')² + w² − w³ = 1/B².</p>",
        })}
      </div>
    `;

    const bIn = container.querySelector("#lab-e7-b");
    const hIn = container.querySelector("#lab-e7-h");

    const runPhoton = (BVal, animate = true) => {
      labState.exp07.B = Math.max(1.01, Number(BVal) || 10);
      labState.exp07.stepH = Number(hIn.value) || 0.002;
      bIn.value = String(labState.exp07.B);
      labState.exp07.result = HP.tracePhotonFromInfinity(labState.exp07.B, { baseDPhi: labState.exp07.stepH });
      labState.exp07.animFrac = animate ? 0.04 : 1.0;
      labState.exp07.animating = animate;
      updateCh5UI();
    };

    container.querySelector("#lab-e7-fire").addEventListener("click", () => runPhoton(bIn.value, true));
    container.querySelectorAll("[data-e7-b]").forEach((btn) => {
      btn.addEventListener("click", () => runPhoton(btn.dataset.e7B, true));
    });
    const pauseBtn = container.querySelector("#lab-e7-pause");
    if (pauseBtn) {
      pauseBtn.addEventListener("click", () => {
        labState.exp07.animating = !labState.exp07.animating;
        pauseBtn.textContent = labState.exp07.animating ? "Pause" : "Resume";
      });
    }
    const bisectBtn = container.querySelector("#lab-e8-bisect");
    if (bisectBtn) {
      bisectBtn.addEventListener("click", () => {
        const mid = 0.5 * (labState.exp07.bracketLo + labState.exp07.bracketHi);
        const res = HP.tracePhotonFromInfinity(mid, { baseDPhi: Math.min(0.001, labState.exp07.stepH), maxPhi: Math.PI * 18 });
        labState.exp07.trials += 1;
        labState.exp07.lastTrial = res;
        // Only verified captured or scattered outcomes update bounds (never unresolved/timeout)
        if (res.outcome === "captured") labState.exp07.bracketLo = mid;
        else if (res.outcome === "scattered") labState.exp07.bracketHi = mid;
        labState.exp07.B = mid;
        bIn.value = mid.toFixed(6);
        labState.exp07.result = res;
        labState.exp07.animFrac = 1.0;
        labState.exp07.animating = false;
        updateCh5UI();
      });
    }
    const resetBBtn = container.querySelector("#lab-e8-reset");
    if (resetBBtn) {
      resetBBtn.addEventListener("click", () => {
        labState.exp07.bracketLo = 2.59;
        labState.exp07.bracketHi = 2.61;
        labState.exp07.trials = 0;
        updateCh5UI();
      });
    }
    container.querySelectorAll("[data-e7-plot]").forEach((btn) => {
      btn.addEventListener("click", () => {
        labState.exp07.plotMode = btn.dataset.e7Plot;
        container.querySelectorAll("[data-e7-plot]").forEach((x) => x.classList.toggle("active", x === btn));
        updateCh5UI();
      });
    });

    updateCh5UI();
  }

  let _cachedDeflectionCurve = null;
  function getDeflectionCurves() {
    if (_cachedDeflectionCurve) return _cachedDeflectionCurve;
    const Bs = [2.62, 2.7, 2.85, 3.0, 3.5, 4.0, 5.0, 7.0, 10.0, 15.0, 25.0, 50.0, 100.0];
    const numB = [];
    const weakB = [];
    const numInv = [];
    const weakInv = [];
    Bs.forEach((B) => {
      const r = HP.tracePhotonFromInfinity(B, { baseDPhi: 0.004 });
      if (r.outcome === "scattered") {
        numB.push([B, r.numericalAngleDeg]);
        weakB.push([B, r.weakAngleDeg]);
        numInv.push([1 / B, r.numericalAngleDeg]);
        weakInv.push([1 / B, r.weakAngleDeg]);
      }
    });
    _cachedDeflectionCurve = { numB, weakB, numInv, weakInv };
    return _cachedDeflectionCurve;
  }

  function updateCh5UI() {
    const res = labState.exp07.result;
    const rayCv = document.getElementById("lab-e7-ray");
    const grid = document.getElementById("lab-e7-readout");
    const plotCv = document.getElementById("lab-e7-plot");
    if (!res || !rayCv || !grid || !plotCv) return;

    HC.drawSinglePhotonCanvas(rayCv, res, labState.exp07.animFrac);
    const rsKm = HP.schwarzschildRadiusFromSolar(getActiveStellarMassSolar()) / 1000;
    const numTxt =
      res.outcome === "scattered"
        ? `${res.numericalAngleDeg.toFixed(3)}° (${res.numericalAngleRad.toFixed(5)} rad)`
        : "Hidden (Captured / Unresolved)";
    const discTxt =
      res.outcome === "scattered" && res.relDiscrepancyVsWeak !== null
        ? `${(res.relDiscrepancyVsWeak * 100).toFixed(2)}%`
        : "—";

    grid.innerHTML = `
      <div><span>Photon Outcome</span><strong>${res.outcome.toUpperCase()}</strong></div>
      <div><span>Numerical Bending (RK4)</span><strong>${res.outcome === "scattered" ? `${res.numericalAngleDeg.toFixed(2)}°` : "Captured"}</strong></div>
      <div><span>Weak-Field Prediction 2/B</span><strong>${res.weakAngleDeg.toFixed(2)}°</strong></div>
      <div><span>Strong-Field Excess</span><strong>${discTxt}</strong></div>
      <div><span>Physical Impact b</span><strong>${(res.B * rsKm).toFixed(1)} km</strong></div>
      <div><span>Invariant Drift</span><strong>${res.maxInvariantRelDrift.toExponential(1)}</strong></div>
    `;

    const brEl = document.getElementById("lab-e8-bracket");
    if (brEl) {
      const mid = 0.5 * (labState.exp07.bracketLo + labState.exp07.bracketHi);
      const dev = Math.abs(mid - HP.B_CRIT_RS);
      brEl.textContent = `Bounds: [${labState.exp07.bracketLo.toFixed(6)}, ${labState.exp07.bracketHi.toFixed(6)}] | Mid=${mid.toFixed(6)} | Theory=${HP.B_CRIT_RS.toFixed(6)} | Dev=${dev.toExponential(2)} | Trials=${labState.exp07.trials}`;
    }

    const curves = getDeflectionCurves();
    if (labState.exp07.plotMode === "vsB") {
      HC.drawLinePlot(plotCv, {
        title: "GRAPH 16 · DEFLECTION ANGLE vs IMPACT PARAMETER B",
        xLabel: "Impact Parameter B = b / Rₛ (log)",
        yLabel: "Deflection Δθ [deg] (log)",
        xLog: true,
        yLog: true,
        series: [
          { label: "Numerical RK4", points: curves.numB, color: "#38bdf8", mode: "both", marker: "circle" },
          { label: "Weak 2/B", points: curves.weakB, color: "#fbbf24", dash: [4, 4] },
        ],
        vLines: [{ x: HP.B_CRIT_RS, label: "B_crit 2.598", color: "#fb7185" }],
        markers: res.outcome === "scattered" ? [{ x: res.B, y: res.numericalAngleDeg, label: `B=${res.B}`, color: "#ffffff" }] : [],
      });
    } else {
      HC.drawLinePlot(plotCv, {
        title: "GRAPH 17 · NUMERICAL vs WEAK DEFLECTION AGAINST 1/B",
        xLabel: "Inverse Impact Parameter 1 / B = Rₛ / b",
        yLabel: "Deflection Δθ [deg]",
        series: [
          { label: "Numerical RK4", points: curves.numInv, color: "#38bdf8", mode: "both", marker: "diamond" },
          { label: "Weak Linear 2/B", points: curves.weakInv, color: "#fbbf24", dash: [4, 4] },
        ],
        markers: res.outcome === "scattered" ? [{ x: 1 / res.B, y: res.numericalAngleDeg, label: "Now", color: "#ffffff" }] : [],
      });
    }
  }

  function renderCh5Einstein(container) {
    container.innerHTML = `
      <div class="lab-card">
        <div class="lab-q mono">OPTIONAL INSET · THIN-LENS EINSTEIN RING</div>
        <p class="lab-prompt">Distinct from the strong-field photon shadow! For Euclidean thin-lens geometry (D<sub>S</sub> &gt; D<sub>L</sub>), θ<sub>E</sub> = √(4GM D<sub>LS</sub> / (c² D<sub>L</sub> D<sub>S</sub>)) scales as √M.</p>

        <div class="lab-form-grid">
          <label>Lens Mass (M☉)<input type="number" id="lab-er-m" min="0.1" max="1e11" step="1" value="${labState.exp07.ringMass}"></label>
          <label>D_L (pc)<input type="number" id="lab-er-dl" min="1" max="1e9" step="50" value="${labState.exp07.ringDL}"></label>
          <label>D_S (pc)<input type="number" id="lab-er-ds" min="2" max="2e9" step="50" value="${labState.exp07.ringDS}"></label>
          <label>Source Offset β (")<input type="number" id="lab-er-b" min="0" max="0.05" step="0.0005" value="${labState.exp07.ringBeta}"></label>
        </div>
        <div class="lab-action-row">
          <button type="button" id="lab-er-4x" class="lab-btn primary">Quadruple Mass (Verify 2× θ_E)</button>
          <button type="button" id="lab-er-align" class="lab-btn">Align β = 0 (Full Ring)</button>
        </div>
        <canvas id="lab-er-cv" class="lab-chart-canvas" height="185"></canvas>
        <div id="lab-er-out" class="lab-metrics-grid mono"></div>
      </div>
    `;
    const updateER = () => {
      labState.exp07.ringMass = Math.max(0.1, Number(container.querySelector("#lab-er-m").value) || 10);
      labState.exp07.ringDL = Math.max(1, Number(container.querySelector("#lab-er-dl").value) || 500);
      labState.exp07.ringDS = Math.max(labState.exp07.ringDL + 1, Number(container.querySelector("#lab-er-ds").value) || 1000);
      labState.exp07.ringBeta = Math.max(0, Number(container.querySelector("#lab-er-b").value) || 0);
      const r = HP.computeThinLensEinsteinRing({
        massSolar: labState.exp07.ringMass,
        dLensPc: labState.exp07.ringDL,
        dSourcePc: labState.exp07.ringDS,
        betaArcsec: labState.exp07.ringBeta,
      });
      HC.drawEinsteinRingCanvas(container.querySelector("#lab-er-cv"), r);
      container.querySelector("#lab-er-out").innerHTML = `
        <div><span>Einstein Radius θ_E</span><strong>${r.thetaEMas.toFixed(4)} mas (${r.thetaERad.toExponential(3)} rad)</strong></div>
        <div><span>Images (θ₊ / θ₋)</span><strong>${(r.imagePlusArcsec * 1000).toFixed(3)} / ${(r.imageMinusArcsec * 1000).toFixed(3)} mas</strong></div>
      `;
    };
    ["#lab-er-m", "#lab-er-dl", "#lab-er-ds", "#lab-er-b"].forEach((s) => container.querySelector(s).addEventListener("change", updateER));
    container.querySelector("#lab-er-4x").addEventListener("click", () => {
      container.querySelector("#lab-er-m").value = String(labState.exp07.ringMass * 4);
      updateER();
    });
    container.querySelector("#lab-er-align").addEventListener("click", () => {
      container.querySelector("#lab-er-b").value = "0";
      updateER();
    });
    updateER();
  }

  // ---- CHAPTER 06: 3D Horizon Telemetry & Shader Provenance Audit ----
  function renderCh6Lab(container) {
    const model = window.HorizonApp ? window.HorizonApp.getActiveModel() : { presetId: "schwarzschild", name: "10 M☉ Stellar", massSolar: 10, distRs: 22.5 };
    const rsKm = HP.schwarzschildRadiusFromSolar(model.massSolar) / 1000;
    const distRs = model.distRs || 22.5;
    const rKm = distRs * rsKm;
    const rAu = (rKm * 1000) / HP.AU_M;
    const prof = HP.evaluateTidalProfile(model.massSolar, distRs, 2.0);
    const clk = HP.stationaryClockFactor(distRs);

    container.innerHTML = `
      <div class="lab-card">
        <div class="lab-q mono">CH. 06 · 3D HORIZON ACTIVE MODEL &amp; PROVENANCE</div>
        <p class="lab-prompt">Camera geometry renders in dimensionless <strong>Rₛ</strong> units while all physical telemetry (km, AU, g, tides, clock) derives from the active astrophysical mass.</p>

        <div class="lab-preset-row">
          <button type="button" class="lab-btn" data-c6-preset="schwarzschild">Custom Stellar (${getActiveStellarMassSolar()} M☉)</button>
          <button type="button" class="lab-btn" data-c6-preset="jwst">Sgr A* (4.297e6 M☉)</button>
          <button type="button" class="lab-btn" data-c6-preset="centaurus">Centaurus A (5.5e7 M☉)</button>
          <button type="button" class="lab-btn" data-c6-preset="m87">M87* (6.5e9 M☉)</button>
        </div>

        <div class="lab-metrics-grid mono">
          <div><span>Active Preset</span><strong>${esc(model.name)}</strong></div>
          <div><span>Adopted Mass</span><strong>${fmtSci(model.massSolar, 3)} M☉</strong></div>
          <div><span>Horizon Rₛ</span><strong>${rKm >= 1e6 ? fmtSci(rsKm, 3) + " km" : rsKm.toFixed(2) + " km"}</strong></div>
          <div><span>Camera Dist (q = ${distRs.toFixed(2)} Rₛ)</span><strong>${rKm >= 1e9 ? (rKm / 1e9).toFixed(2) + "B km" : rKm >= 1e6 ? (rKm / 1e6).toFixed(2) + "M km" : Math.round(rKm).toLocaleString() + " km"} (${rAu >= 0.01 ? rAu.toFixed(3) + " AU" : (rAu * 1e6).toFixed(1) + " μAU"})</strong></div>
          <div><span>2 m Tidal Shear @ r</span><strong>${fmtSci(prof.tidal_g, 2)} g</strong></div>
          <div><span>Hypothetical Stationary 60s Clock</span><strong>${clk.available ? (60 * clk.factor).toFixed(2) + " s" : "N/A"}</strong></div>
        </div>

        ${depthLevelsHtml({
          visitor:
            "<p><strong>Honest Provenance:</strong> The 3D WebGL viewport renders a non-rotating <strong>Schwarzschild</strong> gravitational lensing shader (128-step approximate geodesic ray-march in Rₛ units) with procedural accretion disk turbulence, relativistic Doppler beaming, and procedural polar jets — not a full Kerr spinning GRMHD solver or live JWST/EHT image feed.</p>",
          physics:
            "<p><strong>Accretion &amp; Lensing:</strong> Gravitational lensing bends light from the far side of the disk over and under the shadow (Luminet 1979). Approaching plasma appears brighter and bluer via Doppler beaming. Real Sgr A*, Centaurus A, and M87* may carry spin (Kerr metric); here we model them in Schwarzschild geometry with verified peer-reviewed masses.</p>",
          computation:
            "<p><strong>Files:</strong> <code>static/schwarzschild3d.js</code> (GLSL fragment shader ray-marcher) + <code>static/physics_lab.js</code> (SI telemetry). Switching to Sgr A* / Centaurus A / M87* preserves your custom stellar slider mass for switchback.</p>",
        })}
      </div>
    `;

    container.querySelectorAll("[data-c6-preset]").forEach((btn) => {
      btn.addEventListener("click", () => {
        if (window.HorizonApp && window.HorizonApp.selectStage6Preset) {
          window.HorizonApp.selectStage6Preset(btn.dataset.c6Preset);
          setTimeout(() => renderCh6Lab(container), 80);
        }
      });
    });
  }

  // ---- CHAPTER 07: Beyond Newton (Full Stage + Drawer Summary) ----
  function initCh7Sims() {
    const { q0, deltaQ, ds } = labState.ch7;
    labState.ch7.simGR = HP.createPerturbationSim(q0, "gr", deltaQ, ds);
    labState.ch7.simNewton = HP.createPerturbationSim(q0, "newton", deltaQ, ds);
    labState.ch7.running = false;
  }

  function renderCh7Stage() {
    const root = document.getElementById("ch7-stage");
    if (!root || root.hidden) return;
    if (!labState.ch7.simGR || !labState.ch7.simNewton) initCh7Sims();

    const { q0, deltaQ, simGR, simNewton } = labState.ch7;
    const grCfg = HP.evaluateEffectivePotentialConfig(q0, "gr");
    const nwCfg = HP.evaluateEffectivePotentialConfig(q0, "newton");

    const infoEl = document.getElementById("ch7-metrics");
    if (infoEl) {
      const grBadgeCls = !grCfg.valid ? "unstable" : grCfg.stability;
      const grBadgeTxt = !grCfg.valid ? "NO CIRCULAR ORBIT" : grCfg.stability.toUpperCase();
      const driftGR = simGR.valid ? simGR.maxEnergyAbsDrift.toExponential(1) : "—";
      const driftNW = simNewton.valid ? simNewton.maxEnergyAbsDrift.toExponential(1) : "—";

      infoEl.innerHTML = `
        <div class="ch7-stat-card gr-card">
          <div class="ch7-card-head">
            <div>
              <span class="ch7-card-title">Schwarzschild GR</span>
              <span class="ch7-card-sub mono">k = 1 &middot; s = c&tau;/R&#x209B;</span>
            </div>
            <span class="ch7-badge ${grBadgeCls}">${grBadgeTxt}</span>
          </div>
          ${
            grCfg.valid
              ? `<div class="ch7-kv-row">
                  <div class="ch7-kv-item"><span>Current Radius q</span><strong>${simGR.valid ? simGR.q.toFixed(3) : q0.toFixed(2)} R&#x209B;</strong></div>
                  <div class="ch7-kv-item"><span>Curvature V&Prime;(q&#x2080;)</span><strong>${grCfg.d2Analytic.toExponential(2)}</strong></div>
                  <div class="ch7-kv-item"><span>Fixed Angular Mom. j&sup2;</span><strong>${grCfg.j2.toFixed(4)}</strong></div>
                </div>
                <div class="ch7-card-foot mono">
                  <span>Proper time s = ${simGR.valid ? simGR.s.toFixed(1) : "0.0"}${simGR.stopped ? " &middot; " + esc(simGR.stopReason) : ""}</span>
                  <span>|&Delta;E| = ${driftGR} &middot; FD &Delta; = ${grCfg.d2AbsDiff.toExponential(1)}</span>
                </div>`
              : `<div class="lab-banner warn">${esc(grCfg.reason)}</div>`
          }
        </div>
        <div class="ch7-stat-card nw-card">
          <div class="ch7-card-head">
            <div>
              <span class="ch7-card-title">Newtonian Mechanics</span>
              <span class="ch7-card-sub mono">k = 0 &middot; s = ct/R&#x209B;</span>
            </div>
            <span class="ch7-badge stable">ALWAYS STABLE</span>
          </div>
          <div class="ch7-kv-row">
            <div class="ch7-kv-item"><span>Current Radius q</span><strong>${simNewton.q.toFixed(3)} R&#x209B;</strong></div>
            <div class="ch7-kv-item"><span>Curvature V&Prime;(q&#x2080;)</span><strong>${nwCfg.d2Analytic.toExponential(2)}</strong></div>
            <div class="ch7-kv-item"><span>Fixed Angular Mom. j&sup2;</span><strong>${nwCfg.j2.toFixed(4)}</strong></div>
          </div>
          <div class="ch7-card-foot mono">
            <span>Coord. time s = ${simNewton.s.toFixed(1)} &middot; Formal weak-field comparison</span>
            <span>|&Delta;E| = ${driftNW} &middot; FD &Delta; = ${nwCfg.d2AbsDiff.toExponential(1)}</span>
          </div>
        </div>
      `;
    }

    // Graph 18: Synchronized Newtonian vs Schwarzschild Effective Potential V(q)
    const potCv = document.getElementById("ch7-potential-canvas");
    if (potCv) {
      const qMinPlot = Math.max(1.08, q0 * 0.42);
      const qMaxPlot = Math.max(q0 * 2.1, 8.5);
      const ptsNW = [];
      const ptsGR = [];
      for (let i = 0; i <= 160; i++) {
        const q = qMinPlot + (i / 160) * (qMaxPlot - qMinPlot);
        const vn = nwCfg.V(q);
        if (Math.abs(vn) < 1.5) ptsNW.push([q, vn]);
        if (grCfg.valid) {
          const vg = grCfg.V(q);
          if (Math.abs(vg) < 1.5) ptsGR.push([q, vg]);
        }
      }
      const markers = [{ x: simNewton.q, y: nwCfg.V(simNewton.q), label: "Newton", color: "#38bdf8", shape: "diamond" }];
      if (grCfg.valid && simGR.valid) {
        markers.push({ x: simGR.q, y: grCfg.V(simGR.q), label: `GR (${grCfg.stability})`, color: "#fbbf24", shape: "circle" });
      }
      HC.drawLinePlot(potCv, {
        title: `GRAPH 18 · DIMENSIONLESS EFFECTIVE POTENTIAL V(q) AT FIXED j² (q₀ = ${q0} Rₛ)`,
        xLabel: "Dimensionless Radius q = r / Rₛ",
        yLabel: "V(q) = V_eff / c²",
        series: [
          ...(grCfg.valid ? [{ label: "Schwarzschild GR (k=1)", points: ptsGR, color: "#fbbf24" }] : []),
          { label: "Newtonian (k=0, formal)", points: ptsNW, color: "#38bdf8", dash: [5, 4] },
        ],
        vLines: [
          { x: 1.5, label: "1.5 Rₛ", color: "rgba(56,189,248,0.45)" },
          { x: 3.0, label: "3 Rₛ ISCO", color: "#fb7185" },
          { x: q0, label: `q₀=${q0}`, color: "rgba(255,255,255,0.5)" },
        ],
        markers,
      });
    }

    // Graph 19: Radial Displacement Δq vs dimensionless time s
    const dispCv = document.getElementById("ch7-disp-canvas");
    if (dispCv) {
      HC.drawLinePlot(dispCv, {
        title: `GRAPH 19 · RADIAL DISPLACEMENT Δq = q − q₀ vs DIMENSIONLESS TIME s (Δq₀ = ${deltaQ >= 0 ? "+" : ""}${deltaQ})`,
        xLabel: "Dimensionless Time s (GR: cτ/Rₛ · Newton: ct/Rₛ)",
        yLabel: "Δq = q − q₀ [Rₛ]",
        series: [
          ...(simGR.valid ? [{ label: "GR (cτ/Rₛ)", points: simGR.history.map((p) => [p.s, p.dq]), color: "#fbbf24" }] : []),
          { label: "Newton (ct/Rₛ)", points: simNewton.history.map((p) => [p.s, p.dq]), color: "#38bdf8", dash: [4, 4] },
        ],
        hLines: [{ y: 0, label: "q = q₀", color: "rgba(255,255,255,0.28)" }],
      });
    }

    // Side-by-side / overlaid orbital trajectory
    const orbCv = document.getElementById("ch7-orbit-canvas");
    if (orbCv) {
      HC.drawPerturbationOrbitCanvas(orbCv, simGR, simNewton);
    }
  }

  function renderCh7Lab(container) {
    const grCfg = HP.evaluateEffectivePotentialConfig(labState.ch7.q0, "gr");
    container.innerHTML = `
      <div class="lab-card">
        <div class="lab-q mono">EXP 09 · BEYOND NEWTON — WHY ISCO EXISTS AT 3 Rₛ</div>
        <p class="lab-prompt">Use the main stage controls below to perturb a circular orbit at q₀ = 10, 5, 4, 3, 2.5, or 2 Rₛ inward (−Δq) or outward (+Δq) and watch Newtonian vs. Schwarzschild stability diverge.</p>
        <div class="lab-form-grid">
          <label>Perturbation |Δq| (Rₛ)<input type="number" id="lab-c7-dq" min="0.002" max="0.2" step="0.005" value="${Math.abs(labState.ch7.deltaQ)}"></label>
          <label>RK4 Step ds<input type="number" id="lab-c7-ds" min="0.005" max="0.1" step="0.005" value="${labState.ch7.ds}"></label>
        </div>
        <div class="lab-action-row">
          <button type="button" id="lab-c7-in" class="lab-btn primary">Perturb Inward (−Δq)</button>
          <button type="button" id="lab-c7-out" class="lab-btn primary">Perturb Outward (+Δq)</button>
        </div>
        <div class="lab-banner ${grCfg.valid ? (grCfg.stability === "stable" ? "ok" : "warn") : "warn"}">
          ${grCfg.valid ? `q₀ = ${labState.ch7.q0} Rₛ → GR: ${grCfg.stabilityLabel}` : esc(grCfg.reason)}
        </div>
        ${depthLevelsHtml({
          visitor:
            "<p><strong>Central Exhibition Answer:</strong> Newton's effective potential always has a valley (minimum) for any radius, so circular orbits stay stable arbitrarily close. In Schwarzschild General Relativity, an extra −j²/(2q³) term pulls the inner barrier down: the valley and hill merge at <strong>q₀ = 3 Rₛ (ISCO)</strong>, and inside 3 Rₛ every circular orbit sits on a hilltop (unstable)!</p>",
          physics:
            "<p><strong>Dimensionless Potential:</strong> V(q) = −1/(2q) + j²/(2q²) − k j²/(2q³) with k = 0 (Newton) or k = 1 (Schwarzschild). Circular equilibrium V'(q₀) = 0 sets j² = q₀²/(2q₀ − 3k) held FIXED during differentiation and perturbation. Curvature V''(q₀) = (q₀ − 3k)/[q₀³(2q₀ − 3k)] vanishes at q₀ = 3 in GR, giving r<sub>ISCO</sub> = 3Rₛ = 6GM/c².</p>" +
            "<p><strong>Note:</strong> An outward perturbation of an unstable GR orbit does <em>not</em> always plunge — it can move outward to a larger turning radius, while an inward perturbation plunges toward 1 Rₛ.</p>",
          computation:
            "<p><strong>Functions:</strong> <code>evaluateEffectivePotentialConfig</code>, <code>createPerturbationSim</code>, <code>stepPerturbationSim</code> (4th-order RK4) in <code>static/physics_lab.js</code>. Time parameter s = ct/Rₛ (Newton) vs s = cτ/Rₛ (Schwarzschild proper time). Tracks Hamiltonian drift |½v² + V(q) − E₀|.</p>",
        })}
      </div>
    `;

    const applyPert = (sign) => {
      const mag = Math.max(0.001, Number(container.querySelector("#lab-c7-dq").value) || 0.01);
      labState.ch7.ds = Math.max(0.005, Number(container.querySelector("#lab-c7-ds").value) || 0.025);
      labState.ch7.deltaQ = sign * mag;
      initCh7Sims();
      labState.ch7.running = true;
      updateCh7PlayButton();
      renderCh7Stage();
    };
    container.querySelector("#lab-c7-in").addEventListener("click", () => applyPert(-1));
    container.querySelector("#lab-c7-out").addEventListener("click", () => applyPert(1));
  }

  function updateCh7PlayButton() {
    const btn = document.getElementById("s7-playpause");
    if (btn) btn.textContent = labState.ch7.running ? "Pause" : "Run Perturbation";
  }

  // Helper: Stacked Textbook Math Markup (reuses .math-expr / .math-frac / .math-sqrt)
  function mFrac(num, den) {
    return `<span class="math-frac"><span class="math-num">${num}</span><span class="math-den">${den}</span></span>`;
  }
  function mSqrt(inner) {
    return `<span class="math-sqrt"><svg class="math-rad-svg" viewBox="0 0 18 44" preserveAspectRatio="none" aria-hidden="true"><path d="M1 25 L5.5 22 L10.5 41 L17.4 0.9 L18 0.9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></svg><span class="math-radicand">${inner}</span></span>`;
  }
  function mEq(html) {
    return `<span class="math-expr math-dark">${html}</span>`;
  }

  // =========================================================================
  // 5. LINEAR 7-STAGE GUIDED EXHIBITION TOUR
  // =========================================================================
  const GUIDED_STEPS = [
    {
      short: "01 Scale",
      title: "Stage 01 · Spatial Scale & Shell Theorem (Chapter 01)",
      text: "Compare Earth's 8.87 mm horizon with a 10 M☉ black hole (29.53 km) and test Newton's Shell Theorem.",
      demoLabel: "▶ Demo: Compress Earth → Rₛ",
      bullets: [
        "<strong>Main question:</strong> Where does Newtonian gravity work, and where does Einstein's General Relativity take over?",
        "<strong>What you see:</strong> Shrinking Earth's mass into 8.87 mm rockets surface gravity up by 1/R², yet a satellite at 10,000 km feels zero change (Shell Theorem).",
      ],
      eqHtml:
        mEq(`<span class="math-sym"><var>R</var><sub>s</sub></span><span class="math-op">=</span>${mFrac(`2<var>G</var><var>M</var>`, `<var>c</var><sup>2</sup>`)}`) +
        mEq(`<span class="math-sym"><var>g</var></span><span class="math-op">=</span>${mFrac(`<var>G</var><var>M</var>`, `<var>r</var><sup>2</sup>`)}`),
      eqKey: "Rₛ = event horizon radius · G = gravitational constant · M = mass · c = speed of light · r = distance from center.",
      how: "Exact SI constants (CODATA 2022) in <code>static/physics_lab.js</code> (<code>compressRadiusFromLogT</code>, <code>evaluateCompressEarth</code>) paired with 3D WebGL globes in <code>static/schwarzschild3d.js</code>. A logarithmic slider maps 6,371 km down to exact Rₛ.",
      qaQ: "If the Sun became a 1 M☉ black hole, would Earth get sucked in?",
      qaA: "No. Outside a spherical mass, gravity GM/r² depends only on total mass M and distance r. Earth's orbit at 1 AU would stay unchanged, though sunlight would vanish.",
      enter: () => { window.HorizonApp?.goStage(1); window.HorizonApp?.setStellarMass(10); closeLabDrawer(); },
      runDemo: () => {
        window.HorizonApp?.goStage(1);
        labState.activeTab[1] = "exp01";
        openLabDrawer(1);
        labState.exp01.logT = 0.0;
        labState.exp01.animating = true;
        const cb = document.getElementById("lab-e1-compress");
        if (cb) cb.textContent = "Pause";
        updateCh1UI();
      },
    },
    {
      short: "02 Orbits",
      title: "Stage 02 · Escape Barrier & Velocity Verlet Orbits (Chapter 02)",
      text: "Compare rockets (v < c) vs. light, see why 1 Rₛ blocks all launches, and test orbital accuracy.",
      demoLabel: "▶ Demo: Verlet Orbit + Convergence",
      bullets: [
        "<strong>Escape barrier:</strong> Leaving Earth takes 11.19 km/s; at 2 Rₛ it takes 70.7% of light speed; at 1 Rₛ nothing can launch or escape.",
        "<strong>Orbital lab:</strong> Velocity Verlet simulates circles, ellipses, parabolas, and hyperbolas at 100 Rₛ — cutting step size 10× cuts error 100×.",
      ],
      eqHtml:
        mEq(`<span class="math-sym"><var>v</var><sub>esc</sub></span><span class="math-op">=</span>${mSqrt(mFrac(`2<var>G</var><var>M</var>`, `<var>r</var>`))}<span class="math-op">=</span>${mFrac(`<var>c</var>`, mSqrt(`<var>q</var>`))}`) +
        mEq(`<span class="math-sym"><var>T</var><sub>0</sub></span><span class="math-op">=</span>2&pi;${mSqrt(mFrac(`<var>r</var><sub>0</sub><sup>3</sup>`, `<var>G</var><var>M</var>`))}`),
      eqKey: "q = r / Rₛ (must be > 1) · v_esc = escape speed · T₀ = circular orbital period.",
      how: "<code>evaluateRadialEscape</code> rejects r ≤ Rₛ cleanly in both JS and Python. <code>stepVerletOrbit</code> &amp; <code>runVerletConvergenceTest</code> in <code>static/physics_lab.js</code> use symplectic Velocity Verlet with interpolated period measurement.",
      qaQ: "Why use Velocity Verlet instead of simple Euler stepping for orbits?",
      qaA: "Euler adds artificial energy every step so circular orbits spiral outward. Velocity Verlet is symplectic and time-reversible, keeping energy bounded with 2nd-order O(Δt²) accuracy.",
      enter: () => { window.HorizonApp?.goStage(2); closeLabDrawer(); },
      runDemo: () => {
        window.HorizonApp?.goStage(2);
        labState.activeTab[2] = "exp02b";
        labState.exp02.convergenceRows = HP.runVerletConvergenceTest(getActiveStellarMassSolar(), 100);
        labState.exp02.activePlot = "conv";
        openLabDrawer(2);
      },
    },
    {
      short: "03 Tides",
      title: "Stage 03 · Gravity Field vs. Tidal Stretching (Chapter 03)",
      text: "See why 1/r³ tidal stretching (not 1/r² gravity) rips objects apart — and why bigger black holes are gentler.",
      demoLabel: "▶ Demo: Halve 4 Rₛ → 2 Rₛ (4× vs 8×)",
      bullets: [
        "<strong>4× vs. 8× rule:</strong> Cutting distance in half makes gravity 4× stronger (1/r²), but head-to-foot stretching 8× stronger (1/r³).",
        "<strong>Supermassive surprise:</strong> At 2 Rₛ, tidal stretch drops as 1/M² — crossing M87*'s horizon feels gentler than standing on Earth!",
      ],
      eqHtml:
        mEq(`<span class="math-sym">&Delta;<var>a</var></span><span class="math-op">=</span>${mFrac(`2<var>G</var><var>M</var><var>L</var>`, `<var>r</var><sup>3</sup>`)}`) +
        mEq(`<span class="math-sym">&Delta;<var>a</var>(<var>q</var>)</span><span class="math-op">=</span>${mFrac(`<var>c</var><sup>6</sup><var>L</var>`, `4<var>q</var><sup>3</sup><var>G</var><sup>2</sup><var>M</var><sup>2</sup>`)}`),
      eqKey: "Δa = radial tidal stretch across length L = 2 m · At fixed q, doubling M cuts tide by 4×.",
      how: "<code>evaluateTidalProfile</code>, <code>fitLogLogTidalSlopes</code> (real least-squares slope fitting), and <code>compareMassTideScaling</code> in <code>static/physics_lab.js</code>.",
      qaQ: "Does crossing the ISCO (3 Rₛ) automatically tear an object apart?",
      qaA: "No. ISCO is purely an orbital stability limit (V″ = 0). Actual tearing depends on the object's size, density, and strength — stars can pass 3 Rₛ of supermassive black holes intact.",
      enter: () => { window.HorizonApp?.goStage(3); window.HorizonApp?.setStellarMass(50); closeLabDrawer(); },
      runDemo: () => {
        window.HorizonApp?.goStage(3);
        window.HorizonApp?.setStellarMass(50);
        labState.activeTab[3] = "exp03";
        const p4 = HP.evaluateTidalProfile(50, 4.0, 2.0);
        const p2 = HP.evaluateTidalProfile(50, 2.0, 2.0);
        labState.exp03.compareBefore = p4;
        labState.exp03.compareAfter = p2;
        labState.exp03.recordedPoints = [p4, p2];
        labState.exp03.plotMode = "loglog";
        window.HorizonApp?.setStage3Q(2.0);
        openLabDrawer(3);
      },
    },
    {
      short: "04 Clocks",
      title: "Stage 04 · Slowing Clocks & Redshifted Light (Chapter 04)",
      text: "Watch 60 Earth seconds equal 42.43 s at 2 Rₛ and see green 550 nm light stretch into invisible Infrared.",
      demoLabel: "▶ Demo: Run 60 s + 550 nm Redshift",
      bullets: [
        "<strong>Slowing time:</strong> A clock hovering at q = 2 Rₛ ticks at 70.7% of Earth's rate (42.43 s for every 60 s on Earth).",
        "<strong>Color shift:</strong> Climbing out of gravity stretches green 550 nm light to 777.82 nm — completely invisible Infrared.",
      ],
      eqHtml:
        mEq(`${mFrac(`d<var>&tau;</var>`, `d<var>t</var>`)}<span class="math-op">=</span>${mSqrt(`1 <span class="math-op">&minus;</span> ${mFrac(`1`, `<var>q</var>`)}`)}`) +
        mEq(`<span class="math-sym"><var>&lambda;</var><sub>obs</sub></span><span class="math-op">=</span>${mFrac(`<var>&lambda;</var><sub>emit</sub>`, mSqrt(`1 <span class="math-op">&minus;</span> ${mFrac(`1`, `<var>q</var>`)}`))}`),
      eqKey: "dτ = local clock time · dt = distant Earth time · λ = light wavelength · valid for q > 1.",
      how: "<code>stationaryClockFactor</code> and <code>evaluateGravitationalRedshift</code> in <code>static/physics_lab.js</code>, verified against Python <code>evaluate_clock_mode</code> in <code>physics_engine.py</code>.",
      qaQ: "Does light slow down when gravity stretches its wavelength?",
      qaA: "No. Light always travels locally at exact speed c. Climbing out of the gravitational well lowers its frequency ν and energy hν as seen far away.",
      enter: () => { window.HorizonApp?.goStage(4); closeLabDrawer(); },
      runDemo: () => {
        window.HorizonApp?.goStage(4);
        window.HorizonApp?.setStage4Q(2.0);
        document.getElementById("s4-run60")?.click();
        labState.activeTab[4] = "exp06";
        labState.exp06.emittedNm = 550;
        openLabDrawer(4);
      },
    },
    {
      short: "05 Photons",
      title: "Stage 05 · Bending Light & The Dark Shadow (Chapter 05)",
      text: "Trace real RK4 light paths around a black hole and pinpoint the 2.598 Rₛ capture edge.",
      demoLabel: "▶ Demo: Fire B = 10 Photon (RK4)",
      bullets: [
        "<strong>Weak vs. strong bending:</strong> At impact parameter B = 10, the simple weak formula gives 11.46°, while full General Relativity bends light 13.53°.",
        "<strong>Capture shadow:</strong> Any ray aimed closer than 2.598 Rₛ gets captured, creating a shadow 2.6× wider than the horizon.",
      ],
      eqHtml:
        mEq(`${mFrac(`d<sup>2</sup><var>w</var>`, `d<var>&phi;</var><sup>2</sup>`)}<span class="math-op">+</span><span class="math-sym"><var>w</var></span><span class="math-op">=</span>${mFrac(`3`, `2`)}<span class="math-sym"><var>w</var><sup>2</sup></span>`) +
        mEq(`<span class="math-sym"><var>B</var><sub>crit</sub></span><span class="math-op">=</span>${mFrac(`3${mSqrt(`3`)}`, `2`)}<span class="math-op">&approx;</span>2.598`),
      eqKey: "w = Rₛ / r (inverse radius) · φ = angle · B = b / Rₛ (incoming aim offset).",
      how: "<code>tracePhotonFromInfinity</code> in <code>static/physics_lab.js</code> integrates with 4th-order Runge-Kutta and checks the conserved invariant (w′)² + w² − w³ = 1/B² at every step.",
      qaQ: "Why is the black hole shadow 2.598 Rₛ wide if the horizon is only 1.0 Rₛ?",
      qaA: "Curved spacetime pulls passing light inward, magnifying the apparent capture silhouette from 1.5 Rₛ (photon sphere) to (3√3/2)Rₛ ≈ 2.598 Rₛ.",
      enter: () => { window.HorizonApp?.goStage(5); closeLabDrawer(); },
      runDemo: () => {
        window.HorizonApp?.goStage(5);
        labState.activeTab[5] = "exp07";
        labState.exp07.B = 10;
        labState.exp07.result = HP.tracePhotonFromInfinity(10, { baseDPhi: 0.002 });
        labState.exp07.animFrac = 0.05;
        labState.exp07.animating = true;
        openLabDrawer(5);
      },
    },
    {
      short: "06 3D View",
      title: "Stage 06 · Real-Time 3D Horizon & Real Black Holes (Chapter 06)",
      text: "Explore live 3D gravitational lensing across Sgr A*, Centaurus A, M87*, and custom stellar masses.",
      demoLabel: "▶ Demo: Load JWST Sgr A* (180M km)",
      bullets: [
        "<strong>Why the disk wraps around:</strong> Gravity bends light from the back of the disk up and over the black hole shadow (Luminet lensing).",
        "<strong>Real masses:</strong> Switching to Sgr A* (4.3 million M☉) shows ~180 million km at 14.2 Rₛ; switching back restores your 10 M☉ model.",
      ],
      eqHtml:
        mEq(`<span class="math-sym"><var>r</var></span><span class="math-op">=</span><span class="math-sym"><var>q</var>&thinsp;<var>R</var><sub>s</sub></span><span class="math-op">=</span>${mFrac(`2<var>q</var><var>G</var><var>M</var>`, `<var>c</var><sup>2</sup>`)}`),
      eqKey: "GPU renders in dimensionless q (Rₛ units) for full precision; SI telemetry derives km, AU, tides, and clocks from exact mass M.",
      how: "128-step approximate Schwarzschild GLSL ray-marcher + procedural accretion disk and Doppler beaming in <code>static/schwarzschild3d.js</code>, synced with <code>getActiveModel()</code> in <code>static/app.js</code>.",
      qaQ: "Is this 3D view a spinning Kerr plasma simulation or live telescope imagery?",
      qaA: "No — it is transparently modeled as an approximate non-rotating Schwarzschild GLSL lensing shader with procedural turbulence and jets, parameterized by verified published masses.",
      enter: () => { window.HorizonApp?.goStage(6); closeLabDrawer(); },
      runDemo: () => {
        window.HorizonApp?.goStage(6);
        closeLabDrawer();
        window.HorizonApp?.selectStage6Preset("jwst");
      },
    },
    {
      short: "07 Beyond",
      title: "Stage 07 · Beyond Newton: Why Orbits Fail Inside 3 Rₛ (Chapter 07)",
      text: "Compare Newton vs. Einstein side-by-side at q₀ = 2.5 Rₛ and nudge an orbit live.",
      demoLabel: "▶ Demo: Perturb q₀ = 2.5 Rₛ (−0.01)",
      bullets: [
        "<strong>Newton's prediction:</strong> The potential curve always has a valley, so circular orbits stay stable at any distance.",
        "<strong>Einstein's prediction:</strong> An extra −j²/(2q³) term removes the valley below 3 Rₛ (ISCO) — nudging 2.5 Rₛ inward makes the orbit plunge!",
      ],
      eqHtml:
        mEq(`<span class="math-sym"><var>V</var>(<var>q</var>)</span><span class="math-op">=</span><span class="math-op">&minus;</span>${mFrac(`1`, `2<var>q</var>`)}<span class="math-op">+</span>${mFrac(`<var>j</var><sup>2</sup>`, `2<var>q</var><sup>2</sup>`)}<span class="math-op">&minus;</span>${mFrac(`<var>k</var><var>j</var><sup>2</sup>`, `2<var>q</var><sup>3</sup>`)}`),
      eqKey: "k = 0 (Newton) vs. k = 1 (Schwarzschild GR) · j = fixed angular momentum · V″(3) = 0 defines ISCO.",
      how: "<code>evaluateEffectivePotentialConfig</code> verifies analytic curvature V″ against finite differences (< 10⁻⁷), and <code>stepPerturbationSim</code> integrates (q, v, φ) via RK4 with energy drift < 10⁻⁹.",
      qaQ: "Why must angular momentum j² stay fixed when perturbing the orbit?",
      qaA: "A radial push applies zero torque, so the orbiting particle's angular momentum j is strictly conserved. Changing j would compare different orbits instead of testing stability.",
      enter: () => { closeLabDrawer(); window.HorizonApp?.goStage(7); setCh7Q0(2.5); },
      runDemo: () => {
        closeLabDrawer();
        window.HorizonApp?.goStage(7);
        setCh7Q0(2.5);
        labState.ch7.deltaQ = -0.01;
        initCh7Sims();
        labState.ch7.running = true;
        updateCh7PlayButton();
        renderCh7Stage();
      },
    },
  ];

  function renderGuidedNotes() {
    const pane = document.getElementById("guided-details-pane");
    const body = document.getElementById("guided-detail-body");
    const toggleBtn = document.getElementById("guided-toggle-notes");
    if (!pane || !body) return;
    pane.hidden = !labState.guided.notesOpen;
    if (toggleBtn) {
      toggleBtn.setAttribute("aria-expanded", String(labState.guided.notesOpen));
      toggleBtn.classList.toggle("active", labState.guided.notesOpen);
      toggleBtn.textContent = labState.guided.notesOpen ? "Hide Details ▾" : "Details & Code ▴";
    }
    if (!labState.guided.notesOpen) return;

    const st = GUIDED_STEPS[labState.guided.stepIndex];
    const tab = labState.guided.notesTab;
    document.querySelectorAll(".guided-dtab").forEach((b) => {
      const act = b.dataset.gdtab === tab;
      b.classList.toggle("active", act);
      b.setAttribute("aria-selected", String(act));
    });

    if (tab === "what") {
      body.innerHTML = `
        <div class="guided-detail-grid">
          <div class="guided-detail-block">
            <h4>Concept &amp; Key Takeaway</h4>
            <ul class="guided-bullets">${st.bullets.map((b) => `<li>${b}</li>`).join("")}</ul>
          </div>
          <div class="guided-detail-block">
            <h4>Governing Physics Law</h4>
            <div class="math-eq-row">${st.eqHtml}</div>
            <p class="math-eq-key">${esc(st.eqKey)}</p>
          </div>
        </div>
      `;
    } else if (tab === "how") {
      body.innerHTML = `
        <div class="guided-detail-block">
          <h4>Architecture, Algorithm &amp; Source Files</h4>
          <p>${st.how}</p>
        </div>
      `;
    } else {
      body.innerHTML = `
        <div class="guided-detail-block">
          <h4>Q: ${esc(st.qaQ)}</h4>
          <p>${esc(st.qaA)}</p>
        </div>
      `;
    }
  }

  function startGuidedDemo(openNotes = true) {
    if (window.HorizonApp && window.HorizonApp.isWelcomeOpen && window.HorizonApp.isWelcomeOpen()) {
      window.HorizonApp.enterFromWelcome(1);
    }
    labState.guided.savedSnapshot = {
      stage: window.HorizonApp ? window.HorizonApp.getStage() : 1,
      massSolar: getActiveStellarMassSolar(),
      labOpen: labState.open,
    };
    labState.guided.active = true;
    labState.guided.paused = false;
    labState.guided.notesOpen = Boolean(openNotes);
    labState.guided.notesTab = "what";
    labState.guided.stepIndex = 0;
    syncToolsMenuStatus();
    applyGuidedStep(0);
  }

  function applyGuidedStep(idx) {
    const clamped = Math.max(0, Math.min(GUIDED_STEPS.length - 1, idx));
    labState.guided.stepIndex = clamped;
    const st = GUIDED_STEPS[clamped];
    const bar = document.getElementById("guided-demo-bar");
    if (bar) {
      bar.classList.add("open");
      bar.setAttribute("aria-hidden", "false");
      const fill = document.getElementById("guided-progress-fill");
      if (fill) fill.style.width = `${(((clamped + 1) / GUIDED_STEPS.length) * 100).toFixed(1)}%`;
      document.getElementById("guided-step-title").textContent = st.title;
      document.getElementById("guided-step-text").textContent = st.text;
      document.getElementById("guided-step-count").textContent = `${String(clamped + 1).padStart(2, "0")} / ${String(GUIDED_STEPS.length).padStart(2, "0")}`;
      const runBtn = document.getElementById("guided-run-action");
      if (runBtn) runBtn.textContent = st.demoLabel || "▶ Live Demo";
      document.getElementById("guided-prev").disabled = clamped === 0;
      document.getElementById("guided-next").textContent = clamped === GUIDED_STEPS.length - 1 ? "Finish" : "Next →";

      const dotsEl = document.getElementById("guided-step-dots");
      if (dotsEl) {
        dotsEl.innerHTML = GUIDED_STEPS.map(
          (item, i) =>
            `<button type="button" class="guided-dot${i === clamped ? " active" : i < clamped ? " done" : ""}" data-gdot="${i}">${esc(item.short)}</button>`
        ).join("");
        dotsEl.querySelectorAll("[data-gdot]").forEach((btn) => {
          btn.addEventListener("click", () => applyGuidedStep(Number(btn.dataset.gdot)));
        });
      }
      renderGuidedNotes();
    }
    if (typeof st.enter === "function") st.enter();
  }

  function exitGuidedDemo(restore = true) {
    labState.guided.active = false;
    const bar = document.getElementById("guided-demo-bar");
    if (bar) {
      bar.classList.remove("open");
      bar.setAttribute("aria-hidden", "true");
    }
    if (restore && labState.guided.savedSnapshot) {
      const snap = labState.guided.savedSnapshot;
      window.HorizonApp?.setStellarMass(snap.massSolar);
      window.HorizonApp?.goStage(snap.stage);
      if (snap.labOpen) openLabDrawer(snap.stage);
      else closeLabDrawer();
    }
    labState.guided.savedSnapshot = null;
  }

  // =========================================================================
  // 7. DRAWER LIFECYCLE, CH. 07 CONTROLS & FIXED-STEP SIMULATION TICK
  // =========================================================================
  function setToolsMenuOpen(open) {
    const btn = document.getElementById("btn-tools-menu");
    const menu = document.getElementById("tools-dropdown-menu");
    if (!btn || !menu) return;
    menu.hidden = !open;
    btn.setAttribute("aria-expanded", String(Boolean(open)));
  }

  function syncToolsMenuStatus() {
    const labPill = document.getElementById("tools-lab-pill");
    if (labPill) labPill.textContent = labState.open ? "ACTIVE" : "OPEN";
    const demoBtn = document.getElementById("btn-guided-demo");
    const demoPill = document.getElementById("tools-demo-pill");
    if (demoBtn) demoBtn.classList.toggle("active", labState.guided.active);
    if (demoPill) demoPill.textContent = labState.guided.active ? "ACTIVE" : "7 STAGES";
  }

  function openLabDrawer(chNum) {
    const drawer = document.getElementById("physics-lab-drawer");
    if (!drawer) return;
    if (!labState.open) {
      labState.lastFocusedBeforeOpen = document.activeElement;
    }
    labState.open = true;
    drawer.setAttribute("aria-hidden", "false");
    drawer.classList.add("open");
    document.body.classList.add("lab-drawer-open");
    const btn = document.getElementById("btn-lab-drawer");
    if (btn) {
      btn.classList.add("active");
      btn.setAttribute("aria-expanded", "true");
    }
    syncToolsMenuStatus();
    renderDrawerForChapter(chNum || (window.HorizonApp ? window.HorizonApp.getStage() : 1));
  }

  function closeLabDrawer() {
    const drawer = document.getElementById("physics-lab-drawer");
    if (!drawer || !labState.open) return;
    labState.open = false;
    labState.exp01.animating = false;
    labState.exp02.running = false;
    labState.exp07.animating = false;
    drawer.classList.remove("open");
    drawer.setAttribute("aria-hidden", "true");
    document.body.classList.remove("lab-drawer-open");
    const btn = document.getElementById("btn-lab-drawer");
    if (btn) {
      btn.classList.remove("active");
      btn.setAttribute("aria-expanded", "false");
    }
    syncToolsMenuStatus();
    if (labState.lastFocusedBeforeOpen && typeof labState.lastFocusedBeforeOpen.focus === "function") {
      labState.lastFocusedBeforeOpen.focus({ preventScroll: true });
    }
    labState.lastFocusedBeforeOpen = null;
  }

  function setCh7Q0(q0Val) {
    labState.ch7.q0 = Number(q0Val);
    document.querySelectorAll("[data-s7-q0]").forEach((b) => {
      b.classList.toggle("active", Math.abs(Number(b.dataset.s7Q0) - labState.ch7.q0) < 0.01);
    });
    const out = document.getElementById("val-s7-q0");
    if (out) out.textContent = `${labState.ch7.q0.toFixed(1)} Rₛ`;
    initCh7Sims();
    updateCh7PlayButton();
    renderCh7Stage();
    if (labState.open && labState.activeChapter === 7) renderDrawerForChapter(7);
  }

  // Called once per animation frame from app.js (zero duplicate rAF loops!)
  function tickLab(dt) {
    // Exp 01 logarithmic collapse animation
    if (labState.open && labState.activeChapter === 1 && labState.exp01.animating) {
      labState.exp01.logT = Math.min(1.0, labState.exp01.logT + dt * 0.18);
      const sl = document.getElementById("lab-e1-slider");
      if (sl) sl.value = String(labState.exp01.logT);
      if (labState.exp01.logT >= 1.0) {
        labState.exp01.animating = false;
        const cb = document.getElementById("lab-e1-compress");
        if (cb) cb.textContent = "Compress";
      }
      updateCh1UI();
    }

    // Exp 02 fixed-step Velocity Verlet decoupled from FPS
    if (labState.open && labState.activeChapter === 2 && labState.exp02.running && labState.exp02.sim && !labState.exp02.sim.stopped) {
      const sim = labState.exp02.sim;
      // Target ~1 orbit per 5 real seconds (capped substeps to avoid spiral of death)
      const simDtPerRealSec = (sim.T0 / 5.0) * labState.exp02.timeScale;
      labState.exp02.accTime += Math.min(dt, 0.05) * simDtPerRealSec;
      const maxSubsteps = 80;
      let count = 0;
      while (labState.exp02.accTime >= sim.dt && count < maxSubsteps && !sim.stopped) {
        HP.stepVerletOrbit(sim, Math.max(1, Math.floor(sim.stepsPerT0 / 180)));
        labState.exp02.accTime -= sim.dt;
        count += 1;
      }
      if (sim.stopped) {
        labState.exp02.running = false;
        const pb = document.getElementById("lab-e2-play");
        if (pb) pb.textContent = "Launch / Run";
      }
      updateCh2UI();
    }

    // Exp 07 photon trail reveal
    if (labState.open && labState.activeChapter === 5 && labState.exp07.animating) {
      labState.exp07.animFrac = Math.min(1.0, labState.exp07.animFrac + dt * 0.65);
      if (labState.exp07.animFrac >= 1.0) labState.exp07.animating = false;
      updateCh5UI();
    }

    // Chapter 07 Beyond Newton live RK4 perturbation
    if (window.HorizonApp && window.HorizonApp.getStage() === 7 && labState.ch7.running) {
      const substeps = 12;
      for (let i = 0; i < substeps; i++) {
        if (labState.ch7.simGR?.valid && !labState.ch7.simGR.stopped) HP.stepPerturbationSim(labState.ch7.simGR, 3);
        if (labState.ch7.simNewton?.valid && !labState.ch7.simNewton.stopped) HP.stepPerturbationSim(labState.ch7.simNewton, 3);
      }
      if ((!labState.ch7.simGR?.valid || labState.ch7.simGR.stopped) && labState.ch7.simNewton?.stopped) {
        labState.ch7.running = false;
        updateCh7PlayButton();
      }
      renderCh7Stage();
    }
  }

  function applyFontTheme(theme) {
    const valid = theme === "swiss" || theme === "classic" ? theme : "modern";
    if (valid === "modern") document.documentElement.removeAttribute("data-font");
    else document.documentElement.setAttribute("data-font", valid);
    try { localStorage.setItem("eh_font_theme", valid); } catch (_e) {}
    document.querySelectorAll("[data-font-theme]").forEach((b) => {
      b.classList.toggle("active", b.dataset.fontTheme === valid);
    });
  }

  function wireLabUI() {
    // Restore persisted font preference (default: Modern Clean)
    try {
      applyFontTheme(localStorage.getItem("eh_font_theme") || "modern");
    } catch (_e) {
      applyFontTheme("modern");
    }
    document.querySelectorAll("[data-font-theme]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        applyFontTheme(btn.dataset.fontTheme);
      });
    });

    // Right-side Lab & Docs dropdown menu
    const toolsBtn = document.getElementById("btn-tools-menu");
    const toolsMenu = document.getElementById("tools-dropdown-menu");
    const toolsWrap = document.getElementById("tools-menu-wrap");
    if (toolsBtn && toolsMenu) {
      toolsBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        setToolsMenuOpen(toolsMenu.hidden);
      });
      document.addEventListener("pointerdown", (e) => {
        if (!toolsMenu.hidden && toolsWrap && !toolsWrap.contains(e.target)) {
          setToolsMenuOpen(false);
        }
      });
      document.getElementById("btn-physics-modal")?.addEventListener("click", () => setToolsMenuOpen(false));
    }

    document.getElementById("btn-lab-drawer")?.addEventListener("click", () => {
      setToolsMenuOpen(false);
      if (labState.open) closeLabDrawer();
      else openLabDrawer();
    });
    document.getElementById("btn-lab-close")?.addEventListener("click", closeLabDrawer);
    document.getElementById("btn-guided-demo")?.addEventListener("click", () => {
      setToolsMenuOpen(false);
      if (labState.guided.active) exitGuidedDemo(true);
      else startGuidedDemo();
      syncToolsMenuStatus();
    });

    // Guided / Presenter Mode controls
    document.getElementById("guided-run-action")?.addEventListener("click", () => {
      const st = GUIDED_STEPS[labState.guided.stepIndex];
      if (st && typeof st.runDemo === "function") st.runDemo();
    });
    document.getElementById("guided-toggle-notes")?.addEventListener("click", () => {
      labState.guided.notesOpen = !labState.guided.notesOpen;
      renderGuidedNotes();
    });
    document.querySelectorAll(".guided-dtab").forEach((btn) => {
      btn.addEventListener("click", () => {
        labState.guided.notesTab = btn.dataset.gdtab;
        labState.guided.notesOpen = true;
        renderGuidedNotes();
      });
    });
    document.getElementById("guided-prev")?.addEventListener("click", () => applyGuidedStep(labState.guided.stepIndex - 1));
    document.getElementById("guided-next")?.addEventListener("click", () => {
      if (labState.guided.stepIndex >= GUIDED_STEPS.length - 1) {
        exitGuidedDemo(false);
        syncToolsMenuStatus();
      } else {
        applyGuidedStep(labState.guided.stepIndex + 1);
      }
    });
    document.getElementById("guided-exit")?.addEventListener("click", () => {
      exitGuidedDemo(true);
      syncToolsMenuStatus();
    });

    // Chapter 07 dock controls
    document.querySelectorAll("[data-s7-q0]").forEach((btn) => {
      btn.addEventListener("click", () => setCh7Q0(Number(btn.dataset.s7Q0)));
    });
    document.getElementById("s7-perturb-in")?.addEventListener("click", () => {
      labState.ch7.deltaQ = -Math.abs(labState.ch7.deltaQ || 0.01);
      initCh7Sims();
      labState.ch7.running = true;
      updateCh7PlayButton();
      renderCh7Stage();
    });
    document.getElementById("s7-perturb-out")?.addEventListener("click", () => {
      labState.ch7.deltaQ = Math.abs(labState.ch7.deltaQ || 0.01);
      initCh7Sims();
      labState.ch7.running = true;
      updateCh7PlayButton();
      renderCh7Stage();
    });
    document.getElementById("s7-playpause")?.addEventListener("click", () => {
      if (!labState.ch7.simGR) initCh7Sims();
      labState.ch7.running = !labState.ch7.running;
      updateCh7PlayButton();
    });
    document.getElementById("s7-step")?.addEventListener("click", () => {
      if (!labState.ch7.simGR) initCh7Sims();
      labState.ch7.running = false;
      updateCh7PlayButton();
      if (labState.ch7.simGR.valid) HP.stepPerturbationSim(labState.ch7.simGR, 1);
      if (labState.ch7.simNewton.valid) HP.stepPerturbationSim(labState.ch7.simNewton, 1);
      renderCh7Stage();
    });
    document.getElementById("s7-reset")?.addEventListener("click", () => {
      initCh7Sims();
      updateCh7PlayButton();
      renderCh7Stage();
    });

    // Topmost-layer Escape handling
    window.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      const toolsMenu = document.getElementById("tools-dropdown-menu");
      if (toolsMenu && !toolsMenu.hidden) {
        e.preventDefault();
        setToolsMenuOpen(false);
        document.getElementById("btn-tools-menu")?.focus({ preventScroll: true });
        return;
      }
      if (labState.guided.active) {
        e.preventDefault();
        exitGuidedDemo(true);
        return;
      }
      if (labState.open) {
        e.preventDefault();
        closeLabDrawer();
      }
    });
  }

  window.HorizonLab = Object.freeze({
    init: wireLabUI,
    tick: tickLab,
    onStageChange(chNum) {
      // Cancel active animations cleanly on chapter change
      labState.exp01.animating = false;
      labState.exp02.running = false;
      labState.exp07.animating = false;
      labState.ch7.running = false;
      updateCh7PlayButton();
      const ch7El = document.getElementById("ch7-stage");
      if (ch7El) {
        ch7El.hidden = chNum !== 7;
        if (chNum === 7) {
          requestAnimationFrame(() => renderCh7Stage());
        }
      }
      if (labState.open) renderDrawerForChapter(chNum);
    },
    onModelChange() {
      if (!labState.open) return;
      if (labState.activeChapter === 3) updateCh3Exp03UI();
      else if (labState.activeChapter === 6) renderDrawerForChapter(6);
      else if (labState.activeChapter === 5) updateCh5UI();
    },
    renderCh7Stage,
    openLabDrawer,
    closeLabDrawer,
    startPresentation: () => startGuidedDemo(true),
    isDrawerOpen: () => labState.open,
  });
})();
