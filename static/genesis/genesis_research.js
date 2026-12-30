/**
 * ============================================================================
 * EVENT HORIZON — CHAPTER 08: GENESIS
 * Scientific Classification Taxonomy, Representative Stellar Evolution Data,
 * Stellar Fate Pathways & Authentic Peer-Reviewed References
 * (`static/genesis/genesis_research.js`)
 * ============================================================================
 */

(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.GenesisResearch = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  // =========================================================================
  // 1. SCIENTIFIC MODEL CLASSIFICATION (Section 06)
  // =========================================================================
  const MODEL_CLASSES = Object.freeze({
    ANALYTICAL: {
      id: "ANALYTICAL",
      label: "ANALYTICAL MODEL",
      short: "Analytical",
      desc: "Calculated directly from a published closed-form physical equation.",
    },
    NUMERICAL: {
      id: "NUMERICAL",
      label: "NUMERICAL MODEL",
      short: "Numerical",
      desc: "Computed via numerical integration or iterative physical solver.",
    },
    OBSERVATIONAL: {
      id: "OBSERVATIONAL",
      label: "OBSERVATIONAL DATA",
      short: "Observational",
      desc: "Measured or inferred from peer-reviewed astronomical or nuclear experiments.",
    },
    RESEARCH: {
      id: "RESEARCH",
      label: "RESEARCH MODEL",
      short: "Research Model",
      desc: "Representative values taken from published stellar-evolution simulations.",
    },
    ILLUSTRATIVE: {
      id: "ILLUSTRATIVE",
      label: "ILLUSTRATIVE VISUALIZATION",
      short: "Illustrative",
      desc: "Educational 3D animation depicting a mechanism without solving full 3D hydrodynamics.",
    },
  });

  // =========================================================================
  // 2. REPRESENTATIVE 25 M☉ SOLAR-METALLICITY NUCLEAR BURNING STAGES (Stage 03)
  // Source: Woosley, Heger & Weaver (2002), Reviews of Modern Physics 74, 1015
  //         (Table I — non-rotating solar-metallicity 25 M☉ model).
  // Clearly labeled as a model-specific representative massive star, NOT universal.
  // =========================================================================
  const BURNING_LAYERS = Object.freeze([
    {
      id: "H",
      layerIndex: 0,
      name: "Hydrogen-Rich Envelope",
      fuel: "Hydrogen (¹H)",
      product: "Helium (⁴He)",
      reaction: "4 ¹H → ⁴He + 2 e⁺ + 2 νₑ + γ  (CNO cycle dominant in massive stars)",
      tempRangeK: "~3.8 × 10⁷ K (core) — cooler envelope",
      tempK: 3.8e7,
      durationLabel: "~6.7 × 10⁶ years",
      durationSeconds: 6.7e6 * 365.25 * 86400,
      color: "#60a5fa",
      radiusNorm: 1.0,
      note: "Outer hydrogen-rich envelope surrounding the evolving interior; main-sequence H core burning lasts millions of years.",
      modelClass: MODEL_CLASSES.RESEARCH,
      citation: "Woosley, Heger & Weaver (2002, Rev. Mod. Phys. 74, 1015, Table I)",
    },
    {
      id: "He",
      layerIndex: 1,
      name: "Helium-Rich Shell",
      fuel: "Helium (⁴He)",
      product: "Carbon (¹²C), Oxygen (¹⁶O)",
      reaction: "3 ⁴He → ¹²C + γ  (triple-alpha);  ¹²C + ⁴He → ¹⁶O + γ",
      tempRangeK: "~2.0 × 10⁸ K",
      tempK: 2.0e8,
      durationLabel: "~8.4 × 10⁵ years",
      durationSeconds: 8.4e5 * 365.25 * 86400,
      color: "#34d399",
      radiusNorm: 0.78,
      note: "Much less energy released per nucleon than hydrogen burning, so core helium burning finishes roughly 8× faster.",
      modelClass: MODEL_CLASSES.RESEARCH,
      citation: "Woosley, Heger & Weaver (2002, Rev. Mod. Phys. 74, 1015, Table I)",
    },
    {
      id: "C",
      layerIndex: 2,
      name: "Carbon-Rich Shell",
      fuel: "Carbon (¹²C)",
      product: "Neon (²⁰Ne), Magnesium (²⁴Mg)",
      reaction: "¹²C + ¹²C → ²⁰Ne + α  /  ²³Na + p",
      tempRangeK: "~8.4 × 10⁸ K",
      tempK: 8.4e8,
      durationLabel: "~5.2 × 10² years",
      durationSeconds: 520 * 365.25 * 86400,
      color: "#fbbf24",
      radiusNorm: 0.62,
      note: "Thermal neutrino pair-production losses suddenly dominate over photon radiation, accelerating evolution drastically.",
      modelClass: MODEL_CLASSES.RESEARCH,
      citation: "Woosley, Heger & Weaver (2002, Rev. Mod. Phys. 74, 1015, Table I)",
    },
    {
      id: "Ne",
      layerIndex: 3,
      name: "Neon-Rich Shell",
      fuel: "Neon (²⁰Ne)",
      product: "Oxygen (¹⁶O), Magnesium (²⁴Mg)",
      reaction: "²⁰Ne + γ → ¹⁶O + α;  ²⁰Ne + α → ²⁴Mg + γ",
      tempRangeK: "~1.57 × 10⁹ K",
      tempK: 1.57e9,
      durationLabel: "~0.89 years (~11 months)",
      durationSeconds: 0.89 * 365.25 * 86400,
      color: "#fb923c",
      radiusNorm: 0.49,
      note: "Photodisintegration begins to play a key role alongside alpha captures; intense neutrino cooling drains core heat.",
      modelClass: MODEL_CLASSES.RESEARCH,
      citation: "Woosley, Heger & Weaver (2002, Rev. Mod. Phys. 74, 1015, Table I)",
    },
    {
      id: "O",
      layerIndex: 4,
      name: "Oxygen-Rich Shell",
      fuel: "Oxygen (¹⁶O)",
      product: "Silicon (²⁸Si), Sulfur (³²S)",
      reaction: "¹⁶O + ¹⁶O → ²⁸Si + α  /  ³¹P + p",
      tempRangeK: "~2.09 × 10⁹ K",
      tempK: 2.09e9,
      durationLabel: "~0.40 years (~5 months)",
      durationSeconds: 0.40 * 365.25 * 86400,
      color: "#f97316",
      radiusNorm: 0.37,
      note: "Neutrino luminosity exceeds surface optical luminosity by factors of ~10⁵; the outer envelope has no time to react.",
      modelClass: MODEL_CLASSES.RESEARCH,
      citation: "Woosley, Heger & Weaver (2002, Rev. Mod. Phys. 74, 1015, Table I)",
    },
    {
      id: "Si",
      layerIndex: 5,
      name: "Silicon-Rich Shell",
      fuel: "Silicon (²⁸Si)",
      product: "Iron-group nuclei (⁵⁶Ni → ⁵⁶Fe)",
      reaction: "Photodisintegration + α-capture network → iron-group peak (A ≈ 56)",
      tempRangeK: "~3.65 × 10⁹ K",
      tempK: 3.65e9,
      durationLabel: "~0.73 days (~18 hours)",
      durationSeconds: 0.73 * 86400,
      color: "#fb7185",
      radiusNorm: 0.25,
      note: "Last exothermic nuclear burning phase. Silicon burns to iron-group nuclei in roughly a day in a 25 M☉ star.",
      modelClass: MODEL_CLASSES.RESEARCH,
      citation: "Woosley, Heger & Weaver (2002, Rev. Mod. Phys. 74, 1015, Table I)",
    },
    {
      id: "Fe",
      layerIndex: 6,
      name: "Iron-Group Core",
      fuel: "Inert Fe-group ash (no net exothermic fusion)",
      product: "Collapses via e⁻ capture & photodisintegration",
      reaction: "p + e⁻ → n + νₑ  (electron capture);  ⁵⁶Fe + γ → 13 ⁴He + 4 n",
      tempRangeK: "> 5 × 10⁹ K at onset of collapse",
      tempK: 5.5e9,
      durationLabel: "< 1 second (collapse)",
      durationSeconds: 0.35,
      color: "#e2e8f0",
      radiusNorm: 0.14,
      note: "Iron-group nuclei sit near the peak of nuclear binding energy per nucleon (~8.79 MeV/A). Fusing them absorbs energy instead of releasing it.",
      modelClass: MODEL_CLASSES.RESEARCH,
      citation: "Woosley, Heger & Weaver (2002); AME2020 (Wang et al. 2021)",
    },
  ]);

  // =========================================================================
  // 3. STELLAR FATE PATHWAYS & QUALITATIVE INFLUENCING FACTORS (Section 14)
  // Explicitly avoids simplistic "M > 20 M☉ => always BH" or fake probability scores!
  // =========================================================================
  const STELLAR_FATE_PATHWAYS = Object.freeze([
    {
      id: "white_dwarf",
      title: "Low / Intermediate-Mass Star → White Dwarf",
      typicalMass: "Roughly ≲ 8 M☉ (model-dependent)",
      remnant: "Carbon–Oxygen or Oxygen–Neon White Dwarf (supported by electron degeneracy)",
      mechanism: "Envelope shed as a planetary nebula before core reaches iron burning; no core collapse.",
      citation: "Kippenhahn, Weigert & Weiss (2012)",
    },
    {
      id: "neutron_star",
      title: "Massive Iron-Core Collapse + Successful Shock Revival → Neutron Star",
      typicalMass: "Many stars ~8–25 M☉ (plus islands of explodability at higher mass)",
      remnant: "Neutron Star (~1.2–2.1 M☉, supported by nuclear matter pressure & neutron degeneracy)",
      mechanism: "Core bounce + neutrino heating revives stalled shock, ejecting outer layers as a core-collapse supernova.",
      citation: "Sukhbold et al. (2016, ApJ 821, 38); Janka (2012, Annu. Rev. Nucl. Part. Sci.)",
    },
    {
      id: "failed_sn_bh",
      title: "Failed Explosion (Direct Core Collapse) → Black Hole",
      typicalMass: "Compact pre-supernova cores (non-monotonic islands across ~18–40+ M☉)",
      remnant: "Stellar-Mass Black Hole (retaining much of the He core or entire star)",
      mechanism: "Stalled shock fails to revive; continuous accretion pushes proto-neutron star above maximum stable mass.",
      observation: "Candidate observed disappearing red supergiant N6946-BH1 (Adams et al. 2017, MNRAS 468, 4968).",
      citation: "Sukhbold et al. (2016); O'Connor & Ott (2011, ApJ 730, 70); Adams et al. (2017)",
    },
    {
      id: "fallback_bh",
      title: "Fallback Supernova → Black Hole",
      typicalMass: "Marginal explosion energy relative to envelope binding energy",
      remnant: "Black Hole formed after partial outward explosion",
      mechanism: "Shock launches outer layers, but gravitationally bound inner ejecta (ε < 0) decelerate and fall back onto the proto-neutron star.",
      citation: "Woosley, Heger & Weaver (2002); Zhang, Woosley & Heger (2008, ApJ 679, 639)",
    },
    {
      id: "pisn",
      title: "Pair-Instability Disruption → Potentially No Compact Remnant",
      typicalMass: "Very massive low-metallicity helium cores (~65–130 M☉ He core)",
      remnant: "No black hole or neutron star — complete disruption",
      mechanism: "High-energy photons convert into e⁻e⁺ pairs, softening pressure support and triggering runaway explosive oxygen/silicon burning.",
      citation: "Woosley, Heger & Weaver (2002); Heger & Woosley (2002, ApJ 567, 532)",
    },
  ]);

  // Qualitative factor guides (no invented probability equations!)
  const FATE_FACTORS = Object.freeze({
    metallicity: {
      low: "Low metallicity (Z ≪ Z☉): Weaker line-driven stellar winds retain more mass and angular momentum, producing heavier cores and larger potential black holes (as seen in ESA Gaia BH3, 32.7 M☉).",
      solar: "Solar metallicity (Z ≈ Z☉): Moderate radiatively driven winds strip significant hydrogen envelope before core collapse.",
      high: "High metallicity (Z > Z☉): Strong winds remove much of the outer envelope, often reducing final core mass prior to collapse.",
    },
    winds: {
      weak: "Weak mass loss: Star retains a heavier envelope, increasing binding energy and making fallback or black hole formation more plausible.",
      nominal: "Standard massive-star wind prescription (Vink / Dutch-type): Significant mass stripped during O-star and Wolf–Rayet phases.",
      strong: "Strong mass loss: Heavy stripping can produce a naked helium/Wolf–Rayet star with a smaller pre-collapse mass.",
    },
    rotation: {
      slow: "Slow rotation: Nearly spherical collapse governed primarily by neutrino heating and core compactness.",
      moderate: "Moderate rotation: Rotational mixing alters internal core sizes and angular momentum transport.",
      rapid: "Rapid rotation: Centrifugal support can enable disk formation during collapse and potentially magnetorotational jets.",
    },
    binary: {
      single: "Single star evolution: Final core structure set purely by initial mass, metallicity, winds, and internal mixing.",
      stripped: "Binary envelope stripping: Mass transfer removes the hydrogen envelope early, strongly altering core compactness and often favoring successful explosions.",
      merger: "Binary mass accretion / merger: Rejuvenated heavier cores can reach high compactness or form tight black-hole binary progenitors.",
    },
    coreStructure: {
      low_compactness: "Lower core compactness (steep density drop outside iron core): Lower ram pressure on the stalled shock generally favors neutrino-driven shock revival → neutron star.",
      high_compactness: "Higher core compactness (dense silicon/oxygen shell outside iron core): High accretion ram pressure makes shock revival harder → failed explosion or fallback black hole (O'Connor & Ott 2011; Sukhbold et al. 2016).",
    },
  });

  // =========================================================================
  // 4. CURATED GENESIS PRIMARY LITERATURE (Synced with backend Physics & Papers)
  // =========================================================================
  const GENESIS_PAPERS = Object.freeze([
    {
      id: "chandrasekhar_1931",
      tag: "DEGENERACY LIMIT · CH. 01",
      title: "The Maximum Mass of Ideal White Dwarfs",
      authors: "S. Chandrasekhar",
      venue: "The Astrophysical Journal, Vol. 74, pp. 81–82 (1931)",
      finding: "Derived the relativistic electron-degeneracy mass ceiling M_Ch ≈ 5.83 Y_e² M☉ (~1.46 M☉ for Y_e = 0.5), establishing why degenerate iron cores collapse once they exceed their support limit.",
      links: [{ label: "DOI: 10.1086/143324 ↗", url: "https://doi.org/10.1086/143324" }],
    },
    {
      id: "oppenheimer_volkoff_1939",
      tag: "NEUTRON STAR LIMIT · CH. 01",
      title: "On Massive Neutron Cores",
      authors: "J. R. Oppenheimer & G. M. Volkoff",
      venue: "Physical Review, Vol. 55, pp. 374–381 (1939)",
      finding: "Solved relativistic hydrostatic equilibrium (TOV equation) for neutron-degenerate cores, proving an upper mass ceiling above which even nuclear pressure cannot prevent collapse to a black hole.",
      links: [{ label: "DOI: 10.1103/PhysRev.55.374 ↗", url: "https://doi.org/10.1103/PhysRev.55.374" }],
    },
    {
      id: "oppenheimer_snyder_1939",
      tag: "RELATIVISTIC COLLAPSE · CH. 01",
      title: "On Continued Gravitational Contraction",
      authors: "J. R. Oppenheimer & H. Snyder",
      venue: "Physical Review, Vol. 56, pp. 455–459 (1939)",
      finding: "First exact General Relativistic calculation of pressureless spherical collapse forming an event horizon, demonstrating how distant observers see light redshift and freeze as the surface approaches R_s.",
      links: [{ label: "DOI: 10.1103/PhysRev.56.455 ↗", url: "https://doi.org/10.1103/PhysRev.56.455" }],
    },
    {
      id: "woosley_heger_weaver_2002",
      tag: "MASSIVE STAR EVOLUTION · CH. 01",
      title: "The evolution and explosion of massive stars",
      authors: "S. E. Woosley, A. Heger & T. A. Weaver",
      venue: "Reviews of Modern Physics, Vol. 74, pp. 1015–1071 (2002)",
      finding: "Comprehensive benchmark of onion-shell nuclear burning (H → He → C → Ne → O → Si → Fe), neutrino cooling acceleration, core collapse, fallback, and pair-instability pathways.",
      links: [{ label: "DOI: 10.1103/RevModPhys.74.1015 ↗", url: "https://doi.org/10.1103/RevModPhys.74.1015" }],
    },
    {
      id: "ame2020_wang_2021",
      tag: "NUCLEAR MASS DATA · CH. 01",
      title: "The AME 2020 atomic mass evaluation (II). Tables, graphs and references",
      authors: "M. Wang, W. J. Huang, F. G. Kondev, G. Audi & S. Naimi",
      venue: "Chinese Physics C, Vol. 45, 030003 (2021)",
      finding: "Official evaluated atomic masses used in Genesis Stage 04 to compute exact B/A binding energies per nucleon, confirming Nickel-62 (8.7946 MeV/A) slightly exceeds Iron-56 (8.7904 MeV/A).",
      links: [{ label: "DOI: 10.1088/1674-1137/abddaf ↗", url: "https://doi.org/10.1088/1674-1137/abddaf" }],
    },
    {
      id: "sukhbold_2016",
      tag: "EXPLODABILITY LANDSCAPE · CH. 01",
      title: "Core-collapse Supernovae from 9 to 120 Solar Masses Based on Neutrino-powered Explosions",
      authors: "T. Sukhbold, T. Ertl, S. E. Woosley, J. M. Brown & H.-T. Janka",
      venue: "The Astrophysical Journal, Vol. 821, 38 (2016)",
      finding: "Demonstrates that neutron-star vs. black-hole outcomes do not follow a single mass cutoff; instead, core compactness creates interleaved islands of successful explosions and failed collapses.",
      links: [
        { label: "DOI: 10.3847/0004-637X/821/1/38 ↗", url: "https://doi.org/10.3847/0004-637X/821/1/38" },
        { label: "arXiv:1510.04643 ↗", url: "https://arxiv.org/abs/1510.04643" },
      ],
    },
    {
      id: "adams_n6946_bh1_2017",
      tag: "FAILED SUPERNOVA · CH. 01",
      title: "The search for failed supernovae with the Large Binocular Telescope: confirmation of a disappearing star",
      authors: "S. M. Adams, C. S. Kochanek, J. R. Gerke, K. Z. Stanek & X. Dai",
      venue: "MNRAS, Vol. 468, pp. 4968–4981 (2017)",
      finding: "Hubble and LBT observations of N6946-BH1 documented a ~25 M☉ red supergiant vanishing after only a weak optical outburst — strong observational evidence for direct black-hole collapse.",
      links: [
        { label: "DOI: 10.1093/mnras/stx816 ↗", url: "https://doi.org/10.1093/mnras/stx816" },
        { label: "arXiv:1609.01283 ↗", url: "https://arxiv.org/abs/1609.01283" },
      ],
    },
    {
      id: "martel_poisson_2001",
      tag: "PAINLEVÉ–GULLSTRAND · CH. 01",
      title: "Regular coordinate systems for Schwarzschild and other spherical spacetimes",
      authors: "K. Martel & E. Poisson",
      venue: "American Journal of Physics, Vol. 69, pp. 476–480 (2001)",
      finding: "Clear pedagogical derivation of horizon-penetrating Painlevé–Gullstrand coordinates and radial light-cone speeds dr/dT = −c√(R_s/r) ± c used in Stage 07.",
      links: [
        { label: "DOI: 10.1119/1.1336836 ↗", url: "https://doi.org/10.1119/1.1336836" },
        { label: "arXiv:gr-qc/0001069 ↗", url: "https://arxiv.org/abs/gr-qc/0001069" },
      ],
    },
    {
      id: "blaauw_1961",
      tag: "MASS-LOSS ORBITS · CH. 01",
      title: "On the origin of the O- and B-type stars with high velocities (the 'run-away' stars)",
      authors: "A. Blaauw",
      venue: "Bulletin of the Astronomical Institutes of the Netherlands, Vol. 15, pp. 265–290 (1961)",
      finding: "Derives the exact orbital eccentricity e = (M_i − M_f)/M_f and unbinding threshold (>50% instantaneous mass loss) for companions and test bodies around a collapsing star.",
      links: [{ label: "NASA ADS: 1961BAN....15..265B ↗", url: "https://ui.adsabs.harvard.edu/abs/1961BAN....15..265B" }],
    },
  ]);

  return Object.freeze({
    MODEL_CLASSES,
    BURNING_LAYERS,
    STELLAR_FATE_PATHWAYS,
    FATE_FACTORS,
    GENESIS_PAPERS,
  });
});
