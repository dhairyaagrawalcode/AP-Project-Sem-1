/**
 * ============================================================================
 * EVENT HORIZON — CHAPTER 08: GENESIS
 * Interactive Physics Laboratory Tabs (`static/genesis/genesis_experiments.js`)
 * ============================================================================
 *
 * Plugs directly into the existing Physics Lab Drawer (`static/lab_ui.js`)
 * when Chapter 08 is active, providing 4 quantitative laboratories:
 *   1. Collapse & Hydrostatic Equilibrium Lab (t_ff, |U|, P(r), dP/dr)
 *   2. Nuclear Binding Energy (AME2020) & Chandrasekhar Limit Lab
 *   3. Stellar Fate Laboratory ("What Determines a Star's Fate?") + Ballistic ε
 *   4. Event Horizon, Painlevé–Gullstrand Light Cones & Mass-Loss Orbit Lab
 */

(() => {
  "use strict";

  const GP = window.GenesisPhysics;
  const GR = window.GenesisResearch;
  const GC = window.GenesisCharts;

  const expState = {
    // Tab 1: Cloud + Hydrostatic + Free-fall
    cloudMassSolar: 100.0,
    cloudRadiusPc: 0.30,
    starMassSolar: 25.0,
    starRadiusSolar: 8.5,
    supportMultiplier: 1.0,
    coreLogDensity: 12.0, // 10^12 kg/m^3

    // Tab 2: Nuclear & Chandrasekhar
    selectedIsotope: "⁶²Ni",
    electronFractionYe: 0.464, // ~26/56 for Fe-56

    // Tab 3: Stellar Fate Lab (explicitly separating qualitative vs quantitative!)
    fateMassSolar: 25.0,
    fateMetallicity: "solar",
    fateWinds: "nominal",
    fateRotation: "moderate",
    fateBinary: "single",
    fateCore: "high_compactness",
    fateOutcome: "fallback_bh",
    fateFallbackFrac: 0.25,
    ejectaMassSolar: 8.0,
    ejectaRadiusKm: 5000.0,
    ejectaSpeedKmS: 18000.0,

    // Tab 4: Horizon & Mass-Loss Aftermath
    bhMassSolar: 10.0,
    compactRadiusKm: 35.0,
    pgProbeQ: 1.0,
    orbitInitMassSolar: 25.0,
    orbitFinalMassSolar: 12.5,
    orbitRadiusAU: 5.0,
  };

  function esc(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function fmtSci(val, dec = 2) {
    if (!Number.isFinite(val)) return "—";
    if (val === 0) return "0";
    const abs = Math.abs(val);
    if (abs >= 1e5 || abs < 1e-2) return val.toExponential(dec);
    return val.toFixed(dec);
  }

  function fmtDuration(sec) {
    if (!Number.isFinite(sec)) return "—";
    if (sec >= GP.SECONDS_PER_YEAR * 1e6) return `${(sec / (GP.SECONDS_PER_YEAR * 1e6)).toFixed(2)} Myr`;
    if (sec >= GP.SECONDS_PER_YEAR * 1e3) return `${(sec / (GP.SECONDS_PER_YEAR * 1e3)).toFixed(2)} kyr`;
    if (sec >= GP.SECONDS_PER_YEAR) return `${(sec / GP.SECONDS_PER_YEAR).toFixed(2)} yr`;
    if (sec >= 86400) return `${(sec / 86400).toFixed(2)} days`;
    if (sec >= 1) return `${sec.toFixed(3)} s`;
    return `${(sec * 1000).toFixed(2)} ms`;
  }

  const TAB_DEFS = Object.freeze([
    ["gn_cloud", "Collapse & Balance"],
    ["gn_nuclear", "Nuclear & M_Ch"],
    ["gn_fate", "Stellar Fate"],
    ["gn_horizon", "Horizon & Orbits"],
  ]);

  // -------------------------------------------------------------------------
  // TAB 1: Molecular Cloud Free-Fall + Hydrostatic Balance
  // -------------------------------------------------------------------------
  function renderCloudAndHydroLab(container) {
    const PC_M = 3.085677581491367e16;
    const M_cloud = expState.cloudMassSolar * GP.M_SUN;
    const R_cloud = expState.cloudRadiusPc * PC_M;
    const rhoCloud = GP.meanDensity(M_cloud, R_cloud);
    const tffCloud = GP.freeFallTime(rhoCloud);
    const uBindCloud = GP.uniformSphereBindingEnergy(M_cloud, R_cloud);

    const M_star = expState.starMassSolar * GP.M_SUN;
    const R_star = expState.starRadiusSolar * GP.R_SUN;
    const hydro = GP.uniformHydrostaticProfile(M_star, R_star, 0.5 * R_star, expState.supportMultiplier);

    const rhoCore = Math.pow(10, expState.coreLogDensity);
    const tffCore = GP.freeFallTime(rhoCore);
    const tffCore4x = GP.freeFallTime(rhoCore * 4);
    const tffCore100x = GP.freeFallTime(rhoCore * 100);

    container.innerHTML = `
      <div class="lab-card">
        <div class="lab-q mono">LAB 08A · MOLECULAR CLOUD FREE-FALL &amp; BINDING ENERGY</div>
        <p class="lab-prompt"><span class="gn-fate-tag mono">ANALYTICAL MODEL</span> Idealised stationary, pressureless uniform sphere: t_ff = &radic;(3&pi; / 32G&rho;) and |U| = 3GM&sup2; / (5R).</p>
        <div class="lab-form-grid">
          <label>Cloud Mass (M&#9737;)<input type="number" id="gn-l1-cmass" min="1" max="10000" step="10" value="${expState.cloudMassSolar}"></label>
          <label>Cloud Radius (pc)<input type="number" id="gn-l1-crad" min="0.05" max="5" step="0.05" value="${expState.cloudRadiusPc}"></label>
        </div>
        <div class="gn-lab-kv">
          <div><span>Mean Density &rho;</span><strong>${fmtSci(rhoCloud)} kg/m&sup3;</strong></div>
          <div><span>Free-Fall Time t_ff</span><strong>${fmtDuration(tffCloud)}</strong></div>
          <div><span>Binding Energy |U|</span><strong>${fmtSci(uBindCloud)} J</strong></div>
          <div><span>Scaling Check</span><strong>t_ff &prop; &rho;<sup>&minus;1/2</sup></strong></div>
        </div>
      </div>

      <div class="lab-card">
        <div class="lab-q mono">LAB 08B · HYDROSTATIC EQUILIBRIUM (IDEALISED UNIFORM SPHERE)</div>
        <p class="lab-prompt"><span class="gn-fate-tag mono">ANALYTICAL MODEL</span> Sampled at r = 0.5 R. Adjust pressure support multiplier (0.50–1.50) to inspect force balance f_net = f_pressure &minus; f_gravity [N/m&sup3;].</p>
        <div class="gn-slider-row">
          <label><span>Pressure Support Multiplier</span><strong class="mono">${expState.supportMultiplier.toFixed(2)}&times;</strong></label>
          <input type="range" id="gn-l1-mult" min="0.50" max="1.50" step="0.02" value="${expState.supportMultiplier}">
        </div>
        <div class="gn-lab-kv">
          <div><span>f_gravity (inward)</span><strong>${fmtSci(hydro.fGravity_N_m3)} N/m&sup3;</strong></div>
          <div><span>f_pressure (outward)</span><strong>${fmtSci(hydro.fPressure_N_m3)} N/m&sup3;</strong></div>
          <div><span>Net Radial Force f_net</span><strong>${hydro.fNet_N_m3 >= 0 ? "+" : ""}${fmtSci(hydro.fNet_N_m3)} N/m&sup3;</strong></div>
          <div><span>Central Pressure P(0)</span><strong>${fmtSci(hydro.centralPressure_Pa)} Pa</strong></div>
        </div>
        <canvas id="gn-l1-hydro-cv" class="gn-lab-canvas" height="175"></canvas>
      </div>

      <div class="lab-card">
        <div class="lab-q mono">LAB 08C · CORE COLLAPSE DENSITY SCALING</div>
        <p class="lab-prompt"><span class="gn-fate-tag mono">ANALYTICAL MODEL</span> Drag log₁₀(&rho;) from cloud to nuclear density to verify exact &rho;<sup>&minus;1/2</sup> scaling.</p>
        <div class="gn-slider-row">
          <label><span>Core Density &rho;</span><strong class="mono">10<sup>${expState.coreLogDensity.toFixed(1)}</sup> kg/m&sup3;</strong></label>
          <input type="range" id="gn-l1-rho" min="-18" max="17.5" step="0.5" value="${expState.coreLogDensity}">
        </div>
        <div class="gn-lab-kv">
          <div><span>t_ff (&rho;)</span><strong>${fmtDuration(tffCore)}</strong></div>
          <div><span>t_ff (4&times; &rho;)</span><strong>${fmtDuration(tffCore4x)} (&divide;2)</strong></div>
          <div><span>t_ff (100&times; &rho;)</span><strong>${fmtDuration(tffCore100x)} (&divide;10)</strong></div>
        </div>
        <canvas id="gn-l1-tff-cv" class="gn-lab-canvas" height="185"></canvas>
      </div>
    `;

    GC?.drawHydrostaticProfileChart(container.querySelector("#gn-l1-hydro-cv"), expState.starMassSolar, expState.starRadiusSolar, expState.supportMultiplier);
    GC?.drawFreeFallScalingChart(container.querySelector("#gn-l1-tff-cv"), rhoCore);

    container.querySelector("#gn-l1-cmass")?.addEventListener("change", (e) => {
      expState.cloudMassSolar = Math.max(1, Number(e.target.value) || 100);
      renderCloudAndHydroLab(container);
    });
    container.querySelector("#gn-l1-crad")?.addEventListener("change", (e) => {
      expState.cloudRadiusPc = Math.max(0.02, Number(e.target.value) || 0.3);
      renderCloudAndHydroLab(container);
    });
    container.querySelector("#gn-l1-mult")?.addEventListener("input", (e) => {
      expState.supportMultiplier = Number(e.target.value);
      window.GenesisController?.setSupportMultiplier(expState.supportMultiplier);
      renderCloudAndHydroLab(container);
    });
    container.querySelector("#gn-l1-rho")?.addEventListener("input", (e) => {
      expState.coreLogDensity = Number(e.target.value);
      renderCloudAndHydroLab(container);
    });
  }

  // -------------------------------------------------------------------------
  // TAB 2: AME2020 Nuclear Binding Energy & Chandrasekhar Limit
  // -------------------------------------------------------------------------
  function renderNuclearLab(container) {
    const curve = GP.evaluateAme2020Curve();
    const sel = curve.find((x) => x.symbol === expState.selectedIsotope) || curve[8];
    const ch = GP.chandrasekharMassSolar(expState.electronFractionYe);
    const hFuse = GP.hydrogenFusionEstimate(1.0); // 1 kg H -> He energy

    container.innerHTML = `
      <div class="lab-card">
        <div class="lab-q mono">LAB 08D · AME2020 NUCLEAR BINDING ENERGY PER NUCLEON</div>
        <p class="lab-prompt"><span class="gn-fate-tag mono">OBSERVATIONAL DATA</span> Computed directly from official AME2020 neutral atomic masses: B = [Z m_H + N m_n &minus; m_atom]c&sup2;. Notice <strong>⁶²Ni (8.795 MeV/A)</strong> exceeds <strong>⁵⁶Fe (8.790 MeV/A)</strong>.</p>
        <div class="gn-btn-row" style="margin-bottom:6px;">
          ${curve
            .filter((x) => ["¹H", "⁴He", "¹²C", "¹⁶O", "²⁸Si", "⁵⁶Fe", "⁶²Ni", "²³⁸U"].includes(x.symbol))
            .map((x) => `<button type="button" class="gn-mini-btn${x.symbol === sel.symbol ? " active" : ""}" data-iso="${esc(x.symbol)}">${esc(x.symbol)}</button>`)
            .join("")}
        </div>
        <div class="gn-lab-kv">
          <div><span>Selected Isotope</span><strong>${esc(sel.name)} (Z=${sel.Z}, N=${sel.N})</strong></div>
          <div><span>AME2020 Mass</span><strong>${sel.massU.toFixed(6)} u</strong></div>
          <div><span>Binding B / A</span><strong>${sel.bindingPerNucleonMeV.toFixed(4)} MeV/A</strong></div>
          <div><span>Astrophysical Role</span><strong>${esc(sel.role)}</strong></div>
        </div>
        <canvas id="gn-l2-be-cv" class="gn-lab-canvas" height="196"></canvas>
        <div class="lab-banner ok">1 kg H &rarr; He mass defect: &Delta;m/m &approx; ${(hFuse.massConversionFraction * 100).toFixed(3)}% &rarr; E &approx; ${fmtSci(hFuse.energyJ)} J (part lost to neutrinos).</div>
      </div>

      <div class="lab-card">
        <div class="lab-q mono">LAB 08E · CHANDRASEKHAR SUPPORT LIMIT (M_Ch &approx; 5.83 Y_e&sup2; M&#9737;)</div>
        <p class="lab-prompt"><span class="gn-fate-tag mono">ANALYTICAL MODEL</span> As electron capture (p + e&minus; &rarr; n + &nu;_e) lowers electron fraction Y_e, the cold ideal degeneracy limit drops quadratically. Not a direct black-hole threshold.</p>
        <div class="gn-slider-row">
          <label><span>Electron Fraction Y_e = Z / A</span><strong class="mono">${expState.electronFractionYe.toFixed(3)}</strong></label>
          <input type="range" id="gn-l2-ye" min="0.30" max="0.50" step="0.005" value="${expState.electronFractionYe}">
        </div>
        <div class="gn-lab-kv">
          <div><span>Ideal Cold M_Ch</span><strong>${ch.massSolar.toFixed(3)} M&#9737;</strong></div>
          <div><span>Reference (Y_e = 0.50)</span><strong>1.458 M&#9737;</strong></div>
        </div>
      </div>

      <div class="lab-card">
        <div class="lab-q mono">LAB 08F · 25 M&#9737; BURNING TIMESCALE COLLAPSE (LOG SCALE)</div>
        <canvas id="gn-l2-ts-cv" class="gn-lab-canvas" height="186"></canvas>
      </div>
    `;

    GC?.drawBindingEnergyChart(container.querySelector("#gn-l2-be-cv"), sel.symbol);
    GC?.drawBurningTimescalesChart(container.querySelector("#gn-l2-ts-cv"), window.GenesisController?.getState()?.selectedLayerId || null);

    container.querySelectorAll("[data-iso]").forEach((btn) => {
      btn.addEventListener("click", () => {
        expState.selectedIsotope = btn.dataset.iso;
        renderNuclearLab(container);
      });
    });
    container.querySelector("#gn-l2-ye")?.addEventListener("input", (e) => {
      expState.electronFractionYe = Number(e.target.value);
      window.GenesisController?.setElectronFractionYe(expState.electronFractionYe);
      renderNuclearLab(container);
    });
  }

  // -------------------------------------------------------------------------
  // TAB 3: WHAT DETERMINES A STAR'S FATE? + Ballistic Ejecta Classifier
  // -------------------------------------------------------------------------
  function renderStellarFateLab(container) {
    const ej = GP.ballisticEjectaClassification(
      expState.ejectaMassSolar * GP.M_SUN,
      expState.ejectaRadiusKm * 1000,
      expState.ejectaSpeedKmS * 1000
    );

    const zNote = GR.FATE_FACTORS.metallicity[expState.fateMetallicity];
    const wNote = GR.FATE_FACTORS.winds[expState.fateWinds];
    const rNote = GR.FATE_FACTORS.rotation[expState.fateRotation];
    const bNote = GR.FATE_FACTORS.binary[expState.fateBinary];
    const cNote = GR.FATE_FACTORS.coreStructure[expState.fateCore];

    container.innerHTML = `
      <div class="lab-card">
        <div class="lab-q mono">WHAT DETERMINES A STAR'S FATE? (STELLAR FATE LABORATORY)</div>
        <p class="lab-prompt"><span class="gn-fate-tag mono">RESEARCH MODEL</span> <span class="gn-fate-tag mono">QUALITATIVE FACTORS</span> Modern astrophysics has <strong>no simple mass cutoff</strong> (e.g., "M &gt; 20 M&#9737; always makes a BH") and no arbitrary probability formula. Explore each physical driver below:</p>

        <div class="lab-form-grid">
          <label>Metallicity (Qualitative)
            <select id="gn-f-z">
              <option value="low"${expState.fateMetallicity === "low" ? " selected" : ""}>Low (Z ≪ Z☉)</option>
              <option value="solar"${expState.fateMetallicity === "solar" ? " selected" : ""}>Solar (Z ≈ Z☉)</option>
              <option value="high"${expState.fateMetallicity === "high" ? " selected" : ""}>High (Z &gt; Z☉)</option>
            </select>
          </label>
          <label>Stellar Winds (Qualitative)
            <select id="gn-f-w">
              <option value="weak"${expState.fateWinds === "weak" ? " selected" : ""}>Weak Mass Loss</option>
              <option value="nominal"${expState.fateWinds === "nominal" ? " selected" : ""}>Standard Winds</option>
              <option value="strong"${expState.fateWinds === "strong" ? " selected" : ""}>Strong Stripping</option>
            </select>
          </label>
          <label>Rotation (Qualitative)
            <select id="gn-f-r">
              <option value="slow"${expState.fateRotation === "slow" ? " selected" : ""}>Slow</option>
              <option value="moderate"${expState.fateRotation === "moderate" ? " selected" : ""}>Moderate</option>
              <option value="rapid"${expState.fateRotation === "rapid" ? " selected" : ""}>Rapid</option>
            </select>
          </label>
          <label>Binary Interaction
            <select id="gn-f-b">
              <option value="single"${expState.fateBinary === "single" ? " selected" : ""}>Single Star</option>
              <option value="stripped"${expState.fateBinary === "stripped" ? " selected" : ""}>Envelope Stripped</option>
              <option value="merger"${expState.fateBinary === "merger" ? " selected" : ""}>Binary Accretion/Merger</option>
            </select>
          </label>
          <label>Pre-Collapse Core Structure
            <select id="gn-f-c">
              <option value="low_compactness"${expState.fateCore === "low_compactness" ? " selected" : ""}>Low Compactness</option>
              <option value="high_compactness"${expState.fateCore === "high_compactness" ? " selected" : ""}>High Compactness</option>
            </select>
          </label>
          <label>Stage 06 Outcome Scenario
            <select id="gn-f-sc">
              <option value="supernova_ns"${expState.fateOutcome === "supernova_ns" ? " selected" : ""}>A · Successful SN → NS</option>
              <option value="failed_bh"${expState.fateOutcome === "failed_bh" ? " selected" : ""}>B · Failed → Direct BH</option>
              <option value="fallback_bh"${expState.fateOutcome === "fallback_bh" ? " selected" : ""}>C · Fallback SN → BH</option>
            </select>
          </label>
        </div>

        <div class="lab-banner ok" style="margin-top:8px;">
          <strong>Physical Influences (Qualitative):</strong><br>
          &bull; ${esc(zNote)}<br>
          &bull; ${esc(wNote)}<br>
          &bull; ${esc(rNote)}<br>
          &bull; ${esc(bNote)}<br>
          &bull; ${esc(cNote)}
        </div>
      </div>

      <div class="lab-card">
        <div class="lab-q mono">BALLISTIC EJECTA CALCULATOR (&epsilon; = v&sup2;/2 &minus; GM/r)</div>
        <p class="lab-prompt"><span class="gn-fate-tag mono">ANALYTICAL MODEL</span> Illustrative Newtonian classification separating bound fallback (&epsilon; &lt; 0) from unbound escaping ejecta (&epsilon; &gt; 0).</p>
        <div class="lab-form-grid">
          <label>Central Mass (M&#9737;)<input type="number" id="gn-ej-m" min="1.4" max="50" step="0.5" value="${expState.ejectaMassSolar}"></label>
          <label>Radius r (km)<input type="number" id="gn-ej-r" min="100" max="50000" step="500" value="${expState.ejectaRadiusKm}"></label>
          <label>Ejecta Speed v (km/s)<input type="number" id="gn-ej-v" min="100" max="100000" step="500" value="${expState.ejectaSpeedKmS}"></label>
        </div>
        <div class="gn-lab-kv">
          <div><span>Specific Energy &epsilon;</span><strong>${ej.specificEnergy_J_kg >= 0 ? "+" : ""}${fmtSci(ej.specificEnergy_J_kg)} J/kg</strong></div>
          <div><span>Local v_esc</span><strong>${(ej.escapeSpeed_m_s / 1000).toFixed(1)} km/s</strong></div>
          <div><span>Outcome</span><strong>${ej.classification === "bound" ? "BOUND (FALLBACK)" : ej.classification === "unbound" ? "UNBOUND (ESCAPES)" : "MARGINAL"}</strong></div>
        </div>
      </div>

      <div class="lab-card">
        <div class="lab-q mono">FIVE POSSIBLE EVOLUTIONARY PATHWAYS (RESEARCH LITERATURE)</div>
        ${GR.STELLAR_FATE_PATHWAYS.map(
          (pw) => `
            <div class="gn-pathway-item">
              <h5>${esc(pw.title)}</h5>
              <p><strong>Typical context:</strong> ${esc(pw.typicalMass)} &middot; <strong>Remnant:</strong> ${esc(pw.remnant)}</p>
              <p style="margin-top:3px;">${esc(pw.mechanism)} <em>(${esc(pw.citation)})</em></p>
            </div>
          `
        ).join("")}
      </div>
    `;

    const bindSel = (id, key, onCh) => {
      container.querySelector(id)?.addEventListener("change", (e) => {
        expState[key] = e.target.value;
        if (onCh) onCh(e.target.value);
        renderStellarFateLab(container);
      });
    };
    bindSel("#gn-f-z", "fateMetallicity");
    bindSel("#gn-f-w", "fateWinds");
    bindSel("#gn-f-r", "fateRotation");
    bindSel("#gn-f-b", "fateBinary");
    bindSel("#gn-f-c", "fateCore");
    bindSel("#gn-f-sc", "fateOutcome", (val) => window.GenesisController?.setScenario(val));

    container.querySelector("#gn-ej-m")?.addEventListener("change", (e) => { expState.ejectaMassSolar = Math.max(1.2, Number(e.target.value) || 8); renderStellarFateLab(container); });
    container.querySelector("#gn-ej-r")?.addEventListener("change", (e) => { expState.ejectaRadiusKm = Math.max(50, Number(e.target.value) || 5000); renderStellarFateLab(container); });
    container.querySelector("#gn-ej-v")?.addEventListener("change", (e) => { expState.ejectaSpeedKmS = Math.max(0, Number(e.target.value) || 18000); renderStellarFateLab(container); });
  }

  // -------------------------------------------------------------------------
  // TAB 4: Horizon Compactness, Painlevé–Gullstrand Light Cones & Mass-Loss Orbit
  // -------------------------------------------------------------------------
  function renderHorizonAndAftermathLab(container) {
    const M = expState.bhMassSolar * GP.M_SUN;
    const refs = GP.schwarzschildReferenceRadii(M);
    const R_m = expState.compactRadiusKm * 1000;
    const comp = GP.compactness(M, R_m);
    const pg = GP.painleveGullstrandLightSpeeds(M, expState.pgProbeQ * refs.rs_m);

    const orb = GP.massLossOrbit(
      expState.orbitInitMassSolar * GP.M_SUN,
      Math.min(expState.orbitInitMassSolar, expState.orbitFinalMassSolar) * GP.M_SUN,
      expState.orbitRadiusAU * GP.AU_M
    );

    container.innerHTML = `
      <div class="lab-card">
        <div class="lab-q mono">LAB 08G · COMPACTNESS &amp; SCHWARZSCHILD RADII</div>
        <p class="lab-prompt"><span class="gn-fate-tag mono">ANALYTICAL MODEL</span> Convention: C = 2GM/(Rc&sup2;) = R_s / R. Settled non-rotating uncharged Schwarzschild geometry.</p>
        <div class="lab-form-grid">
          <label>Remnant Mass (M&#9737;)<input type="number" id="gn-h-m" min="3" max="100" step="0.5" value="${expState.bhMassSolar}"></label>
          <label>Object Radius R (km)<input type="number" id="gn-h-r" min="1" max="5000" step="5" value="${expState.compactRadiusKm}"></label>
        </div>
        <div class="gn-lab-kv">
          <div><span>Event Horizon R_s</span><strong>${(refs.rs_m / 1000).toFixed(2)} km</strong></div>
          <div><span>Compactness C = R_s/R</span><strong>${comp.toFixed(4)} ${comp >= 1 ? "(≤ R_s)" : ""}</strong></div>
          <div><span>Photon Sphere (1.5 R_s)</span><strong>${(refs.rPh_m / 1000).toFixed(2)} km</strong></div>
          <div><span>Shadow b_crit (2.598 R_s)</span><strong>${(refs.bCrit_m / 1000).toFixed(2)} km</strong></div>
          <div><span>ISCO (3.0 R_s)</span><strong>${(refs.rIsco_m / 1000).toFixed(2)} km</strong></div>
        </div>
      </div>

      <div class="lab-card">
        <div class="lab-q mono">LAB 08H · PAINLEVÉ–GULLSTRAND LIGHT CONES</div>
        <p class="lab-prompt"><span class="gn-fate-tag mono">ANALYTICAL MODEL</span> Stationary Schwarzschild coordinates: dr/dT = &minus;c&radic;(R_s/r) &plusmn; c. Coordinate speeds only; local light speed is always c.</p>
        <div class="gn-slider-row">
          <label><span>Probe Radius r / R_s</span><strong class="mono">${expState.pgProbeQ.toFixed(2)} R_s (${pg.region.toUpperCase()})</strong></label>
          <input type="range" id="gn-pg-q" min="0.30" max="3.00" step="0.05" value="${expState.pgProbeQ}">
        </div>
        <div class="gn-lab-kv">
          <div><span>Outgoing dr/dT</span><strong>${pg.outgoing_c >= 0 ? "+" : ""}${pg.outgoing_c.toFixed(3)} c</strong></div>
          <div><span>Ingoing dr/dT</span><strong>${pg.ingoing_c.toFixed(3)} c</strong></div>
        </div>
        <canvas id="gn-l4-pg-cv" class="gn-lab-canvas" height="196"></canvas>
      </div>

      <div class="lab-card">
        <div class="lab-q mono">LAB 08I · MASS-LOSS ORBIT SHIFT (BLAAUW 1961)</div>
        <p class="lab-prompt"><span class="gn-fate-tag mono">ANALYTICAL MODEL</span> Instantaneous spherical mass loss from M_i to M_f for a companion initially in a circular orbit at r_0.</p>
        <div class="lab-form-grid">
          <label>Initial M_i (M&#9737;)<input type="number" id="gn-o-mi" min="5" max="100" step="1" value="${expState.orbitInitMassSolar}"></label>
          <label>Final M_f (M&#9737;)<input type="number" id="gn-o-mf" min="1.4" max="100" step="0.5" value="${expState.orbitFinalMassSolar}"></label>
          <label>Initial Radius (AU)<input type="number" id="gn-o-r" min="0.5" max="50" step="0.5" value="${expState.orbitRadiusAU}"></label>
        </div>
        <div class="gn-lab-kv">
          <div><span>Mass Lost</span><strong>${(orb.massLossFraction * 100).toFixed(1)}%</strong></div>
          <div><span>New Eccentricity e</span><strong>${orb.eccentricity.toFixed(3)}</strong></div>
          <div><span>New Orbit Status</span><strong>${orb.bound ? "BOUND ELLIPSE" : "UNBOUND ESCAPE (>50% lost)"}</strong></div>
          <div><span>Apoapsis / Period</span><strong>${orb.bound ? `${(orb.apoapsisAfter_m / GP.AU_M).toFixed(2)} AU · ${fmtDuration(orb.periodAfter_s)}` : "Hyperbolic"}</strong></div>
        </div>
      </div>
    `;

    GC?.drawPainleveLightCones(container.querySelector("#gn-l4-pg-cv"), expState.pgProbeQ);

    container.querySelector("#gn-h-m")?.addEventListener("change", (e) => { expState.bhMassSolar = Math.max(2, Number(e.target.value) || 10); renderHorizonAndAftermathLab(container); });
    container.querySelector("#gn-h-r")?.addEventListener("change", (e) => { expState.compactRadiusKm = Math.max(1, Number(e.target.value) || 35); renderHorizonAndAftermathLab(container); });
    container.querySelector("#gn-pg-q")?.addEventListener("input", (e) => { expState.pgProbeQ = Number(e.target.value); renderHorizonAndAftermathLab(container); });
    container.querySelector("#gn-o-mi")?.addEventListener("change", (e) => {
      expState.orbitInitMassSolar = Math.max(3, Number(e.target.value) || 25);
      if (expState.orbitFinalMassSolar > expState.orbitInitMassSolar) expState.orbitFinalMassSolar = expState.orbitInitMassSolar;
      window.GenesisController?.setAftermathMasses(expState.orbitInitMassSolar, expState.orbitFinalMassSolar);
      renderHorizonAndAftermathLab(container);
    });
    container.querySelector("#gn-o-mf")?.addEventListener("change", (e) => {
      expState.orbitFinalMassSolar = Math.max(1.2, Math.min(expState.orbitInitMassSolar, Number(e.target.value) || 12.5));
      window.GenesisController?.setAftermathMasses(expState.orbitInitMassSolar, expState.orbitFinalMassSolar);
      renderHorizonAndAftermathLab(container);
    });
    container.querySelector("#gn-o-r")?.addEventListener("change", (e) => { expState.orbitRadiusAU = Math.max(0.2, Number(e.target.value) || 5); renderHorizonAndAftermathLab(container); });
  }

  function renderGenesisLabTab(container, tabId) {
    if (!GP || !GR) return;
    if (tabId === "gn_cloud") renderCloudAndHydroLab(container);
    else if (tabId === "gn_nuclear") renderNuclearLab(container);
    else if (tabId === "gn_fate") renderStellarFateLab(container);
    else renderHorizonAndAftermathLab(container);
  }

  window.GenesisExperiments = Object.freeze({
    TAB_DEFS,
    renderGenesisLabTab,
  });
})();
