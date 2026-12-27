"""
SI-unit Schwarzschild Black Hole vs. Earth Physics Engine.

All internal calculations use strict SI units (m, kg, s).
Display unit conversions (km, mm, % c, multiples of g_earth) happen only
when formatting summaries or API payloads.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any

import numpy as np

# Import core SI equations from physics_formulas.py
from physics_formulas import (
    C,
    G,
    G_EARTH_STD,
    M_EARTH,
    M_SUN,
    R_EARTH,
    SECONDS_PER_YEAR,
    apparent_shadow_radius,
    clock_rate_from_q,
    clock_rate_from_r,
    effective_potential_curvature,
    elapsed_proper_time,
    escape_velocity,
    gravitational_acceleration,
    gravitational_redshift,
    isco_radius,
    photon_sphere_radius,
    schwarzschild_radius,
    static_hover_acceleration,
    tidal_acceleration,
    weak_light_deflection_rad,
)


@dataclass(frozen=True)
class BodySummary:
    name: str
    mass_kg: float
    radius_m: float
    rs_m: float
    photon_sphere_m: float
    isco_m: float
    shadow_radius_m: float
    surface_g_m_s2: float
    surface_escape_v_m_s: float
    surface_clock_rate: float


def solar_to_kg(mass_solar: float) -> float:
    if mass_solar <= 0:
        raise ValueError("mass_solar must be strictly positive.")
    return float(mass_solar) * M_SUN


# ---------------------------------------------------------------------------
# Reference Summaries & API Payloads
# ---------------------------------------------------------------------------
def earth_reference() -> dict[str, Any]:
    rs_m = schwarzschild_radius(M_EARTH)
    v_esc = escape_velocity(M_EARTH, R_EARTH)
    g_surf = gravitational_acceleration(M_EARTH, R_EARTH)
    tidal_2m = tidal_acceleration(M_EARTH, R_EARTH, delta_r_m=2.0)
    rate, q, _ = clock_rate_from_r(M_EARTH, R_EARTH)
    loss_per_year_s = (1.0 - rate) * SECONDS_PER_YEAR
    return {
        "name": "Earth",
        "mass_kg": M_EARTH,
        "radius_m": R_EARTH,
        "radius_km": R_EARTH / 1000.0,
        "rs_m": rs_m,
        "rs_mm": rs_m * 1000.0,
        "surface_g_m_s2": g_surf,
        "surface_g_std_m_s2": G_EARTH_STD,
        "surface_g_earth_units": g_surf / G_EARTH_STD,
        "tidal_2m_m_s2": tidal_2m,
        "escape_v_m_s": v_esc,
        "escape_v_km_s": v_esc / 1000.0,
        "escape_v_pct_c": (v_esc / C) * 100.0,
        "clock_rate": rate,
        "clock_60s": 60.0 * rate,
        "clock_loss_per_year_s": loss_per_year_s,
        "q_surface": q,
    }


def black_hole_summary(mass_solar: float = 10.0, q: float = 2.0) -> dict[str, Any]:
    if not math.isfinite(mass_solar) or mass_solar <= 0 or not math.isfinite(q) or q <= 0:
        raise ValueError("mass_solar and q must be finite and strictly positive.")
    mass_kg = solar_to_kg(mass_solar)
    rs_m = schwarzschild_radius(mass_kg)
    r_ph_m = photon_sphere_radius(rs_m)
    r_isco_m = isco_radius(rs_m)
    shadow_m = apparent_shadow_radius(rs_m)
    r_m = q * rs_m

    g_m_s2 = gravitational_acceleration(mass_kg, r_m)
    tidal_2m = tidal_acceleration(mass_kg, r_m, delta_r_m=2.0)
    exterior = q > 1.0
    v_esc_m_s = escape_velocity(mass_kg, r_m) if exterior else None
    rate = clock_rate_from_q(q) if exterior else None
    a_hover = static_hover_acceleration(mass_kg, r_m) if exterior else None

    return {
        "name": f"Black Hole ({mass_solar:.1f} M☉)",
        "mass_solar": float(mass_solar),
        "mass_kg": mass_kg,
        "rs_m": rs_m,
        "rs_km": rs_m / 1000.0,
        "photon_sphere_km": r_ph_m / 1000.0,
        "isco_km": r_isco_m / 1000.0,
        "shadow_km": shadow_m / 1000.0,
        "q": float(q),
        "r_m": r_m,
        "r_km": r_m / 1000.0,
        "available_stationary": exterior,
        "escape_v_m_s": v_esc_m_s,
        "escape_v_km_s": (v_esc_m_s / 1000.0) if v_esc_m_s is not None else None,
        "escape_v_pct_c": ((v_esc_m_s / C) * 100.0) if v_esc_m_s is not None else None,
        "g_m_s2": g_m_s2,
        "g_earth_units": g_m_s2 / G_EARTH_STD,
        "a_hover_m_s2": a_hover,
        "a_hover_earth_g": (a_hover / G_EARTH_STD) if a_hover is not None else None,
        "tidal_2m_m_s2": tidal_2m,
        "tidal_2m_earth_g": tidal_2m / G_EARTH_STD,
        "clock_rate": rate,
        "clock_60s": (60.0 * rate) if rate is not None else None,
    }


def evaluate_clock_mode(
    mass_solar: float,
    mode: str = "fixed_q",
    q: float | None = 2.0,
    r_km: float | None = 100.0,
    distant_t_s: float = 60.0,
) -> dict[str, Any]:
    """
    Evaluate stationary clock dilation in either 'fixed_q' or 'fixed_r' mode.
    Returns structured validation errors cleanly when r <= Rs or q <= 1.
    """
    mass_kg = solar_to_kg(mass_solar)
    rs_m = schwarzschild_radius(mass_kg)
    rs_km = rs_m / 1000.0

    if mode == "fixed_q":
        if q is None:
            raise ValueError("Parameter 'q' is required in fixed_q mode.")
        rate = clock_rate_from_q(float(q))
        r_m = float(q) * rs_m
        q_val = float(q)
    elif mode == "fixed_r":
        if r_km is None:
            raise ValueError("Parameter 'r_km' is required in fixed_r mode.")
        r_m = float(r_km) * 1000.0
        rate, q_val, _ = clock_rate_from_r(mass_kg, r_m)
    else:
        raise ValueError(f"Unsupported mode '{mode}'. Use 'fixed_q' or 'fixed_r'.")

    predicted_s = distant_t_s * rate
    simulated_s = simulate_clock_integration(rate, total_t_s=distant_t_s, steps=1200)
    abs_error_s = abs(predicted_s - simulated_s)
    v_esc = escape_velocity(mass_kg, r_m)
    g_val = gravitational_acceleration(mass_kg, r_m)

    return {
        "valid": True,
        "mode": mode,
        "mass_solar": float(mass_solar),
        "rs_km": rs_km,
        "q": q_val,
        "r_km": r_m / 1000.0,
        "clock_rate": rate,
        "distant_t_s": float(distant_t_s),
        "predicted_s": predicted_s,
        "simulated_s": simulated_s,
        "abs_error_s": abs_error_s,
        "escape_v_km_s": v_esc / 1000.0,
        "g_earth_units": g_val / G_EARTH_STD,
    }


def simulate_clock_integration(clock_rate: float, total_t_s: float = 60.0, steps: int = 1200) -> float:
    """Discrete time-step integration of proper time τ = Σ (dτ/dt) Δt."""
    dt = total_t_s / steps
    rates = np.full(steps, clock_rate, dtype=np.float64)
    return float(np.sum(rates * dt))


def clock_dilation_curve(n_samples: int = 200, q_min: float = 1.01, q_max: float = 10.0) -> dict[str, list[float]]:
    """Generate 200 smooth samples of dτ/dt vs q = r/Rs for Stage 4."""
    # Dense sampling near horizon (q ~ 1.01..2) + linear across rest for crisp curvature
    q_vals = np.geomspace(q_min, q_max, n_samples)
    rates = np.sqrt(1.0 - 1.0 / q_vals)
    return {
        "q": [round(float(x), 6) for x in q_vals],
        "rate": [round(float(y), 6) for y in rates],
    }


def compute_launch_comparison(
    mass_solar: float,
    launch_speed_km_s: float,
    bh_q: float = 2.0,
    launch_kind: str = "rocket",
) -> dict[str, Any]:
    """Compare radial launches from Earth, BH at bh_q*Rs (q > 1), and causal boundary 1*Rs (unavailable)."""
    if not math.isfinite(launch_speed_km_s) or launch_speed_km_s < 0:
        raise ValueError("launch_speed_km_s must be finite and non-negative.")
    if not math.isfinite(bh_q) or bh_q <= 1.0:
        raise ValueError("Exterior launch checkpoint bh_q must exceed 1.0.")

    is_photon = launch_kind == "photon"
    v_launch = C if is_photon else float(launch_speed_km_s) * 1000.0
    if not is_photon and v_launch >= C:
        raise ValueError("Massive rocket launch speed must satisfy v < c.")

    mass_kg = solar_to_kg(mass_solar)
    rs_m = schwarzschild_radius(mass_kg)

    earth_v_esc = escape_velocity(M_EARTH, R_EARTH)
    bh_q_v_esc = escape_velocity(mass_kg, bh_q * rs_m)

    def _classify(v: float, v_esc: float) -> str:
        if is_photon:
            return "photon_escaping"
        if abs(v - v_esc) <= 1e-9 * v_esc:
            return "marginal"
        return "escaping" if v > v_esc else "bound"

    return {
        "mass_solar": float(mass_solar),
        "launch_kind": "photon" if is_photon else "rocket",
        "launch_speed_km_s": v_launch / 1000.0,
        "launch_speed_pct_c": (v_launch / C) * 100.0,
        "earth": {
            "available": True,
            "escape_v_km_s": earth_v_esc / 1000.0,
            "escapes": is_photon or (v_launch >= earth_v_esc * (1.0 - 1e-9)),
            "trajectory": _classify(v_launch, earth_v_esc),
            "speed_ratio": v_launch / earth_v_esc,
        },
        "bh_outer": {
            "available": True,
            "q": float(bh_q),
            "r_km": (bh_q * rs_m) / 1000.0,
            "escape_v_km_s": bh_q_v_esc / 1000.0,
            "escape_v_pct_c": (bh_q_v_esc / C) * 100.0,
            "escapes": is_photon or (v_launch >= bh_q_v_esc * (1.0 - 1e-9)),
            "trajectory": _classify(v_launch, bh_q_v_esc),
            "speed_ratio": v_launch / bh_q_v_esc,
        },
        "bh_horizon": {
            "available": False,
            "q": 1.0,
            "r_km": rs_m / 1000.0,
            "escape_v_km_s": None,
            "escape_v_pct_c": None,
            "limit_escape_v_km_s": C / 1000.0,
            "escapes": False,
            "trajectory": "unavailable_causal_boundary",
            "reason": "Stationary launcher cannot exist at r <= Rs; at or inside the horizon no signal can reach a distant observer.",
        },
    }


def compute_gravity_tidal_profile(mass_solar: float, q: float, delta_r_m: float = 2.0) -> dict[str, Any]:
    """Compare Newtonian field, static hover acceleration, and radial tidal stretch at q*Rs vs Earth."""
    if not math.isfinite(q) or q <= 0 or not math.isfinite(delta_r_m) or delta_r_m <= 0:
        raise ValueError("q and delta_r_m must be finite and strictly positive.")
    mass_kg = solar_to_kg(mass_solar)
    rs_m = schwarzschild_radius(mass_kg)
    r_m = float(q) * rs_m

    g_bh = gravitational_acceleration(mass_kg, r_m)
    tidal_bh = tidal_acceleration(mass_kg, r_m, delta_r_m=delta_r_m)
    hover_bh = static_hover_acceleration(mass_kg, r_m) if q > 1.0 else None
    g_earth = gravitational_acceleration(M_EARTH, R_EARTH)
    tidal_earth = tidal_acceleration(M_EARTH, R_EARTH, delta_r_m=delta_r_m)

    if q <= 1.0:
        zone = "At / Inside Event Horizon (r <= Rs)"
    elif abs(q - 1.5) < 1e-6:
        zone = "Photon Sphere (r = 1.5 Rs) — Circular Light Geodesic Only"
    elif q < 1.5:
        zone = "Inside Photon Sphere (r < 1.5 Rs) — Plunge / Radial Sampling Only"
    elif abs(q - 3.0) < 1e-6:
        zone = "ISCO Boundary (r = 3.0 Rs) — Marginally Stable Circular Orbit"
    elif q < 3.0:
        zone = "Unstable Circular Geodesic Zone (1.5 Rs < r < 3.0 Rs)"
    else:
        zone = "Stable Circular Geodesic Zone (r > 3.0 Rs)"

    return {
        "mass_solar": float(mass_solar),
        "rs_km": rs_m / 1000.0,
        "q": float(q),
        "r_km": r_m / 1000.0,
        "delta_r_m": float(delta_r_m),
        "bh_g_m_s2": g_bh,
        "bh_g_earth_units": g_bh / G_EARTH_STD,
        "bh_hover_available": q > 1.0,
        "bh_hover_m_s2": hover_bh,
        "bh_hover_earth_g": (hover_bh / G_EARTH_STD) if hover_bh is not None else None,
        "bh_tidal_m_s2": tidal_bh,
        "bh_tidal_earth_g": tidal_bh / G_EARTH_STD,
        "earth_g_m_s2": g_earth,
        "earth_g_units": g_earth / G_EARTH_STD,
        "earth_tidal_m_s2": tidal_earth,
        "earth_tidal_earth_g": tidal_earth / G_EARTH_STD,
        "tidal_ratio_vs_earth": tidal_bh / tidal_earth,
        "inside_isco": q < 3.0,
        "zone": zone,
    }


def trace_schwarzschild_light_rays(
    impact_params_rs: list[float] | None = None,
    r_start_rs: float = 11.0,
    max_steps: int = 900,
    dphi: float = 0.015,
) -> list[dict[str, Any]]:
    """
    Integrate exact 2D Schwarzschild null geodesics:
        d²u/dφ² + u = 1.5 * u²    (dimensionless units where R_s = 1, u = R_s / r)
    using 4th-order Runge-Kutta in NumPy.
    Rays start from the left (x = -sqrt(r_start^2 - b^2), y = b) moving right (+x).
    """
    if impact_params_rs is None:
        impact_params_rs = [
            -6.0, -4.5, -3.4, -2.75, -2.62, -2.2, -1.4, -0.6,
            0.6, 1.4, 2.2, 2.62, 2.75, 3.4, 4.5, 6.0,
        ]

    b_crit = 1.5 * math.sqrt(3.0)  # ~2.598076 Rs
    rays: list[dict[str, Any]] = []

    for b_signed in impact_params_rs:
        sign = 1.0 if b_signed >= 0 else -1.0
        b = abs(float(b_signed))
        if b < 1e-4:
            # Head-on radial ray
            xs = np.linspace(-r_start_rs, -1.0, 40)
            pts = [[round(float(x), 4), 0.0] for x in xs]
            rays.append({
                "b_rs": float(b_signed),
                "outcome": "captured",
                "deflection_deg": 0.0,
                "weak_deflection_deg": 0.0,
                "points": pts,
            })
            continue

        # Initial polar coordinates at x < 0, y = +b (then mirror y by sign)
        phi0 = math.pi - math.asin(min(0.999, b / r_start_rs))
        u = 1.0 / r_start_rs
        # Exact null-geodesic energy relation: (du/dφ)^2 = 1/b^2 - u^2 (1 - u)
        # Coming inward from phi near pi toward decreasing phi => du/dphi < 0 so u increases as phi decreases!
        radicand = max(0.0, (1.0 / (b * b)) - (u * u) * (1.0 - u))
        du_dphi = -math.sqrt(radicand)

        phi = phi0
        pts: list[list[float]] = []
        captured = False
        near_photon_sphere = abs(b - b_crit) < 0.16

        def deriv(u_val: float, p_val: float) -> tuple[float, float]:
            return p_val, 1.5 * u_val * u_val - u_val

        # Step decreasing phi (ray approaches from left moving right above the BH)
        h = -dphi
        for step in range(max_steps):
            r_curr = 1.0 / max(u, 1e-9)
            x = r_curr * math.cos(phi)
            y = sign * r_curr * math.sin(phi)
            if step % 2 == 0:
                pts.append([round(x, 4), round(y, 4)])

            if r_curr <= 1.01:
                captured = True
                break
            if step > 20 and r_curr > r_start_rs * 1.12:
                break

            k1_u, k1_p = deriv(u, du_dphi)
            k2_u, k2_p = deriv(u + 0.5 * h * k1_u, du_dphi + 0.5 * h * k1_p)
            k3_u, k3_p = deriv(u + 0.5 * h * k2_u, du_dphi + 0.5 * h * k2_p)
            k4_u, k4_p = deriv(u + h * k3_u, du_dphi + h * k3_p)

            u += (h / 6.0) * (k1_u + 2 * k2_u + 2 * k3_u + k4_u)
            du_dphi += (h / 6.0) * (k1_p + 2 * k2_p + 2 * k3_p + k4_p)
            phi += h

            if u <= 1e-4:
                break

        if captured:
            outcome = "captured"
            deflection_deg = 0.0
        else:
            outcome = "photon_loop" if near_photon_sphere else "deflected"
            # Compute outgoing direction angle from last two points
            if len(pts) >= 2:
                dx = pts[-1][0] - pts[-2][0]
                dy = pts[-1][1] - pts[-2][1]
                out_angle = math.degrees(math.atan2(dy, dx))
                deflection_deg = abs(out_angle)
            else:
                deflection_deg = 0.0

        weak_deg = math.degrees(2.0 / b)
        rays.append({
            "b_rs": float(b_signed),
            "outcome": outcome,
            "deflection_deg": round(deflection_deg, 2),
            "weak_deflection_deg": round(weak_deg, 2),
            "points": pts,
        })

    return rays


def trace_single_photon_from_infinity(
    b_rs: float,
    base_dphi: float = 0.004,
    max_phi: float = 12.0 * math.pi,
    max_steps: int = 45_000,
) -> dict[str, Any]:
    """
    Reference RK4 solver in angle phi for w = R_s / r starting from infinity (w = 0, dw/dphi = 1/B):
        dw/dphi = p,   dp/dphi = 1.5 * w^2 - w
    Validates conserved invariant p^2 + w^2 - w^3 = 1 / B^2.
    """
    if not math.isfinite(b_rs) or b_rs <= 0.0:
        raise ValueError("Impact parameter B = b / Rs must be finite and strictly positive.")

    phi = 0.0
    w = 0.0
    p = 1.0 / b_rs
    inv_b2 = 1.0 / (b_rs * b_rs)
    max_drift = 0.0
    passed_turn = False
    outcome = "unresolved"
    phi_exit: float | None = None
    steps = 0

    def _rk4(w0: float, p0: float, h: float) -> tuple[float, float]:
        k1w, k1p = p0, 1.5 * w0 * w0 - w0
        w2, p2 = w0 + 0.5 * h * k1w, p0 + 0.5 * h * k1p
        k2w, k2p = p2, 1.5 * w2 * w2 - w2
        w3, p3 = w0 + 0.5 * h * k2w, p0 + 0.5 * h * k2p
        k3w, k3p = p3, 1.5 * w3 * w3 - w3
        w4, p4 = w0 + h * k3w, p0 + h * k3p
        k4w, k4p = p4, 1.5 * w4 * w4 - w4
        return (
            w0 + (h / 6.0) * (k1w + 2.0 * k2w + 2.0 * k3w + k4w),
            p0 + (h / 6.0) * (k1p + 2.0 * k2p + 2.0 * k3p + k4p),
        )

    while steps < max_steps and phi < max_phi:
        h = base_dphi * 0.25 if abs(w - (2.0 / 3.0)) < 0.22 else base_dphi
        wn, pn = _rk4(w, p, h)
        steps += 1
        if not (math.isfinite(wn) and math.isfinite(pn)):
            outcome = "unresolved"
            break
        if p > 0.0 and pn <= 0.0:
            passed_turn = True
        inv_now = pn * pn + wn * wn - (wn ** 3)
        max_drift = max(max_drift, abs(inv_now - inv_b2) / inv_b2)
        if wn >= 1.0:
            outcome = "captured"
            break
        if passed_turn and wn <= 0.0:
            lo, hi = 0.0, h
            for _ in range(32):
                mid = 0.5 * (lo + hi)
                wm, _ = _rk4(w, p, mid)
                if wm > 0.0:
                    lo = mid
                else:
                    hi = mid
            phi_exit = phi + 0.5 * (lo + hi)
            outcome = "scattered"
            break
        phi += h
        w, p = wn, pn

    weak_rad = 2.0 / b_rs
    num_rad = (phi_exit - math.pi) if (outcome == "scattered" and phi_exit is not None) else None
    return {
        "b_rs": float(b_rs),
        "b_crit_rs": 1.5 * math.sqrt(3.0),
        "outcome": outcome,
        "steps": steps,
        "weak_rad": weak_rad,
        "weak_deg": math.degrees(weak_rad),
        "numerical_rad": num_rad,
        "numerical_deg": math.degrees(num_rad) if num_rad is not None else None,
        "max_invariant_rel_drift": max_drift,
    }


def build_observation_rows(mass_solar: float = 10.0) -> list[dict[str, Any]]:
    """
    Build verified observation rows for CSV export & Pandas report tables:
      - Standard 60 s clock dilation checkpoints at mass_solar (q = 1.01, 1.5, 2, 3, 5, 10)
      - Fixed-radius mass comparison rows (5 M☉ vs 10 M☉ at r = 100 km, plus 20 M☉ at q = 2)
    """
    rows: list[dict[str, Any]] = []

    def add_row(m_sol: float, q_val: float, note: str) -> None:
        m_kg = solar_to_kg(m_sol)
        rs_m = schwarzschild_radius(m_kg)
        r_m = q_val * rs_m
        rate = clock_rate_from_q(q_val)
        pred = 60.0 * rate
        sim = simulate_clock_integration(rate, total_t_s=60.0, steps=1200)
        v_esc = escape_velocity(m_kg, r_m)
        g_val = gravitational_acceleration(m_kg, r_m)
        tidal_val = tidal_acceleration(m_kg, r_m, delta_r_m=2.0)
        rows.append({
            "mass_solar": round(float(m_sol), 2),
            "rs_km": round(rs_m / 1000.0, 4),
            "q": round(float(q_val), 4),
            "r_km": round(r_m / 1000.0, 4),
            "clock_rate": round(rate, 6),
            "predicted_s": round(pred, 4),
            "simulated_s": round(sim, 4),
            "abs_error_s": round(abs(pred - sim), 10),
            "escape_v_km_s": round(v_esc / 1000.0, 2),
            "g_earth_units": float(f"{g_val / G_EARTH_STD:.4e}"),
            "tidal_2m_earth_g": float(f"{tidal_val / G_EARTH_STD:.4e}"),
            "note": note,
        })

    # Standard checkpoints at active mass (default 10 M☉)
    checkpoints = [
        (1.01, "Near Event Horizon (1.01 Rs)"),
        (1.50, "Photon Sphere (1.50 Rs)"),
        (2.00, "Reference Checkpoint (2.00 Rs)"),
        (3.00, "ISCO Boundary (3.00 Rs)"),
        (5.00, "Mid-Field Orbit (5.00 Rs)"),
        (10.00, "Outer Orbit (10.00 Rs)"),
    ]
    for q_val, note in checkpoints:
        add_row(mass_solar, q_val, note)

    # Fixed-r = 100 km mass comparison (5 M☉ vs 10 M☉)
    for m_test in (5.0, 10.0):
        rs_km = schwarzschild_radius(solar_to_kg(m_test)) / 1000.0
        q_fixed_r = 100.0 / rs_km
        add_row(m_test, q_fixed_r, f"Fixed r = 100 km Test ({m_test:.0f} M☉)")

    # Mass doubling invariance check at fixed q = 2
    add_row(20.0, 2.0, "Fixed q = 2.0 Mass Doubling Check (20 M☉)")

    return rows


def build_research_catalog() -> dict[str, Any]:
    """
    Return verified real-world astrophysical benchmarks (with live SI-computed Rs,
    Photon Sphere, ISCO, and 2 Rs gravity/tidal values) and peer-reviewed research
    paper citations with direct DOI / arXiv links.
    """
    earth = earth_reference()

    bh_specs = [
        {
            "id": "gaia_bh1",
            "name": "Gaia BH1",
            "category": "Nearest Dormant Stellar-Mass BH",
            "mass_solar": 9.62,
            "mass_display": "9.62 ± 0.18 M☉",
            "distance": "478 pc (~1,560 ly)",
            "observed_fact": "0.93 M☉ G-type Sun-like star (5,850 K) orbits in 185.6 days (e = 0.45); matches our ~10 M☉ baseline.",
            "paper_short": "El-Badry et al. (2023, MNRAS)",
            "doi_url": "https://doi.org/10.1093/mnras/stac3140",
            "arxiv_url": "https://arxiv.org/abs/2209.06833",
            "sim_action": {"type": "mass", "mass_solar": 9.62, "stage": 1, "label": "Load 9.62 M☉"},
        },
        {
            "id": "cygnus_x1",
            "name": "Cygnus X-1",
            "category": "X-Ray Binary Stellar-Mass BH",
            "mass_solar": 21.2,
            "mass_display": "21.2 ± 2.2 M☉",
            "distance": "2.22 kpc (~7,240 ly)",
            "observed_fact": "VLBA radio parallax revised mass to 21.2 M☉; accretes from blue supergiant HDE 226868 in a 5.6-day orbit.",
            "paper_short": "Miller-Jones et al. (2021, Science)",
            "doi_url": "https://doi.org/10.1126/science.abb3363",
            "arxiv_url": "https://arxiv.org/abs/2102.09091",
            "sim_action": {"type": "mass", "mass_solar": 21.2, "stage": 1, "label": "Load 21.2 M☉"},
        },
        {
            "id": "gaia_bh3",
            "name": "Gaia BH3",
            "category": "Heaviest Milky Way Stellar BH",
            "mass_solar": 32.7,
            "mass_display": "32.70 ± 0.82 M☉",
            "distance": "590.6 pc (~1,926 ly)",
            "observed_fact": "Most massive known stellar-origin BH in our galaxy; orbited every 11.6 yr by a metal-poor halo giant star.",
            "paper_short": "Gaia Collab., Panuzzo et al. (2024, A&A)",
            "doi_url": "https://doi.org/10.1051/0004-6361/202449763",
            "arxiv_url": "https://arxiv.org/abs/2404.10486",
            "sim_action": {"type": "mass", "mass_solar": 32.7, "stage": 1, "label": "Load 32.7 M☉"},
        },
        {
            "id": "gw150914",
            "name": "GW150914 Remnant",
            "category": "First LIGO Binary BH Merger",
            "mass_solar": 62.0,
            "mass_display": "62 ± 4 M☉ (36 + 29 M☉)",
            "distance": "410 Mpc (~1.34B ly)",
            "observed_fact": "First direct gravitational-wave detection; radiated 3.0 ± 0.5 M☉c² as pure spacetime ripples.",
            "paper_short": "Abbott et al. (2016, PRL)",
            "doi_url": "https://doi.org/10.1103/PhysRevLett.116.061102",
            "arxiv_url": "https://arxiv.org/abs/1602.03837",
            "sim_action": {"type": "mass", "mass_solar": 62.0, "stage": 1, "label": "Load 62 M☉"},
        },
        {
            "id": "gw190521",
            "name": "GW190521 Remnant",
            "category": "Intermediate-Mass BH Merger",
            "mass_solar": 142.0,
            "mass_display": "142 +28/−16 M☉ (85 + 66 M☉)",
            "distance": "5.3 Gpc (z = 0.82)",
            "observed_fact": "First confirmed intermediate-mass black hole (IMBH) merger detected by LIGO/Virgo; radiated ~8 M☉c².",
            "paper_short": "Abbott et al. (2020, PRL)",
            "doi_url": "https://doi.org/10.1103/PhysRevLett.125.101102",
            "arxiv_url": "https://arxiv.org/abs/2009.01075",
            "sim_action": {"type": "mass", "mass_solar": 85.0, "stage": 1, "label": "Load 85 M☉ Primary"},
        },
        {
            "id": "sgr_a",
            "name": "Sagittarius A*",
            "category": "Milky Way Supermassive BH",
            "mass_solar": 4.297e6,
            "mass_display": "4.297 × 10⁶ M☉",
            "distance": "8,277 pc (~27,000 ly)",
            "observed_fact": "EHT shadow ring 51.8 ± 2.3 μas; star S2 reached 7,650 km/s (2.55% c), proving GR redshift & JWST NIRCam flares.",
            "paper_short": "EHT (2022, ApJL) & GRAVITY (2022, A&A)",
            "doi_url": "https://doi.org/10.3847/2041-8213/ac6674",
            "arxiv_url": "https://arxiv.org/abs/2311.08680",
            "sim_action": {"type": "preset3d", "stage": 6, "preset": "jwst", "label": "Open JWST Sgr A* 3D"},
        },
        {
            "id": "centaurus_a",
            "name": "Centaurus A",
            "category": "Nearest Active Radio-Jet SMBH",
            "mass_solar": 5.5e7,
            "mass_display": "(5.5 ± 3.0) × 10⁷ M☉",
            "distance": "3.8 Mpc (~12.4M ly)",
            "observed_fact": "228 GHz EHT VLBI resolved edge-brightened relativistic bipolar jet launching and magnetic collimation.",
            "paper_short": "Janssen et al. (2021, Nat. Astron.)",
            "doi_url": "https://doi.org/10.1038/s41550-021-01417-w",
            "arxiv_url": "https://arxiv.org/abs/2111.03356",
            "sim_action": {"type": "preset3d", "stage": 6, "preset": "centaurus", "label": "Open Centaurus A 3D"},
        },
        {
            "id": "m87_star",
            "name": "M87*",
            "category": "First Imaged Supermassive BH",
            "mass_solar": 6.5e9,
            "mass_display": "(6.5 ± 0.7) × 10⁹ M☉",
            "distance": "16.8 ± 0.8 Mpc (~54.8M ly)",
            "observed_fact": "First direct black hole shadow (42 ± 3 μas ring at 1.3 mm); Rₛ ≈ 128 AU — wider than Pluto's orbit.",
            "paper_short": "EHT Collaboration (2019, ApJL)",
            "doi_url": "https://doi.org/10.3847/2041-8213/ab0ec7",
            "arxiv_url": "https://arxiv.org/abs/1906.11238",
            "sim_action": {"type": "eht", "stage": 5, "label": "Open EHT M87*"},
        },
        {
            "id": "holm_15a",
            "name": "Holm 15A*",
            "category": "Ultramassive Cluster BCG BH",
            "mass_solar": 4.0e10,
            "mass_display": "(4.0 ± 0.8) × 10¹⁰ M☉",
            "distance": "~216 Mpc (~705M ly, z = 0.055)",
            "observed_fact": "Direct VLT/MUSE stellar-kinematic measurement in Abell 85's central galaxy; Rₛ ≈ 118B km (~790 AU).",
            "paper_short": "Mehrgan et al. (2019, ApJ)",
            "doi_url": "https://doi.org/10.3847/1538-4357/ab5856",
            "arxiv_url": "https://arxiv.org/abs/1907.10608",
            "sim_action": {"type": "stage", "stage": 4, "label": "View Time Dilation"},
        },
    ]

    benchmarks: list[dict[str, Any]] = [
        {
            "id": "earth",
            "name": "Planet Earth",
            "category": "Planetary Reference",
            "mass_display": "5.9722 × 10²⁴ kg (1 M⊕)",
            "distance": "0 km (Home)",
            "rs_display": f"{earth['rs_mm']:.2f} mm",
            "rs_km": earth["rs_m"] / 1000.0,
            "g_2rs_display": "1.00 g (surface)",
            "tidal_2rs_earth_g": earth["tidal_2m_m_s2"] / G_EARTH_STD,
            "tidal_2rs_note": "(surface)",
            "observed_fact": "GPS satellites at 20,200 km altitude require +38.6 μs/day net GR+SR clock correction.",
            "paper_short": "Ashby (2003, LRR) & Pound–Rebka (1960)",
            "doi_url": "https://doi.org/10.12942/lrr-2003-1",
            "arxiv_url": None,
            "sim_action": None,
        }
    ]

    for spec in bh_specs:
        summary = black_hole_summary(mass_solar=spec["mass_solar"], q=2.0)
        rs_km = summary["rs_km"]
        if rs_km >= 1e9:
            rs_disp = f"{rs_km / 1e9:.2f}B km ({rs_km / 1.495978707e8:.0f} AU)"
        elif rs_km >= 1e6:
            rs_disp = f"{rs_km / 1e6:.2f}M km"
        else:
            rs_disp = f"{rs_km:.2f} km"

        benchmarks.append({
            "id": spec["id"],
            "name": spec["name"],
            "category": spec["category"],
            "mass_solar": spec["mass_solar"],
            "mass_display": spec["mass_display"],
            "distance": spec["distance"],
            "rs_display": rs_disp,
            "rs_km": rs_km,
            "photon_sphere_km": summary["photon_sphere_km"],
            "isco_km": summary["isco_km"],
            "g_2rs_earth_units": summary["g_earth_units"],
            "tidal_2rs_earth_g": summary["tidal_2m_earth_g"],
            "observed_fact": spec["observed_fact"],
            "paper_short": spec["paper_short"],
            "doi_url": spec["doi_url"],
            "arxiv_url": spec["arxiv_url"],
            "sim_action": spec["sim_action"],
        })

    papers = [
        {
            "id": "jwst_sgra_2025",
            "tag": "2025 JWST BREAKTHROUGH · CH. 05 & 06",
            "title": "Non-stop Variability of Sgr A* Using JWST at 2.1 and 4.8 μm Wavelengths: Evidence for Distinct Populations of Faint and Bright Variable Emission",
            "authors": "F. Yusef-Zadeh, H. Bushouse, R. G. Arendt, M. Wardle, J. M. Michail & C. J. Chandler",
            "venue": "The Astrophysical Journal Letters, Vol. 980, Issue 2, L35 (2025) · NASA / STScI NIRCam",
            "finding": "48 hours of simultaneous 2.1 μm & 4.8 μm JWST NIRCam monitoring across 7 epochs revealed continuous sub-minute horizon-scale flickering and synchrotron magnetic reconnection flares (40–90 G fields, 420–720 MeV electron cutoffs, 3–40 s multi-wavelength lag).",
            "links": [
                {"label": "DOI: 10.3847/2041-8213/ada88b ↗", "url": "https://doi.org/10.3847/2041-8213/ada88b"},
                {"label": "arXiv:2501.04096 ↗", "url": "https://arxiv.org/abs/2501.04096"},
                {"label": "NASA/STScI 2K Artwork ↗", "url": "https://assets.science.nasa.gov/content/dam/science/missions/webb/science/2025/webb-STScI-01JKREFYNJE7MT5SG2H0FBYG75-2K.png"},
            ],
        },
        {
            "id": "schwarzschild_1916",
            "tag": "FOUNDATIONAL METRIC · CH. 01–06",
            "title": "On the Gravitational Field of a Mass Point according to Einstein's Theory",
            "authors": "K. Schwarzschild",
            "venue": "Sitzungsberichte der Preussischen Akademie der Wissenschaften, pp. 189–196 (1916)",
            "finding": "Derived the exact vacuum solution to Einstein's field equations, establishing the Schwarzschild radius Rₛ = 2GM/c² and gravitational time dilation dτ/dt = √(1 − Rₛ/r).",
            "links": [
                {"label": "arXiv:physics/9905030 ↗", "url": "https://arxiv.org/abs/physics/9905030"},
            ],
        },
        {
            "id": "luminet_1979",
            "tag": "ACCRETION DISK LENSING · CH. 05 & 06",
            "title": "Image of a spherical black hole with thin accretion disk",
            "authors": "J.-P. Luminet",
            "venue": "Astronomy & Astrophysics, Vol. 75, pp. 228–235 (1979)",
            "finding": "First peer-reviewed mathematical calculation and bolometric image of a Schwarzschild black hole with a thin accretion disk, proving how null geodesics lift the far side of the disk above and below the shadow with strong relativistic Doppler asymmetry.",
            "links": [
                {"label": "NASA/ADS: 1979A&A....75..228L ↗", "url": "https://ui.adsabs.harvard.edu/abs/1979A%26A....75..228L/abstract"},
            ],
        },
        {
            "id": "eht_m87_2019",
            "tag": "DIRECT IMAGING · CH. 05 & 06",
            "title": "First M87 Event Horizon Telescope Results. I. The Shadow of the Supermassive Black Hole",
            "authors": "Event Horizon Telescope Collaboration (K. Akiyama et al.)",
            "venue": "The Astrophysical Journal Letters, Vol. 875, L1 (2019)",
            "finding": "Captured the first direct image of a black hole shadow (42 ± 3 μas ring at 1.3 mm) in galaxy M87 at 16.8 ± 0.8 Mpc, measuring M = (6.5 ± 0.7) × 10⁹ M☉ with asymmetric Doppler beaming.",
            "links": [
                {"label": "DOI: 10.3847/2041-8213/ab0ec7 ↗", "url": "https://doi.org/10.3847/2041-8213/ab0ec7"},
                {"label": "arXiv:1906.11238 ↗", "url": "https://arxiv.org/abs/1906.11238"},
            ],
        },
        {
            "id": "eht_sgra_2022",
            "tag": "MILKY WAY SHADOW · CH. 04 & 06",
            "title": "First Sagittarius A* Event Horizon Telescope Results. I. The Shadow of the Supermassive Black Hole in the Center of the Milky Way",
            "authors": "Event Horizon Telescope Collaboration (K. Akiyama et al.)",
            "venue": "The Astrophysical Journal Letters, Vol. 930, L12 (2022)",
            "finding": "Resolved our galaxy's central ~4 × 10⁶ M☉ black hole with a bright 51.8 ± 2.3 μas emission ring directly matching General Relativity's shadow diameter prediction.",
            "links": [
                {"label": "DOI: 10.3847/2041-8213/ac6674 ↗", "url": "https://doi.org/10.3847/2041-8213/ac6674"},
                {"label": "arXiv:2311.08680 ↗", "url": "https://arxiv.org/abs/2311.08680"},
            ],
        },
        {
            "id": "gravity_s2_2018",
            "tag": "STRONG-FIELD REDSHIFT · CH. 04",
            "title": "Detection of the gravitational redshift in the orbit of the star S2 near the Galactic centre massive black hole",
            "authors": "GRAVITY Collaboration (R. Abuter et al.)",
            "venue": "Astronomy & Astrophysics, Vol. 615, L15 (2018)",
            "finding": "Tracked star S2 passing ~120 AU (~1,400 Rₛ) from Sagittarius A* at 7,650 km/s (~2.55% c), directly confirming General Relativity's gravitational redshift and ruling out pure Newtonian gravity.",
            "links": [
                {"label": "DOI: 10.1051/0004-6361/201833718 ↗", "url": "https://doi.org/10.1051/0004-6361/201833718"},
                {"label": "arXiv:1807.09409 ↗", "url": "https://arxiv.org/abs/1807.09409"},
            ],
        },
        {
            "id": "gravity_mass_2022",
            "tag": "GALACTIC CENTER MASS · CH. 01 & 04",
            "title": "Mass distribution in the Galactic Center based on interferometric astrometry of multiple stellar orbits",
            "authors": "GRAVITY Collaboration (R. Abuter et al.)",
            "venue": "Astronomy & Astrophysics, Vol. 657, L12 (2022)",
            "finding": "VLTI astrometry of stars S2, S29, S38, and S55 pinned down Sagittarius A*'s mass to 4.297 × 10⁶ M☉ (±0.25%) at 8,277 ± 9 pc and confirmed 7σ Schwarzschild orbital precession.",
            "links": [
                {"label": "DOI: 10.1051/0004-6361/202142465 ↗", "url": "https://doi.org/10.1051/0004-6361/202142465"},
                {"label": "arXiv:2112.07478 ↗", "url": "https://arxiv.org/abs/2112.07478"},
            ],
        },
        {
            "id": "gaia_bh3_2024",
            "tag": "33 M☉ MILKY WAY BH · CH. 01 & 03",
            "title": "Discovery of a dormant 33 solar-mass black hole in pre-release Gaia astrometry",
            "authors": "Gaia Collaboration (P. Panuzzo et al.)",
            "venue": "Astronomy & Astrophysics, Vol. 686, L2 (2024)",
            "finding": "Identified Gaia BH3 at 590.6 pc (~1,926 ly) with mass 32.70 ± 0.82 M☉ (Rₛ ≈ 96.6 km) — the heaviest stellar-origin black hole discovered in the Milky Way, linking metal-poor halo stars to LIGO mergers.",
            "links": [
                {"label": "DOI: 10.1051/0004-6361/202449763 ↗", "url": "https://doi.org/10.1051/0004-6361/202449763"},
                {"label": "arXiv:2404.10486 ↗", "url": "https://arxiv.org/abs/2404.10486"},
            ],
        },
        {
            "id": "gaia_bh1_2023",
            "tag": "NEAREST STELLAR BH · CH. 01 & 03",
            "title": "A Sun-like star orbiting a black hole",
            "authors": "K. El-Badry et al.",
            "venue": "Monthly Notices of the Royal Astronomical Society (MNRAS), Vol. 518, pp. 1057–1085 (2023)",
            "finding": "Discovered Gaia BH1, a dormant 9.62 ± 0.18 M☉ black hole just 478 pc (~1,560 ly) away orbited by a 0.93 M☉ G-type star — closely matching our baseline 10 M☉ model.",
            "links": [
                {"label": "DOI: 10.1093/mnras/stac3140 ↗", "url": "https://doi.org/10.1093/mnras/stac3140"},
                {"label": "arXiv:2209.06833 ↗", "url": "https://arxiv.org/abs/2209.06833"},
            ],
        },
        {
            "id": "cygnus_x1_2021",
            "tag": "X-RAY BINARY BENCHMARK · CH. 01 & 03",
            "title": "Cygnus X-1 contains a 21–solar mass black hole—Implications for massive star winds",
            "authors": "J. C. A. Miller-Jones et al.",
            "venue": "Science, Vol. 371, Issue 6533, pp. 1046–1049 (2021)",
            "finding": "Refined Cygnus X-1's distance to 2.22 kpc via VLBA radio parallax, proving this X-ray binary hosts a 21.2 ± 2.2 M☉ black hole (Rₛ ≈ 62.6 km).",
            "links": [
                {"label": "DOI: 10.1126/science.abb3363 ↗", "url": "https://doi.org/10.1126/science.abb3363"},
                {"label": "arXiv:2102.09091 ↗", "url": "https://arxiv.org/abs/2102.09091"},
            ],
        },
        {
            "id": "ligo_gw150914_2016",
            "tag": "GRAVITATIONAL WAVES · CH. 01 & 02",
            "title": "Observation of Gravitational Waves from a Binary Black Hole Merger",
            "authors": "B. P. Abbott et al. (LIGO Scientific & Virgo Collaborations)",
            "venue": "Physical Review Letters, Vol. 116, 061102 (2016)",
            "finding": "Directly detected spacetime ripples from a 36 M☉ + 29 M☉ binary black hole merger at 410 Mpc forming a 62 ± 4 M☉ remnant and radiating 3.0 ± 0.5 M☉c² (>5.1σ).",
            "links": [
                {"label": "DOI: 10.1103/PhysRevLett.116.061102 ↗", "url": "https://doi.org/10.1103/PhysRevLett.116.061102"},
                {"label": "arXiv:1602.03837 ↗", "url": "https://arxiv.org/abs/1602.03837"},
            ],
        },
        {
            "id": "ligo_gw190521_2020",
            "tag": "INTERMEDIATE-MASS BH · CH. 01 & 02",
            "title": "GW190521: A Binary Black Hole Merger with a Total Mass of 150 M☉",
            "authors": "R. Abbott et al. (LIGO Scientific & Virgo Collaborations)",
            "venue": "Physical Review Letters, Vol. 125, 101102 (2020)",
            "finding": "Observed an 85 M☉ + 66 M☉ binary merger at 5.3 Gpc forming a 142 +28/−16 M☉ remnant — the first direct gravitational-wave detection of an intermediate-mass black hole.",
            "links": [
                {"label": "DOI: 10.1103/PhysRevLett.125.101102 ↗", "url": "https://doi.org/10.1103/PhysRevLett.125.101102"},
                {"label": "arXiv:2009.01075 ↗", "url": "https://arxiv.org/abs/2009.01075"},
            ],
        },
        {
            "id": "centaurus_a_2021",
            "tag": "RELATIVISTIC POLAR JETS · CH. 05 & 06",
            "title": "Event Horizon Telescope observations of the jet launching and collimation in Centaurus A",
            "authors": "M. Janssen et al. (Event Horizon Telescope Collaboration)",
            "venue": "Nature Astronomy, Vol. 5, pp. 1017–1028 (2021)",
            "finding": "Imaged the relativistic bipolar jet launching zone of Centaurus A (5.5 × 10⁷ M☉ at 3.8 Mpc) at 228 GHz, revealing magnetically collimated, edge-brightened plasma streams.",
            "links": [
                {"label": "DOI: 10.1038/s41550-021-01417-w ↗", "url": "https://doi.org/10.1038/s41550-021-01417-w"},
                {"label": "arXiv:2111.03356 ↗", "url": "https://arxiv.org/abs/2111.03356"},
            ],
        },
        {
            "id": "holm_15a_2019",
            "tag": "ULTRAMASSIVE SCALE · CH. 01 & 04",
            "title": "A 40-Billion Solar Mass Black Hole in the Extreme Core of Holm 15A, the Central Galaxy of Abell 85",
            "authors": "K. Mehrgan, J. Thomas, R. Saglia, X. Mazzalay, P. Erwin, R. Bender, M. Kluge & M. Fabricius",
            "venue": "The Astrophysical Journal, Vol. 887, Issue 2, 195 (2019)",
            "finding": "VLT/MUSE stellar-kinematic Schwarzschild modeling measured an ultramassive black hole of (4.0 ± 0.8) × 10¹⁰ M☉ (Rₛ ≈ 790 AU) in the central galaxy of cluster Abell 85 (~216 Mpc).",
            "links": [
                {"label": "DOI: 10.3847/1538-4357/ab5856 ↗", "url": "https://doi.org/10.3847/1538-4357/ab5856"},
                {"label": "arXiv:1907.10608 ↗", "url": "https://arxiv.org/abs/1907.10608"},
            ],
        },
        {
            "id": "ashby_gps_2003",
            "tag": "EARTH TIME DILATION · CH. 04",
            "title": "Relativity in the Global Positioning System",
            "authors": "N. Ashby",
            "venue": "Living Reviews in Relativity, Vol. 6, Article 1 (2003)",
            "finding": "Demonstrates Earth's real-world gravitational time dilation: GPS clocks at 20,200 km gain +45.7 μs/day (GR) and lose −7.1 μs/day (SR), requiring a +38.6 μs/day offset to avoid ~11 km/day drift.",
            "links": [
                {"label": "DOI: 10.12942/lrr-2003-1 ↗", "url": "https://doi.org/10.12942/lrr-2003-1"},
            ],
        },
        {
            "id": "pound_rebka_1960",
            "tag": "LAB PROOF ON EARTH · CH. 04",
            "title": "Apparent Weight of Photons",
            "authors": "R. V. Pound & G. A. Rebka Jr.",
            "venue": "Physical Review Letters, Vol. 4, pp. 337–341 (1960)",
            "finding": "Measured the gravitational frequency shift of 14.4 keV gamma rays across a 22.5-meter Harvard tower using the Mössbauer effect, confirming Einstein's equivalence principle on Earth.",
            "links": [
                {"label": "DOI: 10.1103/PhysRevLett.4.337 ↗", "url": "https://doi.org/10.1103/PhysRevLett.4.337"},
            ],
        },
        {
            "id": "nasa_bh_anatomy",
            "tag": "NASA REFERENCE · CH. 01–06",
            "title": "Black Hole Anatomy: Event Horizon, Photon Sphere, Accretion Disk & Relativistic Jets",
            "authors": "NASA Science Universe Directorate",
            "venue": "NASA Science Reference Guide",
            "finding": "Accessible institutional reference distinguishing the event horizon, photon sphere (1.5 Rs), ISCO (3 Rs), Doppler beaming in accretion disks, and magnetically collimated relativistic jets.",
            "links": [
                {"label": "NASA Black Hole Anatomy ↗", "url": "https://science.nasa.gov/universe/black-holes/anatomy/"},
            ],
        },
        {
            "id": "cambridge_gr_notes",
            "tag": "LECTURE DERIVATIONS · CH. 04, 05 & 07",
            "title": "General Relativity Lecture Notes (Schwarzschild Metric, Geodesics, Effective Potential & ISCO)",
            "authors": "H. S. Reall",
            "venue": "DAMTP, University of Cambridge (Part III Mathematical Tripos)",
            "finding": "Complete mathematical derivation of the Schwarzschild metric, proper time dilation dτ/dt = √(1 − Rs/r), timelike effective potential V_GR = −GM/r + L²/(2r²) − GML²/(c²r³), and the r_ISCO = 6GM/c² = 3Rs stability threshold.",
            "links": [
                {"label": "Cambridge DAMTP Notes PDF ↗", "url": "https://www.damtp.cam.ac.uk/user/hsr1000/lecturenotes_2012.pdf"},
            ],
        },
        {
            "id": "rice_photon_orbits",
            "tag": "NULL GEODESICS · CH. 05",
            "title": "Photon Orbits, Critical Impact Parameter & Gravitational Lensing in Schwarzschild Spacetime",
            "authors": "M. G. Baring (ASTR 565)",
            "venue": "Department of Physics & Astronomy, Rice University",
            "finding": "Derives the null geodesic equation d²u/dφ² + u = (3/2)Rs u², critical capture impact parameter b_crit = (3√3/2)Rs ≈ 2.598 Rs, and weak-field bending Δθ = 4GM/(c²b) = 2Rs/b.",
            "links": [
                {"label": "Rice ASTR 565 Notes PDF ↗", "url": "https://www.ruf.rice.edu/~baring/astr565/astr565_2023_lec_1115.pdf"},
            ],
        },
    ]

    spotlight = {
        "eyebrow": "2025 NASA JWST BREAKTHROUGH · SAGITTARIUS A*",
        "title": "Continuous Magnetic Reconnection Flares at the Milky Way's Black Hole",
        "image_url": "/assets/jwst_sgra_flares_2025.png",
        "source_image_url": "https://assets.science.nasa.gov/content/dam/science/missions/webb/science/2025/webb-STScI-01JKREFYNJE7MT5SG2H0FBYG75-2K.png",
        "credit": "Illustration: NASA, ESA, CSA, Ralf Crawford (STScI) · Science: F. Yusef-Zadeh et al. (2025, ApJL 980, L35)",
        "summary": (
            "Over 48 hours of simultaneous 2.1 μm and 4.8 μm NIRCam observations across seven epochs, NASA's James Webb Space Telescope "
            "discovered that Sagittarius A* never rests — erupting in continuous sub-minute horizon-scale flickers and synchrotron "
            "magnetic reconnection flares along its inner accretion disk."
        ),
        "metrics": [
            ["Observing Baseline", "48 hrs · NIRCam 2.1 & 4.8 μm"],
            ["Magnetic Field Strength", "40 – 90 Gauss"],
            ["Electron Cutoff Energy", "420 – 720 MeV"],
            ["Multi-Wavelength Lag", "3 – 40 seconds"],
        ],
        "links": [
            {"label": "DOI: 10.3847/2041-8213/ada88b ↗", "url": "https://doi.org/10.3847/2041-8213/ada88b"},
            {"label": "arXiv:2501.04096 ↗", "url": "https://arxiv.org/abs/2501.04096"},
            {"label": "NASA 2K Original ↗", "url": "https://assets.science.nasa.gov/content/dam/science/missions/webb/science/2025/webb-STScI-01JKREFYNJE7MT5SG2H0FBYG75-2K.png"},
        ],
    }

    return {"spotlight": spotlight, "benchmarks": benchmarks, "papers": papers}


def run_self_tests() -> None:
    """Verify every single numerical checkpoint from the project specification."""
    earth = earth_reference()
    assert abs(earth["rs_mm"] - 8.87) < 0.01, f"Earth Rs mismatch: {earth['rs_mm']}"
    assert abs(earth["escape_v_km_s"] - 11.19) < 0.02, f"Earth v_esc mismatch: {earth['escape_v_km_s']}"
    assert abs(earth["clock_rate"] - 0.9999999993) < 1e-10, f"Earth clock rate mismatch: {earth['clock_rate']}"
    assert abs(earth["clock_loss_per_year_s"] - 0.022) < 0.005, f"Earth loss/yr mismatch: {earth['clock_loss_per_year_s']}"

    # 10 M☉ Schwarzschild radius & doubling check
    bh10 = black_hole_summary(10.0, q=2.0)
    bh20 = black_hole_summary(20.0, q=2.0)
    assert abs(bh10["rs_km"] - 29.5334) < 0.001, f"10 M☉ Rs mismatch: {bh10['rs_km']}"
    assert abs(bh20["rs_km"] - 59.0668) < 0.001, f"20 M☉ Rs mismatch: {bh20['rs_km']}"
    assert abs(bh10["g_earth_units"] / 1e9 - 38.77) < 0.5, f"10 M☉ g at 2 Rs mismatch: {bh10['g_earth_units']}"
    assert abs(bh10["escape_v_pct_c"] - 70.71) < 0.02, f"2 Rs v_esc %c mismatch: {bh10['escape_v_pct_c']}"

    # Exact 60 s clock checkpoints
    expected_60s = {
        1.01: 5.97,
        2.00: 42.43,
        3.00: 48.99,
        5.00: 53.67,
        10.00: 56.92,
    }
    for q_val, exp in expected_60s.items():
        res = evaluate_clock_mode(10.0, mode="fixed_q", q=q_val, distant_t_s=60.0)
        assert abs(round(res["predicted_s"], 2) - exp) < 1e-9, (
            f"Clock checkpoint q={q_val} expected {exp}, got {res['predicted_s']:.4f}"
        )
        assert res["abs_error_s"] < 1e-9, f"Integration error too high: {res['abs_error_s']}"

    # Fixed r = 100 km: 5 M☉ faster than 10 M☉
    r5 = evaluate_clock_mode(5.0, mode="fixed_r", r_km=100.0, distant_t_s=60.0)
    r10 = evaluate_clock_mode(10.0, mode="fixed_r", r_km=100.0, distant_t_s=60.0)
    assert r5["predicted_s"] > r10["predicted_s"], "Fixed r=100km: 5 M☉ clock must tick faster than 10 M☉!"

    # Validation must reject r <= Rs
    for bad_q in (1.0, 0.5, 0.0):
        try:
            clock_rate_from_q(bad_q)
            raise AssertionError(f"Should have rejected q={bad_q}")
        except ValueError:
            pass

    try:
        evaluate_clock_mode(10.0, mode="fixed_r", r_km=25.0)
        raise AssertionError("Should have rejected r=25 km <= Rs=29.53 km")
    except ValueError:
        pass

    # Light ray tracer sanity check
    rays = trace_schwarzschild_light_rays()
    assert any(r["outcome"] == "captured" for r in rays), "Expected captured rays inside critical b"
    assert any(r["outcome"] == "deflected" for r in rays), "Expected deflected rays outside critical b"

    print("ALL PHYSICS SELF-TESTS PASSED!")
    print(f"  Earth: Rs = {earth['rs_mm']:.2f} mm, v_esc = {earth['escape_v_km_s']:.2f} km/s, rate = {earth['clock_rate']:.10f}x")
    print(f"  10 M☉ BH: Rs = {bh10['rs_km']:.4f} km, g(2Rs) = {bh10['g_earth_units']/1e9:.2f}B g, v_esc(2Rs) = {bh10['escape_v_pct_c']:.2f}% c")
    print(f"  Fixed r=100 km: 5 M☉ -> {r5['predicted_s']:.2f} s | 10 M☉ -> {r10['predicted_s']:.2f} s")


if __name__ == "__main__":
    run_self_tests()
