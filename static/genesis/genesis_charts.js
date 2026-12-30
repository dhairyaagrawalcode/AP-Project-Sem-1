/**
 * ============================================================================
 * EVENT HORIZON — CHAPTER 08: GENESIS
 * HiDPI Scientific Charts & Spacetime Diagrams (`static/genesis/genesis_charts.js`)
 * ============================================================================
 *
 * Pure zero-dependency Canvas 2D scientific plotting suite matching the exact
 * dark monochrome observatory palette of `static/lab_charts.js`.
 */

(() => {
  "use strict";

  const GP = window.GenesisPhysics;
  const GR = window.GenesisResearch;

  function setupCanvas(canvas) {
    if (!canvas) return null;
    const rect = canvas.getBoundingClientRect();
    const cssW = Math.max(240, Math.round(rect.width || canvas.width || 420));
    const cssH = Math.max(150, Math.round(rect.height || canvas.height || 220));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(cssH * dpr);
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, cssW, cssH);
    ctx.fillStyle = "rgba(5, 6, 10, 0.94)";
    ctx.fillRect(0, 0, cssW, cssH);
    return { ctx, w: cssW, h: cssH };
  }

  function drawTitleAndFrame(ctx, w, h, title, badge) {
    ctx.fillStyle = "rgba(255,255,255,0.88)";
    ctx.font = '600 10px "SF Mono", ui-monospace, monospace';
    ctx.textAlign = "left";
    ctx.fillText(title, 12, 16);
    if (badge) {
      ctx.fillStyle = "rgba(251,191,36,0.78)";
      ctx.textAlign = "right";
      ctx.fillText(badge, w - 12, 16);
    }
    ctx.strokeStyle = "rgba(255,255,255,0.12)";
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);
  }

  // -------------------------------------------------------------------------
  // 1. AME2020 Nuclear Binding Energy per Nucleon (B/A vs Mass Number A)
  // -------------------------------------------------------------------------
  function drawBindingEnergyChart(canvas, highlightSymbol = "⁶²Ni") {
    if (!GP) return;
    const s = setupCanvas(canvas);
    if (!s) return;
    const { ctx, w, h } = s;

    drawTitleAndFrame(ctx, w, h, "NUCLEAR BINDING ENERGY B/A (AME2020)", "OBSERVATIONAL DATA");

    const pad = { l: 48, r: 16, t: 30, b: 32 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const data = GP.evaluateAme2020Curve();
    const xMap = (A) => {
      // Log-scaled A axis cleanly spreads H-1, He-4, C-12, O-16, Si-28, Fe-56, Ni-62, U-238
      const norm = Math.log10(Math.max(1, A)) / Math.log10(260);
      return pad.l + norm * pw;
    };
    const yMap = (mev) => pad.t + (1 - Math.max(0, Math.min(9.5, mev)) / 9.5) * ph;

    // Gridlines
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.fillStyle = "rgba(255,255,255,0.48)";
    ctx.font = '500 9px "SF Mono", ui-monospace, monospace';
    [0, 2, 4, 6, 8, 9].forEach((val) => {
      const y = yMap(val);
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(w - pad.r, y);
      ctx.stroke();
      ctx.textAlign = "right";
      ctx.fillText(`${val}`, pad.l - 6, y + 3);
    });

    // Shaded exothermic fusion zone (A <= 56) vs endothermic beyond Fe-group
    const xFe = xMap(56);
    const xNi = xMap(62);
    ctx.fillStyle = "rgba(56, 189, 248, 0.06)";
    ctx.fillRect(pad.l, pad.t, xFe - pad.l, ph);
    ctx.fillStyle = "rgba(251, 113, 133, 0.06)";
    ctx.fillRect(xNi, pad.t, w - pad.r - xNi, ph);

    ctx.fillStyle = "rgba(56, 189, 248, 0.72)";
    ctx.textAlign = "left";
    ctx.fillText("Fusion releases energy →", pad.l + 6, pad.t + 12);
    ctx.fillStyle = "rgba(251, 113, 133, 0.76)";
    ctx.textAlign = "right";
    ctx.fillText("← Fusion absorbs energy", w - pad.r - 6, pad.t + 12);

    // Curve
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.beginPath();
    data.forEach((pt, idx) => {
      const x = xMap(pt.A);
      const y = yMap(pt.bindingPerNucleonMeV);
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.stroke();

    // Isotope markers
    data.forEach((pt) => {
      const x = xMap(pt.A);
      const y = yMap(pt.bindingPerNucleonMeV);
      const isPeak = pt.symbol === "⁶²Ni";
      const isFe = pt.symbol === "⁵⁶Fe";
      const isSel = pt.symbol === highlightSymbol;

      ctx.fillStyle = isPeak ? "#34d399" : isFe ? "#fb7185" : isSel ? "#ffffff" : "#38bdf8";
      ctx.beginPath();
      ctx.arc(x, y, isPeak || isFe || isSel ? 4.2 : 3.0, 0, Math.PI * 2);
      ctx.fill();

      // Clean non-overlapping labels for key nuclides
      const showLabel = ["¹H", "⁴He", "¹²C", "¹⁶O", "²⁸Si", "⁵⁶Fe", "⁶²Ni", "²³⁸U"].includes(pt.symbol);
      if (showLabel) {
        ctx.fillStyle = isPeak ? "#34d399" : isFe ? "#fb7185" : "rgba(255,255,255,0.78)";
        ctx.font = '600 9px "SF Mono", ui-monospace, monospace';
        let dy = -8;
        let dx = 0;
        let align = "center";
        if (pt.symbol === "⁵⁶Fe") { dy = 14; dx = -8; align = "right"; }
        else if (pt.symbol === "⁶²Ni") { dy = -9; dx = 6; align = "left"; }
        else if (pt.symbol === "¹²C") { dy = 13; }
        else if (pt.symbol === "¹H") { dy = -7; dx = 5; align = "left"; }
        else if (pt.symbol === "²³⁸U") { dy = 13; align = "right"; }
        ctx.textAlign = align;
        ctx.fillText(pt.symbol, x + dx, y + dy);
      }
    });

    // Axes labels
    ctx.fillStyle = "rgba(255,255,255,0.58)";
    ctx.font = '500 9px "SF Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.fillText("Mass Number A (log) · ⁶²Ni 8.795 > ⁵⁶Fe 8.790 MeV/A", pad.l + pw * 0.5, h - 8);

    ctx.save();
    ctx.translate(14, pad.t + ph * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("B / A [MeV]", 0, 0);
    ctx.restore();
  }

  // -------------------------------------------------------------------------
  // 2. Logarithmic Burning Timescale Chart (Woosley, Heger & Weaver 2002)
  // -------------------------------------------------------------------------
  function drawBurningTimescalesChart(canvas, selectedLayerId = null) {
    if (!GR) return;
    const s = setupCanvas(canvas);
    if (!s) return;
    const { ctx, w, h } = s;

    drawTitleAndFrame(ctx, w, h, "25 M☉ BURNING TIMESCALES (LOG₁₀ SECONDS)", "RESEARCH MODEL");

    const layers = GR.BURNING_LAYERS;
    const pad = { l: 58, r: 96, t: 28, b: 24 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    // Range from 10^-1 s (collapse) to 10^15 s (~30 Myr)
    const minLog = -1;
    const maxLog = 15;
    const rowH = ph / layers.length;

    layers.forEach((layer, idx) => {
      const y = pad.t + idx * rowH;
      const logSec = Math.log10(Math.max(0.1, layer.durationSeconds));
      const frac = Math.max(0.03, Math.min(1, (logSec - minLog) / (maxLog - minLog)));
      const barW = frac * pw;
      const selected = layer.id === selectedLayerId;

      if (selected) {
        ctx.fillStyle = "rgba(255,255,255,0.07)";
        ctx.fillRect(4, y + 1, w - 8, rowH - 2);
      }

      ctx.fillStyle = selected ? "#ffffff" : "rgba(255,255,255,0.75)";
      ctx.font = '600 9.5px "SF Mono", ui-monospace, monospace';
      ctx.textAlign = "right";
      ctx.fillText(layer.id, pad.l - 10, y + rowH * 0.64);

      ctx.fillStyle = layer.color;
      ctx.globalAlpha = selected ? 1.0 : 0.78;
      ctx.fillRect(pad.l, y + 4, barW, Math.max(6, rowH - 9));
      ctx.globalAlpha = 1.0;

      ctx.fillStyle = selected ? "#fbbf24" : "rgba(255,255,255,0.68)";
      ctx.font = '500 9px "SF Mono", ui-monospace, monospace';
      ctx.textAlign = "left";
      ctx.fillText(layer.durationLabel, pad.l + barW + 6, y + rowH * 0.64);
    });

    ctx.fillStyle = "rgba(255,255,255,0.44)";
    ctx.font = '500 8.5px "SF Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.fillText("Woosley, Heger & Weaver (2002, Rev. Mod. Phys. 74, 1015) · 25 M☉ Solar-Z Model", w * 0.5, h - 7);
  }

  // -------------------------------------------------------------------------
  // 3. Idealised Uniform-Density Hydrostatic Profile P(r) & Force Balance
  // -------------------------------------------------------------------------
  function drawHydrostaticProfileChart(canvas, massSolar = 25, radiusSolar = 8.5, supportMultiplier = 1.0) {
    if (!GP) return;
    const s = setupCanvas(canvas);
    if (!s) return;
    const { ctx, w, h } = s;

    drawTitleAndFrame(ctx, w, h, `HYDROSTATIC P(r) / P_c (×${supportMultiplier.toFixed(2)} SUPPORT)`, "ANALYTICAL IDEALISED");

    const pad = { l: 46, r: 16, t: 30, b: 30 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const M = massSolar * GP.M_SUN;
    const R = radiusSolar * GP.R_SUN;
    const eqCenter = GP.uniformHydrostaticProfile(M, R, 0, 1.0).centralPressure_Pa;

    const xMap = (f) => pad.l + f * pw;
    const yMap = (pNorm) => pad.t + (1 - Math.max(0, Math.min(1.6, pNorm)) / 1.6) * ph;

    // Grid
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.fillStyle = "rgba(255,255,255,0.48)";
    ctx.font = '500 9px "SF Mono", ui-monospace, monospace';
    [0, 0.5, 1.0, 1.5].forEach((v) => {
      const y = yMap(v);
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(w - pad.r, y);
      ctx.stroke();
      ctx.textAlign = "right";
      ctx.fillText(v.toFixed(1), pad.l - 6, y + 3);
    });

    // Equilibrium dashed curve
    ctx.strokeStyle = "rgba(255,255,255,0.34)";
    ctx.setLineDash([4, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const f = i / 60;
      const prof = GP.uniformHydrostaticProfile(M, R, f * R, 1.0);
      const x = xMap(f);
      const y = yMap(prof.pressure_Pa / eqCenter);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    // Active curve
    const col = supportMultiplier < 0.99 ? "#fb7185" : supportMultiplier > 1.01 ? "#38bdf8" : "#34d399";
    ctx.strokeStyle = col;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= 60; i++) {
      const f = i / 60;
      const prof = GP.uniformHydrostaticProfile(M, R, f * R, supportMultiplier);
      const x = xMap(f);
      const y = yMap(prof.pressure_Pa / eqCenter);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.58)";
    ctx.font = '500 9px "SF Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.fillText("Normalized Radius r / R  (0 = core, 1 = surface)", pad.l + pw * 0.5, h - 8);
  }

  // -------------------------------------------------------------------------
  // 4. Free-Fall Timescale Log-Log Plot (t_ff ∝ ρ^-1/2)
  // -------------------------------------------------------------------------
  function drawFreeFallScalingChart(canvas, currentDensityKgM3 = 1e12) {
    if (!GP) return;
    const s = setupCanvas(canvas);
    if (!s) return;
    const { ctx, w, h } = s;

    drawTitleAndFrame(ctx, w, h, "FREE-FALL TIMESCALE t_ff ∝ ρ^(−1/2)", "ANALYTICAL MODEL");

    const pad = { l: 54, r: 18, t: 28, b: 30 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    // Density from 10^-18 (molecular cloud) to 10^18 (nuclear)
    const minLogRho = -18;
    const maxLogRho = 18;
    const minLogT = -5;  // 10^-5 s
    const maxLogT = 14;  // 10^14 s

    const xMap = (logRho) => pad.l + ((logRho - minLogRho) / (maxLogRho - minLogRho)) * pw;
    const yMap = (logT) => pad.t + (1 - (logT - minLogT) / (maxLogT - minLogT)) * ph;

    // Grid
    ctx.strokeStyle = "rgba(255,255,255,0.08)";
    ctx.fillStyle = "rgba(255,255,255,0.45)";
    ctx.font = '500 8.5px "SF Mono", ui-monospace, monospace';
    [-18, -9, 0, 9, 18].forEach((lr) => {
      const x = xMap(lr);
      ctx.beginPath();
      ctx.moveTo(x, pad.t);
      ctx.lineTo(x, pad.t + ph);
      ctx.stroke();
      ctx.textAlign = "center";
      ctx.fillText(`10^${lr}`, x, pad.t + ph + 12);
    });
    [-4, 0, 6, 12].forEach((lt) => {
      const y = yMap(lt);
      ctx.beginPath();
      ctx.moveTo(pad.l, y);
      ctx.lineTo(w - pad.r, y);
      ctx.stroke();
      ctx.textAlign = "right";
      ctx.fillText(`10^${lt}s`, pad.l - 6, y + 3);
    });

    // Exact analytic line
    ctx.strokeStyle = "#38bdf8";
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const lr = minLogRho + (i / 40) * (maxLogRho - minLogRho);
      const tff = GP.freeFallTime(Math.pow(10, lr));
      const x = xMap(lr);
      const y = yMap(Math.log10(tff));
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();

    // Benchmark points
    const marks = [
      { rho: 1e-17, label: "Cloud", col: "#60a5fa" },
      { rho: 1e12, label: "Fe Core", col: "#fbbf24" },
      { rho: 2.7e17, label: "Nuclear", col: "#fb7185" },
    ];
    marks.forEach((m) => {
      const x = xMap(Math.log10(m.rho));
      const y = yMap(Math.log10(GP.freeFallTime(m.rho)));
      ctx.fillStyle = m.col;
      ctx.beginPath();
      ctx.arc(x, y, 3.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillText(m.label, x + 5, y - 6);
    });

    // User active density marker
    const curLogRho = Math.max(minLogRho, Math.min(maxLogRho, Math.log10(Math.max(1e-22, currentDensityKgM3))));
    const curT = GP.freeFallTime(Math.pow(10, curLogRho));
    const cx = xMap(curLogRho);
    const cy = yMap(Math.log10(curT));
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, 6.2, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = "rgba(255,255,255,0.56)";
    ctx.textAlign = "center";
    ctx.fillText("Density ρ [kg m⁻³]  (4× ρ → ÷2 t_ff · 100× ρ → ÷10 t_ff)", pad.l + pw * 0.5, h - 5);
  }

  // -------------------------------------------------------------------------
  // 5. Ingoing Painlevé–Gullstrand Light-Cone Spacetime Diagram (Stage 07)
  //    dr/dT = -c sqrt(Rs/r) ± c  (Stationary Schwarzschild Coordinates)
  // -------------------------------------------------------------------------
  function drawPainleveLightCones(canvas, probeQ = 1.5) {
    if (!GP) return;
    const s = setupCanvas(canvas);
    if (!s) return;
    const { ctx, w, h } = s;

    drawTitleAndFrame(ctx, w, h, "PAINLEVÉ–GULLSTRAND LIGHT CONES", "ANALYTICAL");

    const pad = { l: 44, r: 16, t: 30, b: 32 };
    const pw = w - pad.l - pad.r;
    const ph = h - pad.t - pad.b;

    const qMax = 3.2;
    const xMap = (q) => pad.l + (q / qMax) * pw;
    const yMid = pad.t + ph * 0.54;

    // Shaded interior r < Rs
    const xHor = xMap(1.0);
    ctx.fillStyle = "rgba(251, 113, 133, 0.11)";
    ctx.fillRect(pad.l, pad.t, xHor - pad.l, ph);

    // Singularity r = 0 line
    ctx.strokeStyle = "#fb7185";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(pad.l, pad.t);
    ctx.lineTo(pad.l, pad.t + ph);
    ctx.stroke();

    // Event Horizon r = Rs vertical null worldline (outgoing light stays at r = Rs!)
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(xHor, pad.t);
    ctx.lineTo(xHor, pad.t + ph);
    ctx.stroke();
    ctx.setLineDash([]);

    // 1.5 Rs photon sphere marker
    const xPh = xMap(1.5);
    ctx.strokeStyle = "rgba(56,189,248,0.35)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(xPh, pad.t);
    ctx.lineTo(xPh, pad.t + ph);
    ctx.stroke();

    // Horizontal space slice
    ctx.strokeStyle = "rgba(255,255,255,0.16)";
    ctx.beginPath();
    ctx.moveTo(pad.l, yMid);
    ctx.lineTo(w - pad.r, yMid);
    ctx.stroke();

    // Sample light cones at r/Rs = 0.45, 0.75, 1.0, 1.5, 2.2, 2.9 plus user probeQ
    const M10 = 10 * GP.M_SUN;
    const rs10 = GP.schwarzschildRadius(M10);
    const drawCone = (q, highlight = false) => {
      const sp = GP.painleveGullstrandLightSpeeds(M10, q * rs10);
      const cx = xMap(q);
      const cy = yMid;
      const dtPx = highlight ? 42 : 30;
      const scaleX = pw / qMax;
      // dr/dT in units of c -> horizontal displacement over dtPx (where 1 unit cT = scaleX * 0.42)
      const dxIn = Math.max(-cx + pad.l + 4, sp.ingoing_c * dtPx * 0.55);
      const dxOut = sp.outgoing_c * dtPx * 0.55;

      // Cone interior fill
      ctx.fillStyle = highlight
        ? "rgba(251, 191, 36, 0.28)"
        : q < 1
          ? "rgba(251, 113, 133, 0.18)"
          : "rgba(56, 189, 248, 0.18)";
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + dxIn, cy - dtPx);
      ctx.lineTo(cx + dxOut, cy - dtPx);
      ctx.closePath();
      ctx.fill();

      // Ingoing ray
      ctx.strokeStyle = highlight ? "#ffffff" : "rgba(56,189,248,0.85)";
      ctx.lineWidth = highlight ? 2.2 : 1.4;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + dxIn, cy - dtPx);
      ctx.stroke();

      // Outgoing ray
      ctx.strokeStyle = highlight ? "#fbbf24" : q <= 1 ? "#fb7185" : "#34d399";
      ctx.lineWidth = highlight ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + dxOut, cy - dtPx);
      ctx.stroke();

      ctx.fillStyle = highlight ? "#fbbf24" : "#ffffff";
      ctx.beginPath();
      ctx.arc(cx, cy, highlight ? 3.8 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    };

    [0.45, 0.78, 1.0, 1.5, 2.2, 2.85].forEach((q) => drawCone(q, false));
    if (Number.isFinite(probeQ) && probeQ >= 0.25 && probeQ <= 3.1) {
      drawCone(probeQ, true);
    }

    // Labels
    ctx.font = '600 9px "SF Mono", ui-monospace, monospace';
    ctx.fillStyle = "#fb7185";
    ctx.textAlign = "left";
    ctx.fillText("r < Rₛ: BOTH RAYS INWARD", pad.l + 5, pad.t + 12);

    ctx.fillStyle = "#fbbf24";
    ctx.textAlign = "center";
    ctx.fillText("r = Rₛ (dr/dT = 0)", xHor, pad.t + ph + 13);

    ctx.fillStyle = "#34d399";
    ctx.textAlign = "right";
    ctx.fillText("r > Rₛ: OUTGOING ESCAPES", w - pad.r - 4, pad.t + 12);

    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.textAlign = "center";
    ctx.fillText("r / Rₛ (PG coordinate speeds; local light speed = c)", pad.l + pw * 0.5, h - 6);

    ctx.save();
    ctx.translate(14, pad.t + ph * 0.5);
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("PG Time cT", 0, 0);
    ctx.restore();
  }

  window.GenesisCharts = Object.freeze({
    drawBindingEnergyChart,
    drawBurningTimescalesChart,
    drawHydrostaticProfileChart,
    drawFreeFallScalingChart,
    drawPainleveLightCones,
  });
})();
