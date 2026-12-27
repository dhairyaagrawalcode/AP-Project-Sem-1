/**
 * EVENT HORIZON — Earth vs. Black Hole
 * Unified Real-Time 3D WebGL + Transparent Canvas 2D Physics HUD Engine
 * Centralized 6-Chapter Architecture · Smooth Page-Open & Chapter Transitions
 * Full-Screen Monochrome Physics & Research Dossier
 */

(() => {
  "use strict";

  const HP = window.HorizonPhysics;
  const G = HP ? HP.G : 6.67430e-11;
  const C = HP ? HP.C : 299792458.0;
  const M_SUN = HP ? HP.M_SUN : 1.98847e30;
  const G_EARTH_STD = HP ? HP.G_EARTH_STD : 9.81;

  function formatMass(m) {
    if (m >= 1e9) return `${(m / 1e9).toFixed(2)}×10⁹`;
    if (m >= 1e6) return `${(m / 1e6).toFixed(3)}×10⁶`;
    if (Math.abs(m - Math.round(m)) < 0.005) return `${Math.round(m)}`;
    return Number(m.toFixed(2)).toString();
  }

  function calcRsKm(massSolar) {
    return HP ? HP.schwarzschildRadiusFromSolar(massSolar) / 1000 : (2 * G * massSolar * M_SUN) / (C * C) / 1000;
  }

  function formatPhysicalDist(distKm) {
    const AU_KM = 149597870.7;
    if (distKm >= 1e9) return `${(distKm / 1e9).toFixed(2)}B km (${(distKm / AU_KM).toFixed(1)} AU)`;
    if (distKm >= 1e6) return `${(distKm / 1e6).toFixed(1)}M km (${(distKm / AU_KM).toFixed(2)} AU)`;
    return `${Math.round(distKm).toLocaleString()} km`;
  }

  function formatHero(val, suffix = "") {
    if (!Number.isFinite(val)) return "—";
    const abs = Math.abs(val);
    if (abs >= 1e12) return `${(val / 1e12).toFixed(1)} Trillion${suffix}`;
    if (abs >= 1e9) return `${(val / 1e9).toFixed(1)} Billion${suffix}`;
    if (abs >= 1e6) return `${(val / 1e6).toFixed(1)} Million${suffix}`;
    if (abs >= 1e3) return `${Math.round(val).toLocaleString()}${suffix}`;
    if (abs >= 0.1) return `${val.toFixed(1)}${suffix}`;
    return `${val.toExponential(1)}${suffix}`;
  }

  function formatCompact(val, unit = "") {
    if (!Number.isFinite(val)) return "—";
    const abs = Math.abs(val);
    if (abs >= 1e12) return `${(val / 1e12).toFixed(2)}T${unit}`;
    if (abs >= 1e9) return `${(val / 1e9).toFixed(2)}B${unit}`;
    if (abs >= 1e6) return `${(val / 1e6).toFixed(2)}M${unit}`;
    if (abs >= 1e3) return `${val.toLocaleString(undefined, { maximumFractionDigits: 1 })}${unit}`;
    if (abs >= 0.01) return `${val.toFixed(2)}${unit}`;
    return `${val.toExponential(2)}${unit}`;
  }

  function easeOutCubic(x) {
    const t = Math.max(0, Math.min(1, x));
    return 1 - Math.pow(1 - t, 3);
  }

  function escapeHtml(str) {
    return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function highlightPythonLine(line) {
    const escaped = escapeHtml(line);
    const hashIdx = escaped.indexOf("#");
    const codePart = hashIdx >= 0 ? escaped.slice(0, hashIdx) : escaped;
    const cmtPart = hashIdx >= 0 ? `<span class="tok-cmt">${escaped.slice(hashIdx)}</span>` : "";
    const tokenRe = /('[^']*?'|"[^"]*?"|\b(?:def|return|if|else|elif|raise|import|from|as|for|in|not|and|or|True|False|None|float|int|str|bool)\b|\b\d+(?:\.\d+)?(?:[eE][+-]?\d+)?\b)/g;
    let out = codePart.replace(tokenRe, (m) => {
      if (m.startsWith('"') || m.startsWith("'")) return `<span class="tok-str">${m}</span>`;
      if (/^\d/.test(m)) return `<span class="tok-num">${m}</span>`;
      return `<span class="tok-kw">${m}</span>`;
    });
    out = out.replace(/(<span class="tok-kw">def<\/span>\s+)([a-zA-Z_]\w*)/g, '$1<span class="tok-fn">$2</span>');
    return out + cmtPart;
  }

  function renderHighlightedPython(source) {
    let inDoc = false;
    return source
      .split("\n")
      .map((line, idx) => {
        const tripleCount = (line.match(/"""/g) || []).length;
        let html;
        if (inDoc) {
          html = `<span class="tok-str">${escapeHtml(line)}</span>`;
          if (tripleCount % 2 === 1) inDoc = false;
        } else if (tripleCount === 1) {
          html = `<span class="tok-str">${escapeHtml(line)}</span>`;
          inDoc = true;
        } else if (tripleCount >= 2) {
          html = `<span class="tok-str">${escapeHtml(line)}</span>`;
        } else {
          html = highlightPythonLine(line);
        }
        return `<span class="code-line"><span class="code-ln">${idx + 1}</span><span class="code-src">${html}</span></span>`;
      })
      .join("\n");
  }

  function formatSciHtml(val, unit = "", decimals = 2) {
    if (!Number.isFinite(val)) return "&mdash;";
    if (val === 0) return `0${unit}`;
    const abs = Math.abs(val);
    const exp = Math.floor(Math.log10(abs));
    const mant = val / Math.pow(10, exp);
    const expStr = exp < 0 ? `&minus;${Math.abs(exp)}` : `${exp}`;
    return `${mant.toFixed(decimals)} &times; 10<sup>${expStr}</sup>${unit}`;
  }

  function formatDossierGHtml(val, unit = " g") {
    if (!Number.isFinite(val)) return "&mdash;";
    const abs = Math.abs(val);
    if (abs >= 1e12 || abs < 0.01) return formatSciHtml(val, unit, 2);
    if (abs >= 1e9) return `${(val / 1e9).toFixed(2)} &times; 10<sup>9</sup>${unit}`;
    if (abs >= 1e6) return `${(val / 1e6).toFixed(2)} &times; 10<sup>6</sup>${unit}`;
    if (abs >= 1e3) return `${val.toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}${unit}`;
    return `${val.toFixed(2)}${unit}`;
  }

  function calcRowsHtml(rows) {
    return rows
      .map((row) => {
        if (row.length === 3) {
          const [label, expr, val] = row;
          return (
            `<div class="doc-kv-row doc-kv-row-3">` +
            `<span class="doc-kv-label">${label}</span>` +
            `<span class="doc-kv-expr mono">${expr}</span>` +
            `<span class="doc-kv-val">${val}</span>` +
            `</div>`
          );
        }
        const [label, val] = row;
        return `<div class="doc-kv-row"><span class="doc-kv-label">${label}</span><span class="doc-kv-val">${val}</span></div>`;
      })
      .join("");
  }

  // -------------------------------------------------------------------------
  // Fallback 2D Assets (only used if WebGL is unavailable)
  // -------------------------------------------------------------------------
  const assets = {
    earth: { img: new Image(), ready: false },
    schwarzschild: { img: new Image(), ready: false },
  };
  function loadAsset(slot, src) {
    slot.img.onload = () => { slot.ready = true; };
    slot.img.src = src;
  }

  // -------------------------------------------------------------------------
  // Application State
  // -------------------------------------------------------------------------
  const S6_ASTRO_PRESETS = {
    schwarzschild: { id: "schwarzschild", name: null, massSolar: null },
    jwst: { id: "jwst", name: "Sagittarius A*", massSolar: 4.297e6 },
    centaurus: { id: "centaurus", name: "Centaurus A", massSolar: 5.5e7 },
    m87: { id: "m87", name: "M87*", massSolar: 6.5e9 },
  };

  const state = {
    welcomeOpen: true,
    stage: 1,
    massSolar: 10.0, // Custom stellar slider mass (1–100 M☉), preserved across S6 supermassive switches
    s6Preset: "schwarzschild", // schwarzschild | jwst | centaurus | m87

    transition: {
      active: false,
      fromStage: 1,
      toStage: 1,
      dir: 1,
      elapsed: 0,
      duration: 0.46,
    },

    clockCurve: { q: [], rate: [] },
    rays: [],

    s1: {
      showRings: true,
      focus: null, // null | "earth" | "bh"
      hover: null, // null | "earth" | "bh"
      animMass: 10.0,
      massVel: 0.0,
      massWave: 1.0,
      massWaveAmp: 0.0,
      massWaveDir: 1,
      earthCrushed: false,
      crushShock: 0,
      bhFlares: false,
      bhJets: false,
      dragRotX: 0,
      dragRotY: 0,
      dragging: false,
      dragMoved: false,
      lastPtrX: 0,
      lastPtrY: 0,
    },

    s2: {
      launchKind: "rocket", // "rocket" (v < c) | "photon" (c)
      speedKmS: 11.2,
      launching: false,
      probes: [
        { key: "earth", height: 0, vy: 0, done: false, escaped: false, crashed: false, flash: 0, sparks: [], trajClass: "bound" },
        { key: "bh_outer", height: 0, vy: 0, done: false, escaped: false, crashed: false, flash: 0, sparks: [], trajClass: "bound" },
        { key: "bh_horizon", height: 0, vy: 0, done: false, escaped: false, crashed: false, flash: 0, sparks: [], trajClass: "unavailable_causal_boundary" },
      ],
    },

    s3: {
      q: 4.0,
      liveQ: 4.0,
      lengthM: 2.0,
      mode: "orbit",
      angle: 0.4,
      earthAngle: 0.2,
      swallowed: false,
      swallowTimer: 0,
      debris: [],
    },

    s4: {
      mode: "fixed_q",
      q: 2.0,
      rKm: 100.0,
      valid: true,
      error: "",
      clockRate: Math.sqrt(0.5),
      distantT: 0.0,
      nearbyT: 0.0,
      running: true,
      apiData: null,
      earthPulses: [],
      bhPulses: [],
      lastEarthSec: -1,
      lastBhSec: -1,
    },

    s5: {
      showDisk: true,
      showRays: true,
      showJets: false,
      showLabels: true,
      showEht: false,
      spinning: true,
      rayPulseT: 0,
    },
  };

  function getActiveModel() {
    const presetInfo = S6_ASTRO_PRESETS[state.s6Preset];
    if (state.stage === 6 && presetInfo && presetInfo.massSolar) {
      return {
        presetId: presetInfo.id,
        name: presetInfo.name,
        massSolar: presetInfo.massSolar,
        stellarMassSolar: state.massSolar,
        distRs: lastGlInfo && Number.isFinite(lastGlInfo.distRs) ? lastGlInfo.distRs : 22.5,
      };
    }
    return {
      presetId: "custom_stellar",
      name: `${formatMass(state.massSolar)} M☉ Schwarzschild`,
      massSolar: state.massSolar,
      stellarMassSolar: state.massSolar,
      distRs: lastGlInfo && Number.isFinite(lastGlInfo.distRs) ? lastGlInfo.distRs : 22.5,
    };
  }

  const STORIES = {
    1: {
      eyebrow: "CHAPTER 01 / 07 · SPATIAL SCALE",
      title: "Marble vs. Horizon",
      subtitle: () => {
        const rs = calcRsKm(state.massSolar).toFixed(2);
        return `A ${formatMass(state.massSolar)} M☉ Black Hole packs ${Math.round(state.massSolar * 333000).toLocaleString()} Earths into a ${rs} km horizon — Earth's own Schwarzschild radius is just 8.87 mm (objects shown not to mutual scale).`;
      },
    },
    2: {
      eyebrow: "CHAPTER 02 / 07 · ESCAPE & ORBITS",
      title: "Escape Barrier & Orbital Mechanics",
      subtitle: () =>
        "Radially outward light can escape from outside the horizon. At or inside the horizon no signal can reach a distant observer.",
    },
    3: {
      eyebrow: "CHAPTER 03 / 07 · TIDAL GRAVITY",
      title: "Inverse-Square Field vs. Inverse-Cube Tides",
      subtitle: () =>
        "Tidal stretching Δa = 2GML/r³ (not field strength GM/r²) pulls a body apart. Open Experiments to halve radius or compare stellar vs. supermassive black holes.",
    },
    4: {
      eyebrow: "CHAPTER 04 / 07 · GENERAL RELATIVITY",
      title: "When Two Clocks Disagree",
      subtitle: () =>
        "Stationary clocks outside Rₛ tick slower by √(1 − 1/q) relative to a distant Earth approximation, stretching light into gravitational redshift.",
    },
    5: {
      eyebrow: "CHAPTER 05 / 07 · RELATIVISTIC OPTICS",
      title: "Anatomy & Light Bending",
      subtitle: () =>
        state.s5.showEht
          ? "Event Horizon Telescope M87* ring compared with numerically integrated RK4 Schwarzschild null geodesics."
          : "Numerically integrated using RK4: photon paths bend around the 1.5 Rₛ Photon Sphere, casting a 2.598 Rₛ shadow.",
    },
    6: {
      eyebrow: "CHAPTER 06 / 07 · INTERACTIVE 3D WEBGL",
      title: "Schwarzschild, Sgr A*, Centaurus A & M87*",
      subtitle: () => {
        const m = getActiveModel();
        return `Approximate 3D Schwarzschild geodesic ray-marching (${m.name}, ${formatMass(m.massSolar)} M☉) — procedural disk, Doppler beaming & jets.`;
      },
    },
    7: {
      eyebrow: "CHAPTER 07 / 07 · BEYOND NEWTON",
      title: "Why Circular Orbits Fail Inside 3 Rₛ (ISCO)",
      subtitle: () =>
        "Compare Newtonian (k = 0) and Schwarzschild (k = 1) effective potentials at fixed angular momentum j², then apply a small radial perturbation.",
    },
  };

  // -------------------------------------------------------------------------
  // DOM References
  // -------------------------------------------------------------------------
  const canvas = document.getElementById("sim-canvas");
  const glCanvas = document.getElementById("gl-canvas");
  const stageFlash = document.getElementById("stage-flash");
  const storyPlaque = document.getElementById("story-plaque");
  const s6Hud = document.getElementById("s6-hud");
  const presenterDock = document.getElementById("presenter-dock");
  const btnFullscreen = document.getElementById("btn-fullscreen");
  const physicsModal = document.getElementById("physics-modal");
  const docScroll = document.getElementById("doc-scroll");
  const inspectPanel = document.getElementById("inspect-panel");
  const welcomeScreen = document.getElementById("welcome-screen");
  let lastGlInfo = null;
  let isClosingModal = false;
  let dossierCovered = false;
  let dossierCoverTimer = null;
  let currentDocTab = "proof";
  let supportsDisplayTransition;

  // Cached Stage 6 HUD DOM refs (avoid 8x getElementById per frame)
  const elValS6Zoom = document.getElementById("val-s6-zoom");
  const elS6HudModel = document.getElementById("s6-hud-model");
  const elS6HudDist = document.getElementById("s6-hud-dist");
  const elS6HudTide = document.getElementById("s6-hud-tide");
  const elS6HudG = document.getElementById("s6-hud-g");
  const elS6HudV = document.getElementById("s6-hud-v");
  const elS6HudTau = document.getElementById("s6-hud-tau");
  const elS6HudFps = document.getElementById("s6-hud-fps");
  const elSliderZoom = document.getElementById("slider-s6-zoom");
  const elOrbitBtn = document.getElementById("s6-orbit");
  let lastHudUpdateMs = 0;

  function canTransitionDisplay() {
    if (supportsDisplayTransition !== undefined) return supportsDisplayTransition;
    if (!window.CSS?.supports?.("transition-behavior", "allow-discrete") || !document.body) {
      return false;
    }
    const probe = document.createElement("div");
    probe.style.cssText = "transition: display 1s allow-discrete !important; display: block;";
    document.body.appendChild(probe);
    getComputedStyle(probe).display;
    probe.style.display = "none";
    supportsDisplayTransition = getComputedStyle(probe).display === "block";
    probe.remove();
    return supportsDisplayTransition;
  }

  function supportsTopLayerExit() {
    return Boolean(window.CSS?.supports?.("overlay", "auto") && canTransitionDisplay());
  }

  async function hideWelcomeScreen() {
    if (!welcomeScreen || welcomeScreen.hidden) return;
    welcomeScreen.inert = true;
    welcomeScreen.classList.remove("welcome-entered");
    if (reducedMotion) {
      welcomeScreen.removeAttribute("data-closing");
      welcomeScreen.hidden = true;
      return;
    }
    if (canTransitionDisplay()) {
      welcomeScreen.hidden = true;
    } else {
      welcomeScreen.setAttribute("data-closing", "");
    }
    const animations = welcomeScreen.getAnimations();
    if (animations.length > 0) {
      await Promise.race([
        Promise.allSettled(animations.map((a) => a.finished)),
        new Promise((r) => setTimeout(r, 850)),
      ]);
    }
    if (welcomeScreen.hasAttribute("data-closing")) {
      welcomeScreen.removeAttribute("data-closing");
      welcomeScreen.hidden = true;
    }
  }

  function showWelcomeScreen() {
    if (!welcomeScreen) return;
    welcomeScreen.removeAttribute("data-closing");
    welcomeScreen.hidden = false;
    welcomeScreen.inert = false;
    welcomeScreen.classList.remove("welcome-entered");
    void welcomeScreen.offsetWidth;
    welcomeScreen.classList.add("welcome-entered");
  }

  function enterExhibition(targetStage = 1) {
    if (!state.welcomeOpen) {
      if (targetStage && targetStage !== pendingStageTarget) setStage(targetStage);
      return;
    }
    const clamped = Math.max(1, Math.min(7, Number(targetStage) || 1));
    state.welcomeOpen = false;
    document.body.classList.remove("welcome-active", "page-entering");
    document.body.classList.remove("page-ready");
    void document.body.offsetWidth;
    document.body.classList.add("page-ready");

    hideWelcomeScreen();
    applyStageNow(clamped, true);
  }

  function returnToWelcome() {
    if (state.welcomeOpen) return;
    if (stageSwitchTimer) { clearTimeout(stageSwitchTimer); stageSwitchTimer = null; }
    if (stageRevealRaf) { cancelAnimationFrame(stageRevealRaf); stageRevealRaf = null; }
    if (stageFlash) stageFlash.classList.remove("curtain-in", "curtain-out");
    if (state.s1.focus) setStage1Focus(null);
    state.welcomeOpen = true;
    document.body.classList.remove("page-ready");
    document.body.classList.add("welcome-active");
    if (showcase3d) {
      showcase3d.setActive(false, true);
      const targets = compute3DTargetsForStage(1, performance.now() / 1000);
      showcase3d.setComposedTargets(targets, width, height, true);
    }
    s6Hud.hidden = true;
    showWelcomeScreen();
  }

  let physicsSourceLoaded = false;
  let physicsSourceRaw = "";
  let researchCatalogLoaded = false;

  const ctx = canvas.getContext("2d", { alpha: true });
  let showcase3d = null;
  let reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (window.matchMedia) {
    window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (e) => {
      reducedMotion = e.matches;
    });
  }

  // -------------------------------------------------------------------------
  // Sizing & Centralized Stage Safe Area
  // -------------------------------------------------------------------------
  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let cachedPlaqueBottom = 164;
  let cachedDockH = 58;

  function measureLayoutBounds() {
    if (storyPlaque) {
      const b = Math.ceil(storyPlaque.getBoundingClientRect().bottom);
      if (b > 0) {
        cachedPlaqueBottom = b;
        document.documentElement.style.setProperty("--plaque-bottom", `${b}px`);
      }
    }
    if (presenterDock) {
      const h = presenterDock.offsetHeight;
      if (h > 0) {
        cachedDockH = h;
        document.documentElement.style.setProperty("--dock-h", `${h}px`);
      }
    }
    if (state.stage === 7 && window.HorizonLab && window.HorizonLab.renderCh7Stage) {
      requestAnimationFrame(() => window.HorizonLab.renderCh7Stage());
    }
  }

  function resizeCanvas() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    measureLayoutBounds();
  }

  const stageRect = { x: 32, y: 176, w: Math.max(300, width - 64), h: Math.max(280, height - 266) };
  function updateStageRect(dt) {
    const padX = 32;
    const minTop = 172;
    const topPad = Math.min(height * 0.27, Math.max(minTop, cachedPlaqueBottom + 16));
    const bottomPad = cachedDockH + 14;

    const tx = padX;
    const ty = topPad;
    const tw = Math.max(300, width - padX * 2);
    const th = Math.max(240, height - topPad - bottomPad);

    const k = reducedMotion ? 1 : Math.min(1, dt * 12);
    stageRect.x += (tx - stageRect.x) * k;
    stageRect.y += (ty - stageRect.y) * k;
    stageRect.w += (tw - stageRect.w) * k;
    stageRect.h += (th - stageRect.h) * k;
  }

  // -------------------------------------------------------------------------
  // Slider Visual Sync & Python API
  // -------------------------------------------------------------------------
  function syncSliderVisual(el) {
    if (!el) return;
    el.style.setProperty("--attr-min", el.min || 0);
    el.style.setProperty("--attr-max", el.max || 100);
    el.style.setProperty("--control-value", el.value);
  }
  function syncAllSliders() {
    document.querySelectorAll('input[type="range"]').forEach(syncSliderVisual);
  }

  async function fetchJson(url, options) {
    const res = await fetch(url, options);
    const data = await res.json();
    return { ok: res.ok, status: res.status, data };
  }

  let coreSyncTimer = null;
  function scheduleSyncCoreState(delayMs = 110) {
    if (coreSyncTimer) clearTimeout(coreSyncTimer);
    coreSyncTimer = setTimeout(() => {
      coreSyncTimer = null;
      syncCoreState();
    }, delayMs);
  }

  function buildOfflineClockCurve() {
    const qs = [];
    const rates = [];
    for (let i = 0; i < 180; i++) {
      const qv = 1.01 * Math.pow(10.0 / 1.01, i / 179);
      qs.push(qv);
      rates.push(Math.sqrt(1 - 1 / qv));
    }
    return { q: qs, rate: rates };
  }

  async function syncCoreState() {
    if (!state.clockCurve.q.length) state.clockCurve = buildOfflineClockCurve();
    const activeQ = state.stage === 3 ? state.s3.q : state.stage === 4 && state.s4.valid ? state.s4.q : 2.0;
    try {
      const { ok, data } = await fetchJson(`/api/state?mass_solar=${state.massSolar}&q=${activeQ}`);
      if (ok && data.clock_curve && data.clock_curve.q.length > 0) state.clockCurve = data.clock_curve;
      if (physicsModal && physicsModal.open) updateDossierProofs();
    } catch (_err) {
      // Offline fallback already active via HorizonPhysics
    }
  }

  function applyLocalStage4Evaluation(resetClocks = false) {
    const errBanner = document.getElementById("s4-error-banner");
    const rsKm = calcRsKm(state.massSolar);
    const qVal = state.s4.mode === "fixed_q" ? state.s4.q : state.s4.rKm / rsKm;
    const clk = HP ? HP.stationaryClockFactor(qVal) : { available: qVal > 1, factor: qVal > 1 ? Math.sqrt(1 - 1 / qVal) : null, reason: "r ≤ Rₛ" };
    if (resetClocks) {
      state.s4.distantT = 0;
      state.s4.nearbyT = 0;
      state.s4.lastEarthSec = -1;
      state.s4.lastBhSec = -1;
    }
    if (!clk.available) {
      state.s4.valid = false;
      state.s4.error = clk.reason || `Invalid radius r = ${state.s4.rKm} km ≤ Rₛ (${rsKm.toFixed(2)} km).`;
      state.s4.clockRate = 0;
      state.s4.running = false;
      if (errBanner) {
        errBanner.textContent = `⚠ ${state.s4.error}`;
        errBanner.hidden = false;
      }
    } else {
      state.s4.valid = true;
      state.s4.error = "";
      state.s4.q = qVal;
      state.s4.rKm = qVal * rsKm;
      state.s4.clockRate = clk.factor;
      state.s4.apiData = { valid: true, q: qVal, r_km: qVal * rsKm, clock_rate: clk.factor, predicted_s: 60.0 * clk.factor };
      if (errBanner) errBanner.hidden = true;
      if (Math.abs(state.s4.distantT - 60.0) < 1e-6 && !state.s4.running) {
        state.s4.nearbyT = 60.0 * clk.factor;
      }
    }
    updatePlayPauseLabel();
    updateDossierProofs();
  }

  let clockReqSeq = 0;
  async function syncStage4API(resetClocks = false) {
    applyLocalStage4Evaluation(resetClocks);
    const reqId = ++clockReqSeq;
    const errBanner = document.getElementById("s4-error-banner");
    const query =
      state.s4.mode === "fixed_q"
        ? `/api/clocks?mass_solar=${state.massSolar}&mode=fixed_q&q=${state.s4.q}&distant_t=60`
        : `/api/clocks?mass_solar=${state.massSolar}&mode=fixed_r&r_km=${state.s4.rKm}&distant_t=60`;

    try {
      const { ok, data } = await fetchJson(query);
      if (reqId !== clockReqSeq) return;
      if (!ok || !data.valid) {
        state.s4.valid = false;
        state.s4.error = data.error || "Invalid radius (r ≤ Rₛ).";
        state.s4.clockRate = 0;
        state.s4.running = false;
        if (errBanner) {
          errBanner.textContent = `⚠ ${state.s4.error}`;
          errBanner.hidden = false;
        }
      } else {
        state.s4.valid = true;
        state.s4.error = "";
        state.s4.apiData = data;
        state.s4.q = data.q;
        state.s4.rKm = data.r_km;
        state.s4.clockRate = data.clock_rate;
        if (errBanner) errBanner.hidden = true;
        if (Math.abs(state.s4.distantT - 60.0) < 1e-6 && !state.s4.running) {
          state.s4.nearbyT = data.predicted_s;
        }
      }
      updatePlayPauseLabel();
      updateDossierProofs();
    } catch (_err) {
      // Local SI HorizonPhysics evaluation already applied offline
    }
  }

  function buildOfflineRays() {
    if (!HP) return [];
    const bs = [1.6, 2.2, 2.55, 2.62, 2.9, 3.6, 4.8, 6.5];
    const scale = 1.0 / HP.B_CRIT_RS;
    return bs.map((B) => {
      const r = HP.tracePhotonFromInfinity(B, { baseDPhi: 0.008, rPlotMaxRs: 14 });
      return {
        b_rs: B,
        outcome: r.outcome === "captured" ? "captured" : B < 2.75 ? "photon_loop" : "deflected",
        points: r.points.map(([x, y]) => [x * scale, y * scale]),
      };
    });
  }

  async function fetchRays() {
    try {
      const { ok, data } = await fetchJson("/api/rays");
      if (ok && Array.isArray(data.rays) && data.rays.length) {
        state.rays = data.rays;
        return;
      }
    } catch (_err) {
      // Fall back to local JS RK4 photon tracer when offline
    }
    state.rays = buildOfflineRays();
  }

  function syncS6ButtonsFromOpts() {
    if (!showcase3d) return;
    const opts = showcase3d.getOpts();
    [
      ["s6-jets", opts.showJets],
      ["s6-flares", opts.showFlares],
      ["s6-disk", opts.showDisk],
      ["s6-eht", opts.ehtMode],
      ["s6-mw", opts.showGalaxy],
    ].forEach(([id, val]) => {
      const el = document.getElementById(id);
      if (el) {
        el.classList.toggle("active", Boolean(val));
        el.setAttribute("aria-pressed", String(Boolean(val)));
      }
    });
  }

  // -------------------------------------------------------------------------
  // Plain-English Scientific Glossary & Top-Layer Hover Box System
  // -------------------------------------------------------------------------
  const GLOSSARY = {
    schwarzschild: {
      tag: "EVENT HORIZON",
      title: "Schwarzschild Radius (Rₛ)",
      desc: "The critical radius around any non-spinning mass where escape velocity reaches the speed of light. Squeeze any object smaller than its Rₛ and it collapses into a black hole.",
      fact: "Earth Rₛ = 8.87 mm  ·  Sun = 2.95 km  ·  10 M☉ = 29.53 km",
    },
    "event-horizon": {
      tag: "BLACK HOLE BOUNDARY",
      title: "Event Horizon (1.0 Rₛ)",
      desc: "The invisible one-way spherical boundary around a black hole. Once matter, spacecraft, or even a beam of light crosses inside, nothing can ever escape back out.",
      fact: "Not a solid surface — it is a boundary in curved spacetime.",
    },
    "solar-mass": {
      tag: "ASTRONOMY UNIT",
      title: "Solar Mass (M☉)",
      desc: "A standard astronomy unit equal to the mass of our Sun — roughly 333,000 times heavier than Planet Earth. Stellar black holes typically weigh 5 to 100 M☉.",
      fact: "1 M☉ = 1.988 × 10³⁰ kg  ·  10 M☉ = 3,330,000 Earths",
    },
    isco: {
      tag: "ORBITAL MECHANICS",
      title: "ISCO (Innermost Stable Circular Orbit)",
      desc: "The closest safe distance (3.0 Rₛ) where matter can stay in a stable circular orbit around a non-spinning black hole. Cross closer than 3 Rₛ and you inevitably spiral inward.",
      fact: "At 10 M☉, ISCO sits at 88.6 km from the center.",
    },
    "photon-sphere": {
      tag: "RELATIVISTIC OPTICS",
      title: "Photon Sphere (1.5 Rₛ)",
      desc: "A razor-thin shell outside the Event Horizon where gravity is so intense that light rays themselves are bent into unstable circular orbits around the black hole.",
      fact: "Creates the bright glowing ring outlining the black hole shadow.",
    },
    spaghettification: {
      tag: "TIDAL GRAVITY",
      title: "Tidal Spaghettification",
      desc: "Because gravity grows drastically stronger closer to a black hole, the pull on your feet becomes far stronger than on your head — stretching matter into a long, thin plasma stream.",
      fact: "Tidal stretch scales as 1/r³ — skyrocketing inside 3 Rₛ.",
    },
    "tidal-shear": {
      tag: "TIDAL GRAVITY",
      title: "Radial Tidal Shear (Δa)",
      desc: "The difference in gravitational pull between two ends of a body (such as head vs. feet across 2 meters). On Earth it is imperceptible; near a black hole it reaches billions of g.",
      fact: "Formula: Δa = (2GM / r³) · Δr",
    },
    "time-dilation": {
      tag: "GENERAL RELATIVITY",
      title: "Gravitational Time Dilation",
      desc: "Einstein's General Relativity proves that stronger gravity physically slows time. A clock hovering near a black hole genuinely ticks slower than a clock far away on Earth.",
      fact: "At 2 Rₛ: 60 s on Earth = 42.43 s near the black hole.",
    },
    "ratio-q": {
      tag: "DISTANCE SCALE",
      title: "Normalized Distance Ratio q (r / Rₛ)",
      desc: "Measures how far you are from the black hole's center in multiples of its Event Horizon radius. q = 2 means twice the horizon radius; q = 1 is right on the Event Horizon.",
      fact: "Escape speed & time dilation depend cleanly on q alone.",
    },
    "fixed-r": {
      tag: "PHYSICAL DISTANCE",
      title: "Fixed Physical Radius r (km)",
      desc: "Locks your clock at an exact physical distance in kilometers (like 100 km) so you can see how heavier black holes slow time much harder at the same real-world distance.",
      fact: "At 100 km: 10 M☉ dilates time far more strongly than 5 M☉.",
    },
    "horizon-guard": {
      tag: "RELATIVITY LIMIT",
      title: "Inside the Horizon (r ≤ Rₛ)",
      desc: "Tests placing a stationary clock at or inside the Event Horizon. General Relativity forbids hovering motionless there (it would require faster-than-light speed), so the engine blocks it.",
      fact: "Requires r > Rₛ (q > 1) for any stationary observer.",
    },
    "escape-velocity": {
      tag: "GRAVITY BARRIER",
      title: "Escape Velocity",
      desc: "The minimum upward launch speed needed to break completely free from a body's gravitational pull without any further rocket thrust.",
      fact: "Earth: 11.2 km/s  ·  Black Hole at 2 Rₛ: 211,985 km/s (70.7% c)",
    },
    "light-speed": {
      tag: "COSMIC SPEED LIMIT",
      title: "Speed of Light (c)",
      desc: "The fastest speed anything in the universe can travel — 299,792 km per second. Right at a black hole's Event Horizon, escape velocity equals c, trapping even light.",
      fact: "c = 299,792,458 m/s  (≈ 7.5 trips around Earth every second)",
    },
    "accretion-disk": {
      tag: "PLASMA PHYSICS",
      title: "Accretion Disk",
      desc: "A superheated, swirling disk of gas and plasma orbiting a black hole at near-light speeds. Intense friction and magnetic fields heat it to millions of degrees so it glows brilliantly.",
      fact: "Inner edge begins near the ISCO (~3 Rₛ).",
    },
    "doppler-beaming": {
      tag: "SPECIAL RELATIVITY",
      title: "Relativistic Doppler Beaming",
      desc: "Because accretion disk plasma orbits at huge fractions of light speed, the side spinning toward you appears much brighter and bluer, while the side moving away looks dimmer and redder.",
      fact: "This is why real black hole images look brighter on one side.",
    },
    "polar-jets": {
      tag: "ASTROPHYSICS",
      title: "Relativistic Polar Jets",
      desc: "Twin narrow beams of high-energy charged plasma launched from a black hole's north and south magnetic poles at nearly light speed, spanning thousands of light-years.",
      fact: "Famous real example: active galaxy Centaurus A & M87*.",
    },
    "jwst-flares": {
      tag: "NASA JWST 2025",
      title: "JWST Magnetic Reconnection Flares",
      desc: "Bright electric-blue bursts observed by NASA's James Webb Space Telescope around our galaxy's black hole (Sgr A*) when twisted magnetic field lines snap and release sudden energy.",
      fact: "Discovered in 2.1 & 4.8 μm NIRCam observations (Yusef-Zadeh 2025).",
    },
    eht: {
      tag: "OBSERVATORY",
      title: "Event Horizon Telescope (EHT) M87*",
      desc: "A planet-wide network of radio telescopes that captured the first direct image of a black hole's glowing relativistic shadow in galaxy M87 — weighing 6.5 billion Suns.",
      fact: "First image published in 2019 · Distance: 55 million light-years.",
    },
    "schwarzschild-lensing": {
      tag: "RELATIVISTIC LENSING",
      title: "Schwarzschild Accretion Lensing (Luminet 1979)",
      desc: "Extreme spacetime curvature bends light from the far side of the accretion disk above and below the black hole shadow, while relativistic Doppler beaming brightens plasma orbiting toward the observer.",
      fact: "First derived by J.-P. Luminet (1979, A&A 75, 228) · Visualized by NASA GSFC (2019).",
    },
    "jwst-sgra": {
      tag: "MILKY WAY CORE",
      title: "Sagittarius A* (Sgr A*)",
      desc: "The supermassive black hole at the center of our Milky Way galaxy, weighing 4.297 million Suns (GRAVITY 2022; EHT 2022) and flickering continuously with near-infrared flares.",
      fact: "Distance: 8,277 pc (~27,000 ly) · Shadow ring: 51.8 ± 2.3 μas.",
    },
    centaurus: {
      tag: "ACTIVE GALAXY",
      title: "Centaurus A (5.5 × 10⁷ M☉)",
      desc: "The nearest radio-loud active supermassive black hole, imaged by the Event Horizon Telescope at 228 GHz with magnetically collimated, edge-brightened relativistic bipolar jets.",
      fact: "Distance: 3.8 Mpc (~12.4M ly) · Janssen et al. (2021, Nature Astronomy).",
    },
    "gaia-bh1": {
      tag: "REAL BLACK HOLE",
      title: "Gaia BH1 (9.62 ± 0.18 M☉)",
      desc: "The closest known dormant stellar-mass black hole to Earth, discovered via ESA Gaia DR3 astrometry tracking the 185.6-day orbit of its 0.93 M☉ Sun-like companion star.",
      fact: "Horizon Rₛ = 28.41 km · Distance: 478 pc (~1,560 ly) · El-Badry et al. (2023).",
    },
    "cygnus-x1": {
      tag: "REAL BLACK HOLE",
      title: "Cygnus X-1 (21.2 ± 2.2 M☉)",
      desc: "The landmark X-ray binary black hole accreting superheated plasma from blue supergiant HDE 226868, refined to 21.2 M☉ via VLBA radio parallax.",
      fact: "Horizon Rₛ = 62.61 km · Distance: 2.22 kpc (~7,240 ly) · Miller-Jones et al. (2021).",
    },
    "gaia-bh3": {
      tag: "REAL BLACK HOLE",
      title: "Gaia BH3 (32.70 ± 0.82 M☉)",
      desc: "The most massive known stellar-origin black hole in the Milky Way, discovered in Gaia astrometry with an ancient metal-poor halo giant companion in an 11.6-year orbit.",
      fact: "Horizon Rₛ = 96.57 km · Distance: 590.6 pc (~1,926 ly) · Panuzzo et al. (2024).",
    },
    gw150914: {
      tag: "LIGO DISCOVERY",
      title: "GW150914 Remnant (62 ± 4 M☉)",
      desc: "The black hole formed by the first gravitational-wave merger ever detected by LIGO in 2015 (36 M☉ + 29 M☉), radiating 3.0 M☉c² of pure spacetime ripples.",
      fact: "Horizon Rₛ = 183.1 km · Distance: 410 Mpc · Abbott et al. (2016, PRL).",
    },
    rk4: {
      tag: "NUMERICAL PHYSICS",
      title: "RK4 Photon Geodesics",
      desc: "Fourth-order Runge–Kutta integration — a high-accuracy math solver that traces exact curved light-ray trajectories bending around a black hole's gravity.",
      fact: "Computed offline in Python (physics_engine.py).",
    },
    geodesic: {
      tag: "GENERAL RELATIVITY",
      title: "Null Geodesic (Light Path)",
      desc: "The straightest possible path a photon can travel through curved spacetime. Because mass warps space itself, starlight bends visibly around massive objects.",
      fact: "Light grazing 1.5 Rₛ loops around the Photon Sphere.",
    },
    "ray-marching": {
      tag: "3D GRAPHICS",
      title: "3D Ray-Marching (WebGL GLSL)",
      desc: "A real-time GPU rendering method that steps virtual light rays pixel-by-pixel through curved Schwarzschild gravity so the starfield and accretion disk bend accurately.",
      fact: "Runs 100% offline with 4-pass HDR optical bloom.",
    },
    rings: {
      tag: "SCALE OVERLAYS",
      title: "Reference Boundary Rings",
      desc: "Toggles dashed scientific markers showing Earth's physical radius alongside the Black Hole's Event Horizon (1 Rₛ), Photon Sphere (1.5 Rₛ), and ISCO (3 Rₛ).",
      fact: "Helpful for comparing exact relativistic zones visually.",
    },
    "crush-earth": {
      tag: "THOUGHT EXPERIMENT",
      title: "Crush Earth to 8.87 mm",
      desc: "Compresses all 5.97 × 10²⁴ kg of Earth inside its own Schwarzschild radius — turning our entire planet into a marble-sized black hole (~17.7 mm across).",
      fact: "Earth's gravity at its old 6,371 km orbit would stay 1.00 g!",
    },
    ultra: {
      tag: "GRAPHICS QUALITY",
      title: "Ultra Sharpness Mode",
      desc: "Locks full 2× Retina pixel resolution and finer GPU ray-marching steps for razor-sharp accretion disk filaments and pinpoint stars.",
      fact: "Toggle off for automatic adaptive FPS scaling on older laptops.",
    },
    "gravity-g": {
      tag: "ACCELERATION UNIT",
      title: "Earth Gravity Unit (g)",
      desc: "1 g equals 9.81 m/s² — the normal downward pull you feel standing on Earth. Near a black hole, gravitational pull multiplies into millions or billions of g.",
      fact: "At 2 Rₛ of a 10 M☉ black hole: ~38.8 billion g!",
    },
    spacetime: {
      tag: "GENERAL RELATIVITY",
      title: "Curved Spacetime",
      desc: "In Einstein's theory, space and time are woven into one flexible 4D fabric. Massive objects curve this fabric — and objects moving through curved spacetime experience gravity.",
      fact: "Visualized on Page 01 as a 3D Flamm's paraboloid funnel.",
    },
    singularity: {
      tag: "THEORETICAL PHYSICS",
      title: "Singularity",
      desc: "The central region inside an Event Horizon where classical General Relativity predicts matter is crushed to infinite density and spacetime curvature diverges.",
      fact: "Always hidden behind the Event Horizon from outside observers.",
    },
    "si-units": {
      tag: "MEASUREMENT STANDARD",
      title: "Strict SI Units",
      desc: "International System of Units (meters, kilograms, seconds). Every radius, escape speed, tidal force, and clock rate here is calculated directly from exact physical constants.",
      fact: "G = 6.6743×10⁻¹¹  ·  c = 299,792,458 m/s",
    },
    dive: {
      tag: "3D CAMERA PRESET",
      title: "Horizon Dive View",
      desc: "Flies the 3D camera close to the inner accretion disk (8.4 Rₛ) so you can experience extreme gravitational lensing and Doppler-boosted plasma up close.",
      fact: "Scroll or drag anytime to orbit freely at 360°.",
    },
    "physics-dossier": {
      tag: "SCIENTIFIC ARCHIVE",
      title: "Physics & Papers Dossier",
      desc: "Opens the full-screen reference sheet with exact SI mathematical proofs, real astronomical black hole benchmarks (JWST, EHT, LIGO, Gaia), and the Python source code.",
      fact: "Shortcut: press P to open/close, or Esc to close.",
    },
  };

  // Ordered longest-first so multi-word phrases always match before shorter sub-terms
  const GLOSSARY_PATTERNS = [
    ["Schwarzschild gravitational time dilation", "time-dilation"],
    ["Gravitational Time Dilation", "time-dilation"],
    ["gravitational time dilation", "time-dilation"],
    ["Innermost Stable Circular Orbit", "isco"],
    ["magnetic reconnection flares", "jwst-flares"],
    ["Schwarzschild radius", "schwarzschild"],
    ["Schwarzschild Black Hole", "schwarzschild"],
    ["Schwarzschild photon", "rk4"],
    ["Schwarzschild ray-marching", "ray-marching"],
    ["Doppler beaming", "doppler-beaming"],
    ["Tidal Spaghettification", "spaghettification"],
    ["spaghettification", "spaghettification"],
    ["tidal shear", "tidal-shear"],
    ["Tidal Shear", "tidal-shear"],
    ["Photon Sphere", "photon-sphere"],
    ["photon trajectories", "geodesic"],
    ["null geodesics", "geodesic"],
    ["Event Horizon Telescope", "eht"],
    ["Event Horizon", "event-horizon"],
    ["Accretion Disk", "accretion-disk"],
    ["accretion disk", "accretion-disk"],
    ["polar jets", "polar-jets"],
    ["Polar Jets", "polar-jets"],
    ["escape velocity", "escape-velocity"],
    ["Escape Velocity", "escape-velocity"],
    ["speed of light", "light-speed"],
    ["light-speed", "light-speed"],
    ["ray-marched", "ray-marching"],
    ["ray-marching", "ray-marching"],
    ["Runge–Kutta", "rk4"],
    ["RK4", "rk4"],
    ["ISCO", "isco"],
    ["Sagittarius A*", "jwst-sgra"],
    ["Sgr A*", "jwst-sgra"],
    ["Centaurus A", "centaurus"],
    ["Gaia BH3", "gaia-bh3"],
    ["Gaia BH1", "gaia-bh1"],
    ["Cygnus X-1", "cygnus-x1"],
    ["GW150914", "gw150914"],
    ["Luminet", "schwarzschild-lensing"],
    ["M87*", "eht"],
    ["Singularity", "singularity"],
    ["spacetime", "spacetime"],
    ["SI units", "si-units"],
    ["M☉", "solar-mass"],
    ["Rₛ", "schwarzschild"],
  ];

  const GLOSSARY_SKIP_TAGS = new Set([
    "SCRIPT", "STYLE", "CODE", "PRE", "BUTTON", "A", "INPUT", "TEXTAREA", "SELECT", "OPTION", "SVG",
  ]);

  function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  }

  const GLOSSARY_TERM_MAP = new Map();
  GLOSSARY_PATTERNS.forEach(([phrase, key]) => {
    GLOSSARY_TERM_MAP.set(phrase.toLowerCase(), key);
  });
  const GLOSSARY_REGEX = new RegExp(
    GLOSSARY_PATTERNS.map(([phrase]) => {
      const esc = escapeRegex(phrase);
      const leadWord = /^[A-Za-z0-9]/.test(phrase) ? "\\b" : "";
      const trailWord = /[A-Za-z0-9]$/.test(phrase) ? "\\b" : "";
      return `${leadWord}${esc}${trailWord}`;
    }).join("|"),
    "gi"
  );

  function annotateGlossaryTerms(rootEl) {
    if (!rootEl) return;
    const walker = document.createTreeWalker(rootEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        if (!node.nodeValue || !node.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        const parent = node.parentElement;
        if (!parent) return NodeFilter.FILTER_REJECT;
        if (GLOSSARY_SKIP_TAGS.has(parent.tagName)) return NodeFilter.FILTER_REJECT;
        if (
          parent.closest(
            ".glossary-term, [data-term], .doc-eq-card, .doc-equation-white, .doc-kv-expr, .doc-kv-val, .doc-td-mono, .doc-cite-ref, .doc-code-viewer, .doc-code-bar"
          )
        ) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      },
    });

    const nodes = [];
    let cur;
    while ((cur = walker.nextNode())) nodes.push(cur);

    // Track first match per term inside each block element so text stays clean and readable
    const seenPerBlock = new WeakMap();

    nodes.forEach((textNode) => {
      const text = textNode.nodeValue;
      GLOSSARY_REGEX.lastIndex = 0;
      if (!GLOSSARY_REGEX.test(text)) return;

      const block = textNode.parentElement.closest("p, h1, h2, h3, li, td, .doc-kv-row, .story-plaque") || textNode.parentElement;
      let seen = seenPerBlock.get(block);
      if (!seen) {
        seen = new Set();
        seenPerBlock.set(block, seen);
      }

      GLOSSARY_REGEX.lastIndex = 0;
      let lastIdx = 0;
      let replaced = false;
      const frag = document.createDocumentFragment();
      let m;
      while ((m = GLOSSARY_REGEX.exec(text)) !== null) {
        const matched = m[0];
        const key = GLOSSARY_TERM_MAP.get(matched.toLowerCase());
        if (!key || !GLOSSARY[key] || seen.has(key)) continue;
        seen.add(key);

        if (m.index > lastIdx) {
          frag.appendChild(document.createTextNode(text.slice(lastIdx, m.index)));
        }
        const span = document.createElement("span");
        span.className = "glossary-term";
        span.tabIndex = 0;
        span.dataset.term = key;
        span.textContent = matched;
        frag.appendChild(span);
        lastIdx = m.index + matched.length;
        replaced = true;
      }
      if (replaced) {
        if (lastIdx < text.length) {
          frag.appendChild(document.createTextNode(text.slice(lastIdx)));
        }
        textNode.parentNode.replaceChild(frag, textNode);
      }
    });
  }

  let glossaryActiveTrigger = null;
  let glossaryOpenTimer = null;
  let glossaryCloseTimer = null;
  let glossaryTipOpen = false;

  function initGlossaryTooltips() {
    const tip = document.getElementById("glossary-tooltip");
    if (!tip) return;
    const tagEl = document.getElementById("glossary-tip-tag");
    const titleEl = document.getElementById("glossary-tip-title");
    const descEl = document.getElementById("glossary-tip-desc");
    const factEl = document.getElementById("glossary-tip-fact");

    function clearTimers() {
      if (glossaryOpenTimer) { clearTimeout(glossaryOpenTimer); glossaryOpenTimer = null; }
      if (glossaryCloseTimer) { clearTimeout(glossaryCloseTimer); glossaryCloseTimer = null; }
    }

    function positionTooltip(trigger) {
      const rect = trigger.getBoundingClientRect();
      if (rect.width === 0 && rect.height === 0) return;

      const tipRect = tip.getBoundingClientRect();
      const tipW = tipRect.width || 300;
      const tipH = tipRect.height || 120;
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      const gap = 11;
      const pad = 12;

      const spaceAbove = rect.top;
      const spaceBelow = vh - rect.bottom;
      let place = "top";
      if (spaceAbove < tipH + gap + pad && spaceBelow > spaceAbove) {
        place = "bottom";
      } else if (rect.top < 190 && spaceBelow >= tipH + gap + pad) {
        place = "bottom";
      }

      const top = place === "top"
        ? Math.max(pad, rect.top - tipH - gap)
        : Math.min(vh - tipH - pad, rect.bottom + gap);

      const triggerCenterX = rect.left + rect.width * 0.5;
      let left = triggerCenterX - tipW * 0.5;
      left = Math.max(pad, Math.min(vw - tipW - pad, left));

      const arrowX = Math.max(18, Math.min(tipW - 18, triggerCenterX - left));
      tip.dataset.place = place;
      tip.style.left = `${Math.round(left)}px`;
      tip.style.top = `${Math.round(top)}px`;
      tip.style.setProperty("--arrow-x", `${Math.round(arrowX)}px`);
    }

    function openForTrigger(trigger) {
      const key = trigger?.dataset?.term;
      const entry = key ? GLOSSARY[key] : null;
      if (!entry) return;

      glossaryActiveTrigger = trigger;
      tagEl.textContent = entry.tag;
      titleEl.textContent = entry.title;
      descEl.textContent = entry.desc;
      if (entry.fact) {
        factEl.textContent = entry.fact;
        factEl.hidden = false;
      } else {
        factEl.hidden = true;
      }

      tip.hidden = false;
      if (typeof tip.showPopover === "function") {
        try {
          if (!tip.matches(":popover-open")) tip.showPopover();
        } catch (_err) {
          // Fallback to fixed positioning if top-layer popover is unavailable
        }
      }
      positionTooltip(trigger);
      requestAnimationFrame(() => {
        if (glossaryActiveTrigger === trigger) {
          positionTooltip(trigger);
          tip.classList.add("tip-visible");
          glossaryTipOpen = true;
        }
      });
    }

    function hideTooltip(immediate = false) {
      clearTimers();
      glossaryActiveTrigger = null;
      glossaryTipOpen = false;
      tip.classList.remove("tip-visible");
      const finish = () => {
        if (glossaryTipOpen) return;
        if (typeof tip.hidePopover === "function") {
          try {
            if (tip.matches(":popover-open")) tip.hidePopover();
          } catch (_err) {}
        }
        tip.hidden = true;
      };
      if (immediate || reducedMotion) finish();
      else setTimeout(finish, 180);
    }

    function scheduleOpen(trigger) {
      clearTimers();
      const delay = glossaryTipOpen ? 0 : 140;
      if (delay === 0) openForTrigger(trigger);
      else glossaryOpenTimer = setTimeout(() => openForTrigger(trigger), delay);
    }

    function scheduleClose() {
      clearTimers();
      glossaryCloseTimer = setTimeout(() => hideTooltip(false), 120);
    }

    document.addEventListener("pointerover", (e) => {
      if (e.target.closest("#glossary-tooltip")) {
        clearTimers();
        return;
      }
      const trigger = e.target.closest("[data-term]");
      if (trigger) {
        if (trigger !== glossaryActiveTrigger || !glossaryTipOpen) {
          scheduleOpen(trigger);
        } else {
          clearTimers();
        }
      }
    });

    document.addEventListener("pointerout", (e) => {
      const fromTip = e.target.closest("#glossary-tooltip");
      const fromTrigger = e.target.closest("[data-term]");
      if (!fromTip && !fromTrigger) return;
      const to = e.relatedTarget;
      if (to && (to.closest?.("#glossary-tooltip") || to.closest?.("[data-term]"))) return;
      scheduleClose();
    });

    document.addEventListener("focusin", (e) => {
      const trigger = e.target.closest?.("[data-term]");
      if (trigger) {
        clearTimers();
        openForTrigger(trigger);
      }
    });

    document.addEventListener("focusout", (e) => {
      if (!glossaryActiveTrigger) return;
      const next = e.relatedTarget;
      if (next && (next.closest?.("#glossary-tooltip") || next.closest?.("[data-term]"))) return;
      scheduleClose();
    });

    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && glossaryTipOpen) {
        e.preventDefault();
        e.stopImmediatePropagation();
        hideTooltip(true);
      }
    }, true);

    window.addEventListener("scroll", () => {
      if (glossaryTipOpen) hideTooltip(true);
    }, true);

    window.addEventListener("resize", () => {
      if (glossaryTipOpen && glossaryActiveTrigger) positionTooltip(glossaryActiveTrigger);
    });

    document.addEventListener("pointerdown", (e) => {
      if (glossaryTipOpen && !e.target.closest("#glossary-tooltip") && !e.target.closest("[data-term]")) {
        hideTooltip(true);
      }
    });
  }

  // -------------------------------------------------------------------------
  // UI Sync & Uniform Page Transitions
  // -------------------------------------------------------------------------
  function updateStoryHeader() {
    const s = STORIES[state.stage];
    const titleEl = document.getElementById("story-title");
    const subEl = document.getElementById("story-subtitle");
    document.getElementById("story-eyebrow").textContent = s.eyebrow;
    titleEl.textContent = s.title;
    subEl.textContent = s.subtitle();
    annotateGlossaryTerms(titleEl);
    annotateGlossaryTerms(subEl);
    if (state.stage === 1 && state.s1.focus) renderInspectPanel();
  }

  // -------------------------------------------------------------------------
  // Interactive Close-Up 3D Inspection Mode (Click Earth or Black Hole on Page 01)
  // -------------------------------------------------------------------------
  function syncStage1BottomBar(animate = true) {
    const compareBar = document.getElementById("s1-bar-compare");
    const earthBar = document.getElementById("s1-bar-earth");
    const bhBar = document.getElementById("s1-bar-bh");
    if (!compareBar || !earthBar || !bhBar) return;

    if (state.stage !== 1) {
      compareBar.hidden = true;
      earthBar.hidden = true;
      bhBar.hidden = true;
      return;
    }

    const focus = state.s1.focus;
    compareBar.hidden = Boolean(focus);
    earthBar.hidden = focus !== "earth";
    bhBar.hidden = focus !== "bh";

    const activeBar = focus === "earth" ? earthBar : focus === "bh" ? bhBar : compareBar;
    [compareBar, earthBar, bhBar].forEach((b) => b.classList.remove("stage-in-fwd", "stage-in-bwd"));
    if (animate && !reducedMotion && activeBar) {
      void activeBar.offsetWidth;
      activeBar.classList.add(focus ? "stage-in-fwd" : "stage-in-bwd");
    }

    // Sync Earth crush label & BH flare/jet active states in the bottom bar
    const crushBtn = document.getElementById("s1-earth-crush");
    if (crushBtn) {
      crushBtn.textContent = state.s1.earthCrushed ? "Restore Planet Earth" : "Crush Earth → 8.87 mm Horizon";
    }
    const flareBtn = document.getElementById("s1-bh-flares");
    if (flareBtn) flareBtn.classList.toggle("active", state.s1.bhFlares);
    const jetBtn = document.getElementById("s1-bh-jets");
    if (jetBtn) jetBtn.classList.toggle("active", state.s1.bhJets);
    syncAllSliders();
  }

  function setStage1Focus(target) {
    if (state.stage !== 1) target = null;
    const prev = state.s1.focus;
    state.s1.focus = target;
    state.s1.dragRotX = 0;
    state.s1.dragRotY = 0;
    if (!target) {
      state.s1.earthCrushed = false;
      state.s1.bhFlares = false;
      state.s1.bhJets = false;
    }

    const active = Boolean(target);
    document.body.classList.toggle("inspect-active", active);
    inspectPanel.classList.toggle("collapsed", !active);
    inspectPanel.inert = !active;
    glCanvas.classList.toggle("inspect-drag", active);
    if (!active) glCanvas.classList.remove("can-inspect");

    syncStage1BottomBar(prev !== target);

    if (active && prev !== target && showcase3d) {
      showcase3d.triggerWarp(target === "bh" ? 0.65 : -0.65);
    }
    if (active) renderInspectPanel();
  }

  function renderInspectPanel() {
    const mode = state.s1.focus;
    if (!mode) return;
    const eyebrow = document.getElementById("inspect-eyebrow");
    const title = document.getElementById("inspect-title");
    const desc = document.getElementById("inspect-desc");
    const metrics = document.getElementById("inspect-metrics");

    if (mode === "earth") {
      eyebrow.textContent = "3D PLANET INSPECTION · DRAG TO SPIN";
      title.textContent = state.s1.earthCrushed ? "Earth Crushed to 8.87 mm" : "Planet Earth";
      desc.textContent = state.s1.earthCrushed
        ? "All 5.97 × 10²⁴ kg of Earth compressed inside its own Schwarzschild radius — a marble-sized Event Horizon whose escape velocity reaches light speed."
        : "Drag anywhere on the globe to inspect Earth's oceans, continents, clouds, and night-side city lights. Use the bar below to collapse Earth into its 8.87 mm horizon.";
      metrics.innerHTML = calcRowsHtml([
        ["Physical Radius", state.s1.earthCrushed ? "8.87 mm (Collapsed)" : "6,371 km"],
        ["Schwarzschild Radius Rₛ", "8.87 mm (Marble)"],
        ["Surface Gravity", state.s1.earthCrushed ? "Horizon Singularity" : "9.81 m/s² (1.00 g)"],
        ["Escape Velocity", state.s1.earthCrushed ? "299,792 km/s (100% c)" : "11.19 km/s (0.004% c)"],
        ["Time Dilation dτ/dt", "0.9999999993× (−0.022 s/yr)"],
      ]);
    } else if (mode === "bh") {
      const rsKm = calcRsKm(state.massSolar);
      const r2M = 2.0 * rsKm * 1000;
      const mKg = state.massSolar * M_SUN;
      const g2 = (G * mKg) / (r2M * r2M) / G_EARTH_STD;
      const tidal2 = ((2 * G * mKg) / (r2M ** 3) * 2.0) / G_EARTH_STD;

      eyebrow.textContent = "3D RAY-MARCHED HORIZON · DRAG TO ORBIT";
      title.textContent = `${formatMass(state.massSolar)} M☉ Black Hole`;
      desc.textContent =
        "Drag to tilt and orbit the live Schwarzschild accretion disk. Use the controls below to adjust mass, ignite JWST 2025 flares, or launch bipolar polar jets.";
      metrics.innerHTML = calcRowsHtml([
        ["Schwarzschild Radius Rₛ", `${rsKm.toFixed(2)} km`],
        ["Photon Sphere (1.5 Rₛ)", `${(1.5 * rsKm).toFixed(2)} km`],
        ["ISCO Boundary (3.0 Rₛ)", `${(3.0 * rsKm).toFixed(2)} km`],
        ["Gravity at 2.0 Rₛ", formatCompact(g2, " g")],
        ["2 m Tidal Shear (2 Rₛ)", formatCompact(tidal2, " g")],
        ["60 s Clock at 2.0 Rₛ", "42.43 s (−17.57 s lag)"],
      ]);
    }
    annotateGlossaryTerms(desc);
    annotateGlossaryTerms(metrics);
    syncStage1BottomBar(false);
  }

  function updateDossierProofs() {
    const M_EARTH_KG = 5.9722e24;
    const R_EARTH_M = 6.371e6;
    const AU_KM = 149597870.7;

    const activeModel = getActiveModel();
    const activeMassSolar = activeModel.massSolar;
    const massStr = formatMass(activeMassSolar);
    const mKg = activeMassSolar * M_SUN;
    const rsM = (2 * G * mKg) / (C * C);
    const rsKm = rsM / 1000;
    const rs2Km = 2.0 * rsKm;
    const r2M = 2.0 * rsM;
    const r3M = 3.0 * rsM;

    const gEarthSurf = (G * M_EARTH_KG) / (R_EARTH_M * R_EARTH_M);
    const tidalEarth2m = ((2 * G * M_EARTH_KG) / (R_EARTH_M ** 3)) * 2.0;

    const g2Ms2 = (G * mKg) / (r2M * r2M);
    const g2 = g2Ms2 / G_EARTH_STD;
    const tidal2Ms2 = ((2 * G * mKg) / (r2M ** 3)) * 2.0;
    const tidal2 = tidal2Ms2 / G_EARTH_STD;
    const tidal3Ms2 = ((2 * G * mKg) / (r3M ** 3)) * 2.0;
    const tidal3 = tidal3Ms2 / G_EARTH_STD;

    const v2KmS = Math.sqrt((2 * G * mKg) / r2M) / 1000;
    const v3KmS = Math.sqrt((2 * G * mKg) / r3M) / 1000;
    const v15KmS = Math.sqrt((2 * G * mKg) / (1.5 * rsM)) / 1000;
    const t60q3 = 60.0 * Math.sqrt(1 - 1 / 3.0);
    const t60q2 = 60.0 * Math.sqrt(0.5);
    const t60q15 = 60.0 * Math.sqrt(1 - 1 / 1.5);
    const t60q101 = 60.0 * Math.sqrt(1 - 1 / 1.01);

    const elRs = document.getElementById("proof-rs");
    if (!elRs) return;

    elRs.innerHTML = calcRowsHtml([
      [
        "<strong>Planet Earth</strong> (5.9722 &times; 10<sup>24</sup> kg)",
        "R<sub>s,&oplus;</sub> = 2GM<sub>&oplus;</sub> / c&sup2;",
        "8.87 mm (8.870 &times; 10<sup>&minus;3</sup> m)",
      ],
      [
        `<strong>Active Black Hole</strong> (${massStr} M<sub>&#9737;</sub>)`,
        "R<sub>s</sub> = 2GM / c&sup2;",
        `${rsKm.toFixed(2)} km (${formatSciHtml(rsM, " m")})`,
      ],
      [
        "Photon Sphere (Unstable Light Orbit)",
        "r<sub>ph</sub> = 1.50 R<sub>s</sub>",
        `${(1.5 * rsKm).toFixed(2)} km`,
      ],
      [
        "Apparent Lensed Shadow Radius",
        "b<sub>crit</sub> = (3&radic;3 / 2) R<sub>s</sub>",
        `${(1.5 * Math.sqrt(3) * rsKm).toFixed(2)} km`,
      ],
      [
        "ISCO Boundary (Stable Matter Limit)",
        "r<sub>ISCO</sub> = 3.00 R<sub>s</sub>",
        `${(3.0 * rsKm).toFixed(2)} km`,
      ],
    ]);

    document.getElementById("proof-grav").innerHTML = calcRowsHtml([
      [
        "<strong>Planet Earth</strong> Surface Gravity",
        "r = R<sub>&oplus;</sub> = 6,371.0 km",
        `${gEarthSurf.toFixed(2)} m&middot;s<sup>&minus;2</sup> (1.00 g)`,
      ],
      [
        "<strong>Planet Earth</strong> 2.0 m Tidal Shear",
        "&Delta;a = (2GM<sub>&oplus;</sub> / R<sub>&oplus;</sub>&sup3;) &middot; 2 m",
        `${formatSciHtml(tidalEarth2m, " m&middot;s<sup>&minus;2</sup>")} (${formatSciHtml(tidalEarth2m / G_EARTH_STD, " g")})`,
      ],
      [
        `<strong>Black Hole</strong> (${massStr} M<sub>&#9737;</sub>) Gravity`,
        `r = 2.00 R<sub>s</sub> (${rs2Km.toFixed(1)} km)`,
        `${formatSciHtml(g2Ms2, " m&middot;s<sup>&minus;2</sup>")} (${formatDossierGHtml(g2)})`,
      ],
      [
        `<strong>Black Hole</strong> (${massStr} M<sub>&#9737;</sub>) 2.0 m Tidal Shear`,
        `r = 2.00 R<sub>s</sub> (${rs2Km.toFixed(1)} km)`,
        `${formatSciHtml(tidal2Ms2, " m&middot;s<sup>&minus;2</sup>")} (${formatDossierGHtml(tidal2)})`,
      ],
      [
        `<strong>Black Hole</strong> (${massStr} M<sub>&#9737;</sub>) Tidal Shear @ ISCO`,
        `r = 3.00 R<sub>s</sub> (${(3.0 * rsKm).toFixed(1)} km)`,
        `${formatSciHtml(tidal3Ms2, " m&middot;s<sup>&minus;2</sup>")} (${formatDossierGHtml(tidal3)})`,
      ],
    ]);

    document.getElementById("proof-vesc").innerHTML = calcRowsHtml([
      [
        "<strong>Planet Earth</strong> Surface",
        "q = R<sub>&oplus;</sub> / R<sub>s,&oplus;</sub> = 7.18 &times; 10<sup>8</sup>",
        "11.19 km&middot;s<sup>&minus;1</sup> (0.0037% c)",
      ],
      [
        "Black Hole ISCO Boundary",
        "q = 3.00 (r = 3.0 R<sub>s</sub>)",
        `${Math.round(v3KmS).toLocaleString()} km&middot;s<sup>&minus;1</sup> (57.74% c)`,
      ],
      [
        "Black Hole Reference Checkpoint",
        "q = 2.00 (r = 2.0 R<sub>s</sub>)",
        `${Math.round(v2KmS).toLocaleString()} km&middot;s<sup>&minus;1</sup> (70.71% c)`,
      ],
      [
        "Black Hole Photon Sphere",
        "q = 1.50 (r = 1.5 R<sub>s</sub>)",
        `${Math.round(v15KmS).toLocaleString()} km&middot;s<sup>&minus;1</sup> (81.65% c)`,
      ],
      [
        "<strong>Event Horizon</strong> (Causal Boundary)",
        "q = 1.00 (r = 1.0 R<sub>s</sub>)",
        "Unavailable for stationary launcher (v<sub>esc</sub> &rarr; c limit)",
      ],
    ]);

    document.getElementById("proof-mass-lbl").textContent = `${activeModel.name}`;
    const activeMassEl = document.getElementById("proof-active-mass");
    if (activeMassEl) activeMassEl.textContent = `${activeModel.name} · ${massStr} M☉ · Rₛ = ${formatPhysicalDist(rsKm)}`;

    document.getElementById("proof-time-earth").innerHTML = calcRowsHtml([
      ["Surface Ratio q = R<sub>&oplus;</sub> / R<sub>s,&oplus;</sub>", "7.183 &times; 10<sup>8</sup>"],
      ["Metric Factor d&tau; / dt", "0.999999999304&times;"],
      ["60.00 s Distant Reference", "59.99999996 s"],
      ["Annual Relativistic Lag", "&minus;0.0220 s / year"],
      ["GPS Orbit Net Offset (Ashby 2003)", "+38.6 &mu;s / day"],
    ]);

    document.getElementById("proof-time-bh").innerHTML = calcRowsHtml([
      [`q = 3.00 ISCO (${(3.0 * rsKm).toFixed(1)} km)`, `${t60q3.toFixed(2)} s / 60 s (&minus;11.01 s)`],
      [`q = 2.00 (${rs2Km.toFixed(1)} km)`, `${t60q2.toFixed(2)} s / 60 s (&minus;17.57 s)`],
      [`q = 1.50 Photon Sphere`, `${t60q15.toFixed(2)} s / 60 s (&minus;25.36 s)`],
      [`q = 1.01 (${(1.01 * rsKm).toFixed(1)} km)`, `${t60q101.toFixed(2)} s / 60 s (&minus;54.03 s)`],
      ["Star S2 @ Sgr A* (GRAVITY 2018)", "7,650 km&middot;s<sup>&minus;1</sup> (2.55% c)"],
    ]);

    const elOptics = document.getElementById("proof-optics");
    if (elOptics) {
      const bCritKm = 1.5 * Math.sqrt(3) * rsKm;
      elOptics.innerHTML = calcRowsHtml([
        [
          `<strong>Active Model</strong> (${massStr} M<sub>&#9737;</sub>) Shadow Radius`,
          "b<sub>crit</sub> = 2.5981 R<sub>s</sub>",
          `${bCritKm.toFixed(2)} km (diameter ${(2 * bCritKm).toFixed(2)} km)`,
        ],
        [
          "Weak-Field Light Bending (at b = 10 R<sub>s</sub>)",
          "&Delta;&theta; = 4GM / (c&sup2;b) = 2R<sub>s</sub> / b",
          "0.2000 rad (11.46&deg;)",
        ],
        [
          "Solar Limb Deflection (1.0 M<sub>&#9737;</sub>, R<sub>&#9737;</sub>)",
          "&Delta;&theta;<sub>&#9737;</sub> = 4GM<sub>&#9737;</sub> / (c&sup2;R<sub>&#9737;</sub>)",
          "1.7512 arcsec (8.49 &times; 10<sup>&minus;6</sup> rad)",
        ],
        [
          "<strong>Sagittarius A*</strong> EHT Ring (2022, ApJL 930)",
          "4.297 &times; 10<sup>6</sup> M<sub>&#9737;</sub> @ 8,277 pc",
          "51.8 &plusmn; 2.3 &mu;as",
        ],
        [
          "<strong>M87*</strong> EHT Shadow Ring (2019, ApJL 875)",
          "6.5 &times; 10<sup>9</sup> M<sub>&#9737;</sub> @ 16.8 Mpc",
          "42.0 &plusmn; 3.0 &mu;as",
        ],
      ]);
    }

    const elRealBhs = document.getElementById("proof-real-bhs");
    if (elRealBhs) {
      const realCompare = [
        [`<strong>Active Model</strong> (${activeModel.name} &middot; ${massStr} M<sub>&#9737;</sub>)`, activeMassSolar],
        ["<strong>Gaia BH1</strong> &middot; 9.62 &plusmn; 0.18 M<sub>&#9737;</sub> (El-Badry 2023)", 9.62],
        ["<strong>Cygnus X-1</strong> &middot; 21.2 &plusmn; 2.2 M<sub>&#9737;</sub> (Miller-Jones 2021)", 21.2],
        ["<strong>Gaia BH3</strong> &middot; 32.70 &plusmn; 0.82 M<sub>&#9737;</sub> (Panuzzo 2024)", 32.7],
        ["<strong>GW150914</strong> &middot; 62 &plusmn; 4 M<sub>&#9737;</sub> (Abbott / LIGO 2016)", 62.0],
        ["<strong>Sagittarius A*</strong> &middot; 4.297 &times; 10<sup>6</sup> M<sub>&#9737;</sub> (GRAVITY / EHT)", 4.297e6],
        ["<strong>Centaurus A</strong> &middot; 5.5 &times; 10<sup>7</sup> M<sub>&#9737;</sub> (Janssen / EHT 2021)", 5.5e7],
        ["<strong>M87*</strong> &middot; 6.5 &times; 10<sup>9</sup> M<sub>&#9737;</sub> (EHT Collab. 2019)", 6.5e9],
        ["<strong>Holm 15A*</strong> &middot; 4.0 &times; 10<sup>10</sup> M<sub>&#9737;</sub> (Mehrgan 2019)", 4.0e10],
      ];
      elRealBhs.innerHTML = calcRowsHtml(
        realCompare.map(([lbl, mSol]) => {
          const mk = mSol * M_SUN;
          const rsm = (2 * G * mk) / (C * C);
          const rsk = rsm / 1000;
          const rsFmt =
            rsk >= 1e9
              ? `${(rsk / 1e9).toFixed(2)}B km (${(rsk / AU_KM).toFixed(0)} AU)`
              : rsk >= 1e6
                ? `${(rsk / 1e6).toFixed(2)}M km (${(rsk / AU_KM).toFixed(3)} AU)`
                : `${rsk.toFixed(2)} km`;
          const tideG = (((2 * G * mk) / ((2 * rsm) ** 3)) * 2.0) / G_EARTH_STD;
          return [lbl, `R<sub>s</sub> = ${rsFmt}`, formatDossierGHtml(tideG, " g")];
        })
      );
    }
  }

  function updatePlayPauseLabel() {
    const btn = document.getElementById("s4-playpause");
    if (btn) btn.textContent = state.s4.running ? "Pause" : "Start";
  }

  let stageSwitchTimer = null;
  let stageRevealRaf = null;
  let pendingStageTarget = 1;

  function highlightStageNav(targetStage) {
    document.querySelectorAll(".chapter-tab").forEach((tab) => {
      const active = Number(tab.dataset.stage) === targetStage;
      tab.classList.toggle("active", active);
      if (active) tab.setAttribute("aria-current", "step");
      else tab.removeAttribute("aria-current");
    });
    document.getElementById("btn-prev-stage").disabled = targetStage === 1;
    document.getElementById("btn-next-stage").disabled = targetStage === 7;
  }

  function clearStaleGlossaryTip() {
    const tip = document.getElementById("glossary-tooltip");
    if (tip) {
      tip.classList.remove("tip-visible");
      if (typeof tip.hidePopover === "function") {
        try { tip.hidePopover(); } catch (_e) {}
      }
      tip.hidden = true;
    }
    glossaryTipOpen = false;
    glossaryActiveTrigger = null;
  }

  function applyStageNow(clamped, snap3D = true) {
    clearStaleGlossaryTip();
    if (clamped !== 1 && state.s1.focus) {
      setStage1Focus(null);
    }

    state.transition.active = false;
    state.stage = clamped;
    pendingStageTarget = clamped;

    if (showcase3d) {
      showcase3d.setActive(clamped === 6, snap3D);
      if (clamped !== 6 && !state.welcomeOpen) {
        const targets = compute3DTargetsForStage(clamped, performance.now() / 1000);
        showcase3d.setComposedTargets(targets, width, height, snap3D);
      }
    }

    highlightStageNav(clamped);

    document.querySelectorAll(".strip-stage").forEach((panel) => {
      const isStagePanel = panel.hasAttribute("data-stage-panel");
      if (!isStagePanel) {
        panel.hidden = true;
        return;
      }
      const active = Number(panel.dataset.stagePanel) === clamped;
      panel.hidden = !active;
      panel.classList.remove("stage-in-fwd", "stage-in-bwd");
    });
    if (clamped === 1) syncStage1BottomBar(false);

    const hide2D = clamped === 6 || clamped === 7;
    canvas.hidden = hide2D;
    if (hide2D) ctx.clearRect(0, 0, canvas.width, canvas.height);
    s6Hud.hidden = clamped !== 6;

    updateStoryHeader();
    if (physicsModal && physicsModal.open) updateDossierProofs();
    syncAllSliders();
    requestAnimationFrame(measureLayoutBounds);

    if (clamped === 4) syncStage4API(false);
    scheduleSyncCoreState(80);
    if (window.HorizonLab && window.HorizonLab.onStageChange) {
      window.HorizonLab.onStageChange(clamped);
    }
  }

  function setStage(stageNum, isInitial = false) {
    const clamped = Math.max(1, Math.min(7, stageNum));
    if (!isInitial && clamped === pendingStageTarget && !stageSwitchTimer) return;

    // Immediate swap on initial boot, reduced motion, or while Welcome Page covers the stage
    if (isInitial || reducedMotion || state.welcomeOpen || !stageFlash) {
      if (stageSwitchTimer) { clearTimeout(stageSwitchTimer); stageSwitchTimer = null; }
      if (stageRevealRaf) { cancelAnimationFrame(stageRevealRaf); stageRevealRaf = null; }
      if (stageFlash) stageFlash.classList.remove("curtain-in", "curtain-out");
      applyStageNow(clamped, true);
      return;
    }

    pendingStageTarget = clamped;
    // Instant tactile feedback on the topbar chapter tab while the black curtain drops
    highlightStageNav(clamped);

    if (stageSwitchTimer) clearTimeout(stageSwitchTimer);
    if (stageRevealRaf) { cancelAnimationFrame(stageRevealRaf); stageRevealRaf = null; }

    // Phase 1: Crisp pure-black curtain fade-in (zero heavy dual-stage animation burden!)
    stageFlash.classList.remove("curtain-out");
    stageFlash.classList.add("curtain-in");

    stageSwitchTimer = setTimeout(() => {
      stageSwitchTimer = null;
      // Midpoint swap completely hidden behind pure black (instant 3D snap!)
      applyStageNow(pendingStageTarget, true);

      // Phase 2: Wait one painted frame behind black, then smoothly unveil the new chapter
      stageRevealRaf = requestAnimationFrame(() => {
        stageRevealRaf = requestAnimationFrame(() => {
          stageRevealRaf = null;
          stageFlash.classList.remove("curtain-in");
          stageFlash.classList.add("curtain-out");
        });
      });
    }, 140);
  }

  function setMass(newMass) {
    const prevMass = state.massSolar;
    const num = Math.max(1, Math.min(100, Number(newMass)));
    state.massSolar = Math.round(num * 100) / 100;
    const rs = calcRsKm(state.massSolar);
    const label = `${formatMass(state.massSolar)} M☉ · ${rs.toFixed(2)} km`;

    // Trigger smooth expanding gravitational wave pulse across Page 01 spacetime mesh!
    const deltaLog = Math.log10(Math.max(1, state.massSolar)) - Math.log10(Math.max(1, prevMass));
    if (!reducedMotion && Math.abs(deltaLog) > 0.002) {
      state.s1.massWave = 0.0;
      state.s1.massWaveDir = deltaLog >= 0 ? 1 : -1;
      state.s1.massWaveAmp = Math.min(1.0, Math.max(state.s1.massWaveAmp * 0.6, Math.abs(deltaLog) * 2.1 + 0.24));
      if (!state.welcomeOpen && state.stage === 1 && Math.abs(deltaLog) > 0.16 && showcase3d) {
        showcase3d.triggerWarp(Math.max(-0.45, Math.min(0.45, deltaLog * 0.45)));
      }
    } else if (reducedMotion) {
      state.s1.animMass = state.massSolar;
      state.s1.massVel = 0;
      state.s1.massWaveAmp = 0;
    }

    ["slider-mass", "slider-mass-bh"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) {
        el.value = String(state.massSolar);
        syncSliderVisual(el);
      }
    });
    ["val-mass", "val-mass-bh"].forEach((id) => {
      const out = document.getElementById(id);
      if (out) out.textContent = label;
    });
    document.querySelectorAll("[data-mass]").forEach((btn) => {
      btn.classList.toggle("active", Math.abs(Number(btn.dataset.mass) - state.massSolar) < 0.05);
    });

    updateStoryHeader();
    if (physicsModal && physicsModal.open) updateDossierProofs();
    scheduleSyncCoreState(110);
    if (state.stage === 4) syncStage4API(true);
    if (window.HorizonLab && window.HorizonLab.onModelChange) window.HorizonLab.onModelChange();
  }

  // -------------------------------------------------------------------------
  // Stage 2 Launch Physics (Separate Photon vs Massive Rocket v < c)
  // -------------------------------------------------------------------------
  function resetProbes() {
    state.s2.launching = false;
    state.s2.probes.forEach((p) => {
      p.height = 0;
      p.vy = 0;
      p.done = false;
      p.escaped = false;
      p.crashed = false;
      p.flash = 0;
      p.sparks = [];
    });
  }

  function setLaunchKind(kind, autoLaunch = false) {
    state.s2.launchKind = kind === "photon" ? "photon" : "rocket";
    const isPhoton = state.s2.launchKind === "photon";
    const rBtn = document.getElementById("s2-mode-rocket");
    const pBtn = document.getElementById("s2-mode-photon");
    const slider = document.getElementById("slider-speed");
    if (rBtn && pBtn) {
      rBtn.classList.toggle("active", !isPhoton);
      pBtn.classList.toggle("active", isPhoton);
      rBtn.setAttribute("aria-pressed", String(!isPhoton));
      pBtn.setAttribute("aria-pressed", String(isPhoton));
    }
    if (slider) slider.disabled = isPhoton;
    if (isPhoton) {
      document.getElementById("val-speed").textContent = "299,792.46 km/s (Photon c)";
      document.querySelectorAll("[data-speed]").forEach((b) => b.classList.remove("active"));
      document.getElementById("s2-preset-photon")?.classList.add("active");
    } else {
      document.getElementById("s2-preset-photon")?.classList.remove("active");
      setLaunchSpeed(Math.min(299791, state.s2.speedKmS), false);
    }
    if (autoLaunch) launchProbes();
  }

  function launchProbes() {
    resetProbes();
    state.s2.launching = true;
    const isPhoton = state.s2.launchKind === "photon";
    const vLaunchMS = isPhoton ? C : state.s2.speedKmS * 1000.0;
    const mKg = state.massSolar * M_SUN;
    const rsM = HP ? HP.schwarzschildRadius(mKg) : calcRsKm(state.massSolar) * 1000;

    const evEarth = HP
      ? HP.evaluateRadialEscape(HP.M_EARTH, HP.R_EARTH, vLaunchMS, state.s2.launchKind)
      : { escapes: isPhoton || vLaunchMS >= 11186, trajectoryClass: vLaunchMS >= 11186 ? "escaping" : "bound", vEsc_m_s: 11186 };
    const evBh2 = HP
      ? HP.evaluateRadialEscape(mKg, 2.0 * rsM, vLaunchMS, state.s2.launchKind)
      : { escapes: isPhoton || vLaunchMS >= C / Math.SQRT2, trajectoryClass: vLaunchMS >= C / Math.SQRT2 ? "escaping" : "bound", vEsc_m_s: C / Math.SQRT2 };
    const evBh1 = HP
      ? HP.evaluateRadialEscape(mKg, 1.0 * rsM, vLaunchMS, state.s2.launchKind)
      : { available: false, escapes: false, trajectoryClass: "unavailable_causal_boundary" };

    const cfgs = [
      { ratio: vLaunchMS / (evEarth.vEsc_m_s || 11186), escapes: evEarth.escapes, trajClass: evEarth.trajectoryClass },
      { ratio: vLaunchMS / (evBh2.vEsc_m_s || C / Math.SQRT2), escapes: evBh2.escapes, trajClass: evBh2.trajectoryClass },
      { ratio: 0.0, escapes: false, trajClass: evBh1.trajectoryClass },
    ];

    state.s2.probes.forEach((p, idx) => {
      const cfg = cfgs[idx];
      p.escaped = cfg.escapes;
      p.trajClass = cfg.trajClass;
      if (idx === 2) {
        // 1 Rs causal boundary cannot host a stationary launcher
        p.height = 0;
        p.vy = 0;
        p.done = true;
        p.crashed = false;
        return;
      }
      if (cfg.escapes) {
        p.vy = 0.62 + Math.min(0.85, cfg.ratio * 0.12);
      } else {
        const peak = Math.min(0.82, Math.max(0.05, Math.pow(Math.min(0.99, cfg.ratio), 1.35) * 0.85));
        const grav = 1.48;
        p.vy = Math.sqrt(2 * grav * peak);
        p.grav = grav;
      }
    });
  }

  function setLaunchSpeed(speedKmS, autoLaunch = false) {
    if (state.s2.launchKind === "photon") {
      state.s2.launchKind = "rocket";
      document.getElementById("s2-mode-rocket")?.classList.add("active");
      document.getElementById("s2-mode-photon")?.classList.remove("active");
      document.getElementById("s2-preset-photon")?.classList.remove("active");
      const sl = document.getElementById("slider-speed");
      if (sl) sl.disabled = false;
    }
    state.s2.speedKmS = Math.max(0, Math.min(299791, Number(speedKmS)));
    const slider = document.getElementById("slider-speed");
    slider.value = String(Math.round(state.s2.speedKmS));
    syncSliderVisual(slider);

    const pct = (state.s2.speedKmS / 299792.458) * 100;
    const speedTxt =
      state.s2.speedKmS < 100
        ? `${state.s2.speedKmS.toFixed(1)} km/s`
        : `${Math.round(state.s2.speedKmS).toLocaleString()} km/s`;
    const pctTxt = pct < 0.1 ? `${pct.toFixed(3)}% c` : `${pct.toFixed(1)}% c`;
    document.getElementById("val-speed").textContent = `${speedTxt} (${pctTxt})`;

    document.querySelectorAll("[data-speed]").forEach((btn) => {
      btn.classList.toggle("active", Math.abs(Number(btn.dataset.speed) - state.s2.speedKmS) < 1);
    });

    if (autoLaunch) launchProbes();
  }

  // -------------------------------------------------------------------------
  // Event Wiring
  // -------------------------------------------------------------------------
  function wireEvents() {
    document.querySelectorAll(".chapter-tab").forEach((tab) => {
      tab.addEventListener("click", () => setStage(Number(tab.dataset.stage)));
    });
    document.getElementById("btn-prev-stage").addEventListener("click", () => setStage(pendingStageTarget - 1));
    document.getElementById("btn-next-stage").addEventListener("click", () => setStage(pendingStageTarget + 1));

    function toggleFullscreen() {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen?.().catch(() => {});
      } else {
        document.exitFullscreen?.().catch(() => {});
      }
    }
    btnFullscreen.addEventListener("click", toggleFullscreen);

    // Click & Hover Interactive 3D Inspection on Main Page (Stage 01) + Photon Fire on Stage 05
    function hitTestStage1(clientX, clientY) {
      if (state.welcomeOpen || state.stage !== 1 || !lastGlInfo) return null;
      const es = lastGlInfo.earthScreen;
      const bs = lastGlInfo.bhScreen;
      if (es && es.alpha > 0.25) {
        const hitR = Math.max(58, es.r * 1.25);
        if (Math.hypot(clientX - es.cx, clientY - es.cy) <= hitR) return "earth";
      }
      if (bs && bs.alpha > 0.25) {
        const hitR = Math.max(68, bs.shadowPx * 3.1);
        if (Math.hypot(clientX - bs.cx, clientY - bs.cy) <= hitR) return "bh";
      }
      return null;
    }

    document.getElementById("btn-inspect-close").addEventListener("click", () => setStage1Focus(null));

    glCanvas.addEventListener("pointerdown", (e) => {
      if (state.welcomeOpen || state.stage !== 1) return;
      state.s1.dragging = true;
      state.s1.dragMoved = false;
      state.s1.lastPtrX = e.clientX;
      state.s1.lastPtrY = e.clientY;
    });

    window.addEventListener("pointermove", (e) => {
      if (state.welcomeOpen || state.stage !== 1) {
        if (state.s1.hover) {
          state.s1.hover = null;
          glCanvas.classList.remove("can-inspect");
        }
        return;
      }

      if (state.s1.dragging && state.s1.focus) {
        const dx = e.clientX - state.s1.lastPtrX;
        const dy = e.clientY - state.s1.lastPtrY;
        if (Math.hypot(dx, dy) > 2) state.s1.dragMoved = true;
        state.s1.lastPtrX = e.clientX;
        state.s1.lastPtrY = e.clientY;
        state.s1.dragRotX += dx * 0.009;
        state.s1.dragRotY = Math.max(-0.95, Math.min(0.95, state.s1.dragRotY + dy * 0.007));
        return;
      }

      if (!state.s1.focus) {
        const hit = hitTestStage1(e.clientX, e.clientY);
        state.s1.hover = hit;
        glCanvas.classList.toggle("can-inspect", Boolean(hit));
      }
    });

    window.addEventListener("pointerup", () => {
      state.s1.dragging = false;
    });

    glCanvas.addEventListener("click", (e) => {
      if (state.welcomeOpen) return;
      if (state.stage === 1) {
        if (state.s1.dragMoved) {
          state.s1.dragMoved = false;
          return;
        }
        const hit = hitTestStage1(e.clientX, e.clientY);
        if (!state.s1.focus && hit) {
          setStage1Focus(hit);
        } else if (state.s1.focus && !hit) {
          setStage1Focus(null);
        }
        return;
      }
      if (state.stage === 5) {
        state.s5.showRays = true;
        state.s5.rayPulseT = 0;
        const b = document.getElementById("s5-btn-rays");
        if (b) { b.classList.add("active"); b.setAttribute("aria-pressed", "true"); }
      }
    });

    // Welcome Page & Home Brand Navigation
    document.getElementById("btn-home")?.addEventListener("click", () => returnToWelcome());
    document.getElementById("btn-welcome-enter")?.addEventListener("click", () => enterExhibition(1));
    document.getElementById("btn-welcome-presenter")?.addEventListener("click", () => {
      enterExhibition(1);
      setTimeout(() => window.HorizonLab?.startPresentation?.(), 180);
    });
    document.getElementById("btn-welcome-3d")?.addEventListener("click", () => enterExhibition(6));
    document.getElementById("btn-welcome-physics")?.addEventListener("click", () => openPhysicsModal("proof"));
    document.getElementById("btn-welcome-top-physics")?.addEventListener("click", () => openPhysicsModal("proof"));
    document.querySelectorAll("[data-welcome-stage]").forEach((btn) => {
      btn.addEventListener("click", () => enterExhibition(Number(btn.dataset.welcomeStage)));
    });

    // Full-Screen Monochrome Dossier Modal (Architectural Rising Sheet + Top-Layer Exit)
    const tabProof = document.getElementById("tab-proof");
    const tabResearch = document.getElementById("tab-research");
    const tabCode = document.getElementById("tab-code");
    const panelProof = document.getElementById("panel-proof");
    const panelResearch = document.getElementById("panel-research");
    const panelCode = document.getElementById("panel-code");

    const DOC_TAB_ORDER = { proof: 0, research: 1, code: 2 };

    function selectPhysicsTab(which, isInitialOpen = false) {
      const prevIdx = DOC_TAB_ORDER[currentDocTab] ?? 0;
      const nextIdx = DOC_TAB_ORDER[which] ?? 0;
      const animClass = isInitialOpen
        ? "doc-tab-enter"
        : nextIdx >= prevIdx
          ? "doc-tab-enter-fwd"
          : "doc-tab-enter-bwd";
      currentDocTab = which;

      const tabs = [
        [tabProof, panelProof, "proof"],
        [tabResearch, panelResearch, "research"],
        [tabCode, panelCode, "code"],
      ];
      tabs.forEach(([t, p, id]) => {
        const active = id === which;
        t.classList.toggle("active", active);
        t.setAttribute("aria-selected", String(active));
        p.hidden = !active;
        p.classList.remove("doc-tab-enter", "doc-tab-enter-fwd", "doc-tab-enter-bwd");
        if (active && !reducedMotion) {
          void p.offsetWidth;
          p.classList.add(animClass);
        }
      });
      if (docScroll) docScroll.scrollTop = 0;
    }

    async function closePhysicsModal(onRevealStart) {
      if (dossierCoverTimer) { clearTimeout(dossierCoverTimer); dossierCoverTimer = null; }
      dossierCovered = false;
      lastNow = performance.now();
      if (!physicsModal.open || isClosingModal) {
        if (onRevealStart) onRevealStart();
        return;
      }
      isClosingModal = true;
      document.body.classList.remove("dossier-open");
      if (showcase3d) showcase3d.triggerWarp(-0.55);

      // Update destination view behind the sheet so descending curtain unveils it seamlessly
      if (onRevealStart) onRevealStart();

      if (reducedMotion) {
        isClosingModal = false;
        physicsModal.removeAttribute("data-closing");
        if (physicsModal.open) physicsModal.close();
        return;
      }

      if (supportsTopLayerExit()) {
        physicsModal.close();
        const animations = physicsModal.getAnimations({ subtree: true });
        if (animations.length > 0) {
          await Promise.race([
            Promise.allSettled(animations.map((a) => a.finished)),
            new Promise((r) => setTimeout(r, 750)),
          ]);
        }
        isClosingModal = false;
        return;
      }

      // Cross-browser top-layer exit fallback (Safari / Firefox)
      physicsModal.setAttribute("data-closing", "");
      const animations = physicsModal.getAnimations({ subtree: true });
      if (animations.length > 0) {
        await Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 750)),
        ]);
      }
      if (!physicsModal.hasAttribute("data-closing")) {
        isClosingModal = false;
        return;
      }
      physicsModal.removeAttribute("data-closing");
      if (physicsModal.open) physicsModal.close();
      isClosingModal = false;
    }

    document.getElementById("btn-doc-close").addEventListener("click", () => closePhysicsModal());
    physicsModal.addEventListener("cancel", (e) => {
      e.preventDefault();
      closePhysicsModal();
    });

    // Global keyboard shortcuts (Enter on Welcome Page, P to toggle Physics & Papers)
    window.addEventListener("keydown", (e) => {
      const tag = e.target && e.target.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (state.welcomeOpen && !physicsModal.open && e.key === "Enter" && tag !== "BUTTON") {
        e.preventDefault();
        enterExhibition(1);
        return;
      }

      if (!e.metaKey && !e.ctrlKey && !e.altKey && (e.key === "p" || e.key === "P")) {
        e.preventDefault();
        if (physicsModal.open && !isClosingModal) closePhysicsModal();
        else openPhysicsModal("proof");
        return;
      }

      if (!state.welcomeOpen && !physicsModal.open && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (e.key >= "1" && e.key <= "7") {
          setStage(Number(e.key));
        } else if (e.key === "ArrowRight") {
          setStage(pendingStageTarget + 1);
        } else if (e.key === "ArrowLeft") {
          setStage(pendingStageTarget - 1);
        }
      }
    });

    function renderResearchCatalog(data) {
      const spotEl = document.getElementById("research-spotlight");
      if (spotEl && data.spotlight) {
        const sp = data.spotlight;
        const metricsHtml = (sp.metrics || [])
          .map(([k, v]) => `<div class="doc-metric-cell"><span>${escapeHtml(k)}</span><strong>${escapeHtml(v)}</strong></div>`)
          .join("");
        const linksHtml = (sp.links || [])
          .map(
            (l) =>
              `<a class="doc-link" href="${l.url}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.label)}</a>`
          )
          .join("");
        spotEl.hidden = false;
        spotEl.innerHTML =
          `<div class="doc-section-label mono">${escapeHtml(sp.eyebrow)}</div>` +
          `<h2 class="doc-h2">${escapeHtml(sp.title)}</h2>` +
          `<p class="doc-lead">${escapeHtml(sp.summary)}</p>` +
          `<figure class="doc-feature-figure">` +
          `<img src="${sp.image_url}" alt="NASA James Webb Space Telescope 2025 concept of Sagittarius A* magnetic reconnection flares" loading="lazy">` +
          `<figcaption>${escapeHtml(sp.credit)}</figcaption>` +
          `</figure>` +
          `<div class="doc-metrics-bar">${metricsHtml}</div>` +
          `<div class="doc-action-row">` +
          `<div class="doc-link-group">${linksHtml}</div>` +
          `<button type="button" class="doc-btn-solid" id="btn-launch-jwst3d">Launch JWST Sgr A* 3D &rarr;</button>` +
          `</div>`;
        const launchBtn = spotEl.querySelector("#btn-launch-jwst3d");
        if (launchBtn) {
          launchBtn.addEventListener("click", () => {
            closePhysicsModal(() => {
              if (state.welcomeOpen) enterExhibition(6);
              else setStage(6);
              selectStage6Preset("jwst");
            });
          });
        }
      }

      const benchEl = document.getElementById("research-benchmarks");
      const papersEl = document.getElementById("research-papers");
      if (!benchEl || !papersEl) return;

      benchEl.innerHTML = "";
      (data.benchmarks || []).forEach((b) => {
        const tr = document.createElement("tr");
        const gHtml = b.g_2rs_display
          ? escapeHtml(b.g_2rs_display)
          : b.g_2rs_earth_units
            ? formatDossierGHtml(b.g_2rs_earth_units, " g")
            : "&mdash;";
        const tidalBase = b.tidal_2rs_display
          ? escapeHtml(b.tidal_2rs_display)
          : b.tidal_2rs_earth_g
            ? formatDossierGHtml(b.tidal_2rs_earth_g, " g")
            : "&mdash;";
        const tidalHtml = b.tidal_2rs_note
          ? `${tidalBase}<span class="doc-td-sub">${escapeHtml(b.tidal_2rs_note)}</span>`
          : tidalBase;
        const citeHtml = b.paper_short
          ? `<span class="doc-cite-ref">${escapeHtml(b.paper_short)}</span>`
          : "";
        const links = [];
        if (b.doi_url) links.push(`<a class="doc-link" href="${b.doi_url}" target="_blank" rel="noopener noreferrer">DOI ↗</a>`);
        if (b.arxiv_url) links.push(`<a class="doc-link" href="${b.arxiv_url}" target="_blank" rel="noopener noreferrer">arXiv ↗</a>`);

        tr.innerHTML =
          `<td>` +
          `<span class="doc-obj-name">${escapeHtml(b.name)}</span>` +
          `<span class="doc-obj-sub">${escapeHtml(b.category)} &middot; ${escapeHtml(b.distance)}</span>` +
          `<span class="doc-obj-fact">${escapeHtml(b.observed_fact)}</span>` +
          `</td>` +
          `<td class="doc-td-mono doc-td-right">${escapeHtml(b.mass_display)}</td>` +
          `<td class="doc-td-mono doc-td-right">${escapeHtml(b.rs_display)}</td>` +
          `<td class="doc-td-mono doc-td-right">${gHtml}</td>` +
          `<td class="doc-td-mono doc-td-right">${tidalHtml}</td>` +
          `<td><div class="doc-td-actions">${citeHtml}<div class="doc-td-links">${links.join("")}</div></div></td>`;

        if (b.sim_action) {
          const simBtn = document.createElement("button");
          simBtn.type = "button";
          simBtn.className = "doc-btn-outline";
          simBtn.textContent = `${b.sim_action.label} →`;
          simBtn.addEventListener("click", () => {
            closePhysicsModal(() => {
              if (b.sim_action.type === "mass") {
                setMass(b.sim_action.mass_solar);
                const targetSt = b.sim_action.stage || 1;
                if (state.welcomeOpen) enterExhibition(targetSt);
                else setStage(targetSt);
              } else if (b.sim_action.type === "preset3d") {
                if (state.welcomeOpen) enterExhibition(6);
                else setStage(6);
                selectStage6Preset(b.sim_action.preset);
              } else if (b.sim_action.type === "eht") {
                state.s5.showEht = true;
                const ehtBtn = document.getElementById("s5-btn-eht");
                if (ehtBtn) { ehtBtn.classList.add("active"); ehtBtn.setAttribute("aria-pressed", "true"); }
                if (state.welcomeOpen) enterExhibition(5);
                else setStage(5);
              } else if (b.sim_action.stage) {
                if (state.welcomeOpen) enterExhibition(b.sim_action.stage);
                else setStage(b.sim_action.stage);
              }
            });
          });
          tr.querySelector(".doc-td-actions").appendChild(simBtn);
        }

        benchEl.appendChild(tr);
      });

      const bibCountEl = document.getElementById("research-bib-count");
      if (bibCountEl && Array.isArray(data.papers)) {
        bibCountEl.textContent = `PRIMARY BIBLIOGRAPHY · ${data.papers.length} VERIFIED SOURCES`;
      }
      papersEl.innerHTML = "";
      (data.papers || []).forEach((p, idx) => {
        const li = document.createElement("li");
        li.className = "doc-bib-item";
        const numStr = String(idx + 1).padStart(2, "0");
        const linkPills = (p.links || [])
          .map(
            (l) =>
              `<a class="doc-link" href="${l.url}" target="_blank" rel="noopener noreferrer">${escapeHtml(l.label)}</a>`
          )
          .join("");
        li.innerHTML =
          `<div class="doc-bib-num">${numStr}</div>` +
          `<div class="doc-bib-body">` +
          `<span class="doc-bib-tag">${escapeHtml(p.tag)}</span>` +
          `<h3 class="doc-bib-title">${escapeHtml(p.title)}</h3>` +
          `<p class="doc-bib-authors">${escapeHtml(p.authors)} &mdash; <em>${escapeHtml(p.venue)}</em></p>` +
          `<p class="doc-bib-finding">${escapeHtml(p.finding)}</p>` +
          `<div class="doc-link-group">${linkPills}</div>` +
          `</div>`;
        papersEl.appendChild(li);
      });

      annotateGlossaryTerms(document.getElementById("panel-research"));
    }

    async function ensureResearchLoaded() {
      if (researchCatalogLoaded) return;
      try {
        const { ok, data } = await fetchJson("/api/research");
        if (ok && data && Array.isArray(data.benchmarks)) {
          renderResearchCatalog(data);
          researchCatalogLoaded = true;
        }
      } catch (err) {
        const benchEl = document.getElementById("research-benchmarks");
        if (benchEl) benchEl.innerHTML = `<tr><td colspan="6" class="doc-muted">Could not load research catalog: ${escapeHtml(err.message)}</td></tr>`;
      }
    }

    async function openPhysicsModal(initialTab = "proof") {
      if (dossierCoverTimer) { clearTimeout(dossierCoverTimer); dossierCoverTimer = null; }
      dossierCovered = false;
      physicsModal.removeAttribute("data-closing");
      isClosingModal = false;
      updateDossierProofs();
      selectPhysicsTab(initialTab, true);
      if (docScroll) docScroll.scrollTop = 0;
      document.body.classList.add("dossier-open");
      if (showcase3d) showcase3d.triggerWarp(0.55);
      if (!physicsModal.open && typeof physicsModal.showModal === "function") {
        physicsModal.showModal();
      }
      // Pause background WebGL loop once the opaque dossier curtain finishes rising (butter-smooth scrolling!)
      dossierCoverTimer = setTimeout(() => {
        if (physicsModal.open && !isClosingModal) dossierCovered = true;
      }, reducedMotion ? 180 : 620);
      // Guarantee page ALWAYS opens strictly at the very top (preventing browser auto-scroll to focusable links)
      if (docScroll) {
        docScroll.scrollTop = 0;
        docScroll.focus({ preventScroll: true });
        requestAnimationFrame(() => { docScroll.scrollTop = 0; });
      }
      ensureResearchLoaded();
      if (!physicsSourceLoaded) {
        try {
          const { ok, data } = await fetchJson("/api/physics-source");
          if (ok && data.source) {
            physicsSourceRaw = data.source;
            document.getElementById("physics-source-code").innerHTML = renderHighlightedPython(data.source);
            physicsSourceLoaded = true;
          }
        } catch (err) {
          document.getElementById("physics-source-code").textContent = `Could not load physics_formulas.py: ${err.message}`;
        }
      }
    }

    document.getElementById("btn-physics-modal").addEventListener("click", () => openPhysicsModal("proof"));

    const btnCopyCode = document.getElementById("btn-copy-code");
    if (btnCopyCode) {
      btnCopyCode.addEventListener("click", async () => {
        if (!physicsSourceRaw) return;
        try {
          await navigator.clipboard.writeText(physicsSourceRaw);
          btnCopyCode.textContent = "Copied!";
          setTimeout(() => { btnCopyCode.textContent = "Copy Python"; }, 1800);
        } catch (_err) {
          btnCopyCode.textContent = "Copy failed";
          setTimeout(() => { btnCopyCode.textContent = "Copy Python"; }, 1800);
        }
      });
    }

    tabProof.addEventListener("click", () => selectPhysicsTab("proof"));
    tabResearch.addEventListener("click", () => {
      selectPhysicsTab("research");
      ensureResearchLoaded();
    });
    tabCode.addEventListener("click", () => selectPhysicsTab("code"));

    // Stage 1 (Comparison + Earth Close-Up + Black Hole Close-Up bottom bars)
    const sliderMass = document.getElementById("slider-mass");
    sliderMass.addEventListener("input", () => setMass(sliderMass.value));
    const sliderMassBh = document.getElementById("slider-mass-bh");
    if (sliderMassBh) sliderMassBh.addEventListener("input", () => setMass(sliderMassBh.value));
    document.querySelectorAll("[data-mass]").forEach((btn) => {
      btn.addEventListener("click", () => setMass(btn.dataset.mass));
    });
    const toggleRings = document.getElementById("s1-toggle-rings");
    toggleRings.addEventListener("click", () => {
      state.s1.showRings = !state.s1.showRings;
      toggleRings.classList.toggle("active", state.s1.showRings);
      toggleRings.setAttribute("aria-pressed", String(state.s1.showRings));
    });

    document.getElementById("s1-earth-back").addEventListener("click", () => setStage1Focus(null));
    document.getElementById("s1-earth-crush").addEventListener("click", () => {
      state.s1.earthCrushed = !state.s1.earthCrushed;
      state.s1.crushShock = 1.0;
      if (showcase3d) showcase3d.triggerWarp(state.s1.earthCrushed ? 0.8 : -0.6);
      renderInspectPanel();
    });
    document.getElementById("s1-earth-reset").addEventListener("click", () => {
      state.s1.dragRotX = 0;
      state.s1.dragRotY = 0;
    });
    document.getElementById("s1-earth-to-bh").addEventListener("click", () => setStage1Focus("bh"));

    document.getElementById("s1-bh-back").addEventListener("click", () => setStage1Focus(null));
    document.getElementById("s1-bh-flares").addEventListener("click", () => {
      state.s1.bhFlares = !state.s1.bhFlares;
      renderInspectPanel();
    });
    document.getElementById("s1-bh-jets").addEventListener("click", () => {
      state.s1.bhJets = !state.s1.bhJets;
      renderInspectPanel();
    });
    document.getElementById("s1-bh-to-3d").addEventListener("click", () => {
      setStage1Focus(null);
      setStage(6);
    });

    // Stage 2
    document.getElementById("s2-mode-rocket")?.addEventListener("click", () => setLaunchKind("rocket", false));
    document.getElementById("s2-mode-photon")?.addEventListener("click", () => setLaunchKind("photon", true));
    document.getElementById("s2-preset-photon")?.addEventListener("click", () => setLaunchKind("photon", true));
    const sliderSpeed = document.getElementById("slider-speed");
    sliderSpeed.addEventListener("input", () => setLaunchSpeed(sliderSpeed.value, false));
    document.querySelectorAll("[data-speed]").forEach((btn) => {
      btn.addEventListener("click", () => setLaunchSpeed(btn.dataset.speed, true));
    });
    document.getElementById("s2-launch").addEventListener("click", launchProbes);
    document.getElementById("s2-reset").addEventListener("click", resetProbes);

    // Stage 3
    const sliderS3Q = document.getElementById("slider-s3-q");
    const updateS3Q = (val) => {
      state.s3.q = Math.max(1.05, Math.min(10, Number(val)));
      state.s3.liveQ = state.s3.q;
      state.s3.swallowed = false;
      sliderS3Q.value = String(state.s3.q);
      syncSliderVisual(sliderS3Q);
      document.getElementById("val-s3-q").textContent = `${state.s3.q.toFixed(2)} Rₛ`;
      document.querySelectorAll("[data-s3-q]").forEach((b) => {
        b.classList.toggle("active", Math.abs(Number(b.dataset.s3Q) - state.s3.q) < 0.05);
      });
      updateDossierProofs();
      if (window.HorizonLab && window.HorizonLab.onModelChange) window.HorizonLab.onModelChange();
    };
    window._ehUpdateS3Q = updateS3Q;
    sliderS3Q.addEventListener("input", () => updateS3Q(sliderS3Q.value));
    document.querySelectorAll("[data-s3-q]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.s3.mode = "orbit";
        updateS3Q(btn.dataset.s3Q);
      });
    });
    document.getElementById("s3-mode-drop").addEventListener("click", () => {
      state.s3.mode = "drop";
      if (state.s3.liveQ <= 1.15) state.s3.liveQ = Math.max(4.5, state.s3.q);
      state.s3.swallowed = false;
      state.s3.debris = [];
    });
    document.getElementById("s3-mode-orbit").addEventListener("click", () => {
      state.s3.mode = "orbit";
      state.s3.liveQ = state.s3.q;
      state.s3.swallowed = false;
    });
    document.getElementById("s3-reset").addEventListener("click", () => {
      state.s3.mode = "orbit";
      state.s3.swallowed = false;
      state.s3.debris = [];
      updateS3Q(4.0);
    });

    // Stage 4
    const modeQBtn = document.getElementById("s4-mode-q");
    const modeRBtn = document.getElementById("s4-mode-r");
    const panelQ = document.getElementById("s4-panel-q");
    const panelR = document.getElementById("s4-panel-r");

    function setS4Mode(mode, triggerSync = true) {
      state.s4.mode = mode;
      const isQ = mode === "fixed_q";
      modeQBtn.classList.toggle("active", isQ);
      modeRBtn.classList.toggle("active", !isQ);
      modeQBtn.setAttribute("aria-pressed", String(isQ));
      modeRBtn.setAttribute("aria-pressed", String(!isQ));
      panelQ.hidden = !isQ;
      panelR.hidden = isQ;
      if (triggerSync) syncStage4API(true);
    }
    modeQBtn.addEventListener("click", () => setS4Mode("fixed_q"));
    modeRBtn.addEventListener("click", () => setS4Mode("fixed_r"));

    const sliderS4Q = document.getElementById("slider-s4-q");
    function setS4Q(val) {
      state.s4.q = Math.max(1.01, Math.min(10, Number(val)));
      sliderS4Q.value = String(state.s4.q);
      syncSliderVisual(sliderS4Q);
      document.getElementById("val-s4-q").textContent = `${state.s4.q.toFixed(2)} Rₛ`;
      document.querySelectorAll("[data-s4-q]").forEach((btn) => {
        btn.classList.toggle("active", Math.abs(Number(btn.dataset.s4Q) - state.s4.q) < 0.005);
      });
      syncStage4API(true);
    }
    window._ehSetS4Q = setS4Q;
    sliderS4Q.addEventListener("input", () => setS4Q(sliderS4Q.value));
    document.querySelectorAll("[data-s4-q]").forEach((btn) => {
      btn.addEventListener("click", () => setS4Q(btn.dataset.s4Q));
    });

    const inputS4R = document.getElementById("input-s4-r");
    inputS4R.addEventListener("input", () => {
      state.s4.rKm = Number(inputS4R.value);
      syncStage4API(true);
    });

    document.getElementById("s4-fixedr-5").addEventListener("click", () => {
      state.s4.rKm = 100;
      inputS4R.value = "100";
      setS4Mode("fixed_r", false);
      state.s4.distantT = 60.0;
      state.s4.running = false;
      setMass(5);
    });
    document.getElementById("s4-fixedr-10").addEventListener("click", () => {
      state.s4.rKm = 100;
      inputS4R.value = "100";
      setS4Mode("fixed_r", false);
      state.s4.distantT = 60.0;
      state.s4.running = false;
      setMass(10);
    });
    document.getElementById("s4-test-invalid").addEventListener("click", () => {
      state.s4.rKm = 25;
      inputS4R.value = "25";
      setS4Mode("fixed_r", false);
      setMass(10);
    });

    document.getElementById("s4-playpause").addEventListener("click", () => {
      if (!state.s4.valid) return;
      state.s4.running = !state.s4.running;
      updatePlayPauseLabel();
    });
    document.getElementById("s4-reset").addEventListener("click", () => {
      state.s4.distantT = 0;
      state.s4.nearbyT = 0;
      state.s4.lastEarthSec = -1;
      state.s4.lastBhSec = -1;
      state.s4.running = false;
      updatePlayPauseLabel();
    });
    document.getElementById("s4-run60").addEventListener("click", async () => {
      await syncStage4API(false);
      if (!state.s4.valid) return;
      state.s4.running = false;
      state.s4.distantT = 60.0;
      state.s4.nearbyT = 60.0 * state.s4.clockRate;
      updatePlayPauseLabel();
    });

    // Stage 5
    const bindToggle = (id, prop, after) => {
      const el = document.getElementById(id);
      el.addEventListener("click", () => {
        state.s5[prop] = !state.s5[prop];
        el.classList.toggle("active", state.s5[prop]);
        el.setAttribute("aria-pressed", String(state.s5[prop]));
        if (after) after();
      });
    };
    bindToggle("s5-btn-disk", "showDisk");
    bindToggle("s5-btn-rays", "showRays");
    bindToggle("s5-btn-jets", "showJets");
    bindToggle("s5-btn-labels", "showLabels");
    bindToggle("s5-btn-eht", "showEht", updateStoryHeader);

    document.getElementById("s5-fire-rays").addEventListener("click", () => {
      state.s5.showRays = true;
      const b = document.getElementById("s5-btn-rays");
      b.classList.add("active");
      b.setAttribute("aria-pressed", "true");
      state.s5.rayPulseT = 0;
    });
    document.getElementById("s5-toggle-spin").addEventListener("click", (e) => {
      state.s5.spinning = !state.s5.spinning;
      e.target.textContent = state.s5.spinning ? "Pause" : "Resume";
    });

    // Stage 6
    function selectStage6Preset(presetName) {
      if (S6_ASTRO_PRESETS[presetName]) {
        state.s6Preset = presetName;
      }
      document.querySelectorAll("[data-cam]").forEach((b) => b.classList.toggle("active", b.dataset.cam === presetName));
      if (showcase3d) {
        showcase3d.setPreset(presetName);
        syncS6ButtonsFromOpts();
      }
      updateStoryHeader();
      updateDossierProofs();
      if (window.HorizonLab && window.HorizonLab.onModelChange) window.HorizonLab.onModelChange();
    }
    window._ehSelectStage6Preset = selectStage6Preset;

    const sliderZoom = document.getElementById("slider-s6-zoom");
    sliderZoom.addEventListener("input", () => {
      syncSliderVisual(sliderZoom);
      if (showcase3d) showcase3d.setDistance(sliderZoom.value);
    });
    document.querySelectorAll("[data-cam]").forEach((btn) => {
      btn.addEventListener("click", () => selectStage6Preset(btn.dataset.cam));
    });

    const bindS6Toggle = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.addEventListener("click", () => {
        if (!showcase3d) return;
        const next = !el.classList.contains("active");
        el.classList.toggle("active", next);
        el.setAttribute("aria-pressed", String(next));
        if (key === "autoOrbit") showcase3d.getCam().autoOrbit = next;
        else showcase3d.setOption(key, next);
      });
    };
    bindS6Toggle("s6-disk", "showDisk");
    bindS6Toggle("s6-flares", "showFlares");
    bindS6Toggle("s6-mw", "showGalaxy");
    bindS6Toggle("s6-jets", "showJets");
    bindS6Toggle("s6-eht", "ehtMode");
    bindS6Toggle("s6-orbit", "autoOrbit");

    const s6Ultra = document.getElementById("s6-ultra");
    if (s6Ultra) {
      s6Ultra.addEventListener("click", () => {
        if (!showcase3d) return;
        const next = !s6Ultra.classList.contains("active");
        s6Ultra.classList.toggle("active", next);
        s6Ultra.setAttribute("aria-pressed", String(next));
        showcase3d.setOption("quality", next ? "ultra" : "auto");
      });
    }

    window.addEventListener("resize", resizeCanvas);
  }

  // -------------------------------------------------------------------------
  // Compute Unified 3D WebGL Scene Targets for Stages 01–05
  // -------------------------------------------------------------------------
  function compute3DTargetsForStage(stageNum, time) {
    const r = stageRect;

    // Welcome Page Hero Composition (Live 3D Schwarzschild Black Hole + Glowing Spinning Earth)
    if (state.welcomeOpen) {
      const heroShadow = Math.min(width * 0.14, height * 0.20, 148);
      const heroEarthR = Math.min(width * 0.068, height * 0.105, 76);
      return {
        earth: {
          cx: width * 0.14,
          cy: height * 0.68,
          r: heroEarthR,
          alpha: 0.88,
          rotOffset: 0,
          tilt: 0.05,
          crush: 0,
        },
        bh: {
          cx: width * 0.50,
          cy: height * 0.45,
          shadowPx: heroShadow,
          alpha: 1.0,
          pitch: 0.14 + Math.sin(time * 0.18) * 0.03,
          yaw: Math.sin(time * 0.12) * 0.22,
          tiltZ: -0.15,
          showDisk: true,
          showJets: false,
          flares: 0.62,
          ehtMode: false,
          centaurus: false,
        },
        bh2: null,
      };
    }

    if (stageNum === 1) {
      // Interactive Close-Up Inspection: Zoom into Earth OR Black Hole!
      if (state.s1.focus === "earth") {
        const focusX = width * 0.36;
        const focusY = height * 0.50;
        const bigR = Math.min(width * 0.23, height * 0.34, 240);
        const radius = state.s1.earthCrushed ? 15 : bigR;
        return {
          earth: {
            cx: focusX,
            cy: focusY,
            r: radius,
            alpha: 1.0,
            rotOffset: state.s1.dragRotX,
            tilt: state.s1.dragRotY,
            crush: state.s1.earthCrushed ? 1.0 : 0.0,
          },
          bh: {
            cx: width * 1.18, cy: focusY, shadowPx: 18, alpha: 0.0,
            pitch: 0.16, yaw: 0.0, tiltZ: -0.20, showDisk: true, flares: 0.0,
          },
          bh2: null,
        };
      }

      if (state.s1.focus === "bh") {
        const focusX = width * 0.37;
        const focusY = height * 0.50;
        const massBoost = 0.86 + Math.log10(Math.max(1, state.s1.animMass)) * 0.16;
        const bigShadow = Math.min(width * 0.145, height * 0.19, 142) * massBoost;
        return {
          earth: { cx: -width * 0.22, cy: focusY, r: 40, alpha: 0.0 },
          bh: {
            cx: focusX,
            cy: focusY,
            shadowPx: bigShadow,
            alpha: 1.0,
            pitch: Math.max(-0.9, Math.min(1.25, 0.18 + state.s1.dragRotY)),
            yaw: state.s1.dragRotX + Math.sin(time * 0.22) * 0.12,
            tiltZ: -0.20,
            showDisk: true,
            showJets: state.s1.bhJets,
            flares: state.s1.bhFlares ? 1.15 : 0.48,
            ehtMode: false,
            centaurus: state.s1.bhJets,
          },
          bh2: null,
        };
      }

      const earthX = r.x + r.w * 0.25;
      const bhX = r.x + r.w * 0.75;
      const bodyY = r.y + r.h * 0.37;
      const hoverE = state.s1.hover === "earth" ? 1.07 : 1.0;
      const hoverB = state.s1.hover === "bh" ? 1.07 : 1.0;
      const earthR = Math.min(r.w * 0.118, r.h * 0.225, 102) * hoverE;
      const maxIscoPx = Math.min(r.w * 0.22, r.h * 0.30, 142);
      const rsPx = Math.max(24, Math.min(maxIscoPx / 3, 24 + (state.s1.animMass / 100) * (maxIscoPx / 3 - 18))) * hoverB;
      return {
        earth: { cx: earthX, cy: bodyY, r: earthR, alpha: 1.0, rotOffset: 0, tilt: 0, crush: 0 },
        bh: {
          cx: bhX, cy: bodyY, shadowPx: rsPx * 1.12, alpha: 1.0,
          pitch: 0.17 + Math.sin(time * 0.25) * 0.03,
          yaw: Math.sin(time * 0.18) * 0.16,
          tiltZ: -0.20,
          showDisk: true, showJets: false, flares: 0.45, ehtMode: false, centaurus: false,
        },
        bh2: null,
      };
    }

    if (stageNum === 2) {
      const laneW = r.w / 3;
      const c1 = r.x + laneW * 0.5;
      const c2 = r.x + laneW * 1.5;
      const c3 = r.x + laneW * 2.5;
      return {
        earth: { cx: c1, cy: r.y + r.h + 14, r: Math.min(laneW * 0.42, 100), alpha: 1.0 },
        bh: {
          cx: c2, cy: r.y + r.h - 46, shadowPx: Math.min(laneW * 0.11, 29), alpha: 1.0,
          pitch: 0.20, yaw: time * 0.14, tiltZ: -0.14,
          showDisk: true, showJets: false, ehtMode: false, centaurus: false,
        },
        bh2: { cx: c3, cy: r.y + r.h - 42, shadowPx: Math.min(laneW * 0.125, 34), alpha: 1.0 },
      };
    }

    if (stageNum === 3) {
      const halfW = r.w / 2;
      const eCx = r.x + halfW * 0.5;
      const bhCx = r.x + halfW * 1.5;
      const cy = r.y + r.h * 0.45;
      const orbitR = Math.min(halfW, r.h) * 0.30;
      const maxVisR = Math.min(halfW, r.h) * 0.38;
      const rsPx = Math.max(22, maxVisR / 5.1);
      return {
        earth: { cx: eCx, cy, r: Math.min(62, orbitR * 0.48), alpha: 1.0 },
        bh: {
          cx: bhCx, cy, shadowPx: rsPx * 1.16, alpha: 1.0,
          pitch: 1.06, yaw: time * 0.16, tiltZ: -0.06,
          showDisk: true, showJets: false, ehtMode: false, centaurus: false,
        },
        bh2: null,
      };
    }

    if (stageNum === 4) {
      const clockR = Math.min(r.w * 0.095, r.h * 0.165, 70);
      const clockY = r.y + 26 + clockR;
      const leftX = r.x + r.w * 0.28;
      const rightX = r.x + r.w * 0.72;
      return {
        earth: { cx: leftX, cy: clockY, r: clockR * 1.4, alpha: 0.44 },
        bh: {
          cx: rightX, cy: clockY, shadowPx: clockR * 0.55, alpha: 0.62,
          pitch: 0.18, yaw: time * 0.10, tiltZ: -0.18,
          showDisk: true, showJets: false, ehtMode: false, centaurus: false,
        },
        bh2: null,
      };
    }

    if (stageNum === 7) {
      return {
        earth: null,
        bh: {
          cx: r.x + r.w * 0.5, cy: r.y + r.h * 0.5, shadowPx: Math.min(r.w, r.h) * 0.14, alpha: 0.22,
          pitch: 0.22, yaw: time * 0.08, tiltZ: -0.14,
          showDisk: true, showJets: false, ehtMode: false, centaurus: false,
        },
        bh2: null,
      };
    }

    // Stage 5 — Centered Relativistic Anatomy
    const cx = r.x + r.w * 0.5;
    const cy = r.y + r.h * 0.50;
    const shadowR = Math.min(r.w, r.h) * 0.155;
    return {
      earth: null,
      bh: {
        cx, cy, shadowPx: shadowR, alpha: 1.0,
        pitch: 0.16,
        yaw: state.s5.spinning ? Math.sin(time * 0.14) * 0.22 : 0.0,
        tiltZ: -0.20,
        showDisk: state.s5.showDisk,
        showJets: state.s5.showJets,
        ehtMode: state.s5.showEht,
        centaurus: state.s5.showJets,
      },
      bh2: null,
    };
  }

  // -------------------------------------------------------------------------
  // Editorial Typography & Callout Helpers
  // -------------------------------------------------------------------------
  function drawEditorialStat(cx, y, eyebrow, bigVal, subtext, accent = "#ffffff") {
    const narrow = width < 560;
    const maxW = narrow ? Math.max(145, width * 0.44) : Math.max(240, width * 0.44);
    ctx.save();
    ctx.textAlign = "center";

    ctx.fillStyle = "rgba(255, 255, 255, 0.56)";
    ctx.font = `600 ${narrow ? 8.4 : 10}px "SF Mono", ui-monospace, monospace`;
    ctx.fillText(eyebrow.toUpperCase(), cx, y - (narrow ? 22 : 28), maxW);

    ctx.font = `700 ${narrow ? 20 : stageRect.w < 740 ? 24 : 32}px "Georgia", "Iowan Old Style", serif`;
    ctx.fillStyle = "rgba(0, 0, 0, 0.82)";
    ctx.fillText(bigVal, cx, y + 2, maxW);
    ctx.fillStyle = accent;
    ctx.fillText(bigVal, cx, y, maxW);

    ctx.font = `500 ${narrow ? 9.5 : 12}px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif`;
    ctx.fillStyle = "rgba(0, 0, 0, 0.80)";
    ctx.fillText(subtext, cx, y + (narrow ? 16 : 21.5), maxW);
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.fillText(subtext, cx, y + (narrow ? 15 : 20), maxW);
    ctx.restore();
  }

  function drawMuseumCallout(ax, ay, lx, ly, title, sub, accent, align = "left") {
    ctx.save();
    const elbowX = align === "left" ? lx + 14 : lx - 14;
    ctx.strokeStyle = accent;
    ctx.globalAlpha = 0.58;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(elbowX, ly);
    ctx.lineTo(lx, ly);
    ctx.stroke();

    ctx.globalAlpha = 1;
    ctx.fillStyle = accent;
    ctx.beginPath();
    ctx.arc(ax, ay, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = align;
    ctx.font = '600 12px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
    ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
    ctx.fillText(title, lx, ly - 3.5);
    ctx.fillStyle = "#ffffff";
    ctx.fillText(title, lx, ly - 5);

    if (sub) {
      ctx.font = '500 10.5px "SF Mono", ui-monospace, monospace';
      ctx.fillStyle = "rgba(0, 0, 0, 0.85)";
      ctx.fillText(sub, lx, ly + 12.5);
      ctx.fillStyle = accent;
      ctx.fillText(sub, lx, ly + 11);
    }
    ctx.restore();
  }

  // Reusable zero-GC scratch buffers for Stage 01 spacetime mesh curves
  const _meshBufX = new Float32Array(128);
  const _meshBufY = new Float32Array(128);
  const _meshOut = { x: 0, y: 0, wellE: 0, wellB: 0 };

  // -------------------------------------------------------------------------
  // STAGE 1 — Scale & Warped Spacetime
  // -------------------------------------------------------------------------
  function renderStage1(time, glInfo) {
    const r = stageRect;
    const earthX = glInfo?.earthScreen ? glInfo.earthScreen.cx : r.x + r.w * 0.25;
    const earthY = glInfo?.earthScreen ? glInfo.earthScreen.cy : r.y + r.h * 0.37;
    const earthR = glInfo?.earthScreen ? glInfo.earthScreen.r : Math.min(r.w * 0.118, r.h * 0.225, 102);

    const bhX = glInfo?.bhScreen ? glInfo.bhScreen.cx : r.x + r.w * 0.75;
    const bhY = glInfo?.bhScreen ? glInfo.bhScreen.cy : r.y + r.h * 0.37;
    const rsPx = glInfo?.bhScreen ? glInfo.bhScreen.shadowPx : 36;

    // Close-Up Inspection Mode Overlay (Clean Reticles & Shockwave — Zero Grid Clutter!)
    if (state.s1.focus) {
      if (state.s1.focus === "earth") {
        // Expanding gravitational shockwave ring when crushing/restoring Earth!
        if (state.s1.crushShock > 0) {
          const p = 1.0 - state.s1.crushShock;
          ctx.save();
          ctx.strokeStyle = `rgba(255, 255, 255, ${(state.s1.crushShock * 0.78).toFixed(2)})`;
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.arc(earthX, earthY, 24 + p * 260, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
        ctx.save();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
        ctx.setLineDash([3, 6]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(earthX, earthY, Math.max(42, earthR * 1.14), 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
        ctx.font = '600 10.5px "SF Mono", ui-monospace, monospace';
        ctx.fillText(
          state.s1.earthCrushed ? "8.87 mm SCHWARZSCHILD MARBLE · ESCAPE SPEED = c" : "DRAG TO SPIN 3D EARTH · 6,371 km RADIUS",
          earthX,
          earthY + Math.max(58, earthR * 1.14) + 22
        );
        ctx.restore();
      } else if (state.s1.focus === "bh") {
        const rsKm = calcRsKm(state.massSolar);
        ctx.save();
        ctx.strokeStyle = "rgba(255, 255, 255, 0.36)";
        ctx.setLineDash([2, 6]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(bhX, bhY, rsPx * 1.48, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.textAlign = "center";
        ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
        ctx.font = '600 10.5px "SF Mono", ui-monospace, monospace';
        ctx.fillText(
          `DRAG TO ORBIT 3D HORIZON · Rₛ = ${rsKm.toFixed(2)} km · PHOTON SPHERE ${(1.5 * rsKm).toFixed(1)} km`,
          bhX,
          bhY + rsPx * 1.75 + 24
        );
        ctx.restore();
      }
      return;
    }

    // Ultra-Smooth Sculpted 3D Spacetime Curvature Mesh (Flamm's Paraboloid)
    // Spring-animated mass transitions + expanding gravitational-wave pulse + C1 midpoint Bezier splines
    const gridTop = r.y + r.h * 0.56;
    const statSafeBottom = r.y + r.h - 76;
    const availH = Math.max(84, statSafeBottom - gridTop);
    const planeH = availH * 0.54;
    const animM = Math.max(1, state.s1.animMass);
    const massNorm = Math.log10(animM) / 2.0; // 0.0 (1 M☉) -> 1.0 (100 M☉), spring-smoothed!
    const bhMaxDip = availH * (0.44 + 0.36 * massNorm);
    const bhThroat = 0.122 + 0.058 * massNorm;
    const earthDip = Math.min(20, availH * 0.13);

    const earthU = 0.25;
    const bhU = 0.75;
    const wellV = 0.44;
    const aspectUV = (r.w * 0.94) / Math.max(120, planeH * 2.35);

    const waveAmp = state.s1.massWaveAmp;
    const wavePos = state.s1.massWave * 0.98;
    const waveEnv = waveAmp * Math.pow(Math.max(0, 1.0 - state.s1.massWave), 0.75);

    function projectMesh(u, v) {
      const duE = (u - earthU) * aspectUV;
      const dvE = v - wellV;
      const distE2 = duE * duE + dvE * dvE;
      const wellE = Math.exp(-distE2 / 0.145);

      const duB = (u - bhU) * aspectUV;
      const dvB = v - wellV;
      const distB2 = duB * duB + dvB * dvB;
      const distB = Math.sqrt(distB2);
      const qB = distB / bhThroat;
      const wellB = 1.0 / (1.0 + qB * qB);
      const wideB = Math.exp(-distB2 / (0.30 + 0.14 * massNorm));

      const pinchB = wellB * (1.0 - wellB) * (0.024 + 0.015 * massNorm);
      const uWarped = u - (u - bhU) * pinchB * 1.45 - (u - earthU) * wellE * 0.008;
      const vWarped = v - (v - wellV) * pinchB * 1.15;

      const persp = 0.76 + vWarped * 0.34;
      const x = r.x + r.w * 0.5 + (uWarped - 0.5) * r.w * 0.92 * persp;
      const baseY = gridTop + vWarped * planeH;

      const ambientRipple = Math.sin(distB * 9.5 - time * 1.55) * 0.85 * wideB * (1.0 - wellB * 0.82);
      let massPulse = 0;
      if (waveEnv > 0.004) {
        const dWave = distB - wavePos;
        const band = Math.exp(-(dWave * dWave) / 0.0085);
        massPulse = Math.sin(dWave * 28.0) * 6.8 * band * waveEnv * state.s1.massWaveDir;
      }

      const dipE = earthDip * wellE;
      const dipB = bhMaxDip * (wellB * 0.84 + wideB * 0.16) + ambientRipple + massPulse;

      const rawY = baseY + dipE + dipB;
      const maxY = statSafeBottom - 4;
      const y = rawY > maxY - 20 ? maxY - 20 * Math.exp(-(rawY - (maxY - 20)) / 20) : rawY;

      _meshOut.x = x;
      _meshOut.y = y;
      _meshOut.wellE = wellE;
      _meshOut.wellB = wellB;
      return _meshOut;
    }

    // Zero-allocation C1-smooth midpoint quadratic Bezier path tracer
    function traceSmoothBuf(count, closed = false) {
      if (count < 2) return;
      ctx.beginPath();
      if (closed) {
        ctx.moveTo((_meshBufX[count - 1] + _meshBufX[0]) * 0.5, (_meshBufY[count - 1] + _meshBufY[0]) * 0.5);
        for (let i = 0; i < count; i++) {
          const ni = (i + 1) % count;
          ctx.quadraticCurveTo(
            _meshBufX[i], _meshBufY[i],
            (_meshBufX[i] + _meshBufX[ni]) * 0.5, (_meshBufY[i] + _meshBufY[ni]) * 0.5
          );
        }
        ctx.closePath();
      } else {
        ctx.moveTo(_meshBufX[0], _meshBufY[0]);
        for (let i = 1; i < count - 1; i++) {
          ctx.quadraticCurveTo(
            _meshBufX[i], _meshBufY[i],
            (_meshBufX[i] + _meshBufX[i + 1]) * 0.5, (_meshBufY[i] + _meshBufY[i + 1]) * 0.5
          );
        }
        ctx.lineTo(_meshBufX[count - 1], _meshBufY[count - 1]);
      }
    }

    // Soft glowing well aura inside the Black Hole throat & Earth dimple
    projectMesh(bhU, wellV);
    const bhWellX = _meshOut.x;
    const bhWellY = _meshOut.y;
    projectMesh(earthU, wellV);
    const earthWellX = _meshOut.x;
    const earthWellY = _meshOut.y;

    ctx.save();
    const auraBoost = 0.14 + 0.10 * waveEnv;
    const bhAura = ctx.createRadialGradient(
      bhWellX, bhWellY - bhMaxDip * 0.28, 4,
      bhWellX, bhWellY - bhMaxDip * 0.18, Math.max(76, r.w * (0.13 + 0.04 * massNorm))
    );
    bhAura.addColorStop(0, `rgba(255, 184, 102, ${auraBoost.toFixed(3)})`);
    bhAura.addColorStop(0.45, `rgba(234, 118, 44, ${(auraBoost * 0.38).toFixed(3)})`);
    bhAura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = bhAura;
    ctx.beginPath();
    ctx.ellipse(bhWellX, bhWellY - bhMaxDip * 0.22, r.w * 0.16, Math.max(38, availH * 0.44), 0, 0, Math.PI * 2);
    ctx.fill();

    const eAura = ctx.createRadialGradient(
      earthWellX, earthWellY, 2,
      earthWellX, earthWellY, Math.max(54, r.w * 0.09)
    );
    eAura.addColorStop(0, "rgba(96, 185, 255, 0.10)");
    eAura.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = eAura;
    ctx.beginPath();
    ctx.ellipse(earthWellX, earthWellY, r.w * 0.10, Math.max(20, planeH * 0.32), 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 1. Latitudinal (horizontal) spacetime threads — 15 silky Bezier curves (ZERO heap allocations!)
    const latLines = 15;
    const latSamples = 96;
    for (let iz = 0; iz < latLines; iz++) {
      const v = iz / (latLines - 1);
      const vFade = Math.pow(Math.sin(v * Math.PI), 0.72);
      if (vFade < 0.02) continue;

      let leftX = Infinity;
      let rightX = -Infinity;
      let peakB = 0;
      let peakE = 0;

      for (let s = 0; s <= latSamples; s++) {
        const p = projectMesh(s / latSamples, v);
        _meshBufX[s] = p.x;
        _meshBufY[s] = p.y;
        if (p.x < leftX) leftX = p.x;
        if (p.x > rightX) rightX = p.x;
        if (p.wellB > peakB) peakB = p.wellB;
        if (p.wellE > peakE) peakE = p.wellE;
      }

      traceSmoothBuf(latSamples + 1, false);
      const grad = ctx.createLinearGradient(leftX, 0, rightX, 0);
      const baseA = 0.14 * vFade;
      const eA = (0.14 + 0.17 * peakE) * vFade;
      const bRimA = (0.14 + (0.25 + 0.12 * waveEnv) * Math.min(1, peakB * 1.4)) * vFade;
      const bCoreA = (0.16 + (0.46 + 0.16 * waveEnv) * Math.min(1, peakB * 1.25)) * vFade;

      grad.addColorStop(0.00, "rgba(220, 228, 240, 0)");
      grad.addColorStop(0.10, `rgba(210, 222, 238, ${baseA.toFixed(3)})`);
      grad.addColorStop(0.25, `rgba(130, 206, 255, ${eA.toFixed(3)})`);
      grad.addColorStop(0.46, `rgba(210, 222, 238, ${baseA.toFixed(3)})`);
      grad.addColorStop(0.62, `rgba(248, 178, 108, ${bRimA.toFixed(3)})`);
      grad.addColorStop(0.75, `rgba(255, 220, 162, ${Math.min(0.74, bCoreA).toFixed(3)})`);
      grad.addColorStop(0.88, `rgba(248, 178, 108, ${bRimA.toFixed(3)})`);
      grad.addColorStop(1.00, "rgba(220, 228, 240, 0)");

      ctx.strokeStyle = grad;
      ctx.lineWidth = peakB > 0.35 ? 1.0 : 0.8;
      ctx.stroke();
    }

    // 2. Longitudinal (depth) spacetime threads — 31 silky Bezier curves (ZERO heap allocations!)
    const lonLines = 31;
    const lonSamples = 52;
    for (let ix = 0; ix < lonLines; ix++) {
      const u = ix / (lonLines - 1);
      const uFade = Math.pow(Math.sin(u * Math.PI), 0.62);
      if (uFade < 0.02) continue;

      let minY = Infinity;
      let maxY = -Infinity;
      let peakB = 0;
      let peakE = 0;

      for (let s = 0; s <= lonSamples; s++) {
        const p = projectMesh(u, s / lonSamples);
        _meshBufX[s] = p.x;
        _meshBufY[s] = p.y;
        if (p.y < minY) minY = p.y;
        if (p.y > maxY) maxY = p.y;
        if (p.wellB > peakB) peakB = p.wellB;
        if (p.wellE > peakE) peakE = p.wellE;
      }

      traceSmoothBuf(lonSamples + 1, false);
      const grad = ctx.createLinearGradient(0, minY, 0, Math.max(minY + 1, maxY));
      if (peakB > 0.06) {
        const rimA = (0.15 + (0.20 + 0.10 * waveEnv) * peakB) * uFade;
        const coreA = (0.18 + (0.48 + 0.16 * waveEnv) * Math.min(1, peakB * 1.15)) * uFade;
        grad.addColorStop(0.00, "rgba(248, 178, 108, 0)");
        grad.addColorStop(0.22, `rgba(248, 174, 102, ${rimA.toFixed(3)})`);
        grad.addColorStop(0.66, `rgba(255, 214, 152, ${Math.min(0.72, coreA).toFixed(3)})`);
        grad.addColorStop(1.00, "rgba(248, 178, 108, 0)");
      } else if (peakE > 0.10) {
        const eA = (0.14 + 0.18 * peakE) * uFade;
        grad.addColorStop(0.00, "rgba(130, 206, 255, 0)");
        grad.addColorStop(0.45, `rgba(130, 206, 255, ${eA.toFixed(3)})`);
        grad.addColorStop(1.00, "rgba(130, 206, 255, 0)");
      } else {
        const baseA = 0.14 * uFade;
        grad.addColorStop(0.00, "rgba(210, 222, 238, 0)");
        grad.addColorStop(0.45, `rgba(210, 222, 238, ${baseA.toFixed(3)})`);
        grad.addColorStop(1.00, "rgba(210, 222, 238, 0)");
      }

      ctx.strokeStyle = grad;
      ctx.lineWidth = peakB > 0.35 ? 1.0 : 0.78;
      ctx.stroke();
    }

    // 3. Five concentric Flamm's paraboloid equipotential contour rings descending into the BH throat
    ctx.save();
    const contourLevels = [0.18, 0.35, 0.54, 0.73, 0.88];
    for (let c = 0; c < contourLevels.length; c++) {
      const lvl = contourLevels[c];
      const rad = bhThroat * Math.sqrt((1.0 - lvl) / lvl);
      const segs = 48;
      for (let k = 0; k < segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        const p = projectMesh(bhU + (Math.cos(a) * rad) / aspectUV, wellV + Math.sin(a) * rad);
        _meshBufX[k] = p.x;
        _meshBufY[k] = p.y;
      }
      traceSmoothBuf(segs, true);
      const alpha = (0.13 + lvl * (0.26 + 0.14 * waveEnv)).toFixed(3);
      ctx.strokeStyle = c === contourLevels.length - 1
        ? `rgba(255, 232, 186, ${alpha})`
        : `rgba(255, 174, 96, ${alpha})`;
      ctx.lineWidth = c === contourLevels.length - 1 ? 1.15 : 0.85;
      ctx.stroke();
    }

    // 4. Luminous Expanding Gravitational-Wave Pulse Ring on Mass Change (NO software shadowBlur!)
    if (waveEnv > 0.015) {
      const pulseRad = 0.05 + state.s1.massWave * 0.76;
      const segs = 56;
      let count = 0;
      for (let k = 0; k < segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        const cu = bhU + (Math.cos(a) * pulseRad) / aspectUV;
        const cv = wellV + Math.sin(a) * pulseRad;
        if (cu >= 0.04 && cu <= 0.96 && cv >= 0.03 && cv <= 0.97) {
          const p = projectMesh(cu, cv);
          _meshBufX[count] = p.x;
          _meshBufY[count] = p.y;
          count++;
        }
      }
      if (count > 6) {
        traceSmoothBuf(count, count === segs);
        ctx.strokeStyle = `rgba(255, 186, 102, ${(waveEnv * 0.24).toFixed(3)})`;
        ctx.lineWidth = 4.2;
        ctx.stroke();
        ctx.strokeStyle = `rgba(255, 238, 204, ${(waveEnv * 0.65).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
    }
    ctx.restore();

    const divGrad = ctx.createLinearGradient(0, r.y + 18, 0, r.y + r.h - 18);
    divGrad.addColorStop(0, "rgba(255,255,255,0)");
    divGrad.addColorStop(0.5, "rgba(255,255,255,0.10)");
    divGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.strokeStyle = divGrad;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(r.x + r.w * 0.5, r.y + 18);
    ctx.lineTo(r.x + r.w * 0.5, r.y + r.h - 18);
    ctx.stroke();

    if (state.s1.showRings) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.30)";
      ctx.setLineDash([2, 5]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(earthX, earthY, earthR * 1.18, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      const pulse = 0.65 + 0.35 * Math.sin(time * 2.6);
      ctx.strokeStyle = `rgba(255, 255, 255, ${(0.45 * pulse).toFixed(2)})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(earthX, earthY, 6 + pulse * 3, 0, Math.PI * 2);
      ctx.stroke();

      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
      ctx.font = '500 10.2px "SF Mono", ui-monospace, monospace';
      ctx.fillText("SURFACE 6,371 km  ·  OWN HORIZON 8.87 mm", earthX, earthY - earthR * 1.18 - 11);
      ctx.restore();
    }

    drawEditorialStat(
      earthX,
      r.y + r.h - 32,
      "PLANET EARTH · SURFACE RADIUS",
      "6,371 km",
      "Gentle spacetime dimple · 1.00 g gravity",
      "#ffffff"
    );

    const rsKm = calcRsKm(state.massSolar);
    if (state.s1.showRings) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
      ctx.setLineDash([4, 6]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(bhX, bhY, rsPx * 2.75, 0, Math.PI * 2);
      ctx.stroke();

      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.setLineDash([2, 5]);
      ctx.beginPath();
      ctx.arc(bhX, bhY, rsPx * 1.42, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.textAlign = "center";
      ctx.fillStyle = "rgba(255, 255, 255, 0.84)";
      ctx.font = '500 10.5px "SF Mono", ui-monospace, monospace';
      ctx.fillText(
        `1 Rₛ ${rsKm.toFixed(1)} km   ·   1.5 Rₛ ${(1.5 * rsKm).toFixed(1)} km   ·   3 Rₛ ISCO ${(3 * rsKm).toFixed(1)} km`,
        bhX,
        bhY - rsPx * 2.75 - 12
      );
      ctx.restore();
    }

    drawEditorialStat(
      bhX,
      r.y + r.h - 32,
      `${formatMass(state.massSolar)} M☉ SCHWARZSCHILD HORIZON`,
      `${rsKm.toFixed(2)} km`,
      "Deep spacetime funnel · Billions of g",
      "#ffffff"
    );

    // Interactive Click-to-Inspect Hover Reticle & Discoverable Prompt
    ctx.save();
    ctx.textAlign = "center";
    ctx.font = '600 10px "SF Mono", ui-monospace, monospace';

    const drawInspectHint = (x, y, rad, label, hovered) => {
      if (hovered) {
        ctx.strokeStyle = "rgba(255, 255, 255, 0.75)";
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.arc(x, y, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = hovered ? "#ffffff" : "rgba(255, 255, 255, 0.42)";
      ctx.fillText(label, x, y + rad + 18);
    };

    drawInspectHint(earthX, earthY, earthR * 1.24, state.s1.hover === "earth" ? "CLICK TO ZOOM & INSPECT EARTH ↗" : "CLICK EARTH TO INSPECT 3D", state.s1.hover === "earth");
    drawInspectHint(bhX, bhY, rsPx * 2.86, state.s1.hover === "bh" ? "CLICK TO ZOOM & ORBIT BLACK HOLE ↗" : "CLICK BLACK HOLE TO INSPECT 3D", state.s1.hover === "bh");
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // STAGE 2 — Escape Velocity
  // -------------------------------------------------------------------------
  function updateStage2(dt) {
    if (!state.s2.launching) return;
    state.s2.probes.forEach((p) => {
      if (p.flash > 0) p.flash = Math.max(0, p.flash - dt * 2.1);
      for (let i = p.sparks.length - 1; i >= 0; i--) {
        const sp = p.sparks[i];
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.life -= dt * 1.8;
        if (sp.life <= 0) p.sparks.splice(i, 1);
      }
      if (p.done) return;
      if (p.escaped) {
        p.height += p.vy * dt;
        if (p.height >= 1.06) {
          p.height = 1.06;
          p.done = true;
        }
      } else {
        p.vy -= (p.grav || 1.45) * dt;
        p.height += p.vy * dt;
        if (p.height <= 0) {
          p.height = 0;
          p.vy = 0;
          p.done = true;
          p.crashed = true;
          p.flash = 1.0;
          for (let k = 0; k < 16; k++) {
            const ang = -Math.PI * (0.1 + Math.random() * 0.8);
            const spd = 40 + Math.random() * 110;
            p.sparks.push({ x: 0, y: 0, vx: Math.cos(ang) * spd, vy: Math.sin(ang) * spd, life: 1.0 });
          }
        }
      }
    });
  }

  function renderStage2(time) {
    const r = stageRect;
    const isLight = state.s2.launchKind === "photon";
    const laneW = r.w / 3;

    const lanes = [
      { title: "EARTH SURFACE", req: "v_esc  11.19 km/s", accent: "#38bdf8", type: "earth", probe: state.s2.probes[0] },
      { title: "BLACK HOLE · 2 Rₛ", req: "v_esc  211,985 km/s (70.71% c)", accent: "#fbbf24", type: "bh_outer", probe: state.s2.probes[1] },
      { title: "CAUSAL BOUNDARY · 1 Rₛ", req: "Stationary launcher unavailable (r ≤ Rₛ)", accent: "#fb7185", type: "bh_horizon", probe: state.s2.probes[2] },
    ];

    for (let i = 1; i <= 2; i++) {
      const lx = r.x + i * laneW;
      const g = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(0.5, "rgba(255,255,255,0.10)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.strokeStyle = g;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(lx, r.y);
      ctx.lineTo(lx, r.y + r.h);
      ctx.stroke();
    }

    const escapeY = r.y + 84;
    const launchY = r.y + r.h - 104;
    const trackH = launchY - escapeY;

    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.34)";
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(r.x + 12, escapeY);
    ctx.lineTo(r.x + r.w - 12, escapeY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.font = '600 9.5px "SF Mono", ui-monospace, monospace';
    ctx.textAlign = "right";
    ctx.fillText("ESCAPE VELOCITY THRESHOLD", r.x + r.w - 14, escapeY - 7);
    ctx.restore();

    lanes.forEach((lane, idx) => {
      const bx = r.x + idx * laneW;
      const cx = bx + laneW / 2;

      ctx.save();
      ctx.beginPath();
      ctx.rect(bx, r.y, laneW, r.h);
      ctx.clip();

      ctx.textAlign = "center";
      ctx.fillStyle = "#ffffff";
      ctx.font = '600 12.5px -apple-system, BlinkMacSystemFont, "SF Pro Display", sans-serif';
      ctx.fillText(lane.title, cx, r.y + 18);
      ctx.fillStyle = "rgba(255,255,255,0.56)";
      ctx.font = '500 10.5px "SF Mono", ui-monospace, monospace';
      ctx.fillText(lane.req, cx, r.y + 35);

      ctx.strokeStyle = "rgba(255, 255, 255, 0.10)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(cx, escapeY + 4);
      ctx.lineTo(cx, launchY);
      ctx.stroke();

      for (let t = 1; t <= 4; t++) {
        const ty = launchY - (t / 5) * trackH;
        ctx.beginPath();
        ctx.moveTo(cx - 5, ty);
        ctx.lineTo(cx + 5, ty);
        ctx.stroke();
      }

      const p = lane.probe;
      const clampedH = Math.max(0, Math.min(1.06, p.height));
      const py = launchY - clampedH * trackH;

      if (state.s2.launching && clampedH > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        const tg = ctx.createLinearGradient(cx, py, cx, launchY);
        tg.addColorStop(0, isLight ? "rgba(254, 240, 138, 0.95)" : lane.accent);
        tg.addColorStop(0.65, isLight ? "rgba(251, 191, 36, 0.45)" : "rgba(56, 189, 248, 0.25)");
        tg.addColorStop(1, "rgba(0,0,0,0)");
        ctx.strokeStyle = tg;
        ctx.lineWidth = isLight ? 4.5 : 2.8;
        ctx.beginPath();
        ctx.moveTo(cx, py + 6);
        ctx.lineTo(cx, launchY);
        ctx.stroke();
        ctx.restore();
      }

      ctx.save();
      ctx.translate(cx, py);
      if (isLight) {
        ctx.globalCompositeOperation = "lighter";
        const lg = ctx.createRadialGradient(0, 0, 1, 0, 0, 24);
        lg.addColorStop(0, "#ffffff");
        lg.addColorStop(0.32, "#fde68a");
        lg.addColorStop(1, "rgba(251,191,36,0)");
        ctx.fillStyle = lg;
        ctx.beginPath();
        ctx.arc(0, 0, 24, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = "rgba(254, 240, 138, 0.65)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 10 + (time * 32) % 14, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.fillStyle = "#ffffff";
        ctx.beginPath();
        ctx.moveTo(0, -15);
        ctx.lineTo(6.5, 4);
        ctx.lineTo(3, 9);
        ctx.lineTo(-3, 9);
        ctx.lineTo(-6.5, 4);
        ctx.closePath();
        ctx.fill();
        if (state.s2.launching && !p.done && p.vy > 0) {
          const fl = ctx.createLinearGradient(0, 9, 0, 28);
          fl.addColorStop(0, "#fef08a");
          fl.addColorStop(0.5, "#f97316");
          fl.addColorStop(1, "rgba(249,115,22,0)");
          ctx.fillStyle = fl;
          ctx.beginPath();
          ctx.moveTo(-3.8, 9);
          ctx.lineTo(0, 24 + Math.sin(time * 48) * 4);
          ctx.lineTo(3.8, 9);
          ctx.closePath();
          ctx.fill();
        }
      }
      ctx.restore();

      if (p.flash > 0) {
        ctx.strokeStyle = `rgba(251, 113, 133, ${p.flash.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, launchY, (1.1 - p.flash) * 48 + 8, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (p.sparks.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        p.sparks.forEach((sp) => {
          ctx.fillStyle = `rgba(251, 146, 60, ${sp.life.toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(cx + sp.x, launchY + sp.y, 2.2 * sp.life, 0, Math.PI * 2);
          ctx.fill();
        });
        ctx.restore();
      }

      ctx.font = '600 11px "SF Mono", ui-monospace, monospace';
      if (lane.type === "bh_horizon") {
        ctx.fillStyle = "#fb7185";
        ctx.fillText("● UNAVAILABLE · NO SIGNAL ESCAPES", cx, r.y + 54);
      } else if (state.s2.launching && p.done) {
        if (p.trajClass === "marginal") {
          ctx.fillStyle = "#fbbf24";
          ctx.fillText("● MARGINAL ESCAPE (E ≈ 0)", cx, r.y + 54);
        } else if (p.escaped) {
          ctx.fillStyle = "#34d399";
          ctx.fillText(isLight ? "● PHOTON ESCAPED (REDSHIFTED)" : "● ESCAPING TRAJECTORY", cx, r.y + 54);
        } else {
          ctx.fillStyle = "#fb7185";
          ctx.fillText("● BOUND — PULLED BACK", cx, r.y + 54);
        }
      } else if (!state.s2.launching) {
        ctx.fillStyle = "rgba(255,255,255,0.42)";
        ctx.fillText("STANDBY · PRESS LAUNCH", cx, r.y + 54);
      }

      ctx.restore();
    });
  }

  // -------------------------------------------------------------------------
  // STAGE 3 — Gravity & Tidal Spaghettification
  // -------------------------------------------------------------------------
  function updateStage3(dt) {
    state.s3.earthAngle += dt * 0.85;
    const angSpeed = 0.72 + 2.7 / Math.pow(Math.max(1.05, state.s3.liveQ), 1.32);
    state.s3.angle += dt * angSpeed;

    if (state.s3.mode === "drop") {
      if (!state.s3.swallowed) {
        const fall = state.s3.liveQ > 3.0 ? 0.56 : 0.76 + (3.2 - state.s3.liveQ) * 0.74;
        state.s3.liveQ = Math.max(1.0, state.s3.liveQ - fall * dt);
        if (state.s3.liveQ <= 1.03) {
          state.s3.swallowed = true;
          state.s3.swallowTimer = 1.6;
        }
      } else {
        state.s3.swallowTimer -= dt;
        if (state.s3.swallowTimer <= 0) {
          state.s3.swallowed = false;
          state.s3.liveQ = Math.max(4.5, state.s3.q);
        }
      }
      updateDossierProofs();
    } else {
      state.s3.liveQ = state.s3.q;
      state.s3.swallowed = false;
    }

    if (!state.s3.swallowed && state.s3.liveQ < 3.1 && Math.random() < 0.85) {
      state.s3.debris.push({
        q: state.s3.liveQ + (Math.random() - 0.5) * 0.25,
        angle: state.s3.angle - Math.random() * 0.45,
        life: 1.0,
      });
    }
    for (let i = state.s3.debris.length - 1; i >= 0; i--) {
      const d = state.s3.debris[i];
      d.life -= dt * 0.95;
      d.q = Math.max(1.0, d.q - dt * 0.62);
      d.angle += dt * 2.0;
      if (d.life <= 0) state.s3.debris.splice(i, 1);
    }
  }

  function renderStage3(_time, glInfo) {
    const r = stageRect;
    const halfW = r.w / 2;
    const eCx = glInfo?.earthScreen ? glInfo.earthScreen.cx : r.x + halfW * 0.5;
    const eCy = glInfo?.earthScreen ? glInfo.earthScreen.cy : r.y + r.h * 0.45;
    const bhCx = glInfo?.bhScreen ? glInfo.bhScreen.cx : r.x + halfW * 1.5;
    const bhCy = glInfo?.bhScreen ? glInfo.bhScreen.cy : r.y + r.h * 0.45;

    const divGrad = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
    divGrad.addColorStop(0, "rgba(255,255,255,0)");
    divGrad.addColorStop(0.5, "rgba(255,255,255,0.10)");
    divGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.strokeStyle = divGrad;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(r.x + halfW, r.y);
    ctx.lineTo(r.x + halfW, r.y + r.h);
    ctx.stroke();

    const orbitR = Math.min(halfW, r.h) * 0.30;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.28)";
    ctx.setLineDash([3, 6]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(eCx, eCy, orbitR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    const ex = eCx + Math.cos(state.s3.earthAngle) * orbitR;
    const ey = eCy + Math.sin(state.s3.earthAngle) * orbitR;
    ctx.save();
    ctx.strokeStyle = "rgba(186, 230, 253, 0.52)";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(eCx, eCy, orbitR, state.s3.earthAngle - 0.55, state.s3.earthAngle);
    ctx.stroke();

    const sg = ctx.createRadialGradient(ex, ey, 1, ex, ey, 22);
    sg.addColorStop(0, "#ffffff");
    sg.addColorStop(0.35, "#7dd3fc");
    sg.addColorStop(1, "rgba(56,189,248,0)");
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(ex, ey, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    const q = state.s3.liveQ;
    const lenM = state.s3.lengthM || 2.0;
    const prof = HP ? HP.evaluateTidalProfile(state.massSolar, Math.max(1.01, q), lenM) : null;
    const earthTideStr = prof ? `${prof.earth.tidal_g.toExponential(2)} g` : "3.14e-7 g";
    const earthFieldStr = prof ? `${prof.earth.gN_m_s2.toFixed(2)} m/s² (1.00 g)` : "9.82 m/s² (1.00 g)";

    drawEditorialStat(
      eCx,
      r.y + r.h - 28,
      `EARTH SURFACE REF · ${lenM.toFixed(1)} m TIDAL Δa`,
      earthTideStr,
      `Field g_N = ${earthFieldStr} · Nonzero 1/r³ tide`,
      "#ffffff"
    );

    const gEarth = prof ? prof.gN_g : (G * state.massSolar * M_SUN) / Math.pow(Math.max(1.01, q) * calcRsKm(state.massSolar) * 1000, 2) / G_EARTH_STD;
    const tideG = prof ? prof.tidal_g : 0;
    const hoverStr = prof && prof.hover.available ? `a_hover ${formatCompact(prof.hover.aHover_g, " g")}` : "hover N/A";
    const zoneLabel = prof ? prof.zone.label : `q = ${q.toFixed(2)} Rₛ`;

    const maxVisR = Math.min(halfW, r.h) * 0.38;
    const rsPx = glInfo?.bhScreen ? glInfo.bhScreen.shadowPx : Math.max(22, maxVisR / 5.1);
    const qToPx = (qv) => rsPx * (1.02 + Math.pow((qv - 1) / 9, 0.72) * 3.85);
    const iscoPx = qToPx(3.0);

    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.40)";
    ctx.setLineDash([4, 6]);
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(bhCx, bhCy, iscoPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
    ctx.font = '500 10px "SF Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.fillText("ISCO  3.0 Rₛ", bhCx, bhCy - iscoPx - 9);
    ctx.restore();

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    state.s3.debris.forEach((d) => {
      const dr = qToPx(d.q);
      const dx = bhCx + Math.cos(d.angle) * dr;
      const dy = bhCy + Math.sin(d.angle) * dr;
      ctx.fillStyle = `rgba(251, 146, 60, ${(d.life * 0.85).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(dx, dy, 2.4 * d.life, 0, Math.PI * 2);
      ctx.fill();
    });

    if (!state.s3.swallowed) {
      const sr = qToPx(q);
      const sx = bhCx + Math.cos(state.s3.angle) * sr;
      const sy = bhCy + Math.sin(state.s3.angle) * sr;

      if (q < 3.0) {
        const intensity = Math.min(1, (3.0 - q) / 1.6);
        const tailLen = 0.7 + intensity * 1.6;
        ctx.beginPath();
        for (let i = 0; i <= 26; i++) {
          const frac = i / 26;
          const a = state.s3.angle - frac * tailLen;
          const rq = Math.max(1.02, q - frac * intensity * 0.88);
          const pr = qToPx(rq);
          const px = bhCx + Math.cos(a) * pr;
          const py = bhCy + Math.sin(a) * pr;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = `rgba(251, 146, 60, ${(0.45 + intensity * 0.5).toFixed(2)})`;
        ctx.lineWidth = 5.2 * (1 - intensity * 0.3);
        ctx.lineCap = "round";
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 251, 235, ${(0.6 + intensity * 0.38).toFixed(2)})`;
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }

      const stretch = prof ? prof.schematicStretch : 1.0 + (10 - q) * 0.25;
      const squeeze = 1.0 / Math.sqrt(stretch);
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(state.s3.angle);
      const rx = 8.5 * Math.min(7.8, stretch);
      const ry = 8.5 * Math.max(0.24, squeeze);
      const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, rx * 1.75);
      glow.addColorStop(0, "#ffffff");
      glow.addColorStop(0.35, tideG > 1e4 ? "#fb923c" : "#fde68a");
      glow.addColorStop(1, "rgba(239,68,68,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 1.6, ry * 2.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else {
      ctx.fillStyle = "#fb7185";
      ctx.font = '600 11px "SF Mono", ui-monospace, monospace';
      ctx.textAlign = "center";
      ctx.fillText("● CROSSED EVENT HORIZON (1.0 Rₛ)", bhCx, bhCy - rsPx - 24);
    }
    ctx.restore();

    drawEditorialStat(
      bhCx,
      r.y + r.h - 28,
      `PRIMARY ${lenM.toFixed(1)} m TIDAL Δa · q = ${q.toFixed(2)} Rₛ (${formatMass(state.massSolar)} M☉)`,
      `${formatHero(tideG, " g")}`,
      `Field g_N ${formatCompact(gEarth, " g")} · ${hoverStr} · ${zoneLabel}`,
      "#ffffff"
    );
  }

  // -------------------------------------------------------------------------
  // STAGE 4 — Swiss Chronometers + Relativistic Light-Wave Pulses
  // -------------------------------------------------------------------------
  function updateStage4(dt) {
    for (let i = state.s4.earthPulses.length - 1; i >= 0; i--) {
      state.s4.earthPulses[i] += dt * 1.15;
      if (state.s4.earthPulses[i] > 1) state.s4.earthPulses.splice(i, 1);
    }
    for (let i = state.s4.bhPulses.length - 1; i >= 0; i--) {
      state.s4.bhPulses[i] += dt * 0.95;
      if (state.s4.bhPulses[i] > 1) state.s4.bhPulses.splice(i, 1);
    }

    if (!state.s4.running || !state.s4.valid) return;
    state.s4.distantT += dt;
    state.s4.nearbyT += dt * state.s4.clockRate;

    const curEarthSec = Math.floor(state.s4.distantT);
    if (curEarthSec !== state.s4.lastEarthSec) {
      state.s4.lastEarthSec = curEarthSec;
      state.s4.earthPulses.push(0);
    }
    const curBhSec = Math.floor(state.s4.nearbyT);
    if (curBhSec !== state.s4.lastBhSec) {
      state.s4.lastBhSec = curBhSec;
      state.s4.bhPulses.push(0);
    }
  }

  function drawChronometer(cx, cy, radius, seconds, accent, eyebrow, subtitle, pulses = [], invalid = false) {
    ctx.save();

    pulses.forEach((p) => {
      ctx.strokeStyle = accent;
      ctx.globalAlpha = Math.max(0, (1 - p) * 0.40);
      ctx.lineWidth = 1.5 * (1 - p * 0.5);
      ctx.beginPath();
      ctx.arc(cx, cy, radius + p * radius * 0.72, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.globalAlpha = 1;

    const dial = ctx.createRadialGradient(cx, cy, radius * 0.1, cx, cy, radius);
    dial.addColorStop(0, "rgba(12, 12, 16, 0.76)");
    dial.addColorStop(1, "rgba(0, 0, 0, 0.92)");
    ctx.fillStyle = dial;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = invalid ? "rgba(251, 113, 133, 0.85)" : "rgba(255, 255, 255, 0.28)";
    ctx.lineWidth = 1.35;
    ctx.stroke();

    for (let i = 0; i < 60; i++) {
      const ang = (i / 60) * Math.PI * 2 - Math.PI / 2;
      const major = i % 5 === 0;
      ctx.strokeStyle = major ? "rgba(255, 255, 255, 0.80)" : "rgba(255, 255, 255, 0.20)";
      ctx.lineWidth = major ? 1.5 : 0.8;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(ang) * (radius - (major ? 10 : 5)), cy + Math.sin(ang) * (radius - (major ? 10 : 5)));
      ctx.lineTo(cx + Math.cos(ang) * (radius - 2), cy + Math.sin(ang) * (radius - 2));
      ctx.stroke();
    }

    if (invalid) {
      ctx.fillStyle = "#fb7185";
      ctx.font = '600 13px "SF Mono", ui-monospace, monospace';
      ctx.textAlign = "center";
      ctx.fillText("r ≤ Rₛ", cx, cy - 4);
      ctx.font = "500 10px -apple-system, sans-serif";
      ctx.fillText("INSIDE HORIZON", cx, cy + 12);
    } else {
      const secAng = ((seconds / 60) % 1) * Math.PI * 2 - Math.PI / 2;
      ctx.strokeStyle = accent;
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, radius * 0.76, secAng - 0.35, secAng);
      ctx.stroke();
      ctx.globalAlpha = 1;

      const minAng = ((seconds / 3600) % 1) * Math.PI * 2 - Math.PI / 2;
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.cos(minAng) * (radius * 0.5), cy + Math.sin(minAng) * (radius * 0.5));
      ctx.stroke();

      ctx.strokeStyle = accent;
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      ctx.moveTo(cx - Math.cos(secAng) * 10, cy - Math.sin(secAng) * 10);
      ctx.lineTo(cx + Math.cos(secAng) * (radius * 0.8), cy + Math.sin(secAng) * (radius * 0.8));
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx, cy, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = "center";
    ctx.fillStyle = "rgba(255, 255, 255, 0.58)";
    ctx.font = '600 10px "SF Mono", ui-monospace, monospace';
    ctx.fillText(eyebrow, cx, cy - radius - 14);

    ctx.fillStyle = invalid ? "#fb7185" : "#ffffff";
    ctx.font = '600 32px "SF Mono", ui-monospace, monospace';
    ctx.shadowColor = "rgba(0,0,0,0.9)";
    ctx.shadowBlur = 12;
    ctx.fillText(invalid ? "INVALID" : `${seconds.toFixed(2)}s`, cx, cy + radius + 34);

    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(255, 255, 255, 0.64)";
    ctx.font = '500 11px "SF Mono", ui-monospace, monospace';
    ctx.fillText(subtitle, cx, cy + radius + 52);
    ctx.restore();
  }

  function renderStage4(_time, glInfo) {
    const r = stageRect;
    const clockR = Math.min(r.w * 0.095, r.h * 0.165, 70);
    const clockY = r.y + 26 + clockR;
    const leftX = glInfo?.earthScreen ? glInfo.earthScreen.cx : r.x + r.w * 0.28;
    const rightX = glInfo?.bhScreen ? glInfo.bhScreen.cx : r.x + r.w * 0.72;

    drawChronometer(leftX, clockY, clockR, state.s4.distantT, "#ffffff", "EARTH (DISTANT-REF APPROX)", "Rate ≈ 1.0000×", state.s4.earthPulses);

    const rsKm = calcRsKm(state.massSolar);
    const bhSub = state.s4.valid
      ? `q=${state.s4.q.toFixed(2)} · ${(state.s4.q * rsKm).toFixed(1)} km · ${state.s4.clockRate.toFixed(4)}×`
      : `r = ${state.s4.rKm} km ≤ Rₛ (${rsKm.toFixed(2)} km)`;

    drawChronometer(
      rightX,
      clockY,
      clockR,
      state.s4.nearbyT,
      "#fbbf24",
      `BLACK HOLE · ${formatMass(state.massSolar)} M☉`,
      bhSub,
      state.s4.bhPulses,
      !state.s4.valid
    );

    const midX = r.x + r.w * 0.5;
    const lag = Math.max(0, state.s4.distantT - state.s4.nearbyT);
    ctx.save();
    ctx.textAlign = "center";
    if (state.s4.valid) {
      ctx.fillStyle = "rgba(255,255,255,0.48)";
      ctx.font = '600 9.5px "SF Mono", ui-monospace, monospace';
      ctx.fillText("TIME DILATION", midX, clockY - 18);
      ctx.fillStyle = "#ffffff";
      ctx.font = '600 20px "SF Mono", ui-monospace, monospace';
      ctx.fillText(`${(state.s4.clockRate * 100).toFixed(1)}%`, midX, clockY + 5);
      ctx.fillStyle = "rgba(255,255,255,0.68)";
      ctx.font = '500 11.5px "SF Mono", ui-monospace, monospace';
      ctx.fillText(`−${lag.toFixed(2)}s lag`, midX, clockY + 25);
    } else {
      ctx.fillStyle = "#fb7185";
      ctx.font = '600 11.5px "SF Mono", ui-monospace, monospace';
      ctx.fillText("HORIZON VIOLATION", midX, clockY + 4);
    }
    ctx.restore();

    const chartW = Math.min(720, r.w - 90);
    const chartX = r.x + (r.w - chartW) / 2;
    const chartTop = clockY + clockR + 74;
    const chartH = Math.max(96, r.y + r.h - chartTop - 22);

    ctx.save();
    const qMin = 0.6;
    const qMax = 10.2;
    const mapX = (qv) => chartX + ((qv - qMin) / (qMax - qMin)) * chartW;
    const mapY = (rv) => chartTop + chartH - rv * (chartH - 10);

    ctx.fillStyle = "rgba(251, 113, 133, 0.14)";
    ctx.fillRect(chartX, chartTop, mapX(1.0) - chartX, chartH);

    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(chartX, chartTop + chartH);
    ctx.lineTo(chartX + chartW, chartTop + chartH);
    ctx.stroke();

    ctx.strokeStyle = "rgba(255, 255, 255, 0.42)";
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(chartX, mapY(1.0));
    ctx.lineTo(chartX + chartW, mapY(1.0));
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = "rgba(255, 255, 255, 0.72)";
    ctx.font = '500 9.5px "SF Mono", ui-monospace, monospace';
    ctx.textAlign = "right";
    ctx.fillText("EARTH CLOCK  1.00×", chartX + chartW, mapY(1.0) - 6);

    [
      { q: 1, l: "1 Rₛ", c: "#fb7185" },
      { q: 2, l: "2", c: "rgba(255,255,255,0.52)" },
      { q: 3, l: "3 ISCO", c: "#ffffff" },
      { q: 5, l: "5", c: "rgba(255,255,255,0.52)" },
      { q: 10, l: "10 Rₛ", c: "rgba(255,255,255,0.52)" },
    ].forEach((t) => {
      ctx.fillStyle = t.c;
      ctx.font = '500 9.5px "SF Mono", ui-monospace, monospace';
      ctx.textAlign = "center";
      ctx.fillText(t.l, mapX(t.q), chartTop + chartH + 15);
    });

    const qs = state.clockCurve.q;
    const rates = state.clockCurve.rate;
    if (qs.length > 1) {
      const areaGrad = ctx.createLinearGradient(0, chartTop, 0, chartTop + chartH);
      areaGrad.addColorStop(0, "rgba(255, 255, 255, 0.18)");
      areaGrad.addColorStop(1, "rgba(255, 255, 255, 0)");

      ctx.beginPath();
      ctx.moveTo(mapX(qs[0]), chartTop + chartH);
      for (let i = 0; i < qs.length; i++) ctx.lineTo(mapX(qs[i]), mapY(rates[i]));
      ctx.lineTo(mapX(qs[qs.length - 1]), chartTop + chartH);
      ctx.closePath();
      ctx.fillStyle = areaGrad;
      ctx.fill();

      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < qs.length; i++) {
        const px = mapX(qs[i]);
        const py = mapY(rates[i]);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    if (state.s4.valid) {
      const cq = Math.min(qMax, Math.max(1.01, state.s4.q));
      const dx = mapX(cq);
      const dy = mapY(state.s4.clockRate);

      ctx.fillStyle = "rgba(255, 255, 255, 0.28)";
      ctx.beginPath();
      ctx.arc(dx, dy, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(dx, dy, 4, 0, Math.PI * 2);
      ctx.fill();

      const align = cq > 6.5 ? "right" : "left";
      const off = cq > 6.5 ? -14 : 14;
      ctx.fillStyle = "#ffffff";
      ctx.font = '600 11px "SF Mono", ui-monospace, monospace';
      ctx.textAlign = align;
      ctx.fillText(`q=${state.s4.q.toFixed(2)}  →  ${(60 * state.s4.clockRate).toFixed(2)}s / 60s`, dx + off, dy - 6);
    }
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // STAGE 5 — Relativistic Anatomy & RK4 Light Bending
  // -------------------------------------------------------------------------
  function updateStage5(dt) {
    if (state.s5.spinning) {
      state.s5.rayPulseT = (state.s5.rayPulseT + dt * 0.36) % 1.0;
    }
  }

  function renderStage5(_time, glInfo) {
    const r = stageRect;
    const cx = glInfo?.bhScreen ? glInfo.bhScreen.cx : r.x + r.w * 0.5;
    const cy = glInfo?.bhScreen ? glInfo.bhScreen.cy : r.y + r.h * 0.5;
    const shadowR = glInfo?.bhScreen ? glInfo.bhScreen.shadowPx : Math.min(r.w, r.h) * 0.155;

    if (state.s5.showRays && state.rays.length > 0) {
      ctx.save();
      ctx.globalCompositeOperation = "lighter";

      ctx.strokeStyle = "rgba(255, 255, 255, 0.32)";
      ctx.setLineDash([3, 6]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, shadowR * 1.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      state.rays.forEach((ray) => {
        const pts = ray.points;
        if (!pts || pts.length < 2) return;
        let stroke = "rgba(186, 230, 253, 0.30)";
        let dot = "#ffffff";
        if (ray.outcome === "captured") {
          stroke = "rgba(251, 113, 133, 0.36)";
          dot = "#fecdd3";
        } else if (ray.outcome === "photon_loop") {
          stroke = "rgba(255, 255, 255, 0.72)";
          dot = "#ffffff";
        }

        ctx.strokeStyle = stroke;
        ctx.lineWidth = ray.outcome === "photon_loop" ? 1.6 : 1.0;
        ctx.beginPath();
        for (let i = 0; i < pts.length; i++) {
          const sx = cx + pts[i][0] * shadowR;
          const sy = cy - pts[i][1] * shadowR;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.stroke();

        const idx = Math.min(pts.length - 1, Math.floor(state.s5.rayPulseT * pts.length));
        const tailStart = Math.max(0, idx - 12);
        ctx.strokeStyle = dot;
        ctx.lineWidth = ray.outcome === "photon_loop" ? 2.4 : 1.8;
        ctx.beginPath();
        for (let j = tailStart; j <= idx; j++) {
          const tx = cx + pts[j][0] * shadowR;
          const ty = cy - pts[j][1] * shadowR;
          if (j === tailStart) ctx.moveTo(tx, ty);
          else ctx.lineTo(tx, ty);
        }
        ctx.stroke();

        const px = cx + pts[idx][0] * shadowR;
        const py = cy - pts[idx][1] * shadowR;
        ctx.fillStyle = dot;
        ctx.beginPath();
        ctx.arc(px, py, ray.outcome === "photon_loop" ? 3.4 : 2.3, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.restore();
    }

    if (state.s5.showLabels) {
      const lxLeft = r.x + 12;
      const lxRight = r.x + r.w - 12;

      if (state.s5.showRays) {
        drawMuseumCallout(
          cx + shadowR * 1.12,
          cy - shadowR * 0.94,
          lxRight,
          r.y + 30,
          "Photon Sphere",
          "1.5 Rₛ · UNSTABLE LIGHT ORBITS",
          "#ffffff",
          "right"
        );
      }

      drawMuseumCallout(
        cx - shadowR * 0.72,
        cy - shadowR * 0.68,
        lxLeft,
        r.y + r.h * 0.30,
        state.s5.showEht ? "NASA / EHT M87*" : "Apparent Shadow & Horizon",
        "HORIZON 1.0 Rₛ · SHADOW 2.598 Rₛ",
        "#ffffff",
        "left"
      );

      if (state.s5.showDisk && !state.s5.showEht) {
        drawMuseumCallout(
          cx - shadowR * 2.55,
          cy + shadowR * 0.16,
          lxLeft,
          r.y + r.h - 28,
          "Doppler Beaming",
          "APPROACHING PLASMA BOOSTED",
          "#ffffff",
          "left"
        );
        drawMuseumCallout(
          cx + shadowR * 2.6,
          cy + shadowR * 0.16,
          lxRight,
          r.y + r.h - 28,
          "Innermost Stable Orbit",
          "3.0 Rₛ · RECEDING RED LIMB",
          "#ffffff",
          "right"
        );
      }
    }
  }

  function renderStage2D(stageNum, time, glInfo) {
    if (stageNum === 1) renderStage1(time, glInfo);
    else if (stageNum === 2) renderStage2(time);
    else if (stageNum === 3) renderStage3(time, glInfo);
    else if (stageNum === 4) renderStage4(time, glInfo);
    else if (stageNum === 5) renderStage5(time, glInfo);
  }

  // -------------------------------------------------------------------------
  // 60 FPS Main Loop
  // -------------------------------------------------------------------------
  let lastNow = performance.now();

  function frame(now) {
    // Pause GPU/Canvas work completely while opaque Physics & Papers dossier covers the viewport or tab is hidden
    if (dossierCovered || document.hidden) {
      lastNow = now;
      requestAnimationFrame(frame);
      return;
    }

    const rawMs = now - lastNow;
    const dt = Math.min(0.05, rawMs / 1000);
    lastNow = now;
    const t = now / 1000;

    updateStageRect(dt);

    if (state.transition.active) {
      state.transition.elapsed += dt;
      if (state.transition.elapsed >= state.transition.duration) {
        state.transition.active = false;
      }
    }

    if (state.s1.crushShock > 0) {
      state.s1.crushShock = Math.max(0, state.s1.crushShock - dt * 1.55);
    }

    // Smooth critically-damped harmonic spring for Black Hole mass + spacetime mesh animation
    if (reducedMotion) {
      state.s1.animMass = state.massSolar;
      state.s1.massVel = 0;
      state.s1.massWave = 1.0;
      state.s1.massWaveAmp = 0;
    } else {
      const diff = state.massSolar - state.s1.animMass;
      const stiffness = 56.0;
      const damping = 13.6;
      const acc = diff * stiffness - state.s1.massVel * damping;
      state.s1.massVel += acc * dt;
      state.s1.animMass = Math.max(1.0, state.s1.animMass + state.s1.massVel * dt);
      if (Math.abs(diff) < 0.005 && Math.abs(state.s1.massVel) < 0.005) {
        state.s1.animMass = state.massSolar;
        state.s1.massVel = 0;
      }
      if (state.s1.massWaveAmp > 0.003) {
        state.s1.massWave = Math.min(1.0, state.s1.massWave + dt * 0.92);
        state.s1.massWaveAmp *= Math.exp(-2.15 * dt);
        if (state.s1.massWave >= 1.0 || state.s1.massWaveAmp < 0.004) {
          state.s1.massWaveAmp = 0;
        }
      }
    }
    if (state.stage === 2) updateStage2(dt);
    if (state.stage === 3) updateStage3(dt);
    if (state.stage === 4) updateStage4(dt);
    if (state.stage === 5) updateStage5(dt);
    if (window.HorizonLab && window.HorizonLab.tick) window.HorizonLab.tick(dt);

    let glInfo = null;
    if (showcase3d) {
      if (state.welcomeOpen || state.stage !== 6) {
        const targets = compute3DTargetsForStage(state.stage, t);
        showcase3d.setComposedTargets(targets, width, height);
      }
      glInfo = showcase3d.render(dt, t, rawMs, width, height);
      lastGlInfo = glInfo;
    }

    // Welcome Page mode: render pure live 3D cosmic hero backdrop with zero 2D HUD overlays
    if (state.welcomeOpen) {
      if (!canvas.hidden) {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, width, height);
        if (!showcase3d) {
          ctx.fillStyle = "#000000";
          ctx.fillRect(0, 0, width, height);
        }
        ctx.restore();
      }
      requestAnimationFrame(frame);
      return;
    }

    if (state.stage === 6) {
      if (glInfo && Number.isFinite(glInfo.distRs) && now - lastHudUpdateMs >= 100) {
        lastHudUpdateMs = now;
        const activeModel = getActiveModel();
        const mSol = activeModel.massSolar;
        const rsKm = calcRsKm(mSol);
        const distRs = glInfo.distRs;
        const distKm = distRs * rsKm;
        const rM = distKm * 1000;
        const mKg = mSol * M_SUN;
        const gHere = (G * mKg) / (rM * rM) / G_EARTH_STD;
        const tideHere = (((2 * G * mKg) / (rM * rM * rM)) * 2.0) / G_EARTH_STD;
        const vPctC = Math.sqrt(1.0 / distRs) * 100;
        const clock60 = 60.0 * Math.sqrt(Math.max(0, 1.0 - 1.0 / distRs));

        if (elValS6Zoom) elValS6Zoom.textContent = `${distRs.toFixed(1)} Rₛ`;
        if (elS6HudModel) elS6HudModel.textContent = `${activeModel.name}`;
        if (elS6HudDist) elS6HudDist.textContent = `${distRs.toFixed(1)} Rₛ · ${formatPhysicalDist(distKm)}`;
        if (elS6HudTide) elS6HudTide.textContent = `${formatCompact(tideHere, " g")}`;
        if (elS6HudG) elS6HudG.textContent = `${formatCompact(gHere, " g")}`;
        if (elS6HudV) elS6HudV.textContent = `${vPctC.toFixed(1)}% c`;
        if (elS6HudTau) elS6HudTau.textContent = `${clock60.toFixed(2)} s`;
        if (elS6HudFps) elS6HudFps.textContent = `${glInfo.fps} FPS`;
        if (elSliderZoom && document.activeElement !== elSliderZoom) {
          elSliderZoom.value = glInfo.distRs.toFixed(1);
          syncSliderVisual(elSliderZoom);
        }
        if (elOrbitBtn) {
          elOrbitBtn.classList.toggle("active", glInfo.autoOrbit);
          elOrbitBtn.setAttribute("aria-pressed", String(glInfo.autoOrbit));
        }
      }

      if (!canvas.hidden) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        canvas.hidden = true;
      }

      requestAnimationFrame(frame);
      return;
    }

    if (state.stage === 7) {
      if (!canvas.hidden) {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        canvas.hidden = true;
      }
      requestAnimationFrame(frame);
      return;
    }

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (!showcase3d) {
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, width, height);
    }

    renderStage2D(state.stage, t, glInfo);

    ctx.restore();
    requestAnimationFrame(frame);
  }

  function boot() {
    if (typeof window.createSchwarzschildShowcase === "function") {
      try {
        showcase3d = window.createSchwarzschildShowcase(glCanvas);
      } catch (err) {
        console.error("WebGL 3D engine initialization error:", err);
        showcase3d = null;
      }
    }

    if (!showcase3d) {
      loadAsset(assets.earth, "/assets/earth_globe.png");
      loadAsset(assets.schwarzschild, "/assets/nasa_gsfc_schwarzschild.png");
    }

    window.HorizonApp = Object.freeze({
      getStage: () => state.stage,
      goStage: (n) => setStage(n),
      isWelcomeOpen: () => state.welcomeOpen,
      enterFromWelcome: (n) => enterExhibition(n),
      getActiveModel,
      setStellarMass: (m) => setMass(m),
      getStage3Q: () => state.s3.q,
      setStage3Q: (q) => window._ehUpdateS3Q && window._ehUpdateS3Q(q),
      setStage3Length: (L) => { state.s3.lengthM = Math.max(0.1, Number(L) || 2.0); },
      getStage4State: () => ({ ...state.s4 }),
      setStage4Q: (q) => window._ehSetS4Q && window._ehSetS4Q(q),
      selectStage6Preset: (p) => window._ehSelectStage6Preset && window._ehSelectStage6Preset(p),
    });

    if (window.HorizonLab && window.HorizonLab.init) {
      window.HorizonLab.init();
    }

    resizeCanvas();
    wireEvents();
    initGlossaryTooltips();
    annotateGlossaryTerms(document.getElementById("welcome-screen"));
    annotateGlossaryTerms(document.getElementById("panel-proof"));
    syncAllSliders();
    setStage(1, true);
    setLaunchSpeed(11.2, false);
    fetchRays();
    syncCoreState();

    // Smooth Welcome Page entrance on startup
    requestAnimationFrame(() => {
      document.body.classList.remove("page-entering");
      if (welcomeScreen) welcomeScreen.classList.add("welcome-entered");
      if (showcase3d) showcase3d.triggerWarp(0.45);
    });

    requestAnimationFrame(frame);
  }

  boot();
})();
