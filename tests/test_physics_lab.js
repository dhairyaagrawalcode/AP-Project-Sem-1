/**
 * Automated Scientific Validation Suite for static/physics_lab.js
 * Verifies every core & extended benchmark from Sections 03–17.
 * Run: node tests/test_physics_lab.js
 */
"use strict";

const assert = require("assert");
const HP = require("../static/physics_lab.js");

let passed = 0;
let failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    failed += 1;
    console.error(`  [FAIL] ${name}\n         ${err.message}`);
  }
}

function approx(actual, expected, relTol = 1e-3, label = "") {
  assert(Number.isFinite(actual), `${label}: expected finite number, got ${actual}`);
  const denom = Math.max(Math.abs(expected), 1e-12);
  const rel = Math.abs(actual - expected) / denom;
  assert(
    rel <= relTol,
    `${label}: actual=${actual} expected=${expected} (relErr=${(rel * 100).toFixed(4)}% > ${(relTol * 100).toFixed(4)}%)`
  );
}

console.log("=== EVENT HORIZON JS PHYSICS VALIDATION SUITE ===");

// 1. Earth & Stellar Schwarzschild radii
test("Earth Rs = 8.87 mm and Earth escape speed ≈ 11.19 km/s", () => {
  const rsMm = HP.schwarzschildRadius(HP.M_EARTH) * 1000.0;
  approx(rsMm, 8.87, 1e-3, "Earth Rs [mm]");
  const comp = HP.evaluateCompressEarth(HP.R_EARTH);
  approx(comp.escapeSpeed_m_s / 1000.0, 11.19, 1e-3, "Earth v_esc [km/s]");
  assert.strictEqual(comp.atHorizon, false);
});

test("10, 50, 100 M☉ Rs, photon sphere, ISCO, and linear mass scaling", () => {
  const rs10 = HP.schwarzschildRadiusFromSolar(10) / 1000.0;
  const rs20 = HP.schwarzschildRadiusFromSolar(20) / 1000.0;
  const rs50 = HP.schwarzschildRadiusFromSolar(50) / 1000.0;
  const rs100 = HP.schwarzschildRadiusFromSolar(100) / 1000.0;
  approx(rs10, 29.53, 1e-3, "10 M☉ Rs");
  approx(HP.photonSphereRadius(rs10), 44.30, 1e-3, "10 M☉ r_ph");
  approx(HP.iscoRadius(rs10), 88.60, 1e-3, "10 M☉ r_ISCO");
  approx(rs50, 147.67, 1e-3, "50 M☉ Rs");
  approx(HP.photonSphereRadius(rs50), 221.50, 1e-3, "50 M☉ r_ph");
  approx(HP.iscoRadius(rs50), 443.00, 1e-3, "50 M☉ r_ISCO");
  approx(rs100, 295.33, 1e-3, "100 M☉ Rs");
  approx(rs20 / rs10, 2.0, 1e-12, "Doubling M doubles Rs");
});

// 2. Exp 01 & 01B: Compress Earth & Shell Theorem
test("Compress Earth escape speeds at 6371, 1000, 100, 1 km, 1 m and exact Rs horizon limit", () => {
  const cases = [
    [6371e3, 11.19],
    [1000e3, 28.23],
    [100e3, 89.29],
    [1e3, 892.9],
    [1.0, 28235.0],
  ];
  const detBase = HP.evaluateCompressEarth(HP.R_EARTH, 1e7).detectorField_m_s2;
  for (const [rM, expKmS] of cases) {
    const res = HP.evaluateCompressEarth(rM, 1e7);
    approx(res.escapeSpeed_m_s / 1000.0, expKmS, 2e-3, `v_esc at R=${rM}m`);
    approx(res.detectorField_m_s2, detBase, 1e-12, "Shell theorem detector constant");
  }
  const atH = HP.evaluateCompressEarth(HP.compressRadiusFromLogT(1.0), 1e7);
  assert.strictEqual(atH.atHorizon, true);
  assert.strictEqual(atH.surfaceAvailable, false);
  assert.strictEqual(atH.escapeSpeed_m_s, null);
  approx(atH.detectorField_m_s2, detBase, 1e-12, "Detector still constant at Rs");
});

// 3. Chapter 02: Escape velocity & causal boundary rejection
test("Escape speed at q = 3, 2, 1.5 and rejection at q <= 1", () => {
  const mKg = HP.solarToKg(10);
  const rsM = HP.schwarzschildRadius(mKg);
  approx(HP.evaluateRadialEscape(mKg, 3.0 * rsM, 1000, "rocket").vEsc_m_s / 1000, 173085, 1e-3, "q=3 v_esc");
  approx(HP.evaluateRadialEscape(mKg, 2.0 * rsM, 1000, "rocket").vEsc_m_s / 1000, 211985, 1e-3, "q=2 v_esc");
  approx(HP.evaluateRadialEscape(mKg, 1.5 * rsM, 1000, "rocket").vEsc_m_s / 1000, 244780, 1e-3, "q=1.5 v_esc");

  const atH = HP.evaluateRadialEscape(mKg, 1.0 * rsM, 1000, "rocket");
  assert.strictEqual(atH.available, false);
  assert.strictEqual(atH.vEsc_m_s, null);
  const inside = HP.evaluateRadialEscape(mKg, 0.8 * rsM, 1000, "photon");
  assert.strictEqual(inside.available, false);

  const superluminal = HP.evaluateRadialEscape(mKg, 2.0 * rsM, HP.C, "rocket");
  assert.strictEqual(superluminal.available, false);

  const photonOut = HP.evaluateRadialEscape(mKg, 2.0 * rsM, HP.C, "photon");
  assert.strictEqual(photonOut.available, true);
  assert.strictEqual(photonOut.escapes, true);
});

// 4. Exp 02 & 02B: Velocity Verlet orbit & convergence benchmarks
test("Velocity Verlet circular orbit at q=100 convergence: 0.826%, 0.0331%, 0.00827%, 0.000331%", () => {
  const rows = HP.runVerletConvergenceTest(10.0, 100.0, [100, 500, 1000, 5000]);
  const expectedPct = [0.826, 0.0331, 0.00827, 0.000331];
  for (let i = 0; i < rows.length; i++) {
    const pct = rows[i].returnPosErrorRel * 100.0;
    approx(pct, expectedPct[i], 0.05, `Verlet N=${rows[i].stepsPerT0} posErr%`);
    assert(rows[i].measuredPeriod_s !== null, `N=${rows[i].stepsPerT0} period measured`);
    assert(rows[i].maxAngMomDriftRel < 1e-11, `Angular momentum conserved N=${rows[i].stepsPerT0}`);
  }
  assert(rows[3].returnPosErrorRel < rows[2].returnPosErrorRel);
  assert(rows[2].returnPosErrorRel < rows[1].returnPosErrorRel);
  assert(rows[1].returnPosErrorRel < rows[0].returnPosErrorRel);
});

test("Verlet conic classifications for speed ratios 0.8, 1, 1.2, sqrt(2), 1.6 and radial plunge", () => {
  assert.strictEqual(HP.createVerletOrbitState({ speedRatio: 0.8 }).conic.type, "inner_ellipse");
  assert.strictEqual(HP.createVerletOrbitState({ speedRatio: 1.0 }).conic.type, "circle");
  assert.strictEqual(HP.createVerletOrbitState({ speedRatio: 1.2 }).conic.type, "outer_ellipse");
  assert.strictEqual(HP.createVerletOrbitState({ speedRatio: Math.SQRT2 }).conic.type, "marginal_parabola");
  assert.strictEqual(HP.createVerletOrbitState({ speedRatio: 1.6 }).conic.type, "hyperbola");
  assert.strictEqual(HP.createVerletOrbitState({ speedRatio: 0.5, angleDeg: 90 }).conic.type, "radial_collision_plunge");
});

// 5. Chapter 03: Tidal gravity, Exp 03 & Exp 04
test("50 M☉, 2 m body, q=4 -> 2: field 1.939 -> 7.755B g (4x), tide 13,130 -> 105,038 g (8x) + OLS slopes -2, -3", () => {
  const p4 = HP.evaluateTidalProfile(50, 4.0, 2.0);
  const p2 = HP.evaluateTidalProfile(50, 2.0, 2.0);
  approx(p4.gN_g / 1e9, 1.939, 1e-3, "50 M☉ field at 4Rs [B g]");
  approx(p2.gN_g / 1e9, 7.755, 1e-3, "50 M☉ field at 2Rs [B g]");
  approx(p4.tidal_g, 13130, 1e-3, "50 M☉ tide at 4Rs [g]");
  approx(p2.tidal_g, 105038, 1e-3, "50 M☉ tide at 2Rs [g]");
  approx(p2.gN_g / p4.gN_g, 4.0, 1e-12, "Field ratio 4x");
  approx(p2.tidal_g / p4.tidal_g, 8.0, 1e-12, "Tide ratio 8x");

  const fit = HP.fitLogLogTidalSlopes([p4, p2]);
  assert.strictEqual(fit.valid, true);
  approx(fit.fieldSlope, -2.0, 1e-12, "OLS field slope");
  approx(fit.tideSlope, -3.0, 1e-12, "OLS tide slope");

  // Reject mixed controlled variables or single radius
  assert.strictEqual(HP.fitLogLogTidalSlopes([p4]).valid, false);
  assert.strictEqual(HP.fitLogLogTidalSlopes([p4, HP.evaluateTidalProfile(10, 2.0, 2.0)]).valid, false);
});

test("Exp 04 mass scaling: 10->50 M☉ fixed q divides tide by 25; fixed r multiplies tide by 5; Sgr A* & M87* tides", () => {
  const rowsQ = HP.compareMassTideScaling({
    massesSolar: [10, 50, 100, 1000, 4.297e6, 6.5e9],
    lockMode: "fixed_q",
    q: 2.0,
    lengthM: 2.0,
  });
  approx(rowsQ[0].tidal_g, 2625945, 1e-3, "10 M☉ q=2 tide");
  approx(rowsQ[1].tidal_g, 105038, 1e-3, "50 M☉ q=2 tide");
  approx(rowsQ[2].tidal_g, 26259, 1e-3, "100 M☉ q=2 tide");
  approx(rowsQ[3].tidal_g, 262.6, 1e-3, "1000 M☉ q=2 tide");
  approx(rowsQ[4].tidal_g, 1.422e-5, 1e-2, "Sgr A* q=2 tide");
  approx(rowsQ[5].tidal_g, 6.215e-12, 1e-2, "M87* q=2 tide");
  approx(rowsQ[0].tidal_g / rowsQ[1].tidal_g, 25.0, 1e-12, "10->50 M☉ fixed q divides tide by 25");

  const slopeQ = HP.fitMassTideSlope(rowsQ);
  assert.strictEqual(slopeQ.valid, true);
  approx(slopeQ.slope, -2.0, 1e-12, "Fixed q log-log mass slope = -2");

  const rowsR = HP.compareMassTideScaling({
    massesSolar: [10, 50, 100],
    lockMode: "fixed_r",
    rKm: 1000.0,
    lengthM: 2.0,
  });
  approx(rowsR[1].tidal_g / rowsR[0].tidal_g, 5.0, 1e-12, "Fixed r: 5x mass = 5x tide");
  const slopeR = HP.fitMassTideSlope(rowsR);
  approx(slopeR.slope, 1.0, 1e-12, "Fixed r log-log mass slope = +1");
});

// 6. Chapter 04: Stationary clocks & Gravitational redshift
test("Stationary 60 s clocks at q = 10, 5, 3, 2, 1.5, 1.1, 1.01 and 10 M☉ at 100 km + q <= 1 rejected", () => {
  const checkpoints = [
    [10, 56.92],
    [5, 53.67],
    [3, 48.99],
    [2, 42.43],
    [1.5, 34.64],
    [1.1, 18.09],
    [1.01, 5.97],
  ];
  for (const [q, expS] of checkpoints) {
    const res = HP.stationaryClockFactor(q);
    assert.strictEqual(res.available, true);
    approx(60.0 * res.factor, expS, 1e-3, `60s clock at q=${q}`);
  }
  const rs10 = HP.schwarzschildRadiusFromSolar(10) / 1000.0;
  const clk100 = HP.stationaryClockFactor(100.0 / rs10);
  approx(60.0 * clk100.factor, 50.37, 1e-3, "10 M☉ at 100 km");

  // Reject q <= 1 for clock and hover
  assert.strictEqual(HP.stationaryClockFactor(1.0).available, false);
  assert.strictEqual(HP.stationaryClockFactor(0.9).available, false);
  const m10 = HP.solarToKg(10);
  assert.strictEqual(HP.staticHoverAcceleration(m10, HP.schwarzschildRadius(m10)).available, false);
});

test("Gravitational redshift for 550 nm at q = 10, 5, 3, 2, 1.1 (IR labeled explicitly)", () => {
  const z2 = HP.evaluateGravitationalRedshift(2.0, 550.0);
  assert.strictEqual(z2.available, true);
  approx(z2.receivedWavelengthNm, 777.82, 1e-4, "q=2 received nm");
  approx(z2.redshiftZ, 0.414214, 1e-4, "q=2 redshift z");
  assert.strictEqual(z2.receivedBand.visible, false);
  assert(z2.receivedBand.band.includes("Infrared"), "q=2 777.82 nm labeled Infrared");

  approx(HP.evaluateGravitationalRedshift(10, 550).receivedWavelengthNm, 580, 5e-3, "q=10 nm");
  approx(HP.evaluateGravitationalRedshift(5, 550).receivedWavelengthNm, 615, 5e-3, "q=5 nm");
  approx(HP.evaluateGravitationalRedshift(3, 550).receivedWavelengthNm, 674, 5e-3, "q=3 nm");
  approx(HP.evaluateGravitationalRedshift(1.1, 550).receivedWavelengthNm, 1824, 5e-3, "q=1.1 nm");
});

// 7. Chapter 05: Single photon RK4 & Einstein ring
test("Photon RK4: B=2.59 captures, B=2.61 scatters, B=10/50/100/500 bending & invariant conserved", () => {
  const cap = HP.tracePhotonFromInfinity(2.59);
  assert.strictEqual(cap.outcome, "captured", "B=2.59 must capture");
  assert(cap.maxInvariantRelDrift < 1e-6, "B=2.59 invariant drift");

  const scat = HP.tracePhotonFromInfinity(2.61);
  assert.strictEqual(scat.outcome, "scattered", "B=2.61 must scatter");
  assert(scat.maxInvariantRelDrift < 1e-6, "B=2.61 invariant drift");

  const pairs = [
    [500, 0.229, 0.230],
    [100, 1.146, 1.163],
    [50, 2.292, 2.362],
    [10, 11.459, 13.530],
  ];
  for (const [B, expWeakDeg, expNumDeg] of pairs) {
    const res = HP.tracePhotonFromInfinity(B);
    assert.strictEqual(res.outcome, "scattered");
    approx(res.weakAngleDeg, expWeakDeg, 5e-3, `B=${B} weak deg`);
    approx(res.numericalAngleDeg, expNumDeg, 5e-3, `B=${B} numerical deg`);
    assert(res.maxInvariantRelDrift < 1e-7, `B=${B} invariant drift ${res.maxInvariantRelDrift}`);
  }

  const b10 = HP.tracePhotonFromInfinity(10);
  approx(b10.numericalAngleRad, 0.236136, 1e-3, "B=10 rad");
  approx(b10.weakAngleRad, 0.2, 1e-12, "B=10 weak rad");

  // Halving step stabilizes B=10
  const b10Fine = HP.tracePhotonFromInfinity(10, { baseDPhi: 0.002 });
  assert(Math.abs(b10.numericalAngleRad - b10Fine.numericalAngleRad) < 1e-7, "Step refinement stability");
});

test("Thin-lens Einstein ring scales as sqrt(M): 4x mass doubles ring angle", () => {
  const e1 = HP.computeThinLensEinsteinRing({ massSolar: 10, dLensPc: 500, dSourcePc: 1000, betaArcsec: 0 });
  const e4 = HP.computeThinLensEinsteinRing({ massSolar: 40, dLensPc: 500, dSourcePc: 1000, betaArcsec: 0 });
  approx(e4.thetaERad / e1.thetaERad, 2.0, 1e-12, "4x mass -> 2x Einstein ring radius");
});

// 8. Chapter 06: Supermassive presets telemetry
test("Sgr A* (4.297e6 M☉) at 14.2 Rs ≈ 180.2M km & Centaurus A (5.5e7 M☉) at 27.5 Rs ≈ 4.47B km", () => {
  const rsSgrKm = HP.schwarzschildRadiusFromSolar(4.297e6) / 1000.0;
  approx(rsSgrKm / 1e6, 12.69, 2e-3, "Sgr A* Rs [M km]");
  approx((14.2 * rsSgrKm) / 1e6, 180.2, 2e-3, "Sgr A* @ 14.2 Rs [M km]");

  const rsCenKm = HP.schwarzschildRadiusFromSolar(5.5e7) / 1000.0;
  approx((27.5 * rsCenKm) / 1e9, 4.47, 5e-3, "Centaurus A @ 27.5 Rs [B km]");
});

// 9. Chapter 07: Beyond Newton effective potential & perturbation RK4
test("Effective potential V'' finite-diff check, GR q0=2.5/3/4 stability, Newton always stable, reject q0<=1.5", () => {
  const gr25 = HP.evaluateEffectivePotentialConfig(2.5, "gr");
  const gr3 = HP.evaluateEffectivePotentialConfig(3.0, "gr");
  const gr4 = HP.evaluateEffectivePotentialConfig(4.0, "gr");
  const gr2 = HP.evaluateEffectivePotentialConfig(2.0, "gr");
  const nw2 = HP.evaluateEffectivePotentialConfig(2.0, "newton");
  const grBad = HP.evaluateEffectivePotentialConfig(1.5, "gr");

  assert.strictEqual(gr25.stability, "unstable");
  assert.strictEqual(gr3.stability, "marginal");
  assert.strictEqual(gr4.stability, "stable");
  assert.strictEqual(gr2.stability, "unstable");
  assert.strictEqual(nw2.stability, "stable");
  assert.strictEqual(grBad.valid, false);

  for (const cfg of [gr25, gr3, gr4, nw2]) {
    assert(cfg.d2AbsDiff < 1e-7, `V'' finite-diff matches analytic at q0=${cfg.q0} (${cfg.theory}): diff=${cfg.d2AbsDiff}`);
    assert(Math.abs(cfg.d1AtQ0) < 1e-12, `V'(q0)=0 at equilibrium`);
  }

  // Perturbation energy conservation check
  const sim = HP.createPerturbationSim(4.0, "gr", 0.01, 0.025);
  for (let i = 0; i < 400; i++) HP.stepPerturbationSim(sim, 2);
  assert(sim.maxEnergyAbsDrift < 1e-9, `RK4 perturbation energy drift ${sim.maxEnergyAbsDrift}`);
  assert(Math.abs(sim.q - 4.0) < 0.02, "Stable q0=4 orbit stays bounded around q0");

  // Unstable inward perturbation at q0=2.5 plunges toward horizon
  const simPlunge = HP.createPerturbationSim(2.5, "gr", -0.01, 0.025);
  for (let i = 0; i < 4000 && !simPlunge.stopped; i++) HP.stepPerturbationSim(simPlunge, 5);
  assert(simPlunge.stopped && simPlunge.q <= 1.05, "GR q0=2.5 inward perturbation plunges to horizon");
});

console.log(`\nSUMMARY: ${passed} passed, ${failed} failed.`);
if (failed > 0) process.exit(1);
