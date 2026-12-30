/**
 * Automated Scientific Validation Suite for Chapter 08 — GENESIS
 * Verifies every pure SI physics equation in `static/genesis/genesis_physics.js`.
 * Run: node tests/test_genesis_physics.js
 */
"use strict";

const assert = require("assert");
const GP = require("../static/genesis/genesis_physics.js");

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

function approx(actual, expected, relTol = 1e-4, label = "") {
  assert(Number.isFinite(actual), `${label}: expected finite number, got ${actual}`);
  const denom = Math.max(Math.abs(expected), 1e-12);
  const rel = Math.abs(actual - expected) / denom;
  assert(
    rel <= relTol,
    `${label}: actual=${actual} expected=${expected} (relErr=${(rel * 100).toFixed(4)}%)`
  );
}

console.log("=== EVENT HORIZON GENESIS (CH. 08) PHYSICS VALIDATION SUITE ===");

test("Core Newtonian gravity, field, potential energy, density, and uniform binding energy", () => {
  const M = GP.M_SUN;
  const m = 5.9722e24;
  const r = GP.AU_M;
  const F = GP.gravitationalForce(M, m, r);
  approx(F, 3.542e22, 2e-3, "Sun-Earth force [N]");
  approx(GP.gravitationalAcceleration(M, r), F / m, 1e-12, "g = F/m");
  approx(GP.gravitationalPotentialEnergy(M, m, r), -F * r, 1e-12, "U = -GMm/r");
  const rhoSun = GP.meanDensity(GP.M_SUN, GP.R_SUN);
  approx(rhoSun, 1409.8, 2e-3, "Solar mean density [kg/m^3]");
  const uBind = GP.uniformSphereBindingEnergy(GP.M_SUN, GP.R_SUN);
  approx(uBind, 2.276e41, 2e-3, "Uniform-sphere Solar |U| [J]");
});

test("Free-fall timescale exact ρ^(-1/2) scaling (4x -> ÷2, 100x -> ÷10)", () => {
  const t1 = GP.freeFallTime(1e12);
  const t4 = GP.freeFallTime(4e12);
  const t100 = GP.freeFallTime(1e14);
  approx(t1 / t4, 2.0, 1e-12, "4x density halves t_ff");
  approx(t1 / t100, 10.0, 1e-12, "100x density divides t_ff by 10");
  // Nuclear density free-fall is ~0.13 ms
  approx(GP.freeFallTime(2.7e17) * 1000, 0.1277, 2e-3, "Nuclear density t_ff [ms]");
});

test("Idealised uniform-density hydrostatic equilibrium satisfies -dP/dr === ρGM(r)/r²", () => {
  const M = 25 * GP.M_SUN;
  const R = 8.5 * GP.R_SUN;
  const eq = GP.uniformHydrostaticProfile(M, R, 0.5 * R, 1.0);
  approx(eq.fPressure_N_m3, eq.fGravity_N_m3, 1e-12, "Equilibrium f_pressure == f_gravity");
  assert.strictEqual(eq.fNet_N_m3, 0);
  assert.strictEqual(eq.state, "equilibrium");

  const low = GP.uniformHydrostaticProfile(M, R, 0.5 * R, 0.75);
  assert(low.fNet_N_m3 < 0, "Multiplier < 1 must yield inward net force");
  assert.strictEqual(low.state, "inward_contraction");

  const high = GP.uniformHydrostaticProfile(M, R, 0.5 * R, 1.25);
  assert(high.fNet_N_m3 > 0, "Multiplier > 1 must yield outward net force");
  assert.strictEqual(high.state, "outward_expansion");

  // Cross-check standalone pressureGradient function
  const dPdrStandalone = GP.pressureGradient(eq.enclosedMass_kg, eq.rho_kg_m3, 0.5 * R);
  approx(dPdrStandalone, eq.dPdr_N_m3, 1e-12, "Standalone pressureGradient matches profile");
});

test("AME2020 nuclear binding energy: ⁴He ≈ 7.074, ¹²C ≈ 7.680, ⁵⁶Fe ≈ 8.790, ⁶²Ni ≈ 8.795 (Ni-62 > Fe-56)", () => {
  const curve = GP.evaluateAme2020Curve();
  const bySym = Object.fromEntries(curve.map((x) => [x.symbol, x]));
  assert.strictEqual(bySym["¹H"].bindingPerNucleonMeV, 0);
  approx(bySym["⁴He"].bindingPerNucleonMeV, 7.0739, 5e-4, "He-4 B/A");
  approx(bySym["¹²C"].bindingPerNucleonMeV, 7.6801, 5e-4, "C-12 B/A");
  approx(bySym["¹⁶O"].bindingPerNucleonMeV, 7.9762, 5e-4, "O-16 B/A");
  approx(bySym["²⁸Si"].bindingPerNucleonMeV, 8.4477, 5e-4, "Si-28 B/A");
  approx(bySym["⁵⁶Fe"].bindingPerNucleonMeV, 8.7904, 5e-4, "Fe-56 B/A");
  approx(bySym["⁶²Ni"].bindingPerNucleonMeV, 8.7946, 5e-4, "Ni-62 B/A");
  approx(bySym["²³⁸U"].bindingPerNucleonMeV, 7.5701, 5e-4, "U-238 B/A");
  assert(bySym["⁶²Ni"].bindingPerNucleonMeV > bySym["⁵⁶Fe"].bindingPerNucleonMeV, "Ni-62 must strictly exceed Fe-56");
});

test("Chandrasekhar ideal cold support mass M_Ch = 5.83 Y_e² M☉", () => {
  approx(GP.chandrasekharMassSolar(0.50).massSolar, 1.4575, 1e-6, "Y_e = 0.50");
  const lower = GP.chandrasekharMassSolar(0.40);
  assert(lower.massSolar < GP.chandrasekharMassSolar(0.50).massSolar, "Lowering Y_e lowers M_Ch");
  assert.throws(() => GP.chandrasekharMassSolar(0), RangeError);
  assert.throws(() => GP.chandrasekharMassSolar(1.2), RangeError);
});

test("Ballistic ejecta classification ε = v²/2 − GM/r separates bound vs unbound", () => {
  const M = 10 * GP.M_SUN;
  const r = 1e7; // 10,000 km
  const vEsc = Math.sqrt((2 * GP.G * M) / r);
  const bound = GP.ballisticEjectaClassification(M, r, 0.8 * vEsc);
  const unbound = GP.ballisticEjectaClassification(M, r, 1.2 * vEsc);
  const marg = GP.ballisticEjectaClassification(M, r, vEsc);
  assert.strictEqual(bound.classification, "bound");
  assert(bound.specificEnergy_J_kg < 0);
  assert.strictEqual(unbound.classification, "unbound");
  assert(unbound.specificEnergy_J_kg > 0);
  assert.strictEqual(marg.classification, "marginal");
});

test("Schwarzschild compactness C = Rs/R, reference radii, and horizon rejection for escape/time", () => {
  const M = 10 * GP.M_SUN;
  const refs = GP.schwarzschildReferenceRadii(M);
  approx(refs.rs_m / 1000, 29.5334, 1e-4, "10 M☉ Rs");
  approx(refs.rPh_m / refs.rs_m, 1.5, 1e-12, "Photon sphere 1.5 Rs");
  approx(refs.bCrit_m / refs.rs_m, 2.598076, 1e-6, "b_crit 2.598 Rs");
  approx(refs.rIsco_m / refs.rs_m, 3.0, 1e-12, "ISCO 3.0 Rs");
  approx(GP.compactness(M, refs.rs_m), 1.0, 1e-12, "C = 1 at R = Rs");

  assert.strictEqual(GP.escapeVelocityNewtonian(M, refs.rs_m).available, false);
  assert.strictEqual(GP.gravitationalTimeDilation(M, refs.rs_m).available, false);
  approx(GP.gravitationalTimeDilation(M, 2.0 * refs.rs_m).factor, Math.SQRT1_2, 1e-12, "d_tau/dt at 2 Rs");
});

test("Painlevé–Gullstrand light-cone speeds dr/dT = -c√(Rs/r) ± c outside, at, and inside horizon", () => {
  const M = 10 * GP.M_SUN;
  const rs = GP.schwarzschildRadius(M);
  const out = GP.painleveGullstrandLightSpeeds(M, 4.0 * rs);
  approx(out.outgoing_c, 0.5, 1e-12, "r = 4 Rs outgoing = +0.5 c");
  approx(out.ingoing_c, -1.5, 1e-12, "r = 4 Rs ingoing = -1.5 c");
  assert.strictEqual(out.region, "exterior");

  const hor = GP.painleveGullstrandLightSpeeds(M, rs);
  approx(hor.outgoing_c, 0.0, 1e-12, "r = Rs outgoing = 0");
  approx(hor.ingoing_c, -2.0, 1e-12, "r = Rs ingoing = -2 c");
  assert.strictEqual(hor.region, "horizon");

  const inn = GP.painleveGullstrandLightSpeeds(M, 0.25 * rs);
  approx(inn.outgoing_c, -1.0, 1e-12, "r = 0.25 Rs outgoing = -1 c (inward!)");
  approx(inn.ingoing_c, -3.0, 1e-12, "r = 0.25 Rs ingoing = -3 c");
  assert.strictEqual(inn.region, "interior");
  assert.strictEqual(inn.localLightSpeed_m_s, GP.C);
});

test("Blaauw (1961) instantaneous mass-loss orbit: <50% bound ellipse, >50% unbound escape", () => {
  const r0 = 5.0 * GP.AU_M;
  const Mi = 25 * GP.M_SUN;
  // 20% mass loss (Mf = 20 M☉): e = 5/20 = 0.25 (bound)
  const b = GP.massLossOrbit(Mi, 20 * GP.M_SUN, r0);
  assert.strictEqual(b.bound, true);
  approx(b.eccentricity, 0.25, 1e-12, "e = (Mi-Mf)/Mf");

  // Exactly 50% mass loss (Mf = 12.5 M☉): marginal parabolic (e = 1)
  const p = GP.massLossOrbit(Mi, 12.5 * GP.M_SUN, r0);
  assert.strictEqual(p.bound, false);
  approx(p.eccentricity, 1.0, 1e-12, "50% mass loss -> e = 1");

  // 60% mass loss (Mf = 10 M☉): hyperbolic escape (e = 1.5)
  const u = GP.massLossOrbit(Mi, 10 * GP.M_SUN, r0);
  assert.strictEqual(u.bound, false);
  assert.strictEqual(u.status, "unbound_hyperbolic_escape");
  approx(u.eccentricity, 1.5, 1e-12, "60% mass loss -> e = 1.5");
});

test("Strict input validation rejects zero, negative, NaN, and Infinity", () => {
  assert.throws(() => GP.gravitationalForce(-1, 1, 1), RangeError);
  assert.throws(() => GP.freeFallTime(0), RangeError);
  assert.throws(() => GP.meanDensity(1, NaN), RangeError);
  assert.throws(() => GP.schwarzschildRadius(Infinity), RangeError);
  assert.throws(() => GP.tidalAcceleration(1, 0, 2), RangeError);
  assert.throws(() => GP.massLossOrbit(10, 15, 1e11), RangeError);
});

console.log(`\nSUMMARY: ${passed} passed, ${failed} failed.`);
process.exit(failed === 0 ? 0 : 1);
