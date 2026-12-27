# EVENT HORIZON — Physics Laboratory Manual (`EXPERIMENTS.md`)

**Interactive Exhibition:** *Earth vs. a Schwarzschild Black Hole*  
**Central Question:** *Where does Newtonian mechanics explain what we see, and where do Schwarzschild predictions differ?*

---

## 1. Offline Run & Verification Instructions

No internet connection is required for any simulation, graph, experiment, or automated test.

```bash
cd earth_vs_blackhole_app

# 1. Start the offline exhibition server (auto-opens http://127.0.0.1:8080)
.venv/bin/python app.py

# Or start without opening a browser / on a custom port:
.venv/bin/python app.py --port 8090 --no-browser

# 2. Run all automated JavaScript + Python scientific benchmarks (21 test groups)
node tests/test_physics_lab.js
.venv/bin/python tests/test_physics_python.py
```

*External Dependencies Note:* Core app, WebGL shaders, 2D canvas graphs, and all 11 experiments work 100% offline. Only clicking external DOI / arXiv / NASA outbound bibliography links inside **Physics & Papers** requires internet access.

---

## 2. Apparatus / Software & Constants

- **Software Modules:** `static/physics_lab.js` (SI engine), `static/lab_charts.js` (19 Canvas 2D graphs), `static/lab_ui.js` (Lab drawer, Ch. 07, Guided Tour), `static/schwarzschild3d.js` (WebGL 3D lensing), `physics_formulas.py` & `physics_engine.py` (Python verification).
- **SI Constants (CODATA 2022 / IAU 2015):** $G = 6.67430 \times 10^{-11}\text{ m}^3\text{kg}^{-1}\text{s}^{-2}$, $c = 299{,}792{,}458\text{ m/s}$, $M_\odot = 1.98847 \times 10^{30}\text{ kg}$, $M_\oplus = 5.9722 \times 10^{24}\text{ kg}$, $R_\oplus = 6.371 \times 10^6\text{ m}$, $g_{\text{ref}} = 9.81\text{ m/s}^2$.

---

## 3. Laboratory Experiments (Exp 01 – Exp 09)

### Experiment 01 & 01B · Gravitational Collapse & Fixed External Detector (Chapter 01)
- **Aim:** Measure how surface gravity $g_{\text{surf}}$, escape speed $v_{\text{esc}}$, and compactness $R_s/R$ evolve when Earth is compressed at constant mass toward $R_s = 8.87\text{ mm}$, while proving Newton's Shell Theorem with a fixed detector at $10{,}000\text{ km}$.
- **Variables:** Independent: hypothetical radius $R$. Controlled: $M_\oplus = 5.9722 \times 10^{24}\text{ kg}$, $r_{\text{det}} = 10{,}000\text{ km}$. Dependent: $g_{\text{surf}}$, $v_{\text{esc}}$, $C = R_s/R$, $g_{\text{det}}$.
- **Procedure:** Open **Ch. 01 → Experiments → Exp 01 / 01B**. Click presets `6,371 km`, `1,000 km`, `100 km`, `10 km`, `1 km`, `1 m`, and `Rₛ`. Inspect Graphs 1–3. Use **Halve R** in Exp 01B.
- **Observation Table (Verified Benchmarks + Blank Student Trial Columns):**

| Radius $R$ | Expected $v_{\text{esc}}$ (km/s) | Recorded $v_{\text{esc}}$ | Recorded $g_{\text{surf}}$ (m/s²) | Detector @ $10^4\text{ km}$ (m/s²) | Compactness $R_s/R$ |
|---|---:|---:|---:|---:|---:|
| $6{,}371\text{ km}$ | $11.19$ | | | $3.9860$ | |
| $1{,}000\text{ km}$ | $28.23$ | | | $3.9860$ | |
| $100\text{ km}$ | $89.29$ | | | $3.9860$ | |
| $10\text{ km}$ | $282.35$ | | | $3.9860$ | |
| $1\text{ km}$ | $892.9$ | | | $3.9860$ | |
| $1\text{ m}$ | $28{,}235$ | | | $3.9860$ | |
| $R_s = 8.87\text{ mm}$ | Limit $v_{\text{esc}} \to c$ | | Unavailable | $3.9860$ | $1.0000$ |

- **Precautions & Conclusion:** Do not treat compression as a real collapse simulation; stop stationary surface readouts at $R = R_s$. Halving $R$ multiplies $g_{\text{surf}}$ by $4\times$ and $v_{\text{esc}}$ by $\sqrt{2}\times$ while leaving exterior detector gravity invariant.

---

### Experiment 02 & 02B · Spacecraft Launch & Velocity Verlet Accuracy (Chapter 02)
- **Aim:** Classify Newtonian orbits across launch speed ratios $s = v/v_c$ at $q_0 = 100\,R_s$ and verify 2nd-order step convergence of Velocity Verlet.
- **Variables:** Independent: speed ratio $s$, launch angle, steps per $T_0$. Controlled: $M = 10\,M_\odot$, $q_0 = 100\,R_s$, cutoff $= 20\,R_s$. Dependent: conic class, measured period $T$, return-position error, energy/angular-momentum drift.
- **Procedure:** Open **Ch. 02 → Experiments → Exp 02**. Run presets `0.8`, `1.0`, `1.2`, `√2`, `1.6` (inspect Graphs 4–8). Switch to **Exp 02B** and click **Run 4-Step Convergence Test** (Graph 9).
- **Verified Convergence Results ($10\,M_\odot$, $q_0 = 100\,R_s$, $s = 1.0$):**

| Steps / $T_0$ | Expected Pos Error (%) | Measured Pos Error (%) | Max Angular Momentum Drift |
|---:|---:|---:|---:|
| $100$ | $0.826\%$ | | $< 10^{-12}$ |
| $500$ | $0.0331\%$ | | $< 10^{-12}$ |
| $1{,}000$ | $0.00827\%$ | | $< 10^{-12}$ |
| $5{,}000$ | $0.000331\%$ | | $< 10^{-12}$ |

- **Conclusion:** Reducing $\Delta t$ by $10\times$ cuts return-position error by $100\times$, confirming $\mathcal{O}(\Delta t^2)$ convergence while conserving angular momentum to machine precision.

---

### Experiment 03 & 04 · Inverse-Square Field vs. Inverse-Cube Tides & Mass Scaling (Chapter 03)
- **Aim:** Measure radial power-law slopes of $g_N \propto r^{-2}$ vs. $\Delta a \propto r^{-3}$ (**Exp 03**) and compare tidal danger across stellar to supermassive black holes under fixed-$q$ vs. fixed-$r$ locks (**Exp 04**).
- **Procedure:** Set $M = 50\,M_\odot$ in Ch. 01/03, open **Ch. 03 → Experiments → Exp 03**, click **Run 4 Rₛ → 2 Rₛ** (Graphs 10–11). Then open **Exp 04** and toggle **Lock Fixed q** vs. **Lock Fixed Physical r** (Graph 12).
- **Observation Table (Verified Benchmarks, $L = 2\text{ m}$):**

| Experiment / Object | Condition | Expected Field $g_N$ ($g$) | Expected Tide $\Delta a$ ($g$) | Recorded Value |
|---|---|---:|---:|---:|
| $50\,M_\odot$ @ $4\,R_s$ | Exp 03 | $1.939 \times 10^9$ | $13{,}130$ | |
| $50\,M_\odot$ @ $2\,R_s$ | Exp 03 ($4\times$ / $8\times$) | $7.755 \times 10^9$ | $105{,}038$ | |
| $10\,M_\odot$ | Exp 04, fixed $q = 2$ | $3.878 \times 10^{10}$ | $2{,}625{,}945$ | |
| $100\,M_\odot$ | Exp 04, fixed $q = 2$ | $3.878 \times 10^{9}$ | $26{,}259$ | |
| $1{,}000\,M_\odot$ | Exp 04, fixed $q = 2$ | $3.878 \times 10^{8}$ | $262.6$ | |
| Sagittarius A* ($4.297\times 10^6\,M_\odot$) | Exp 04, fixed $q = 2$ | $9.024 \times 10^{4}$ | $1.42 \times 10^{-5}$ | |
| M87* ($6.5\times 10^9\,M_\odot$) | Exp 04, fixed $q = 2$ | $59.66$ | $6.22 \times 10^{-12}$ | |

- **Conclusion:** OLS log-log fits yield $-2.000$ (field) and $-3.000$ (tide) vs. $r$; mass scaling yields $-2.000$ at fixed $q$ and $+1.000$ at fixed physical $r$.

---

### Experiment 05 & 06 · Stationary Clocks & Gravitational Redshift (Chapter 04)
- **Aim:** Verify $d\tau/dt = \sqrt{1 - 1/q}$ across fixed-$q$ and fixed-$r$ modes (**Exp 05**) and measure wavelength shift $\lambda_{\text{obs}} = \lambda_{\text{emit}}/f$ (**Exp 06**).
- **Procedure:** Open **Ch. 04 → Experiments → Exp 05**, click **Run All 60 s Checkpoints** and **Test 5 vs 10 M☉ @ 100 km** (Graph 13). Switch to **Exp 06** with $550\text{ nm}$ (Graphs 14–15).
- **Observation Table:**

| Checkpoint | Expected 60 s Clock (s) | Expected $\lambda_{\text{obs}}$ from 550 nm (nm) | Band | Recorded |
|---|---:|---:|---|---|
| $q = 10$ | $56.92$ | $579.75$ | Visible Yellow | |
| $q = 5$ | $53.67$ | $614.92$ | Visible Orange | |
| $q = 3$ | $48.99$ | $673.61$ | Visible Red | |
| $q = 2$ | $42.43$ | $777.82$ ($z=0.4142$) | Infrared (invisible) | |
| $q = 1.1$ | $18.09$ | $1{,}824.14$ | Infrared (invisible) | |
| $q = 1.01$ | $5.97$ | $5{,}527.43$ | Infrared (invisible) | |
| $10\,M_\odot$ @ $100\text{ km}$ | $50.37$ | — | Fixed-$r$ test | |

---

### Experiment 07 & 08 · Single Photon RK4 Lab & Critical Capture (Chapter 05)
- **Aim:** Measure strong-field vs. weak-field photon deflection (**Exp 07**) and bracket $B_{\text{crit}} = 3\sqrt{3}/2 \approx 2.598076$ via binary search (**Exp 08**).
- **Procedure:** Open **Ch. 05 → Experiments → Exp 07**, fire presets `500`, `100`, `50`, `10`, `2.61`, `2.59` (Graphs 16–17). Switch to **Exp 08** and run **Binary Search Step** 8–10 times.
- **Observation Table:**

| Impact Parameter $B = b/R_s$ | Weak $2/B$ (deg) | Numerical RK4 $\Delta\theta$ (deg) | Outcome | Recorded Invariant Drift |
|---:|---:|---:|---|---|
| $500$ | $0.229^\circ$ | $0.230^\circ$ | Scattered | |
| $100$ | $1.146^\circ$ | $1.163^\circ$ | Scattered | |
| $50$ | $2.292^\circ$ | $2.362^\circ$ | Scattered | |
| $10$ | $11.459^\circ$ | $13.530^\circ$ ($0.2361\text{ rad}$) | Scattered | |
| $2.61$ | — | Scattered | Scattered | |
| $2.59$ | — | Hidden | Captured | |

---

### Experiment 09 · Beyond Newton Radial Perturbation (Chapter 07)
- **Aim:** Contrast Newtonian ($k=0$) and Schwarzschild ($k=1$) orbital stability around circular radius $q_0$ by applying $\Delta q = \pm 0.01\,R_s$ at fixed $j^2$.
- **Procedure:** Navigate to **Ch. 07 (Beyond)**. Test $q_0 = 4, 3, 2.5, 2$. Click **Perturb −0.01** and **Perturb +0.01** (Graphs 18–19 + Orbital Overlay).
- **Observation Table:**

| $q_0$ ($R_s$) | Newtonian $V''(q_0)$ & Class | GR $V''(q_0)$ & Class | Inward $-\Delta q$ Outcome (GR) | Recorded Energy Drift $|\Delta E|$ |
|---:|---|---|---|---|
| $4.0$ | $>0$ (Stable) | $>0$ (Stable) | Bounded oscillation | |
| $3.0$ (ISCO) | $>0$ (Stable) | $0$ (Marginal) | Inflection / inward plunge | |
| $2.5$ | $>0$ (Stable) | $<0$ (Unstable) | Plunges to $1\,R_s$ | |
| $2.0$ | $>0$ (Stable) | $<0$ (Unstable) | Rapid plunge to $1\,R_s$ | |

---

## 4. Exhibition Delivery Scripts

### 60-Second Visitor Script
1. **Start on Ch. 01 (15 s):** "If you crushed all of Earth into an $8.87\text{ mm}$ marble, its escape speed would hit light speed. A $10\,M_\odot$ black hole packs 3.3 million Earths into a $29.5\text{ km}$ sphere — yet outside, its gravity obeys Newton's Shell Theorem."
2. **Jump to Ch. 03 / Ch. 04 (20 s):** "Up close, gravity stretches objects as $1/r^3$ (tidal shear) and slows clocks: 60 seconds on Earth equals only 42.4 seconds at $2\,R_s$, turning green 550 nm light into invisible 778 nm infrared."
3. **Finish on Ch. 07 → Ch. 06 (25 s):** "Newton says circular orbits stay stable at any distance. General Relativity bends the potential so every orbit inside $3\,R_s$ (the ISCO) collapses — which is why we see a sharp dark shadow and glowing accretion ring in real 3D."

### 5-Minute Teacher Presentation
1. **Min 1 (Ch. 01, Exp 01B):** State the central question; halve $R$ to show $4\times$ surface field vs. invariant $10{,}000\text{ km}$ detector.
2. **Min 2 (Ch. 02, Exp 02/02B):** Show Velocity Verlet conic orbits (`0.8`, `1.0`, `√2`) and the 4-step convergence table ($0.826\% \to 0.000331\%$).
3. **Min 3 (Ch. 03 & 04, Exp 03/04/06):** Show primary tidal readout ($4\times$ field vs. $8\times$ tide), why Sgr A*/M87* have tiny horizon tides ($\propto 1/M^2$), and 550 nm → 777.82 nm IR redshift.
4. **Min 4 (Ch. 05 & 07, Exp 07/09):** Fire $B = 10$ ($13.53^\circ$ vs. $11.46^\circ$) and $B = 2.59/2.61$, then perturb $q_0 = 2.5$ in Ch. 07 to show Newton oscillating while GR plunges.
5. **Min 5 (Ch. 06 & Sources):** Switch **Ch. 06** between Custom $10\,M_\odot$, Sgr A* ($180.2\text{M km}$ @ $14.2\,R_s$), and Centaurus A ($4.47\text{B km}$ @ $27.5\,R_s$), then open **Physics & Papers**.

### 10-Minute Technical Walkthrough (Code + Validation)
- Walk faculty through the 5-file modular separation: `physics_lab.js` (pure SI), `lab_charts.js` (19 Canvas 2D graphs), `lab_ui.js` (Lab/Ch. 07/Guided Tour), `schwarzschild3d.js` (GLSL shader), and `physics_formulas.py` (independent Python verification).
- Run `node tests/test_physics_lab.js` and `.venv/bin/python tests/test_physics_python.py` live in the terminal to show all 21 benchmark groups passing offline.
- Open **Physics & Papers** to demonstrate live synchronization with the active model mass, peer-reviewed bibliography (including NASA Anatomy, Cambridge DAMTP, Rice ASTR 565), and exact `physics_formulas.py` source.
