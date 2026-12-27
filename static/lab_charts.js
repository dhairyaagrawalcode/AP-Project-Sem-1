/**
 * EVENT HORIZON — Scientific Canvas 2D Graph & Simulation Plotter
 * Zero-dependency monochrome/observatory chart library for all 19 scientific
 * plots plus top-down Verlet orbit, RK4 single-photon, Einstein ring, and
 * Beyond-Newton perturbation trajectory diagrams.
 */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.HorizonCharts = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const FONT_MONO = '"SF Mono", ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';
  const FONT_SANS = '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif';

  function prepCanvas(canvas, minW = 280, minH = 160) {
    if (!canvas) return null;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(minW, Math.round(rect.width || canvas.width || minW));
    const h = Math.max(minH, Math.round(rect.height || canvas.height || minH));
    const pw = Math.round(w * dpr);
    const ph = Math.round(h * dpr);
    if (canvas.width !== pw || canvas.height !== ph) {
      canvas.width = pw;
      canvas.height = ph;
    }
    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    return { ctx, w, h };
  }

  function formatTick(val, isLog = false) {
    if (!Number.isFinite(val)) return "";
    if (val === 0) return "0";
    const abs = Math.abs(val);
    if (isLog) {
      const exp = Math.round(Math.log10(abs));
      if (Math.abs(Math.log10(abs) - exp) < 0.06) {
        if (exp >= -2 && exp <= 3) return String(Number(Math.pow(10, exp).toFixed(2)));
        return `1e${exp}`;
      }
    }
    if (abs >= 1e4 || abs < 1e-2) {
      return val.toExponential(1).replace("e+", "e");
    }
    if (abs >= 100) return Math.round(val).toString();
    if (abs >= 10) return Number(val.toFixed(1)).toString();
    return Number(val.toFixed(2)).toString();
  }

  function drawMarkerShape(ctx, x, y, shape, size, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.strokeStyle = "#000000";
    ctx.lineWidth = 1;
    ctx.beginPath();
    if (shape === "square") {
      ctx.rect(x - size, y - size, size * 2, size * 2);
    } else if (shape === "diamond") {
      ctx.moveTo(x, y - size * 1.25);
      ctx.lineTo(x + size * 1.25, y);
      ctx.lineTo(x, y + size * 1.25);
      ctx.lineTo(x - size * 1.25, y);
      ctx.closePath();
    } else if (shape === "triangle") {
      ctx.moveTo(x, y - size * 1.25);
      ctx.lineTo(x + size * 1.15, y + size);
      ctx.lineTo(x - size * 1.15, y + size);
      ctx.closePath();
    } else {
      ctx.arc(x, y, size, 0, Math.PI * 2);
    }
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawLinePlot(canvas, cfg) {
    const prep = prepCanvas(canvas, cfg.minW || 260, cfg.minH || 170);
    if (!prep) return;
    const { ctx, w, h } = prep;

    // Background card
    ctx.fillStyle = "rgba(7, 8, 12, 0.94)";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1;
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

    const xLog = Boolean(cfg.xLog);
    const yLog = Boolean(cfg.yLog);
    const rawSeries = Array.isArray(cfg.series) ? cfg.series : [];
    const hasLegend = rawSeries.some((s) => Boolean(s.label));
    const pad = { top: cfg.title ? (hasLegend ? 42 : 28) : (hasLegend ? 28 : 16), right: 16, bottom: 34, left: 56 };
    const pw = Math.max(80, w - pad.left - pad.right);
    const ph = Math.max(60, h - pad.top - pad.bottom);

    if (cfg.title) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.90)";
      ctx.font = `600 10px ${FONT_MONO}`;
      ctx.textAlign = "left";
      ctx.fillText(cfg.title, pad.left, 15, w - pad.left - 12);
    }

    const cleanedSeries = rawSeries.map((s) => {
      const pts = [];
      let skipped = 0;
      for (const pt of s.points || []) {
        const xv = Number(pt[0]);
        const yv = Number(pt[1]);
        if (!Number.isFinite(xv) || !Number.isFinite(yv)) {
          skipped += 1;
          continue;
        }
        if ((xLog && xv <= 0) || (yLog && yv <= 0)) {
          skipped += 1;
          continue;
        }
        pts.push([xv, yv]);
      }
      return { ...s, pts, skipped };
    });

    const allPts = [];
    let totalSkipped = 0;
    cleanedSeries.forEach((s) => {
      totalSkipped += s.skipped;
      s.pts.forEach((p) => allPts.push(p));
    });

    if (allPts.length === 0) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.48)";
      ctx.font = `500 11px ${FONT_SANS}`;
      ctx.textAlign = "center";
      ctx.fillText(cfg.emptyMessage || "No valid data points for selected axis scale.", w / 2, h / 2);
      return;
    }

    const tx = (v) => (xLog ? Math.log10(v) : v);
    const ty = (v) => (yLog ? Math.log10(v) : v);

    let xMin = cfg.xDomain ? tx(cfg.xDomain[0]) : Infinity;
    let xMax = cfg.xDomain ? tx(cfg.xDomain[1]) : -Infinity;
    let yMin = cfg.yDomain ? ty(cfg.yDomain[0]) : Infinity;
    let yMax = cfg.yDomain ? ty(cfg.yDomain[1]) : -Infinity;

    if (!cfg.xDomain) {
      for (const p of allPts) {
        const v = tx(p[0]);
        if (v < xMin) xMin = v;
        if (v > xMax) xMax = v;
      }
    }
    if (!cfg.yDomain) {
      for (const p of allPts) {
        const v = ty(p[1]);
        if (v < yMin) yMin = v;
        if (v > yMax) yMax = v;
      }
    }

    if (!Number.isFinite(xMin) || !Number.isFinite(xMax) || Math.abs(xMax - xMin) < 1e-12) {
      xMin = (Number.isFinite(xMin) ? xMin : 0) - 0.5;
      xMax = xMin + 1.0;
    }
    if (!Number.isFinite(yMin) || !Number.isFinite(yMax) || Math.abs(yMax - yMin) < 1e-12) {
      const c = Number.isFinite(yMin) ? yMin : 0;
      const span = Math.max(Math.abs(c) * 0.1, 0.5);
      yMin = c - span;
      yMax = c + span;
    } else if (!cfg.yDomain) {
      const padY = (yMax - yMin) * 0.08;
      yMin -= padY;
      yMax += padY;
    }

    const mapX = (v) => pad.left + ((tx(v) - xMin) / (xMax - xMin)) * pw;
    const mapY = (v) => pad.top + ph - ((ty(v) - yMin) / (yMax - yMin)) * ph;

    // Grid & ticks
    const nXTicks = 4;
    const nYTicks = 4;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
    ctx.lineWidth = 1;
    ctx.font = `500 9.2px ${FONT_MONO}`;

    for (let i = 0; i <= nXTicks; i++) {
      const frac = i / nXTicks;
      const raw = xMin + frac * (xMax - xMin);
      const val = xLog ? Math.pow(10, raw) : raw;
      const px = pad.left + frac * pw;
      ctx.beginPath();
      ctx.moveTo(px, pad.top);
      ctx.lineTo(px, pad.top + ph);
      ctx.stroke();

      ctx.fillStyle = "rgba(255, 255, 255, 0.54)";
      ctx.textAlign = i === 0 ? "left" : i === nXTicks ? "right" : "center";
      ctx.fillText(formatTick(val, xLog), px, pad.top + ph + 13);
    }

    for (let i = 0; i <= nYTicks; i++) {
      const frac = i / nYTicks;
      const raw = yMin + frac * (yMax - yMin);
      const val = yLog ? Math.pow(10, raw) : raw;
      const py = pad.top + ph - frac * ph;
      ctx.beginPath();
      ctx.moveTo(pad.left, py);
      ctx.lineTo(pad.left + pw, py);
      ctx.stroke();

      ctx.fillStyle = "rgba(255, 255, 255, 0.54)";
      ctx.textAlign = "right";
      ctx.fillText(formatTick(val, yLog), pad.left - 6, py + 3);
    }

    // Axes borders
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.beginPath();
    ctx.moveTo(pad.left, pad.top);
    ctx.lineTo(pad.left, pad.top + ph);
    ctx.lineTo(pad.left + pw, pad.top + ph);
    ctx.stroke();

    // Axis labels
    if (cfg.xLabel) {
      ctx.fillStyle = "rgba(255, 255, 255, 0.66)";
      ctx.font = `500 9.4px ${FONT_MONO}`;
      ctx.textAlign = "center";
      ctx.fillText(cfg.xLabel, pad.left + pw / 2, h - 5);
    }
    if (cfg.yLabel) {
      ctx.save();
      ctx.translate(12, pad.top + ph / 2);
      ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = "rgba(255, 255, 255, 0.66)";
      ctx.font = `500 9.4px ${FONT_MONO}`;
      ctx.textAlign = "center";
      ctx.fillText(cfg.yLabel, 0, 0);
      ctx.restore();
    }

    // Clipped plot region
    ctx.save();
    ctx.beginPath();
    ctx.rect(pad.left, pad.top, pw, ph);
    ctx.clip();

    // Reference vertical lines (staggered label y-offsets prevent adjacent label collisions)
    (cfg.vLines || []).forEach((vl, vlIdx) => {
      if (!Number.isFinite(vl.x) || (xLog && vl.x <= 0)) return;
      const px = mapX(vl.x);
      if (px < pad.left - 1 || px > pad.left + pw + 1) return;
      ctx.save();
      ctx.strokeStyle = vl.color || "rgba(255, 255, 255, 0.36)";
      ctx.setLineDash(vl.dash || [3, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(px, pad.top);
      ctx.lineTo(px, pad.top + ph);
      ctx.stroke();
      ctx.setLineDash([]);
      if (vl.label) {
        ctx.fillStyle = vl.color || "rgba(255, 255, 255, 0.78)";
        ctx.font = `600 8.5px ${FONT_MONO}`;
        const alignRight = px > pad.left + pw * 0.75;
        ctx.textAlign = alignRight ? "right" : "left";
        const labelY = pad.top + 11 + (vlIdx % 3) * 11;
        ctx.fillText(vl.label, px + (alignRight ? -4 : 4), labelY);
      }
      ctx.restore();
    });

    // Reference horizontal lines
    (cfg.hLines || []).forEach((hl) => {
      if (!Number.isFinite(hl.y) || (yLog && hl.y <= 0)) return;
      const py = mapY(hl.y);
      if (py < pad.top - 1 || py > pad.top + ph + 1) return;
      ctx.save();
      ctx.strokeStyle = hl.color || "rgba(255, 255, 255, 0.30)";
      ctx.setLineDash(hl.dash || [4, 4]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(pad.left, py);
      ctx.lineTo(pad.left + pw, py);
      ctx.stroke();
      ctx.setLineDash([]);
      if (hl.label) {
        ctx.fillStyle = hl.color || "rgba(255, 255, 255, 0.72)";
        ctx.font = `600 8.8px ${FONT_MONO}`;
        ctx.textAlign = "right";
        ctx.fillText(hl.label, pad.left + pw - 4, py - 4);
      }
      ctx.restore();
    });

    // Series curves and points
    cleanedSeries.forEach((s, idx) => {
      const mode = s.mode || "line";
      const color = s.color || (idx === 0 ? "#ffffff" : idx === 1 ? "#38bdf8" : "#fbbf24");
      if ((mode === "line" || mode === "both") && s.pts.length >= 2) {
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = s.width || 1.8;
        ctx.setLineDash(s.dash || []);
        ctx.beginPath();
        s.pts.forEach((p, i) => {
          const px = mapX(p[0]);
          const py = mapY(p[1]);
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        });
        ctx.stroke();
        ctx.restore();
      }
      if (mode === "points" || mode === "both") {
        const shape = s.marker || (idx === 0 ? "circle" : idx === 1 ? "diamond" : "square");
        const sz = s.markerSize || 3.4;
        const stride = s.pts.length > 60 ? Math.ceil(s.pts.length / 40) : 1;
        for (let i = 0; i < s.pts.length; i += stride) {
          drawMarkerShape(ctx, mapX(s.pts[i][0]), mapY(s.pts[i][1]), shape, sz, color);
        }
      }
    });

    // Live parameter markers
    (cfg.markers || []).forEach((m) => {
      if (!Number.isFinite(m.x) || !Number.isFinite(m.y)) return;
      if ((xLog && m.x <= 0) || (yLog && m.y <= 0)) return;
      const px = mapX(m.x);
      const py = mapY(m.y);
      ctx.save();
      ctx.fillStyle = "rgba(255, 255, 255, 0.25)";
      ctx.beginPath();
      ctx.arc(px, py, 7.5, 0, Math.PI * 2);
      ctx.fill();
      drawMarkerShape(ctx, px, py, m.shape || "circle", 4.0, m.color || "#ffffff");
      if (m.label) {
        ctx.fillStyle = "#ffffff";
        ctx.font = `600 9.2px ${FONT_MONO}`;
        ctx.textAlign = px > pad.left + pw * 0.65 ? "right" : "left";
        ctx.fillText(m.label, px + (px > pad.left + pw * 0.65 ? -9 : 9), Math.max(pad.top + 12, py - 6));
      }
      ctx.restore();
    });

    ctx.restore(); // end clip

    // Dedicated Row-2 legend (never collides with Row-1 chart title)
    const legendItems = cleanedSeries.filter((s) => s.label);
    if (legendItems.length > 0) {
      let lx = pad.left;
      const ly = cfg.title ? 31 : 16;
      ctx.font = `500 8.8px ${FONT_MONO}`;
      for (let i = 0; i < legendItems.length; i++) {
        const s = legendItems[i];
        const color = s.color || (i === 0 ? "#ffffff" : i === 1 ? "#38bdf8" : "#fbbf24");
        const tw = ctx.measureText(s.label).width;
        if (lx + 15 + tw > w - 10) break;
        ctx.save();
        ctx.strokeStyle = color;
        ctx.lineWidth = 2;
        ctx.setLineDash(s.dash || []);
        ctx.beginPath();
        ctx.moveTo(lx, ly - 3);
        ctx.lineTo(lx + 11, ly - 3);
        ctx.stroke();
        ctx.restore();
        if (s.mode === "points" || s.mode === "both") {
          drawMarkerShape(ctx, lx + 5.5, ly - 3, s.marker || "circle", 2.5, color);
        }
        ctx.fillStyle = "rgba(255, 255, 255, 0.78)";
        ctx.textAlign = "left";
        ctx.fillText(s.label, lx + 15, ly);
        lx += 15 + tw + 12;
      }
    }

    if (totalSkipped > 0 && (xLog || yLog)) {
      ctx.fillStyle = "rgba(251, 191, 36, 0.78)";
      ctx.font = `500 8.5px ${FONT_MONO}`;
      ctx.textAlign = "right";
      ctx.fillText(`(${totalSkipped} non-positive pts omitted on log axis)`, pad.left + pw, h - 5);
    }
  }

  function drawOrbitCanvas(canvas, sim, opts = {}) {
    const prep = prepCanvas(canvas, 280, 220);
    if (!prep || !sim) return;
    const { ctx, w, h } = prep;

    ctx.fillStyle = "#05060a";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

    const cx = w * 0.5;
    const cy = h * 0.5;
    let maxExtent = Math.max(sim.startQ * 1.45, 130);
    for (const pt of sim.trail) {
      const m = Math.max(Math.abs(pt[0]), Math.abs(pt[1]));
      if (m * 1.15 > maxExtent) maxExtent = Math.min(sim.startQ * 3.8, m * 1.15);
    }
    const scale = (Math.min(w, h) * 0.44) / maxExtent;

    // Subtle polar grid
    ctx.strokeStyle = "rgba(255,255,255,0.06)";
    ctx.lineWidth = 1;
    [0.5, 1.0].forEach((f) => {
      ctx.beginPath();
      ctx.arc(cx, cy, sim.startQ * f * scale, 0, Math.PI * 2);
      ctx.stroke();
    });

    // Weak-field educational cutoff ring (20 R_s)
    const cutPx = Math.max(8, sim.cutoffQ * scale);
    ctx.save();
    ctx.fillStyle = "rgba(251, 113, 133, 0.12)";
    ctx.strokeStyle = "rgba(251, 113, 133, 0.65)";
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.arc(cx, cy, cutPx, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();

    // Central mass point
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Start point marker (r0, 0)
    const sx0 = cx + sim.startQ * scale;
    ctx.strokeStyle = "rgba(56, 189, 248, 0.55)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(sx0, cy, 4.5, 0, Math.PI * 2);
    ctx.stroke();

    // Trail
    if (opts.showTrail !== false && sim.trail.length > 1) {
      ctx.strokeStyle = "rgba(56, 189, 248, 0.85)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      sim.trail.forEach((pt, idx) => {
        const px = cx + pt[0] * scale;
        const py = cy - pt[1] * scale;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
    }

    // Current spacecraft position
    const bx = cx + (sim.x / sim.rsM) * scale;
    const by = cy - (sim.y / sim.rsM) * scale;

    if (opts.showVectors !== false) {
      const vMag = Math.hypot(sim.vx, sim.vy);
      if (vMag > 0) {
        const vLen = Math.min(48, Math.max(18, (vMag / sim.vc) * 28));
        const vxU = (sim.vx / vMag) * vLen;
        const vyU = -(sim.vy / vMag) * vLen;
        drawArrow(ctx, bx, by, bx + vxU, by + vyU, "#34d399", "v");
      }
      const aMag = Math.hypot(sim.ax, sim.ay);
      if (aMag > 0) {
        const aLen = Math.min(42, Math.max(16, (sim.r0 * sim.r0 / (sim.x * sim.x + sim.y * sim.y)) * 22));
        const axU = (sim.ax / aMag) * aLen;
        const ayU = -(sim.ay / aMag) * aLen;
        drawArrow(ctx, bx, by, bx + axU, by + ayU, "#fbbf24", "a");
      }
    }

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(bx, by, 4.2, 0, Math.PI * 2);
    ctx.fill();

    // HUD labels
    ctx.fillStyle = "rgba(255,255,255,0.72)";
    ctx.font = `600 9.5px ${FONT_MONO}`;
    ctx.textAlign = "left";
    ctx.fillText(`NEWTONIAN VERLET · START q₀=${sim.startQ} Rₛ`, 10, 16);
    ctx.fillStyle = "rgba(251, 113, 133, 0.85)";
    ctx.fillText(`CUTOFF: ${sim.cutoffQ} Rₛ (weak-field limit)`, 10, h - 9);
    ctx.fillStyle = "rgba(255,255,255,0.62)";
    ctx.textAlign = "right";
    ctx.fillText(sim.conic.label, w - 10, h - 9);
  }

  function drawArrow(ctx, x1, y1, x2, y2, color, lbl) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    const ang = Math.atan2(y2 - y1, x2 - x1);
    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - 6 * Math.cos(ang - 0.45), y2 - 6 * Math.sin(ang - 0.45));
    ctx.lineTo(x2 - 6 * Math.cos(ang + 0.45), y2 - 6 * Math.sin(ang + 0.45));
    ctx.closePath();
    ctx.fill();
    if (lbl) {
      ctx.font = `700 9px ${FONT_MONO}`;
      ctx.textAlign = "left";
      ctx.fillText(lbl, x2 + 4, y2 + 3);
    }
    ctx.restore();
  }

  function drawSinglePhotonCanvas(canvas, photonRes, animFrac = 1.0) {
    const prep = prepCanvas(canvas, 280, 210);
    if (!prep || !photonRes) return;
    const { ctx, w, h } = prep;

    ctx.fillStyle = "#05060a";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

    const cx = w * 0.52;
    const cy = h * 0.54;
    const viewRs = Math.max(8.5, Math.min(24, photonRes.B * 1.9 + 3));
    const scale = (Math.min(w, h) * 0.44) / viewRs;

    // Characteristic Schwarzschild circles
    const rings = [
      { r: 3.0, color: "rgba(255,255,255,0.22)", dash: [4, 4], lbl: "ISCO 3 Rₛ" },
      { r: 2.598076, color: "rgba(251,191,36,0.46)", dash: [2, 3], lbl: "b_crit 2.598" },
      { r: 1.5, color: "rgba(56,189,248,0.55)", dash: [3, 3], lbl: "1.5 Rₛ" },
    ];
    rings.forEach((rg) => {
      ctx.save();
      ctx.strokeStyle = rg.color;
      ctx.setLineDash(rg.dash);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, rg.r * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // Event Horizon filled black circle + white rim
    ctx.fillStyle = "#000000";
    ctx.strokeStyle = "rgba(251, 113, 133, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(4, 1.0 * scale), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Undeflected straight-line path at y = +B
    const yStraight = cy - photonRes.B * scale;
    if (yStraight > 14 && yStraight < h - 14) {
      ctx.save();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.22)";
      ctx.setLineDash([4, 5]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(8, yStraight);
      ctx.lineTo(w - 8, yStraight);
      ctx.stroke();
      ctx.restore();
    }

    // Numerically integrated RK4 photon trajectory
    const pts = photonRes.points || [];
    if (pts.length >= 2) {
      const count = Math.max(2, Math.floor(pts.length * Math.max(0.02, Math.min(1.0, animFrac))));
      const stroke =
        photonRes.outcome === "captured"
          ? "#fb7185"
          : photonRes.outcome === "scattered"
            ? "#38bdf8"
            : "#fbbf24";
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      for (let i = 0; i < count; i++) {
        const px = cx + pts[i][0] * scale;
        const py = cy - pts[i][1] * scale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      const head = pts[count - 1];
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(cx + head[0] * scale, cy - head[1] * scale, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.font = `600 9.5px ${FONT_MONO}`;
    ctx.textAlign = "left";
    ctx.fillText(`RK4 NULL GEODESIC · B = ${photonRes.B.toFixed(3)} Rₛ`, 10, 16);
    ctx.fillStyle = photonRes.outcome === "captured" ? "#fb7185" : "#34d399";
    ctx.textAlign = "right";
    const statusTxt =
      photonRes.outcome === "captured"
        ? "CAPTURED (w ≥ 1)"
        : photonRes.outcome === "scattered"
          ? `SCATTERED · Δθ = ${photonRes.numericalAngleDeg.toFixed(2)}°`
          : "UNRESOLVED";
    ctx.fillText(statusTxt, w - 10, 16);

    ctx.fillStyle = "rgba(255,255,255,0.52)";
    ctx.font = `500 8.8px ${FONT_MONO}`;
    ctx.textAlign = "left";
    ctx.fillText("Red: 1 Rₛ | Cyan: 1.5 Rₛ | Amber: b_crit 2.598 Rₛ | White: 3 Rₛ ISCO", 10, h - 8);
  }

  function drawEinsteinRingCanvas(canvas, ringRes) {
    const prep = prepCanvas(canvas, 240, 170);
    if (!prep || !ringRes) return;
    const { ctx, w, h } = prep;

    ctx.fillStyle = "#05060a";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

    const cx = w * 0.5;
    const cy = h * 0.52;
    const maxAng = Math.max(ringRes.thetaEArcsec * 2.2, Math.abs(ringRes.imagePlusArcsec) * 1.35, 1e-6);
    const scale = (Math.min(w, h) * 0.38) / maxAng;
    const rE = ringRes.thetaEArcsec * scale;

    // Einstein ring reference circle
    ctx.save();
    ctx.strokeStyle = ringRes.alignedRing ? "#38bdf8" : "rgba(56, 189, 248, 0.35)";
    ctx.lineWidth = ringRes.alignedRing ? 3.2 : 1.1;
    if (!ringRes.alignedRing) ctx.setLineDash([3, 4]);
    ctx.beginPath();
    ctx.arc(cx, cy, rE, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // Lens center
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(cx, cy, 3, 0, Math.PI * 2);
    ctx.fill();

    // True unlensed source position
    const sx = cx + ringRes.betaArcsec * scale;
    ctx.fillStyle = "rgba(251, 191, 36, 0.85)";
    ctx.beginPath();
    ctx.arc(sx, cy, 3.2, 0, Math.PI * 2);
    ctx.fill();

    // Lensed arcs / double images when off-axis
    if (!ringRes.alignedRing) {
      const xPlus = cx + ringRes.imagePlusArcsec * scale;
      const xMinus = cx + ringRes.imageMinusArcsec * scale;
      [xPlus, xMinus].forEach((ix, i) => {
        ctx.fillStyle = i === 0 ? "#38bdf8" : "#7dd3fc";
        ctx.beginPath();
        ctx.arc(ix, cy, i === 0 ? 5.2 : 3.6, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    ctx.fillStyle = "rgba(255,255,255,0.82)";
    ctx.font = `600 9.2px ${FONT_MONO}`;
    ctx.textAlign = "left";
    ctx.fillText(`THIN-LENS EINSTEIN RING · θ_E = ${ringRes.thetaEMas.toFixed(2)} mas`, 10, 15);
    ctx.fillStyle = "rgba(255,255,255,0.54)";
    ctx.fillText(ringRes.alignedRing ? "Aligned (β = 0): full ring" : `Off-axis β=${ringRes.betaArcsec.toFixed(4)}" (2 images)`, 10, h - 8);
  }

  function drawPerturbationOrbitCanvas(canvas, simGR, simNewton) {
    const prep = prepCanvas(canvas, 280, 220);
    if (!prep) return;
    const { ctx, w, h } = prep;

    ctx.fillStyle = "#05060a";
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = "rgba(255,255,255,0.14)";
    ctx.strokeRect(0.5, 0.5, w - 1, h - 1);

    const refSim = simGR && simGR.valid ? simGR : simNewton;
    if (!refSim || !refSim.valid) return;

    const cx = w * 0.5;
    const cy = h * 0.52;
    let maxQ = Math.max(refSim.q0 * 1.45, 4.5);
    [simGR, simNewton].forEach((s) => {
      if (s && s.valid && Number.isFinite(s.maxQ)) {
        maxQ = Math.min(refSim.q0 * 2.8, Math.max(maxQ, s.maxQ * 1.12));
      }
    });
    const scale = (Math.min(w, h) * 0.43) / maxQ;

    // Reference circles: 1 Rs, 1.5 Rs, 3 Rs ISCO, q0
    const circles = [
      { q: 3.0, color: "rgba(255,255,255,0.22)", dash: [4, 4] },
      { q: 1.5, color: "rgba(56,189,248,0.34)", dash: [2, 3] },
      { q: refSim.q0, color: "rgba(255,255,255,0.18)", dash: [1, 3] },
    ];
    circles.forEach((c) => {
      ctx.save();
      ctx.strokeStyle = c.color;
      ctx.setLineDash(c.dash);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, c.q * scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    });

    // Event Horizon
    ctx.fillStyle = "#000000";
    ctx.strokeStyle = "rgba(251, 113, 133, 0.85)";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(4, 1.0 * scale), 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    function trace(sim, color, dash) {
      if (!sim || !sim.valid || sim.history.length < 1) return;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.8;
      ctx.setLineDash(dash || []);
      ctx.beginPath();
      sim.history.forEach((pt, i) => {
        const px = cx + pt.q * Math.cos(pt.phi) * scale;
        const py = cy - pt.q * Math.sin(pt.phi) * scale;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
      const last = sim.history[sim.history.length - 1];
      drawMarkerShape(
        ctx,
        cx + last.q * Math.cos(last.phi) * scale,
        cy - last.q * Math.sin(last.phi) * scale,
        dash && dash.length ? "diamond" : "circle",
        3.8,
        color
      );
    }

    trace(simNewton, "#38bdf8", [4, 3]);
    trace(simGR, "#fbbf24", []);

    ctx.fillStyle = "rgba(255,255,255,0.84)";
    ctx.font = `600 9.5px ${FONT_MONO}`;
    ctx.textAlign = "left";
    ctx.fillText(`ORBIT OVERLAY · q₀ = ${refSim.q0.toFixed(2)} Rₛ`, 10, 16);
    ctx.fillStyle = "#fbbf24";
    ctx.fillText("— Schwarzschild GR", 10, h - 8);
    ctx.fillStyle = "#38bdf8";
    ctx.textAlign = "right";
    ctx.fillText("--- Newton (formal comparison)", w - 10, h - 8);
  }

  return Object.freeze({
    drawLinePlot,
    drawOrbitCanvas,
    drawSinglePhotonCanvas,
    drawEinsteinRingCanvas,
    drawPerturbationOrbitCanvas,
    formatTick,
  });
});
