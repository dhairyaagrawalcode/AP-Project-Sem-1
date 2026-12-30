/**
 * ============================================================================
 * EVENT HORIZON — CHAPTER 08: GENESIS
 * Deterministic 3D-Projected Volumetric & Interactive Physics Renderer
 * (`static/genesis/genesis_renderer.js`)
 * ============================================================================
 *
 * Renders all 8 Genesis stages onto `#genesis-canvas` with:
 *   - Seeded deterministic PRNG (100% seekable & reproducible forward/backward)
 *   - Interactive 3D camera rotation (yaw/pitch) & zoom
 *   - Seamless handoff to Chapter 06's existing WebGL Schwarzschild renderer
 *     (`showcase3d` in `static/schwarzschild3d.js`) for Stage 07 (Horizon) and
 *     Stage 08 (Aftermath & Quiet Black Hole gravitational lensing)
 *   - Clear separation of visual illustration from exact SI physics readouts
 */

(() => {
  "use strict";

  const GP = window.GenesisPhysics;
  const GR = window.GenesisResearch;

  // Deterministic PRNG (Mulberry32) so every timeline scrub is 100% reproducible
  function createRng(seed) {
    let a = seed >>> 0;
    return function next() {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Pre-generate deterministic 3D particle pools once at boot (zero GC churn!)
  function buildCloudPool(count = 260) {
    const rng = createRng(8012026);
    const out = [];
    for (let i = 0; i < count; i++) {
      // Clustered filamentary 3D distribution
      const u = rng();
      const r = Math.pow(u, 0.58) * 1.15;
      const theta = rng() * Math.PI * 2;
      const cosPhi = rng() * 2 - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      // Add slight filament wave
      const fil = 1 + 0.24 * Math.sin(theta * 3 + cosPhi * 4);
      const x = r * sinPhi * Math.cos(theta) * fil;
      const y = r * cosPhi * 0.72;
      const z = r * sinPhi * Math.sin(theta) * fil;
      const kind = rng();
      out.push({
        x, y, z,
        r0: Math.hypot(x, y, z),
        ang0: theta,
        size: 8 + rng() * 34,
        dust: kind < 0.28,
        h2: kind >= 0.28 && kind < 0.62,
        speed: 0.45 + rng() * 0.85,
        phase: rng() * Math.PI * 2,
      });
    }
    return out;
  }

  function buildEjectaPool(count = 160) {
    const rng = createRng(8062026);
    const out = [];
    for (let i = 0; i < count; i++) {
      const theta = rng() * Math.PI * 2;
      const cosPhi = rng() * 2 - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      // Ballistic speed ratio v / v_esc around 0.55 to 1.45 (determines bound vs unbound in Scenario C)
      const vRatio = 0.52 + rng() * 0.96;
      out.push({
        dx: sinPhi * Math.cos(theta),
        dy: cosPhi,
        dz: sinPhi * Math.sin(theta),
        vRatio,
        bound: vRatio < 1.0,
        size: 1.6 + rng() * 3.0,
        delay: rng() * 0.14,
        phase: rng() * Math.PI * 2,
      });
    }
    return out;
  }

  function buildNeutrinoPool(count = 72) {
    const rng = createRng(8042026);
    const out = [];
    for (let i = 0; i < count; i++) {
      const theta = rng() * Math.PI * 2;
      const cosPhi = rng() * 2 - 1;
      const sinPhi = Math.sqrt(Math.max(0, 1 - cosPhi * cosPhi));
      out.push({
        dx: sinPhi * Math.cos(theta),
        dy: cosPhi,
        dz: sinPhi * Math.sin(theta),
        offset: rng(),
        speed: 0.7 + rng() * 0.6,
      });
    }
    return out;
  }

  const CLOUD_POOL = buildCloudPool(260);
  const EJECTA_POOL = buildEjectaPool(160);
  const NEUTRINO_POOL = buildNeutrinoPool(72);

  // Simple 3D camera rotation & perspective projection helper
  function project3D(x, y, z, yaw, pitch, zoom, cx, cy, scale) {
    const cyw = Math.cos(yaw), syw = Math.sin(yaw);
    const cpi = Math.cos(pitch), spi = Math.sin(pitch);
    // Rotate Y (yaw)
    const x1 = x * cyw + z * syw;
    const z1 = -x * syw + z * cyw;
    // Rotate X (pitch)
    const y2 = y * cpi - z1 * spi;
    const z2 = y * spi + z1 * cpi;
    const camDist = 3.6 / Math.max(0.45, Math.min(2.6, zoom));
    const persp = camDist / Math.max(0.55, camDist - z2);
    return {
      sx: cx + x1 * scale * persp,
      sy: cy - y2 * scale * persp,
      depth: z2,
      persp,
    };
  }

  function drawArrow(ctx, x1, y1, x2, y2, color, width = 1.8) {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 6) return;
    const ux = dx / len;
    const uy = dy / len;
    const head = Math.min(9, len * 0.34);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x2, y2);
    ctx.lineTo(x2 - ux * head - uy * head * 0.52, y2 - uy * head + ux * head * 0.52);
    ctx.lineTo(x2 - ux * head + uy * head * 0.52, y2 - uy * head - ux * head * 0.52);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawCallout(ctx, ax, ay, tx, ty, title, sub, color = "#ffffff", align = "left") {
    ctx.save();
    ctx.strokeStyle = "rgba(255,255,255,0.28)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(tx, ty);
    ctx.stroke();

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ax, ay, 2.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = align;
    ctx.font = '600 11px "Avenir Next", -apple-system, sans-serif';
    ctx.fillStyle = color;
    ctx.fillText(title, tx + (align === "left" ? 6 : -6), ty - 2);
    if (sub) {
      ctx.font = '500 9.5px "SF Mono", ui-monospace, monospace';
      ctx.fillStyle = "rgba(255,255,255,0.62)";
      ctx.fillText(sub, tx + (align === "left" ? 6 : -6), ty + 11);
    }
    ctx.restore();
  }

  // Procedural 3D Sphere with Limb Darkening + Convective Shimmer (Stage 02 & 08)
  function drawMassiveStarSphere(ctx, cx, cy, R, time, opts = {}) {
    const {
      coreColor = "#e8f3ff",
      midColor = "#7ec4ff",
      limbColor = "#1e3a8a",
      glowColor = "rgba(96, 165, 250, 0.34)",
      cutaway = false,
      yaw = 0,
      showProminences = true,
      supportPulse = 1.0,
    } = opts;

    const effR = Math.max(16, R * supportPulse);

    // Subtle atmospheric stellar corona bloom
    const glow = ctx.createRadialGradient(cx, cy, effR * 0.72, cx, cy, effR * 2.15);
    glow.addColorStop(0, glowColor);
    glow.addColorStop(0.55, "rgba(56, 189, 248, 0.08)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(cx, cy, effR * 2.15, 0, Math.PI * 2);
    ctx.fill();

    // Subtle magnetic prominences along limb
    if (showProminences) {
      ctx.save();
      ctx.strokeStyle = "rgba(147, 197, 253, 0.42)";
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 4; i++) {
        const ang = i * 1.57 + yaw * 0.7 + Math.sin(time * 0.5 + i) * 0.08;
        const a1 = ang - 0.14;
        const a2 = ang + 0.14;
        const arch = effR * (1.13 + 0.04 * Math.sin(time * 1.3 + i * 2));
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a1) * effR * 0.98, cy + Math.sin(a1) * effR * 0.98);
        ctx.quadraticCurveTo(cx + Math.cos(ang) * arch, cy + Math.sin(ang) * arch, cx + Math.cos(a2) * effR * 0.98, cy + Math.sin(a2) * effR * 0.98);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Photosphere with limb darkening
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, effR, 0, Math.PI * 2);
    ctx.clip();

    const grad = ctx.createRadialGradient(
      cx - effR * 0.24,
      cy - effR * 0.22,
      effR * 0.08,
      cx,
      cy,
      effR * 1.04
    );
    grad.addColorStop(0, coreColor);
    grad.addColorStop(0.52, midColor);
    grad.addColorStop(0.86, limbColor);
    grad.addColorStop(1, "#0b1224");
    ctx.fillStyle = grad;
    ctx.fillRect(cx - effR, cy - effR, effR * 2, effR * 2);

    // Animated convective granulation cells (subtle, high-craft)
    for (let i = 0; i < 26; i++) {
      const a = i * 2.39996 + time * 0.08 + yaw;
      const rr = Math.sqrt((i + 0.5) / 26) * effR * 0.86;
      const gx = cx + Math.cos(a) * rr;
      const gy = cy + Math.sin(a) * rr * 0.88;
      const gr = effR * (0.09 + 0.04 * Math.sin(time * 1.1 + i));
      const cg = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      cg.addColorStop(0, i % 2 === 0 ? "rgba(255,255,255,0.18)" : "rgba(186,230,253,0.14)");
      cg.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Transparent Cutaway Wedge revealing CNO fusion core
    if (cutaway) {
      ctx.fillStyle = "rgba(8, 12, 24, 0.84)";
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, effR * 1.02, -Math.PI * 0.45, Math.PI * 0.14);
      ctx.closePath();
      ctx.fill();

      // Radiative / convective boundary ring
      ctx.strokeStyle = "rgba(125, 211, 252, 0.35)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, effR * 0.68, -Math.PI * 0.45, Math.PI * 0.14);
      ctx.stroke();

      // Glowing CNO core
      const coreR = effR * 0.31;
      const cGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 1.45);
      cGrad.addColorStop(0, "#ffffff");
      cGrad.addColorStop(0.45, "#fde68a");
      cGrad.addColorStop(0.8, "rgba(251, 146, 60, 0.45)");
      cGrad.addColorStop(1, "rgba(251, 146, 60, 0)");
      ctx.fillStyle = cGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 1.45, 0, Math.PI * 2);
      ctx.fill();

      // Cutaway edge highlight
      ctx.strokeStyle = "rgba(255,255,255,0.42)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(-Math.PI * 0.45) * effR, cy + Math.sin(-Math.PI * 0.45) * effR);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + Math.cos(Math.PI * 0.14) * effR, cy + Math.sin(Math.PI * 0.14) * effR);
      ctx.stroke();
    }

    ctx.restore();
    return effR;
  }

  // =========================================================================
  // STAGE RENDERERS (01–08)
  // =========================================================================

  // STAGE 01: Molecular Cloud & Forming Protostar
  function renderStage01(ctx, st, geo) {
    const { cx, cy, scale } = geo;
    const p = st.stageProgress; // 0 -> 1 contraction
    const contract = 1.0 - p * 0.52;
    const spinBoost = 1.0 + p * 2.4;

    // Optional density contour rings
    if (st.showDensityRings) {
      ctx.save();
      [0.32, 0.62, 0.94].forEach((rf, i) => {
        const rr = scale * rf * (0.65 + 0.35 * contract);
        ctx.strokeStyle = `rgba(56, 189, 248, ${0.26 - i * 0.06})`;
        ctx.setLineDash([5, 5]);
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.setLineDash([]);
      ctx.restore();
    }

    // Project & depth-sort volumetric molecular cloud puffs
    if (st.showParticles) {
      const projected = CLOUD_POOL.map((pt) => {
        const radialScale = contract + (1 - contract) * Math.min(1, pt.r0 * 0.45);
        // Subtle angular momentum conservation: faster rotation as radius shrinks
        const ang = pt.ang0 + st.simTime * 0.14 * pt.speed * spinBoost / Math.max(0.25, radialScale);
        const rPlanar = Math.hypot(pt.x, pt.z) * radialScale;
        // Slight flattening into a loose protostellar envelope (NOT a black hole accretion disk!)
        const yFlat = pt.y * (radialScale * (1.0 - p * 0.32));
        const px = Math.cos(ang) * rPlanar;
        const pz = Math.sin(ang) * rPlanar;
        const proj = project3D(px, yFlat, pz, st.camYaw, st.camPitch, st.camZoom, cx, cy, scale);
        return { pt, proj };
      }).sort((a, b) => a.proj.depth - b.proj.depth);

      projected.forEach(({ pt, proj }) => {
        const depthAlpha = Math.max(0.08, Math.min(0.46, (proj.depth + 1.4) * 0.18));
        const rad = pt.size * proj.persp * (0.72 + 0.28 * contract) * (scale / 210);
        const g = ctx.createRadialGradient(proj.sx, proj.sy, 0, proj.sx, proj.sy, rad);
        if (pt.dust) {
          g.addColorStop(0, `rgba(18, 14, 22, ${depthAlpha * 1.15})`);
          g.addColorStop(1, "rgba(18, 14, 22, 0)");
        } else if (pt.h2) {
          g.addColorStop(0, `rgba(217, 94, 118, ${depthAlpha * 0.72})`);
          g.addColorStop(0.55, `rgba(125, 58, 92, ${depthAlpha * 0.34})`);
          g.addColorStop(1, "rgba(0,0,0,0)");
        } else {
          g.addColorStop(0, `rgba(96, 152, 225, ${depthAlpha * 0.56})`);
          g.addColorStop(0.6, `rgba(42, 74, 138, ${depthAlpha * 0.24})`);
          g.addColorStop(1, "rgba(0,0,0,0)");
        }
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(proj.sx, proj.sy, rad, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Gradually heating central protostar (grows brighter & hotter with progress p)
    const protoR = (8 + p * 22) * (scale / 210);
    const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, protoR * 4.4);
    halo.addColorStop(0, `rgba(255, 244, 214, ${0.42 + p * 0.58})`);
    halo.addColorStop(0.28, `rgba(251, 168, 72, ${0.28 + p * 0.48})`);
    halo.addColorStop(0.65, `rgba(217, 90, 62, ${0.10 + p * 0.18})`);
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, protoR * 4.4, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = p > 0.65 ? "#fff7e0" : "#ffd8a8";
    ctx.beginPath();
    ctx.arc(cx, cy, protoR * 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Optional gravity contraction vectors
    if (st.showVectors) {
      const nVec = 8;
      for (let i = 0; i < nVec; i++) {
        const a = (i / nVec) * Math.PI * 2 + st.camYaw * 0.4;
        const rOut = scale * (0.86 * contract + 0.22);
        const rIn = rOut - 34;
        drawArrow(
          ctx,
          cx + Math.cos(a) * rOut,
          cy + Math.sin(a) * rOut * 0.85,
          cx + Math.cos(a) * rIn,
          cy + Math.sin(a) * rIn * 0.85,
          "rgba(251, 113, 133, 0.82)",
          1.8
        );
      }
    }

    if (st.showAnnotations) {
      drawCallout(ctx, cx + protoR * 0.7, cy - protoR * 0.6, cx + scale * 0.58, cy - scale * 0.52, "Forming Protostar", "POTENTIAL ENERGY → HEAT", "#fde68a", "left");
      drawCallout(ctx, cx - scale * 0.55, cy + scale * 0.24, cx - scale * 0.92, cy + scale * 0.54, "H₂ & Cosmic Dust Cloud", "GRAVITATIONAL CONTRACTION", "#93c5fd", "right");
    }
  }

  // STAGE 02: Main Sequence Blue-White Star & Hydrostatic Equilibrium
  function renderStage02(ctx, st, geo) {
    const { cx, cy, scale } = geo;
    const mult = st.supportMultiplier; // 0.50 to 1.50
    // Restrained visual initial response to support imbalance
    const responseScale = 1.0 + (mult - 1.0) * 0.16 + Math.sin(st.simTime * 2.2) * (Math.abs(mult - 1.0) * 0.015);
    const starR = scale * 0.66;

    const effR = drawMassiveStarSphere(ctx, cx, cy, starR, st.simTime, {
      cutaway: st.showCutaway,
      yaw: st.camYaw,
      supportPulse: responseScale,
    });

    // CNO Hydrogen fusion energy pulses inside cutaway core
    if (st.showParticles && st.showCutaway) {
      for (let i = 0; i < 14; i++) {
        const phase = (st.simTime * 0.55 + i / 14) % 1;
        const ang = -0.35 + (i % 7) * 0.11;
        const dist = effR * (0.12 + phase * 0.56);
        const px = cx + Math.cos(ang) * dist;
        const py = cy + Math.sin(ang) * dist;
        ctx.fillStyle = `rgba(254, 240, 138, ${(1 - phase) * 0.85})`;
        ctx.beginPath();
        ctx.arc(px, py, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Hydrostatic force vectors (inward gravity vs outward pressure gradient)
    if (st.showVectors) {
      const angles = [-2.55, -1.95, 1.15, 2.05, 2.85];
      const gravLen = 40;
      const pressLen = Math.max(16, Math.min(62, 40 * mult));
      angles.forEach((a) => {
        const bx = cx + Math.cos(a) * effR * 0.62;
        const by = cy + Math.sin(a) * effR * 0.62;
        // Inward gravity (coral)
        drawArrow(ctx, bx + Math.cos(a) * 4, by + Math.sin(a) * 4, bx - Math.cos(a) * gravLen, by - Math.sin(a) * gravLen, "#fb7185", 2.1);
        // Outward pressure gradient (cyan)
        drawArrow(ctx, bx - Math.cos(a) * 4, by - Math.sin(a) * 4, bx + Math.cos(a) * pressLen, by + Math.sin(a) * pressLen, "#38bdf8", 2.1);
      });
    }

    if (st.showAnnotations) {
      const statusTxt = mult < 0.99 ? "f_net < 0 · INWARD CONTRACTION" : mult > 1.01 ? "f_net > 0 · OUTWARD EXPANSION" : "f_pressure = f_gravity · EQUILIBRIUM";
      drawCallout(ctx, cx + effR * 0.25, cy - effR * 0.12, cx + scale * 0.78, cy - scale * 0.48, "CNO Fusion Core", "4 ¹H → ⁴He + ENERGY (~0.7% Δm)", "#fde68a", "left");
      drawCallout(ctx, cx - effR * 0.62, cy - effR * 0.35, cx - scale * 0.85, cy - scale * 0.56, "Hydrostatic Balance", statusTxt, mult < 0.99 ? "#fb7185" : mult > 1.01 ? "#38bdf8" : "#34d399", "right");
    }
  }

  // STAGE 03: Onion-Shell 3D Interior Cutaway (7 Selectable Layers)
  function renderStage03(ctx, st, geo) {
    const { cx, cy, scale } = geo;
    const layers = GR ? GR.BURNING_LAYERS : [];
    const outerR = scale * 0.76;
    const selectedId = st.selectedLayerId; // null = show all, or "H"|"He"|...|"Fe"

    // Outer subtle warm supergiant glow
    const halo = ctx.createRadialGradient(cx, cy, outerR * 0.8, cx, cy, outerR * 1.45);
    halo.addColorStop(0, "rgba(251, 146, 60, 0.22)");
    halo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, outerR * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // Draw closed outer shell silhouette on left half + 3D cutaway concentric shells on right/full
    layers.forEach((layer) => {
      const r = outerR * layer.radiusNorm;
      const isSelected = selectedId === layer.id;
      const dimmed = selectedId && !isSelected;
      ctx.save();
      ctx.globalAlpha = dimmed ? 0.20 : isSelected ? 1.0 : 0.88;

      if (st.showCutaway) {
        // Concentric cutaway disc with slight 3D shading offset from camYaw/Pitch
        const sx = cx + Math.sin(st.camYaw) * (1 - layer.radiusNorm) * 14;
        const sy = cy + Math.sin(st.camPitch) * (1 - layer.radiusNorm) * 10;
        const grad = ctx.createRadialGradient(sx - r * 0.22, sy - r * 0.22, r * 0.05, sx, sy, r);
        grad.addColorStop(0, layer.color);
        grad.addColorStop(1, "rgba(8, 10, 18, 0.92)");
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sx, sy, r, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = isSelected ? "#ffffff" : "rgba(255,255,255,0.28)";
        ctx.lineWidth = isSelected ? 2.4 : 1.0;
        ctx.stroke();

        // Layer symbol inside shell rim
        if (r > 18) {
          ctx.fillStyle = isSelected ? "#ffffff" : "rgba(255,255,255,0.88)";
          ctx.font = `700 ${isSelected ? 12 : 10}px "SF Mono", ui-monospace, monospace`;
          ctx.textAlign = "center";
          const labelR = layer.id === "Fe" ? 0 : r - Math.min(18, r * 0.14);
          ctx.fillText(layer.id, sx + labelR * 0.72, sy - labelR * 0.62 + (layer.id === "Fe" ? 4 : 0));
        }
      } else {
        if (layer.id === "H") {
          drawMassiveStarSphere(ctx, cx, cy, outerR, st.simTime, {
            coreColor: "#fff1d6",
            midColor: "#fb923c",
            limbColor: "#9a3412",
            glowColor: "rgba(251, 146, 60, 0.28)",
            cutaway: false,
            yaw: st.camYaw,
          });
        }
      }
      ctx.restore();
    });

    if (st.showAnnotations) {
      const activeLayer = layers.find((l) => l.id === selectedId) || layers[layers.length - 1];
      drawCallout(
        ctx,
        cx - outerR * (activeLayer ? activeLayer.radiusNorm : 0.14) * 0.6,
        cy - outerR * (activeLayer ? activeLayer.radiusNorm : 0.14) * 0.5,
        cx - scale * 0.88,
        cy - scale * 0.50,
        activeLayer ? activeLayer.name : "Iron-Group Core",
        activeLayer ? `${activeLayer.tempRangeK} · ${activeLayer.durationLabel}` : "",
        activeLayer ? activeLayer.color : "#ffffff",
        "right"
      );
      ctx.save();
      ctx.fillStyle = "rgba(255,255,255,0.52)";
      ctx.font = '500 10px "SF Mono", ui-monospace, monospace';
      ctx.textAlign = "center";
      ctx.fillText("COMPOSITION ILLUSTRATION COLORS (NOT LITERAL OPTICAL INTERIOR COLORS)", cx, cy + outerR + 26);
      ctx.restore();
    }
  }

  // STAGE 04: Iron Core Growth, Electron Capture & Photodisintegration
  function renderStage04(ctx, st, geo) {
    const { cx, cy, scale } = geo;
    const p = st.stageProgress;
    const outerR = scale * 0.64;
    const coreR = outerR * (0.28 + p * 0.16) * (1 - p * 0.12);

    // Surrounding silicon & oxygen shells
    [
      { r: outerR, col: "rgba(249, 115, 22, 0.24)", stroke: "rgba(249, 115, 22, 0.45)" },
      { r: outerR * 0.70, col: "rgba(251, 113, 133, 0.28)", stroke: "rgba(251, 113, 133, 0.50)" },
    ].forEach((sh) => {
      ctx.fillStyle = sh.col;
      ctx.strokeStyle = sh.stroke;
      ctx.lineWidth = 1.3;
      ctx.beginPath();
      ctx.arc(cx, cy, sh.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    });

    // Dense degenerate Iron-group core pulsing under growing compression
    const shake = p > 0.65 ? Math.sin(st.simTime * 28) * (p - 0.65) * 3.5 : 0;
    const cg = ctx.createRadialGradient(cx + shake, cy, 0, cx + shake, cy, coreR);
    cg.addColorStop(0, "#ffffff");
    cg.addColorStop(0.55, "#cbd5e1");
    cg.addColorStop(1, "#475569");
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(cx + shake, cy, coreR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = p > 0.6 ? "#fb7185" : "rgba(255,255,255,0.65)";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Electron capture (p + e⁻ → n + ν_e) & photodisintegration particle flashes
    if (st.showParticles) {
      NEUTRINO_POOL.forEach((n, idx) => {
        const travel = ((st.simTime * 0.65 * n.speed + n.offset) % 1);
        const rr = coreR * 0.4 + travel * (outerR * 1.45);
        const px = cx + n.dx * rr;
        const py = cy + n.dy * rr;
        ctx.fillStyle = idx % 3 === 0 ? `rgba(56, 189, 248, ${(1 - travel) * 0.9})` : `rgba(251, 191, 36, ${(1 - travel) * 0.7})`;
        ctx.beginPath();
        ctx.arc(px, py, idx % 3 === 0 ? 2.1 : 1.7, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Weakening outward degeneracy support arrows vs growing inward gravity arrows
    if (st.showVectors) {
      const supportFrac = Math.max(0.18, 1.0 - p * 0.78);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const mx = cx + Math.cos(a) * coreR;
        const my = cy + Math.sin(a) * coreR;
        // Inward gravity (growing)
        drawArrow(ctx, mx + Math.cos(a) * (36 + p * 16), my + Math.sin(a) * (36 + p * 16), mx + Math.cos(a) * 6, my + Math.sin(a) * 6, "#fb7185", 2.2);
        // Outward electron degeneracy support (shrinking)
        drawArrow(ctx, mx - Math.cos(a) * 4, my - Math.sin(a) * 4, mx + Math.cos(a) * (34 * supportFrac), my + Math.sin(a) * (34 * supportFrac), "#38bdf8", 1.8);
      }
    }

    if (st.showAnnotations) {
      drawCallout(ctx, cx, cy, cx + scale * 0.72, cy - scale * 0.48, "Degenerate Fe-Group Core", `Yₑ = ${st.electronFractionYe.toFixed(2)} · M_Ch ≈ ${(5.83 * st.electronFractionYe * st.electronFractionYe).toFixed(2)} M☉`, "#ffffff", "left");
      drawCallout(ctx, cx - coreR * 0.9, cy + coreR * 0.7, cx - scale * 0.78, cy + scale * 0.50, "e⁻ Capture & Photodisintegration", "p + e⁻ → n + νₑ  (SUPPORT FALLING)", "#38bdf8", "right");
    }
  }

  // STAGE 05: Differential Gravitational Core Collapse, Bounce & Stalled Shock
  function renderStage05(ctx, st, geo) {
    const { cx, cy, scale } = geo;
    const p = st.stageProgress; // 0..0.58 collapse, 0.58 bounce, 0.58..1.0 stalled shock + proto-NS

    const isPostBounce = p >= 0.58;
    const collapseFrac = Math.min(1, p / 0.58);
    const postFrac = isPostBounce ? (p - 0.58) / 0.42 : 0;

    // Differential layer radii: inner core collapses rapidly (rho^-1/2), outer shells lag visibly!
    const outerEnvR = scale * (0.94 - collapseFrac * 0.10 - postFrac * 0.06);
    const midSiR = scale * (0.64 - Math.pow(collapseFrac, 1.4) * 0.24 - postFrac * 0.08);
    const innerCoreR = isPostBounce
      ? scale * (0.14 + Math.sin(postFrac * Math.PI) * 0.025)
      : scale * (0.42 - Math.pow(collapseFrac, 2.0) * 0.29);

    // Outer lagging envelope (translucent shell)
    ctx.strokeStyle = "rgba(251, 146, 60, 0.26)";
    ctx.lineWidth = 1.5;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.arc(cx, cy, outerEnvR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Mid collapsing silicon shell
    ctx.strokeStyle = "rgba(251, 113, 133, 0.42)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, midSiR, 0, Math.PI * 2);
    ctx.stroke();

    // Infalling outer core streamlines
    if (st.showParticles) {
      for (let i = 0; i < 36; i++) {
        const a = (i / 36) * Math.PI * 2 + 0.1;
        const tLoc = (st.simTime * 0.9 + (i % 6) / 6) % 1;
        const rStart = midSiR * 1.15;
        const rEnd = innerCoreR * 1.12;
        const rCur = rStart - tLoc * (rStart - rEnd);
        ctx.fillStyle = `rgba(253, 186, 116, ${0.35 + tLoc * 0.55})`;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * rCur, cy + Math.sin(a) * rCur, 1.8, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Bounce flash + outward stalled shock wave
    if (isPostBounce) {
      const shockR = innerCoreR + scale * (0.04 + 0.34 * (1 - Math.exp(-postFrac * 3.2)));
      const flashAlpha = Math.max(0, 1 - postFrac * 3.0);
      if (flashAlpha > 0.01) {
        const fg = ctx.createRadialGradient(cx, cy, innerCoreR * 0.5, cx, cy, shockR * 1.6);
        fg.addColorStop(0, `rgba(255, 255, 255, ${flashAlpha * 0.65})`);
        fg.addColorStop(1, "rgba(56, 189, 248, 0)");
        ctx.fillStyle = fg;
        ctx.beginPath();
        ctx.arc(cx, cy, shockR * 1.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // Stalled shock ring
      ctx.strokeStyle = "rgba(251, 191, 36, 0.88)";
      ctx.lineWidth = 3.0;
      ctx.beginPath();
      ctx.arc(cx, cy, shockR, 0, Math.PI * 2);
      ctx.stroke();

      // Trapped & streaming neutrino halo
      if (st.showParticles) {
        NEUTRINO_POOL.slice(0, 40).forEach((n) => {
          const rNu = innerCoreR * 0.9 + ((st.simTime * 1.2 * n.speed + n.offset) % 1) * (shockR * 1.2);
          ctx.fillStyle = "rgba(56, 189, 248, 0.72)";
          ctx.beginPath();
          ctx.arc(cx + n.dx * rNu, cy + n.dy * rNu, 1.8, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      if (st.showAnnotations) {
        drawCallout(ctx, cx + shockR * 0.72, cy - shockR * 0.70, cx + scale * 0.78, cy - scale * 0.52, "Stalled Bounce Shock", "LOSES ENERGY DISSOCIATING INFALLING Fe", "#fbbf24", "left");
      }
    }

    // Proto-neutron star / collapsing core
    const pnsG = ctx.createRadialGradient(cx, cy, 0, cx, cy, innerCoreR * 1.35);
    pnsG.addColorStop(0, "#ffffff");
    pnsG.addColorStop(0.55, isPostBounce ? "#7dd3fc" : "#e2e8f0");
    pnsG.addColorStop(1, "rgba(56, 189, 248, 0)");
    ctx.fillStyle = pnsG;
    ctx.beginPath();
    ctx.arc(cx, cy, innerCoreR * 1.35, 0, Math.PI * 2);
    ctx.fill();

    // Explicit scale-change indicator (required by Section 12!)
    const scaleTag = p < 0.35
      ? "SCALE ZOOM: STELLAR CORE (~1,500 km) — OUTER ENVELOPE (~10 R☉) LAGS FAR OUTSIDE"
      : isPostBounce
        ? "SCALE ZOOM: NUCLEAR DENSITY BOUNCE (~30 km PROTO-NS · SHOCK ~150 km)"
        : "SCALE ZOOM: HOMOLOGOUS INNER CORE COLLAPSE (~1,500 km → ~40 km)";
    ctx.save();
    ctx.fillStyle = "rgba(251, 191, 36, 0.85)";
    ctx.font = '600 10px "SF Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.fillText(scaleTag, cx, cy + scale * 1.05);
    ctx.restore();
  }

  // STAGE 06: Supernova & Alternative Outcomes (3 Interactive Scenarios)
  function renderStage06(ctx, st, geo) {
    const { cx, cy, scale } = geo;
    const p = st.stageProgress;
    const sc = st.scenario; // supernova_ns | failed_bh | fallback_bh

    if (sc === "supernova_ns") {
      // Scenario A: Neutrino heating revives shock -> bright expanding remnant + surviving neutron star
      const blastR = scale * (0.14 + Math.pow(p, 0.72) * 0.96);
      const bg = ctx.createRadialGradient(cx, cy, blastR * 0.55, cx, cy, blastR * 1.15);
      bg.addColorStop(0, "rgba(251, 191, 36, 0)");
      bg.addColorStop(0.7, `rgba(251, 146, 60, ${0.46 * (1 - p * 0.38)})`);
      bg.addColorStop(0.9, `rgba(56, 189, 248, ${0.52 * (1 - p * 0.35)})`);
      bg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, cy, blastR * 1.15, 0, Math.PI * 2);
      ctx.fill();

      if (st.showParticles) {
        EJECTA_POOL.forEach((ej) => {
          const t = Math.max(0, p - ej.delay);
          const rr = (0.12 + t * 0.95 * ej.vRatio) * scale;
          const pr = project3D(ej.dx * rr / scale, ej.dy * rr / scale, ej.dz * rr / scale, st.camYaw, st.camPitch, st.camZoom, cx, cy, scale);
          ctx.fillStyle = ej.vRatio > 1.0 ? "rgba(253, 224, 71, 0.84)" : "rgba(125, 211, 252, 0.72)";
          ctx.beginPath();
          ctx.arc(pr.sx, pr.sy, ej.size * pr.persp, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Surviving Neutron Star (bright compact blue-white core)
      const nsG = ctx.createRadialGradient(cx, cy, 0, cx, cy, 24);
      nsG.addColorStop(0, "#ffffff");
      nsG.addColorStop(0.4, "#38bdf8");
      nsG.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = nsG;
      ctx.beginPath();
      ctx.arc(cx, cy, 24, 0, Math.PI * 2);
      ctx.fill();

      if (st.showAnnotations) {
        drawCallout(ctx, cx, cy, cx + scale * 0.68, cy - scale * 0.44, "Surviving Neutron Star (~1.5 M☉)", "SUPPORTED BY NUCLEAR & NEUTRON DEGENERACY PRESSURE", "#7dd3fc", "left");
        drawCallout(ctx, cx - blastR * 0.65, cy + blastR * 0.35, cx - scale * 0.82, cy + scale * 0.56, "Revived Supernova Shock", "NEUTRINO HEATING UNBINDS OUTER ENVELOPE", "#fde68a", "right");
      }
      return;
    }

    if (sc === "failed_bh") {
      // Scenario B: Failed Explosion -> stalled shock collapses, continuous accretion, faint transient -> BH
      const faintR = scale * (0.42 + p * 0.25);
      const fg = ctx.createRadialGradient(cx, cy, scale * 0.14, cx, cy, faintR);
      fg.addColorStop(0, "rgba(180, 60, 40, 0)");
      fg.addColorStop(0.75, `rgba(217, 70, 50, ${0.14 * (1 - p * 0.4)})`);
      fg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(cx, cy, faintR, 0, Math.PI * 2);
      ctx.fill();

      // Infalling dark-amber matter streams onto growing compact remnant
      if (st.showParticles) {
        EJECTA_POOL.slice(0, 110).forEach((ej) => {
          const rStart = 0.95;
          const tIn = (p * 0.85 + ej.delay * 2.2) % 1;
          const rCur = Math.max(0.10, rStart * (1 - tIn));
          const pr = project3D(ej.dx * rCur, ej.dy * rCur, ej.dz * rCur, st.camYaw, st.camPitch, st.camZoom, cx, cy, scale);
          ctx.fillStyle = `rgba(251, 146, 60, ${0.25 + (1 - rCur) * 0.65})`;
          ctx.beginPath();
          ctx.arc(pr.sx, pr.sy, ej.size * 0.9, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      // Stalled shock shrinking inward
      const stalledR = scale * Math.max(0.14, 0.36 - p * 0.22);
      ctx.strokeStyle = `rgba(251, 113, 133, ${0.65 * (1 - p * 0.65)})`;
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, stalledR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Collapsing into dark black hole center
      const bhR = scale * (0.10 + p * 0.08);
      ctx.fillStyle = "#000000";
      ctx.strokeStyle = p > 0.55 ? "#fbbf24" : "#fb7185";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, bhR, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      if (st.showAnnotations) {
        drawCallout(ctx, cx, cy, cx + scale * 0.68, cy - scale * 0.44, "Direct Black Hole Collapse", "STALLED SHOCK FAILS · NO BRIGHT SUPERNOVA REQUIRED", "#fb7185", "left");
        drawCallout(ctx, cx - faintR * 0.65, cy + faintR * 0.28, cx - scale * 0.80, cy + scale * 0.52, "Faint Outer Transient", "SIMILAR TO CANDIDATE N6946-BH1", "#fdba74", "right");
      }
      return;
    }

    // Scenario C: Fallback Supernova -> Black Hole (Escaping ε > 0 vs Returning Bound ε < 0)
    if (st.showParticles) {
      EJECTA_POOL.forEach((ej) => {
        const t = Math.max(0, p - ej.delay * 0.7);
        let rNorm;
        if (!ej.bound) {
          // Unbound ε > 0: continues expanding outward
          rNorm = 0.14 + t * 0.98 * ej.vRatio;
        } else {
          // Gravitationally bound ε < 0: rises to ballistic peak, decelerates, falls back into BH!
          const apex = 0.26 + ej.vRatio * 0.42;
          const tPeak = 0.42 + ej.vRatio * 0.16;
          if (t <= tPeak) {
            const u = t / tPeak;
            rNorm = 0.14 + apex * (1 - (1 - u) * (1 - u));
          } else {
            const u = Math.min(1, (t - tPeak) / Math.max(0.15, 1.0 - tPeak));
            rNorm = Math.max(0.08, (0.14 + apex) * (1 - u * u));
          }
        }
        const pr = project3D(ej.dx * rNorm, ej.dy * rNorm, ej.dz * rNorm, st.camYaw, st.camPitch, st.camZoom, cx, cy, scale);
        ctx.fillStyle = ej.bound ? "rgba(251, 113, 133, 0.88)" : "rgba(52, 211, 153, 0.86)";
        ctx.beginPath();
        ctx.arc(pr.sx, pr.sy, ej.size * pr.persp, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Growing central remnant crossing into black hole
    const bhR = scale * (0.09 + p * 0.08);
    ctx.fillStyle = p > 0.55 ? "#000000" : "#bae6fd";
    ctx.strokeStyle = p > 0.55 ? "#fbbf24" : "#38bdf8";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, bhR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Explanatory ballistic legend (Section 13)
    ctx.save();
    ctx.font = '600 10px "SF Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.fillStyle = "#34d399";
    ctx.fillText("● ESCAPING EJECTA (ε = v²/2 − GM/r > 0)", cx - 135, cy + scale * 1.02);
    ctx.fillStyle = "#fb7185";
    ctx.fillText("● BOUND FALLBACK (ε < 0 → RETURNS TO BH)", cx + 145, cy + scale * 1.02);
    ctx.restore();
  }

  // STAGE 07: Formation of Event Horizon (Seamless Continuity to Ch. 06 WebGL BH!)
  function renderStage07(ctx, st, geo) {
    const { cx, cy, scale } = geo;
    const p = st.stageProgress;
    // Reference Schwarzschild radius drawn at consistent visual scale matching showcase3d shadowPx
    const rsPx = scale * 0.24;
    const remR = rsPx * Math.max(0.88, 2.5 - p * 1.65);

    // Contracting remnant glowing sphere fading out as compactness C = Rs/R -> 1
    if (p < 0.72) {
      const alpha = Math.max(0, 1 - p / 0.72);
      const rg = ctx.createRadialGradient(cx, cy, 0, cx, cy, remR);
      rg.addColorStop(0, `rgba(255, 240, 210, ${alpha * 0.92})`);
      rg.addColorStop(0.65, `rgba(251, 146, 60, ${alpha * 0.55})`);
      rg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.arc(cx, cy, remR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Reference Schwarzschild shells (1.0 Rs, 1.5 Rs, 2.598 Rs shadow, 3.0 Rs ISCO)
    const rings = [
      { mult: 1.0, col: "rgba(251, 191, 36, 0.85)", dash: [4, 4], lbl: "R_h = 1.0 Rₛ (Event Horizon — causal boundary)" },
      { mult: 1.5, col: "rgba(56, 189, 248, 0.65)", dash: [5, 5], lbl: "R_ph = 1.5 Rₛ (Photon Sphere)" },
      { mult: 2.598, col: "rgba(255, 255, 255, 0.36)", dash: [2, 5], lbl: "b_crit = 2.598 Rₛ (Apparent Shadow)" },
      { mult: 3.0, col: "rgba(52, 211, 153, 0.58)", dash: [8, 5], lbl: "R_ISCO = 3.0 Rₛ (Innermost Stable Orbit)" },
    ];

    ctx.save();
    rings.forEach((rg, idx) => {
      const rr = rsPx * rg.mult;
      ctx.strokeStyle = rg.col;
      ctx.setLineDash(rg.dash);
      ctx.lineWidth = idx === 0 ? 1.8 : 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, rr, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.setLineDash([]);
    ctx.restore();

    if (st.showAnnotations) {
      drawCallout(ctx, cx + rsPx * 0.72, cy - rsPx * 0.72, cx + scale * 0.82, cy - scale * 0.68, "Event Horizon (1.0 Rₛ)", "GLOBAL CAUSAL BOUNDARY (NOT A SOLID SURFACE)", "#fbbf24", "left");
      drawCallout(ctx, cx + rsPx * 1.5, cy, cx + scale * 0.82, cy - scale * 0.28, "Photon Sphere (1.5 Rₛ)", "UNSTABLE CIRCULAR NULL GEODESICS", "#7dd3fc", "left");
      drawCallout(ctx, cx - rsPx * 2.598 * 0.92, cy - rsPx * 2.598 * 0.15, cx - scale * 0.84, cy - scale * 0.14, "Apparent Shadow (2.598 Rₛ)", "LARGER THAN HORIZON DUE TO LENSING", "#ffffff", "right");
      drawCallout(ctx, cx - rsPx * 3.0 * 0.78, cy - rsPx * 3.0 * 0.62, cx - scale * 0.84, cy - scale * 0.56, "ISCO (3.0 Rₛ)", "SETTLED NON-ROTATING SCHWARZSCHILD MODEL", "#34d399", "right");
    }
  }

  // Clean 2D-Clipped Black Hole Renderer for Stage 08 Before/After (zero WebGL bleed-through!)
  function drawClippedBlackHole(ctx, cx, cy, rShadow, time, quietMode) {
    ctx.save();
    ctx.translate(cx, cy);

    if (quietMode) {
      // Quiet Black Hole: no accretion disk — pure dark shadow + subtle gravitational lensing halo
      const lens = ctx.createRadialGradient(0, 0, rShadow * 0.94, 0, 0, rShadow * 2.1);
      lens.addColorStop(0, "rgba(255, 255, 255, 0)");
      lens.addColorStop(0.10, "rgba(226, 232, 240, 0.34)");
      lens.addColorStop(0.24, "rgba(148, 163, 184, 0.14)");
      lens.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = lens;
      ctx.beginPath();
      ctx.arc(0, 0, rShadow * 2.1, 0, Math.PI * 2);
      ctx.fill();

      // Pitch-black shadow core
      ctx.fillStyle = "#000000";
      ctx.beginPath();
      ctx.arc(0, 0, rShadow, 0, Math.PI * 2);
      ctx.fill();

      // Subtle photon-ring Einstein shimmer
      ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(0, 0, rShadow * 1.03, 0, Math.PI * 2);
      ctx.stroke();

      ctx.restore();
      return;
    }

    ctx.rotate(-0.18);

    // 1. Soft outer relativistic glow
    const halo = ctx.createRadialGradient(0, 0, rShadow * 0.9, 0, 0, rShadow * 3.1);
    halo.addColorStop(0, "rgba(255, 214, 150, 0.45)");
    halo.addColorStop(0.38, "rgba(249, 115, 22, 0.18)");
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, rShadow * 3.1, 0, Math.PI * 2);
    ctx.fill();

    // 2. Gravitationally lensed far-side disk arcs (top & bottom over shadow)
    for (const sign of [-1, 1]) {
      ctx.save();
      ctx.scale(1.0, sign * 0.88);
      const arcG = ctx.createRadialGradient(-rShadow * 0.15, 0, rShadow * 0.95, 0, 0, rShadow * 1.68);
      arcG.addColorStop(0, "rgba(255, 248, 220, 0.88)");
      arcG.addColorStop(0.35, "rgba(251, 191, 36, 0.62)");
      arcG.addColorStop(0.75, "rgba(234, 88, 12, 0.24)");
      arcG.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = arcG;
      ctx.beginPath();
      ctx.arc(0, 0, rShadow * 1.68, Math.PI, 0, false);
      ctx.arc(0, 0, rShadow * 0.96, 0, Math.PI, true);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 3. Back half of tilted equatorial accretion disk
    ctx.save();
    ctx.beginPath();
    ctx.rect(-rShadow * 3.4, -rShadow * 1.6, rShadow * 6.8, rShadow * 1.6);
    ctx.clip();
    drawDiskEllipse(ctx, rShadow, time);
    ctx.restore();

    // 4. Pitch-black shadow core + crisp photon ring
    ctx.fillStyle = "#000000";
    ctx.beginPath();
    ctx.arc(0, 0, rShadow, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 243, 210, 0.92)";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, 0, rShadow * 1.02, 0, Math.PI * 2);
    ctx.stroke();

    // 5. Front half of tilted equatorial accretion disk crossing in front of shadow
    ctx.save();
    ctx.beginPath();
    ctx.rect(-rShadow * 3.4, 0, rShadow * 6.8, rShadow * 1.6);
    ctx.clip();
    drawDiskEllipse(ctx, rShadow, time);
    ctx.restore();

    ctx.restore();
  }

  function drawDiskEllipse(ctx, rShadow, time) {
    ctx.save();
    ctx.scale(1.0, 0.28);
    // Doppler-beamed gradient (brighter blue-white left approaching side, deeper orange-red right)
    const dg = ctx.createLinearGradient(-rShadow * 2.9, 0, rShadow * 2.9, 0);
    dg.addColorStop(0.0, "rgba(255, 244, 214, 0.0)");
    dg.addColorStop(0.18, "rgba(255, 244, 214, 0.96)");
    dg.addColorStop(0.38, "rgba(253, 224, 140, 0.92)");
    dg.addColorStop(0.62, "rgba(249, 115, 22, 0.72)");
    dg.addColorStop(0.84, "rgba(180, 50, 12, 0.42)");
    dg.addColorStop(1.0, "rgba(120, 24, 8, 0.0)");

    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.arc(0, 0, rShadow * 2.95, 0, Math.PI * 2);
    ctx.arc(0, 0, rShadow * 1.04, 0, Math.PI * 2, true);
    ctx.fill();

    // Subtle rotating plasma streaks
    ctx.strokeStyle = "rgba(255, 250, 230, 0.32)";
    ctx.lineWidth = 2.0;
    for (let i = 0; i < 4; i++) {
      const a0 = time * (0.65 + i * 0.14) + i * 1.55;
      const rad = rShadow * (1.32 + i * 0.36);
      ctx.beginPath();
      ctx.arc(0, 0, rad, a0, a0 + 1.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  // STAGE 08: Before vs. After Regional Environment & Quiet Black Hole
  function renderStage08(ctx, st, geo) {
    const { cx, cy, scale, w, h } = geo;
    const splitX = Math.max(56, Math.min(w - 56, w * st.splitPos));

    // Exact Blaauw (1961) mass-loss orbit math
    const mInit = st.aftermathInitialMassSolar * GP.M_SUN;
    const mFinal = st.aftermathFinalMassSolar * GP.M_SUN;
    const rOrbitM = 5.0 * GP.AU_M;
    const orbRes = GP.massLossOrbit(mInit, Math.min(mInit, mFinal), rOrbitM);

    const orbitPx = scale * 0.78;
    const angle = st.simTime * 0.52;

    // ---- LEFT CLIP: BEFORE COLLAPSE ----
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, splitX, h);
    ctx.clip();

    // Subtle cool blue starlight glow
    const amb = ctx.createRadialGradient(cx, cy, scale * 0.18, cx, cy, scale * 1.55);
    amb.addColorStop(0, "rgba(96, 165, 250, 0.22)");
    amb.addColorStop(0.55, "rgba(30, 64, 175, 0.08)");
    amb.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = amb;
    ctx.fillRect(0, 0, splitX, h);

    // Circular orbit before collapse
    ctx.strokeStyle = "rgba(125, 211, 252, 0.65)";
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(cx, cy, orbitPx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Orbiting companion body (BEFORE)
    const bx = cx + Math.cos(angle) * orbitPx;
    const by = cy + Math.sin(angle) * orbitPx;
    ctx.fillStyle = "#38bdf8";
    ctx.beginPath();
    ctx.arc(bx, by, 5.5, 0, Math.PI * 2);
    ctx.fill();

    // Luminous massive progenitor star
    drawMassiveStarSphere(ctx, cx, cy, scale * 0.34, st.simTime, {
      cutaway: false,
      yaw: st.camYaw,
      showProminences: true,
    });

    // Clean BEFORE pill (bottom-left above slider/dock — zero collision with header or inspector)
    const badgeY = h - 208;
    const leftBadgeW = 196;
    const lx = Math.max(18, Math.min(24, splitX - leftBadgeW - 14));
    ctx.fillStyle = "rgba(8, 12, 22, 0.84)";
    ctx.fillRect(lx, badgeY, leftBadgeW, 42);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.50)";
    ctx.strokeRect(lx, badgeY, leftBadgeW, 42);
    ctx.fillStyle = "#7dd3fc";
    ctx.font = '700 10.5px "SF Mono", ui-monospace, monospace';
    ctx.textAlign = "left";
    ctx.fillText("BEFORE COLLAPSE", lx + 10, badgeY + 17);
    ctx.fillStyle = "rgba(255,255,255,0.78)";
    ctx.font = '500 10px "SF Mono", ui-monospace, monospace';
    ctx.fillText(`${st.aftermathInitialMassSolar.toFixed(0)} M☉ Star · Circular Orbit`, lx + 10, badgeY + 32);
    ctx.restore();

    // ---- RIGHT CLIP: AFTER COLLAPSE ----
    ctx.save();
    ctx.beginPath();
    ctx.rect(splitX, 0, w - splitX, h);
    ctx.clip();

    // Subtle dark obsidian veil so AFTER side reads crisply distinct from BEFORE
    ctx.fillStyle = "rgba(2, 3, 7, 0.32)";
    ctx.fillRect(splitX, 0, w - splitX, h);

    // Expanding supernova remnant debris shell (when star exploded and lost mass)
    const massLost = orbRes.massLossFraction > 0.02 && st.scenario !== "failed_bh";
    if (massLost && st.showParticles) {
      const rr = scale * 1.02;
      const sg = ctx.createRadialGradient(cx, cy, rr * 0.74, cx, cy, rr * 1.16);
      sg.addColorStop(0, "rgba(0,0,0,0)");
      sg.addColorStop(0.55, "rgba(251, 146, 60, 0.20)");
      sg.addColorStop(0.84, "rgba(56, 189, 248, 0.16)");
      sg.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.arc(cx, cy, rr * 1.16, 0, Math.PI * 2);
      ctx.fill();
    }

    // Modified orbit after mass loss (bound ellipse or hyperbolic escape!)
    ctx.strokeStyle = orbRes.bound ? "#fbbf24" : "#fb7185";
    ctx.lineWidth = 1.9;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    if (orbRes.bound && orbRes.semiMajorAxisAfter_m) {
      const aRatio = orbRes.semiMajorAxisAfter_m / rOrbitM;
      const e = Math.min(0.82, orbRes.eccentricity);
      const aPx = orbitPx * Math.min(1.52, aRatio);
      const bPx = aPx * Math.sqrt(Math.max(0.1, 1 - e * e));
      const cFocus = aPx * e;
      ctx.ellipse(cx - cFocus, cy, aPx, bPx, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      const ex = (cx - cFocus) + Math.cos(angle * 0.72) * aPx;
      const ey = cy + Math.sin(angle * 0.72) * bPx;
      ctx.fillStyle = "#fbbf24";
      ctx.beginPath();
      ctx.arc(ex, ey, 5.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.moveTo(cx + orbitPx, cy);
      ctx.quadraticCurveTo(cx + orbitPx * 1.05, cy - orbitPx * 0.85, cx + orbitPx * 1.75, cy - orbitPx * 1.25);
      ctx.stroke();
      ctx.setLineDash([]);
      const u = (st.simTime * 0.25) % 1;
      const hx = cx + orbitPx * (1 + u * 0.72);
      const hy = cy - orbitPx * (u * 1.18);
      ctx.fillStyle = "#fb7185";
      ctx.beginPath();
      ctx.arc(hx, hy, 5.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp 2D-clipped remnant right at (cx, cy) — zero bleed across splitX!
    if (st.scenario === "supernova_ns") {
      const nsG = ctx.createRadialGradient(cx, cy, 0, cx, cy, 26);
      nsG.addColorStop(0, "#ffffff");
      nsG.addColorStop(0.42, "#38bdf8");
      nsG.addColorStop(1, "rgba(56, 189, 248, 0)");
      ctx.fillStyle = nsG;
      ctx.beginPath();
      ctx.arc(cx, cy, 26, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawClippedBlackHole(ctx, cx, cy, scale * 0.21, st.simTime, st.quietBlackHole);
    }

    // Clean AFTER pill (bottom-right above slider/dock — always below inspector & zero overlap!)
    const rightBadgeW = 216;
    const rx = Math.max(splitX + 14, w - 24 - rightBadgeW);
    const badgeY2 = h - 208;
    if (rx + 60 < w) {
      ctx.fillStyle = "rgba(8, 12, 22, 0.84)";
      ctx.fillRect(rx, badgeY2, rightBadgeW, 42);
      ctx.strokeStyle = st.quietBlackHole ? "rgba(255,255,255,0.38)" : "rgba(251, 191, 36, 0.54)";
      ctx.strokeRect(rx, badgeY2, rightBadgeW, 42);
      ctx.fillStyle = st.quietBlackHole ? "#ffffff" : "#fbbf24";
      ctx.font = '700 10.5px "SF Mono", ui-monospace, monospace';
      ctx.textAlign = "left";
      const afterTitle = st.scenario === "supernova_ns"
        ? "AFTER · NEUTRON STAR"
        : st.quietBlackHole
          ? "AFTER · QUIET BLACK HOLE"
          : "AFTER · BLACK HOLE";
      ctx.fillText(afterTitle, rx + 10, badgeY2 + 17);
      ctx.fillStyle = "rgba(255,255,255,0.78)";
      ctx.font = '500 10px "SF Mono", ui-monospace, monospace';
      const orbTag = orbRes.bound ? `e = ${orbRes.eccentricity.toFixed(2)} (Bound)` : "Unbound Escape!";
      ctx.fillText(`${st.aftermathFinalMassSolar.toFixed(1)} M☉ · ${orbTag}`, rx + 10, badgeY2 + 32);
    }
    ctx.restore();

    // Vertical Draggable Split Handle Line
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.78)";
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(splitX, 152);
    ctx.lineTo(splitX, h - 154);
    ctx.stroke();

    ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
    ctx.shadowBlur = 10;
    ctx.fillStyle = "#0b0d14";
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(splitX, cy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffffff";
    ctx.font = '700 12px "SF Mono", ui-monospace, monospace';
    ctx.textAlign = "center";
    ctx.fillText("↔", splitX, cy + 4);
    ctx.restore();
  }

  // =========================================================================
  // MAIN RENDER DISPATCH & WEBGL TARGET HANDOFF
  // =========================================================================
  function renderGenesisScene(canvas, st) {
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(320, Math.round(rect.width || window.innerWidth));
    const h = Math.max(240, Math.round(rect.height || window.innerHeight));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = canvas.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    // Full-bleed centered canvas (no right-side inspector box)
    const cx = w * 0.50;
    const cy = h * 0.50;
    const scale = Math.min(w * 0.34, h * 0.31, 235) * st.camZoom;
    const geo = { w, h, cx, cy, scale };

    const idx = st.stageIndex;
    if (idx === 0) renderStage01(ctx, st, geo);
    else if (idx === 1) renderStage02(ctx, st, geo);
    else if (idx === 2) renderStage03(ctx, st, geo);
    else if (idx === 3) renderStage04(ctx, st, geo);
    else if (idx === 4) renderStage05(ctx, st, geo);
    else if (idx === 5) renderStage06(ctx, st, geo);
    else if (idx === 6) renderStage07(ctx, st, geo);
    else if (idx === 7) renderStage08(ctx, st, geo);
  }

  /**
   * Computes seamless 3D WebGL targets for Chapter 06's existing `schwarzschild3d.js`
   * background engine so Genesis keeps the real cosmic Milky Way starfield throughout
   * AND hands off smoothly to the real ray-marched Schwarzschild Black Hole in Stages 07 & 08!
   */
  function computeWebGLTargets(st, width, height, time) {
    const cx = width * 0.50;
    const cy = height * 0.50;
    const scale = Math.min(width * 0.34, height * 0.31, 235) * st.camZoom;

    // Stage 07: Gradually reveal the real Ch. 06 ray-marched Schwarzschild black hole as core crosses R_s!
    if (st.stageIndex === 6) {
      const bhAlpha = Math.max(0.0, Math.min(1.0, (st.stageProgress - 0.18) / 0.55));
      return {
        earth: null,
        bh: {
          cx,
          cy,
          shadowPx: scale * 0.24 * 2.598 * 0.52,
          alpha: bhAlpha,
          pitch: 0.18 + st.camPitch * 0.5,
          yaw: st.camYaw + Math.sin(time * 0.14) * 0.08,
          tiltZ: -0.18,
          showDisk: st.showStage7Disk && !st.quietBlackHole,
          showJets: false,
          flares: st.showStage7Disk ? 0.35 : 0.0,
          ehtMode: false,
          centaurus: false,
        },
        bh2: null,
      };
    }

    // Stage 08: Keep WebGL BH hidden so the 2D Before/After split clips BOTH halves cleanly with zero bleed-through!
    // Stages 01–06 & 08: Pure deep-space Milky Way WebGL sky backdrop (BH hidden)
    return {
      earth: null,
      bh: {
        cx: width * 0.5,
        cy: height * 0.5,
        shadowPx: 18,
        alpha: 0.0,
        pitch: 0.14,
        yaw: st.camYaw * 0.25,
        tiltZ: 0,
        showDisk: false,
        showJets: false,
        flares: 0,
        ehtMode: false,
        centaurus: false,
      },
      bh2: null,
    };
  }

  window.GenesisRenderer = Object.freeze({
    renderGenesisScene,
    computeWebGLTargets,
  });
})();
