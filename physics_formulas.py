"""
===============================================================================
Earth vs. Schwarzschild Black Hole — Core SI Physics Equations & Benchmarks
===============================================================================
Standalone SI-unit physics module implementing exact Newtonian and General
Relativistic (Schwarzschild metric) equations comparing Planet Earth against
non-rotating, uncharged Black Holes from stellar to ultramassive scales.

All quantities are computed strictly in SI units (m, kg, s) using official
CODATA 2022 / IAU 2015 physical constants and verified peer-reviewed masses.

Run directly to print the full comparative numerical & observational summary:
    .venv/bin/python physics_formulas.py
===============================================================================
"""

from __future__ import annotations

import math

# =============================================================================
# 1. FUNDAMENTAL PHYSICAL CONSTANTS (CODATA 2022 / IAU 2015 SI Units)
# =============================================================================
G = 6.67430e-11          # Newtonian gravitational constant [m^3 kg^-1 s^-2]
C = 299_792_458.0        # Speed of light in vacuum (exact SI) [m s^-1]
M_SUN = 1.98847e30       # Nominal solar mass (1 M_sun) [kg]
AU_M = 1.495978707e11    # Astronomical Unit (exact IAU) [m]

# Planet Earth Reference Constants (IAU / NASA Planetary Fact Sheet, SI Units)
M_EARTH = 5.9722e24      # Mass of Earth [kg]
R_EARTH = 6.371e6        # Volumetric mean radius of Earth [m] (6,371.0 km)
G_EARTH_STD = 9.81       # Standard terrestrial surface gravity [m s^-2]
SECONDS_PER_YEAR = 365.25 * 86_400.0

# Verified Observational Black Hole Catalog: (Name, Mass [M_sun], Reference)
VERIFIED_BLACK_HOLES: tuple[tuple[str, float, str], ...] = (
    ("Gaia BH1",        9.62,     "El-Badry et al. (2023, MNRAS 518, 1057)"),
    ("Cygnus X-1",      21.2,     "Miller-Jones et al. (2021, Science 371, 1046)"),
    ("Gaia BH3",        32.70,    "Gaia Collab., Panuzzo et al. (2024, A&A 686, L2)"),
    ("GW150914",        62.0,     "Abbott et al. / LIGO (2016, PRL 116, 061102)"),
    ("GW190521",        142.0,    "Abbott et al. / LIGO (2020, PRL 125, 101102)"),
    ("Sagittarius A*",  4.297e6,  "GRAVITY (2022, A&A 657, L12) & EHT (2022, ApJL)"),
    ("Centaurus A",     5.5e7,    "Janssen et al. / EHT (2021, Nat. Astron. 5, 1017)"),
    ("M87*",            6.5e9,    "EHT Collaboration (2019, ApJL 875, L1)"),
    ("Holm 15A*",       4.0e10,   "Mehrgan et al. (2019, ApJ 887, 195)"),
)


# =============================================================================
# 2. SCHWARZSCHILD HORIZON & CHARACTERISTIC RELATIVISTIC RADII
#    Event Horizon:   R_s    = (2 * G * M) / c^2
#    Photon Sphere:   r_ph   = 1.5 * R_s
#    ISCO Boundary:   r_ISCO = 3.0 * R_s
#    Apparent Shadow: b_crit = (3 * sqrt(3) / 2) * R_s
# =============================================================================
def schwarzschild_radius(mass_kg: float) -> float:
    """Schwarzschild event horizon radius R_s = 2GM / c^2 [meters]."""
    if mass_kg <= 0.0:
        raise ValueError("Mass must be strictly positive.")
    return (2.0 * G * mass_kg) / (C * C)


def photon_sphere_radius(rs_m: float) -> float:
    """Unstable circular null-geodesic radius r_ph = 1.5 * R_s [meters]."""
    return 1.5 * rs_m


def isco_radius(rs_m: float) -> float:
    """Innermost Stable Circular Orbit radius r_ISCO = 3.0 * R_s [meters]."""
    return 3.0 * rs_m


def apparent_shadow_radius(rs_m: float) -> float:
    """Critical photon impact parameter b_crit = (3*sqrt(3)/2) * R_s [meters]."""
    return 1.5 * math.sqrt(3.0) * rs_m


# =============================================================================
# 3. ESCAPE VELOCITY & STATIC HOVER ACCELERATION (EXTERIOR r > R_s ONLY)
#    Escape speed:  v_esc(r)   = sqrt(2 * G * M / r) = c / sqrt(q),  q = r / R_s > 1
#    Static hover:  a_hover(r) = (G * M / r^2) / sqrt(1 - 1 / q),    q > 1
#    Note: At or inside the Event Horizon (r <= R_s), no stationary launcher or
#          static hovering observer can exist (explicitly rejected / unavailable).
# =============================================================================
def escape_velocity(mass_kg: float, r_m: float) -> float:
    """Exterior stationary-observer escape speed c / sqrt(r / R_s) for r > R_s [m s^-1]."""
    if not math.isfinite(mass_kg) or mass_kg <= 0.0:
        raise ValueError("Mass must be finite and strictly positive.")
    if not math.isfinite(r_m) or r_m <= 0.0:
        raise ValueError("Radius r_m must be finite and strictly positive.")
    rs = schwarzschild_radius(mass_kg)
    if r_m <= rs:
        raise ValueError(
            f"Escape velocity unavailable at r = {r_m / 1000.0:.4f} km <= Rs = {rs / 1000.0:.4f} km: "
            f"no stationary launcher can exist at or inside the Event Horizon."
        )
    return C / math.sqrt(r_m / rs)


def static_hover_acceleration(mass_kg: float, r_m: float) -> float:
    """Proper acceleration required to hover stationary at exterior radius r > R_s [m s^-2]."""
    g_n = gravitational_acceleration(mass_kg, r_m)
    rate, _, _ = clock_rate_from_r(mass_kg, r_m)
    return g_n / rate


def gravitational_redshift(q: float, emitted_wavelength_nm: float = 550.0) -> dict[str, float]:
    """Stationary emitter at q = r / R_s > 1 observed at infinity (wavelength [nm], redshift z)."""
    if not math.isfinite(emitted_wavelength_nm) or emitted_wavelength_nm <= 0.0:
        raise ValueError("emitted_wavelength_nm must be finite and strictly positive.")
    f = clock_rate_from_q(q)
    nu_emit = C / (emitted_wavelength_nm * 1.0e-9)
    return {
        "factor": f,
        "emitted_nm": emitted_wavelength_nm,
        "received_nm": emitted_wavelength_nm / f,
        "emitted_hz": nu_emit,
        "received_hz": nu_emit * f,
        "z": (1.0 / f) - 1.0,
    }


def effective_potential_curvature(q0: float, k: float = 1.0) -> dict[str, float | str]:
    """Dimensionless effective potential V(q0), j^2, and stability curvature V''(q0) (k=0 Newton, k=1 GR)."""
    if not math.isfinite(q0) or q0 <= 0.0:
        raise ValueError("q0 must be finite and strictly positive.")
    if k == 1.0 and q0 <= 1.5:
        raise ValueError("No timelike circular geodesic exists for q0 <= 1.5 in General Relativity.")
    denom = 2.0 * q0 - 3.0 * k
    j2 = (q0 * q0) / denom
    v0 = -1.0 / (2.0 * q0) + j2 / (2.0 * q0 * q0) - (k * j2) / (2.0 * (q0 ** 3))
    v_pp = (q0 - 3.0 * k) / ((q0 ** 3) * denom)
    if k == 0.0 or v_pp > 1e-12:
        stability = "stable"
    elif abs(v_pp) <= 1e-12:
        stability = "marginal"
    else:
        stability = "unstable"
    return {"q0": q0, "k": k, "j2": j2, "V0": v0, "V_pp": v_pp, "stability": stability}


# =============================================================================
# 4. GRAVITATIONAL ACCELERATION & RADIAL TIDAL SPAGHETTIFICATION SHEAR
#    Field strength:  g(r)        = (G * M) / r^2
#    Tidal gradient:  delta_a(r)  = (2 * G * M / r^3) * delta_r
# =============================================================================
def gravitational_acceleration(mass_kg: float, r_m: float) -> float:
    """Newtonian gravitational field strength g(r) = GM / r^2 [m s^-2]."""
    if r_m <= 0.0:
        raise ValueError("Radius r_m must be strictly positive.")
    return (G * mass_kg) / (r_m * r_m)


def tidal_acceleration(mass_kg: float, r_m: float, delta_r_m: float = 2.0) -> float:
    """Radial head-to-foot tidal stretching across length delta_r [m s^-2]."""
    if r_m <= 0.0 or delta_r_m <= 0.0:
        raise ValueError("r_m and delta_r_m must be strictly positive.")
    return ((2.0 * G * mass_kg) / (r_m ** 3)) * delta_r_m


# =============================================================================
# 5. GRAVITATIONAL TIME DILATION (SCHWARZSCHILD METRIC)
#    Formula:  d_tau / dt = sqrt(1 - R_s / r) = sqrt(1 - 1 / q),   q = r / R_s
#
#    - dt    = coordinate time elapsed on a distant reference clock (r -> inf)
#    - d_tau = proper time elapsed on a stationary clock hovering at r > R_s
#    - Guard:  r <= R_s (q <= 1) is physically forbidden for stationary clocks
# =============================================================================
def clock_rate_from_q(q: float) -> float:
    """Proper-to-distant clock rate d_tau / dt = sqrt(1 - 1 / q) for q > 1."""
    if q <= 1.0:
        raise ValueError(
            f"Invalid ratio q = {q:.4f} <= 1.0. A stationary clock cannot "
            f"hover at or inside the Event Horizon (r <= Rs)."
        )
    return math.sqrt(1.0 - (1.0 / q))


def clock_rate_from_r(mass_kg: float, r_m: float) -> tuple[float, float, float]:
    """Validate r > R_s and return (clock_rate, q_ratio, R_s_meters)."""
    rs_m = schwarzschild_radius(mass_kg)
    if r_m <= rs_m:
        raise ValueError(
            f"Invalid radius: r = {r_m / 1000.0:.2f} km is at or inside the "
            f"Event Horizon (Rs = {rs_m / 1000.0:.2f} km). Choose r > Rs."
        )
    q = r_m / rs_m
    return clock_rate_from_q(q), q, rs_m


def elapsed_proper_time(distant_time_s: float, mass_kg: float, r_m: float) -> float:
    """Elapsed proper time tau = t_distant * sqrt(1 - R_s / r) [seconds]."""
    rate, _, _ = clock_rate_from_r(mass_kg, r_m)
    return distant_time_s * rate


# =============================================================================
# 6. RELATIVISTIC OPTICS: EINSTEIN LIGHT DEFLECTION & DOPPLER BEAMING
#    Exact Null Geodesic:  d^2 u / d_phi^2 + u = (3 / 2) * R_s * u^2  (u = 1/r)
#    Weak-Field Bending:   delta_theta = (4 * G * M) / (c^2 * b) = (2 * R_s) / b
# =============================================================================
def weak_light_deflection_rad(mass_kg: float, impact_param_m: float) -> float:
    """Einstein weak-field gravitational deflection angle 4GM / (c^2 b) [rad]."""
    if impact_param_m <= 0.0:
        raise ValueError("Impact parameter must be strictly positive.")
    return (2.0 * schwarzschild_radius(mass_kg)) / impact_param_m


# =============================================================================
# 7. COMPARATIVE NUMERICAL & OBSERVATIONAL SUMMARY
# =============================================================================
def print_comparative_summary(mass_solar: float = 10.0) -> None:
    """Print formatted SI comparison of Earth, active model, and real BHs."""
    m_bh = mass_solar * M_SUN
    rs_earth = schwarzschild_radius(M_EARTH)
    rs_bh = schwarzschild_radius(m_bh)
    r_bh_2rs = 2.0 * rs_bh

    g_earth = gravitational_acceleration(M_EARTH, R_EARTH)
    g_bh = gravitational_acceleration(m_bh, r_bh_2rs)

    v_earth = escape_velocity(M_EARTH, R_EARTH)
    v_bh_2rs = escape_velocity(m_bh, r_bh_2rs)

    tidal_earth = tidal_acceleration(M_EARTH, R_EARTH, 2.0)
    tidal_bh = tidal_acceleration(m_bh, r_bh_2rs, 2.0)

    rate_earth, _, _ = clock_rate_from_r(M_EARTH, R_EARTH)
    earth_loss_yr = (1.0 - rate_earth) * SECONDS_PER_YEAR

    print("=" * 78)
    print(f"  EARTH vs. {mass_solar:.1f} M_sun SCHWARZSCHILD BLACK HOLE — SI PHYSICS SUMMARY")
    print("=" * 78)

    print("\n[1] SCHWARZSCHILD RADIUS & RELATIVISTIC BOUNDARIES:  R_s = 2 G M / c^2")
    print(f"    Planet Earth (M = {M_EARTH:.4e} kg):")
    print(f"      R_s,Earth                 = {rs_earth:.6e} m  ({rs_earth * 1000.0:.2f} mm)")
    print(f"    Black Hole   (M = {mass_solar:.1f} M_sun = {m_bh:.4e} kg):")
    print(f"      Event Horizon   (1.0 R_s) = {rs_bh:,.2f} m  ({rs_bh / 1000.0:.4f} km)")
    print(f"      Photon Sphere   (1.5 R_s) = {photon_sphere_radius(rs_bh) / 1000.0:.4f} km")
    print(f"      Apparent Shadow (2.6 R_s) = {apparent_shadow_radius(rs_bh) / 1000.0:.4f} km")
    print(f"      ISCO Boundary   (3.0 R_s) = {isco_radius(rs_bh) / 1000.0:.4f} km")

    print("\n[2] GRAVITATIONAL ACCELERATION & 2 m TIDAL SHEAR (at r = 2 R_s vs. Earth)")
    print(f"    Earth Surface (r = 6,371 km):    g = {g_earth:.2f} m/s^2  (1.00 g)")
    print(f"    Black Hole    (r = {r_bh_2rs / 1000.0:.2f} km):    g = {g_bh:.3e} m/s^2  ({g_bh / G_EARTH_STD / 1e9:.2f} billion g)")
    print(f"    2.0 m Radial Tidal Stretch:")
    print(f"      Earth Surface             = {tidal_earth:.3e} m/s^2  ({tidal_earth / G_EARTH_STD:.3e} g)")
    print(f"      Black Hole (at 2.0 R_s)   = {tidal_bh:.3e} m/s^2  ({tidal_bh / G_EARTH_STD / 1e6:.2f} million g)")

    print("\n[3] ESCAPE VELOCITY:  v_esc(r) = sqrt(2 G M / r) = c / sqrt(q),  q > 1")
    print(f"    Earth Surface:       v_esc  = {v_earth / 1000.0:9.2f} km/s  ({v_earth / C * 100.0:.4f}% c)")
    print(f"    Black Hole (2.0 R_s): v_esc = {v_bh_2rs / 1000.0:9,.2f} km/s  ({v_bh_2rs / C * 100.0:.2f}% c)")
    print(f"    Black Hole (1.0 R_s): UNAVAILABLE (no stationary launcher at r <= R_s; v_esc -> c limit)")

    print("\n[4] SCHWARZSCHILD TIME DILATION:  d_tau / dt = sqrt(1 - R_s / r)")
    print(f"    Earth Surface: d_tau / dt = {rate_earth:.10f}  (-{earth_loss_yr:.3f} s/year)")
    print(f"    Hovering Near {mass_solar:.1f} M_sun Black Hole (60.00 s distant reference):")
    for q in (1.01, 1.50, 2.00, 3.00, 5.00, 10.00):
        r_km = (q * rs_bh) / 1000.0
        rate = clock_rate_from_q(q)
        tau = 60.0 * rate
        print(f"      q = {q:5.2f} (r = {r_km:6.2f} km) -> d_tau/dt = {rate:.6f} -> {tau:5.2f} s  (lag = -{60.0 - tau:5.2f} s)")

    print("\n[5] VERIFIED REAL OBSERVATIONAL BLACK HOLES (PEER-REVIEWED CATALOG)")
    print(f"    {'Object':<16} {'Mass (M_sun)':>14} {'R_s (km / AU)':>18} {'2m Tide @ 2Rs (g)':>18}  Citation")
    print("    " + "-" * 74)
    for name, m_sol, ref in VERIFIED_BLACK_HOLES:
        m_kg = m_sol * M_SUN
        rs_m = schwarzschild_radius(m_kg)
        rs_str = f"{rs_m / AU_M:,.1f} AU" if rs_m >= 0.1 * AU_M else f"{rs_m / 1000.0:,.2f} km"
        tide_g = tidal_acceleration(m_kg, 2.0 * rs_m, 2.0) / G_EARTH_STD
        print(f"    {name:<16} {m_sol:14.3g} {rs_str:>18} {tide_g:18.3e}  {ref}")
    print("=" * 78)


if __name__ == "__main__":
    print_comparative_summary(mass_solar=10.0)
