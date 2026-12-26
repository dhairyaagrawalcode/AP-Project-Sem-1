/**
 * EVENT HORIZON — Ultra-Detail Real-Time 3D Procedural WebGL HDR Cosmic Engine (Stages 01–06)
 * 100% Procedural WebGL GLSL + 4-Pass HDR Optical Bloom (ZERO static PNGs, ZERO Three.js, 100% offline).
 *
 * Powers EVERY chapter with maximum visual detail:
 *  1. Real-Time 3D Ray-Marched Schwarzschild Black Hole — blue-noise dithered volumetric sheared
 *     3-octave magnetized accretion disk, physically grounded relativistic Doppler beaming &
 *     blue/red spectral shift (Luminet 1979; NASA GSFC 2019), multi-order photon ring,
 *     filamentary Centaurus A bipolar jets, JWST 2025 Sgr A* flares & EHT M87* VLBI mode.
 *  2. Real-Time 3D Ray-Traced Planet Earth — dual-texture ridged multifractal continents,
 *     3-tap normal-mapped mountain relief, bathymetric trenches & turquoise coral shelves,
 *     Coriolis weather bands + swirling cyclone vortices with cast shadows, Worley cellular
 *     night-side metropolitan hubs & highway webs, shimmering emerald/violet polar auroras,
 *     and dual-layer Rayleigh + Mie atmospheric scattering.
 *  3. Deep-Space 4-Layer Starfield & Sculpted Milky Way — dense galactic star-dust, dark
 *     molecular dust rifts, H-II crimson/sapphire nebulae, and bright blackbody hero stars
 *     with delicate 4-point optical diffraction spikes gravitationally lensed around the horizon.
 *  4. Multi-Pass HDR Optical Bloom — full-resolution linear HDR radiance buffer + multi-radius
 *     separable Gaussian bloom + ACES filmic tone mapping for genuine optical glow.
 */

(() => {
  "use strict";

  const VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  // =========================================================================
  // PASS 1: Ultra-Detail 3D Cosmic Scene Shader (Outputs 4.0x Encoded Linear HDR)
  // =========================================================================
  const SCENE_FRAG_SRC = `
    precision highp float;

    varying vec2 vUv;

    uniform vec2  uResolution;
    uniform float uTime;
    uniform float uRs;
    uniform float uDirectOutput; // 0.0 = HDR FBO encode, 1.0 = direct ACES fallback

    // Interactive Stage 6 camera (also used for Stage 01-05 sky backdrop)
    uniform float uInteractiveMode;
    uniform vec3  uCamPos;
    uniform vec3  uCamRight;
    uniform vec3  uCamUp;
    uniform vec3  uCamForward;
    uniform float uTanHalfFov;

    // Warp / chapter transition flow + subtle parallax
    uniform float uWarp;
    uniform vec2  uParallax;

    // Primary Black Hole parameters (shared across Stage 1-6)
    uniform vec2  uBhCenter;
    uniform float uBhDist;
    uniform float uBhAlpha;
    uniform float uBhPitch;
    uniform float uBhYaw;
    uniform float uShowDisk;
    uniform float uShowJets;
    uniform float uShowFlares;
    uniform float uShowGalaxy;
    uniform float uCentaurusMode;
    uniform float uEhtMode;
    uniform float uStepScale;
    uniform mat3  uInvDiskRot;
    uniform mat3  uDiskRot;

    // Secondary Analytic EHT Black Hole (Stage 2 Lane 3 — 1 Rs Event Horizon)
    uniform vec2  uBh2Center;
    uniform float uBh2Radius;
    uniform float uBh2Alpha;

    // Real-Time 3D Ray-Traced Planet Earth (Stages 1-4)
    uniform vec2  uEarthCenter;
    uniform float uEarthRadius;
    uniform float uEarthAlpha;
    uniform float uEarthRot;
    uniform float uEarthTilt;
    uniform float uEarthCrush;

    // Pre-computed per-frame orbiting JWST magnetic flare positions (x, y, z, pulse)
    // Eliminates ~300 trig/pow calls per pixel inside the ray-march loop!
    uniform vec4  uFlare0;
    uniform vec4  uFlare1;
    uniform vec4  uFlare2;

    uniform sampler2D uNoiseTex;   // R: coarse FBM, G: mid FBM, B: fine FBM, A: warp FBM
    uniform sampler2D uDetailTex;  // R: ridged FBM, G: micro-ridged, B: cellular city-web, A: blue-noise dither

    float sq(float x) { return x * x; }

    float hash13(vec3 p3) {
      p3 = fract(p3 * 0.1031);
      p3 += dot(p3, p3.zyx + 31.32);
      return fract((p3.x + p3.y) * p3.z);
    }

    // Seamless triplanar noise on a unit 3D sphere (zero pole pinching, zero seam!)
    vec4 sampleSphereTex(sampler2D tex, vec3 p, float scale) {
      vec3 w = abs(p);
      w = w * w * w * w;
      w /= max(w.x + w.y + w.z, 1e-4);
      vec4 nx = texture2D(tex, p.yz * scale + 0.5);
      vec4 ny = texture2D(tex, p.xz * scale + 0.5);
      vec4 nz = texture2D(tex, p.xy * scale + 0.5);
      return nx * w.x + ny * w.y + nz * w.z;
    }

    vec4 sampleSphereNoise(vec3 p, float scale) {
      return sampleSphereTex(uNoiseTex, p, scale);
    }

    vec4 sampleSphereDetail(vec3 p, float scale) {
      return sampleSphereTex(uDetailTex, p, scale);
    }

    // -----------------------------------------------------------------------
    // 100% Procedural Deep-Space Milky Way + Dark Dust Rifts + 4-Layer Starfield
    // -----------------------------------------------------------------------
    vec3 sampleStarfield(vec3 dir) {
      vec3 d = normalize(dir);
      float phi = atan(d.z, d.x) * 0.15915494 + 0.5;
      float lat = asin(clamp(d.y, -1.0, 1.0)) * 0.31830988 + 0.5;
      vec3 bg = vec3(0.0010, 0.0014, 0.0032);

      float gPlane = d.y * 0.89 + d.x * 0.37 - d.z * 0.25;
      float band = exp(-sq(gPlane * 4.5));
      float wideBand = exp(-sq(gPlane * 1.75));

      if (uShowGalaxy > 0.5) {
        vec4 nA = texture2D(uNoiseTex, vec2(phi * 2.0, lat * 2.0));
        vec4 nB = texture2D(uNoiseTex, vec2(phi * 5.0 + (nA.a - 0.5) * 0.28, lat * 4.5 + (nA.r - 0.5) * 0.28));
        vec4 dA = texture2D(uDetailTex, vec2(phi * 4.0 + (nA.a - 0.5) * 0.20, lat * 3.5 + (nB.g - 0.5) * 0.20));
        vec4 dB = texture2D(uDetailTex, vec2(phi * 9.0, lat * 8.0 + (nA.r - 0.5) * 0.15));

        float dustGlow = smoothstep(0.20, 0.86, nA.r * 0.45 + nB.g * 0.35 + dA.r * 0.20);
        // High-contrast dark silhouetted molecular dust lane cutting across galactic equator
        float riftNoise = dA.r * 0.52 + dB.g * 0.32 + nB.r * 0.16;
        float darkRift = 1.0 - smoothstep(0.46, 0.82, riftNoise) * exp(-sq(gPlane * 9.2)) * 0.86;
        float coreSpot = exp(-sq((phi - 0.52) * 4.6) - sq(gPlane * 6.0));
        float h2Raw = smoothstep(0.56, 0.90, dA.r * 0.6 + nB.b * 0.4);
        float h2Knots = h2Raw * h2Raw * band;

        vec3 crimsonNeb = vec3(0.48, 0.07, 0.12) * band * dustGlow * (0.45 + 0.75 * h2Knots);
        vec3 deepRose   = vec3(0.12, 0.03, 0.06) * wideBand * nA.g;
        vec3 goldCore   = vec3(0.88, 0.48, 0.20) * coreSpot * (0.55 + 0.72 * dA.r);
        vec3 tealNeb    = vec3(0.05, 0.14, 0.28) * wideBand * smoothstep(0.42, 0.84, dB.g * nA.b) * 0.65;
        vec3 coolEdge   = vec3(0.018, 0.042, 0.105) * (1.0 - band) * nA.b * 0.48;

        bg += ((crimsonNeb + deepRose + goldCore + tealNeb) * 0.46) * darkRift + coolEdge;
      }

      // 4-Layer Deep Starfield (Milky Way Star-Dust + Deep + Mid + Hero Stars with 4-pt Spikes)
      float warpMag = abs(uWarp);
      for (int layer = 0; layer < 4; layer++) {
        float scale = (layer == 0) ? 330.0 : ((layer == 1) ? 196.0 : ((layer == 2) ? 104.0 : 48.0));
        vec3 p = d * scale;
        vec3 cell = floor(p);
        vec3 f = fract(p) - 0.5;
        float rnd = hash13(cell + float(layer) * 47.3);

        // Layer 0 concentrates faint star-dust heavily inside the Milky Way plane
        float thresh = (layer == 0)
          ? mix(0.968, 0.915, band * uShowGalaxy)
          : ((layer == 1) ? 0.958 : ((layer == 2) ? 0.968 : 0.986));

        if (rnd > thresh) {
          vec3 offset = (vec3(
            hash13(cell + 1.13 + float(layer) * 3.1),
            hash13(cell + 2.37 + float(layer) * 5.7),
            hash13(cell + 3.71 + float(layer) * 7.3)
          ) - 0.5) * 0.58;
          vec3 diff = f - offset;
          diff.x /= (1.0 + warpMag * (layer == 3 ? 3.8 : (layer == 2 ? 2.8 : 1.9)));
          float dist = length(diff);
          float radius = (layer == 0) ? 0.115 : ((layer == 1) ? 0.100 : ((layer == 2) ? 0.115 : 0.155));
          float normMag = (rnd - thresh) / (1.0 - thresh);
          float twinkle = 0.84 + 0.16 * sin(uTime * (1.4 + rnd * 3.2) + rnd * 62.0);
          float core = smoothstep(radius, 0.0, dist);
          float normPow = normMag * sqrt(normMag);
          float bright = core * core * normPow * twinkle;

          // Delicate 4-point optical diffraction micro-spikes on the brightest hero stars (layer 3)
          float spikes = 0.0;
          if (layer == 3 && normMag > 0.45) {
            vec3 ax1 = normalize(cross(abs(d.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), d));
            vec3 ax2 = cross(d, ax1);
            float sx = abs(dot(diff, ax1));
            float sy = abs(dot(diff, ax2));
            float spikeH = exp(-sy * 78.0) * exp(-sx * 11.5);
            float spikeV = exp(-sx * 78.0) * exp(-sy * 11.5);
            spikes = (spikeH + spikeV) * normPow * 0.42;
          }

          // Authentic blackbody O/B/A/F/G/K/M star colors
          float cSeed = hash13(cell + 9.41 + float(layer) * 11.0);
          vec3 tint = mix(vec3(1.00, 0.54, 0.32), vec3(1.00, 0.84, 0.62), smoothstep(0.0, 0.35, cSeed));
          tint = mix(tint, vec3(0.98, 0.98, 1.00), smoothstep(0.35, 0.65, cSeed));
          tint = mix(tint, vec3(0.62, 0.82, 1.00), smoothstep(0.65, 1.00, cSeed));

          float gain = (layer == 0) ? 0.72 : ((layer == 1) ? 1.15 : ((layer == 2) ? 2.15 : 3.45));
          bg += tint * (bright + spikes) * gain * (1.0 + warpMag * 0.55);
        }
      }
      return bg;
    }

    // -----------------------------------------------------------------------
    // Seamless Multi-Scale Earth Elevation Helper (Used for Biomes & 3-Tap Normal Map)
    // -----------------------------------------------------------------------
    float evalEarthElev(vec3 P, out vec4 outBase, out vec4 outDetail, out vec4 outRidged) {
      vec4 nWarp = sampleSphereNoise(P, 0.34);
      vec3 pWarp = normalize(P + (nWarp.rgb - 0.5) * 0.34);
      outBase   = sampleSphereNoise(pWarp, 0.42);
      outDetail = sampleSphereNoise(normalize(pWarp + vec3(0.19, -0.15, 0.29)), 1.55);
      outRidged = sampleSphereDetail(pWarp, 0.92);
      vec4 microR = sampleSphereDetail(P, 2.85);

      // Combine broad tectonic plates + detailed coastal bays + sharp ridged mountain spines
      float macro = outBase.r * 0.52 + outDetail.g * 0.24 + outDetail.b * 0.10;
      float ridgeBelt = outRidged.r * smoothstep(0.46, 0.76, outBase.r) * 0.24;
      float coastMicro = (microR.g - 0.5) * 0.085;
      return macro + ridgeBelt + coastMicro;
    }

    // -----------------------------------------------------------------------
    // Ultra-Detailed Real-Time 3D Ray-Traced Planet Earth
    // Ridged normal-mapped mountain chains, bathymetry, swirling cyclone storms +
    // shadows, Worley cellular city hubs/highways, polar auroras & Rayleigh+Mie halo
    // -----------------------------------------------------------------------
    vec4 renderPlanetEarth(vec2 uv, float aspect) {
      if (uEarthAlpha < 0.005 || uEarthRadius < 0.004) return vec4(0.0);

      vec2 ep = (uv - uEarthCenter) * vec2(aspect, 1.0) / uEarthRadius;
      float r2 = dot(ep, ep);
      if (r2 > 2.65) return vec4(0.0);

      vec3 sunDir = normalize(vec3(-0.66 + uParallax.x * 0.14, 0.34 - uParallax.y * 0.10, 0.66));
      float rLen = sqrt(r2);

      // Dual-layer Rayleigh + Mie outer atmospheric halo
      float hOut = max(0.0, rLen - 0.988);
      vec3 limbDir = normalize(vec3(ep, 0.16));
      float limbSun = smoothstep(-0.36, 0.80, dot(limbDir, sunDir));
      float rayleighOut = exp(-hOut * 7.8) * (0.14 + 0.82 * limbSun);
      float mieOut = exp(-hOut * 24.0) * (0.28 + 0.88 * limbSun);
      vec3 haloCol = mix(vec3(0.08, 0.34, 0.88), vec3(0.42, 0.82, 1.00), limbSun) * rayleighOut * 0.82
                   + vec3(0.68, 0.90, 1.00) * mieOut * 0.62;

      if (r2 >= 1.0) {
        return vec4(haloCol * uEarthAlpha, clamp((rayleighOut * 0.55 + mieOut * 0.35) * uEarthAlpha, 0.0, 1.0));
      }

      float z = sqrt(max(0.0, 1.0 - r2));
      vec3 N = vec3(ep.x, ep.y, z);

      // Axial tilt (23.4 deg) + interactive inspection tilt + planetary spin
      float tiltZ = -0.32;
      float cz = cos(tiltZ), sz = sin(tiltZ);
      vec3 nTilt = vec3(N.x * cz - N.y * sz, N.x * sz + N.y * cz, N.z);
      float tiltX = 0.16 + uEarthTilt + uParallax.y * 0.08;
      float cx = cos(tiltX), sx = sin(tiltX);
      nTilt = vec3(nTilt.x, nTilt.y * cx - nTilt.z * sx, nTilt.y * sx + nTilt.z * cx);

      float rot = uEarthRot + uParallax.x * 0.22;
      float cr = cos(rot), sr = sin(rot);
      vec3 P = normalize(vec3(nTilt.x * cr + nTilt.z * sr, nTilt.y, -nTilt.x * sr + nTilt.z * cr));

      // Evaluate multi-scale elevation once; only run 2 extra slope taps on land/coastlines (saves ~55% texture fetches on oceans!)
      vec4 nBase, nDetail, nRidged;
      float elev = evalEarthElev(P, nBase, nDetail, nRidged);

      float seaLevel = 0.505;
      float landMask = smoothstep(seaLevel - 0.0045, seaLevel + 0.0075, elev);
      float oceanMask = 1.0 - landMask;
      float coastal = smoothstep(seaLevel - 0.068, seaLevel, elev) * oceanMask;
      float deepTrench = smoothstep(0.32, 0.18, elev) * oceanMask;

      float lat = abs(P.y);
      vec4 nMicroDet = sampleSphereDetail(P, 3.4);
      float iceEdge = 0.77 + (nDetail.r - 0.5) * 0.11 + (nMicroDet.g - 0.5) * 0.05;
      float iceMask = smoothstep(iceEdge - 0.035, iceEdge + 0.035, lat);

      // Bathymetric oceans (abyssal trenches -> deep sapphire -> vibrant turquoise shelves)
      vec3 trenchCol = vec3(0.005, 0.022, 0.095);
      vec3 deepOcean = vec3(0.010, 0.052, 0.182);
      vec3 midOcean  = vec3(0.020, 0.128, 0.315);
      vec3 shelfCol  = vec3(0.045, 0.420, 0.560);
      vec3 oceanCol  = mix(deepOcean, midOcean, smoothstep(0.26, 0.46, elev));
      oceanCol = mix(oceanCol, trenchCol, deepTrench * 0.75);
      oceanCol = mix(oceanCol, shelfCol, pow(coastal, 1.45) * 0.92);

      // Rich terrestrial biomes with crisp alpine ridge contrasts
      float aridBelt = exp(-sq((lat - 0.30) / 0.16)) * smoothstep(0.30, 0.70, nBase.g * 0.62 + nDetail.r * 0.38);
      float mountain = smoothstep(0.58, 0.76, elev);
      float alpineRidge = smoothstep(0.52, 0.85, nRidged.r) * mountain;
      float snowPeak = smoothstep(0.69, 0.81, elev + lat * 0.13 + alpineRidge * 0.08);

      vec3 jungleCol  = mix(vec3(0.028, 0.145, 0.058), vec3(0.095, 0.245, 0.082), nDetail.b);
      vec3 savannaCol = vec3(0.24, 0.28, 0.12);
      vec3 desertCol  = mix(vec3(0.62, 0.47, 0.29), vec3(0.48, 0.29, 0.17), nMicroDet.g);
      vec3 graniteCol = mix(vec3(0.24, 0.22, 0.20), vec3(0.36, 0.33, 0.30), alpineRidge);
      vec3 snowCol    = vec3(0.92, 0.95, 0.99);

      vec3 landCol = mix(jungleCol, savannaCol, smoothstep(0.22, 0.52, lat) * 0.55);
      landCol = mix(landCol, desertCol, aridBelt);
      landCol = mix(landCol, graniteCol, mountain * 0.82);
      landCol = mix(landCol, snowCol, snowPeak * 0.92);

      vec3 surfCol = mix(oceanCol, landCol, landMask);
      surfCol = mix(surfCol, vec3(0.88, 0.94, 0.99), iceMask * 0.96);

      // True 3-tap finite-difference terrain normal mapping ONLY on land/coastal pixels (ocean stays smooth & fast!)
      vec3 Nsurf = N;
      if (landMask > 0.015) {
        vec3 tU = normalize(cross(vec3(0.0, 1.0, 0.001), P));
        vec3 tV = cross(P, tU);
        float eps = 0.0048;
        vec4 d1, d2, d3;
        float elevU = evalEarthElev(normalize(P + tU * eps), d1, d2, d3);
        float elevV = evalEarthElev(normalize(P + tV * eps), d1, d2, d3);
        float slopeScale = 4.8 * landMask * (0.45 + 1.35 * mountain);
        vec3 pPerturb = -tU * ((elevU - elev) * slopeScale) - tV * ((elevV - elev) * slopeScale);
        vec3 nUnrot = vec3(pPerturb.x * cr - pPerturb.z * sr, pPerturb.y, pPerturb.x * sr + pPerturb.z * cr);
        vec3 nUnx = vec3(nUnrot.x, nUnrot.y * cx + nUnrot.z * sx, -nUnrot.y * sx + nUnrot.z * cx);
        vec3 nViewPerturb = vec3(nUnx.x * cz + nUnx.y * sz, -nUnx.x * sz + nUnx.y * cz, nUnx.z);
        Nsurf = normalize(N + nViewPerturb * 0.52);
      }

      // Multi-Layer Drifting Coriolis Cloud Deck + 2 Swirling Cyclone Vortices + Wispy Cirrus
      float cRot = rot * 1.16 + 0.65;
      float ccr = cos(cRot), csr = sin(cRot);
      vec3 pCloud = normalize(vec3(nTilt.x * ccr + nTilt.z * csr, nTilt.y, -nTilt.x * csr + nTilt.z * ccr));
      float coriolis = sin(pCloud.y * 5.6) * 0.28;
      vec3 pSwirl = normalize(vec3(pCloud.x + coriolis * pCloud.z, pCloud.y, pCloud.z - coriolis * pCloud.x));

      // Localized cyclone vortex #1 (northern hemisphere) & #2 (southern hemisphere)
      vec3 cyc1 = normalize(vec3(0.45, 0.42, 0.78));
      vec3 cyc2 = normalize(vec3(-0.62, -0.36, -0.69));
      float dC1 = length(pSwirl - cyc1);
      if (dC1 < 0.42) {
        float twist = exp(-dC1 * 5.5) * 2.4;
        vec3 rel = pSwirl - cyc1;
        vec3 ct1 = normalize(cross(cyc1, vec3(0.0, 1.0, 0.0)));
        vec3 ct2 = cross(cyc1, ct1);
        float rx = dot(rel, ct1), ry = dot(rel, ct2);
        float cs = cos(twist), sn = sin(twist);
        pSwirl = normalize(cyc1 + ct1 * (rx * cs - ry * sn) + ct2 * (rx * sn + ry * cs));
      }
      float dC2 = length(pSwirl - cyc2);
      if (dC2 < 0.38) {
        float twist = -exp(-dC2 * 5.8) * 2.2;
        vec3 rel = pSwirl - cyc2;
        vec3 ct1 = normalize(cross(cyc2, vec3(0.0, 1.0, 0.0)));
        vec3 ct2 = cross(cyc2, ct1);
        float rx = dot(rel, ct1), ry = dot(rel, ct2);
        float cs = cos(twist), sn = sin(twist);
        pSwirl = normalize(cyc2 + ct1 * (rx * cs - ry * sn) + ct2 * (rx * sn + ry * cs));
      }

      vec4 cN1 = sampleSphereNoise(pSwirl, 0.56);
      vec3 pCloudWarp = normalize(pSwirl + (cN1.rgb - 0.5) * 0.38);
      vec4 cN2 = sampleSphereNoise(pCloudWarp, 1.72);
      vec4 cWisps = sampleSphereDetail(pCloudWarp, 2.25);
      float cloudRaw = cN1.g * 0.44 + cN2.r * 0.34 + cWisps.r * 0.22;
      float clouds = smoothstep(0.46, 0.78, cloudRaw) * 0.94;

      // Crisp cast cloud shadow offset opposite sun direction
      vec4 cSh1 = sampleSphereNoise(normalize(pSwirl - vec3(0.022, -0.011, 0.010)), 0.56);
      vec4 cSh2 = sampleSphereDetail(normalize(pCloudWarp - vec3(0.018, -0.009, 0.008)), 2.25);
      float cloudShadow = 1.0 - smoothstep(0.48, 0.78, cSh1.g * 0.65 + cSh2.r * 0.35) * 0.34;

      // Physically-inspired day/night illumination + crisp sunset terminator
      float NdotL = dot(Nsurf, sunDir);
      float NdotLBase = dot(N, sunDir);
      float dayLight = smoothstep(-0.10, 0.22, NdotL);
      float diffuse = max(0.0, NdotL) * 1.18 + smoothstep(-0.12, 0.35, NdotL) * 0.10;
      float terminator = exp(-sq((NdotLBase - 0.008) / 0.115));

      // Sunlit ocean specular glint with subtle wave roughness sparkle
      vec3 H = normalize(sunDir + vec3(0.0, 0.0, 1.0));
      vec3 Nocean = normalize(N + (nMicroDet.rgb - 0.5) * 0.05);
      float oceanSpec = (pow(max(dot(Nocean, H), 0.0), 64.0) * 0.95 + pow(max(dot(N, H), 0.0), 18.0) * 0.22)
                      * oceanMask * (1.0 - iceMask) * (1.0 - clouds * 0.90) * dayLight;
      vec3 specCol = vec3(0.92, 0.96, 1.00) * oceanSpec * 0.92;

      vec3 litSurf = surfCol * (0.016 + diffuse * cloudShadow) + specCol;
      vec3 cloudColor = mix(vec3(0.96, 0.98, 1.00), vec3(1.00, 0.54, 0.26), terminator * 0.68);
      float cloudLight = 0.012 + smoothstep(-0.12, 0.28, NdotLBase) * (0.26 + 0.92 * max(0.0, NdotLBase));
      vec3 litCloud = cloudColor * cloudLight;
      vec3 col = mix(litSurf, litCloud, clouds);

      // Worley Cellular Night-Side Metropolitan City Hubs + Connecting Golden Highway Webs!
      float nightMask = smoothstep(0.06, -0.18, NdotLBase);
      float coastalBoost = smoothstep(seaLevel + 0.14, seaLevel + 0.004, elev);
      float cityMacro = smoothstep(0.40, 0.78, nBase.g * 0.55 + nDetail.b * 0.45);
      vec4 cityCell = sampleSphereDetail(P, 3.8);
      float metroCore = pow(smoothstep(0.56, 0.92, cityCell.b), 1.8);
      float highwayWeb = smoothstep(0.32, 0.62, cityCell.b) * smoothstep(0.52, 0.82, nMicroDet.g) * 0.48;
      float cityDensity = landMask * (1.0 - iceMask) * (1.0 - mountain * 0.65)
                        * smoothstep(0.70, 0.10, lat) * (0.35 + 0.65 * coastalBoost)
                        * cityMacro * (metroCore + highwayWeb) * (1.0 - clouds * 0.78);
      vec3 cityCol = mix(vec3(1.00, 0.64, 0.22), vec3(1.00, 0.90, 0.64), metroCore);
      col += cityCol * cityDensity * nightMask * 2.15;

      // Shimmering Emerald & Violet Polar Auroras (Aurora Borealis & Australis)
      float auroraRing = exp(-sq((lat - 0.76) / 0.062));
      if (auroraRing > 0.01) {
        float aLon = atan(P.z, P.x);
        float aCurtain = texture2D(uDetailTex, vec2(aLon * 0.95 + uTime * 0.028, lat * 4.0 - uTime * 0.055)).r;
        float aRipple = texture2D(uNoiseTex, vec2(aLon * 0.45 - uTime * 0.02, 0.3 + uTime * 0.015)).g;
        float auroraMask = auroraRing * smoothstep(0.34, 0.84, aCurtain * 0.65 + aRipple * 0.35)
                         * smoothstep(0.18, -0.15, NdotLBase);
        vec3 auroraCol = mix(vec3(0.08, 0.96, 0.52), vec3(0.58, 0.24, 0.98), smoothstep(0.58, 0.92, aCurtain));
        col += auroraCol * auroraMask * 0.92;
      }

      // Warm crimson-amber sunset scattering right along the twilight terminator
      col += vec3(1.00, 0.34, 0.10) * terminator * 0.095 * (1.0 - clouds * 0.25);

      // Inner Rayleigh blue Fresnel scatter + subtle night-side green-teal airglow
      float fresnel = pow(1.0 - z, 2.85);
      float sunRim = smoothstep(-0.30, 0.64, NdotLBase);
      vec3 atmoInner = mix(vec3(0.06, 0.26, 0.68), vec3(0.34, 0.78, 1.00), sunRim);
      col += atmoInner * fresnel * (0.14 + 1.08 * sunRim);
      col += vec3(0.08, 0.36, 0.32) * pow(1.0 - z, 5.0) * nightMask * 0.18;

      // Crisp anti-aliased sphere edge blending into outer halo
      float sphereEdge = smoothstep(1.0, 0.980, rLen);
      vec3 finalEarth = mix(haloCol, col, sphereEdge);

      // Dramatic "Crush Earth to 8.87 mm Event Horizon" collapse glow & singularity core!
      if (uEarthCrush > 0.01) {
        float crushCore = smoothstep(0.55, 0.0, rLen);
        float horizonRing = exp(-sq((rLen - 0.88) / 0.075));
        vec3 collapseCol = mix(vec3(0.0), vec3(0.52, 0.86, 1.00) * horizonRing * 2.8, smoothstep(0.65, 0.96, rLen));
        collapseCol += vec3(1.00, 0.97, 0.90) * exp(-sq((rLen - 0.90) / 0.032)) * 2.8;
        finalEarth = mix(finalEarth + vec3(0.35, 0.72, 1.0) * crushCore * 0.75 * uEarthCrush, collapseCol, smoothstep(0.45, 0.95, uEarthCrush));
      }

      float outAlpha = clamp(max(sphereEdge, (rayleighOut * 0.55 + mieOut * 0.35)) * uEarthAlpha, 0.0, 1.0);
      return vec4(finalEarth * uEarthAlpha, outAlpha);
    }

    // -----------------------------------------------------------------------
    // Ultra-Detail 3-Octave Filamentary Magnetized Accretion Disk (Fast Algebraic Math!)
    // -----------------------------------------------------------------------
    vec4 sampleAccretionDisk(vec3 pDisk, vec3 rayDirDisk, float rs) {
      float r = length(pDisk.xz);
      float rNorm = r / rs;

      const float rInner = 2.38;
      const float rOuter = 14.8;
      if (rNorm < rInner || rNorm > rOuter) return vec4(0.0);

      float u = (rNorm - rInner) / (rOuter - rInner);
      float thickBase = mix(0.040, 0.135, uCentaurusMode);
      float thickFlare = mix(0.185, 0.37, uCentaurusMode);
      float halfThick = rs * (thickBase + thickFlare * (u * (0.85 + 0.15 * u)));
      float yNorm = abs(pDisk.y) / halfThick;
      if (yNorm > 2.45) return vec4(0.0);
      float vertProfile = exp(-yNorm * yNorm * 2.25);

      float ang = atan(pDisk.z, pDisk.x);
      float srNorm = sqrt(max(rNorm, 1.8));
      float omega = 1.95 / (rNorm * sqrt(srNorm));
      float spiralTwist = mix(6.8, 9.4, uCentaurusMode);
      float spiralAng = ang - uTime * omega + spiralTwist * log(rNorm * 0.44);

      vec2 uvCoarse = vec2(spiralAng * 0.15915494, u * 1.15 - uTime * 0.012);
      vec4 n1 = texture2D(uNoiseTex, uvCoarse);

      vec2 uvFine = vec2(
        spiralAng * 0.31830988 + (n1.a - 0.5) * 0.44,
        u * 3.6 + (n1.r - 0.5) * 0.48 - uTime * 0.024
      );
      vec4 n2 = texture2D(uNoiseTex, uvFine);

      vec2 uvFil = vec2(
        spiralAng * 0.4774648 + (n2.a - 0.5) * 0.28,
        u * 7.2 + (n1.g - 0.5) * 0.36 - uTime * 0.038
      );
      vec4 dFil = texture2D(uDetailTex, uvFil);

      float clouds = n1.r * 0.42 + n1.g * 0.22 + n2.r * 0.36;
      float wBase = clamp(1.0 - abs(2.0 * n2.g - 1.0), 0.0, 1.0);
      float wisps = (wBase * sqrt(wBase)) * 0.52 + dFil.r * 0.48;
      float microThreads = smoothstep(0.28, 0.88, dFil.g * 0.65 + dFil.r * 0.35);

      float cFib = clamp((wisps * 0.72 + microThreads * 0.58) * (0.48 + 0.72 * n1.g), 0.0, 1.0);
      float fibers = mix(
        smoothstep(0.18, 0.88, clouds * 0.44 + wisps * 0.34 + microThreads * 0.22),
        cFib * sqrt(cFib),
        uCentaurusMode
      );

      float dustGaps = smoothstep(0.16, 0.78, n1.g * 0.50 + n2.r * 0.32 + dFil.r * 0.18);
      float innerFade = smoothstep(rInner, rInner + 0.36, rNorm);
      float outLin = 1.0 - smoothstep(rInner + 0.75, rOuter, rNorm);
      float outerFade = outLin * outLin * sqrt(max(outLin, 0.0));
      float iscoGlow = exp(-sq((rNorm - (rInner + 0.24)) / 0.30));

      float density = vertProfile * innerFade * outerFade * dustGaps * (0.12 + 1.42 * fibers + 0.98 * iscoGlow);

      vec3 velDir = vec3(-sin(ang), 0.0, cos(ang));
      float approach = clamp(-dot(velDir, normalize(rayDirDisk)), -1.0, 1.0);
      float beta = clamp(0.52 / srNorm, 0.08, 0.48);
      float dop1 = 1.0 / (1.0 - beta * approach);
      float dopplerRaw = dop1 * dop1 * sqrt(dop1);
      float doppler = clamp(mix(1.0, dopplerRaw, mix(0.86, 0.58, uCentaurusMode)), 0.24, 2.85);

      vec3 cEdge  = vec3(0.13, 0.012, 0.004);
      vec3 cLava  = vec3(0.82, 0.15,  0.018);
      vec3 cFire  = vec3(1.00, 0.46,  0.075);
      vec3 cGold  = vec3(1.00, 0.80,  0.42);
      vec3 cHot   = vec3(1.00, 0.96,  0.90);
      vec3 cBlue  = vec3(0.86, 0.94,  1.00);

      float temp = clamp(
        (1.0 - sqrt(u)) * 0.80 +
        fibers * 0.32 +
        microThreads * 0.16 +
        iscoGlow * 0.38 +
        (doppler - 1.0) * 0.28,
        0.0, 1.65
      );

      vec3 col = mix(cEdge, cLava, smoothstep(0.05, 0.34, temp));
      col = mix(col, cFire, smoothstep(0.30, 0.62, temp));
      col = mix(col, cGold, smoothstep(0.58, 0.90, temp));
      col = mix(col, cHot,  smoothstep(0.88, 1.22, temp));
      col = mix(col, cBlue, smoothstep(1.22, 1.62, temp) * smoothstep(0.15, 0.75, approach) * 0.55);

      float emission = (0.36 + 1.18 * fibers + 0.44 * microThreads + 0.68 * iscoGlow) * doppler;
      return vec4(col * emission, clamp(density, 0.0, 1.0));
    }

    // -----------------------------------------------------------------------
    // Filamentary 3D Volumetric Centaurus-A Relativistic Polar Jets + Radio Lobes
    // -----------------------------------------------------------------------
    vec3 samplePolarJet(vec3 pDisk, float rs) {
      float ay = abs(pDisk.y) / rs;
      if (ay < 1.75 || ay > 18.0) return vec3(0.0);
      float rho = length(pDisk.xz) / rs;

      float beamCone = 0.21 + 0.102 * (ay - 1.75);
      float beamRadial = exp(-sq(rho / beamCone) * 2.6);
      float alongLin = 1.0 - smoothstep(4.5, 14.8, ay);
      float beamAlong = smoothstep(1.75, 3.1, ay) * alongLin * sqrt(max(alongLin, 0.0));

      float phi = atan(pDisk.z, pDisk.x) * 0.15915 + 0.5;
      float nFlow = texture2D(uNoiseTex, vec2(phi * 2.0 + ay * 0.045, ay * 0.15 - uTime * 0.58)).g;
      float dHelix = texture2D(uDetailTex, vec2(phi * 3.0 + ay * 0.09, ay * 0.26 - uTime * 0.85)).r;
      float nPuff = texture2D(uNoiseTex, vec2(phi * 1.5 - uTime * 0.06, ay * 0.09 - uTime * 0.22)).r;

      float dopplerAsym = (pDisk.y > 0.0) ? 1.22 : 0.76;
      vec3 blueJet = mix(vec3(0.86, 0.95, 1.00), vec3(0.24, 0.54, 1.00), smoothstep(2.2, 9.5, ay));
      vec3 beamLight = blueJet * beamRadial * beamAlong * (0.35 + 0.68 * nFlow + 0.62 * dHelix) * dopplerAsym * 0.78;

      float lobeCenterY = 12.2;
      float dyLobe = (ay - lobeCenterY) / 4.2;
      float lobeRadius = 2.6 + 1.4 * nPuff;
      float dLobe2 = dyLobe * dyLobe + sq(rho / lobeRadius);
      vec3 lobeLight = vec3(0.0);
      if (dLobe2 < 2.2) {
        float lobeDensity = exp(-dLobe2 * 1.55) * smoothstep(5.5, 9.5, ay) * smoothstep(18.0, 14.2, ay);
        vec3 lobeCol = mix(vec3(0.98, 0.52, 0.10), vec3(0.30, 0.54, 0.98), smoothstep(0.45, 0.95, nPuff) * (pDisk.y < 0.0 ? 0.85 : 0.25));
        lobeLight = lobeCol * lobeDensity * (0.45 + 0.72 * nPuff + 0.45 * dHelix) * (0.55 + 0.75 * uCentaurusMode) * 0.62;
      }

      return beamLight + lobeLight;
    }

    // -----------------------------------------------------------------------
    // 2025 NASA JWST Sagittarius A* Electric-Blue Magnetic Reconnection Flares
    // Uses pre-computed per-frame CPU uniforms (ZERO per-step sin/cos/pow!)
    // -----------------------------------------------------------------------
    vec3 evalOneFlare(vec3 pNorm, vec4 fData, float baseSize, float fk) {
      vec3 d = pNorm - fData.xyz;
      float size = baseSize * (0.82 + 0.28 * fData.w);
      float dist2 = dot(d, d);
      if (dist2 >= sq(size * 2.35)) return vec3(0.0);
      float dist = sqrt(dist2);
      float loopAng = atan(abs(d.y), length(d.xz) + 0.05);
      float loopTex = texture2D(uDetailTex, vec2(loopAng * 1.5 + fk * 0.31, dist * 0.62 - uTime * 0.20)).r;
      float core = exp(-dist2 / sq(size * 0.40));
      float plume = exp(-dist2 / sq(size * 1.18)) * (0.42 + 1.05 * loopTex);
      float petals = 0.55 + 0.45 * sin(loopAng * 9.0 + loopTex * 4.5);
      vec3 col = mix(vec3(0.34, 0.74, 1.00), vec3(0.98, 0.99, 1.00), clamp(core * 1.35, 0.0, 1.0));
      return col * (core * 2.8 + plume * petals * 1.25) * (0.55 + 0.65 * fData.w);
    }

    vec3 sampleMagneticFlares(vec3 pDisk, float rs) {
      vec3 pNorm = pDisk / rs;
      float r2 = dot(pNorm.xz, pNorm.xz);
      float ay = abs(pNorm.y);
      if (r2 < 5.29 || r2 > 64.0 || ay > 1.55) return vec3(0.0);

      vec3 flareSum = evalOneFlare(pNorm, uFlare0, 0.74, 0.0)
                    + evalOneFlare(pNorm, uFlare1, 0.90, 1.0)
                    + evalOneFlare(pNorm, uFlare2, 0.64, 2.0);

      if (r2 < 31.36 && ay < 0.30) {
        float rNorm = sqrt(r2);
        float ang = atan(pNorm.z, pNorm.x);
        float sparkTex = texture2D(uDetailTex, vec2(ang * 2.8 - uTime * 0.15, rNorm * 0.75 + uTime * 0.05)).b;
        float spBase = smoothstep(0.66, 0.94, sparkTex);
        float spark = (spBase * spBase * sqrt(spBase)) * exp(-sq(ay / 0.15)) * smoothstep(5.6, 2.85, rNorm);
        flareSum += vec3(0.76, 0.92, 1.00) * spark * 2.2;
      }

      return flareSum * uShowFlares;
    }

    // Crisp High-Detail Event Horizon & Lensed Photon Corona (Stage 2 Lane 3 — 1 Rs)
    vec4 renderEhtAt(vec2 uv, vec2 center, float shadowRadiusUv, float aspect, float alpha) {
      if (alpha < 0.005 || shadowRadiusUv < 0.003) return vec4(0.0);
      vec2 p = (uv - center) * vec2(aspect, 1.0) / shadowRadiusUv;
      float r = length(p);
      float b = r * 2.598;
      if (b > 11.0) return vec4(0.0);

      float ang = atan(p.y, p.x);
      float swirlAng = ang - uTime * 0.65 + 5.2 * log(max(b, 1.2) * 0.45);
      vec4 n1 = texture2D(uNoiseTex, vec2(swirlAng * 0.15915, b * 0.16 - uTime * 0.03));
      vec4 d1 = texture2D(uDetailTex, vec2(swirlAng * 0.3183 + (n1.a - 0.5) * 0.32, b * 0.42));
      float wisps = smoothstep(0.20, 0.86, n1.r * 0.48 + d1.r * 0.52);

      vec2 pTilt = vec2(p.x * 0.98 + p.y * 0.18, -p.x * 0.18 + p.y * 0.98);
      float diskBand = exp(-pow(pTilt.y * 3.8, 2.0)) * smoothstep(0.95, 1.35, abs(pTilt.x)) * exp(-max(0.0, abs(pTilt.x) - 1.2) * 0.72);
      float doppler = clamp(0.62 - 0.52 * cos(ang), 0.28, 1.62);

      float photonRing = exp(-pow((b - 2.63) / 0.095, 2.0)) * 1.95;
      float archRing = exp(-pow((b - 3.12) / 0.68, 2.0)) * (0.48 + 0.86 * wisps) * doppler;
      float halo = exp(-pow((b - 3.55) / 1.95, 2.0)) * 0.28 * (0.65 + 0.5 * n1.g);
      float shadowCut = smoothstep(2.44, 2.66, b);

      float intensity = (photonRing + archRing + halo) * shadowCut + diskBand * (0.75 + 0.98 * wisps) * doppler * 1.22;
      vec3 col = mix(vec3(0.32, 0.025, 0.005), vec3(0.96, 0.30, 0.03), smoothstep(0.04, 0.48, intensity));
      col = mix(col, vec3(1.00, 0.80, 0.36), smoothstep(0.45, 0.98, intensity));
      col = mix(col, vec3(1.00, 0.98, 0.92), smoothstep(0.95, 1.55, intensity));

      float shadowMask = smoothstep(2.58, 2.38, b);
      float opacity = clamp(max(shadowMask, clamp(intensity * 0.95, 0.0, 1.0)) * alpha, 0.0, 1.0);
      return vec4(col * 1.28 * alpha, opacity);
    }

    vec3 acesToneMap(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    // Ray-march the 3D Schwarzschild Black Hole with Blue-Noise Dithering & Multi-Order Photon Ring
    void traceBlackHole(
      vec3 camPos, vec3 camRight, vec3 camUp, vec3 camFwd,
      vec2 localNdc, float aspect, float rs, float dither,
      out vec3 outLight, out float outTrans, out bool outCaptured, out vec3 outBentDir
    ) {
      vec3 rayDir = normalize(
        camFwd +
        camRight * (localNdc.x * aspect * uTanHalfFov) +
        camUp    * (localNdc.y * uTanHalfFov)
      );

      vec3 pos = uInvDiskRot * camPos;
      vec3 vel = normalize(uInvDiskRot * rayDir);
      vec3 L = cross(pos, vel);
      float h2 = dot(L, L);

      outLight = vec3(0.0);
      outTrans = 1.0;
      outCaptured = false;
      outBentDir = rayDir;

      // EHT M87* Mode
      if (uEhtMode > 0.5) {
        float b = sqrt(h2) / rs;
        outCaptured = (b < 2.598) && (dot(pos, vel) < 0.0);
        float ring = exp(-pow((b - 2.92) / 0.62, 2.0));
        float sharpEdge = exp(-pow((b - 2.64) / 0.14, 2.0)) * 0.45;
        float halo = exp(-pow((b - 3.25) / 1.75, 2.0)) * 0.30;
        float ang = atan(localNdc.y, localNdc.x);
        float asym = 0.36 + 1.04 * pow(0.5 + 0.5 * sin(-ang - 1.15), 1.85);
        float clump = 0.80 + 0.36 * texture2D(uNoiseTex, vec2(ang * 0.15915 + 0.5 - uTime * 0.025, b * 0.08)).r;
        float shadowCut = smoothstep(2.08, 2.74, b);
        float g = (ring * asym * clump + sharpEdge * asym + halo) * shadowCut;
        vec3 eht = mix(vec3(0.32, 0.03, 0.005), vec3(0.95, 0.28, 0.02), smoothstep(0.05, 0.55, g));
        eht = mix(eht, vec3(1.0, 0.78, 0.28), smoothstep(0.50, 1.02, g));
        eht = mix(eht, vec3(1.0, 0.97, 0.86), smoothstep(1.0, 1.45, g));
        outLight = eht * 1.32;
        outTrans = outCaptured ? 0.0 : clamp(1.0 - g * 0.55, 0.15, 1.0);
        return;
      }

      // Analytic Outer Bounding Sphere Skip (ZERO loop iterations outside 18.5 Rs!)
      float rEnv = 18.5 * rs;
      float startR = length(pos);
      if (startR > rEnv) {
        float proj = dot(pos, vel);
        float c = startR * startR - rEnv * rEnv;
        float disc = proj * proj - c;
        if (proj >= 0.0 || disc <= 0.0) {
          vec3 pPerp = pos - proj * vel;
          float b2 = max(dot(pPerp, pPerp), 1e-4);
          float bLen = sqrt(b2);
          float lensFade = (uInteractiveMode > 0.5) ? 1.0 : smoothstep(38.0 * rs, 18.5 * rs, bLen);
          vec3 bentVel = normalize(vel - (2.0 * rs / b2) * pPerp * lensFade);
          outBentDir = normalize(uDiskRot * bentVel);
          return;
        }
        pos += vel * (-proj - sqrt(disc));
      }

      // Blue-noise step-phase jitter eliminates all volumetric banding on close-ups!
      pos += vel * ((dither - 0.5) * 0.16 * rs * uStepScale);

      float minR = length(pos);
      float diskCrossings = 0.0;
      float exitR = rEnv + 0.5 * rs;

      const int MAX_STEPS = 128;
      for (int i = 0; i < MAX_STEPS; i++) {
        float r = length(pos);
        minR = min(minR, r);

        if (r <= 1.015 * rs) {
          outCaptured = true;
          break;
        }
        if (r > exitR && dot(pos, vel) > 0.0) {
          break;
        }

        float distToPlane = abs(pos.y);
        float outerBoost = mix(1.0, 1.48, smoothstep(14.8 * rs, 16.5 * rs, r));
        float stepR = clamp(0.064 * r * outerBoost, 0.022 * rs, 1.55 * rs) * uStepScale;
        float diskZone = smoothstep(16.2 * rs, 13.4 * rs, r);
        float stepPlane = mix(stepR, max(0.026 * rs, distToPlane * 0.22) * uStepScale, diskZone);
        float dt = min(stepR, stepPlane);

        float invR = 1.0 / r;
        float invR2 = invR * invR;
        vec3 acc = -1.5 * rs * h2 * pos * (invR2 * invR2 * invR);

        vec3 nextVel = vel + acc * dt;
        vec3 nextPos = pos + (vel + nextVel) * (0.5 * dt);
        vec3 midPos = 0.5 * (pos + nextPos);

        float slabLimit = mix(0.62, 1.48, uCentaurusMode) * rs;
        if (uShowDisk > 0.5 && r < 14.8 * rs && abs(midPos.y) < slabLimit) {
          vec4 vol = sampleAccretionDisk(midPos, vel, rs);
          if (vol.a > 0.001) {
            float ds = dt / rs;
            outLight += outTrans * vol.rgb * (vol.a * ds * 1.24);
            outTrans *= exp(-vol.a * ds * 1.04);
          }
        }

        if ((uShowJets > 0.5 || uCentaurusMode > 0.5) && abs(midPos.y) > 1.75 * rs) {
          outLight += outTrans * samplePolarJet(midPos, rs) * (dt / rs);
        }

        if (uShowFlares > 0.02 && r > 2.25 * rs && r < 8.0 * rs && abs(midPos.y) < 1.55 * rs) {
          outLight += outTrans * sampleMagneticFlares(midPos, rs) * (dt / rs) * 0.98;
        }

        // Exact equatorial plane crossing captures razor-thin n=1 & n=2 secondary lensed rings
        if (uShowDisk > 0.5 && pos.y * nextPos.y <= 0.0) {
          diskCrossings += 1.0;
          if (diskCrossings > 1.5) {
            float frac = abs(pos.y) / max(abs(pos.y) + abs(nextPos.y), 1e-5);
            vec3 hitPos = mix(pos, nextPos, frac);
            vec4 ringSample = sampleAccretionDisk(hitPos, vel, rs);
            outLight += outTrans * ringSample.rgb * ringSample.a * 0.28;
          }
        }

        pos = nextPos;
        vel = nextVel;

        if (outTrans < 0.010) break;
      }

      // True geodesic relativistic photon ring right on the 1.5 Rs photon sphere
      // Attenuated by outTrans^2 so dense foreground accretion plasma naturally occludes it!
      if (!outCaptured && uShowDisk > 0.5) {
        float photonRingCore = exp(-sq((minR / rs - 1.501) / 0.018));
        float photonRingHalo = exp(-sq((minR / rs - 1.515) / 0.048));
        float ringVis = outTrans * outTrans;
        outLight += ringVis * vec3(1.00, 0.90, 0.68) * photonRingCore * 1.45;
        outLight += ringVis * vec3(1.00, 0.64, 0.26) * photonRingHalo * 0.52;
      }

      if (!outCaptured) {
        outBentDir = normalize(uDiskRot * vel);
        float bNorm = sqrt(h2) / rs;
        float rimGlow = exp(-sq(max(bNorm - 2.6, 0.0) / 1.4)) * 0.055 * uShowDisk;
        outLight += vec3(1.0, 0.45, 0.14) * rimGlow;
      } else {
        outTrans = 0.0;
      }
    }

    void main() {
      vec2 ndc = vUv * 2.0 - 1.0;
      float aspect = uResolution.x / max(uResolution.y, 1.0);
      float rs = max(uRs, 0.05);
      float dither = texture2D(uDetailTex, gl_FragCoord.xy / 512.0).a;

      vec3 skyRayDir = normalize(
        uCamForward +
        uCamRight * (ndc.x * aspect * uTanHalfFov) +
        uCamUp    * (ndc.y * uTanHalfFov)
      );

      vec3 finalColor = vec3(0.0);

      if (uInteractiveMode > 0.5) {
        vec3 bhLight;
        float bhTrans;
        bool captured;
        vec3 bentDir;
        traceBlackHole(uCamPos, uCamRight, uCamUp, uCamForward, ndc, aspect, rs, dither, bhLight, bhTrans, captured, bentDir);
        finalColor = bhLight;
        if (!captured) {
          finalColor += bhTrans * sampleStarfield(bentDir);
        }
      } else {
        // Single-pass sky + Black Hole composition (eliminates redundant 2nd sampleStarfield call!)
        if (uBhAlpha > 0.005) {
          vec2 localNdc = (vUv - uBhCenter) * 2.0;
          float cp = cos(uBhPitch), sp = sin(uBhPitch);
          float cy = cos(uBhYaw),   sy = sin(uBhYaw);
          vec3 bPos = vec3(uBhDist * cp * sy, uBhDist * sp, uBhDist * cp * cy);
          vec3 bFwd = normalize(-bPos);
          vec3 bRight = normalize(vec3(-bFwd.z, 0.0, bFwd.x));
          vec3 bUp = cross(bRight, bFwd);

          vec3 bhLight;
          float bhTrans;
          bool captured;
          vec3 bentDir;
          traceBlackHole(bPos, bRight, bUp, bFwd, localNdc, aspect, rs, dither, bhLight, bhTrans, captured, bentDir);

          float skyVis = mix(1.0, captured ? 0.0 : bhTrans, uBhAlpha);
          vec3 skyCol = vec3(0.0);
          if (skyVis > 0.004) {
            vec3 unbentDir = normalize(bFwd + bRight * (localNdc.x * aspect * uTanHalfFov) + bUp * (localNdc.y * uTanHalfFov));
            vec3 sampleDir = normalize(skyRayDir + (bentDir - unbentDir) * (0.88 * uBhAlpha));
            skyCol = sampleStarfield(sampleDir);
          }
          finalColor = bhLight * uBhAlpha + skyCol * skyVis;
        } else {
          finalColor = sampleStarfield(skyRayDir);
        }

        if (uBh2Alpha > 0.005) {
          vec4 bh2 = renderEhtAt(vUv, uBh2Center, uBh2Radius, aspect, uBh2Alpha);
          finalColor = finalColor * (1.0 - bh2.a * 0.88) + bh2.rgb;
        }

        if (uEarthAlpha > 0.005) {
          vec4 earth = renderPlanetEarth(vUv, aspect);
          finalColor = finalColor * (1.0 - earth.a) + earth.rgb;
        }
      }

      if (uDirectOutput > 0.5) {
        // Direct ACES fallback if FBO bloom is unavailable
        float vig = 1.0 - 0.18 * dot(ndc * vec2(0.75, 0.85), ndc * vec2(0.75, 0.85));
        vec3 mapped = acesToneMap(finalColor * 0.96) * clamp(vig, 0.76, 1.0);
        mapped = pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.2));
        gl_FragColor = vec4(mapped, 1.0);
      } else {
        // Fast sqrt HDR transport encoding (4.0x linear headroom, ZERO pow() in intermediate FBO passes!)
        vec3 hdrEnc = sqrt(clamp(max(finalColor, vec3(0.0)) * 0.25, 0.0, 1.0));
        gl_FragColor = vec4(hdrEnc, 1.0);
      }
    }
  `;

  // =========================================================================
  // PASS 2: HDR Bright-Pass Threshold & 4-Tap Box Downsample (1/4 Res)
  // =========================================================================
  const BRIGHT_FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uSceneTex;
    uniform vec2 uTexelSize;

    vec3 decodeHdr(vec2 uv) {
      vec3 enc = texture2D(uSceneTex, uv).rgb;
      return enc * enc * 4.0;
    }

    void main() {
      vec3 c = 0.25 * (
        decodeHdr(vUv + vec2(-uTexelSize.x, -uTexelSize.y)) +
        decodeHdr(vUv + vec2( uTexelSize.x, -uTexelSize.y)) +
        decodeHdr(vUv + vec2(-uTexelSize.x,  uTexelSize.y)) +
        decodeHdr(vUv + vec2( uTexelSize.x,  uTexelSize.y))
      );

      float luma = dot(c, vec3(0.2126, 0.7152, 0.0722));
      float thresh = 0.72;
      float knee = 0.45;
      float soft = clamp(luma - thresh + knee, 0.0, 2.0 * knee);
      soft = (soft * soft) / (4.0 * knee + 1e-4);
      float contrib = max(soft, luma - thresh) / max(luma, 1e-4);
      vec3 bright = c * clamp(contrib, 0.0, 1.4);

      gl_FragColor = vec4(sqrt(clamp(bright * 0.25, 0.0, 1.0)), 1.0);
    }
  `;

  // =========================================================================
  // PASS 3: Separable Wide Gaussian Blur (Single H+V Pair, Fast Algebraic Decode)
  // =========================================================================
  const BLUR_FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uTex;
    uniform vec2 uDir;

    vec3 dec(vec2 uv) {
      vec3 e = texture2D(uTex, clamp(uv, 0.001, 0.999)).rgb;
      return e * e * 4.0;
    }

    void main() {
      vec3 sum = dec(vUv) * 0.22702703;
      sum += (dec(vUv + uDir * 1.45) + dec(vUv - uDir * 1.45)) * 0.31621622;
      sum += (dec(vUv + uDir * 3.45) + dec(vUv - uDir * 3.45)) * 0.07027027;
      gl_FragColor = vec4(sqrt(clamp(sum * 0.25, 0.0, 1.0)), 1.0);
    }
  `;

  // =========================================================================
  // PASS 4: Final HDR Optical Bloom Composite + ACES Filmic Tone Mapping
  // =========================================================================
  const COMPOSITE_FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;
    uniform sampler2D uSceneTex;
    uniform sampler2D uBloomTex;

    vec3 acesToneMap(vec3 x) {
      return clamp((x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14), 0.0, 1.0);
    }

    void main() {
      vec3 sEnc = texture2D(uSceneTex, vUv).rgb;
      vec3 bEnc = texture2D(uBloomTex, vUv).rgb;
      vec3 sceneLin = sEnc * sEnc * 4.0;
      vec3 bloomLin = bEnc * bEnc * 4.0;

      vec3 hdr = sceneLin + bloomLin * 0.54;

      vec2 ndc = vUv * 2.0 - 1.0;
      float vig = 1.0 - 0.18 * dot(ndc * vec2(0.75, 0.85), ndc * vec2(0.75, 0.85));
      vec3 mapped = acesToneMap(hdr * 0.96) * clamp(vig, 0.76, 1.0);
      mapped = pow(max(mapped, vec3(0.0)), vec3(1.0 / 2.2));
      gl_FragColor = vec4(mapped, 1.0);
    }
  `;

  // =========================================================================
  // Dual Seamless Procedural Textures (512x512 FBM + 512x512 Ridged/Cellular/Dither)
  // =========================================================================
  function hash2i(ix, iy, seed) {
    let n = (ix * 374761393 + iy * 668265263 + seed * 1442695041) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    n = n ^ (n >>> 16);
    return (n >>> 0) / 4294967295;
  }

  function tileValueNoise(x, y, period, seed) {
    const gx = x * period;
    const gy = y * period;
    const x0 = Math.floor(gx);
    const y0 = Math.floor(gy);
    const fx = gx - x0;
    const fy = gy - y0;
    const ux = fx * fx * (3 - 2 * fx);
    const uy = fy * fy * (3 - 2 * fy);
    const ix0 = ((x0 % period) + period) % period;
    const iy0 = ((y0 % period) + period) % period;
    const ix1 = (ix0 + 1) % period;
    const iy1 = (iy0 + 1) % period;
    const a = hash2i(ix0, iy0, seed);
    const b = hash2i(ix1, iy0, seed);
    const c = hash2i(ix0, iy1, seed);
    const d = hash2i(ix1, iy1, seed);
    return (a + (b - a) * ux) * (1 - uy) + (c + (d - c) * ux) * uy;
  }

  function tileFbm(x, y, basePeriod, octaves, seed) {
    let sum = 0, amp = 0.5, norm = 0, p = basePeriod;
    for (let o = 0; o < octaves; o++) {
      sum += amp * tileValueNoise(x, y, p, seed + o * 17);
      norm += amp;
      amp *= 0.5;
      p *= 2;
    }
    return sum / norm;
  }

  function tileRidgedFbm(x, y, basePeriod, octaves, seed) {
    let sum = 0, amp = 0.55, norm = 0, p = basePeriod, weight = 1.0;
    for (let o = 0; o < octaves; o++) {
      let n = 1.0 - Math.abs(2.0 * tileValueNoise(x, y, p, seed + o * 29) - 1.0);
      n = n * n * weight;
      weight = Math.max(0.2, Math.min(1.0, n * 1.8));
      sum += amp * n;
      norm += amp;
      amp *= 0.48;
      p *= 2;
    }
    return Math.max(0, Math.min(1, sum / norm));
  }

  // Tileable Worley cellular hub + connecting road-web metric for Earth night-side cities
  function tileCityWeb(x, y, cells, seed) {
    const gx = x * cells;
    const gy = y * cells;
    const cx0 = Math.floor(gx);
    const cy0 = Math.floor(gy);
    let d1 = 9.0;
    let d2 = 9.0;
    for (let oy = -1; oy <= 1; oy++) {
      for (let ox = -1; ox <= 1; ox++) {
        const ix = (((cx0 + ox) % cells) + cells) % cells;
        const iy = (((cy0 + oy) % cells) + cells) % cells;
        const px = cx0 + ox + 0.12 + 0.76 * hash2i(ix, iy, seed);
        const py = cy0 + oy + 0.12 + 0.76 * hash2i(ix, iy, seed + 71);
        const dx = px - gx;
        const dy = py - gy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < d1) {
          d2 = d1;
          d1 = dist;
        } else if (dist < d2) {
          d2 = dist;
        }
      }
    }
    // Bright metropolitan hubs at cell centers + thin glowing corridors along Voronoi edges
    const hub = Math.max(0, 1.0 - d1 * 2.65);
    const web = Math.max(0, 1.0 - (d2 - d1) * 9.5) * 0.52;
    return Math.min(1.0, hub * hub * 1.15 + web);
  }

  function buildTileableNoiseData(size = 512) {
    const data = new Uint8Array(size * size * 4);
    for (let py = 0; py < size; py++) {
      const v = py / size;
      for (let px = 0; px < size; px++) {
        const u = px / size;
        const idx = (py * size + px) * 4;
        data[idx]     = Math.round(tileFbm(u, v, 4, 4, 11) * 255);
        data[idx + 1] = Math.round(tileFbm(u, v, 8, 5, 53) * 255);
        data[idx + 2] = Math.round(tileFbm(u, v, 20, 4, 97) * 255);
        data[idx + 3] = Math.round(tileFbm(u, v, 3, 3, 149) * 255);
      }
    }
    return data;
  }

  function buildDetailNoiseData(size = 512) {
    const data = new Uint8Array(size * size * 4);
    for (let py = 0; py < size; py++) {
      const v = py / size;
      for (let px = 0; px < size; px++) {
        const u = px / size;
        const idx = (py * size + px) * 4;
        // R: Sharp Ridged Multifractal (mountains, accretion magnetic filaments, cirrus & dust rifts)
        data[idx]     = Math.round(tileRidgedFbm(u, v, 8, 5, 211) * 255);
        // G: High-Frequency Micro-Ridged Detail (coastlines, fine plasma threads, dust detail)
        data[idx + 1] = Math.round(tileRidgedFbm(u, v, 20, 4, 307) * 255);
        // B: Worley Cellular Metropolitan Hubs + Highway Webs (Earth night lights & flare sparks)
        const c1 = tileCityWeb(u, v, 14, 401);
        const c2 = tileCityWeb(u, v, 28, 509);
        data[idx + 2] = Math.round(Math.min(1, c1 * 0.72 + c2 * 0.45) * 255);
        // A: Interleaved Gradient Blue-Noise-Like Spatial Dither (zero volumetric ray-march banding!)
        const ig = (52.9829189 * ((0.06711056 * px + 0.00583715 * py) % 1)) % 1;
        data[idx + 3] = Math.round(ig * 255);
      }
    }
    return data;
  }

  function eulerXYZToMat3(rx, ry, rz) {
    const cx = Math.cos(rx), sx = Math.sin(rx);
    const cy = Math.cos(ry), sy = Math.sin(ry);
    const cz = Math.cos(rz), sz = Math.sin(rz);
    const m00 = cy * cz;
    const m01 = -cy * sz;
    const m02 = sy;
    const m10 = sx * sy * cz + cx * sz;
    const m11 = -sx * sy * sz + cx * cz;
    const m12 = -sx * cy;
    const m20 = -cx * sy * cz + sx * sz;
    const m21 = cx * sy * sz + sx * cz;
    const m22 = cx * cy;
    return new Float32Array([m00, m10, m20, m01, m11, m21, m02, m12, m22]);
  }

  function transposeMat3(m) {
    return new Float32Array([m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
  }

  const TAN_HALF_FOV = Math.tan((40 * Math.PI) / 360);
  const B_CRIT = 2.598076;

  function shadowPxToDist(shadowPx, viewHeight) {
    const safePx = Math.max(8, shadowPx);
    const s = ((2 * safePx) / Math.max(200, viewHeight)) * TAN_HALF_FOV;
    return Math.min(180, Math.max(5.5, B_CRIT * Math.sqrt(1 + 1 / (s * s))));
  }

  function distToShadowPx(distRs, viewHeight) {
    const d = Math.max(B_CRIT + 0.2, distRs);
    const s = B_CRIT / Math.sqrt(d * d - B_CRIT * B_CRIT);
    return (s / TAN_HALF_FOV) * (viewHeight * 0.5);
  }

  function createSchwarzschildShowcase(canvas) {
    const gl = canvas.getContext("webgl", { antialias: false, powerPreference: "high-performance", alpha: false });
    if (!gl) {
      console.warn("WebGL unavailable for Unified 3D Cosmic Engine.");
      return null;
    }

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        throw new Error(gl.getShaderInfoLog(sh) || "Shader compile error");
      }
      return sh;
    }

    function buildProgram(fragSrc) {
      const p = gl.createProgram();
      gl.attachShader(p, compile(gl.VERTEX_SHADER, VERT_SRC));
      gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fragSrc));
      gl.linkProgram(p);
      if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(p) || "Program link error");
      }
      return p;
    }

    const progScene     = buildProgram(SCENE_FRAG_SRC);
    const progBright    = buildProgram(BRIGHT_FRAG_SRC);
    const progBlur      = buildProgram(BLUR_FRAG_SRC);
    const progComposite = buildProgram(COMPOSITE_FRAG_SRC);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);

    function bindQuad(program) {
      const loc = gl.getAttribLocation(program, "aPos");
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    }

    // Create dual 512x512 seamless procedural textures
    function makeRepeatTex(unit, pixels, size) {
      const tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.generateMipmap(gl.TEXTURE_2D);
      return tex;
    }

    const noiseTex  = makeRepeatTex(0, buildTileableNoiseData(512), 512);
    const detailTex = makeRepeatTex(1, buildDetailNoiseData(512), 512);

    // Offscreen HDR + Bloom Framebuffers (WebGL1 NPOT-safe: CLAMP_TO_EDGE + LINEAR)
    function createRenderTarget() {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      const fbo = gl.createFramebuffer();
      return { tex, fbo, w: 0, h: 0 };
    }

    function resizeTarget(rt, w, h) {
      rt.w = Math.max(2, w);
      rt.h = Math.max(2, h);
      gl.bindTexture(gl.TEXTURE_2D, rt.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, rt.w, rt.h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.bindFramebuffer(gl.FRAMEBUFFER, rt.fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, rt.tex, 0);
      const ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return ok;
    }

    const rtScene  = createRenderTarget();
    const rtBloomA = createRenderTarget();
    const rtBloomB = createRenderTarget();
    let bloomReady = false;

    gl.useProgram(progScene);
    const u = {
      uResolution: gl.getUniformLocation(progScene, "uResolution"),
      uTime: gl.getUniformLocation(progScene, "uTime"),
      uRs: gl.getUniformLocation(progScene, "uRs"),
      uDirectOutput: gl.getUniformLocation(progScene, "uDirectOutput"),
      uInteractiveMode: gl.getUniformLocation(progScene, "uInteractiveMode"),
      uCamPos: gl.getUniformLocation(progScene, "uCamPos"),
      uCamRight: gl.getUniformLocation(progScene, "uCamRight"),
      uCamUp: gl.getUniformLocation(progScene, "uCamUp"),
      uCamForward: gl.getUniformLocation(progScene, "uCamForward"),
      uTanHalfFov: gl.getUniformLocation(progScene, "uTanHalfFov"),
      uWarp: gl.getUniformLocation(progScene, "uWarp"),
      uParallax: gl.getUniformLocation(progScene, "uParallax"),
      uBhCenter: gl.getUniformLocation(progScene, "uBhCenter"),
      uBhDist: gl.getUniformLocation(progScene, "uBhDist"),
      uBhAlpha: gl.getUniformLocation(progScene, "uBhAlpha"),
      uBhPitch: gl.getUniformLocation(progScene, "uBhPitch"),
      uBhYaw: gl.getUniformLocation(progScene, "uBhYaw"),
      uShowDisk: gl.getUniformLocation(progScene, "uShowDisk"),
      uShowJets: gl.getUniformLocation(progScene, "uShowJets"),
      uShowFlares: gl.getUniformLocation(progScene, "uShowFlares"),
      uShowGalaxy: gl.getUniformLocation(progScene, "uShowGalaxy"),
      uCentaurusMode: gl.getUniformLocation(progScene, "uCentaurusMode"),
      uEhtMode: gl.getUniformLocation(progScene, "uEhtMode"),
      uStepScale: gl.getUniformLocation(progScene, "uStepScale"),
      uInvDiskRot: gl.getUniformLocation(progScene, "uInvDiskRot"),
      uDiskRot: gl.getUniformLocation(progScene, "uDiskRot"),
      uBh2Center: gl.getUniformLocation(progScene, "uBh2Center"),
      uBh2Radius: gl.getUniformLocation(progScene, "uBh2Radius"),
      uBh2Alpha: gl.getUniformLocation(progScene, "uBh2Alpha"),
      uEarthCenter: gl.getUniformLocation(progScene, "uEarthCenter"),
      uEarthRadius: gl.getUniformLocation(progScene, "uEarthRadius"),
      uEarthAlpha: gl.getUniformLocation(progScene, "uEarthAlpha"),
      uEarthRot: gl.getUniformLocation(progScene, "uEarthRot"),
      uEarthTilt: gl.getUniformLocation(progScene, "uEarthTilt"),
      uEarthCrush: gl.getUniformLocation(progScene, "uEarthCrush"),
      uFlare0: gl.getUniformLocation(progScene, "uFlare0"),
      uFlare1: gl.getUniformLocation(progScene, "uFlare1"),
      uFlare2: gl.getUniformLocation(progScene, "uFlare2"),
      uNoiseTex: gl.getUniformLocation(progScene, "uNoiseTex"),
      uDetailTex: gl.getUniformLocation(progScene, "uDetailTex"),
    };

    const uBright = {
      uSceneTex: gl.getUniformLocation(progBright, "uSceneTex"),
      uTexelSize: gl.getUniformLocation(progBright, "uTexelSize"),
    };
    const uBlur = {
      uTex: gl.getUniformLocation(progBlur, "uTex"),
      uDir: gl.getUniformLocation(progBlur, "uDir"),
    };
    const uComp = {
      uSceneTex: gl.getUniformLocation(progComposite, "uSceneTex"),
      uBloomTex: gl.getUniformLocation(progComposite, "uBloomTex"),
    };

    const diskRotDefault = eulerXYZToMat3(0.05, 0.0, -0.22);
    const invDiskRotDefault = transposeMat3(diskRotDefault);
    gl.uniform1i(u.uNoiseTex, 0);
    gl.uniform1i(u.uDetailTex, 1);
    gl.uniformMatrix3fv(u.uDiskRot, false, diskRotDefault);
    gl.uniformMatrix3fv(u.uInvDiskRot, false, invDiskRotDefault);
    gl.uniform1f(u.uRs, 1.0);
    gl.uniform1f(u.uTanHalfFov, TAN_HALF_FOV);

    const cam = {
      yaw: 0.0,
      pitch: 0.15,
      dist: 22.5,
      targetYaw: 0.0,
      targetPitch: 0.15,
      targetDist: 22.5,
      minDist: 4.8,
      maxDist: 56.0,
      autoOrbit: true,
      dragging: false,
      lastX: 0,
      lastY: 0,
      pinchDist: 0,
    };

    const opts = {
      showDisk: true,
      showJets: false,
      showFlares: false,
      showGalaxy: true,
      centaurusMode: false,
      ehtMode: false,
      quality: "auto", // "auto" | "ultra"
    };

    const scene = {
      earthX: 0.26, earthY: 0.54, earthR: 0.11, earthA: 1.0,
      tEarthX: 0.26, tEarthY: 0.54, tEarthR: 0.11, tEarthA: 1.0,
      earthRot: 0.85, earthRotOffset: 0.0, tEarthRotOffset: 0.0,
      earthTilt: 0.0, tEarthTilt: 0.0,
      earthCrush: 0.0, tEarthCrush: 0.0,

      bhX: 0.73, bhY: 0.54, bhDist: 56.0, bhA: 1.0, bhPitch: 0.16, bhYaw: 0.0, bhTiltZ: -0.20,
      tBhX: 0.73, tBhY: 0.54, tBhDist: 56.0, tBhA: 1.0, tBhPitch: 0.16, tBhYaw: 0.0, tBhTiltZ: -0.20,
      bhShowDisk: 1.0, bhShowJets: 0.0, bhShowFlares: 0.45, bhEhtMode: 0.0, bhCentaurus: 0.0,

      bh2X: 0.83, bh2Y: 0.16, bh2R: 0.04, bh2A: 0.0,
      tBh2X: 0.83, tBh2Y: 0.16, tBh2R: 0.04, tBh2A: 0.0,

      skyYaw: 0.0, targetSkyYaw: 0.0,
      skyPitch: 0.06, targetSkyPitch: 0.06,
      warp: 0.0,
      parallaxX: 0.0, parallaxY: 0.0,
      tParallaxX: 0.0, tParallaxY: 0.0,
      initialized: false,
    };

    let interactiveMode = false;
    let dynamicScale = 1.0;
    let smoothMs = 16.7;
    let lastScaleAdjust = 0;
    let reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (window.matchMedia) {
      window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", (e) => {
        reducedMotion = e.matches;
      });
    }

    function applyResolution(scale) {
      // Crisp super-sampled 1.38x default DPR cuts raw fragment count ~45% vs 1.85x while staying razor-sharp; Ultra locks full 2.0x!
      const maxDpr = opts.quality === "ultra" ? 2.0 : 1.38;
      const pr = Math.min(window.devicePixelRatio || 1, maxDpr) * scale;
      const w = Math.max(2, Math.floor(window.innerWidth * pr));
      const h = Math.max(2, Math.floor(window.innerHeight * pr));
      if (canvas.width === w && canvas.height === h && bloomReady) return;
      canvas.width = w;
      canvas.height = h;
      gl.viewport(0, 0, w, h);
      gl.useProgram(progScene);
      gl.uniform2f(u.uResolution, w, h);

      const bw = Math.max(2, Math.floor(w * 0.25));
      const bh = Math.max(2, Math.floor(h * 0.25));
      const ok1 = resizeTarget(rtScene, w, h);
      const ok2 = resizeTarget(rtBloomA, bw, bh);
      const ok3 = resizeTarget(rtBloomB, bw, bh);
      bloomReady = ok1 && ok2 && ok3;
    }

    window.addEventListener("pointermove", (e) => {
      if (!interactiveMode) {
        scene.tParallaxX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2.0;
        scene.tParallaxY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2.0;
      }
      if (!interactiveMode || !cam.dragging) return;
      const dx = e.clientX - cam.lastX;
      const dy = e.clientY - cam.lastY;
      cam.lastX = e.clientX;
      cam.lastY = e.clientY;
      cam.targetYaw -= dx * 0.0062;
      cam.targetPitch = Math.max(-1.42, Math.min(1.42, cam.targetPitch + dy * 0.0062));
    });

    canvas.addEventListener("pointerdown", (e) => {
      if (!interactiveMode) return;
      cam.dragging = true;
      cam.autoOrbit = false;
      cam.lastX = e.clientX;
      cam.lastY = e.clientY;
      canvas.setPointerCapture(e.pointerId);
    });

    const endDrag = () => { cam.dragging = false; };
    canvas.addEventListener("pointerup", endDrag);
    canvas.addEventListener("pointercancel", endDrag);

    canvas.addEventListener(
      "wheel",
      (e) => {
        if (!interactiveMode) return;
        e.preventDefault();
        const factor = Math.exp(e.deltaY * 0.0012);
        cam.targetDist = Math.max(cam.minDist, Math.min(cam.maxDist, cam.targetDist * factor));
      },
      { passive: false }
    );

    canvas.addEventListener(
      "touchstart",
      (e) => {
        if (!interactiveMode || e.touches.length !== 2) return;
        cam.pinchDist = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      },
      { passive: true }
    );

    canvas.addEventListener(
      "touchmove",
      (e) => {
        if (!interactiveMode || e.touches.length !== 2) return;
        const d = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        if (cam.pinchDist > 0) {
          cam.targetDist = Math.max(cam.minDist, Math.min(cam.maxDist, cam.targetDist * (cam.pinchDist / Math.max(1, d))));
        }
        cam.pinchDist = d;
      },
      { passive: true }
    );

    window.addEventListener("resize", () => applyResolution(dynamicScale));

    function setPreset(name) {
      if (name === "schwarzschild") {
        opts.centaurusMode = false;
        opts.ehtMode = false;
        opts.showFlares = false;
        opts.showDisk = true;
        opts.showJets = false;
        cam.targetYaw = 0.0;
        cam.targetPitch = 0.15;
        cam.targetDist = 22.5;
        cam.autoOrbit = true;
      } else if (name === "m87") {
        opts.centaurusMode = false;
        opts.ehtMode = true;
        opts.showFlares = false;
        opts.showDisk = true;
        opts.showJets = false;
        cam.targetYaw = 0.0;
        cam.targetPitch = 0.15;
        cam.targetDist = 22.5;
        cam.autoOrbit = true;
      } else if (name === "jwst") {
        opts.centaurusMode = false;
        opts.ehtMode = false;
        opts.showDisk = true;
        opts.showJets = false;
        opts.showFlares = true;
        cam.targetYaw = 0.34;
        cam.targetPitch = 0.14;
        cam.targetDist = 14.2;
        cam.autoOrbit = true;
      } else if (name === "centaurus") {
        opts.centaurusMode = true;
        opts.ehtMode = false;
        opts.showDisk = true;
        opts.showJets = true;
        opts.showFlares = false;
        cam.targetYaw = 0.18;
        cam.targetPitch = 0.18;
        cam.targetDist = 27.5;
        cam.autoOrbit = true;
      } else if (name === "dive") {
        cam.targetYaw = 0.22;
        cam.targetPitch = 0.08;
        cam.targetDist = 8.4;
        cam.autoOrbit = true;
      } else if (name === "top") {
        cam.targetYaw = 0.0;
        cam.targetPitch = 1.28;
        cam.targetDist = 23.0;
        cam.autoOrbit = true;
      } else if (name === "wide") {
        cam.targetYaw = -0.35;
        cam.targetPitch = 0.22;
        cam.targetDist = 38.0;
        cam.autoOrbit = true;
      }
    }

    function zoomBy(multiplier) {
      cam.targetDist = Math.max(cam.minDist, Math.min(cam.maxDist, cam.targetDist * multiplier));
    }

    function setDistance(distRs) {
      cam.targetDist = Math.max(cam.minDist, Math.min(cam.maxDist, Number(distRs)));
    }

    function setActive(isStage6, snap = false) {
      const enteringStage6 = isStage6 && !interactiveMode;
      const leavingStage6 = !isStage6 && interactiveMode;
      interactiveMode = isStage6;
      canvas.hidden = false;
      canvas.classList.toggle("interactive-3d", isStage6);
      if (snap) {
        scene.warp = 0;
        if (isStage6) {
          cam.yaw = cam.targetYaw;
          cam.pitch = cam.targetPitch;
          cam.dist = cam.targetDist;
        }
        return;
      }
      if (enteringStage6 && !reducedMotion) {
        cam.dist = Math.max(cam.minDist, Math.min(cam.maxDist, scene.bhDist * 0.92));
        cam.pitch = Math.max(-1.2, Math.min(1.2, scene.bhPitch));
        cam.yaw = scene.bhYaw;
      } else if (leavingStage6 && !reducedMotion) {
        scene.bhX = 0.5;
        scene.bhY = 0.5;
        scene.bhDist = cam.dist;
        scene.bhPitch = cam.pitch;
        scene.bhYaw = cam.yaw;
        scene.bhA = 1.0;
      }
    }

    function setOption(key, val) {
      opts[key] = val;
      if (key === "quality") {
        dynamicScale = val === "ultra" ? 1.0 : 0.95;
        applyResolution(dynamicScale);
      }
    }

    function triggerWarp(direction = 1) {
      if (reducedMotion) return;
      scene.warp = Math.max(-1, Math.min(1, direction * 0.92));
      scene.targetSkyYaw += direction * 0.24;
      scene.targetSkyPitch = 0.05 + Math.sin(scene.targetSkyYaw * 1.7) * 0.06;
    }

    function setComposedTargets(cfg, viewW, viewH, snap = false) {
      const invW = 1 / Math.max(1, viewW);
      const invH = 1 / Math.max(1, viewH);

      if (cfg.earth) {
        scene.tEarthX = cfg.earth.cx * invW;
        scene.tEarthY = 1.0 - cfg.earth.cy * invH;
        scene.tEarthR = cfg.earth.r * invH;
        scene.tEarthA = cfg.earth.alpha ?? 1.0;
        scene.tEarthRotOffset = cfg.earth.rotOffset ?? 0.0;
        scene.tEarthTilt = cfg.earth.tilt ?? 0.0;
        scene.tEarthCrush = cfg.earth.crush ?? 0.0;
      } else {
        scene.tEarthA = 0.0;
        scene.tEarthCrush = 0.0;
      }

      if (cfg.bh) {
        scene.tBhX = cfg.bh.cx * invW;
        scene.tBhY = 1.0 - cfg.bh.cy * invH;
        scene.tBhDist = shadowPxToDist(cfg.bh.shadowPx, viewH);
        scene.tBhA = cfg.bh.alpha ?? 1.0;
        scene.tBhPitch = cfg.bh.pitch ?? 0.16;
        scene.tBhYaw = cfg.bh.yaw ?? 0.0;
        scene.tBhTiltZ = cfg.bh.tiltZ ?? -0.20;
        scene.bhShowDisk = cfg.bh.showDisk === false ? 0.0 : 1.0;
        scene.bhShowJets = cfg.bh.showJets ? 1.0 : 0.0;
        scene.bhShowFlares = cfg.bh.flares ?? (cfg.bh.showDisk === false || cfg.bh.ehtMode ? 0.0 : 0.45);
        scene.bhEhtMode = cfg.bh.ehtMode ? 1.0 : 0.0;
        scene.bhCentaurus = cfg.bh.centaurus ? 1.0 : 0.0;
      } else {
        scene.tBhA = 0.0;
      }

      if (cfg.bh2) {
        scene.tBh2X = cfg.bh2.cx * invW;
        scene.tBh2Y = 1.0 - cfg.bh2.cy * invH;
        scene.tBh2R = cfg.bh2.shadowPx * invH;
        scene.tBh2A = cfg.bh2.alpha ?? 1.0;
      } else {
        scene.tBh2A = 0.0;
      }

      if (!scene.initialized || snap) {
        scene.earthX = scene.tEarthX; scene.earthY = scene.tEarthY; scene.earthR = scene.tEarthR; scene.earthA = scene.tEarthA;
        scene.earthRotOffset = scene.tEarthRotOffset; scene.earthTilt = scene.tEarthTilt; scene.earthCrush = scene.tEarthCrush;
        scene.bhX = scene.tBhX; scene.bhY = scene.tBhY; scene.bhDist = scene.tBhDist; scene.bhA = scene.tBhA;
        scene.bhPitch = scene.tBhPitch; scene.bhYaw = scene.tBhYaw; scene.bhTiltZ = scene.tBhTiltZ;
        scene.bh2X = scene.tBh2X; scene.bh2Y = scene.tBh2Y; scene.bh2R = scene.tBh2R; scene.bh2A = scene.tBh2A;
        scene.warp = 0;
        scene.initialized = true;
      }
    }

    function executeDrawAndBloom() {
      if (!bloomReady) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform1f(u.uDirectOutput, 1.0);
        gl.drawArrays(gl.TRIANGLES, 0, 6);
        return;
      }

      // PASS 1: Render Full-Res HDR Scene into rtScene
      gl.bindFramebuffer(gl.FRAMEBUFFER, rtScene.fbo);
      gl.viewport(0, 0, rtScene.w, rtScene.h);
      gl.uniform1f(u.uDirectOutput, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      // PASS 2: Bright-Pass Extract + 1/4 Downsample into rtBloomA
      gl.bindFramebuffer(gl.FRAMEBUFFER, rtBloomA.fbo);
      gl.viewport(0, 0, rtBloomA.w, rtBloomA.h);
      gl.useProgram(progBright);
      bindQuad(progBright);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, rtScene.tex);
      gl.uniform1i(uBright.uSceneTex, 0);
      gl.uniform2f(uBright.uTexelSize, 1.0 / rtScene.w, 1.0 / rtScene.h);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      // PASS 3: Single-Iteration Wide Separable Gaussian Bloom (cuts 2 render-target passes/frame!)
      gl.useProgram(progBlur);
      bindQuad(progBlur);
      gl.uniform1i(uBlur.uTex, 0);
      const invBw = 1.0 / rtBloomA.w;
      const invBh = 1.0 / rtBloomA.h;

      gl.bindFramebuffer(gl.FRAMEBUFFER, rtBloomB.fbo);
      gl.bindTexture(gl.TEXTURE_2D, rtBloomA.tex);
      gl.uniform2f(uBlur.uDir, invBw * 1.75, 0.0);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      gl.bindFramebuffer(gl.FRAMEBUFFER, rtBloomA.fbo);
      gl.bindTexture(gl.TEXTURE_2D, rtBloomB.tex);
      gl.uniform2f(uBlur.uDir, 0.0, invBh * 1.75);
      gl.drawArrays(gl.TRIANGLES, 0, 6);

      // PASS 4: Composite Scene + Optical Bloom + ACES Filmic Tone Mapping to Screen
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(progComposite);
      bindQuad(progComposite);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, rtScene.tex);
      gl.uniform1i(uComp.uSceneTex, 0);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, rtBloomA.tex);
      gl.uniform1i(uComp.uBloomTex, 1);
      gl.drawArrays(gl.TRIANGLES, 0, 6);
    }

    function render(dt, elapsedS, rawFrameMs, viewW, viewH) {
      if (rawFrameMs > 1 && rawFrameMs < 250) {
        smoothMs = smoothMs * 0.88 + rawFrameMs * 0.12;
        if (opts.quality === "auto" && elapsedS - lastScaleAdjust > 0.55) {
          // Actively maintain silky ~60 FPS by smoothly scaling internal resolution if frame time > 18.4 ms
          if (smoothMs > 18.4 && dynamicScale > 0.64) {
            dynamicScale = Math.max(0.64, dynamicScale - 0.07);
            applyResolution(dynamicScale);
            lastScaleAdjust = elapsedS;
          } else if (smoothMs < 13.8 && dynamicScale < 1.0) {
            dynamicScale = Math.min(1.0, dynamicScale + 0.05);
            applyResolution(dynamicScale);
            lastScaleAdjust = elapsedS;
          }
        }
      }

      const kFast = reducedMotion ? 1.0 : 1 - Math.exp(-5.4 * dt);
      const kAlpha = reducedMotion ? 1.0 : 1 - Math.exp(-6.2 * dt);
      const kSky = reducedMotion ? 1.0 : 1 - Math.exp(-3.4 * dt);

      scene.warp *= Math.exp(-4.6 * dt);
      if (Math.abs(scene.warp) < 0.002) scene.warp = 0;

      const pTargetX = reducedMotion ? 0 : scene.tParallaxX;
      const pTargetY = reducedMotion ? 0 : scene.tParallaxY;
      scene.parallaxX += (pTargetX - scene.parallaxX) * (1 - Math.exp(-5.0 * dt));
      scene.parallaxY += (pTargetY - scene.parallaxY) * (1 - Math.exp(-5.0 * dt));

      if (!reducedMotion) {
        scene.earthRot += dt * 0.135;
      }

      gl.useProgram(progScene);
      bindQuad(progScene);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, noiseTex);
      gl.activeTexture(gl.TEXTURE1);
      gl.bindTexture(gl.TEXTURE_2D, detailTex);
      gl.uniform1i(u.uNoiseTex, 0);
      gl.uniform1i(u.uDetailTex, 1);

      gl.uniform1f(u.uTime, elapsedS);
      gl.uniform1f(u.uInteractiveMode, interactiveMode ? 1.0 : 0.0);
      gl.uniform1f(u.uWarp, scene.warp);
      gl.uniform2f(u.uParallax, scene.parallaxX, scene.parallaxY);

      // Pre-compute the 3 orbiting JWST flare positions ONCE per frame on CPU!
      const f0Ang = 0.55 + elapsedS * (0.42 / Math.pow(3.22 * 0.35, 1.15));
      const f1Ang = -0.42 + elapsedS * (0.42 / Math.pow(4.82 * 0.35, 1.15));
      const f2Ang = 2.35 + elapsedS * (0.42 / Math.pow(6.12 * 0.35, 1.15));
      gl.uniform4f(u.uFlare0, Math.cos(f0Ang) * 3.22, 0.24, Math.sin(f0Ang) * 3.22, 0.52 + 0.48 * Math.sin(elapsedS * 0.75));
      gl.uniform4f(u.uFlare1, Math.cos(f1Ang) * 4.82, 0.16, Math.sin(f1Ang) * 4.82, 0.52 + 0.48 * Math.sin(elapsedS * 1.03 + 2.4));
      gl.uniform4f(u.uFlare2, Math.cos(f2Ang) * 6.12, -0.20, Math.sin(f2Ang) * 6.12, 0.52 + 0.48 * Math.sin(elapsedS * 1.31 + 4.8));

      if (interactiveMode) {
        if (cam.autoOrbit && !cam.dragging && !reducedMotion) {
          cam.targetYaw += dt * 0.095;
        }
        const damp = reducedMotion ? 1.0 : 1 - Math.exp(-5.8 * dt);
        cam.yaw += (cam.targetYaw - cam.yaw) * damp;
        cam.pitch += (cam.targetPitch - cam.pitch) * damp;
        cam.dist += (cam.targetDist - cam.dist) * damp;

        const cp = Math.cos(cam.pitch), sp = Math.sin(cam.pitch);
        const cy = Math.cos(cam.yaw), sy = Math.sin(cam.yaw);
        const px = cam.dist * cp * sy;
        const py = cam.dist * sp;
        const pz = cam.dist * cp * cy;

        const invLen = 1 / Math.hypot(px, py, pz);
        const fx = -px * invLen, fy = -py * invLen, fz = -pz * invLen;
        let rx = -fz, ry = 0, rz = fx;
        const rLen = Math.hypot(rx, ry, rz) || 1;
        rx /= rLen; rz /= rLen;
        const ux = ry * fz - rz * fy;
        const uy = rz * fx - rx * fz;
        const uz = rx * fy - ry * fx;

        gl.uniformMatrix3fv(u.uDiskRot, false, diskRotDefault);
        gl.uniformMatrix3fv(u.uInvDiskRot, false, invDiskRotDefault);
        gl.uniform3f(u.uCamPos, px, py, pz);
        gl.uniform3f(u.uCamRight, rx, ry, rz);
        gl.uniform3f(u.uCamUp, ux, uy, uz);
        gl.uniform3f(u.uCamForward, fx, fy, fz);
        gl.uniform1f(u.uShowDisk, opts.showDisk ? 1.0 : 0.0);
        gl.uniform1f(u.uShowJets, opts.showJets ? 1.0 : 0.0);
        gl.uniform1f(u.uShowFlares, opts.showFlares ? 1.15 : 0.0);
        gl.uniform1f(u.uShowGalaxy, opts.showGalaxy ? 1.0 : 0.0);
        gl.uniform1f(u.uCentaurusMode, opts.centaurusMode ? 1.0 : 0.0);
        gl.uniform1f(u.uEhtMode, opts.ehtMode ? 1.0 : 0.0);
        gl.uniform1f(u.uStepScale, opts.quality === "ultra" ? 0.72 : 0.90);

        executeDrawAndBloom();

        return {
          distRs: cam.dist,
          fps: Math.min(60, Math.round(1000 / Math.max(smoothMs, 1))),
          autoOrbit: cam.autoOrbit,
        };
      }

      // STAGES 01–05 & Welcome Page
      scene.earthX += (scene.tEarthX - scene.earthX) * kFast;
      scene.earthY += (scene.tEarthY - scene.earthY) * kFast;
      scene.earthR += (scene.tEarthR - scene.earthR) * kFast;
      scene.earthA += (scene.tEarthA - scene.earthA) * kAlpha;
      scene.earthRotOffset += (scene.tEarthRotOffset - scene.earthRotOffset) * kFast;
      scene.earthTilt += (scene.tEarthTilt - scene.earthTilt) * kFast;
      scene.earthCrush += (scene.tEarthCrush - scene.earthCrush) * (reducedMotion ? 1.0 : 1 - Math.exp(-4.8 * dt));

      scene.bhX += (scene.tBhX - scene.bhX) * kFast;
      scene.bhY += (scene.tBhY - scene.bhY) * kFast;
      scene.bhDist += (scene.tBhDist - scene.bhDist) * kFast;
      scene.bhA += (scene.tBhA - scene.bhA) * kAlpha;
      scene.bhPitch += (scene.tBhPitch - scene.bhPitch) * kFast;
      scene.bhYaw += (scene.tBhYaw - scene.bhYaw) * kFast;
      scene.bhTiltZ += (scene.tBhTiltZ - scene.bhTiltZ) * kFast;

      scene.bh2X += (scene.tBh2X - scene.bh2X) * kFast;
      scene.bh2Y += (scene.tBh2Y - scene.bh2Y) * kFast;
      scene.bh2R += (scene.tBh2R - scene.bh2R) * kFast;
      scene.bh2A += (scene.tBh2A - scene.bh2A) * kAlpha;

      scene.skyYaw += (scene.targetSkyYaw - scene.skyYaw) * kSky;
      scene.skyPitch += (scene.targetSkyPitch - scene.skyPitch) * kSky;

      const syaw = scene.skyYaw + (reducedMotion ? 0 : Math.sin(elapsedS * 0.05) * 0.04) + scene.parallaxX * 0.032;
      const spitch = scene.skyPitch - scene.parallaxY * 0.024;
      const cp = Math.cos(spitch), sp = Math.sin(spitch);
      const cy = Math.cos(syaw), sy = Math.sin(syaw);
      const fx = -cp * sy, fy = -sp, fz = -cp * cy;
      let rx = -fz, ry = 0, rz = fx;
      const rLen = Math.hypot(rx, ry, rz) || 1;
      rx /= rLen; rz /= rLen;
      const ux = ry * fz - rz * fy;
      const uy = rz * fx - rx * fz;
      const uz = rx * fy - ry * fx;

      const diskRot = eulerXYZToMat3(0.04, 0.0, scene.bhTiltZ);
      const invDiskRot = transposeMat3(diskRot);
      gl.uniformMatrix3fv(u.uDiskRot, false, diskRot);
      gl.uniformMatrix3fv(u.uInvDiskRot, false, invDiskRot);

      gl.uniform3f(u.uCamPos, 0, 0, 20);
      gl.uniform3f(u.uCamRight, rx, ry, rz);
      gl.uniform3f(u.uCamUp, ux, uy, uz);
      gl.uniform3f(u.uCamForward, fx, fy, fz);

      const pxShift = scene.parallaxX * 0.0055;
      const pyShift = -scene.parallaxY * 0.0055;
      const effBhX = scene.bhX + pxShift;
      const effBhY = scene.bhY + pyShift;
      const effEarthX = scene.earthX + pxShift * 0.85;
      const effEarthY = scene.earthY + pyShift * 0.85;

      gl.uniform2f(u.uBhCenter, effBhX, effBhY);
      gl.uniform1f(u.uBhDist, scene.bhDist);
      gl.uniform1f(u.uBhAlpha, scene.bhA);
      gl.uniform1f(u.uBhPitch, scene.bhPitch - scene.parallaxY * 0.04);
      gl.uniform1f(u.uBhYaw, scene.bhYaw + scene.parallaxX * 0.06);
      gl.uniform1f(u.uShowDisk, scene.bhShowDisk);
      gl.uniform1f(u.uShowJets, scene.bhShowJets);
      gl.uniform1f(u.uShowFlares, scene.bhShowFlares);
      gl.uniform1f(u.uShowGalaxy, 1.0);
      gl.uniform1f(u.uCentaurusMode, scene.bhCentaurus);
      gl.uniform1f(u.uEhtMode, scene.bhEhtMode);
      gl.uniform1f(u.uStepScale, opts.quality === "ultra" ? 0.78 : 0.92);

      gl.uniform2f(u.uBh2Center, scene.bh2X + pxShift, scene.bh2Y + pyShift);
      gl.uniform1f(u.uBh2Radius, scene.bh2R);
      gl.uniform1f(u.uBh2Alpha, scene.bh2A);

      gl.uniform2f(u.uEarthCenter, effEarthX, effEarthY);
      gl.uniform1f(u.uEarthRadius, scene.earthR);
      gl.uniform1f(u.uEarthAlpha, scene.earthA);
      gl.uniform1f(u.uEarthRot, scene.earthRot + scene.earthRotOffset);
      gl.uniform1f(u.uEarthTilt, scene.earthTilt);
      gl.uniform1f(u.uEarthCrush, scene.earthCrush);

      executeDrawAndBloom();

      const w = viewW || window.innerWidth;
      const h = viewH || window.innerHeight;
      return {
        fps: Math.min(60, Math.round(1000 / Math.max(smoothMs, 1))),
        earthScreen: { cx: effEarthX * w, cy: (1.0 - effEarthY) * h, r: scene.earthR * h, alpha: scene.earthA },
        bhScreen: { cx: effBhX * w, cy: (1.0 - effBhY) * h, shadowPx: distToShadowPx(scene.bhDist, h), alpha: scene.bhA },
      };
    }

    applyResolution(dynamicScale);

    return {
      setActive,
      setPreset,
      zoomBy,
      setDistance,
      setOption,
      setComposedTargets,
      triggerWarp,
      render,
      getCam: () => cam,
      getOpts: () => opts,
    };
  }

  window.createSchwarzschildShowcase = createSchwarzschildShowcase;
})();
