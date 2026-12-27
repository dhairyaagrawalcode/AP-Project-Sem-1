/**
 * EVENT HORIZON — Pure SI Relativistic & Newtonian Physics Laboratory Engine
 *
 * Shared, zero-DOM calculation and numerical integration module used by both:
 *   1. Browser frontend (`window.HorizonPhysics` in `static/app.js`)
 *   2. Automated Node unit tests (`require("./static/physics_lab.js")`)
 *
 * Rules enforced:
 *   - Exterior Schwarzschild metric for isolated, uncharged, non-rotating mass
 *     unless a function explicitly models Newtonian gravity.
 *   - Strict SI units (m, kg, s) internally; unit conversions happen only at I/O.
 *   - Reconciled constants matching `physics_formulas.py` & `physics_engine.py`.
 *   - Explicit unavailable states for stationary observers at or inside R_s (q <= 1),
 *     rejecting non-finite or non-positive physical inputs cleanly.
 */

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.HorizonPhysics = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // =========================================================================
  // 1. FUNDAMENTAL PHYSICAL CONSTANTS (CODATA 2022 / IAU 2015 SI Units)
  // =========================================================================
  const G = 6.67430e-11;           // [m^3 kg^-1 s^-2]
  const C = 299792458.0;           // [m s^-1] (exact SI)
  const M_SUN = 1.98847e30;        // [kg]
  const R_SUN = 6.957e8;           // [m] (IAU nominal solar radius)
  const AU_M = 1.495978707e11;     // [m] (exact IAU)
  const M_EARTH = 5.9722e24;       // [kg]
  const R_EARTH = 6.371e6;         // [m]
  const G_EARTH_STD = 9.81;        // [m s^-2] rounded standard reference g
  const G_EARTH_NEWTON = (G * M_EARTH) / (R_EARTH * R_EARTH); // GM_earth / R_earth^2 [m s^-2]
  const SECONDS_PER_YEAR = 365.25 * 86400.0;
  const B_CRIT_RS = 1.5 * Math.sqrt(3.0); // ~2.598076211353316

  // Canonical astronomical presets (shared across Ch. 01, 03, 06 & Physics Dossier)
  const ASTRO_PRESETS = Object.freeze({
    custom_10: { id: "custom_10", name: "10 M☉ Stellar Baseline", massSolar: 10.0, stellar: true },
    gaia_bh1: { id: "gaia_bh1", name: "Gaia BH1", massSolar: 9.62, stellar: true, ref: "El-Badry et al. (2023, MNRAS)" },
    cygnus_x1: { id: "cygnus_x1", name: "Cygnus X-1", massSolar: 21.2, stellar: true, ref: "Miller-Jones et al. (2021, Science)" },
    gaia_bh3: { id: "gaia_bh3", name: "Gaia BH3", massSolar: 32.7, stellar: true, ref: "Panuzzo et al. (2024, A&A)" },
    gw150914: { id: "gw150914", name: "GW150914 Remnant", massSolar: 62.0, stellar: true, ref: "Abbott et al. (2016, PRL)" },
    gw190521: { id: "gw190521", name: "GW190521 Remnant", massSolar: 142.0, stellar: false, ref: "Abbott et al. (2020, PRL)" },
    imbh_1000: { id: "imbh_1000", name: "1,000 M☉ IMBH Benchmark", massSolar: 1000.0, stellar: false, ref: "Theoretical IMBH Scale" },
    sgr_a: { id: "sgr_a", name: "Sagittarius A*", massSolar: 4.297e6, stellar: false, ref: "GRAVITY (2022) & EHT (2022)" },
    centaurus_a: { id: "centaurus_a", name: "Centaurus A", massSolar: 5.5e7, stellar: false, ref: "Janssen et al. (2021, Nat. Astron.)" },
    m87_star: { id: "m87_star", name: "M87*", massSolar: 6.5e9, stellar: false, ref: "EHT Collaboration (2019, ApJL)" },
    holm_15a: { id: "holm_15a", name: "Holm 15A*", massSolar: 4.0e10, stellar: false, ref: "Mehrgan et al. (2019, ApJ)" },
  });

  function isValidPositive(x) {
    return typeof x === "number" && Number.isFinite(x) && x > 0;
  }

  function assertPositive(x, name) {
    if (!isValidPositive(x)) {
      throw new RangeError(`${name} must be a finite positive number (got ${x}).`);
    }
  }

  // =========================================================================
  // 2. CORE SCHWARZSCHILD & NEWTONIAN SCALES (SI Units)
  // =========================================================================
  function solarToKg(massSolar) {
    assertPositive(massSolar, "massSolar");
    return massSolar * M_SUN;
  }

  function gravitationalParameter(massKg) {
    assertPositive(massKg, "massKg");
    return G * massKg;
  }

  function schwarzschildRadius(massKg) {
    assertPositive(massKg, "massKg");
    return (2.0 * G * massKg) / (C * C);
  }

  function schwarzschildRadiusFromSolar(massSolar) {
    return schwarzschildRadius(solarToKg(massSolar));
  }

  function photonSphereRadius(rsM) {
    assertPositive(rsM, "rsM");
    return 1.5 * rsM;
  }

  function iscoRadius(rsM) {
    assertPositive(rsM, "rsM");
    return 3.0 * rsM;
  }

  function apparentShadowRadius(rsM) {
    assertPositive(rsM, "rsM");
    return B_CRIT_RS * rsM;
  }

  function newtonianField(massKg, rM) {
    assertPositive(massKg, "massKg");
    assertPositive(rM, "rM");
    return (G * massKg) / (rM * rM);
  }

  function radialTidalDifferential(massKg, rM, lengthM = 2.0) {
    assertPositive(massKg, "massKg");
    assertPositive(rM, "rM");
    assertPositive(lengthM, "lengthM");
    return (2.0 * G * massKg * lengthM) / (rM * rM * rM);
  }

  function staticHoverAcceleration(massKg, rM) {
    assertPositive(massKg, "massKg");
    assertPositive(rM, "rM");
    const rsM = schwarzschildRadius(massKg);
    const q = rM / rsM;
    if (q <= 1.0) {
      return {
        available: false,
        q,
        rsM,
        aHover_m_s2: null,
        aHover_g: null,
        reason: "No stationary observer can hover at or inside the Event Horizon (r ≤ Rₛ).",
      };
    }
    const gN = newtonianField(massKg, rM);
    const factor = Math.sqrt(1.0 - 1.0 / q);
    const aHover = gN / factor;
    return {
      available: true,
      q,
      rsM,
      aHover_m_s2: aHover,
      aHover_g: aHover / G_EARTH_STD,
      reason: "",
    };
  }

  function stationaryClockFactor(q) {
    if (!Number.isFinite(q) || q <= 0) {
      return {
        available: false,
        factor: null,
        reason: "Dimensionless radius q = r / Rₛ must be a finite positive number.",
      };
    }
    if (q <= 1.0) {
      return {
        available: false,
        factor: null,
        reason: `Stationary clock undefined at q = ${q.toFixed(4)} ≤ 1: no static observer can hover at or inside Rₛ.`,
      };
    }
    return {
      available: true,
      factor: Math.sqrt(1.0 - 1.0 / q),
      reason: "",
    };
  }

  // =========================================================================
  // 3. CHAPTER 01 — COMPRESS EARTH THOUGHT EXPERIMENT & SHELL THEOREM
  // =========================================================================
  const RS_EARTH_EXACT_M = schwarzschildRadius(M_EARTH);

  function compressRadiusFromLogT(t) {
    const clamped = Math.max(0.0, Math.min(1.0, Number(t) || 0.0));
    if (clamped <= 0.0) return R_EARTH;
    if (clamped >= 1.0) return RS_EARTH_EXACT_M;
    return R_EARTH * Math.pow(RS_EARTH_EXACT_M / R_EARTH, clamped);
  }

  function logTFromCompressRadius(radiusM) {
    assertPositive(radiusM, "radiusM");
    if (radiusM >= R_EARTH) return 0.0;
    if (radiusM <= RS_EARTH_EXACT_M) return 1.0;
    return Math.log(radiusM / R_EARTH) / Math.log(RS_EARTH_EXACT_M / R_EARTH);
  }

  function evaluateCompressEarth(radiusM, detectorRadiusM = 1.0e7) {
    assertPositive(radiusM, "radiusM");
    assertPositive(detectorRadiusM, "detectorRadiusM");

    const rsM = RS_EARTH_EXACT_M;
    const compactness = rsM / radiusM;
    const compressionFactor = R_EARTH / radiusM;
    const geomMeanDensity_kg_m3 = (3.0 * M_EARTH) / (4.0 * Math.PI * radiusM * radiusM * radiusM);
    // Detector at 10,000 km is exterior whenever radiusM <= detectorRadiusM
    const detectorExterior = radiusM <= detectorRadiusM;
    const detectorField_m_s2 = detectorExterior
      ? newtonianField(M_EARTH, detectorRadiusM)
      : (G * M_EARTH * radiusM) / Math.pow(detectorRadiusM, 3); // never reached for R <= R_earth

    const epsHorizon = rsM * (1.0 + 1e-12);
    if (radiusM <= epsHorizon) {
      return {
        atHorizon: true,
        insideHorizon: radiusM < rsM * (1.0 - 1e-12),
        massKg: M_EARTH,
        radiusM,
        rsM,
        compactness,
        compressionFactor,
        geomMeanDensity_kg_m3,
        surfaceAvailable: false,
        surfaceField_m_s2: null,
        surfaceField_g: null,
        escapeSpeed_m_s: null,
        escapeSpeed_pct_c: null,
        limitEscapeSpeed_m_s: C,
        statusLabel: "Horizon reached (v_esc → c exterior limit)",
        detectorRadiusM,
        detectorField_m_s2,
        detectorField_g: detectorField_m_s2 / G_EARTH_STD,
      };
    }

    const gSurf = newtonianField(M_EARTH, radiusM);
    const vEsc = Math.sqrt((2.0 * G * M_EARTH) / radiusM);

    return {
      atHorizon: false,
      insideHorizon: false,
      massKg: M_EARTH,
      radiusM,
      rsM,
      compactness,
      compressionFactor,
      geomMeanDensity_kg_m3,
      surfaceAvailable: true,
      surfaceField_m_s2: gSurf,
      surfaceField_g: gSurf / G_EARTH_STD,
      escapeSpeed_m_s: vEsc,
      escapeSpeed_pct_c: (vEsc / C) * 100.0,
      limitEscapeSpeed_m_s: C,
      statusLabel: "Exterior Newtonian / Schwarzschild comparison valid (R > Rₛ)",
      detectorRadiusM,
      detectorField_m_s2,
      detectorField_g: detectorField_m_s2 / G_EARTH_STD,
    };
  }

  // =========================================================================
  // 4. CHAPTER 02 — RADIAL ESCAPE & VELOCITY VERLET ORBITAL MECHANICS
  // =========================================================================
  function evaluateRadialEscape(massKg, rM, launchSpeed_m_s, launchKind = "rocket") {
    assertPositive(massKg, "massKg");
    assertPositive(rM, "rM");
    if (!Number.isFinite(launchSpeed_m_s) || launchSpeed_m_s < 0) {
      throw new RangeError("launchSpeed_m_s must be finite and non-negative.");
    }

    const rsM = schwarzschildRadius(massKg);
    const q = rM / rsM;

    if (q <= 1.0) {
      return {
        available: false,
        q,
        rM,
        rsM,
        launchKind,
        vEsc_m_s: null,
        vEsc_pct_c: null,
        limitVEsc_m_s: C,
        escapes: false,
        trajectoryClass: "unavailable_causal_boundary",
        reason:
          "At or inside the Event Horizon (r ≤ Rₛ), no stationary launcher can exist and no outward signal can reach a distant observer.",
      };
    }

    const vEsc = C / Math.sqrt(q);

    if (launchKind === "photon") {
      return {
        available: true,
        q,
        rM,
        rsM,
        launchKind: "photon",
        launchSpeed_m_s: C,
        vEsc_m_s: vEsc,
        vEsc_pct_c: (vEsc / C) * 100.0,
        escapes: true,
        trajectoryClass: "photon_escaping",
        reason: "Radially outward light escapes from any exterior radius r > Rₛ (redshifted at infinity).",
      };
    }

    // Massive rocket requires v < c strictly
    if (launchSpeed_m_s >= C) {
      return {
        available: false,
        q,
        rM,
        rsM,
        launchKind: "rocket",
        launchSpeed_m_s,
        vEsc_m_s: vEsc,
        vEsc_pct_c: (vEsc / C) * 100.0,
        escapes: false,
        trajectoryClass: "invalid_superluminal_rocket",
        reason: "A massive rocket must satisfy v < c. Switch to Photon mode to test radially outward light at speed c.",
      };
    }

    const relTol = 1e-9;
    const diff = launchSpeed_m_s - vEsc;
    let trajectoryClass = "bound";
    let escapes = false;
    if (Math.abs(diff) <= relTol * vEsc) {
      trajectoryClass = "marginal";
      escapes = true;
    } else if (diff > 0) {
      trajectoryClass = "escaping";
      escapes = true;
    }

    return {
      available: true,
      q,
      rM,
      rsM,
      launchKind: "rocket",
      launchSpeed_m_s,
      vEsc_m_s: vEsc,
      vEsc_pct_c: (vEsc / C) * 100.0,
      speedRatio: launchSpeed_m_s / vEsc,
      specificEnergy_J_kg: 0.5 * launchSpeed_m_s * launchSpeed_m_s - (G * massKg) / rM,
      escapes,
      trajectoryClass,
      reason: "",
    };
  }

  function createVerletOrbitState(params) {
    const massSolar = Number(params.massSolar ?? 10.0);
    const startQ = Number(params.startQ ?? 100.0);
    const speedRatio = Number(params.speedRatio ?? 1.0);
    const angleDeg = Number(params.angleDeg ?? 0.0);
    const stepsPerT0 = Math.max(20, Number(params.stepsPerT0 ?? 1000));
    const cutoffQ = Math.max(2.0, Number(params.cutoffQ ?? 20.0));

    assertPositive(massSolar, "massSolar");
    assertPositive(startQ, "startQ");
    if (!Number.isFinite(speedRatio) || speedRatio < 0) {
      throw new RangeError("speedRatio must be finite and non-negative.");
    }
    if (!Number.isFinite(angleDeg)) {
      throw new RangeError("angleDeg must be finite.");
    }
    if (startQ <= cutoffQ) {
      throw new RangeError(`startQ (${startQ}) must exceed educational weak-field cutoff (${cutoffQ} Rₛ).`);
    }

    const massKg = solarToKg(massSolar);
    const mu = G * massKg;
    const rsM = schwarzschildRadius(massKg);
    const r0 = startQ * rsM;
    const vc = Math.sqrt(mu / r0);
    const vEsc = Math.SQRT2 * vc;
    const T0 = 2.0 * Math.PI * Math.sqrt((r0 * r0 * r0) / mu);
    const dt = T0 / stepsPerT0;

    // Launch at (r0, 0); positive angle outward (+x), tangent along +y
    const v0 = speedRatio * vc;
    const angRad = (angleDeg * Math.PI) / 180.0;
    const vx0 = v0 * Math.sin(angRad);
    const vy0 = v0 * Math.cos(angRad);

    const k0 = 0.5 * (vx0 * vx0 + vy0 * vy0);
    const u0 = -mu / r0;
    const e0 = k0 + u0;
    const h0 = r0 * vy0; // x*vy - y*vx at (r0, 0)

    const conic = classifyNewtonianOrbit({ mu, r0, vc, rsM, cutoffQ, e0, h0, speedRatio, angleDeg });
    const escapeOuterQ = Math.max(450.0, startQ * 5.5);

    const r3 = r0 * r0 * r0;
    const ax0 = (-mu * r0) / r3;
    const ay0 = 0.0;

    return {
      massSolar,
      massKg,
      mu,
      rsM,
      startQ,
      r0,
      vc,
      vEsc,
      T0,
      dt,
      stepsPerT0,
      speedRatio,
      angleDeg,
      cutoffQ,
      cutoffR: cutoffQ * rsM,
      escapeOuterR: escapeOuterQ * rsM,
      conic,
      // Dynamic integration state
      t: 0.0,
      steps: 0,
      x: r0,
      y: 0.0,
      vx: vx0,
      vy: vy0,
      ax: ax0,
      ay: ay0,
      e0,
      h0,
      kinetic: k0,
      potential: u0,
      totalEnergy: e0,
      angMom: h0,
      maxEnergyError: 0.0,
      energyErrorMode: Math.abs(e0) > 1e-6 * vc * vc ? "relative" : "absolute_norm_vc2",
      maxAngMomError: 0.0,
      angMomErrorMode: Math.abs(h0) > 1e-6 * r0 * vc ? "relative" : "absolute_norm_r0vc",
      cumAngle: 0.0,
      measuredPeriod_s: null,
      returnPosErrorRel: null,
      stopped: false,
      stopReason: "",
      trail: [[startQ, 0.0]],
      energyHistory: [{ t: 0.0, rM: r0, rRs: startQ, K: k0, U: u0, E: e0, h: h0 }],
    };
  }

  function classifyNewtonianOrbit({ mu, r0, vc, rsM, cutoffQ, e0, h0 }) {
    const epsE = 1e-7 * (vc * vc);
    const hNorm = Math.abs(h0) / (r0 * vc);
    const disc = Math.max(0.0, 1.0 + (2.0 * e0 * h0 * h0) / (mu * mu));
    const ecc = Math.sqrt(disc);
    const rPeri = hNorm < 1e-8 ? 0.0 : (h0 * h0) / (mu * (1.0 + ecc));

    if (hNorm < 1e-6) {
      return {
        type: e0 >= -epsE ? "radial_escape_or_plunge" : "radial_collision_plunge",
        label: e0 > epsE && Math.abs(h0) < 1e-8 ? "Radial Trajectory (h ≈ 0)" : "Radial Plunge (h ≈ 0, Not an Ordinary Ellipse)",
        eccentricity: 1.0,
        rPeriM: 0.0,
        crossesCutoff: true,
      };
    }

    const crossesCutoff = rPeri <= cutoffQ * rsM;
    if (Math.abs(e0) <= epsE) {
      return {
        type: "marginal_parabola",
        label: "Marginal Escape (Parabola, E ≈ 0)",
        eccentricity: ecc,
        rPeriM: rPeri,
        crossesCutoff,
      };
    }
    if (e0 > epsE) {
      return {
        type: "hyperbola",
        label: "Unbound Escape (Hyperbola, E > 0)",
        eccentricity: ecc,
        rPeriM: rPeri,
        crossesCutoff,
      };
    }

    // Bound (E < -epsE)
    const semiMajor = -mu / (2.0 * e0);
    if (ecc < 1e-4) {
      return {
        type: "circle",
        label: "Circular Orbit (e ≈ 0)",
        eccentricity: ecc,
        semiMajorM: semiMajor,
        rPeriM: rPeri,
        crossesCutoff,
      };
    }
    if (semiMajor < r0) {
      return {
        type: "inner_ellipse",
        label: crossesCutoff ? "Inner Ellipse (Crosses Weak-Field Cutoff)" : "Bound Inner Ellipse (a < r₀)",
        eccentricity: ecc,
        semiMajorM: semiMajor,
        rPeriM: rPeri,
        crossesCutoff,
      };
    }
    return {
      type: "outer_ellipse",
      label: "Bound Outer Ellipse (a > r₀)",
      eccentricity: ecc,
      semiMajorM: semiMajor,
      rPeriM: rPeri,
      crossesCutoff,
    };
  }

  function stepVerletOrbit(st, recordEvery = 4) {
    if (st.stopped) return st;

    const dt = st.dt;
    const prevX = st.x;
    const prevY = st.y;
    const prevT = st.t;

    // 1. Half-kick velocity
    const vxHalf = st.vx + 0.5 * st.ax * dt;
    const vyHalf = st.vy + 0.5 * st.ay * dt;

    // 2. Drift position
    const nextX = prevX + vxHalf * dt;
    const nextY = prevY + vyHalf * dt;
    const nextR2 = nextX * nextX + nextY * nextY;
    const nextR = Math.sqrt(nextR2);

    // 3. Stop BEFORE evaluating invalid strong-field/singular step inside cutoff
    if (!Number.isFinite(nextR) || nextR <= st.cutoffR) {
      st.x = nextX;
      st.y = nextY;
      st.t = prevT + dt;
      st.steps += 1;
      st.stopped = true;
      st.stopReason = `Stopped at educational weak-field cutoff (${st.cutoffQ} Rₛ — Newtonian point-mass model is not valid near the horizon).`;
      st.trail.push([nextX / st.rsM, nextY / st.rsM]);
      return st;
    }

    // 4. Recompute acceleration at new position
    const invR3 = 1.0 / (nextR2 * nextR);
    const nextAx = -st.mu * nextX * invR3;
    const nextAy = -st.mu * nextY * invR3;

    // 5. Finish velocity kick
    const nextVx = vxHalf + 0.5 * nextAx * dt;
    const nextVy = vyHalf + 0.5 * nextAy * dt;
    const nextT = prevT + dt;

    st.x = nextX;
    st.y = nextY;
    st.vx = nextVx;
    st.vy = nextVy;
    st.ax = nextAx;
    st.ay = nextAy;
    st.t = nextT;
    st.steps += 1;

    // Track cumulative swept angle dtheta
    const dTheta = Math.atan2(prevX * nextY - prevY * nextX, prevX * nextX + prevY * nextY);
    st.cumAngle += Math.abs(dTheta);

    // Same-direction angular crossing at y = 0, x > 0, vy > 0 (positive angular momentum) or vy < 0
    if (st.measuredPeriod_s === null && st.cumAngle > Math.PI * 1.25) {
      const forwardSign = st.h0 >= 0 ? 1 : -1;
      const crossed =
        forwardSign > 0
          ? prevY < 0.0 && nextY >= 0.0 && nextX > 0.0 && nextVy > 0.0
          : prevY > 0.0 && nextY <= 0.0 && nextX > 0.0 && nextVy < 0.0;
      if (crossed) {
        const denom = nextY - prevY;
        const alpha = Math.abs(denom) > 1e-30 ? -prevY / denom : 0.0;
        st.measuredPeriod_s = prevT + Math.max(0.0, Math.min(1.0, alpha)) * dt;
      }
    }

    // Exact N-step T0 return-position error check
    if (st.steps === st.stepsPerT0) {
      const dx0 = nextX - st.r0;
      const dy0 = nextY - 0.0;
      st.returnPosErrorRel = Math.hypot(dx0, dy0) / st.r0;
    }

    // Conserved quantities & drift
    const K = 0.5 * (nextVx * nextVx + nextVy * nextVy);
    const U = -st.mu / nextR;
    const E = K + U;
    const h = nextX * nextVy - nextY * nextVx;
    st.kinetic = K;
    st.potential = U;
    st.totalEnergy = E;
    st.angMom = h;

    const eErr =
      st.energyErrorMode === "relative"
        ? Math.abs((E - st.e0) / st.e0)
        : Math.abs(E - st.e0) / (st.vc * st.vc);
    const hErr =
      st.angMomErrorMode === "relative"
        ? Math.abs((h - st.h0) / st.h0)
        : Math.abs(h - st.h0) / (st.r0 * st.vc);

    if (eErr > st.maxEnergyError) st.maxEnergyError = eErr;
    if (hErr > st.maxAngMomError) st.maxAngMomError = hErr;

    if (st.steps % recordEvery === 0) {
      if (st.trail.length < 1800) {
        st.trail.push([nextX / st.rsM, nextY / st.rsM]);
      }
      if (st.energyHistory.length < 600) {
        st.energyHistory.push({ t: nextT, rM: nextR, rRs: nextR / st.rsM, K, U, E, h });
      }
    }

    // Out-of-view / time limit for escaping trajectories
    if (nextR >= st.escapeOuterR && prevX * nextVx + prevY * nextVy > 0) {
      st.stopped = true;
      st.stopReason = `Escaped beyond outer tracking boundary (${(st.escapeOuterR / st.rsM).toFixed(0)} Rₛ).`;
    } else if (nextT >= st.T0 * 12.0) {
      st.stopped = true;
      st.stopReason = "Reached maximum simulation time window (12 T₀).";
    }

    return st;
  }

  function runVerletConvergenceTest(massSolar = 10.0, startQ = 100.0, stepCounts = [100, 500, 1000, 5000]) {
    return stepCounts.map((nSteps) => {
      const st = createVerletOrbitState({
        massSolar,
        startQ,
        speedRatio: 1.0,
        angleDeg: 0.0,
        stepsPerT0: nSteps,
        cutoffQ: 20.0,
      });
      // Step to nSteps + small margin so interpolated 2*pi crossing is guaranteed captured
      const limit = Math.ceil(nSteps * 1.05);
      for (let i = 0; i < limit && !st.stopped; i++) {
        stepVerletOrbit(st, Math.max(1, Math.floor(nSteps / 50)));
        if (st.steps >= nSteps && st.measuredPeriod_s !== null) break;
      }
      const periodErrRel =
        st.measuredPeriod_s !== null ? Math.abs(st.measuredPeriod_s - st.T0) / st.T0 : null;
      return {
        stepsPerT0: nSteps,
        dt_s: st.dt,
        T0_s: st.T0,
        measuredPeriod_s: st.measuredPeriod_s,
        returnPosErrorRel: st.returnPosErrorRel,
        periodErrorRel: periodErrRel,
        maxEnergyDriftRel: st.maxEnergyError,
        maxAngMomDriftRel: st.maxAngMomError,
      };
    });
  }

  // =========================================================================
  // 5. CHAPTER 03 — TIDAL SHEAR, ORBITAL REGIMES & EXPERIMENTS A / B
  // =========================================================================
  function classifySchwarzschildOrbitZone(q) {
    if (!Number.isFinite(q) || q <= 1.0) {
      return {
        code: "inside_horizon",
        canCircularMatterOrbit: false,
        label: "At / Inside Event Horizon (q ≤ 1 — Inevitable Inward Causality)",
      };
    }
    if (Math.abs(q - 1.5) < 1e-6) {
      return {
        code: "photon_sphere",
        canCircularMatterOrbit: false,
        label: "Photon Sphere (q = 1.5 Rₛ — Unstable Light Circular Geodesic Only)",
      };
    }
    if (q < 1.5) {
      return {
        code: "sub_photon_plunge",
        canCircularMatterOrbit: false,
        label: "Inside Photon Sphere (q < 1.5 Rₛ — Radial Sampling / Plunge Only, No Circular Orbit)",
      };
    }
    if (Math.abs(q - 3.0) < 1e-6) {
      return {
        code: "isco_marginal",
        canCircularMatterOrbit: true,
        label: "ISCO Boundary (q = 3.0 Rₛ — Marginally Stable Circular Matter Orbit)",
      };
    }
    if (q < 3.0) {
      return {
        code: "unstable_circular",
        canCircularMatterOrbit: true,
        label: "Unstable Circular Geodesic Zone (1.5 < q < 3.0 Rₛ — Perturbations Depart)",
      };
    }
    return {
      code: "stable_circular",
      canCircularMatterOrbit: true,
      label: "Stable Circular Geodesic Zone (q > 3.0 Rₛ)",
    };
  }

  function evaluateTidalProfile(massSolar, q, lengthM = 2.0, earthOrbitAltKm = 0.0) {
    assertPositive(massSolar, "massSolar");
    assertPositive(q, "q");
    assertPositive(lengthM, "lengthM");

    const massKg = solarToKg(massSolar);
    const rsM = schwarzschildRadius(massKg);
    const rM = q * rsM;

    const gN = newtonianField(massKg, rM);
    const tidal = radialTidalDifferential(massKg, rM, lengthM);
    const hover = staticHoverAcceleration(massKg, rM);
    const zone = classifySchwarzschildOrbitZone(q);

    const earthR = R_EARTH + Math.max(0.0, Number(earthOrbitAltKm) || 0.0) * 1000.0;
    const earthGN = newtonianField(M_EARTH, earthR);
    const earthTidal = radialTidalDifferential(M_EARTH, earthR, lengthM);

    // Bounded, continuous schematic elongation factor driven directly by log10(tidal_g), NOT ISCO threshold
    const tidalG = tidal / G_EARTH_STD;
    const logTide = Math.log10(Math.max(1e-16, tidalG));
    const schematicStretch = 1.0 + 4.8 / (1.0 + Math.exp(-(logTide - 4.2) * 0.85));

    return {
      massSolar,
      massKg,
      rsM,
      rsKm: rsM / 1000.0,
      q,
      rM,
      rKm: rM / 1000.0,
      lengthM,
      gN_m_s2: gN,
      gN_g: gN / G_EARTH_STD,
      tidal_m_s2: tidal,
      tidal_g: tidalG,
      hover,
      zone,
      schematicStretch,
      earth: {
        rM: earthR,
        rKm: earthR / 1000.0,
        isSurface: earthOrbitAltKm <= 0,
        gN_m_s2: earthGN,
        gN_g: earthGN / G_EARTH_STD,
        tidal_m_s2: earthTidal,
        tidal_g: earthTidal / G_EARTH_STD,
      },
      tidalRatioVsEarth: tidal / earthTidal,
    };
  }

  function fitLogLogTidalSlopes(records) {
    if (!Array.isArray(records) || records.length < 2) {
      return {
        valid: false,
        reason: "Record at least two measurements at distinct radii (holding mass M and length L fixed) to fit power-law slopes.",
      };
    }

    const baseM = records[0].massSolar;
    const baseL = records[0].lengthM;
    for (let i = 1; i < records.length; i++) {
      if (
        Math.abs(records[i].massSolar - baseM) > 1e-6 * baseM ||
        Math.abs(records[i].lengthM - baseL) > 1e-6 * baseL
      ) {
        return {
          valid: false,
          reason: "Controlled variables mixed: keep Black Hole mass M and body length L constant across recorded points.",
        };
      }
    }

    const xs = [];
    const yField = [];
    const yTide = [];
    for (const rec of records) {
      if (!isValidPositive(rec.rM) || !isValidPositive(rec.gN_m_s2) || !isValidPositive(rec.tidal_m_s2)) {
        return { valid: false, reason: "All recorded points must have positive physical radius, field, and tidal values." };
      }
      xs.push(Math.log(rec.rM));
      yField.push(Math.log(rec.gN_m_s2));
      yTide.push(Math.log(rec.tidal_m_s2));
    }

    const minX = Math.min(...xs);
    const maxX = Math.max(...xs);
    if (maxX - minX < 1e-5) {
      return {
        valid: false,
        reason: "Recorded points share the same radius. Record at least two distinct radii (e.g., 4 Rₛ and 2 Rₛ).",
      };
    }

    function olsSlope(xArr, yArr) {
      const n = xArr.length;
      let mx = 0;
      let my = 0;
      for (let i = 0; i < n; i++) {
        mx += xArr[i];
        my += yArr[i];
      }
      mx /= n;
      my /= n;
      let num = 0;
      let den = 0;
      for (let i = 0; i < n; i++) {
        const dx = xArr[i] - mx;
        num += dx * (yArr[i] - my);
        den += dx * dx;
      }
      const slope = num / den;
      const intercept = my - slope * mx;
      return { slope, intercept };
    }

    const fieldFit = olsSlope(xs, yField);
    const tideFit = olsSlope(xs, yTide);

    return {
      valid: true,
      count: records.length,
      massSolar: baseM,
      lengthM: baseL,
      fieldSlope: fieldFit.slope,
      fieldIntercept: fieldFit.intercept,
      tideSlope: tideFit.slope,
      tideIntercept: tideFit.intercept,
    };
  }

  function compareMassTideScaling({
    massesSolar = [10, 50, 100, 1000, 4.297e6, 6.5e9],
    lockMode = "fixed_q",
    q = 2.0,
    rKm = 1.0e5,
    lengthM = 2.0,
  }) {
    assertPositive(lengthM, "lengthM");
    return massesSolar.map((mSol) => {
      const mKg = solarToKg(mSol);
      const rsM = schwarzschildRadius(mKg);
      const rsKm = rsM / 1000.0;

      if (lockMode === "fixed_q") {
        assertPositive(q, "q");
        const rM = q * rsM;
        // Exact equivalent analytical identity: c^6 * L / (4 * q^3 * G^2 * M^2)
        const tidal = radialTidalDifferential(mKg, rM, lengthM);
        const gN = newtonianField(mKg, rM);
        return {
          massSolar: mSol,
          rsKm,
          available: q > 1.0,
          q,
          rKm: rM / 1000.0,
          gN_m_s2: gN,
          gN_g: gN / G_EARTH_STD,
          tidal_m_s2: tidal,
          tidal_g: tidal / G_EARTH_STD,
          reason: q <= 1.0 ? "Inside horizon (q ≤ 1)" : "",
        };
      }

      // Fixed physical radius rKm
      assertPositive(rKm, "rKm");
      const rM = rKm * 1000.0;
      const qHere = rM / rsM;
      if (qHere <= 1.0) {
        return {
          massSolar: mSol,
          rsKm,
          available: false,
          q: qHere,
          rKm,
          gN_m_s2: null,
          gN_g: null,
          tidal_m_s2: null,
          tidal_g: null,
          reason: `r = ${rKm.toLocaleString()} km lies inside this object's horizon (Rₛ = ${rsKm.toLocaleString(undefined, { maximumFractionDigits: 1 })} km). Choose a larger common radius.`,
        };
      }
      const tidal = radialTidalDifferential(mKg, rM, lengthM);
      const gN = newtonianField(mKg, rM);
      return {
        massSolar: mSol,
        rsKm,
        available: true,
        q: qHere,
        rKm,
        gN_m_s2: gN,
        gN_g: gN / G_EARTH_STD,
        tidal_m_s2: tidal,
        tidal_g: tidal / G_EARTH_STD,
        reason: "",
      };
    });
  }

  function fitMassTideSlope(rows) {
    const validRows = (rows || []).filter(
      (r) => r && r.available && isValidPositive(r.massSolar) && isValidPositive(r.tidal_m_s2)
    );
    if (validRows.length < 2) {
      return { valid: false, reason: "Need at least 2 valid black hole masses outside the horizon to fit log-log slope." };
    }
    const xs = validRows.map((r) => Math.log(r.massSolar));
    const ys = validRows.map((r) => Math.log(r.tidal_m_s2));
    if (Math.max(...xs) - Math.min(...xs) < 1e-6) {
      return { valid: false, reason: "Need distinct masses to fit slope." };
    }
    const n = xs.length;
    const mx = xs.reduce((a, b) => a + b, 0) / n;
    const my = ys.reduce((a, b) => a + b, 0) / n;
    let num = 0;
    let den = 0;
    for (let i = 0; i < n; i++) {
      num += (xs[i] - mx) * (ys[i] - my);
      den += (xs[i] - mx) * (xs[i] - mx);
    }
    const slope = num / den;
    return { valid: true, slope, intercept: my - slope * mx, count: n };
  }

  // =========================================================================
  // 6. CHAPTER 04 — STATIONARY CLOCKS & GRAVITATIONAL REDSHIFT
  // =========================================================================
  function classifyEMBand(wavelengthNm) {
    if (wavelengthNm < 10) return { band: "X-Ray / Gamma", visible: false };
    if (wavelengthNm < 380) return { band: "Ultraviolet (UV — invisible)", visible: false };
    if (wavelengthNm < 450) return { band: "Visible Violet", visible: true };
    if (wavelengthNm < 495) return { band: "Visible Blue", visible: true };
    if (wavelengthNm < 570) return { band: "Visible Green", visible: true };
    if (wavelengthNm < 590) return { band: "Visible Yellow", visible: true };
    if (wavelengthNm < 620) return { band: "Visible Orange", visible: true };
    if (wavelengthNm <= 700) return { band: "Visible Red", visible: true };
    if (wavelengthNm <= 1.0e6) return { band: "Infrared (IR, > 700 nm — invisible to human eye)", visible: false };
    return { band: "Microwave / Radio (invisible)", visible: false };
  }

  function evaluateGravitationalRedshift(q, emittedWavelengthNm = 550.0) {
    assertPositive(emittedWavelengthNm, "emittedWavelengthNm");
    const clk = stationaryClockFactor(q);
    if (!clk.available) {
      return {
        available: false,
        q,
        emittedWavelengthNm,
        reason: clk.reason,
      };
    }
    const f = clk.factor;
    const emittedFreqHz = C / (emittedWavelengthNm * 1.0e-9);
    const receivedFreqHz = emittedFreqHz * f;
    const receivedWavelengthNm = emittedWavelengthNm / f;
    const z = 1.0 / f - 1.0;

    return {
      available: true,
      q,
      factor: f,
      emittedWavelengthNm,
      receivedWavelengthNm,
      emittedFreqHz,
      receivedFreqHz,
      redshiftZ: z,
      emittedBand: classifyEMBand(emittedWavelengthNm),
      receivedBand: classifyEMBand(receivedWavelengthNm),
      reason: "",
    };
  }

  // =========================================================================
  // 7. CHAPTER 05 — SINGLE PHOTON LAB (RK4 FROM INFINITY IN w = R_s / r)
  // =========================================================================
  function tracePhotonFromInfinity(impactParamRs, options = {}) {
    const B = Number(impactParamRs);
    assertPositive(B, "impactParamRs (B = b / Rₛ)");

    const baseDPhi = Number(options.baseDPhi ?? 0.004);
    const maxPhi = Number(options.maxPhi ?? Math.PI * 12.0);
    const maxSteps = Number(options.maxSteps ?? 45000);
    const rPlotMaxRs = Number(options.rPlotMaxRs ?? 16.0);
    assertPositive(baseDPhi, "baseDPhi");

    // ODE: dw/dphi = p, dp/dphi = 1.5 * w^2 - w
    // Incoming ray from r -> infinity along -x (phi = 0 -> angle pi in standard display coords):
    // Start at phi = 0, w = 0, p = 1 / B
    let phi = 0.0;
    let w = 0.0;
    let p = 1.0 / B;
    const invB2 = 1.0 / (B * B);

    let maxInvariantRelDrift = 0.0;
    let maxW = 0.0;
    let passedTurningPoint = false;
    let outcome = "unresolved";
    let phiExit = null;
    let steps = 0;

    // Polyline in Rs units: incoming from left (x = -r cos(phi), y = +r sin(phi))
    // Guard against w -> 0 by starting/ending polyline once r <= rPlotMaxRs (w >= 1 / rPlotMaxRs)
    const wPlotMin = 1.0 / rPlotMaxRs;
    const points = [];
    // Add clean asymptotic entry segment from x = -rPlotMaxRs, y = min(B, rPlotMaxRs) when B < rPlotMaxRs
    if (B < rPlotMaxRs) {
      points.push([-Math.sqrt(rPlotMaxRs * rPlotMaxRs - B * B), B]);
    }

    function pushPoint(phiVal, wVal) {
      if (wVal < wPlotMin) return;
      const rRs = 1.0 / wVal;
      // phi = 0 corresponds to (-infinity, +B) -> angle (pi - phiVal)
      const theta = Math.PI - phiVal;
      const x = rRs * Math.cos(theta);
      const y = rRs * Math.sin(theta);
      points.push([x, y]);
    }

    function rk4Step(w0, p0, h) {
      const k1w = p0;
      const k1p = 1.5 * w0 * w0 - w0;

      const w2 = w0 + 0.5 * h * k1w;
      const p2 = p0 + 0.5 * h * k1p;
      const k2w = p2;
      const k2p = 1.5 * w2 * w2 - w2;

      const w3 = w0 + 0.5 * h * k2w;
      const p3 = p0 + 0.5 * h * k2p;
      const k3w = p3;
      const k3p = 1.5 * w3 * w3 - w3;

      const w4 = w0 + h * k3w;
      const p4 = p0 + h * k3p;
      const k4w = p4;
      const k4p = 1.5 * w4 * w4 - w4;

      return {
        wNext: w0 + (h / 6.0) * (k1w + 2.0 * k2w + 2.0 * k3w + k4w),
        pNext: p0 + (h / 6.0) * (k1p + 2.0 * k2p + 2.0 * k3p + k4p),
      };
    }

    const recordStride = Math.max(1, Math.round(0.016 / baseDPhi));

    while (steps < maxSteps && phi < maxPhi) {
      // Adaptive angular step refinement near photon sphere (w ~ 2/3)
      const nearCrit = Math.abs(w - 2.0 / 3.0) < 0.22;
      const h = nearCrit ? baseDPhi * 0.25 : baseDPhi;

      const { wNext, pNext } = rk4Step(w, p, h);
      const phiNext = phi + h;
      steps += 1;

      if (!Number.isFinite(wNext) || !Number.isFinite(pNext)) {
        outcome = "unresolved";
        break;
      }

      if (wNext > maxW) maxW = wNext;
      if (p > 0.0 && pNext <= 0.0) passedTurningPoint = true;

      // Energy invariant check: p^2 + w^2 - w^3 = 1 / B^2
      const invNow = pNext * pNext + wNext * wNext - wNext * wNext * wNext;
      const drift = Math.abs(invNow - invB2) / invB2;
      if (drift > maxInvariantRelDrift) maxInvariantRelDrift = drift;

      // Check horizon capture (w >= 1 => r <= R_s)
      if (wNext >= 1.0) {
        const denom = wNext - w;
        const frac = denom > 1e-18 ? (1.0 - w) / denom : 1.0;
        const phiCap = phi + Math.max(0.0, Math.min(1.0, frac)) * h;
        pushPoint(phiCap, 1.0);
        phi = phiCap;
        w = 1.0;
        p = pNext;
        outcome = "captured";
        break;
      }

      // Check outbound scattering back to infinity (w returns to 0 after turning point)
      if (passedTurningPoint && wNext <= 0.0) {
        // Refine the final [phi, phiNext] interval with Hermite cubic root finding for w(phiExit) = 0
        let lo = 0.0;
        let hi = h;
        for (let iter = 0; iter < 32; iter++) {
          const mid = 0.5 * (lo + hi);
          const sub = rk4Step(w, p, mid);
          if (sub.wNext > 0.0) lo = mid;
          else hi = mid;
        }
        phiExit = phi + 0.5 * (lo + hi);
        if (w >= wPlotMin) pushPoint(phi, w);
        // Add clean outgoing asymptotic ray tip at rPlotMaxRs along exit angle (pi - phiExit)
        const outDirTheta = Math.PI - phiExit;
        if (points.length > 0) {
          const lastPt = points[points.length - 1];
          const rem = Math.max(2.0, rPlotMaxRs - Math.hypot(lastPt[0], lastPt[1]));
          points.push([
            lastPt[0] + rem * Math.cos(outDirTheta),
            lastPt[1] + rem * Math.sin(outDirTheta),
          ]);
        }
        phi = phiExit;
        w = 0.0;
        p = pNext;
        outcome = "scattered";
        break;
      }

      phi = phiNext;
      w = wNext;
      p = pNext;

      if (steps % recordStride === 0) {
        pushPoint(phi, w);
      }
    }

    const weakAngleRad = 2.0 / B;
    const numericalAngleRad = outcome === "scattered" && phiExit !== null ? phiExit - Math.PI : null;
    const relDiscrepancy =
      numericalAngleRad !== null && Math.abs(numericalAngleRad) > 1e-15
        ? Math.abs(numericalAngleRad - weakAngleRad) / Math.abs(numericalAngleRad)
        : null;

    return {
      B,
      bCritRs: B_CRIT_RS,
      outcome,
      steps,
      closestApproachRs: maxW > 0 ? 1.0 / maxW : null,
      weakAngleRad,
      weakAngleDeg: (weakAngleRad * 180.0) / Math.PI,
      numericalAngleRad,
      numericalAngleDeg: numericalAngleRad !== null ? (numericalAngleRad * 180.0) / Math.PI : null,
      windingLoops: numericalAngleRad !== null ? Math.floor(numericalAngleRad / (2.0 * Math.PI)) : 0,
      relDiscrepancyVsWeak: relDiscrepancy,
      maxInvariantRelDrift,
      points,
    };
  }

  function computeThinLensEinsteinRing({ massSolar = 10.0, dLensPc = 500.0, dSourcePc = 1000.0, betaArcsec = 0.0 }) {
    assertPositive(massSolar, "massSolar");
    assertPositive(dLensPc, "dLensPc");
    assertPositive(dSourcePc, "dSourcePc");
    if (dSourcePc <= dLensPc) {
      throw new RangeError("Source distance dSourcePc must exceed lens distance dLensPc.");
    }
    const PC_M = 3.0856775814913673e16;
    const RAD_TO_ARCSEC = (180.0 * 3600.0) / Math.PI;
    const massKg = solarToKg(massSolar);
    const rsM = schwarzschildRadius(massKg);
    const dL = dLensPc * PC_M;
    const dS = dSourcePc * PC_M;
    const dLS = dS - dL;

    const thetaERad = Math.sqrt((2.0 * rsM * dLS) / (dL * dS));
    const thetaEArcsec = thetaERad * RAD_TO_ARCSEC;
    const beta = Number(betaArcsec) || 0.0;
    const root = Math.sqrt(beta * beta + 4.0 * thetaEArcsec * thetaEArcsec);

    return {
      massSolar,
      dLensPc,
      dSourcePc,
      thetaERad,
      thetaEArcsec,
      thetaEMas: thetaEArcsec * 1000.0,
      betaArcsec: beta,
      alignedRing: Math.abs(beta) < 1e-6 * thetaEArcsec,
      imagePlusArcsec: 0.5 * (beta + root),
      imageMinusArcsec: 0.5 * (beta - root),
    };
  }

  // =========================================================================
  // 8. CHAPTER 07 — BEYOND NEWTON (EFFECTIVE POTENTIAL & RADIAL PERTURBATION)
  // =========================================================================
  function evaluateEffectivePotentialConfig(q0, theory = "gr") {
    assertPositive(q0, "q0");
    const k = theory === "newton" ? 0.0 : 1.0;

    if (k === 1.0 && q0 <= 1.5) {
      return {
        valid: false,
        theory,
        k,
        q0,
        reason:
          "General Relativity forbids massive circular orbits at or inside the Photon Sphere (q₀ ≤ 1.5): required angular momentum diverges.",
      };
    }

    const denom = 2.0 * q0 - 3.0 * k;
    const j2 = (q0 * q0) / denom;
    const j = Math.sqrt(j2);

    function V(q) {
      return -1.0 / (2.0 * q) + j2 / (2.0 * q * q) - (k * j2) / (2.0 * q * q * q);
    }

    function dVdq(q) {
      return 1.0 / (2.0 * q * q) - j2 / (q * q * q) + (1.5 * k * j2) / (q * q * q * q);
    }

    const vAtQ0 = V(q0);
    const d1AtQ0 = dVdq(q0);
    const d2Analytic = (q0 - 3.0 * k) / (q0 * q0 * q0 * denom);

    // Central finite-difference verification with FIXED j^2
    const eps = 1.0e-4;
    const d2FiniteDiff = (V(q0 + eps) - 2.0 * vAtQ0 + V(q0 - eps)) / (eps * eps);

    let stability = "stable";
    let stabilityLabel = "Stable Equilibrium (Local Minimum, V'' > 0)";
    if (k === 1.0) {
      if (Math.abs(q0 - 3.0) < 1e-7) {
        stability = "marginal";
        stabilityLabel = "Marginally Stable ISCO (Inflection Point, V'' = 0)";
      } else if (q0 < 3.0) {
        stability = "unstable";
        stabilityLabel = "Unstable Equilibrium (Local Maximum, V'' < 0)";
      }
    }

    return {
      valid: true,
      theory,
      k,
      q0,
      j,
      j2,
      V,
      dVdq,
      vAtQ0,
      d1AtQ0,
      d2Analytic,
      d2FiniteDiff,
      d2AbsDiff: Math.abs(d2Analytic - d2FiniteDiff),
      stability,
      stabilityLabel,
      formalWarning:
        k === 0.0 && q0 <= 10.0
          ? "Formal Newtonian comparison outside its reliable weak-field regime."
          : "",
      timeParamLabel:
        k === 0.0
          ? "s = c t / Rₛ (Newtonian coordinate time)"
          : "s = c τ / Rₛ (Schwarzschild particle proper time)",
    };
  }

  function createPerturbationSim(q0, theory = "gr", deltaQ = 0.01, ds = 0.025) {
    const cfg = evaluateEffectivePotentialConfig(q0, theory);
    if (!cfg.valid) {
      return { valid: false, reason: cfg.reason, cfg };
    }
    const qInit = q0 + Number(deltaQ);
    if (cfg.k === 1.0 && qInit <= 1.005) {
      return { valid: false, reason: "Perturbed initial radius lies at or inside the Event Horizon (q ≤ 1).", cfg };
    }
    if (qInit <= 0.05) {
      return { valid: false, reason: "Perturbed initial radius must be positive.", cfg };
    }

    function radialAccel(q) {
      const q2 = q * q;
      const q3 = q2 * q;
      const q4 = q2 * q2;
      return -1.0 / (2.0 * q2) + cfg.j2 / q3 - (1.5 * cfg.k * cfg.j2) / q4;
    }

    const e0 = cfg.V(qInit); // v(0) = 0
    const qMaxBound = Math.max(32.0, q0 * 4.5);

    return {
      valid: true,
      cfg,
      q0,
      deltaQ: Number(deltaQ),
      ds,
      s: 0.0,
      steps: 0,
      q: qInit,
      v: 0.0,
      a: radialAccel(qInit),
      phi: 0.0,
      e0,
      energy: e0,
      maxEnergyAbsDrift: 0.0,
      minQ: qInit,
      maxQ: qInit,
      qMaxBound,
      stopped: false,
      stopReason: "",
      radialAccel,
      history: [{ s: 0.0, q: qInit, dq: qInit - q0, phi: 0.0 }],
    };
  }

  function stepPerturbationSim(sim, recordEvery = 3) {
    if (!sim.valid || sim.stopped) return sim;
    const h = sim.ds;
    const j = sim.cfg.j;
    const minAllowed = sim.cfg.k === 1.0 ? 1.002 : 0.08;

    function deriv(qVal, vVal) {
      return {
        dq: vVal,
        dv: sim.radialAccel(qVal),
        dphi: j / (qVal * qVal),
      };
    }

    // 4th-order Runge-Kutta (RK4) on (q, v, phi) with FIXED j
    const k1 = deriv(sim.q, sim.v);
    const q2 = sim.q + 0.5 * h * k1.dq;
    if (!Number.isFinite(q2) || q2 <= minAllowed) {
      sim.q = Math.max(sim.cfg.k === 1.0 ? 1.0 : 0.05, q2);
      sim.s += 0.5 * h;
      sim.steps += 1;
      sim.stopped = true;
      sim.stopReason = sim.cfg.k === 1.0 ? "Crossed Event Horizon (q → 1.0 Rₛ)." : "Reached inner coordinate cutoff.";
      sim.history.push({ s: sim.s, q: sim.q, dq: sim.q - sim.q0, phi: sim.phi });
      return sim;
    }
    const k2 = deriv(q2, sim.v + 0.5 * h * k1.dv);
    const q3 = sim.q + 0.5 * h * k2.dq;
    if (!Number.isFinite(q3) || q3 <= minAllowed) {
      sim.q = Math.max(sim.cfg.k === 1.0 ? 1.0 : 0.05, q3);
      sim.s += 0.5 * h;
      sim.steps += 1;
      sim.stopped = true;
      sim.stopReason = sim.cfg.k === 1.0 ? "Crossed Event Horizon (q → 1.0 Rₛ)." : "Reached inner coordinate cutoff.";
      sim.history.push({ s: sim.s, q: sim.q, dq: sim.q - sim.q0, phi: sim.phi });
      return sim;
    }
    const k3 = deriv(q3, sim.v + 0.5 * h * k2.dv);
    const q4 = sim.q + h * k3.dq;
    if (!Number.isFinite(q4) || q4 <= minAllowed) {
      sim.q = Math.max(sim.cfg.k === 1.0 ? 1.0 : 0.05, q4);
      sim.s += h;
      sim.steps += 1;
      sim.stopped = true;
      sim.stopReason = sim.cfg.k === 1.0 ? "Crossed Event Horizon (q → 1.0 Rₛ)." : "Reached inner coordinate cutoff.";
      sim.history.push({ s: sim.s, q: sim.q, dq: sim.q - sim.q0, phi: sim.phi });
      return sim;
    }
    const k4 = deriv(q4, sim.v + h * k3.dv);

    const qNext = sim.q + (h / 6.0) * (k1.dq + 2.0 * k2.dq + 2.0 * k3.dq + k4.dq);
    const vNext = sim.v + (h / 6.0) * (k1.dv + 2.0 * k2.dv + 2.0 * k3.dv + k4.dv);
    const phiNext = sim.phi + (h / 6.0) * (k1.dphi + 2.0 * k2.dphi + 2.0 * k3.dphi + k4.dphi);

    if (!Number.isFinite(qNext) || !Number.isFinite(vNext) || qNext <= minAllowed) {
      sim.q = Math.max(sim.cfg.k === 1.0 ? 1.0 : 0.05, Number.isFinite(qNext) ? qNext : minAllowed);
      sim.s += h;
      sim.steps += 1;
      sim.stopped = true;
      sim.stopReason =
        sim.cfg.k === 1.0
          ? "Crossed Event Horizon (q → 1.0 Rₛ)."
          : "Reached inner coordinate cutoff.";
      sim.history.push({ s: sim.s, q: sim.q, dq: sim.q - sim.q0, phi: sim.phi });
      return sim;
    }

    sim.q = qNext;
    sim.v = vNext;
    sim.a = sim.radialAccel(qNext);
    sim.phi = phiNext;
    sim.s += h;
    sim.steps += 1;

    if (qNext < sim.minQ) sim.minQ = qNext;
    if (qNext > sim.maxQ) sim.maxQ = qNext;

    const eNow = 0.5 * vNext * vNext + sim.cfg.V(qNext);
    sim.energy = eNow;
    const drift = Math.abs(eNow - sim.e0);
    if (drift > sim.maxEnergyAbsDrift) sim.maxEnergyAbsDrift = drift;

    if (sim.steps % recordEvery === 0 && sim.history.length < 1600) {
      sim.history.push({ s: sim.s, q: qNext, dq: qNext - sim.q0, phi: phiNext });
    }

    if (qNext >= sim.qMaxBound && vNext > 0) {
      sim.stopped = true;
      sim.stopReason = `Reached outer plotting domain (${sim.qMaxBound.toFixed(0)} Rₛ).`;
    } else if (sim.s >= 900.0) {
      sim.stopped = true;
      sim.stopReason = "Completed dimensionless integration window (s = 900).";
    }

    return sim;
  }

  return Object.freeze({
    G,
    C,
    M_SUN,
    R_SUN,
    AU_M,
    M_EARTH,
    R_EARTH,
    G_EARTH_STD,
    G_EARTH_NEWTON,
    SECONDS_PER_YEAR,
    B_CRIT_RS,
    RS_EARTH_EXACT_M,
    ASTRO_PRESETS,
    isValidPositive,
    solarToKg,
    gravitationalParameter,
    schwarzschildRadius,
    schwarzschildRadiusFromSolar,
    photonSphereRadius,
    iscoRadius,
    apparentShadowRadius,
    newtonianField,
    radialTidalDifferential,
    staticHoverAcceleration,
    stationaryClockFactor,
    compressRadiusFromLogT,
    logTFromCompressRadius,
    evaluateCompressEarth,
    evaluateRadialEscape,
    createVerletOrbitState,
    classifyNewtonianOrbit,
    stepVerletOrbit,
    runVerletConvergenceTest,
    classifySchwarzschildOrbitZone,
    evaluateTidalProfile,
    fitLogLogTidalSlopes,
    compareMassTideScaling,
    fitMassTideSlope,
    classifyEMBand,
    evaluateGravitationalRedshift,
    tracePhotonFromInfinity,
    computeThinLensEinsteinRing,
    evaluateEffectivePotentialConfig,
    createPerturbationSim,
    stepPerturbationSim,
  });
});
