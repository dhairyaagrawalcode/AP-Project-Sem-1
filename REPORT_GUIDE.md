# Comparative Relativistic & Newtonian Study: Earth vs. a Schwarzschild Black Hole

This document summarizes the theoretical framework, SI-unit calculations, numerical verification tables (`output/observations.csv`, `output/earth_vs_blackhole_summary.csv`), and 300-DPI Matplotlib figures (`output/plots/01_*.png` – `04_*.png`) produced by this project.

---

## 1. Title
**Comparative Relativistic & Newtonian Study of Earth vs. a Schwarzschild Black Hole: Interactive Python Simulation and Data Analysis**

## 2. Abstract
This project investigates how fundamental physical observables—spatial scale, escape velocity, gravitational field strength, tidal forces, light deflection, and proper time—differ between **Earth** ($M_\oplus = 5.9722 \times 10^{24}\text{ kg}$, $R_\oplus = 6{,}371\text{ km}$) and a **stellar-mass Schwarzschild Black Hole** ($M = 1\text{–}100\,M_\odot$, baseline $10\,M_\odot$). Using a strict SI-unit Python module (`physics_formulas.py`, `NumPy`, `Pandas`, `Matplotlib`) coupled to a local interactive simulation and real-time 3D WebGL geodesic ray-marcher, we verify key predictions of General Relativity including gravitational time dilation ($d\tau/dt = \sqrt{1 - R_s/r}$), horizon escape barriers ($v_{\text{esc}} = c$ at $R_s$), tidal spaghettification inside the ISCO ($3\,R_s$), and null-geodesic light bending near the photon sphere ($1.5\,R_s$).

## 3. Objectives
1. Compute and compare Earth and Schwarzschild Black Hole observables in strict SI units (`m`, `kg`, `s`).
2. Build an offline interactive simulation across six chapters illustrating scale, escape velocity, tidal gravity, gravitational time dilation, light bending, and real-time 3D geodesic lensing.
3. Numerically verify gravitational time dilation over a $60\text{ s}$ distant coordinate interval and export structured CSV datasets using `Pandas`.
4. Generate high-resolution `Matplotlib` figures illustrating horizon scaling, escape velocity barriers, tidal forces, and clock dilation.

## 4. Theoretical Background & Governing Equations (Strict SI)
Physical constants (CODATA / IAU nominal):
- $G = 6.67430 \times 10^{-11}\text{ m}^3/(\text{kg}\cdot\text{s}^2)$
- $c = 299{,}792{,}458\text{ m/s}$
- $M_\odot = 1.98847 \times 10^{30}\text{ kg}$
- $M_\oplus = 5.9722 \times 10^{24}\text{ kg}, \quad R_\oplus = 6.371 \times 10^6\text{ m}, \quad g_\oplus = 9.81\text{ m/s}^2$

Equations implemented in `physics_formulas.py`:
1. **Schwarzschild Radius (Event Horizon):**
   $$R_s = \frac{2GM}{c^2}$$
2. **Characteristic Relativistic Radii:**
   $$r_{\text{ph}} = 1.5\,R_s \quad (\text{Photon Sphere}), \qquad r_{\text{ISCO}} = 3\,R_s \quad (\text{Innermost Stable Circular Orbit}), \qquad b_{\text{crit}} = \frac{3\sqrt{3}}{2}R_s \approx 2.60\,R_s$$
3. **Escape Velocity:**
   $$v_{\text{esc}}(r) = \sqrt{\frac{2GM}{r}} = c\sqrt{\frac{R_s}{r}}$$
4. **Gravitational Acceleration & Radial Tidal Stretch (across $\Delta r = 2\text{ m}$):**
   $$g(r) = \frac{GM}{r^2}, \qquad \Delta a(r) = \frac{2GM}{r^3}\Delta r$$
5. **Stationary Schwarzschild Clock Rate ($q = r/R_s > 1$):**
   $$\frac{d\tau}{dt} = \sqrt{1 - \frac{R_s}{r}} = \sqrt{1 - \frac{1}{q}}$$
6. **Light Deflection (Exact 2D Null Geodesic & Weak-Field Limit):**
   $$\frac{d^2u}{d\phi^2} + u = \frac{3}{2}R_s u^2 \quad (u = 1/r), \qquad \Delta\theta_{\text{weak}} \approx \frac{4GM}{c^2 b} = \frac{2R_s}{b}$$

## 5. System Architecture & Methodology
- **Core Physics Module (`physics_formulas.py` & `physics_engine.py`):** Pure SI-unit equations with strict horizon validation (`r <= Rs` rejected with `ValueError` / HTTP 400), RK4 null-geodesic integration, and automated unit verification.
- **Local Server (`app.py`):** Python standard library `ThreadingHTTPServer` serving the static offline UI and live JSON API (`/api/state`, `/api/launch`, `/api/gravity`, `/api/clocks`, `/api/rays`, `/api/physics-source`, `/api/export/observations.csv`, `/api/generate-plots`).
- **Visualization (`static/app.js` & `static/schwarzschild3d.js`):** Smooth 60 FPS HTML5 Canvas 2D comparisons (Chapters 1–5) plus pure native WebGL Schwarzschild ray-marching (Chapter 6).
- **Data Analysis (`generate_report_plots.py`):** `Pandas` CSV tables and 300-DPI `Matplotlib` figures saved to `output/`.

## 6. Earth vs. Black Hole Comparison Table (`10 M☉` Baseline)

| Metric | Earth (Surface) | Black Hole (`10 M☉`, at `2 Rs`) |
| :--- | :--- | :--- |
| **Mass** | $5.9722 \times 10^{24}\text{ kg}$ | $1.9885 \times 10^{31}\text{ kg}$ |
| **Schwarzschild Radius ($R_s$)** | **$8.87\text{ mm}$** (marble-sized) | **$29.5334\text{ km}$** |
| **Photon Sphere ($1.5\,R_s$)** | N/A | $44.30\text{ km}$ |
| **ISCO ($3.0\,R_s$)** | N/A | $88.60\text{ km}$ |
| **Escape Velocity** | $11.19\text{ km/s}$ ($0.0037\%\,c$) | $211{,}985\text{ km/s}$ ($70.71\%\,c$); $100\%\,c$ at $1\,R_s$ |
| **Gravitational Pull ($g$)** | $9.81\text{ m/s}^2$ ($1.0\,g$) | $3.80 \times 10^{11}\text{ m/s}^2$ ($\approx 38.8\text{ billion } g$) |
| **Tidal Stretch across $2\text{ m}$** | $6.17 \times 10^{-6}\text{ m/s}^2$ | $2.58 \times 10^{7}\text{ m/s}^2$ ($\approx 2.63\text{ million } g$) |
| **Clock Rate ($d\tau/dt$)** | $0.9999999993\times$ (loses $\sim 0.022\text{ s/yr}$) | $0.707107\times$ (**$42.43\text{ s}$** per $60\text{ s}$) |

## 7. Verified 60-Second Time Dilation Observation Table (`10 M☉`)
*(Exported directly to `output/observations.csv`)*

| Mass ($M_\odot$) | $R_s$ (km) | $q = r/R_s$ | $r$ (km) | Clock Rate | Predicted (s) | Simulated (s) | Abs Error (s) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| 10.0 | 29.5334 | 1.01 | 29.8287 | 0.099504 | **5.97** | 5.97 | $< 10^{-12}$ |
| 10.0 | 29.5334 | 1.50 | 44.3001 | 0.577350 | **34.64** | 34.64 | $< 10^{-12}$ |
| 10.0 | 29.5334 | 2.00 | 59.0668 | 0.707107 | **42.43** | 42.43 | $< 10^{-12}$ |
| 10.0 | 29.5334 | 3.00 | 88.6002 | 0.816497 | **48.99** | 48.99 | $< 10^{-12}$ |
| 10.0 | 29.5334 | 5.00 | 147.6670 | 0.894427 | **53.67** | 53.67 | $< 10^{-12}$ |
| 10.0 | 29.5334 | 10.00 | 295.3339 | 0.948683 | **56.92** | 56.92 | $< 10^{-12}$ |
| **5.0** | 14.7667 | 6.7720 | **100.00** | 0.923219 | **55.39** | 55.39 | $< 10^{-12}$ |
| **10.0** | 29.5334 | 3.3860 | **100.00** | 0.839444 | **50.37** | 50.37 | $< 10^{-12}$ |

## 8. Generated Figures (`output/plots/`)
1. **Figure 1:** `01_clock_dilation_curve.png` — Gravitational Time Dilation $d\tau/dt$ vs. $q$.
2. **Figure 2:** `02_escape_velocity_comparison.png` — Escape Velocity Comparison (Black Hole vs. Earth).
3. **Figure 3:** `03_tidal_spaghettification_force.png` — Radial Tidal Stretch Force Across $2\text{ m}$ (log scale).
4. **Figure 4:** `04_schwarzschild_radius_vs_mass.png` — Linear Scaling of $R_s$, Photon Sphere, and ISCO with Mass.

## 9. Key Experimental Findings
- **Scale & Density Contrast:** A $10\,M_\odot$ Black Hole packs $3.33 \times 10^6$ Earth masses inside a sphere of radius $29.53\text{ km}$, while Earth's own Schwarzschild radius is $8.87\text{ mm}$.
- **Fixed-$q$ Invariance vs. Fixed-$r$ Slowdown:** Doubling mass at fixed $q = 2$ leaves $d\tau/dt = 0.7071\times$ unchanged because $r$ scales proportionally with $R_s$. Holding physical radius fixed at $r = 100\text{ km}$ while increasing mass from $5\,M_\odot$ to $10\,M_\odot$ drops the 60 s clock reading from $55.39\text{ s}$ to $50.37\text{ s}$ as the Event Horizon expands closer to the clock.
- **Inverse-Square Mass Scaling of Horizon Tides:** At a fixed dimensionless ratio $q$, tidal stretch scales as $\Delta a \propto M / (q R_s)^3 \propto 1/M^2$, meaning smaller stellar black holes exert stronger tidal shear near their horizons than supermassive black holes.

## 10. Model Limitations
- Assumes a **non-rotating, uncharged Schwarzschild Black Hole** (no Kerr spin / frame dragging or ergosphere).
- Evaluates **stationary hovering clocks** rather than freely falling geodesic observers (whose kinematic Doppler shift combines with gravitational redshift).
- Uses 2D equatorial null-geodesic integration and real-time procedural WebGL ray-marching rather than full 4D Kerr radiative transfer.

## 11. Verified Observational Black Hole Benchmarks (Strict SI)

| Object | Observed Mass | Distance | Schwarzschild Radius ($R_s$) | $2\text{ m}$ Tidal Shear at $2\,R_s$ | Primary Peer-Reviewed Citation |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Planet Earth** | $5.9722 \times 10^{24}\text{ kg}$ | $0\text{ km}$ | $8.87\text{ mm}$ | $6.29 \times 10^{-7}\,g$ (surface) | Ashby (2003, *LRR*); Pound & Rebka (1960, *PRL*) |
| **Gaia BH1** | $9.62 \pm 0.18\,M_\odot$ | $478\text{ pc}$ | $28.41\text{ km}$ | $2.84 \times 10^{6}\,g$ | El-Badry et al. (2023, *MNRAS* 518, 1057) |
| **Cygnus X-1** | $21.2 \pm 2.2\,M_\odot$ | $2.22\text{ kpc}$ | $62.61\text{ km}$ | $5.84 \times 10^{5}\,g$ | Miller-Jones et al. (2021, *Science* 371, 1046) |
| **Gaia BH3** | $32.70 \pm 0.82\,M_\odot$ | $590.6\text{ pc}$ | $96.57\text{ km}$ | $2.46 \times 10^{5}\,g$ | Gaia Collab., Panuzzo et al. (2024, *A&A* 686, L2) |
| **GW150914** | $62 \pm 4\,M_\odot$ | $410\text{ Mpc}$ | $183.11\text{ km}$ | $6.83 \times 10^{4}\,g$ | Abbott et al. / LIGO (2016, *PRL* 116, 061102) |
| **GW190521** | $142^{+28}_{-16}\,M_\odot$ | $5.3\text{ Gpc}$ | $419.37\text{ km}$ | $1.30 \times 10^{4}\,g$ | Abbott et al. / LIGO (2020, *PRL* 125, 101102) |
| **Sagittarius A\*** | $4.297 \times 10^{6}\,M_\odot$ | $8{,}277\text{ pc}$ | $1.27 \times 10^{7}\text{ km}$ | $1.42 \times 10^{-5}\,g$ | GRAVITY (2022, *A&A* 657, L12); EHT (2022, *ApJL* 930) |
| **Centaurus A** | $(5.5 \pm 3.0) \times 10^{7}\,M_\odot$ | $3.8\text{ Mpc}$ | $1.62 \times 10^{8}\text{ km}$ | $8.68 \times 10^{-8}\,g$ | Janssen et al. / EHT (2021, *Nat. Astron.* 5, 1017) |
| **M87\*** | $(6.5 \pm 0.7) \times 10^{9}\,M_\odot$ | $16.8\text{ Mpc}$ | $1.92 \times 10^{10}\text{ km}$ ($128\text{ AU}$) | $6.22 \times 10^{-12}\,g$ | EHT Collaboration (2019, *ApJL* 875, L1) |
| **Holm 15A\*** | $(4.0 \pm 0.8) \times 10^{10}\,M_\odot$ | $\sim 216\text{ Mpc}$ | $1.18 \times 10^{11}\text{ km}$ ($790\text{ AU}$) | $1.64 \times 10^{-13}\,g$ | Mehrgan et al. (2019, *ApJ* 887, 195) |

## 12. Conclusion
Combining strict SI-unit Python computation with real-time relativistic visualization makes General Relativity directly measurable and verifiable, clearly contrasting weak-field terrestrial gravity against extreme curvature across the full observational black hole mass spectrum.

---

## 13. Conceptual Discussion & Theoretical Questions

1. **Why do two clocks disagree near a Black Hole?**
   In Schwarzschild spacetime, gravitational potential slows proper time relative to a distant coordinate clock according to $d\tau/dt = \sqrt{1 - R_s/r}$. Each observer experiences their own clock ticking normally at 1 second per second; the discrepancy arises when clocks or light signals are compared across different gravitational potentials.
2. **Why does doubling mass at fixed $q$ keep the clock rate identical, while doubling mass at fixed $r = 100\text{ km}$ slows it?**
   Because $q = r / R_s$ already rescales $r$ proportionally with $R_s$, keeping $1 - 1/q$ invariant. When $r = 100\text{ km}$ is held constant, doubling $M$ doubles $R_s$ (`14.77 km → 29.53 km`), reducing $q$ (`6.77 → 3.39`) and placing the clock deeper in the gravitational potential (`55.39 s → 50.37 s`).
3. **What distinguishes the Event Horizon ($1\,R_s$), Photon Sphere ($1.5\,R_s$), and ISCO ($3\,R_s$)?**
   Inside $1\,R_s$ escape velocity exceeds $c$ so nothing—including light—can escape; at $1.5\,R_s$ photons can follow unstable circular orbits; inside $3\,R_s$ massive particles cannot maintain stable circular orbits and plunge inward toward the horizon.
4. **What are the physical assumptions of the model?**
   It models a static, spherically symmetric, non-rotating Schwarzschild spacetime and stationary hovering observers, omitting Kerr frame dragging and free-fall kinematic time dilation.
