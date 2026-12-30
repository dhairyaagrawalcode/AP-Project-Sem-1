/**
 * ============================================================================
 * EVENT HORIZON — CHAPTER 08: GENESIS (From Stardust to a Black Hole)
 * Eight-Stage Curriculum, Segmented Educational Timescales & Scenario Metadata
 * (`static/genesis/genesis_stages.js`)
 * ============================================================================
 *
 * Strictly separates educational animation duration (Quick Exhibition ~2.5 min
 * vs Detailed Physics ~7 min) from real astrophysical timescales (millions of
 * years down to fractions of a second).
 */

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory(require("./genesis_research.js"));
  } else {
    root.GenesisStages = factory(root.GenesisResearch);
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function (GR) {
  "use strict";

  const MC = GR ? GR.MODEL_CLASSES : {};

  // Playback speeds required by Section 05
  const PLAYBACK_SPEEDS = Object.freeze([0.25, 0.5, 1, 2, 4]);

  // Two educational tour durations (seconds per stage sum to ~150 s = 2.5 min or ~420 s = 7 min)
  const TOUR_PROFILES = Object.freeze({
    quick: {
      id: "quick",
      label: "Quick Exhibition (~2.5 min)",
      totalSec: 152,
      stageDurations: [18, 19, 20, 19, 18, 20, 19, 19],
    },
    detailed: {
      id: "detailed",
      label: "Detailed Physics (~7 min)",
      totalSec: 420,
      stageDurations: [50, 52, 56, 54, 52, 56, 50, 50],
    },
  });

  // Three physically motivated Stage 06 scenarios (Section 13)
  const STAGE6_SCENARIOS = Object.freeze({
    supernova_ns: {
      id: "supernova_ns",
      shortLabel: "A · Supernova → Neutron Star",
      title: "Scenario A — Successful Supernova → Neutron Star",
      remnantType: "Neutron Star",
      remnantMassSolar: 1.5,
      progenitorMassSolar: 18.0,
      summary:
        "Core bounce launches a shock that initially stalls, then intense neutrino heating from the hot proto-neutron star revives it, expelling the outer layers and leaving a stable ~1.5 M☉ neutron star supported by nuclear-matter pressure and neutron degeneracy.",
      physicsNote:
        "Survival requires the final baryonic/gravitational mass to remain below the dense-matter maximum mass (~2.0–2.3 M☉, equation-of-state dependent).",
      modelClass: MC.RESEARCH,
    },
    failed_bh: {
      id: "failed_bh",
      shortLabel: "B · Failed Explosion → Black Hole",
      title: "Scenario B — Failed Explosion → Direct Black Hole",
      remnantType: "Black Hole",
      remnantMassSolar: 12.5,
      progenitorMassSolar: 25.0,
      summary:
        "The stalled shock never revives against heavy infalling core shells. Continuous accretion pushes the proto-neutron star past its maximum stable mass, collapsing directly into a black hole with at most a faint optical transient (similar to Hubble candidate N6946-BH1).",
      physicsNote:
        "No bright supernova explosion is mandatory to form a black hole; quiet disappearance is a predicted pathway of high-compactness cores.",
      modelClass: MC.RESEARCH,
    },
    fallback_bh: {
      id: "fallback_bh",
      shortLabel: "C · Fallback SN → Black Hole",
      title: "Scenario C — Fallback Supernova → Black Hole",
      remnantType: "Black Hole",
      remnantMassSolar: 8.0,
      progenitorMassSolar: 25.0,
      summary:
        "An initial explosion accelerates outer layers outward (unbound, ε > 0), while slower inner ejecta remain gravitationally bound (ε < 0), decelerate, and fall back onto the proto-neutron star—driving it over the stability threshold into a black hole.",
      physicsNote:
        "Specific Newtonian ballistic energy ε = v²/2 − GM/r provides an illustrative separation of escaping (ε > 0) vs. bound fallback (ε < 0) ejecta.",
      modelClass: MC.ANALYTICAL,
    },
  });

  // Eight sequential stages of Chapter 08 — GENESIS
  const STAGES = Object.freeze([
    {
      index: 0,
      num: "01",
      short: "01 Cloud",
      title: "Molecular Cloud and Protostar",
      process: "Gravitational Contraction & Angular Momentum Spin-Up",
      astrophysicalTimescale: "~10⁵ – 10⁶ years (representative dense core collapse)",
      scaleNote: "Scale: ~10¹⁶ m (~0.3 pc) cloud core contracting toward protostellar scale",
      equationLabel: "t_ff = √(3π / 32Gρ)  ·  |U| = 3GM² / (5R)",
      modelClasses: [MC.ANALYTICAL, MC.ILLUSTRATIVE],
      summary:
        "Inside a cold interstellar molecular cloud of hydrogen and dust, a sufficiently dense pocket loses support and contracts under self-gravity. Decreasing gravitational potential energy converts into thermal energy, heating a spinning central protostar.",
      transitionHint: "Next: Once core temperature exceeds ~10⁷ K, hydrogen fusion ignites and halts contraction.",
      teachingQ: "Why does contracting gas heat up instead of staying cold?",
      teachingA:
        "As gravity pulls gas inward, gravitational potential energy U = −3GM²/(5R) becomes more negative. By energy conservation and the virial theorem, roughly half the released gravitational energy heats the gas while the rest is radiated away.",
      limitations:
        "Free-fall time assumes an initially stationary, pressureless, uniform-density sphere. Particle contraction in the 3D viewport is an illustrative central-field visualization, not a full 3D self-gravitating hydrodynamic simulation.",
    },
    {
      index: 1,
      num: "02",
      short: "02 Main Seq",
      title: "Main Sequence and Stellar Equilibrium",
      process: "Hydrostatic Equilibrium & CNO Hydrogen Fusion",
      astrophysicalTimescale: "~6–10 million years (representative ~25 M☉ massive star)",
      scaleNote: "Scale: ~8–10 R☉ (~6 × 10⁹ m) hot blue-white O/B massive star",
      equationLabel: "dP/dr = −G M(r) ρ(r) / r²  ·  E = Δm c²",
      modelClasses: [MC.ANALYTICAL, MC.ILLUSTRATIVE],
      summary:
        "A massive blue-white star avoids immediate collapse because inward gravity at every shell is balanced by an outward thermal and radiation pressure gradient, sustained by CNO-cycle hydrogen fusion converting ~0.7% of fused core hydrogen mass into energy.",
      transitionHint: "Next: When core hydrogen runs out, the core contracts, heats up, and ignites heavier elements.",
      teachingQ: "If gravity is continuously pulling the star inward, why does it stay stable for millions of years?",
      teachingA:
        "Short answer: Outward pressure from hot, fusion-heated plasma pushes back with the exact force needed to match gravity at every radius. Mathematically: hydrostatic equilibrium dP/dr = −GM(r)ρ(r)/r² holds f_pressure − f_gravity = 0.",
      limitations:
        "The interactive pressure profile uses an analytically solvable uniform-density sphere (P(r) = (2π/3)Gρ²(R²−r²)) as a transparent teaching benchmark; real massive stars are strongly centrally condensed and only fuse hydrogen inside their core.",
    },
    {
      index: 2,
      num: "03",
      short: "03 Shells",
      title: "Nuclear Fusion and Layer Formation",
      process: "Progressive Onion-Shell Burning & Neutrino Cooling",
      astrophysicalTimescale: "Myr (H) → kyr (He) → centuries (C) → months (Ne/O) → ~1 day (Si)",
      scaleNote: "Scale: Expanded supergiant envelope surrounding compact concentric burning shells",
      equationLabel: "H → He → C → Ne → O → Si → Fe-group",
      modelClasses: [MC.RESEARCH, MC.ILLUSTRATIVE],
      summary:
        "Successive core contractions ignite heavier fusion fuels, building concentric composition shells (H, He, C, Ne, O, Si) around an iron-group core. Because later stages yield less energy per nucleon and lose vast heat via thermal neutrinos, timescales collapse from millions of years to ~1 day.",
      transitionHint: "Next: Silicon burning builds an iron-group core that cannot generate net fusion energy.",
      teachingQ: "Why does silicon burning finish in roughly a single day after hydrogen lasted millions of years?",
      teachingA:
        "Two reasons compound: heavier nuclei yield far less binding energy per nucleon, and above ~5 × 10⁸ K thermal neutrino pairs stream straight out of the core—carrying away millions of times more power than starlight.",
      limitations:
        "Representative temperatures and burning durations are taken from Woosley, Heger & Weaver (2002) for a 25 M☉ solar-metallicity model and vary with stellar mass and metallicity. Cutaway shell colors encode composition, not literal optical colors, and not all shells burn simultaneously.",
    },
    {
      index: 3,
      num: "04",
      short: "04 Fe Core",
      title: "Iron Core and Loss of Support",
      process: "Binding-Energy Peak, Electron Capture & Photodisintegration",
      astrophysicalTimescale: "Hours to final seconds before collapse",
      scaleNote: "Scale: Compact degenerate iron-group core (~1,500–3,000 km) inside star",
      equationLabel: "B/A = [Zm_H + Nm_n − m_atom]c² / A  ·  M_Ch ≈ 5.83 Y_e² M☉",
      modelClasses: [MC.OBSERVATIONAL, MC.ANALYTICAL, MC.ILLUSTRATIVE],
      summary:
        "Iron-group nuclei (⁵⁶Fe, ⁶²Ni) sit near the maximum of nuclear binding energy per nucleon (~8.79 MeV/A), so fusion stops releasing energy. As the degenerate core grows near its Chandrasekhar support ceiling, photodisintegration and electron capture (p + e⁻ → n + νₑ) strip pressure support.",
      transitionHint: "Next: Pressure falls abruptly and the iron core plunges inward in fractions of a second.",
      teachingQ: "Does Iron-56 have the absolute highest binding energy per nucleon of all elements?",
      teachingA:
        "No—verified AME2020 nuclear masses show Nickel-62 (8.7946 MeV/A) is slightly higher than Iron-56 (8.7904 MeV/A). Iron-56 dominates stellar cores because silicon burning proceeds through alpha-particle chains to ⁵⁶Ni, which decays to ⁵⁶Fe.",
      limitations:
        "M_Ch ≈ 5.83 Y_e² M☉ describes a cold, ideal electron-degenerate sphere; real iron cores include finite temperature, entropy, relativity, and electron capture. M_Ch triggers core collapse—it is NOT a direct black-hole threshold.",
    },
    {
      index: 4,
      num: "05",
      short: "05 Collapse",
      title: "Gravitational Core Collapse",
      process: "Differential Collapse, Nuclear Bounce & Stalled Shock",
      astrophysicalTimescale: "~0.2 – 0.5 seconds (inner iron-core collapse & bounce)",
      scaleNote: "SCALE ZOOM: Outer star (~10 R☉) → Inner core (~1,500 km) → Proto-NS (~30 km)",
      equationLabel: "t_ff = √(3π / 32Gρ)  ∝  ρ^(−1/2)",
      modelClasses: [MC.ANALYTICAL, MC.RESEARCH, MC.ILLUSTRATIVE],
      summary:
        "Different radial layers respond on different timescales: the inner iron core collapses homologously to nuclear density (~2.7 × 10¹⁷ kg/m³), stiffens and rebounds, launching an outward shock wave around a hot proto-neutron star while neutrinos become trapped in the dense core.",
      transitionHint: "Next: The shock stalls—whether neutrino heating revives it decides neutron star vs. black hole.",
      teachingQ: "Why does the whole star not collapse instantaneously at the same moment?",
      teachingA:
        "Free-fall time scales as ρ^(−1/2). The dense iron core (~10¹² kg/m³) collapses in tenths of a second, whereas the tenuous outer envelope takes hours to even learn that the core has vanished.",
      limitations:
        "Newtonian free-fall gives a useful timescale estimate but omits pressure, neutrinos, nuclear reactions, and relativistic gravity—and is never extrapolated through an event horizon. The bounce sequence is a research-informed illustrative animation.",
    },
    {
      index: 5,
      num: "06",
      short: "06 Outcomes",
      title: "Supernova and Alternative Outcomes",
      process: "Shock Revival vs. Failed Explosion vs. Fallback Collapse",
      astrophysicalTimescale: "Seconds (shock revival / collapse) → days–months (remnant expansion)",
      scaleNote: "Scale: Proto-NS (~30 km) to expanding ejecta cavity (>10¹¹ m)",
      equationLabel: "ε = v² / 2 − GM / r   (ε < 0 bound · ε > 0 escaping)",
      modelClasses: [MC.RESEARCH, MC.ANALYTICAL, MC.ILLUSTRATIVE],
      summary:
        "Explore three physically motivated outcomes: (A) neutrino-driven shock revival produces a supernova and surviving neutron star; (B) a failed explosion collapses directly into a black hole; or (C) partial fallback of bound ejecta (ε < 0) pushes the remnant into a black hole.",
      transitionHint: "Next: When the collapsing remnant compacts inside R_s, an event horizon forms.",
      teachingQ: "Does every star heavier than 20 M☉ automatically become a black hole?",
      teachingA:
        "No. Modern supernova simulations (Sukhbold et al. 2016) show interleaved islands of explosions and collapses governed by core compactness, metallicity, mass loss, rotation, binary stripping, and the dense-matter equation of state.",
      limitations:
        "Ballistic energy ε = v²/2 − GM/r is an illustrative Newtonian ejecta classification; real ejecta experience pressure gradients, shocks, and changing gravitational mass. No invented black-hole probability percentages are used.",
    },
    {
      index: 6,
      num: "07",
      short: "07 Horizon",
      title: "Formation of the Event Horizon",
      process: "Compactness C = R_s/R → 1 & Causal Light-Cone Tilt",
      astrophysicalTimescale: "Milliseconds (dynamical horizon formation) → settled Schwarzschild state",
      scaleNote: "Scale: Final 10 M☉ Schwarzschild horizon R_s = 29.53 km (seamless Ch. 07 continuity)",
      equationLabel: "R_s = 2GM/c²  ·  C = R_s/R  ·  dr/dT = −c√(R_s/r) ± c",
      modelClasses: [MC.ANALYTICAL, MC.ILLUSTRATIVE],
      summary:
        "As the collapsing remnant contracts inside its Schwarzschild radius R_s = 2GM/c², outgoing radial light cones tilt completely inward (dr/dT ≤ 0 in Painlevé–Gullstrand coordinates). The settled non-rotating black hole connects seamlessly to Chapter 07 with photon sphere 1.5 R_s, shadow 2.598 R_s, and ISCO 3 R_s.",
      transitionHint: "Next: Compare the surrounding space before and after black-hole formation.",
      teachingQ: "Does light slow down locally when it gets trapped at the event horizon?",
      teachingA:
        "No—locally measured light speed is always exactly c. In horizon-crossing Painlevé–Gullstrand coordinates, the coordinate speed dr/dT = c(1 − √(R_s/r)) drops to zero at R_s because spacetime itself tilts the entire future light cone inward.",
      limitations:
        "The final geometry assumes a settled, non-rotating, electrically neutral Schwarzschild black hole. An event horizon is a global causal boundary (not a solid surface), and dynamically identifying it requires full spacetime evolution beyond evaluating R_s alone.",
    },
    {
      index: 7,
      num: "08",
      short: "08 Aftermath",
      title: "Aftermath and Surrounding Environment",
      process: "Before vs. After Regional Transformation & Quiet Black Hole Mode",
      astrophysicalTimescale: "Before collapse → immediately after (s–days) → later evolution (centuries+)",
      scaleNote: "Scale: Synchronized regional view (~10 AU orbit & host ISM cavity)",
      equationLabel: "e = (M_i − M_f) / M_f   (unbound if >50% mass lost instantaneously)",
      modelClasses: [MC.ANALYTICAL, MC.OBSERVATIONAL, MC.ILLUSTRATIVE],
      summary:
        "Drag the Before/After comparison slider to inspect how the region transforms: stellar luminosity vanishes, heavy elements expand outward (if exploded), mass loss stretches distant orbits (Blaauw 1961), and accretion disks or jets form ONLY when surrounding gas is captured—toggle Quiet Black Hole to see an isolated dark lens.",
      transitionHint: "Open Lab & Docs → Experiments for quantitative calculators, AME2020 graphs & Stellar Fate Lab.",
      teachingQ: "If a massive star turns into a black hole, does it start sucking in distant planets and stars?",
      teachingA:
        "No! Outside the progenitor's former radius, gravitational pull GM/r² depends only on mass. If the star loses mass during collapse, distant gravity actually becomes WEAKER and orbits expand or become eccentric (or unbind if >50% mass is lost).",
      limitations:
        "Mass-loss orbital change uses the instantaneous spherically symmetric Blaauw (1961) model without natal kick asymmetry. Accretion disk and jets are explicitly conditional toggles—not automatic properties of every black hole.",
    },
  ]);

  return Object.freeze({
    PLAYBACK_SPEEDS,
    TOUR_PROFILES,
    STAGE6_SCENARIOS,
    STAGES,
  });
});
