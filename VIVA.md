# EVENT HORIZON — Viva Preparation Guide (`VIVA.md`)

**Central Exhibition Question:** *Where does Newtonian mechanics explain what we see, and where do Schwarzschild General Relativity predictions differ?*

**Target Audience:** First-year CSE student presenting **EVENT HORIZON (Earth vs. a Schwarzschild Black Hole)** to physics and computer science faculty. Every equation below is traced directly to the live JavaScript / Python / GLSL source file and function that computes it.

---

## 0. Project Purpose, Architecture & Honest Scope

### Why Black Holes?
Black holes are the cleanest laboratory in nature for contrasting **Newtonian gravity** (weak-field limit, $R_s/r \ll 1$) against **Einstein's General Relativity** (exterior Schwarzschild metric for an isolated, uncharged, non-rotating mass). On Earth, $R_s/R_\oplus \approx 1.39 \times 10^{-9}$, so Newtonian mechanics matches experiments to 9 decimal places; near $r \sim 1\text{–}6\,R_s$, clocks slow dramatically, light bends strongly, and circular orbits lose stability at the ISCO ($3\,R_s$).

### Code & Computational Provenance (What Runs Where)
| Layer | File(s) | Role | Method |
|---|---|---|---|
| **Live SI Physics Engine** | `static/physics_lab.js` (`window.HorizonPhysics`) | All live browser calculations, Velocity Verlet orbit integrator, RK4 photon tracer, OLS slope fitting, RK4 perturbation solver | Analytic SI + Numerical (Verlet / RK4), 100% offline |
| **Scientific Plotter** | `static/lab_charts.js` (`window.HorizonCharts`) | Renders all 19 scientific graphs + top-down orbit/photon/Einstein-ring/perturbation canvases | Canvas 2D |
| **Experiments, Ch. 07 & Tour** | `static/lab_ui.js` (`window.HorizonLab`) | Collapsible Physics Lab drawer (3 depth levels), Exp 01–09, Ch. 07 stage, 7-stage Guided Tour | DOM |
| **Core Exhibition Controller** | `static/app.js` | Stage routing (Ch. 01–07), unified active model state (`getActiveModel`), 2D HUD overlays, Physics & Papers dossier, hover glossary | Single `requestAnimationFrame` loop |
| **Real-Time 3D Renderer** | `static/schwarzschild3d.js` | 3D Earth globe + 128-step approximate Schwarzschild gravitational lensing ray-marcher, procedural accretion disk, Doppler beaming, procedural polar jets | WebGL GLSL fragment shaders (in dimensionless $R_s$ units) |
| **Python SI Engine & Server** | `physics_formulas.py`, `physics_engine.py`, `app.py` | Independent SI verification, local offline HTTP server, WSGI Vercel entrypoint, `/api/*` JSON endpoints | Python 3 + NumPy |

> **Important Viva Disclaimer:** A numerical simulation is **not** an independent experimental proof of General Relativity. Matching our JS and Python outputs verifies **implementation consistency**, and step refinement verifies **numerical convergence**. Empirical confirmation comes strictly from external peer-reviewed observations (Pound–Rebka 1960, GPS Ashby 2003, LIGO GW150914, ESO GRAVITY S2 2018, EHT M87* 2019 & Sgr A* 2022, JWST 2025).

### Claims to Avoid During the Viva
- Do **not** claim the 3D shader is a spinning Kerr metric or a magnetohydrodynamic (GRMHD) plasma solver — it uses approximate non-rotating Schwarzschild ray-marching with procedural turbulence and jets.
- Do **not** claim ISCO ($3\,R_s$) is where spaghettification begins — ISCO is an orbital stability boundary ($V'' = 0$), while tidal disruption depends on object size, self-gravity, and tensile strength.
- Do **not** claim $2 R_s / b$ is the Einstein ring angle — it is the weak-field light-bending angle; the thin-lens Einstein ring is $\theta_E = \sqrt{4GM D_{LS}/(c^2 D_L D_S)}$.
- Do **not** claim a stationary clock or rocket launcher can sit at $r = 1\,R_s$ — both require infinite proper acceleration and are explicitly rejected at $r \le R_s$.

---

## Chapter 01 · Spatial Scale & Gravitational Collapse

- **Objective:** Compare Earth ($R_\oplus = 6{,}371\text{ km}$, $R_{s,\oplus} = 8.87\text{ mm}$) with a stellar black hole ($10\,M_\odot \Rightarrow R_s = 29.53\text{ km}$), demonstrate hypothetical spherical compression (**Exp 01**), and prove Newton's Shell Theorem (**Exp 01B**).
- **Key Equations & Derivation:**
  - Schwarzschild radius: $R_s = \dfrac{2GM}{c^2}$, Photon Sphere: $r_{\text{ph}} = 1.5\,R_s$, ISCO: $r_{\text{ISCO}} = 3\,R_s$.
  - Newtonian escape energy: $\frac{1}{2}mv^2 - \frac{GMm}{R} = 0 \implies v_{\text{esc}} = \sqrt{\frac{2GM}{R}}$.
  - Surface field: $g_{\text{surf}} = \frac{GM}{R^2}$; Compactness: $C = \frac{R_s}{R}$; Mean geometric density: $\bar{\rho} = \frac{3M}{4\pi R^3}$.
- **Code to Open:** `static/physics_lab.js` → `schwarzschildRadius`, `compressRadiusFromLogT`, `evaluateCompressEarth`; `physics_formulas.py` → `schwarzschild_radius`.
- **Live Procedure & Expected Readings:**
  1. Set $10\,M_\odot \Rightarrow R_s = 29.53\text{ km}$, $r_{\text{ph}} = 44.30\text{ km}$, $r_{\text{ISCO}} = 88.60\text{ km}$. Set $50\,M_\odot \Rightarrow (147.67, 221.50, 443.00)\text{ km}$.
  2. Open **Experiments → Exp 01**: check Earth compression at $6{,}371, 1{,}000, 100, 1\text{ km}, 1\text{ m} \Rightarrow v_{\text{esc}} \approx 11.19, 28.23, 89.29, 892.9, 28{,}235\text{ km/s}$, and exact horizon limit at $R_s = 8.87\text{ mm}$ (`Horizon reached`).
  3. Switch to **Exp 01B** and click **Halve R**: surface gravity increases $4\times$, $v_{\text{esc}}$ increases $\sqrt{2}\times$, while the detector at $10{,}000\text{ km}$ stays locked at $3.986\text{ m/s}^2$ ($0.406\,g$).
- **Limitations:** Compression is a thought experiment; real Earth is supported by electromagnetic electron pressure. Visual side-by-side Earth and Black Hole are not drawn to mutual linear scale.

### Chapter 01 Viva Q&A
1. **Q: Why does Earth have an $8.87\text{ mm}$ Schwarzschild radius if Earth is not a black hole?**
   **A:** Every mass $M$ has a characteristic length $2GM/c^2$. For Earth, all $5.9722 \times 10^{24}\text{ kg}$ lies spread across $6{,}371\text{ km} \gg 8.87\text{ mm}$, so no event horizon exists unless that mass were compressed inside $8.87\text{ mm}$.
2. **Q: Why does doubling mass double $R_s$?**
   **A:** Because $R_s = (2G/c^2)M$ is strictly linear in $M$ ($2G/c^2 \approx 1.485 \times 10^{-27}\text{ m/kg}$).
3. **Q: If the Sun instantly became a $1\,M_\odot$ black hole ($R_s \approx 2.95\text{ km}$), would Earth be sucked in?**
   **A:** No. By Newton's Shell Theorem (and Birkhoff's theorem in GR), the exterior gravitational field of a spherical mass depends only on total mass $M$ and radial distance $r$. At $1\text{ AU}$, Earth's orbit would remain unchanged, though sunlight would cease.
4. **Q: Does setting $\frac{1}{2}mc^2 = GMm/R$ prove the relativistic event horizon?**
   **A:** No. That Newtonian coincidence yields the same coordinate expression $2GM/c^2$, but Newtonian kinetic energy is invalid at $v \to c$. The true horizon comes from the Schwarzschild metric component $g_{tt} = -(1 - R_s/r)$ vanishing at $r = R_s$.
5. **Q: Why do we use a logarithmic slider $R = R_{\text{init}}(R_s/R_{\text{init}})^t$?**
   **A:** Because $R$ spans 9 orders of magnitude ($6.371 \times 10^6\text{ m}$ down to $8.87 \times 10^{-3}\text{ m}$). A linear slider would jump past $1\text{ km}$ to $R_s$ in a single pixel; logarithmic mapping gives smooth control and snaps exact $t = 1$ to `RS_EARTH_EXACT_M`.

---

## Chapter 02 · Escape Velocity & Orbital Mechanics

- **Objective:** Distinguish massive rockets ($v < c$) from radially outward photons ($c$), reject stationary launchers at $r \le R_s$, and numerically integrate Newtonian orbits with **Velocity Verlet** (**Exp 02 / 02B**).
- **Key Equations & Derivation:**
  - Circular speed: $\frac{mv_c^2}{r_0} = \frac{GMm}{r_0^2} \implies v_c = \sqrt{\frac{GM}{r_0}}$, $v_{\text{esc}} = \sqrt{2}\,v_c = \frac{c}{\sqrt{q}}$ ($q > 1$).
  - Kepler circular period: $T_0 = 2\pi\sqrt{r_0^3 / (GM)}$.
  - Specific conserved quantities: $E = \frac{1}{2}v^2 - \frac{GM}{r}$ and $h = x v_y - y v_x$ ($\mathbf{r} \times \mathbf{F} = 0$).
- **Code to Open:** `static/physics_lab.js` → `evaluateRadialEscape`, `createVerletOrbitState`, `stepVerletOrbit`, `runVerletConvergenceTest`; `physics_formulas.py` → `escape_velocity`.
- **Live Procedure & Expected Readings:**
  1. Launch rockets at $11.2\text{ km/s}$ (escapes Earth only), $211{,}985\text{ km/s}$ ($q = 2$ threshold), and switch to **Photon (c)** to see outward light escape from $r > R_s$ while $1\,R_s$ remains unavailable.
  2. Open **Experiments → Exp 02** ($q_0 = 100$): test $s = v/v_c \in \{0.8, 1.0, 1.2, \sqrt{2}, 1.6\} \Rightarrow$ inner ellipse, circle, outer ellipse, parabola, hyperbola.
  3. Open **Exp 02B → Run 4-Step Convergence Test**: return-position error drops as $0.826\% \to 0.0331\% \to 0.00827\% \to 0.000331\%$ across $100, 500, 1000, 5000$ steps per $T_0$ (exact 2nd-order $\mathcal{O}(\Delta t^2)$ scaling: $10\times$ smaller $\Delta t \implies 100\times$ smaller error).
- **Limitations:** Exp 02 uses a Newtonian point-mass force law valid only in the weak field; an educational cutoff stops trajectories at $20\,R_s$.

### Chapter 02 Viva Q&A
1. **Q: Why does our code reject escape velocity at $r \le R_s$ instead of returning $c$?**
   **A:** At $r = R_s$, the horizon is a null surface; no physical stationary platform or rocket can remain at rest there to launch a projectile. Returning `available: false` (and raising `ValueError` in Python) prevents conflating a causal boundary with an attainable launch speed.
2. **Q: Why use Velocity Verlet instead of basic forward Euler for orbits?**
   **A:** Euler adds artificial energy every step, causing circular orbits to spiral outward. Velocity Verlet is time-reversible and symplectic: energy oscillates boundedly with $\mathcal{O}(\Delta t^2)$ accuracy and exact angular momentum conservation ($\sim 10^{-14}$ relative drift).
3. **Q: How is the orbital period measured in Exp 02B without cheating from $T_0$?**
   **A:** We detect a same-direction crossing of the positive $x$-axis ($y$ changing from $<0$ to $\ge 0$ with $x>0, v_y>0$) after sweeping $> 1.25\pi$ radians, then linearly interpolate the exact crossing time between the two bracketing steps.
4. **Q: Why can't a massive rocket use the speed $c$?**
   **A:** In Special Relativity, accelerating any nonzero rest mass to $c$ requires infinite energy ($\gamma \to \infty$). Only massless photons propagate at $c$, so we separate **Rocket ($v < c$)** and **Photon ($c$)** modes.
5. **Q: Why is there a $20\,R_s$ cutoff in Exp 02?**
   **A:** It marks the weak-field domain boundary where Newtonian gravity stops being accurate and avoids numerical singularities near $r \to 0$. It is clearly labeled as an educational cutoff, not an event horizon.

---

## Chapter 03 · Tidal Gravity & Spaghettification

- **Objective:** Separate radial tidal stretching $\Delta a = \frac{2GML}{r^3}$ (primary) from gravitational field $g_N = \frac{GM}{r^2}$ and static hover acceleration $a_{\text{hover}} = \frac{g_N}{\sqrt{1 - 1/q}}$, measure power-law slopes (**Exp 03**), and compare stellar vs. supermassive black holes (**Exp 04**).
- **Key Equations & Derivation:**
  - $\Delta a \approx \left|\frac{dg_N}{dr}\right| L = \frac{2GML}{r^3}$ for $L \ll r$.
  - Substituting $r = q R_s = \frac{2qGM}{c^2}$ yields $\Delta a(q) = \frac{c^6 L}{4 q^3 G^2 M^2} \propto M^{-2}$.
- **Code to Open:** `static/physics_lab.js` → `evaluateTidalProfile`, `fitLogLogTidalSlopes`, `compareMassTideScaling`, `fitMassTideSlope`; `physics_engine.py` → `compute_gravity_tidal_profile`.
- **Live Procedure & Expected Readings:**
  1. Set $50\,M_\odot$, $L = 2\text{ m}$. Run **Exp 03 (4 Rₛ → 2 Rₛ)**: field jumps $1.939\text{B }g \to 7.755\text{B }g$ ($4\times$, OLS slope $-2.000$), while tide jumps $13{,}130\,g \to 105{,}038\,g$ ($8\times$, OLS slope $-3.000$). Earth's surface 2 m tide is nonzero ($6.29 \times 10^{-7}\,g$).
  2. Open **Exp 04**: compare $10\,M_\odot$ vs. $50\,M_\odot$ at fixed $q = 2$: $5\times$ mass gives $25\times$ weaker tide ($2{,}625{,}945\,g \to 105{,}038\,g$, slope $-2.000$). Sgr A* at $q = 2$ gives $1.42 \times 10^{-5}\,g$; M87* gives $6.22 \times 10^{-12}\,g$. Switch to **Lock Fixed Physical $r$**: $5\times$ mass gives $5\times$ stronger tide (slope $+1.000$).

### Chapter 03 Viva Q&A
1. **Q: Why does a freely falling astronaut feel weightless even where $g_N = 10^9\,g$?**
   **A:** By Einstein's Equivalence Principle, an accelerometer in free fall reads $0$ proper acceleration because it accelerates identically with the astronaut. What the astronaut physically feels is the **tidal differential** $\Delta a$ between head and feet, not $g_N$.
2. **Q: Why are supermassive black holes gentler at their horizons than stellar-mass black holes?**
   **A:** At fixed $q = r/R_s$, distance grows linearly with $M$ ($r \propto M$). Since tide scales as $M/r^3$, we get $M/M^3 = 1/M^2$. Increasing $M$ by $10^9\times$ cuts horizon tides by $10^{18}\times$.
3. **Q: Why did the earlier headline display confuse field and tide, and how did you fix it?**
   **A:** Showing $7.755\text{ billion }g$ as "tidal gravity" actually showed $GM/r^2$ (the field). We made the 2 m radial tidal differential $\Delta a$ ($105{,}038\,g$ at $50\,M_\odot, 2\,R_s$) the primary headline and labeled $g_N$ and $a_{\text{hover}}$ separately.
4. **Q: What is the difference between $g_N$ and static hover acceleration $a_{\text{hover}}$?**
   **A:** $g_N = GM/r^2$ is the Newtonian field scale. To actually hover motionless at radius $r > R_s$ in Schwarzschild spacetime, rocket thrust must supply $a_{\text{hover}} = \frac{GM}{r^2\sqrt{1 - R_s/r}}$, which diverges to $\infty$ at $r \to R_s$.
5. **Q: Why does your OLS slope fitter reject points with mixed masses or only one radius?**
   **A:** Power-law scaling $\Delta a \propto r^{-3}$ holds only when controlled variables ($M$ and $L$) are constant and at least two distinct radii are sampled. Hardcoding $-3$ would fake the experiment; real OLS enforces valid experimental design.

---

## Chapter 04 · Gravitational Time Dilation & Redshift

- **Objective:** Verify stationary Schwarzschild clock rates (**Exp 05**), distinguish fixed-$q$ vs. fixed-$r$ behavior, enforce the $r \le R_s$ guard, and measure gravitational redshift (**Exp 06**).
- **Key Equations & Derivation:**
  - From $ds^2 = -\left(1 - \frac{R_s}{r}\right)c^2 dt^2$ for $dr = d\theta = d\phi = 0$: $\frac{d\tau}{dt} = f = \sqrt{1 - \frac{R_s}{r}} = \sqrt{1 - \frac{1}{q}}$ ($q > 1$).
  - Gravitational redshift: $\nu_{\text{obs}} = \nu_{\text{emit}} f$, $\lambda_{\text{obs}} = \lambda_{\text{emit}}/f$, $z = \frac{1}{f} - 1$.
- **Code to Open:** `static/physics_lab.js` → `stationaryClockFactor`, `evaluateGravitationalRedshift`; `physics_engine.py` → `evaluate_clock_mode`.
- **Live Procedure & Expected Readings:**
  1. **Exp 05 Checkpoints (60 s ref):** $q = 10, 5, 3, 2, 1.5, 1.1, 1.01 \Rightarrow 56.92, 53.67, 48.99, 42.43, 34.64, 18.09, 5.97\text{ s}$.
  2. **Fixed $r = 100\text{ km}$:** $5\,M_\odot \Rightarrow 55.39\text{ s}$; $10\,M_\odot \Rightarrow 50.37\text{ s}$. Test $r = 25\text{ km}$ at $10\,M_\odot \Rightarrow$ cleanly rejected ($25 < 29.53\text{ km}$).
  3. **Exp 06 Redshift ($\lambda_{\text{emit}} = 550\text{ nm}$ green):** at $q = 2 \Rightarrow \lambda_{\text{obs}} = 777.82\text{ nm}$, $z = 0.4142$ (**Infrared** — explicitly labeled invisible).

### Chapter 04 Viva Q&A
1. **Q: Does an observer hovering at $q = 2$ feel time moving slowly?**
   **A:** No. Their own wristwatch ticks normally at 1 second per second. Time dilation is only observed when comparing signals or reuniting clocks at different gravitational potentials.
2. **Q: Why does mass cancel out in Fixed-$q$ mode but matter in Fixed-$r$ mode?**
   **A:** Because $f = \sqrt{1 - 1/q}$ depends solely on the ratio $q = r/R_s$. At fixed physical $r = 100\text{ km}$, doubling mass doubles $R_s$, shrinking $q = r/R_s$ and slowing the clock.
3. **Q: Why is Earth only an approximation to a distant reference clock?**
   **A:** Earth has its own shallow potential well ($R_{s,\oplus}/R_\oplus \approx 1.39 \times 10^{-9}$), making surface clocks tick slower than infinity by $-0.022\text{ s/year}$ (and GPS satellites need $+38.6\,\mu\text{s/day}$ correction).
4. **Q: Does light slow down as it redshifts climbing out of a black hole?**
   **A:** No. Every local inertial observer measures light moving at exact $c$. Redshift lowers the photon's frequency $\nu$ and energy $h\nu$ (stretching wavelength $\lambda = c/\nu$) relative to the distant receiver.
5. **Q: Does a freely falling astronaut freeze forever at the horizon on their own watch?**
   **A:** No! The $\sqrt{1 - 1/q}$ formula applies only to *stationary* clocks. A freely falling astronaut crosses $r = R_s$ in finite proper time and reaches the singularity shortly after.

---

## Chapter 05 · Anatomy, Null Geodesics & Light Bending

- **Objective:** Numerically integrate Schwarzschild null geodesics via RK4 from infinity (**Exp 07**), bracket the critical capture impact parameter $B_{\text{crit}} = 3\sqrt{3}/2 \approx 2.598076$ (**Exp 08**), and separate strong-field shadow lensing from a thin-lens Einstein ring.
- **Key Equations & Derivation:**
  - Setting $w = R_s / r$: $\frac{d^2 w}{d\phi^2} + w = \frac{3}{2}w^2$, initial conditions $w(0) = 0, w'(0) = 1/B$ ($B = b/R_s$).
  - First integral (validation invariant): $(w')^2 + w^2 - w^3 = 1/B^2$.
  - Weak-field bending: $\Delta\theta_{\text{weak}} = \frac{4GM}{c^2 b} = \frac{2}{B}\text{ rad}$.
- **Code to Open:** `static/physics_lab.js` → `tracePhotonFromInfinity`, `computeThinLensEinsteinRing`; `physics_engine.py` → `trace_single_photon_from_infinity`.
- **Live Procedure & Expected Readings:**
  1. **Exp 07:** Fire $B = 500, 100, 50, 10 \Rightarrow$ (weak, RK4) pairs $(0.229^\circ, 0.230^\circ)$, $(1.146^\circ, 1.163^\circ)$, $(2.292^\circ, 2.362^\circ)$, $(11.459^\circ, 13.530^\circ / 0.2361\text{ rad})$. Invariant drift $< 10^{-8}$.
  2. **Exp 08:** Verify $B = 2.59$ captures and $B = 2.61$ scatters; click **Binary Search Step** repeatedly to converge toward $2.598076$.
  3. **Einstein Ring Inset:** Click **Quadruple Mass** and verify $\theta_E$ doubles ($\theta_E \propto \sqrt{M}$).

### Chapter 05 Viva Q&A
1. **Q: Why is the black hole shadow radius $2.598\,R_s$ instead of $1.0\,R_s$ or $1.5\,R_s$?**
   **A:** Gravitational lensing pulls incoming photons inward. Any ray arriving from infinity with asymptotic impact parameter $b < \frac{3\sqrt{3}}{2}R_s \approx 2.598\,R_s$ spirals inside the $1.5\,R_s$ photon sphere and is captured, casting an apparent shadow $2.598\times$ wider than $R_s$.
2. **Q: How do you know your RK4 photon integrator isn't drifting numerically?**
   **A:** Every step checks the exact conserved geodesic invariant $I = (w')^2 + w^2 - w^3$ against $1/B^2$ (keeping relative drift $< 10^{-7}$), and halving step $h$ leaves $\Delta\theta$ unchanged to $< 10^{-7}\text{ rad}$.
3. **Q: What is the difference between impact parameter $b$ and closest approach $r_{\min}$?**
   **A:** $b$ is the perpendicular offset of the incoming ray far from the black hole ($r \to \infty$). Because gravity bends the ray inward, closest approach $r_{\min}$ is always smaller than $b$ (for $B \to 2.598^+$, $r_{\min} \to 1.5\,R_s$).
4. **Q: Why did you choose RK4 over Verlet for photon trajectories?**
   **A:** The Binet equation $w'' = 1.5w^2 - w$ has sharp strong-field curvature near $w = 2/3$ and requires high single-pass angular accuracy for exit-angle interpolation $\phi_{\text{exit}} - \pi$. RK4 achieves $\mathcal{O}(h^4)$ local accuracy with minimal steps.
5. **Q: How does an Einstein ring differ from the black hole shadow?**
   **A:** A thin-lens Einstein ring is a weak-field optical image of a background star aligned behind a lens at distance $D_L$ ($\theta_E \propto \sqrt{M}$). The black hole shadow is a strong-field capture silhouette of diameter $\sim 5.2\,R_s$ ($\propto M$).

---

## Chapter 06 · Interactive 3D Schwarzschild Horizon

- **Objective:** Inspect 3D gravitational lensing of an accretion disk, Doppler beaming, and verified astrophysical presets (**Custom Stellar**, **Sgr A*** $4.297\times 10^6\,M_\odot$, **Centaurus A** $5.5\times 10^7\,M_\odot$, **M87*** $6.5\times 10^9\,M_\odot$) with consistent physical telemetry.
- **Code to Open:** `static/schwarzschild3d.js` (`SCENE_FRAG_SRC`, `setPreset`); `static/app.js` (`getActiveModel`, `selectStage6Preset`, Stage 6 HUD update).
- **Expected Readings:**
  - **Sgr A*** at $14.2\,R_s \Rightarrow R_s \approx 12.69\text{M km}$, camera distance $\approx 180.2\text{M km}$ ($\sim 1.20\text{ AU}$).
  - **Centaurus A** at $27.5\,R_s \Rightarrow r \approx 4.47\text{B km}$ ($\sim 29.9\text{ AU}$).
  - Switching back to **Schwarzschild** restores the user's previous stellar slider mass (e.g. $10\,M_\odot$) without clamping or corruption.

### Chapter 06 Viva Q&A
1. **Q: Why does the accretion disk appear bent both above and below the black hole?**
   **A:** Light from the back side of the disk is deflected upward over the north pole and downward under the south pole by spacetime curvature (Luminet 1979).
2. **Q: Why is one side of the disk brighter and bluer than the other?**
   **A:** Relativistic Doppler beaming: plasma rotating toward the camera is frequency-boosted and intensity-beamed, while receding plasma is dimmed and redshifted.
3. **Q: How do you avoid WebGL floating-point precision loss for M87*'s billions of kilometers?**
   **A:** The GPU shader always renders in dimensionless $R_s$ coordinates (camera distance $4.8\text{–}54\,R_s$). Physical km, AU, tides, and clock rates are computed separately in IEEE-754 double precision in `app.js` / `physics_lab.js` from exact `glInfo.distRs`.
4. **Q: Are real Sgr A* and M87* strictly Schwarzschild black holes?**
   **A:** Astrophysical black holes almost certainly have angular momentum (described by the **Kerr** metric, which shifts the ISCO and makes the shadow slightly asymmetric). Our 3D view explicitly discloses using non-rotating Schwarzschild geometry with verified peer-reviewed masses.
5. **Q: What does the "Stat. 60s" readout in the 3D HUD represent?**
   **A:** It is the proper time on a *hypothetical stationary clock* hovering at the current camera radius $q$, not the proper time of a moving or diving camera.

---

## Chapter 07 · Beyond Newton (Effective Potential & ISCO)

- **Objective:** Answer the central exhibition question directly by comparing Newtonian ($k=0$) and Schwarzschild ($k=1$) dimensionless effective potentials $V(q)$ at fixed circular $j^2$ and running live RK4 radial perturbations (**Exp 09**).
- **Key Equations & Derivation:**
  - $V(q) = -\frac{1}{2q} + \frac{j^2}{2q^2} - \frac{k j^2}{2q^3}$, where $q = r/R_s$, $j = h/(c R_s)$.
  - Circular equilibrium $V'(q_0) = 0 \implies j^2 = \frac{q_0^2}{2q_0 - 3k}$ (held **fixed** during differentiation and perturbation).
  - Curvature: $V''(q_0) = \frac{q_0 - 3k}{q_0^3(2q_0 - 3k)}$.
  - Perturbation ODEs: $\frac{dq}{ds} = v$, $\frac{dv}{ds} = -\frac{1}{2q^2} + \frac{j^2}{q^3} - \frac{3kj^2}{2q^4}$, $\frac{d\phi}{ds} = \frac{j}{q^2}$, with $s = ct/R_s$ (Newton) and $s = c\tau/R_s$ (Schwarzschild proper time).
- **Code to Open:** `static/physics_lab.js` → `evaluateEffectivePotentialConfig`, `createPerturbationSim`, `stepPerturbationSim`; `static/lab_ui.js` → `renderCh7Stage`.
- **Expected Readings:**
  - $q_0 = 4$: GR stable ($V'' > 0$), Newton stable. Small perturbation oscillates smoothly.
  - $q_0 = 3$: GR **marginal** ($V'' = 0$, inflection point = ISCO), Newton stable.
  - $q_0 = 2.5$ or $2$: GR **unstable** ($V'' < 0$, local maximum — inward perturbation plunges to $1\,R_s$!), Newton still formally stable.
  - $q_0 \le 1.5$: GR rejects massive circular orbit initial condition ($2q_0 - 3 \le 0$).

### Chapter 07 Viva Q&A
1. **Q: Why does an ISCO exist at $3\,R_s$ in General Relativity when Newton has no ISCO?**
   **A:** In Newtonian mechanics, the centrifugal barrier $+j^2/(2q^2)$ always beats $-1/(2q)$ at small $q$, creating a stable valley at every radius. GR adds an attractive $-j^2/(2q^3)$ term that overwhelms the centrifugal barrier at small $q$. Below $3\,R_s$, the valley disappears completely.
2. **Q: Why must $j^2$ be held fixed when plotting $V(q)$ and taking $V''(q_0)$?**
   **A:** A radially perturbed test particle moves under a central force, so its specific angular momentum $j$ is strictly conserved. Varying $j$ with $q$ would compare different particles instead of testing the stability of one orbit.
3. **Q: Does an unstable circular orbit ($1.5 < q_0 < 3$) always plunge into the horizon when perturbed?**
   **A:** No! Sitting on a potential hilltop means an *inward* nudge ($-\Delta q$) rolls downhill into the horizon, whereas an *outward* nudge ($+\Delta q$) rolls outward to a wider turning radius before oscillating or turning back.
4. **Q: Why are the horizontal time axes labeled differently for Newton ($ct/R_s$) and GR ($c\tau/R_s$)?**
   **A:** Newtonian radial equations evolve in universal coordinate time $t$, whereas the Schwarzschild geodesic effective-potential equation is parameterized by the orbiting particle's own proper time $\tau$.
5. **Q: How do you verify that your analytic $V''(q_0)$ formula and RK4 perturbation solver are bug-free?**
   **A:** We cross-check analytic $V''(q_0)$ against a central finite difference $[V(q_0+\epsilon) - 2V(q_0) + V(q_0-\epsilon)]/\epsilon^2$ at fixed $j^2$ (agreement $< 10^{-7}$), and monitor Hamiltonian energy drift $|\frac{1}{2}v^2 + V(q) - E_0| < 10^{-9}$ throughout RK4 integration.
