"""
===============================================================================
Earth vs. Schwarzschild Black Hole — Core SI Physics Equations & Calculations
===============================================================================
Standalone SI-unit physics module implementing the Newtonian and General
Relativistic (Schwarzschild metric) equations comparing Earth with a
non-rotating, uncharged stellar-mass Black Hole (1–100 M_sun).

All quantities are computed strictly in SI units (m, kg, s) and imported
directly by the simulation server and plotting scripts.

Run directly to print the full comparative numerical summary:
    .venv/bin/python physics_formulas.py
===============================================================================
"""

from __future__ import annotations

import math

# =============================================================================
# 1. FUNDAMENTAL PHYSICAL CONSTANTS (CODATA / IAU SI Units)
# =============================================================================
G = 6.67430e-11          # Universal gravitational constant [m^3 / (kg * s^2)]
C = 299_792_458.0        # Speed of light in vacuum [m / s]
M_SUN = 1.98847e30       # Mass of 1 Solar Mass (1 M_sun) [kg]

# Earth Reference Constants (SI Units)
M_EARTH = 5.9722e24      # Mass of Earth [kg]
R_EARTH = 6.371e6        # Mean radius of Earth [m] (6,371 km)
G_EARTH_STD = 9.81       # Standard Earth surface gravity reference [m / s^2]
SECONDS_PER_YEAR = 365.25 * 86_400.0


# =============================================================================
# 2. SCHWARZSCHILD RADIUS (EVENT HORIZON)
#    Formula:  R_s = (2 * G * M) / c^2
# =============================================================================
def schwarzschild_radius(mass_kg: float) -> float:
    """Radius where escape velocity reaches the speed of light c [meters]."""
    if mass_kg <= 0:
        raise ValueError("Mass must be strictly positive.")
    return (2.0 * G * mass_kg) / (C * C)


def photon_sphere_radius(rs_m: float) -> float:
    """Unstable circular light orbit radius: r_ph = 1.5 * R_s [meters]."""
    return 1.5 * rs_m


def isco_radius(rs_m: float) -> float:
    """Innermost Stable Circular Orbit for matter: r_ISCO = 3.0 * R_s [meters]."""
    return 3.0 * rs_m


def apparent_shadow_radius(rs_m: float) -> float:
    """Critical impact parameter / apparent shadow: b_crit = (3*sqrt(3)/2) * R_s [meters]."""
    return 1.5 * math.sqrt(3.0) * rs_m


# =============================================================================
# 3. ESCAPE VELOCITY
#    Formula:  v_esc(r) = sqrt(2 * G * M / r) = c * sqrt(R_s / r)
# =============================================================================
def escape_velocity(mass_kg: float, r_m: float) -> float:
    """Minimum radial launch speed to escape gravity from radius r [m / s]."""
    if r_m <= 0:
        raise ValueError("Radius r_m must be strictly positive.")
    rs = schwarzschild_radius(mass_kg)
    if r_m <= rs:
        return C  # At or inside Event Horizon, even light cannot escape
    return math.sqrt((2.0 * G * mass_kg) / r_m)


# =============================================================================
# 4. GRAVITATIONAL ACCELERATION & TIDAL SPAGHETTIFICATION FORCE
#    Gravity:      g(r)  = (G * M) / r^2
#    Tidal shear:  da(r) = (2 * G * M / r^3) * delta_r
# =============================================================================
def gravitational_acceleration(mass_kg: float, r_m: float) -> float:
    """Gravitational field strength g(r) = GM / r^2 [m / s^2]."""
    if r_m <= 0:
        raise ValueError("Radius r_m must be strictly positive.")
    return (G * mass_kg) / (r_m * r_m)


def tidal_acceleration(mass_kg: float, r_m: float, delta_r_m: float = 2.0) -> float:
    """Radial tidal stretching difference across a body of length delta_r [m / s^2]."""
    if r_m <= 0 or delta_r_m <= 0:
        raise ValueError("r_m and delta_r_m must be strictly positive.")
    return (2.0 * G * mass_kg / (r_m ** 3)) * delta_r_m


# =============================================================================
# 5. GRAVITATIONAL TIME DILATION (SCHWARZSCHILD METRIC)
#    Formula:  d_tau / dt = sqrt(1 - R_s / r) = sqrt(1 - 1 / q),  where q = r / R_s
#
#    - dt    = elapsed time on a distant reference clock (far from gravity)
#    - d_tau = elapsed proper time on a stationary clock hovering at radius r > R_s
#    - Note:  r <= R_s is physically forbidden for a hovering clock!
# =============================================================================
def clock_rate_from_q(q: float) -> float:
    """Proper-to-distant clock rate d_tau / dt = sqrt(1 - 1 / q) for q = r / R_s > 1."""
    if q <= 1.0:
        raise ValueError(
            f"Invalid ratio q = {q:.4f} <= 1.0. A stationary clock cannot hover at or inside the Event Horizon (r <= Rs)."
        )
    return math.sqrt(1.0 - (1.0 / q))


def clock_rate_from_r(mass_kg: float, r_m: float) -> tuple[float, float, float]:
    """Validate r > R_s and return (clock_rate, q, R_s_meters)."""
    rs_m = schwarzschild_radius(mass_kg)
    if r_m <= rs_m:
        raise ValueError(
            f"Invalid radius: r = {r_m / 1000.0:.2f} km is at or inside the Event Horizon "
            f"(Rs = {rs_m / 1000.0:.2f} km). Choose r > Rs."
        )
    q = r_m / rs_m
    return clock_rate_from_q(q), q, rs_m


def elapsed_proper_time(distant_time_s: float, mass_kg: float, r_m: float) -> float:
    """Compute elapsed proper time tau = t_distant * sqrt(1 - R_s / r) [seconds]."""
    rate, _, _ = clock_rate_from_r(mass_kg, r_m)
    return distant_time_s * rate


# =============================================================================
# 6. WEAK-FIELD EINSTEIN LIGHT DEFLECTION
#    Formula:  delta_theta = (4 * G * M) / (c^2 * b) = (2 * R_s) / b   [radians]
# =============================================================================
def weak_light_deflection_rad(mass_kg: float, impact_param_m: float) -> float:
    """Einstein weak-field gravitational bending angle for impact parameter b [rad]."""
    if impact_param_m <= 0:
        raise ValueError("Impact parameter must be strictly positive.")
    return (2.0 * schwarzschild_radius(mass_kg)) / impact_param_m


# =============================================================================
# 7. COMPARATIVE NUMERICAL SUMMARY (EARTH vs. SCHWARZSCHILD BLACK HOLE)
# =============================================================================
def print_comparative_summary(mass_solar: float = 10.0) -> None:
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

    print("=" * 74)
    print(f"  EARTH vs. {mass_solar:.0f} M_sun SCHWARZSCHILD BLACK HOLE — SI PHYSICS SUMMARY")
    print("=" * 74)

    print("\n[1] EVENT HORIZON (SCHWARZSCHILD RADIUS):  R_s = 2 G M / c^2")
    print(f"    Earth (M = {M_EARTH:.4e} kg):")
    print(f"      R_s,Earth = {rs_earth:.6e} m = {rs_earth * 1000:.2f} mm  (marble-sized!)")
    print(f"    Black Hole (M = {mass_solar:.0f} M_sun = {m_bh:.4e} kg):")
    print(f"      R_s,BH    = {rs_bh:,.2f} m = {rs_bh / 1000:.4f} km")
    print(f"      Photon Sphere (1.5 R_s) = {photon_sphere_radius(rs_bh) / 1000:.2f} km")
    print(f"      ISCO          (3.0 R_s) = {isco_radius(rs_bh) / 1000:.2f} km")

    print("\n[2] GRAVITATIONAL PULL & TIDAL SPAGHETTIFICATION (at r = 2 R_s vs Earth)")
    print(f"    Earth surface (r = 6,371 km):   g = {g_earth:.2f} m/s^2 (1.00 g)")
    print(f"    Black Hole    (r = {r_bh_2rs/1000:.2f} km): g = {g_bh:.3e} m/s^2 ({g_bh/G_EARTH_STD/1e9:.2f} BILLION g)")
    print(f"    Tidal stretch across 2 m:")
    print(f"      Earth      = {tidal_earth:.3e} m/s^2 (negligible)")
    print(f"      Black Hole = {tidal_bh:.3e} m/s^2 ({tidal_bh/G_EARTH_STD/1e6:.2f} MILLION g)")

    print("\n[3] ESCAPE VELOCITY:  v_esc = sqrt(2 G M / r)")
    print(f"    Earth surface:       v_esc = {v_earth / 1000:.2f} km/s  ({v_earth / C * 100:.4f}% c)")
    print(f"    Black Hole at 2 R_s: v_esc = {v_bh_2rs / 1000:,.2f} km/s  ({v_bh_2rs / C * 100:.2f}% c)")
    print(f"    Black Hole at 1 R_s: v_esc = {C / 1000:,.2f} km/s  (100.00% c -> light trapped)")

    print("\n[4] TIME DILATION CALCULATION:  tau = t_distant * sqrt(1 - R_s / r)")
    print(f"    Earth surface:")
    print(f"      d_tau / dt = sqrt(1 - {rs_earth:.4e} / {R_EARTH:.3e}) = {rate_earth:.10f}")
    print(f"      In 60.00 s -> {60.0 * rate_earth:.10f} s  (loses only ~{earth_loss_yr:.3f} s per year)")
    print(f"\n    Hovering near {mass_solar:.0f} M_sun Black Hole (for 60.00 s on distant clock):")
    for q in (1.01, 1.5, 2.0, 3.0, 5.0, 10.0):
        r_km = (q * rs_bh) / 1000.0
        rate = clock_rate_from_q(q)
        tau = 60.0 * rate
        print(f"      q = {q:5.2f} (r = {r_km:6.2f} km) -> d_tau/dt = {rate:.6f} -> {tau:5.2f} s  (lag = -{60.0 - tau:5.2f} s)")

    print("\n[5] FIXED PHYSICAL RADIUS TEST (r = 100 km): Doubling Mass Slows Time")
    for m_test in (5.0, 10.0):
        rate, q_val, rs_t = clock_rate_from_r(m_test * M_SUN, 100_000.0)
        print(f"      M = {m_test:4.1f} M_sun (R_s = {rs_t/1000:5.2f} km, q = {q_val:4.2f}) -> 60.00 s becomes {60.0 * rate:5.2f} s")
    print("=" * 74)


if __name__ == "__main__":
    print_comparative_summary(mass_solar=10.0)
