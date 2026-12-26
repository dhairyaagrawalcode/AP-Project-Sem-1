# EVENT HORIZON — Earth vs. Black Hole

An offline interactive relativistic astrophysics simulation and SI-unit numerical analysis comparing **Planet Earth** against a **Schwarzschild Black Hole** (`1–100 M☉`, baseline `10 M☉`). Built with **Python (`NumPy`, `Pandas`, `Matplotlib`)**, a lightweight local HTTP/JSON server, HTML5 Canvas 2D visualizations, and an ultra-detailed procedural **WebGL 3D ray-marching & HDR optical bloom** engine.

---

## Quick Start for Teammates (macOS, Linux & Windows)

Requires **Python 3.10+** and any modern browser (Chrome, Edge, Safari, or Firefox). Once installed, the app runs **100% offline**.

### macOS / Linux
```bash
git clone https://github.com/dhairyaagrawalcode/AP-Project-Sem-1.git
cd AP-Project-Sem-1
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

### Windows (PowerShell)
```powershell
git clone https://github.com/dhairyaagrawalcode/AP-Project-Sem-1.git
cd AP-Project-Sem-1
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
python app.py
```

`app.py` starts the local server at **http://127.0.0.1:8080** and automatically opens the website in your default browser.
- Optional flags: `--port 8090` (custom port) or `--no-browser` (do not auto-open a tab).
- Press `Ctrl + C` in the terminal to stop the server.

---

## Project Structure

```text
├── app.py                     # Local Python HTTP + JSON API server (100% offline)
├── physics_formulas.py        # Standalone SI physics equations & comparative calculation script
├── physics_engine.py          # Numerical routines, RK4 null geodesics & unit verification
├── generate_report_plots.py   # Pandas CSV exporter + 4 publication-grade 300-DPI Matplotlib plots
├── requirements.txt           # Python dependencies (numpy, pandas, matplotlib)
├── static/
│   ├── index.html             # Start Welcome Page, 6 chapters & Physics/Research Dossier
│   ├── style.css              # Monochrome observatory UI + top-layer curtain animations
│   ├── app.js                 # Canvas 2D simulations, Flamm's paraboloid mesh & live API client
│   ├── schwarzschild3d.js     # Procedural 3D WebGL Schwarzschild ray-marching + 4-pass HDR bloom
│   ├── favicon.svg / .png     # Application favicon
│   └── assets/                # Local NASA / JWST / EHT reference visuals
├── output/
│   ├── observations.csv               # Verified 60 s time dilation & orbital checkpoints
│   ├── earth_vs_blackhole_summary.csv # Side-by-side Earth vs. Black Hole SI comparison table
│   └── plots/                         # Generated 300-DPI Matplotlib report figures
├── README.md
└── REPORT_GUIDE.md            # Structured physics report & theoretical Q&A
```

---

## Standalone Physics & Report Scripts

With your virtual environment activated:

```bash
# Run standalone SI equations & Earth vs. Black Hole comparison
python physics_formulas.py

# Run numerical physics verification checks
python physics_engine.py

# Regenerate CSV tables and 300-DPI Matplotlib report plots
python generate_report_plots.py
```

---

## Highlights & Interactive Chapters

- **Start Welcome Page**: Live 3D Schwarzschild Black Hole & spinning Earth hero backdrop with direct entry into any chapter or the **Physics & Papers** dossier. Click **EVENT HORIZON** in the top-left bar anytime to return.
- **01 Scale (`Marble vs. Horizon`)**: Side-by-side 3D comparison of Earth (`6,371 km`, own Schwarzschild radius `8.87 mm`) vs. a `1–100 M☉` Black Hole (`29.53 km` at `10 M☉`) above a smooth Flamm's paraboloid spacetime curvature mesh. Click either 3D body for interactive close-up inspection (including crushing Earth to its `8.87 mm` horizon).
- **02 Escape (`The Speed-of-Light Barrier`)**: Side-by-side launches from Earth (`11.19 km/s`), `2 Rₛ` (`70.7% c`), and the Event Horizon `1 Rₛ` (where even light is trapped).
- **03 Gravity (`Tidal Spaghettification`)**: Contrasts Earth's `1 g` orbit against extreme radial tidal shear inside a Black Hole's `3 Rₛ` ISCO.
- **04 Time (`When Two Clocks Disagree`)**: Live Schwarzschild gravitational time dilation clocks ($\frac{d\tau}{dt} = \sqrt{1 - R_s/r}$) with `Fixed q`, `Fixed r (km)`, horizon validation (`r ≤ Rₛ` rejected), and a 200-sample live curve.
- **05 Anatomy (`Relativistic Optics`)**: Exact RK4 Schwarzschild photon geodesics around the `1.5 Rₛ` Photon Sphere, Doppler-beamed accretion plasma, and NASA EHT M87* comparison.
- **06 3D Horizon**: Full-screen interactive 3D WebGL Schwarzschild ray-marching (`Schwarzschild` Luminet 1979 / NASA GSFC lensing, `JWST Sgr A*`, `Centaurus A`, `Dive`, `Top`, plus `EHT M87*` mode) with 4-pass HDR optical bloom, 4-layer Milky Way starfield, **Ultra** sharpness mode, and live camera-distance physics telemetry.
- **Interactive Hover Glossary**: Hover (or Tab-focus) over any unfamiliar astrophysics term or button (e.g., `Schwarzschild Radius`, `ISCO`, `Photon Sphere`, `Spaghettification`, `Doppler Beaming`, `RK4`, `JWST Flares`, `EHT M87*`) for a plain-English meaning box.
- **Physics & Papers Dossier (`P` shortcut / `Esc` to close)**: Full-screen monochrome dossier featuring exact SI derivations, peer-reviewed observational benchmarks & DOI/arXiv links, and syntax-highlighted `physics_formulas.py` source code.
