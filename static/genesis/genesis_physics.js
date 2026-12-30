/**
 * ============================================================================
 * EVENT HORIZON — CHAPTER 08: GENESIS (From Stardust to a Black Hole)
 * Pure SI Physics Engine (`static/genesis/genesis_physics.js`)
 * ============================================================================
 *
 * Independently testable, zero-DOM physics module used by both:
 *   1. Browser frontend (`window.GenesisPhysics`)
 *   2. Automated Node unit tests (`require("./static/genesis/genesis_physics.js")`)
 *
 * All calculations are performed strictly in SI units (m, kg, s, J, N, Pa)
 * unless a nuclear energy helper explicitly converts Joules / u to MeV.
 *
 * Physical Constants (CODATA 2022 / IAU 2015 — synchronized with
 * `static/physics_lab.js` and `physics_formulas.py`):
 *   G             = 6.67430e-11   m^3 kg^-1 s^-2  (Newtonian gravitational constant)
 *   C             = 299792458.0   m s^-1          (exact speed of light in vacuum)
 *   M_SUN         = 1.98847e30    kg              (IAU nominal solar mass)
 *   R_SUN         = 6.957e8       m               (IAU nominal solar radius)
 *   AU_M          = 1.495978707e11 m              (exact IAU astronomical unit)
 *   G_EARTH_STD   = 9.80665       m s^-2          (exact CODATA standard gravity;
 *                                                  existing Ch 01–07 use 9.81 for legacy parity)
 *   U_TO_MEV      = 931.49410242  MeV / u         (CODATA 2018/2022 atomic mass constant)
 */

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("../physics_lab.js"));
  } else {
    root.GenesisPhysics = factory(root.HorizonPhysics || null);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (HP) {
  "use strict";

  // =========================================================================
  // 1. FUNDAMENTAL CONSTANTS (CODATA 2022 / IAU 2015)
  // =========================================================================
  const G = HP ? HP.G : 6.67430e-11;                 // [m^3 kg^-1 s^-2]
  const C = HP ? HP.C : 299792458.0;                 // [m s^-1]
  const M_SUN = HP ? HP.M_SUN : 1.98847e30;          // [kg]
  const R_SUN = HP ? HP.R_SUN : 6.957e8;             // [m]
  const AU_M = HP ? HP.AU_M : 1.495978707e11;        // [m]
  const G_EARTH_STD = 9.80665;                       // [m s^-2] exact ISO/CODATA standard g
  const G_EARTH_LEGACY = HP ? HP.G_EARTH_STD : 9.81; // [m s^-2] existing app display reference
  const SECONDS_PER_YEAR = 365.25 * 86400.0;         // [s] Julian year
  const B_CRIT_RS = 1.5 * Math.sqrt(3.0);            // ~2.598076211353316

  // Nuclear constants (CODATA 2018/2022 & AME2020 atomic mass evaluation)
  // Reference: Wang, Huang, Kondev, Audi & Naimi (2021, Chinese Physics C 45, 030003)
  const U_TO_MEV = 931.49410242;                     // [MeV / u]
  const M_H1_ATOM_U = 1.007825031898;                // Neutral 1H atomic mass [u] (AME2020)
  const M_NEUTRON_U = 1.00866491595;                 // Free neutron mass [u] (CODATA 2018/AME2020)

  // =========================================================================
  // 2. INPUT VALIDATION HELPERS (Zero NaN / Infinity policy)
  // =========================================================================
  function isFinitePositive(x) {
    return typeof x === "number" && Number.isFinite(x) && x > 0;
  }

  function isFiniteNonNegative(x) {
    return typeof x === "number" && Number.isFinite(x) && x >= 0;
  }

  function assertPositive(x, name) {
    if (!isFinitePositive(x)) {
      throw new RangeError(`${name} must be a finite positive number (received ${x}).`);
    }
  }

  function assertNonNegative(x, name) {
    if (!isFiniteNonNegative(x)) {
      throw new RangeError(`${name} must be a finite non-negative number (received ${x}).`);
    }
  }

  // =========================================================================
  // 3. CORE NEWTONIAN & SCHWARZSCHILD GRAVITY FUNCTIONS (Section 07)
  // =========================================================================

  /**
   * Newton's Universal Law of Gravitation: F = G * M * m / r^2 [N]
   * Assumptions: Spherically symmetric / point masses in weak-field Newtonian regime.
   * Reference: Newton (1687, Principia).
   */
  function gravitationalForce(M, m, r) {
    assertPositive(M, "M (kg)");
    assertPositive(m, "m (kg)");
    assertPositive(r, "r (m)");
    return (G * M * m) / (r * r);
  }

  /**
   * Newtonian gravitational field magnitude: g = G * M / r^2 [m s^-2]
   * Assumptions: Outside a spherically symmetric mass M (Shell Theorem).
   */
  function gravitationalAcceleration(M, r) {
    assertPositive(M, "M (kg)");
    assertPositive(r, "r (m)");
    return (G * M) / (r * r);
  }

  /**
   * Two-body Newtonian gravitational potential energy: U = -G * M * m / r [J]
   * Convention: U -> 0 as r -> infinity; negative values indicate gravitational binding.
   */
  function gravitationalPotentialEnergy(M, m, r) {
    assertPositive(M, "M (kg)");
    assertPositive(m, "m (kg)");
    assertPositive(r, "r (m)");
    return -(G * M * m) / r;
  }

  /**
   * Mean mass density of a sphere: rho = 3M / (4 * pi * R^3) [kg m^-3]
   * Limitations: Average density only; real stars are strongly centrally condensed.
   */
  function meanDensity(M, R) {
    assertPositive(M, "M (kg)");
    assertPositive(R, "R (m)");
    return (3.0 * M) / (4.0 * Math.PI * R * R * R);
  }

  /**
   * Magnitude of gravitational binding energy of an idealised uniform-density sphere:
   *   |U| = 3 * G * M^2 / (5 * R) [J]
   * Assumptions: Uniform density, Newtonian self-gravity.
   * Reference: Kippenhahn, Weigert & Weiss (2012, Stellar Structure and Evolution).
   */
  function uniformSphereBindingEnergy(M, R) {
    assertPositive(M, "M (kg)");
    assertPositive(R, "R (m)");
    return (3.0 * G * M * M) / (5.0 * R);
  }

  /**
   * Schwarzschild event-horizon radius: R_s = 2 * G * M / c^2 [m]
   * Assumptions: Isolated, non-rotating, electrically neutral Schwarzschild spacetime.
   * Reference: Schwarzschild (1916, Sitzungsber. Preuss. Akad. Wiss.).
   */
  function schwarzschildRadius(M) {
    assertPositive(M, "M (kg)");
    return HP ? HP.schwarzschildRadius(M) : (2.0 * G * M) / (C * C);
  }

  /**
   * Dimensionless relativistic compactness parameter:
   *   C = 2 * G * M / (R * c^2) = R_s / R [dimensionless]
   * Note: We explicitly use the convention C = R_s / R (where C = 1 corresponds to R = R_s;
   * some authors define G M / (R c^2) = C / 2).
   */
  function compactness(M, R) {
    assertPositive(M, "M (kg)");
    assertPositive(R, "R (m)");
    return schwarzschildRadius(M) / R;
  }

  /**
   * Newtonian escape speed: v_esc = sqrt(2 * G * M / r) [m s^-1]
   * Limitation: Strictly Newtonian formula; for r <= R_s, no stationary launcher can exist
   * in Schwarzschild spacetime, so we reject r <= R_s or flag relativistic breakdown clearly.
   */
  function escapeVelocityNewtonian(M, r) {
    assertPositive(M, "M (kg)");
    assertPositive(r, "r (m)");
    const rs = schwarzschildRadius(M);
    if (r <= rs) {
      return {
        available: false,
        vEsc_m_s: null,
        beta: null,
        rs_m: rs,
        q: r / rs,
        model: "ANALYTICAL MODEL",
        reason: "Radius r ≤ Rₛ: Newtonian escape speed is physically invalid at or inside the Schwarzschild event horizon.",
      };
    }
    const vEsc = Math.sqrt((2.0 * G * M) / r);
    return {
      available: true,
      vEsc_m_s: vEsc,
      beta: vEsc / C,
      rs_m: rs,
      q: r / rs,
      model: "ANALYTICAL MODEL",
      reason: "",
    };
  }

  /**
   * Idealised pressureless free-fall collapse timescale:
   *   t_ff = sqrt(3 * pi / (32 * G * rho)) [s]
   * Scaling: t_ff proportional to rho^(-1/2) (4x density -> 0.5x time; 100x -> 0.1x).
   * Assumptions: Initially stationary, pressureless, uniform-density Newtonian sphere.
   * Limitations: Real molecular clouds and iron cores include thermal/degeneracy pressure,
   * rotation, magnetic fields, nuclear reactions, neutrinos, and relativistic gravity.
   * Reference: Kippenhahn, Weigert & Weiss (2012); Carroll & Ostlie (2017).
   */
  function freeFallTime(density) {
    assertPositive(density, "density (kg m^-3)");
    return Math.sqrt((3.0 * Math.PI) / (32.0 * G * density));
  }

  /**
   * Einstein mass-energy equivalence: E = deltaMass * c^2 [J]
   * Reference: Einstein (1905, Annalen der Physik 18, 639).
   */
  function massEnergyEquivalent(deltaMass) {
    assertNonNegative(deltaMass, "deltaMass (kg)");
    return deltaMass * C * C;
  }

  /**
   * Hydrostatic pressure gradient required for equilibrium at radius r:
   *   dP/dr = -G * M(r) * rho(r) / r^2 [Pa m^-1 = N m^-3]
   * Sign convention: r increases outward, so dP/dr < 0 means pressure decreases outward,
   * producing an outward pressure-gradient force density f_pressure = -dP/dr > 0.
   * Reference: Kippenhahn, Weigert & Weiss (2012, Eq. 2.1).
   */
  function pressureGradient(enclosedMass, density, radius) {
    assertPositive(enclosedMass, "enclosedMass (kg)");
    assertPositive(density, "density (kg m^-3)");
    assertPositive(radius, "radius (m)");
    return -(G * enclosedMass * density) / (radius * radius);
  }

  /**
   * Analytically solvable idealised uniform-density hydrostatic sphere (Stage 02 Lab):
   *   M(r) = (4/3) * pi * rho * r^3
   *   P(r) = (2 * pi / 3) * G * rho^2 * (R^2 - r^2)   (assuming P(R) = 0)
   *   f_gravity  = rho * G * M(r) / r^2    [N m^-3] (inward magnitude)
   *   f_pressure = supportMultiplier * (-dP/dr) [N m^-3] (outward magnitude)
   *   f_net      = f_pressure - f_gravity  [N m^-3] (+ outward, - inward)
   *
   * Explicitly labelled as an IDEALISED ANALYTICAL MODEL; real massive stars are
   * strongly centrally condensed and not uniform density.
   */
  function uniformHydrostaticProfile(M, R, r, supportMultiplier = 1.0) {
    assertPositive(M, "M (kg)");
    assertPositive(R, "R (m)");
    assertNonNegative(r, "r (m)");
    assertPositive(supportMultiplier, "supportMultiplier");
    if (r > R) {
      throw new RangeError(`Sample radius r (${r} m) cannot exceed stellar radius R (${R} m).`);
    }
    const rho = meanDensity(M, R);
    const enclosedMass = (4.0 / 3.0) * Math.PI * rho * r * r * r;
    const pressureEq_Pa = ((2.0 * Math.PI) / 3.0) * G * rho * rho * (R * R - r * r);
    const centralPressure_Pa = ((2.0 * Math.PI) / 3.0) * G * rho * rho * R * R;
    const fGravity = r === 0 ? 0.0 : (rho * G * enclosedMass) / (r * r);
    // Analytically -dP/dr = (4*pi/3)*G*rho^2*r = rho*G*M(r)/r^2 identically!
    const dPdrEq = -fGravity;
    const fPressure = supportMultiplier * (-dPdrEq);
    const fNet = fPressure - fGravity;
    let state = "equilibrium";
    if (supportMultiplier < 0.999) state = "inward_contraction";
    else if (supportMultiplier > 1.001) state = "outward_expansion";

    return {
      model: "ANALYTICAL MODEL (Idealised Uniform-Density Sphere)",
      rho_kg_m3: rho,
      enclosedMass_kg: enclosedMass,
      pressure_Pa: pressureEq_Pa * supportMultiplier,
      centralPressure_Pa: centralPressure_Pa * supportMultiplier,
      dPdr_N_m3: dPdrEq * supportMultiplier,
      fGravity_N_m3: fGravity,
      fPressure_N_m3: fPressure,
      fNet_N_m3: fNet,
      supportMultiplier,
      state,
    };
  }

  /**
   * Newtonian circular orbital speed: v_circ = sqrt(G * M / r) [m s^-1]
   * Limitation: Weak-field Newtonian formula (r >> R_s).
   */
  function circularOrbitalVelocity(M, r) {
    assertPositive(M, "M (kg)");
    assertPositive(r, "r (m)");
    return Math.sqrt((G * M) / r);
  }

  /**
   * Specific Newtonian orbital / ballistic energy: epsilon = v^2 / 2 - G * M / r [J kg^-1]
   *   epsilon < 0 -> gravitationally bound
   *   epsilon = 0 -> marginal parabolic escape
   *   epsilon > 0 -> unbound (escaping)
   */
  function specificOrbitalEnergy(M, r, velocity) {
    assertPositive(M, "M (kg)");
    assertPositive(r, "r (m)");
    assertNonNegative(velocity, "velocity (m s^-1)");
    return 0.5 * velocity * velocity - (G * M) / r;
  }

  /**
   * Keplerian circular orbital period: T = 2 * pi * sqrt(r^3 / (G * M)) [s]
   */
  function orbitalPeriod(M, r) {
    assertPositive(M, "M (kg)");
    assertPositive(r, "r (m)");
    return 2.0 * Math.PI * Math.sqrt((r * r * r) / (G * M));
  }

  /**
   * Instantaneous spherically-symmetric mass-loss orbit update (Blaauw 1961):
   * Suppose a test body orbits a star of initialMass in a circular orbit of initialRadius r_0
   * with speed v_0 = sqrt(G * M_i / r_0). If the central mass drops instantaneously to
   * finalMass M_f (without recoil kick), the test body retains speed v_0 at periapsis r_0:
   *   - New specific energy: eps_f = v_0^2 / 2 - G * M_f / r_0 = G * (M_i/2 - M_f) / r_0
   *   - New eccentricity:    e = (M_i - M_f) / M_f   (for M_f <= M_i)
   *   - If M_f > M_i / 2 (less than 50% mass lost): bound ellipse with
   *         a_f = r_0 * M_f / (2 * M_f - M_i),  r_apo = r_0 * M_i / (2 * M_f - M_i)
   *   - If M_f == M_i / 2 (exactly 50% mass lost): parabolic escape (e = 1)
   *   - If M_f < M_i / 2 (more than 50% mass lost): hyperbolic unbound escape (e > 1)
   *
   * Reference: Blaauw (1961, Bull. Astron. Inst. Netherlands 15, 265).
   */
  function massLossOrbit(initialMass, finalMass, initialRadius) {
    assertPositive(initialMass, "initialMass (kg)");
    assertPositive(finalMass, "finalMass (kg)");
    assertPositive(initialRadius, "initialRadius (m)");
    if (finalMass > initialMass * 1.000001) {
      throw new RangeError("finalMass cannot exceed initialMass in a stellar mass-loss event.");
    }

    const v0 = circularOrbitalVelocity(initialMass, initialRadius);
    const periodBefore_s = orbitalPeriod(initialMass, initialRadius);
    const massLossFraction = Math.max(0.0, (initialMass - finalMass) / initialMass);
    const specificEnergyAfter = specificOrbitalEnergy(finalMass, initialRadius, v0);
    const eccentricity = Math.abs(initialMass - finalMass) / finalMass;

    let status = "bound_elliptical";
    let semiMajorAxisAfter_m = null;
    let apoapsisAfter_m = null;
    let periodAfter_s = null;

    const denom = 2.0 * finalMass - initialMass;
    if (Math.abs(massLossFraction) < 1e-12) {
      status = "unchanged_circular";
      semiMajorAxisAfter_m = initialRadius;
      apoapsisAfter_m = initialRadius;
      periodAfter_s = periodBefore_s;
    } else if (denom > 1e-9 * initialMass) {
      status = "bound_elliptical";
      semiMajorAxisAfter_m = (initialRadius * finalMass) / denom;
      apoapsisAfter_m = (initialRadius * initialMass) / denom;
      periodAfter_s = orbitalPeriod(finalMass, semiMajorAxisAfter_m);
    } else if (Math.abs(denom) <= 1e-9 * initialMass) {
      status = "marginal_parabolic_escape";
    } else {
      status = "unbound_hyperbolic_escape";
    }

    return {
      model: "ANALYTICAL MODEL (Instantaneous Spherically Symmetric Mass Loss, Blaauw 1961)",
      initialSpeed_m_s: v0,
      massLossFraction,
      eccentricity,
      specificEnergyAfter_J_kg: specificEnergyAfter,
      bound: denom > 1e-9 * initialMass,
      status,
      periapsisAfter_m: initialRadius,
      semiMajorAxisAfter_m,
      apoapsisAfter_m,
      periodBefore_s,
      periodAfter_s,
    };
  }

  /**
   * Schwarzschild stationary gravitational time dilation factor:
   *   d_tau / dt = sqrt(1 - R_s / r)   (strictly exterior r > R_s)
   * Reference: Schwarzschild (1916); Misner, Thorne & Wheeler (1973).
   */
  function gravitationalTimeDilation(M, r) {
    assertPositive(M, "M (kg)");
    assertPositive(r, "r (m)");
    const rs = schwarzschildRadius(M);
    const q = r / rs;
    if (q <= 1.0) {
      return {
        available: false,
        q,
        rs_m: rs,
        factor: null,
        redshiftZ: null,
        model: "ANALYTICAL MODEL",
        reason: "Stationary clock factor undefined at r ≤ Rₛ (no static observer can hover at or inside the event horizon).",
      };
    }
    const factor = Math.sqrt(1.0 - 1.0 / q);
    return {
      available: true,
      q,
      rs_m: rs,
      factor,
      redshiftZ: 1.0 / factor - 1.0,
      model: "ANALYTICAL MODEL",
      reason: "",
    };
  }

  /**
   * Radial tidal acceleration differential across bodyLength:
   *   Delta_a = 2 * G * M * bodyLength / r^3 [m s^-2]
   * Exact in Schwarzschild radial free-fall orthonormal frame as well as Newtonian gravity!
   */
  function tidalAcceleration(M, r, bodyLength = 2.0) {
    assertPositive(M, "M (kg)");
    assertPositive(r, "r (m)");
    assertPositive(bodyLength, "bodyLength (m)");
    return (2.0 * G * M * bodyLength) / (r * r * r);
  }

  // =========================================================================
  // 4. GENESIS-SPECIFIC NUCLEAR, COLLAPSE & HORIZON EQUATIONS
  // =========================================================================

  /**
   * Idealised cold Chandrasekhar mass limit for relativistic degenerate electrons:
   *   M_Ch ≈ 5.83 * Y_e^2 * M_sun
   * where Y_e = Z / A is the electron fraction (electrons per nucleon).
   *   For Y_e = 0.50 (He, C, O, Si): M_Ch ≈ 1.4575 M_sun (~1.46 M_sun)
   *   For Y_e = 26/56 ≈ 0.4643 (Fe-56): M_Ch ≈ 1.257 M_sun
   *   As electron capture lowers Y_e further, the cold support ceiling drops quadratically.
   *
   * Limitations: Assumes cold, non-rotating, ideal relativistic electron degeneracy.
   * Real stellar iron cores also depend on finite temperature, entropy, composition,
   * Coulomb corrections, and general relativity. NOT a direct black hole threshold!
   * Reference: Chandrasekhar (1931, ApJ 74, 81); Kippenhahn, Weigert & Weiss (2012).
   */
  function chandrasekharMassSolar(electronFractionYe) {
    if (typeof electronFractionYe !== "number" || !Number.isFinite(electronFractionYe) || electronFractionYe <= 0 || electronFractionYe > 1.0) {
      throw new RangeError(`electronFractionYe must be in (0, 1] (received ${electronFractionYe}).`);
    }
    const massSolar = 5.83 * electronFractionYe * electronFractionYe;
    return {
      model: "ANALYTICAL MODEL (Cold Ideal Relativistic Electron Degeneracy)",
      electronFractionYe,
      massSolar,
      massKg: massSolar * M_SUN,
    };
  }

  /**
   * Verified AME2020 Atomic Mass Evaluation isotope dataset (neutral atomic masses in u).
   * Source: M. Wang, W. J. Huang, F. G. Kondev, G. Audi & S. Naimi,
   *         "The AME 2020 atomic mass evaluation (II)", Chinese Physics C 45, 030003 (2021).
   */
  const AME2020_ISOTOPES = Object.freeze([
    { symbol: "¹H", name: "Hydrogen-1", Z: 1, N: 0, A: 1, massU: 1.007825031898, role: "Main-sequence fuel" },
    { symbol: "²H", name: "Deuterium", Z: 1, N: 1, A: 2, massU: 2.014101777844, role: "pp-chain intermediate" },
    { symbol: "⁴He", name: "Helium-4", Z: 2, N: 2, A: 4, massU: 4.00260325413, role: "H-burning ash / tightly bound alpha" },
    { symbol: "¹²C", name: "Carbon-12", Z: 6, N: 6, A: 12, massU: 12.0000000000, role: "Triple-alpha product (exact mass standard)" },
    { symbol: "¹⁶O", name: "Oxygen-16", Z: 8, N: 8, A: 16, massU: 15.99491461957, role: "Helium-burning product" },
    { symbol: "²⁰Ne", name: "Neon-20", Z: 10, N: 10, A: 20, massU: 19.9924401762, role: "Carbon-burning product" },
    { symbol: "²⁸Si", name: "Silicon-28", Z: 14, N: 14, A: 28, massU: 27.97692653465, role: "Oxygen-burning product" },
    { symbol: "⁵⁶Fe", name: "Iron-56", Z: 26, N: 30, A: 56, massU: 55.93493633, role: "Dominant silicon-burning iron-group endpoint" },
    { symbol: "⁶²Ni", name: "Nickel-62", Z: 28, N: 34, A: 62, massU: 61.92834537, role: "Highest binding energy per nucleon of all nuclides" },
    { symbol: "¹²⁰Sn", name: "Tin-120", Z: 50, N: 70, A: 120, massU: 119.90220163, role: "Heavy s-process nuclide" },
    { symbol: "²³⁸U", name: "Uranium-238", Z: 92, N: 146, A: 238, massU: 238.05078826, role: "Heavy r-process nuclide (fission releases energy)" },
  ]);

  /**
   * Nuclear binding energy from neutral atomic mass (AME2020 convention):
   *   B = [Z * m_H + N * m_n - m_atom] * c^2
   *   B / A = binding energy per nucleon [MeV / nucleon]
   * Using neutral atomic masses cancels the Z electron masses (ignoring ~eV atomic electron binding).
   * Reference: AME2020 (Wang et al. 2021, Chinese Physics C 45, 030003).
   */
  function nuclearBindingEnergyPerNucleon(Z, N, atomicMassU) {
    if (!Number.isInteger(Z) || Z < 1) throw new RangeError(`Z must be an integer >= 1 (got ${Z}).`);
    if (!Number.isInteger(N) || N < 0) throw new RangeError(`N must be an integer >= 0 (got ${N}).`);
    assertPositive(atomicMassU, "atomicMassU (u)");
    const A = Z + N;
    const massDefectU = Math.max(0.0, Z * M_H1_ATOM_U + N * M_NEUTRON_U - atomicMassU);
    const totalBindingMeV = massDefectU * U_TO_MEV;
    const bindingPerNucleonMeV = totalBindingMeV / A;
    return {
      model: "OBSERVATIONAL DATA + ANALYTICAL MODEL (AME2020)",
      Z,
      N,
      A,
      massDefectU,
      totalBindingMeV,
      bindingPerNucleonMeV,
    };
  }

  function evaluateAme2020Curve() {
    return AME2020_ISOTOPES.map((iso) => {
      const calc = nuclearBindingEnergyPerNucleon(iso.Z, iso.N, iso.massU);
      return { ...iso, ...calc };
    });
  }

  /**
   * Educational hydrogen-to-helium mass-defect fusion energy estimate:
   *   4 * m_H - m_He4 ≈ 0.028697 u (~0.71% of initial 4 * m_H mass)
   * Note: Some energy (~2–5% depending on pp vs CNO chain) escapes directly as neutrinos,
   * and only the central core (not the complete stellar mass) fuses at once.
   */
  function hydrogenFusionEstimate(hydrogenMassKg) {
    assertNonNegative(hydrogenMassKg, "hydrogenMassKg");
    const exactFraction = (4.0 * M_H1_ATOM_U - 4.00260325413) / (4.0 * M_H1_ATOM_U); // ~0.007119
    const deltaMassKg = hydrogenMassKg * exactFraction;
    const energyJ = massEnergyEquivalent(deltaMassKg);
    return {
      model: "ANALYTICAL MODEL (Approximate Mass-Defect Estimate)",
      massConversionFraction: exactFraction,
      deltaMassKg,
      energyJ,
    };
  }

  /**
   * Ballistic Newtonian ejecta classification (Stage 06 Fallback Scenario):
   *   epsilon = v^2 / 2 - G * M / r
   *   epsilon < 0 -> gravitationally bound (returns as fallback)
   *   epsilon = 0 -> marginal escape
   *   epsilon > 0 -> unbound (escapes into interstellar medium)
   *
   * Limitation: Simple ballistic Newtonian test-particle estimate; real supernova ejecta
   * experience hydrodynamical pressure gradients, shock heating, and time-varying enclosed mass.
   */
  function ballisticEjectaClassification(M, r, v) {
    assertPositive(M, "M (kg)");
    assertPositive(r, "r (m)");
    assertNonNegative(v, "v (m s^-1)");
    const eps = specificOrbitalEnergy(M, r, v);
    const vEsc = Math.sqrt((2.0 * G * M) / r);
    const tol = 1e-9 * ((G * M) / r);
    let classification = "bound";
    if (Math.abs(eps) <= tol) classification = "marginal";
    else if (eps > 0) classification = "unbound";
    return {
      model: "ANALYTICAL MODEL (Illustrative Ballistic Newtonian Approximation)",
      specificEnergy_J_kg: eps,
      escapeSpeed_m_s: vEsc,
      speedRatio: v / vEsc,
      classification,
    };
  }

  /**
   * Ingoing Painlevé–Gullstrand coordinate radial light speeds (Stage 07 Light-Cone Diagram):
   *   ds^2 = -(1 - R_s/r) c^2 dT^2 + 2 c sqrt(R_s/r) dT dr + dr^2 + r^2 dOmega^2
   * Radial null geodesics (ds^2 = 0) satisfy:
   *   dr/dT = -c * sqrt(R_s / r) ± c
   *   - Outgoing family: dr/dT = +c * (1 - sqrt(R_s / r))
   *       r > R_s: positive (can increase areal radius)
   *       r = R_s: zero (outgoing light hovers at fixed r)
   *       r < R_s: negative (forced to decrease areal radius!)
   *   - Ingoing family:  dr/dT = -c * (1 + sqrt(R_s / r))  (always negative)
   *
   * Note: These are COORDINATE radial speeds in stationary Schwarzschild Painlevé–Gullstrand
   * coordinates. Locally measured light speed in any free-falling inertial frame is ALWAYS c!
   * Reference: Painlevé (1921); Gullstrand (1922); Martel & Poisson (2001, Am. J. Phys. 69, 476).
   */
  function painleveGullstrandLightSpeeds(M, r) {
    assertPositive(M, "M (kg)");
    assertPositive(r, "r (m)");
    const rs = schwarzschildRadius(M);
    const q = r / rs;
    const sqrtInvQ = Math.sqrt(1.0 / q);
    const outgoing_c = 1.0 - sqrtInvQ;
    const ingoing_c = -(1.0 + sqrtInvQ);
    let region = "exterior";
    if (Math.abs(q - 1.0) < 1e-9) region = "horizon";
    else if (q < 1.0) region = "interior";
    return {
      model: "ANALYTICAL MODEL (Stationary Schwarzschild Painlevé–Gullstrand Coordinates)",
      rs_m: rs,
      q,
      region,
      outgoing_c,
      ingoing_c,
      outgoing_m_s: outgoing_c * C,
      ingoing_m_s: ingoing_c * C,
      localLightSpeed_m_s: C,
    };
  }

  /**
   * Standard Schwarzschild reference radii in meters for mass M [kg]:
   *   R_h    = R_s
   *   R_ph   = 1.5 * R_s
   *   b_crit = (3 * sqrt(3) / 2) * R_s ≈ 2.598076 * R_s
   *   R_ISCO = 3.0 * R_s
   */
  function schwarzschildReferenceRadii(M) {
    assertPositive(M, "M (kg)");
    const rs = schwarzschildRadius(M);
    return {
      model: "ANALYTICAL MODEL (Non-Rotating Uncharged Schwarzschild Geometry)",
      rs_m: rs,
      rPh_m: 1.5 * rs,
      bCrit_m: B_CRIT_RS * rs,
      rIsco_m: 3.0 * rs,
      bCrit_rs: B_CRIT_RS,
    };
  }

  return Object.freeze({
    // Constants
    G,
    C,
    M_SUN,
    R_SUN,
    AU_M,
    G_EARTH_STD,
    G_EARTH_LEGACY,
    SECONDS_PER_YEAR,
    B_CRIT_RS,
    U_TO_MEV,
    M_H1_ATOM_U,
    M_NEUTRON_U,
    AME2020_ISOTOPES,

    // Core Section 07 functions
    gravitationalForce,
    gravitationalAcceleration,
    gravitationalPotentialEnergy,
    meanDensity,
    uniformSphereBindingEnergy,
    schwarzschildRadius,
    compactness,
    escapeVelocityNewtonian,
    freeFallTime,
    massEnergyEquivalent,
    pressureGradient,
    uniformHydrostaticProfile,
    circularOrbitalVelocity,
    specificOrbitalEnergy,
    orbitalPeriod,
    massLossOrbit,
    gravitationalTimeDilation,
    tidalAcceleration,

    // Genesis specialized functions
    chandrasekharMassSolar,
    nuclearBindingEnergyPerNucleon,
    evaluateAme2020Curve,
    hydrogenFusionEstimate,
    ballisticEjectaClassification,
    painleveGullstrandLightSpeeds,
    schwarzschildReferenceRadii,
  });
});
