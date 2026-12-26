"""
Generate verified CSV observation tables (Pandas) and publication-grade
300-DPI Matplotlib plots for the Earth vs. Black Hole college report.
"""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

if os.environ.get("VERCEL"):
    os.environ.setdefault("MPLCONFIGDIR", "/tmp/matplotlib")

import matplotlib
matplotlib.use("Agg")  # Headless backend for reliable CLI & serverless execution
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd

import physics_engine as pe

BASE_DIR = Path(__file__).resolve().parent
OUTPUT_DIR = Path("/tmp/earth_vs_blackhole_output") if os.environ.get("VERCEL") else (BASE_DIR / "output")
PLOTS_DIR = OUTPUT_DIR / "plots"

# Consistent high-contrast report palette (print & PDF friendly)
NAVY = "#0f172a"
SLATE = "#334155"
MUTED = "#64748b"
GRID = "#e2e8f0"
CYAN = "#0284c7"
AMBER = "#d97706"
CORAL = "#dc2626"
VIOLET = "#7c3aed"
EMERALD = "#059669"


def _apply_report_style() -> None:
    plt.rcParams.update({
        "figure.facecolor": "white",
        "axes.facecolor": "#f8fafc",
        "axes.edgecolor": "#cbd5e1",
        "axes.labelcolor": NAVY,
        "axes.titlecolor": NAVY,
        "xtick.color": SLATE,
        "ytick.color": SLATE,
        "text.color": NAVY,
        "font.family": "DejaVu Sans",
        "font.size": 10.5,
        "axes.titlesize": 13,
        "axes.titleweight": "bold",
        "axes.labelsize": 11,
        "axes.grid": True,
        "grid.color": GRID,
        "grid.linestyle": "--",
        "grid.alpha": 0.85,
        "legend.frameon": True,
        "legend.facecolor": "white",
        "legend.edgecolor": "#cbd5e1",
    })


def export_csv_tables(mass_solar: float = 10.0) -> dict[str, Path]:
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    # 1. Verified observations CSV (exact spec columns first)
    obs_rows = pe.build_observation_rows(mass_solar=mass_solar)
    df_obs = pd.DataFrame(obs_rows)
    preferred_cols = [
        "mass_solar",
        "rs_km",
        "q",
        "r_km",
        "predicted_s",
        "simulated_s",
        "abs_error_s",
        "clock_rate",
        "escape_v_km_s",
        "g_earth_units",
        "tidal_2m_earth_g",
        "note",
    ]
    df_obs = df_obs[preferred_cols]
    obs_path = OUTPUT_DIR / "observations.csv"
    df_obs.to_csv(obs_path, index=False)

    # 2. Earth vs. Black Hole side-by-side summary table
    earth = pe.earth_reference()
    bh = pe.black_hole_summary(mass_solar=mass_solar, q=2.0)
    summary_rows = [
        {
            "metric": "Mass (kg)",
            "earth": f"{earth['mass_kg']:.4e}",
            "black_hole": f"{bh['mass_kg']:.4e} ({mass_solar:.1f} M_sun)",
        },
        {
            "metric": "Schwarzschild Radius Rs",
            "earth": f"{earth['rs_mm']:.2f} mm",
            "black_hole": f"{bh['rs_km']:.4f} km",
        },
        {
            "metric": "Reference Radius",
            "earth": f"{earth['radius_km']:.0f} km (surface)",
            "black_hole": f"{bh['r_km']:.2f} km (2.0 Rs)",
        },
        {
            "metric": "Escape Velocity",
            "earth": f"{earth['escape_v_km_s']:.2f} km/s (0.0037% c)",
            "black_hole": f"{bh['escape_v_km_s']:,.1f} km/s ({bh['escape_v_pct_c']:.2f}% c at 2 Rs; 100% c at 1 Rs)",
        },
        {
            "metric": "Gravitational Acceleration g",
            "earth": f"{earth['surface_g_m_s2']:.2f} m/s^2 (1.00 g)",
            "black_hole": f"{bh['g_m_s2']:.3e} m/s^2 ({bh['g_earth_units']/1e9:.2f} billion g at 2 Rs)",
        },
        {
            "metric": "Tidal Stretch across 2 m",
            "earth": f"{earth['tidal_2m_m_s2']:.3e} m/s^2",
            "black_hole": f"{bh['tidal_2m_m_s2']:.3e} m/s^2 ({bh['tidal_2m_earth_g']/1e6:.2f} million g at 2 Rs)",
        },
        {
            "metric": "Clock Rate (dτ/dt)",
            "earth": f"{earth['clock_rate']:.10f}x (~60.00 s per 60 s)",
            "black_hole": f"{bh['clock_rate']:.6f}x ({bh['clock_60s']:.2f} s per 60 s at 2 Rs)",
        },
    ]
    summary_path = OUTPUT_DIR / "earth_vs_blackhole_summary.csv"
    pd.DataFrame(summary_rows).to_csv(summary_path, index=False)

    return {"observations_csv": obs_path, "summary_csv": summary_path}


def plot_01_clock_dilation() -> Path:
    fig, ax = plt.subplots(figsize=(8.6, 5.2), dpi=300)
    q = np.linspace(1.005, 10.0, 500)
    rate = np.sqrt(1.0 - 1.0 / q)

    ax.axvspan(0.0, 1.0, color="#fee2e2", alpha=0.85, label="Inside Event Horizon ($r \\leq R_s$, forbidden)")
    ax.axvline(1.0, color=CORAL, linewidth=1.8, linestyle="-")
    ax.axvline(1.5, color=VIOLET, linewidth=1.2, linestyle=":", label="Photon Sphere ($1.5\\,R_s$)")
    ax.axvline(3.0, color=AMBER, linewidth=1.2, linestyle="-.", label="ISCO ($3.0\\,R_s$)")
    ax.axhline(1.0, color=CYAN, linewidth=1.5, linestyle="--", label="Earth / Distant Clock ($d\\tau/dt \\approx 1.000$)")

    ax.plot(q, rate, color=NAVY, linewidth=2.6, label=r"Schwarzschild Clock Rate $\sqrt{1 - 1/q}$")

    checkpoints = [
        (1.01, (0.35, 0.04)),
        (2.00, (0.28, -0.09)),
        (3.00, (0.25, -0.09)),
        (5.00, (0.15, -0.10)),
        (10.00, (-1.65, -0.11)),
    ]
    for q_pt, (dx, dy) in checkpoints:
        r_pt = pe.clock_rate_from_q(q_pt)
        t60 = 60.0 * r_pt
        ax.scatter([q_pt], [r_pt], color=AMBER, edgecolor=NAVY, s=62, zorder=5, linewidth=1.2)
        ax.annotate(
            f"q={q_pt:g}\n{t60:.2f} s / 60 s",
            xy=(q_pt, r_pt),
            xytext=(q_pt + dx, r_pt + dy),
            fontsize=8.5,
            fontweight="bold",
            color=NAVY,
            bbox=dict(boxstyle="round,pad=0.25", fc="white", ec="#cbd5e1", alpha=0.95),
            arrowprops=dict(arrowstyle="->", color=SLATE, lw=0.9),
        )

    ax.set_xlim(0.5, 10.4)
    ax.set_ylim(0.0, 1.08)
    ax.set_xlabel(r"Dimensionless Distance $q = r / R_s$")
    ax.set_ylabel(r"Proper-to-Distant Clock Rate $d\tau / dt$")
    ax.set_title("Gravitational Time Dilation Near a Schwarzschild Black Hole vs. Earth")
    ax.legend(loc="lower right", fontsize=8.8)

    out = PLOTS_DIR / "01_clock_dilation_curve.png"
    fig.tight_layout()
    fig.savefig(out, dpi=300)
    plt.close(fig)
    return out


def plot_02_escape_velocity(mass_solar: float = 10.0) -> Path:
    fig, ax = plt.subplots(figsize=(8.6, 5.2), dpi=300)
    q = np.linspace(1.0, 10.0, 400)
    v_over_c = np.sqrt(1.0 / q) * 100.0  # % of speed of light

    earth_pct_c = pe.earth_reference()["escape_v_pct_c"]

    ax.plot(q, v_over_c, color=AMBER, linewidth=2.8, label=rf"Black Hole Escape Velocity $v_{{\mathrm{{esc}}}} = c\sqrt{{R_s/r}}$ ({mass_solar:g} $M_\odot$)")
    ax.fill_between(q, 0, v_over_c, color="#fef3c7", alpha=0.45)
    ax.axhline(100.0, color=CORAL, linestyle="--", linewidth=1.6, label="Speed of Light Barrier ($c = 299,792$ km/s)")
    ax.axhline(earth_pct_c, color=CYAN, linestyle="-", linewidth=2.0, label="Earth Surface Escape Velocity ($11.19$ km/s = $0.0037\\%\\,c$)")

    pts = [
        (1.0, 100.0, "Event Horizon (1.0 Rs)\n100% c — Light Trapped", (0.55, 1.5)),
        (1.5, np.sqrt(1 / 1.5) * 100, "Photon Sphere (1.5 Rs)\n81.6% c", (1.35, 3.0)),
        (2.0, np.sqrt(0.5) * 100, "2.0 Rs\n70.7% c (211,985 km/s)", (1.85, -1.5)),
        (3.0, np.sqrt(1 / 3) * 100, "ISCO (3.0 Rs)\n57.7% c", (1.65, -4.0)),
    ]
    for qx, vy, label, (dx, dy) in pts:
        ax.scatter([qx], [vy], color=NAVY, edgecolor="white", s=58, zorder=5, linewidth=1.2)
        ax.annotate(
            label,
            xy=(qx, vy),
            xytext=(qx + dx, vy + dy),
            fontsize=8.5,
            fontweight="bold",
            bbox=dict(boxstyle="round,pad=0.25", fc="white", ec="#cbd5e1", alpha=0.96),
            arrowprops=dict(arrowstyle="->", color=SLATE, lw=0.95),
        )

    ax.set_xlim(0.8, 10.2)
    ax.set_ylim(-3, 118)
    ax.set_xlabel(r"Distance from Black Hole Center $q = r / R_s$")
    ax.set_ylabel("Escape Velocity (% of Speed of Light $c$)")
    ax.set_title("Escape Velocity Comparison: Schwarzschild Black Hole vs. Earth Surface")
    ax.legend(loc="upper right", fontsize=8.8)

    out = PLOTS_DIR / "02_escape_velocity_comparison.png"
    fig.tight_layout()
    fig.savefig(out, dpi=300)
    plt.close(fig)
    return out


def plot_03_tidal_force() -> Path:
    fig, ax = plt.subplots(figsize=(8.6, 5.2), dpi=300)
    q = np.linspace(1.05, 10.0, 400)
    earth_tidal_g = pe.earth_reference()["tidal_2m_m_s2"] / pe.G_EARTH_STD

    series = [
        (5.0, CORAL, "5 $M_\\odot$ Black Hole (strongest horizon tides)"),
        (10.0, AMBER, "10 $M_\\odot$ Black Hole (baseline)"),
        (50.0, VIOLET, "50 $M_\\odot$ Black Hole (larger $R_s$, gentler at fixed $q$)"),
    ]
    for m_sol, color, label in series:
        m_kg = pe.solar_to_kg(m_sol)
        rs = pe.schwarzschild_radius(m_kg)
        r = q * rs
        tidal_g = (2.0 * pe.G * m_kg / (r ** 3) * 2.0) / pe.G_EARTH_STD
        ax.semilogy(q, tidal_g, color=color, linewidth=2.4, label=label)

    ax.axhline(earth_tidal_g, color=CYAN, linestyle="--", linewidth=2.0, label=f"Earth Surface 2 m Tidal Stretch ({earth_tidal_g:.2e} g)")
    ax.axvline(3.0, color=NAVY, linestyle="-.", linewidth=1.3, label="ISCO ($3\\,R_s$) — Onset of Plunge / Spaghettification")
    ax.axvline(1.5, color=SLATE, linestyle=":", linewidth=1.2, label="Photon Sphere ($1.5\\,R_s$)")

    # Highlight 10 M_sun at q = 2 Rs
    bh10_2 = pe.black_hole_summary(10.0, q=2.0)
    ax.scatter([2.0], [bh10_2["tidal_2m_earth_g"]], color=AMBER, edgecolor=NAVY, s=65, zorder=6)
    ax.annotate(
        f"10 $M_\\odot$ at 2 Rs:\n{bh10_2['tidal_2m_earth_g']/1e6:.2f} million g across 2 m!",
        xy=(2.0, bh10_2["tidal_2m_earth_g"]),
        xytext=(3.4, bh10_2["tidal_2m_earth_g"] * 1.4),
        fontsize=8.6,
        fontweight="bold",
        bbox=dict(boxstyle="round,pad=0.3", fc="white", ec=AMBER, alpha=0.96),
        arrowprops=dict(arrowstyle="->", color=NAVY, lw=1.0),
    )

    ax.set_xlim(1.0, 10.1)
    ax.set_xlabel(r"Dimensionless Distance $q = r / R_s$")
    ax.set_ylabel(r"Radial Tidal Stretch across $\Delta r = 2\,$m (multiples of $g_\oplus$, log scale)")
    ax.set_title("Tidal Spaghettification Force Across a 2 m Test Body: Black Holes vs. Earth")
    ax.legend(loc="center right", fontsize=8.3)

    out = PLOTS_DIR / "03_tidal_spaghettification_force.png"
    fig.tight_layout()
    fig.savefig(out, dpi=300)
    plt.close(fig)
    return out


def plot_04_schwarzschild_vs_mass() -> Path:
    fig, ax = plt.subplots(figsize=(8.6, 5.2), dpi=300)
    masses = np.linspace(1.0, 100.0, 200)
    rs_km = np.array([pe.schwarzschild_radius(pe.solar_to_kg(m)) / 1000.0 for m in masses])

    ax.plot(masses, rs_km, color=NAVY, linewidth=2.6, label=r"Event Horizon $R_s = 2GM/c^2$")
    ax.plot(masses, 1.5 * rs_km, color=VIOLET, linewidth=2.0, linestyle="--", label=r"Photon Sphere $1.5\,R_s$")
    ax.plot(masses, 3.0 * rs_km, color=AMBER, linewidth=2.0, linestyle="-.", label=r"ISCO $3.0\,R_s$")
    ax.fill_between(masses, rs_km, 3.0 * rs_km, color="#fef3c7", alpha=0.32)

    for m_pt, (tx, ty) in [
        (5.0, (4.0, 215)),
        (10.0, (14.0, 325)),
        (20.0, (32.0, 22)),
        (50.0, (58.0, 48)),
    ]:
        r_pt = pe.schwarzschild_radius(pe.solar_to_kg(m_pt)) / 1000.0
        ax.scatter([m_pt], [r_pt], color=AMBER, edgecolor=NAVY, s=55, zorder=5)
        ax.annotate(
            f"{m_pt:g} $M_\\odot$: $R_s$ = {r_pt:.2f} km",
            xy=(m_pt, r_pt),
            xytext=(tx, ty),
            fontsize=8.5,
            fontweight="bold",
            bbox=dict(boxstyle="round,pad=0.25", fc="white", ec="#cbd5e1", alpha=0.96),
            arrowprops=dict(arrowstyle="->", color=SLATE, lw=0.95),
        )

    earth_rs_mm = pe.earth_reference()["rs_mm"]
    ax.text(
        0.03,
        0.93,
        f"Fun Comparison — Earth:\nRadius = 6,371 km, yet Earth's own\nSchwarzschild Radius is just {earth_rs_mm:.2f} mm (marble-sized)!",
        transform=ax.transAxes,
        va="top",
        fontsize=8.8,
        bbox=dict(boxstyle="round,pad=0.4", fc="#e0f2fe", ec=CYAN, lw=1.2),
    )

    ax.set_xlim(0, 102)
    ax.set_ylim(0, 940)
    ax.set_xlabel(r"Black Hole Mass $M$ (Solar Masses $M_\odot$)")
    ax.set_ylabel("Characteristic Radius (km)")
    ax.set_title(r"Linear Scaling of Schwarzschild Horizon, Photon Sphere, and ISCO with Mass")
    ax.legend(loc="upper left", bbox_to_anchor=(0.02, 0.72), fontsize=8.8)

    out = PLOTS_DIR / "04_schwarzschild_radius_vs_mass.png"
    fig.tight_layout()
    fig.savefig(out, dpi=300)
    plt.close(fig)
    return out


def generate_all(mass_solar: float = 10.0) -> dict[str, Any]:
    _apply_report_style()
    PLOTS_DIR.mkdir(parents=True, exist_ok=True)

    csvs = export_csv_tables(mass_solar=mass_solar)
    plots = [
        plot_01_clock_dilation(),
        plot_02_escape_velocity(mass_solar=mass_solar),
        plot_03_tidal_force(),
        plot_04_schwarzschild_vs_mass(),
    ]
    return {
        "mass_solar": float(mass_solar),
        "observations_csv": str(csvs["observations_csv"]),
        "summary_csv": str(csvs["summary_csv"]),
        "plots": [str(p) for p in plots],
        "plot_urls": [f"/output/plots/{p.name}" for p in plots],
    }


if __name__ == "__main__":
    result = generate_all(mass_solar=10.0)
    print("Generated report CSVs & high-DPI Matplotlib plots:")
    print(f"  CSV:   {result['observations_csv']}")
    print(f"  Table: {result['summary_csv']}")
    for plot_path in result["plots"]:
        print(f"  Plot:  {plot_path}")
