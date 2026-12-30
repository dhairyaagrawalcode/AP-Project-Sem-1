/**
 * ============================================================================
 * EVENT HORIZON — CHAPTER 08: GENESIS
 * 8-Stage Simulation State, Timeline, Camera & Interactive UI Controller
 * (`static/genesis/genesis_controller.js`)
 * ============================================================================
 *
 * Implements:
 *   - MODE A: Guided Journey (Quick Exhibition ~2.5 min | Detailed Physics ~7 min)
 *   - MODE B: Manual Exploration (Play/Pause, Prev/Next, Replay Stage, Restart,
 *             Seekable Timeline Scrub, Playback Speed 0.25x–4x, 3D Orbit Camera
 *             Rotate/Zoom/Reset, Cutaway/Vectors/Particles/Annotations Toggles)
 *   - MODE C: Synchronized Physics Lab Drawer integration (`GenesisExperiments`)
 *   - Strictly deterministic & seekable: jumping forward or backward restores
 *     exact physical state without leftover particles or drift.
 */

(() => {
  "use strict";

  const GP = window.GenesisPhysics;
  const GR = window.GenesisResearch;
  const GS = window.GenesisStages;
  const GRender = window.GenesisRenderer;
  const GC = window.GenesisCharts;

  if (!GP || !GR || !GS || !GRender) {
    console.error("Genesis modules missing before genesis_controller.js.");
    return;
  }

  // =========================================================================
  // 1. CENTRALIZED SEEKABLE STATE
  // =========================================================================
  const st = {
    active: false,
    mode: "guided", // "guided" (auto-advances stages) | "manual" (loops/pauses at stage end)
    tourProfile: "quick", // "quick" (~2.5 min) | "detailed" (~7 min)
    playing: true,
    speed: 1.0, // 0.25 | 0.5 | 1 | 2 | 4
    stageIndex: 0, // 0..7
    stageProgress: 0.0, // 0.0 .. 1.0 within current stage
    simTime: 0.0, // continuous deterministic animation clock for smooth visual motion

    // Interactive 3D Camera
    camYaw: 0.22,
    camPitch: 0.14,
    camZoom: 1.0,
    dragging: false,
    lastPtrX: 0,
    lastPtrY: 0,

    // Visual Toggles (Section 04 Mode B)
    showAnnotations: true,
    showVectors: true,
    showParticles: true,
    showCutaway: true,
    showDensityRings: false,
    inspectorCollapsed: false,

    // Stage-Specific Scientific Interactive Controls
    cloudDensityFactor: 1.0,     // Stage 01
    supportMultiplier: 1.0,      // Stage 02 (0.50 .. 1.50)
    selectedLayerId: null,       // Stage 03 (null | "H".."Fe")
    electronFractionYe: 0.464,   // Stage 04 (0.30 .. 0.50)
    coreDensityScale: 1.0,       // Stage 05 (1 | 4 | 100)
    scenario: "fallback_bh",     // Stage 06 ("supernova_ns" | "failed_bh" | "fallback_bh")
    showStage7Disk: true,        // Stage 07 optional accretion disk
    showLightCones: false,       // Stage 07 optional Painlevé–Gullstrand diagram
    pgProbeQ: 1.0,               // Stage 07 light-cone probe r/Rs
    splitPos: 0.50,              // Stage 08 Before/After horizontal split (0..1)
    aftermathPhase: "later",     // Stage 08 ("before" | "immediate" | "later")
    quietBlackHole: false,       // Stage 08 QUIET BLACK HOLE toggle
    aftermathDisk: true,
    aftermathJets: false,
    aftermathInitialMassSolar: 25.0,
    aftermathFinalMassSolar: 12.5,
  };

  let initialized = false;
  let canvasEl = null;

  function fmtSci(v, dec = 2) {
    if (!Number.isFinite(v)) return "—";
    if (v === 0) return "0";
    const a = Math.abs(v);
    if (a >= 1e5 || a < 1e-2) return v.toExponential(dec);
    return v.toFixed(dec);
  }

  function fmtDur(sec) {
    if (!Number.isFinite(sec)) return "—";
    if (sec >= GP.SECONDS_PER_YEAR * 1e6) return `${(sec / (GP.SECONDS_PER_YEAR * 1e6)).toFixed(2)} Myr`;
    if (sec >= GP.SECONDS_PER_YEAR * 1e3) return `${(sec / (GP.SECONDS_PER_YEAR * 1e3)).toFixed(1)} kyr`;
    if (sec >= GP.SECONDS_PER_YEAR) return `${(sec / GP.SECONDS_PER_YEAR).toFixed(2)} yr`;
    if (sec >= 86400) return `${(sec / 86400).toFixed(2)} days`;
    if (sec >= 1) return `${sec.toFixed(2)} s`;
    return `${(sec * 1000).toFixed(1)} ms`;
  }

  function esc(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getStageDuration(idx) {
    const prof = GS.TOUR_PROFILES[st.tourProfile] || GS.TOUR_PROFILES.quick;
    return prof.stageDurations[idx] || 18;
  }

  // =========================================================================
  // 2. DYNAMIC STAGE READOUTS & CONTEXTUAL CONTROLS (Inspector Panel)
  // =========================================================================
  function computeStageReadouts(idx) {
    const p = st.stageProgress;
    if (idx === 0) {
      const M = 100 * GP.M_SUN;
      const R = (0.30 * (1 - p * 0.45)) * 3.085677581491367e16;
      const rho = GP.meanDensity(M, R) * st.cloudDensityFactor;
      const tff = GP.freeFallTime(rho);
      const uBind = GP.uniformSphereBindingEnergy(M, R);
      return [
        ["Cloud Mass (Illustr.)", "100 M☉"],
        ["Rep. Radius", `${(0.30 * (1 - p * 0.45)).toFixed(2)} pc`],
        ["Mean Density ρ", `${fmtSci(rho)} kg/m³`],
        ["Free-Fall t_ff", fmtDur(tff)],
        ["Binding Energy |U|", `${fmtSci(uBind)} J`],
        ["State", p > 0.72 ? "Warm Protostar" : "Contracting Core"],
      ];
    }
    if (idx === 1) {
      const M = 25 * GP.M_SUN;
      const R = 8.5 * GP.R_SUN;
      const hy = GP.uniformHydrostaticProfile(M, R, 0.5 * R, st.supportMultiplier);
      return [
        ["Gravity f_g (0.5 R)", `${fmtSci(hy.fGravity_N_m3)} N/m³`],
        ["Pressure f_p (0.5 R)", `${fmtSci(hy.fPressure_N_m3)} N/m³`],
        ["Net Force f_net", `${hy.fNet_N_m3 >= 0 ? "+" : ""}${fmtSci(hy.fNet_N_m3)} N/m³`],
        ["Support Ratio", `${st.supportMultiplier.toFixed(2)}×`],
        ["Dominant Fusion", "CNO Cycle (H → He)"],
        ["Mass-Defect Δm/m", "~0.7% (E = Δmc²)"],
      ];
    }
    if (idx === 2) {
      const layer = GR.BURNING_LAYERS.find((l) => l.id === st.selectedLayerId) || GR.BURNING_LAYERS[Math.min(6, Math.floor(p * 7))];
      return [
        ["Active Layer", layer.name],
        ["Primary Fuel", layer.fuel],
        ["Rep. Temperature", layer.tempRangeK],
        ["25 M☉ Duration", layer.durationLabel],
      ];
    }
    if (idx === 3) {
      const ch = GP.chandrasekharMassSolar(st.electronFractionYe);
      return [
        ["Electron Fraction Yₑ", st.electronFractionYe.toFixed(3)],
        ["Cold Ideal M_Ch", `${ch.massSolar.toFixed(3)} M☉`],
        ["⁵⁶Fe B / A (AME2020)", "8.7904 MeV/A"],
        ["⁶²Ni Peak (AME2020)", "8.7946 MeV/A"],
      ];
    }
    if (idx === 4) {
      const rhoBase = 1e12 * Math.pow(10, p * 5.2) * st.coreDensityScale;
      const rhoClamped = Math.min(2.7e17, rhoBase);
      const tff = GP.freeFallTime(rhoClamped);
      const rCoreKm = p < 0.58 ? Math.round(1500 * (1 - p / 0.58 * 0.96)) : 30;
      return [
        ["Rep. Core Radius", `${Math.max(25, rCoreKm)} km`],
        ["Mean Density ρ", `${fmtSci(rhoClamped)} kg/m³`],
        ["Free-Fall t_ff", fmtDur(tff)],
        ["Shock Status", p >= 0.58 ? "Bounced / Stalled (~150 km)" : "Pre-Bounce Infall"],
      ];
    }
    if (idx === 5) {
      const sc = GS.STAGE6_SCENARIOS[st.scenario] || GS.STAGE6_SCENARIOS.fallback_bh;
      const remM = sc.remnantMassSolar * GP.M_SUN;
      const ejEx = GP.ballisticEjectaClassification(remM, 5000e3, 18000e3);
      return [
        ["Selected Outcome", sc.remnantType],
        ["Rep. Remnant Mass", `${sc.remnantMassSolar.toFixed(1)} M☉`],
        ["Progenitor Example", `${sc.progenitorMassSolar.toFixed(0)} M☉`],
        ["Ballistic ε (5000 km)", `${ejEx.specificEnergy_J_kg >= 0 ? "+" : ""}${fmtSci(ejEx.specificEnergy_J_kg)} J/kg`],
      ];
    }
    if (idx === 6) {
      const mSol = window.HorizonApp ? window.HorizonApp.getActiveModel().stellarMassSolar : 10.0;
      const M = mSol * GP.M_SUN;
      const refs = GP.schwarzschildReferenceRadii(M);
      const currR = refs.rs_m * Math.max(1.0, 2.5 - p * 1.5);
      const comp = GP.compactness(M, currR);
      const pg = GP.painleveGullstrandLightSpeeds(M, st.pgProbeQ * refs.rs_m);
      return [
        ["Event Horizon Rₛ", `${(refs.rs_m / 1000).toFixed(2)} km (${mSol.toFixed(1)} M☉)`],
        ["Compactness C = Rₛ/R", comp.toFixed(3)],
        ["Photon / Shadow", `1.5 Rₛ / 2.598 Rₛ`],
        ["PG Outgoing dr/dT", `${pg.outgoing_c >= 0 ? "+" : ""}${pg.outgoing_c.toFixed(2)} c @ ${st.pgProbeQ.toFixed(2)} Rₛ`],
      ];
    }
    // Stage 08
    const orb = GP.massLossOrbit(
      st.aftermathInitialMassSolar * GP.M_SUN,
      Math.min(st.aftermathInitialMassSolar, st.aftermathFinalMassSolar) * GP.M_SUN,
      5.0 * GP.AU_M
    );
    return [
      ["Before → After Mass", `${st.aftermathInitialMassSolar.toFixed(0)} → ${st.aftermathFinalMassSolar.toFixed(1)} M☉`],
      ["Mass Lost", `${(orb.massLossFraction * 100).toFixed(1)}%`],
      ["Orbit Eccentricity", `${orb.eccentricity.toFixed(2)} (${orb.bound ? "Bound" : "Unbound"})`],
      ["Emission Mode", st.quietBlackHole ? "QUIET BLACK HOLE" : st.aftermathDisk ? "Conditional Disk" : "Dark Remnant"],
    ];
  }

  function renderStageSpecificControls(idx) {
    if (idx === 0) {
      return `
        <div class="gn-stage-controls">
          <div class="gn-sc-title mono">STAGE 01 · CLOUD CONTROLS</div>
          <div class="gn-btn-row">
            <button type="button" class="gn-mini-btn${st.cloudDensityFactor === 1 ? " active" : ""}" data-gn-cd="1">1× Density</button>
            <button type="button" class="gn-mini-btn${st.cloudDensityFactor === 4 ? " active" : ""}" data-gn-cd="4">4× Density (÷2 t_ff)</button>
            <button type="button" class="gn-mini-btn cyan${st.showDensityRings ? " active" : ""}" id="gn-toggle-density">Density View</button>
          </div>
        </div>
      `;
    }
    if (idx === 1) {
      return `
        <div class="gn-stage-controls">
          <div class="gn-sc-title mono">STAGE 02 · PRESSURE SUPPORT MULTIPLIER</div>
          <div class="gn-slider-row">
            <label><span>Pressure / Gravity Ratio</span><strong class="mono">${st.supportMultiplier.toFixed(2)}×</strong></label>
            <input type="range" id="gn-s2-mult" min="0.50" max="1.50" step="0.02" value="${st.supportMultiplier}">
          </div>
          <div class="gn-btn-row" style="margin-top:6px;">
            <button type="button" class="gn-mini-btn" data-gn-mult="0.70">0.70× (Contract)</button>
            <button type="button" class="gn-mini-btn${Math.abs(st.supportMultiplier - 1) < 0.02 ? " active" : ""}" data-gn-mult="1.00">1.00× (Balance)</button>
            <button type="button" class="gn-mini-btn" data-gn-mult="1.30">1.30× (Expand)</button>
          </div>
        </div>
      `;
    }
    if (idx === 2) {
      return `
        <div class="gn-stage-controls">
          <div class="gn-sc-title mono">STAGE 03 · ISOLATE NUCLEAR BURNING SHELL</div>
          <div class="gn-btn-row">
            <button type="button" class="gn-mini-btn${st.selectedLayerId === null ? " active" : ""}" data-gn-layer="all">All</button>
            ${GR.BURNING_LAYERS.map(
              (l) => `<button type="button" class="gn-mini-btn${st.selectedLayerId === l.id ? " active" : ""}" data-gn-layer="${l.id}">${l.id}</button>`
            ).join("")}
          </div>
        </div>
      `;
    }
    if (idx === 3) {
      return `
        <div class="gn-stage-controls">
          <div class="gn-sc-title mono">STAGE 04 · ELECTRON FRACTION Yₑ → M_Ch</div>
          <div class="gn-slider-row">
            <label><span>Yₑ (e⁻ per nucleon)</span><strong class="mono">${st.electronFractionYe.toFixed(3)} → ${(5.83 * st.electronFractionYe * st.electronFractionYe).toFixed(2)} M☉</strong></label>
            <input type="range" id="gn-s4-ye" min="0.32" max="0.50" step="0.005" value="${st.electronFractionYe}">
          </div>
        </div>
      `;
    }
    if (idx === 4) {
      return `
        <div class="gn-stage-controls">
          <div class="gn-sc-title mono">STAGE 05 · FREE-FALL DENSITY SCALING</div>
          <div class="gn-btn-row">
            <button type="button" class="gn-mini-btn${st.coreDensityScale === 1 ? " active" : ""}" data-gn-rho="1">1× ρ</button>
            <button type="button" class="gn-mini-btn${st.coreDensityScale === 4 ? " active" : ""}" data-gn-rho="4">4× ρ (÷2 t_ff)</button>
            <button type="button" class="gn-mini-btn${st.coreDensityScale === 100 ? " active" : ""}" data-gn-rho="100">100× ρ (÷10 t_ff)</button>
          </div>
        </div>
      `;
    }
    if (idx === 5) {
      return `
        <div class="gn-stage-controls">
          <div class="gn-sc-title mono">STAGE 06 · SELECT PHYSICAL OUTCOME</div>
          <div class="gn-btn-row">
            ${Object.values(GS.STAGE6_SCENARIOS)
              .map((sc) => `<button type="button" class="gn-mini-btn${st.scenario === sc.id ? " active" : ""}" data-gn-sc="${sc.id}">${esc(sc.shortLabel)}</button>`)
              .join("")}
          </div>
        </div>
      `;
    }
    if (idx === 6) {
      return `
        <div class="gn-stage-controls">
          <div class="gn-sc-title mono">STAGE 07 · HORIZON &amp; LIGHT-CONE OPTIONS</div>
          <div class="gn-btn-row">
            <button type="button" class="gn-mini-btn cyan${st.showLightCones ? " active" : ""}" id="gn-toggle-lc">Light-Cone Diagram</button>
            <button type="button" class="gn-mini-btn${st.showStage7Disk ? " active" : ""}" id="gn-toggle-s7disk">Optional Disk</button>
          </div>
        </div>
      `;
    }
    // Stage 08
    return `
      <div class="gn-stage-controls">
        <div class="gn-sc-title mono">STAGE 08 · AFTERMATH &amp; QUIET BLACK HOLE</div>
        <div class="gn-btn-row" style="margin-bottom:6px;">
          <button type="button" class="gn-mini-btn${st.aftermathPhase === "immediate" ? " active" : ""}" data-gn-phase="immediate">Immediately After</button>
          <button type="button" class="gn-mini-btn${st.aftermathPhase === "later" ? " active" : ""}" data-gn-phase="later">Later Evolution</button>
        </div>
        <div class="gn-btn-row">
          <button type="button" class="gn-mini-btn cyan${st.quietBlackHole ? " active" : ""}" id="gn-quiet-bh">QUIET BLACK HOLE</button>
          <button type="button" class="gn-mini-btn${st.aftermathDisk && !st.quietBlackHole ? " active" : ""}" id="gn-after-disk">Disk</button>
          <button type="button" class="gn-mini-btn${st.aftermathJets && !st.quietBlackHole ? " active" : ""}" id="gn-after-jets">Jets</button>
        </div>
      </div>
    `;
  }

  function updateInspectorUI() {
    const stage = GS.STAGES[st.stageIndex];
    const insp = document.getElementById("gn-inspector");
    if (!insp || !stage) return;

    insp.classList.toggle("gn-collapsed", st.inspectorCollapsed);

    // Timescale & Scale-Change Pill
    const tsEl = document.getElementById("gn-timescale-val");
    const scEl = document.getElementById("gn-timescale-scale");
    const animDurEl = document.getElementById("gn-anim-dur");
    if (tsEl) tsEl.textContent = stage.astrophysicalTimescale;
    if (scEl) scEl.textContent = stage.scaleNote;
    if (animDurEl) {
      const dur = getStageDuration(st.stageIndex);
      animDurEl.textContent = `ANIM ${(st.stageProgress * dur).toFixed(0)}s / ${dur}s (${st.speed}×)`;
    }

    // Opening question banner visible cleanly during Stage 01 intro
    const qBanner = document.getElementById("gn-question-banner");
    if (qBanner) qBanner.hidden = !(st.stageIndex === 0 && st.stageProgress < 0.72);

    // Stage 07 Light-Cone floating card
    const lcCard = document.getElementById("gn-lightcone-card");
    if (lcCard) {
      lcCard.hidden = !(st.stageIndex === 6 && st.showLightCones);
      if (!lcCard.hidden) {
        GC?.drawPainleveLightCones(document.getElementById("gn-lightcone-canvas"), st.pgProbeQ);
      }
    }

    // Stage 08 Split-Screen HUD
    const splitHud = document.getElementById("gn-split-hud");
    if (splitHud) {
      splitHud.hidden = st.stageIndex !== 7;
      const sl = document.getElementById("gn-split-slider");
      if (sl && document.activeElement !== sl) sl.value = String(Math.round(st.splitPos * 100));
    }

    // Inspector content
    const badgesHtml = (stage.modelClasses || [])
      .map((mc) => `<span class="gn-model-badge ${mc.id.toLowerCase()} mono" title="${esc(mc.desc)}">${esc(mc.label)}</span>`)
      .join("");

    const readoutsHtml = computeStageReadouts(st.stageIndex)
      .map(([k, v]) => `<div class="gn-ro"><span>${esc(k)}</span><strong class="mono">${esc(v)}</strong></div>`)
      .join("");

    const bodyEl = document.getElementById("gn-inspector-body");
    if (bodyEl) {
      bodyEl.innerHTML = `
        <div class="gn-badges">${badgesHtml}</div>
        <div class="gn-insp-process">${esc(stage.process)}</div>
        <p class="gn-insp-summary">${esc(stage.summary)}</p>
        <div class="gn-eq-strip mono">${esc(stage.equationLabel)}</div>
        <div class="gn-readouts">${readoutsHtml}</div>
        ${renderStageSpecificControls(st.stageIndex)}
        <div class="gn-transition-note">${esc(stage.transitionHint)}</div>
        <details class="gn-details">
          <summary class="mono">Q&amp;A · ${esc(stage.teachingQ)} &#9662;</summary>
          <p>${esc(stage.teachingA)}</p>
        </details>
        <details class="gn-details">
          <summary class="mono">MODEL ASSUMPTIONS &amp; LIMITATIONS &#9662;</summary>
          <p>${esc(stage.limitations)}</p>
        </details>
      `;

      // Wire newly rendered contextual buttons
      bodyEl.querySelectorAll("[data-gn-cd]").forEach((b) => {
        b.addEventListener("click", () => { st.cloudDensityFactor = Number(b.dataset.gnCd); updateInspectorUI(); });
      });
      bodyEl.querySelector("#gn-toggle-density")?.addEventListener("click", () => {
        st.showDensityRings = !st.showDensityRings;
        updateInspectorUI();
      });
      bodyEl.querySelector("#gn-s2-mult")?.addEventListener("input", (e) => {
        st.supportMultiplier = Number(e.target.value);
        updateInspectorUI();
      });
      bodyEl.querySelectorAll("[data-gn-mult]").forEach((b) => {
        b.addEventListener("click", () => { st.supportMultiplier = Number(b.dataset.gnMult); updateInspectorUI(); });
      });
      bodyEl.querySelectorAll("[data-gn-layer]").forEach((b) => {
        b.addEventListener("click", () => {
          st.selectedLayerId = b.dataset.gnLayer === "all" ? null : b.dataset.gnLayer;
          updateInspectorUI();
        });
      });
      bodyEl.querySelector("#gn-s4-ye")?.addEventListener("input", (e) => {
        st.electronFractionYe = Number(e.target.value);
        updateInspectorUI();
      });
      bodyEl.querySelectorAll("[data-gn-rho]").forEach((b) => {
        b.addEventListener("click", () => { st.coreDensityScale = Number(b.dataset.gnRho); updateInspectorUI(); });
      });
      bodyEl.querySelectorAll("[data-gn-sc]").forEach((b) => {
        b.addEventListener("click", () => { setScenario(b.dataset.gnSc); });
      });
      bodyEl.querySelector("#gn-toggle-lc")?.addEventListener("click", () => {
        st.showLightCones = !st.showLightCones;
        updateInspectorUI();
      });
      bodyEl.querySelector("#gn-toggle-s7disk")?.addEventListener("click", () => {
        st.showStage7Disk = !st.showStage7Disk;
        updateInspectorUI();
      });
      bodyEl.querySelectorAll("[data-gn-phase]").forEach((b) => {
        b.addEventListener("click", () => { st.aftermathPhase = b.dataset.gnPhase; updateInspectorUI(); });
      });
      bodyEl.querySelector("#gn-quiet-bh")?.addEventListener("click", () => {
        st.quietBlackHole = !st.quietBlackHole;
        updateInspectorUI();
      });
      bodyEl.querySelector("#gn-after-disk")?.addEventListener("click", () => {
        st.quietBlackHole = false;
        st.aftermathDisk = !st.aftermathDisk;
        updateInspectorUI();
      });
      bodyEl.querySelector("#gn-after-jets")?.addEventListener("click", () => {
        st.quietBlackHole = false;
        st.aftermathJets = !st.aftermathJets;
        updateInspectorUI();
      });
    }

    const headTag = document.getElementById("gn-insp-stage-tag");
    const headTitle = document.getElementById("gn-insp-title");
    if (headTag) headTag.textContent = `STAGE ${stage.num} / 08 · ${st.mode === "guided" ? "GUIDED JOURNEY" : "MANUAL EXPLORATION"}`;
    if (headTitle) headTitle.textContent = stage.title;

    syncDockUI();
  }

  function syncDockUI() {
    document.querySelectorAll("[data-gn-stage]").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.gnStage) === st.stageIndex);
    });
    const playBtn = document.getElementById("gn-play");
    if (playBtn) playBtn.textContent = st.playing ? "Pause" : "Play";

    const modeBtn = document.getElementById("gn-mode-btn");
    if (modeBtn) {
      modeBtn.textContent = st.mode === "guided" ? "Guided" : "Manual";
      modeBtn.classList.toggle("active", st.mode === "guided");
    }

    const durBtn = document.getElementById("gn-tour-dur");
    if (durBtn) durBtn.textContent = st.tourProfile === "quick" ? "2.5m Tour" : "7m Tour";

    const spdBtn = document.getElementById("gn-speed-btn");
    if (spdBtn) spdBtn.textContent = `${st.speed}×`;

    const scrub = document.getElementById("gn-timeline");
    if (scrub && document.activeElement !== scrub) {
      const globalFrac = (st.stageIndex + st.stageProgress) / GS.STAGES.length;
      scrub.value = String(Math.round(globalFrac * 1000));
    }

    const bindActive = (id, flag) => {
      const el = document.getElementById(id);
      if (el) {
        el.classList.toggle("active", Boolean(flag));
        el.setAttribute("aria-pressed", String(Boolean(flag)));
      }
    };
    bindActive("gn-tog-cutaway", st.showCutaway);
    bindActive("gn-tog-vectors", st.showVectors);
    bindActive("gn-tog-particles", st.showParticles);
    bindActive("gn-tog-labels", st.showAnnotations);
  }

  // =========================================================================
  // 3. PUBLIC CONTROL ACTIONS (Deterministic Seek & State Setters)
  // =========================================================================
  function goToGenesisStage(idx, resetProgress = true) {
    const clamped = Math.max(0, Math.min(GS.STAGES.length - 1, Number(idx) || 0));
    st.stageIndex = clamped;
    if (resetProgress) st.stageProgress = 0.0;
    updateInspectorUI();
  }

  function scrubGlobalTimeline(norm01) {
    const clamped = Math.max(0, Math.min(0.9999, Number(norm01) || 0));
    const scaled = clamped * GS.STAGES.length;
    const idx = Math.min(GS.STAGES.length - 1, Math.floor(scaled));
    const prog = scaled - idx;
    const stageChanged = idx !== st.stageIndex;
    st.stageIndex = idx;
    st.stageProgress = prog;
    if (stageChanged) updateInspectorUI();
    else {
      const animDurEl = document.getElementById("gn-anim-dur");
      if (animDurEl) {
        const dur = getStageDuration(st.stageIndex);
        animDurEl.textContent = `ANIM ${(st.stageProgress * dur).toFixed(0)}s / ${dur}s (${st.speed}×)`;
      }
    }
  }

  function setScenario(scenarioId) {
    if (!GS.STAGE6_SCENARIOS[scenarioId]) return;
    st.scenario = scenarioId;
    const sc = GS.STAGE6_SCENARIOS[scenarioId];
    st.aftermathInitialMassSolar = sc.progenitorMassSolar;
    st.aftermathFinalMassSolar = sc.remnantMassSolar;
    updateInspectorUI();
  }

  function setSupportMultiplier(val) {
    st.supportMultiplier = Math.max(0.5, Math.min(1.5, Number(val) || 1.0));
    if (st.active && st.stageIndex === 1) updateInspectorUI();
  }

  function setElectronFractionYe(val) {
    st.electronFractionYe = Math.max(0.30, Math.min(0.50, Number(val) || 0.464));
    if (st.active && st.stageIndex === 3) updateInspectorUI();
  }

  function setAftermathMasses(mInit, mFinal) {
    st.aftermathInitialMassSolar = Math.max(3, Number(mInit) || 25);
    st.aftermathFinalMassSolar = Math.max(1.2, Math.min(st.aftermathInitialMassSolar, Number(mFinal) || 12.5));
    if (st.active && st.stageIndex === 7) updateInspectorUI();
  }

  function resetCamera() {
    st.camYaw = 0.22;
    st.camPitch = 0.14;
    st.camZoom = 1.0;
  }

  // =========================================================================
  // 4. DOM WIRING & FRAME TICK (Called from app.js — zero extra rAF loops!)
  // =========================================================================
  function initGenesis() {
    if (initialized) return;
    initialized = true;
    canvasEl = document.getElementById("genesis-canvas");

    // 3D Orbit Camera Drag + Zoom on #genesis-canvas
    if (canvasEl) {
      canvasEl.addEventListener("pointerdown", (e) => {
        if (!st.active) return;
        st.dragging = true;
        st.lastPtrX = e.clientX;
        st.lastPtrY = e.clientY;
        canvasEl.setPointerCapture?.(e.pointerId);
      });
      canvasEl.addEventListener("pointermove", (e) => {
        if (!st.active || !st.dragging) return;
        const dx = e.clientX - st.lastPtrX;
        const dy = e.clientY - st.lastPtrY;
        st.lastPtrX = e.clientX;
        st.lastPtrY = e.clientY;
        st.camYaw += dx * 0.008;
        st.camPitch = Math.max(-0.95, Math.min(0.95, st.camPitch + dy * 0.006));
      });
      canvasEl.addEventListener("pointerup", () => { st.dragging = false; });
      canvasEl.addEventListener("wheel", (e) => {
        if (!st.active) return;
        e.preventDefault();
        st.camZoom = Math.max(0.65, Math.min(2.1, st.camZoom * (e.deltaY > 0 ? 0.93 : 1.07)));
      }, { passive: false });
    }

    // Inspector Collapse Toggle
    document.getElementById("gn-insp-toggle")?.addEventListener("click", (e) => {
      st.inspectorCollapsed = !st.inspectorCollapsed;
      e.target.textContent = st.inspectorCollapsed ? "Expand" : "Hide";
      updateInspectorUI();
    });

    // Stage 07 Light-Cone Probe Slider
    document.getElementById("gn-lc-probe")?.addEventListener("input", (e) => {
      st.pgProbeQ = Number(e.target.value);
      const lbl = document.getElementById("gn-lc-probe-val");
      if (lbl) lbl.textContent = `${st.pgProbeQ.toFixed(2)} Rₛ`;
      GC?.drawPainleveLightCones(document.getElementById("gn-lightcone-canvas"), st.pgProbeQ);
    });

    // Stage 08 Split Slider
    document.getElementById("gn-split-slider")?.addEventListener("input", (e) => {
      st.splitPos = Math.max(0.08, Math.min(0.92, Number(e.target.value) / 100));
    });

    // Bottom Dock Controls
    document.querySelectorAll("[data-gn-stage]").forEach((btn) => {
      btn.addEventListener("click", () => {
        st.mode = "manual";
        goToGenesisStage(Number(btn.dataset.gnStage), true);
      });
    });

    document.getElementById("gn-play")?.addEventListener("click", () => {
      st.playing = !st.playing;
      syncDockUI();
    });
    document.getElementById("gn-prev")?.addEventListener("click", () => goToGenesisStage(st.stageIndex - 1, true));
    document.getElementById("gn-next")?.addEventListener("click", () => goToGenesisStage(st.stageIndex + 1, true));
    document.getElementById("gn-replay-stage")?.addEventListener("click", () => {
      st.stageProgress = 0.0;
      st.playing = true;
      updateInspectorUI();
    });
    document.getElementById("gn-restart-all")?.addEventListener("click", () => {
      st.stageIndex = 0;
      st.stageProgress = 0.0;
      st.playing = true;
      updateInspectorUI();
    });

    document.getElementById("gn-mode-btn")?.addEventListener("click", () => {
      st.mode = st.mode === "guided" ? "manual" : "guided";
      updateInspectorUI();
    });
    document.getElementById("gn-tour-dur")?.addEventListener("click", () => {
      st.tourProfile = st.tourProfile === "quick" ? "detailed" : "quick";
      updateInspectorUI();
    });
    document.getElementById("gn-speed-btn")?.addEventListener("click", () => {
      const idx = GS.PLAYBACK_SPEEDS.indexOf(st.speed);
      st.speed = GS.PLAYBACK_SPEEDS[(idx + 1) % GS.PLAYBACK_SPEEDS.length];
      updateInspectorUI();
    });

    document.getElementById("gn-timeline")?.addEventListener("input", (e) => {
      scrubGlobalTimeline(Number(e.target.value) / 1000);
    });

    document.getElementById("gn-cam-reset")?.addEventListener("click", resetCamera);
    document.getElementById("gn-open-lab")?.addEventListener("click", () => {
      window.HorizonLab?.openLabDrawer(1);
    });

    const wireToggle = (id, key) => {
      document.getElementById(id)?.addEventListener("click", () => {
        st[key] = !st[key];
        syncDockUI();
      });
    };
    wireToggle("gn-tog-cutaway", "showCutaway");
    wireToggle("gn-tog-vectors", "showVectors");
    wireToggle("gn-tog-particles", "showParticles");
    wireToggle("gn-tog-labels", "showAnnotations");

    updateInspectorUI();
  }

  let lastReadoutRefresh = 0;

  function setActive(active) {
    st.active = Boolean(active);
    const stageEl = document.getElementById("genesis-stage");
    if (stageEl) stageEl.hidden = !st.active;
    if (st.active) {
      if (!initialized) initGenesis();
      updateInspectorUI();
    }
  }

  function tick(dt) {
    if (!st.active) return;
    if (st.playing) {
      const dur = getStageDuration(st.stageIndex);
      st.simTime += dt * st.speed;
      st.stageProgress += (dt * st.speed) / dur;

      if (st.stageProgress >= 1.0) {
        if (st.mode === "guided" && st.stageIndex < GS.STAGES.length - 1) {
          st.stageIndex += 1;
          st.stageProgress = 0.0;
          updateInspectorUI();
        } else {
          st.stageProgress = 1.0;
          st.playing = false;
          syncDockUI();
        }
      }
    }

    // Refresh live numerical readouts gently (~4 Hz) while animating
    const now = performance.now();
    if (st.playing && now - lastReadoutRefresh > 250) {
      lastReadoutRefresh = now;
      const scrub = document.getElementById("gn-timeline");
      if (scrub && document.activeElement !== scrub) {
        scrub.value = String(Math.round(((st.stageIndex + st.stageProgress) / GS.STAGES.length) * 1000));
      }
      const animDurEl = document.getElementById("gn-anim-dur");
      if (animDurEl) {
        const dur = getStageDuration(st.stageIndex);
        animDurEl.textContent = `ANIM ${(st.stageProgress * dur).toFixed(0)}s / ${dur}s (${st.speed}×)`;
      }
    }

    GRender.renderGenesisScene(canvasEl, st);
  }

  function getWebGLTargets(width, height, time) {
    return GRender.computeWebGLTargets(st, width, height, time);
  }

  window.GenesisController = Object.freeze({
    init: initGenesis,
    setActive,
    tick,
    getWebGLTargets,
    goToStage: goToGenesisStage,
    setScenario,
    setSupportMultiplier,
    setElectronFractionYe,
    setAftermathMasses,
    setQuietBlackHole: (flag) => { st.quietBlackHole = Boolean(flag); updateInspectorUI(); },
    setShowLightCones: (flag) => { st.showLightCones = Boolean(flag); updateInspectorUI(); },
    getState: () => ({ ...st }),
  });
})();
