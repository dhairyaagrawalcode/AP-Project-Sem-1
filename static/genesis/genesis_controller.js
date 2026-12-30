/**
 * ============================================================================
 * EVENT HORIZON — CHAPTER 01: GENESIS
 * 8-Stage Simulation State, Timeline, Camera & Clean UI Controller
 * (`static/genesis/genesis_controller.js`)
 * ============================================================================
 */

(() => {
  "use strict";

  const GP = window.GenesisPhysics;
  const GR = window.GenesisResearch;
  const GS = window.GenesisStages;
  const GRender = window.GenesisRenderer;

  if (!GP || !GR || !GS || !GRender) {
    console.error("Genesis modules missing before genesis_controller.js.");
    return;
  }

  const SPEED_CYCLE = [0.5, 1, 2, 4];

  const st = {
    active: false,
    mode: "guided",
    tourProfile: "quick",
    playing: true,
    speed: 1.0,
    stageIndex: 0, // 0..7
    stageProgress: 0.0, // 0.0 .. 1.0 within current stage
    simTime: 0.0,

    // Interactive 3D Camera
    camYaw: 0.22,
    camPitch: 0.14,
    camZoom: 1.0,
    dragging: false,
    draggingSplit: false,
    lastPtrX: 0,
    lastPtrY: 0,

    // Visual Toggles
    showAnnotations: true,
    showVectors: true,
    showParticles: true,
    showCutaway: true,
    showDensityRings: false,
    inspectorCollapsed: true,

    // Stage-Specific State (also driven by Physics Lab drawer)
    cloudDensityFactor: 1.0,
    supportMultiplier: 1.0,
    selectedLayerId: null,
    electronFractionYe: 0.464,
    coreDensityScale: 1.0,
    scenario: "fallback_bh",
    showStage7Disk: true,
    showLightCones: false,
    pgProbeQ: 1.0,
    splitPos: 0.50,
    aftermathPhase: "later",
    quietBlackHole: false,
    aftermathDisk: true,
    aftermathJets: false,
    aftermathInitialMassSolar: 25.0,
    aftermathFinalMassSolar: 16.25,
  };

  let initialized = false;
  let canvasEl = null;

  function getStageDuration(idx) {
    const prof = GS.TOUR_PROFILES[st.tourProfile] || GS.TOUR_PROFILES.quick;
    return prof.stageDurations[idx] || 18;
  }

  function syncSplitSlider() {
    const sl = document.getElementById("gn-split-slider");
    if (sl && document.activeElement !== sl) {
      sl.value = String(Math.round(st.splitPos * 100));
    }
  }

  function updateTimescalePill() {
    const stage = GS.STAGES[st.stageIndex];
    if (!stage) return;
    const tsEl = document.getElementById("gn-timescale-val");
    const scEl = document.getElementById("gn-timescale-scale");
    const animDurEl = document.getElementById("gn-anim-dur");
    if (tsEl) tsEl.textContent = stage.astrophysicalTimescale;
    if (scEl) scEl.textContent = stage.scaleNote;
    if (animDurEl) {
      const dur = getStageDuration(st.stageIndex);
      animDurEl.textContent = `ANIM ${(st.stageProgress * dur).toFixed(0)}s / ${dur}s (${st.speed}×)`;
    }
  }

  function updateStageUI() {
    updateTimescalePill();

    // Stage 08 Split-Screen HUD
    const splitHud = document.getElementById("gn-split-hud");
    if (splitHud) {
      splitHud.hidden = st.stageIndex !== 7;
      syncSplitSlider();
    }
    if (canvasEl && st.stageIndex !== 7) {
      canvasEl.classList.remove("gn-split-cursor");
    }

    syncDockUI();
  }

  function syncDockUI() {
    document.querySelectorAll("[data-gn-stage]").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.gnStage) === st.stageIndex);
    });
    const playBtn = document.getElementById("gn-play");
    if (playBtn) playBtn.textContent = st.playing ? "Pause" : "Play";

    const spdBtn = document.getElementById("gn-speed-btn");
    if (spdBtn) spdBtn.textContent = `${st.speed}×`;

    const scrub = document.getElementById("gn-timeline");
    if (scrub && document.activeElement !== scrub) {
      const globalFrac = (st.stageIndex + st.stageProgress) / GS.STAGES.length;
      scrub.value = String(Math.round(globalFrac * 1000));
    }

    const lblBtn = document.getElementById("gn-tog-labels");
    if (lblBtn) {
      lblBtn.classList.toggle("active", Boolean(st.showAnnotations));
      lblBtn.setAttribute("aria-pressed", String(Boolean(st.showAnnotations)));
    }
  }

  // =========================================================================
  // PUBLIC CONTROL ACTIONS
  // =========================================================================
  function goToGenesisStage(idx, resetProgress = true) {
    const clamped = Math.max(0, Math.min(GS.STAGES.length - 1, Number(idx) || 0));
    st.stageIndex = clamped;
    if (resetProgress) st.stageProgress = 0.0;
    updateStageUI();
  }

  function scrubGlobalTimeline(norm01) {
    const clamped = Math.max(0, Math.min(0.9999, Number(norm01) || 0));
    const scaled = clamped * GS.STAGES.length;
    const idx = Math.min(GS.STAGES.length - 1, Math.floor(scaled));
    const prog = scaled - idx;
    const stageChanged = idx !== st.stageIndex;
    st.stageIndex = idx;
    st.stageProgress = prog;
    if (stageChanged) updateStageUI();
    else updateTimescalePill();
  }

  function setScenario(scenarioId) {
    if (!GS.STAGE6_SCENARIOS[scenarioId]) return;
    st.scenario = scenarioId;
    const sc = GS.STAGE6_SCENARIOS[scenarioId];
    st.aftermathInitialMassSolar = sc.progenitorMassSolar;
    st.aftermathFinalMassSolar = sc.remnantMassSolar;
    updateStageUI();
  }

  function setSupportMultiplier(val) {
    st.supportMultiplier = Math.max(0.5, Math.min(1.5, Number(val) || 1.0));
  }

  function setElectronFractionYe(val) {
    st.electronFractionYe = Math.max(0.30, Math.min(0.50, Number(val) || 0.464));
  }

  function setAftermathMasses(mInit, mFinal) {
    st.aftermathInitialMassSolar = Math.max(3, Number(mInit) || 25);
    st.aftermathFinalMassSolar = Math.max(1.2, Math.min(st.aftermathInitialMassSolar, Number(mFinal) || 16.25));
  }

  function resetCamera() {
    st.camYaw = 0.22;
    st.camPitch = 0.14;
    st.camZoom = 1.0;
  }

  function restartJourney() {
    resetCamera();
    st.stageIndex = 0;
    st.stageProgress = 0.0;
    st.playing = true;
    updateStageUI();
  }

  // =========================================================================
  // DOM WIRING & FRAME TICK
  // =========================================================================
  function initGenesis() {
    if (initialized) return;
    initialized = true;
    canvasEl = document.getElementById("genesis-canvas");

    if (canvasEl) {
      canvasEl.addEventListener("pointerdown", (e) => {
        if (!st.active) return;
        const rect = canvasEl.getBoundingClientRect();
        const x = e.clientX - rect.left;
        if (st.stageIndex === 7) {
          st.draggingSplit = true;
          st.splitPos = Math.max(0.08, Math.min(0.92, x / Math.max(1, rect.width)));
          syncSplitSlider();
          canvasEl.setPointerCapture?.(e.pointerId);
          return;
        }
        st.dragging = true;
        st.lastPtrX = e.clientX;
        st.lastPtrY = e.clientY;
        canvasEl.setPointerCapture?.(e.pointerId);
      });

      canvasEl.addEventListener("pointermove", (e) => {
        if (!st.active) return;
        const rect = canvasEl.getBoundingClientRect();
        const x = e.clientX - rect.left;

        if (st.stageIndex === 7) {
          canvasEl.classList.add("gn-split-cursor");
          if (st.draggingSplit) {
            st.splitPos = Math.max(0.08, Math.min(0.92, x / Math.max(1, rect.width)));
            syncSplitSlider();
          }
          return;
        }

        if (!st.dragging) return;
        const dx = e.clientX - st.lastPtrX;
        const dy = e.clientY - st.lastPtrY;
        st.lastPtrX = e.clientX;
        st.lastPtrY = e.clientY;
        st.camYaw += dx * 0.008;
        st.camPitch = Math.max(-0.95, Math.min(0.95, st.camPitch + dy * 0.006));
      });

      const endDrag = () => {
        st.dragging = false;
        st.draggingSplit = false;
      };
      canvasEl.addEventListener("pointerup", endDrag);
      canvasEl.addEventListener("pointercancel", endDrag);

      canvasEl.addEventListener("wheel", (e) => {
        if (!st.active || st.stageIndex === 7) return;
        e.preventDefault();
        st.camZoom = Math.max(0.65, Math.min(2.1, st.camZoom * (e.deltaY > 0 ? 0.93 : 1.07)));
      }, { passive: false });
    }

    // Stage 08 Split Slider + Quick Before / 50-50 / After Buttons
    document.getElementById("gn-split-slider")?.addEventListener("input", (e) => {
      st.splitPos = Math.max(0.08, Math.min(0.92, Number(e.target.value) / 100));
    });
    document.querySelectorAll("[data-gn-split]").forEach((btn) => {
      btn.addEventListener("click", () => {
        st.splitPos = Math.max(0.08, Math.min(0.92, Number(btn.dataset.gnSplit) / 100));
        syncSplitSlider();
      });
    });

    // Bottom Dock Controls
    document.querySelectorAll("[data-gn-stage]").forEach((btn) => {
      btn.addEventListener("click", () => {
        goToGenesisStage(Number(btn.dataset.gnStage), true);
      });
    });

    document.getElementById("gn-play")?.addEventListener("click", () => {
      st.playing = !st.playing;
      syncDockUI();
    });
    document.getElementById("gn-prev")?.addEventListener("click", () => goToGenesisStage(st.stageIndex - 1, true));
    document.getElementById("gn-next")?.addEventListener("click", () => goToGenesisStage(st.stageIndex + 1, true));
    document.getElementById("gn-restart-all")?.addEventListener("click", restartJourney);
    document.getElementById("gn-speed-btn")?.addEventListener("click", () => {
      const idx = SPEED_CYCLE.indexOf(st.speed);
      st.speed = SPEED_CYCLE[(idx + 1) % SPEED_CYCLE.length];
      updateTimescalePill();
      syncDockUI();
    });
    document.getElementById("gn-timeline")?.addEventListener("input", (e) => {
      scrubGlobalTimeline(Number(e.target.value) / 1000);
    });
    document.getElementById("gn-tog-labels")?.addEventListener("click", () => {
      st.showAnnotations = !st.showAnnotations;
      syncDockUI();
    });

    updateStageUI();
  }

  let lastReadoutRefresh = 0;

  function setActive(active) {
    st.active = Boolean(active);
    const stageEl = document.getElementById("genesis-stage");
    if (stageEl) stageEl.hidden = !st.active;
    if (st.active) {
      if (!initialized) initGenesis();
      updateStageUI();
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
          updateStageUI();
        } else {
          st.stageProgress = 1.0;
          st.playing = false;
          syncDockUI();
        }
      }
    }

    const now = performance.now();
    if (st.playing && now - lastReadoutRefresh > 250) {
      lastReadoutRefresh = now;
      const scrub = document.getElementById("gn-timeline");
      if (scrub && document.activeElement !== scrub) {
        scrub.value = String(Math.round(((st.stageIndex + st.stageProgress) / GS.STAGES.length) * 1000));
      }
      updateTimescalePill();
    }

    GRender.renderGenesisScene(canvasEl, st);
  }

  function getWebGLTargets(width, height, time) {
    return GRender.computeWebGLTargets(st, width, height, time);
  }

  window.GenesisController = Object.freeze({
    init: initGenesis,
    setActive,
    restart: restartJourney,
    tick,
    getWebGLTargets,
    goToStage: goToGenesisStage,
    setScenario,
    setSupportMultiplier,
    setElectronFractionYe,
    setAftermathMasses,
    setQuietBlackHole: (flag) => { st.quietBlackHole = Boolean(flag); },
    setShowLightCones: (flag) => { st.showLightCones = Boolean(flag); },
    getState: () => ({ ...st }),
  });
})();
