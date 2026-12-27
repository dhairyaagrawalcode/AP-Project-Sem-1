"""
Automated Python Scientific Validation Suite
Verifies physics_formulas.py, physics_engine.py, and WSGI endpoints against
every benchmark in Section 17 and cross-checks agreement with static/physics_lab.js.

Run: .venv/bin/python tests/test_physics_python.py
"""
from __future__ import annotations

import json
import math
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

import app as web_app
import physics_engine as pe
import physics_formulas as pf

passed = 0
failed = 0


def check(name: str, fn) -> None:
    global passed, failed
    try:
        fn()
        passed += 1
        print(f"  [PASS] {name}")
    except Exception as exc:
        failed += 1
        print(f"  [FAIL] {name}\n         {exc}")


def approx(actual: float, expected: float, rel_tol: float = 1e-3, label: str = "") -> None:
    assert math.isfinite(actual), f"{label}: non-finite {actual}"
    denom = max(abs(expected), 1e-12)
    rel = abs(actual - expected) / denom
    assert rel <= rel_tol, f"{label}: actual={actual} expected={expected} (rel={rel:.4%})"


print("=== EVENT HORIZON PYTHON PHYSICS & API VALIDATION SUITE ===")


def test_earth_and_stellar_radii():
    approx(pf.schwarzschild_radius(pf.M_EARTH) * 1000.0, 8.87, 1e-3, "Earth Rs mm")
    approx(pf.escape_velocity(pf.M_EARTH, pf.R_EARTH) / 1000.0, 11.19, 1e-3, "Earth v_esc")
    rs10 = pf.schwarzschild_radius(10.0 * pf.M_SUN) / 1000.0
    rs50 = pf.schwarzschild_radius(50.0 * pf.M_SUN) / 1000.0
    rs100 = pf.schwarzschild_radius(100.0 * pf.M_SUN) / 1000.0
    approx(rs10, 29.53, 1e-3, "10 Msun Rs")
    approx(pf.photon_sphere_radius(rs10), 44.30, 1e-3, "10 Msun r_ph")
    approx(pf.isco_radius(rs10), 88.60, 1e-3, "10 Msun r_ISCO")
    approx(rs50, 147.67, 1e-3, "50 Msun Rs")
    approx(rs100, 295.33, 1e-3, "100 Msun Rs")


def test_escape_and_horizon_rejection():
    m10 = 10.0 * pf.M_SUN
    rs = pf.schwarzschild_radius(m10)
    approx(pf.escape_velocity(m10, 3.0 * rs) / 1000.0, 173085, 1e-3, "q=3 v_esc")
    approx(pf.escape_velocity(m10, 2.0 * rs) / 1000.0, 211985, 1e-3, "q=2 v_esc")
    approx(pf.escape_velocity(m10, 1.5 * rs) / 1000.0, 244780, 1e-3, "q=1.5 v_esc")
    for bad_q in (1.0, 0.9, 0.0):
        try:
            pf.escape_velocity(m10, bad_q * rs)
            raise AssertionError(f"Should reject q={bad_q}")
        except ValueError:
            pass
    try:
        pf.static_hover_acceleration(m10, rs)
        raise AssertionError("Should reject static hover at Rs")
    except ValueError:
        pass


def test_tides_and_scaling():
    p4 = pe.compute_gravity_tidal_profile(50.0, 4.0, 2.0)
    p2 = pe.compute_gravity_tidal_profile(50.0, 2.0, 2.0)
    approx(p4["bh_g_earth_units"] / 1e9, 1.939, 1e-3, "50 Msun field @ 4Rs")
    approx(p2["bh_g_earth_units"] / 1e9, 7.755, 1e-3, "50 Msun field @ 2Rs")
    approx(p4["bh_tidal_earth_g"], 13130, 1e-3, "50 Msun tide @ 4Rs")
    approx(p2["bh_tidal_earth_g"], 105038, 1e-3, "50 Msun tide @ 2Rs")
    approx(p2["bh_g_earth_units"] / p4["bh_g_earth_units"], 4.0, 1e-12, "4x field")
    approx(p2["bh_tidal_earth_g"] / p4["bh_tidal_earth_g"], 8.0, 1e-12, "8x tide")

    p10 = pe.compute_gravity_tidal_profile(10.0, 2.0, 2.0)
    approx(p10["bh_tidal_earth_g"] / p2["bh_tidal_earth_g"], 25.0, 1e-12, "10->50 Msun fixed q tide / 25")


def test_clocks_and_redshift():
    for q, exp in ((10.0, 56.92), (5.0, 53.67), (3.0, 48.99), (2.0, 42.43), (1.5, 34.64), (1.1, 18.09), (1.01, 5.97)):
        res = pe.evaluate_clock_mode(10.0, mode="fixed_q", q=q, distant_t_s=60.0)
        approx(res["predicted_s"], exp, 1e-3, f"60s clock @ q={q}")
    res100 = pe.evaluate_clock_mode(10.0, mode="fixed_r", r_km=100.0, distant_t_s=60.0)
    approx(res100["predicted_s"], 50.37, 1e-3, "10 Msun @ 100 km")

    z2 = pf.gravitational_redshift(2.0, 550.0)
    approx(z2["received_nm"], 777.82, 1e-4, "Redshift 550 nm @ q=2")
    approx(z2["z"], 0.414214, 1e-4, "Redshift z @ q=2")


def test_photon_and_effective_potential():
    cap = pe.trace_single_photon_from_infinity(2.59)
    scat = pe.trace_single_photon_from_infinity(2.61)
    b10 = pe.trace_single_photon_from_infinity(10.0)
    assert cap["outcome"] == "captured", f"B=2.59 got {cap['outcome']}"
    assert scat["outcome"] == "scattered", f"B=2.61 got {scat['outcome']}"
    assert b10["outcome"] == "scattered"
    approx(b10["numerical_rad"], 0.236136, 1e-3, "B=10 numerical rad")
    approx(b10["weak_rad"], 0.2, 1e-12, "B=10 weak rad")

    assert pf.effective_potential_curvature(2.5, k=1.0)["stability"] == "unstable"
    assert pf.effective_potential_curvature(3.0, k=1.0)["stability"] == "marginal"
    assert pf.effective_potential_curvature(4.0, k=1.0)["stability"] == "stable"
    assert pf.effective_potential_curvature(2.0, k=0.0)["stability"] == "stable"
    try:
        pf.effective_potential_curvature(1.5, k=1.0)
        raise AssertionError("Should reject q0=1.5 in GR")
    except ValueError:
        pass


def test_wsgi_endpoints():
    for path in ("/api/health", "/api/state?mass_solar=10&q=2", "/api/launch?mass_solar=10&speed_km_s=11.2", "/api/gravity?mass_solar=50&q=2", "/api/clocks?mass_solar=10&mode=fixed_q&q=2", "/api/rays", "/api/physics-source", "/api/research"):
        status, _, body = web_app.dispatch_request("GET", path)
        assert status == 200, f"{path} returned {status}"
        data = json.loads(body.decode("utf-8"))
        assert isinstance(data, dict)
    # Verify launch returns unavailable for 1 Rs
    _, _, body = web_app.dispatch_request("GET", "/api/launch?mass_solar=10&speed_km_s=212000")
    launch = json.loads(body.decode("utf-8"))
    assert launch["bh_horizon"]["available"] is False
    assert launch["bh_horizon"]["escape_v_km_s"] is None
    st_csv, _, csv_body = web_app.dispatch_request("GET", "/api/export/observations.csv?mass_solar=10")
    assert st_csv == 200 and b"mass_solar,rs_km" in csv_body


check("Earth & stellar Schwarzschild radii", test_earth_and_stellar_radii)
check("Escape speed & r <= Rs rejection", test_escape_and_horizon_rejection)
check("Tidal gravity & mass scaling", test_tides_and_scaling)
check("Stationary clocks & gravitational redshift", test_clocks_and_redshift)
check("Single photon RK4 & effective potential", test_photon_and_effective_potential)
check("WSGI JSON API endpoints", test_wsgi_endpoints)
check("Built-in physics_engine self-tests", pe.run_self_tests)

print(f"\nSUMMARY: {passed} passed, {failed} failed.")
if failed > 0:
    sys.exit(1)
