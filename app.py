"""
Earth vs. Black Hole — Local Offline Exhibition Server.

Starts a lightweight threaded Python HTTP + JSON API server on localhost,
serves the 100% offline HTML5 Canvas 2D web app, computes real SI physics via
physics_engine.py, exports verified Pandas CSVs, and generates Matplotlib report plots.

Usage:
    python app.py                   # Starts on port 8080 and opens browser
    python app.py --port 8090       # Custom port
    python app.py --no-browser      # Do not auto-open browser tab
"""

from __future__ import annotations

import argparse
import io
import json
import mimetypes
import threading
import webbrowser
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlparse

import pandas as pd

import generate_report_plots as grp
import physics_engine as pe

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
OUTPUT_DIR = BASE_DIR / "output"

# Cache deterministic light-ray trajectories once at startup (fast RK4)
_CACHED_RAYS = pe.trace_schwarzschild_light_rays()
_PLOT_LOCK = threading.Lock()


def _parse_float(params: dict[str, list[str]], key: str, default: float) -> float:
    raw = params.get(key, [None])[0]
    if raw is None or raw == "":
        return default
    return float(raw)


class ExhibitionRequestHandler(BaseHTTPRequestHandler):
    server_version = "EarthVsBlackHole/1.0"

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        # Keep console output crisp and readable during exhibition demos
        if self.path.startswith("/api/"):
            super().log_message(format, *args)

    def _send_json(self, payload: dict[str, Any], status: HTTPStatus = HTTPStatus.OK) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(body)

    def _send_bytes(
        self,
        data: bytes,
        content_type: str,
        status: HTTPStatus = HTTPStatus.OK,
        extra_headers: dict[str, str] | None = None,
    ) -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(data)))
        if extra_headers:
            for k, v in extra_headers.items():
                self.send_header(k, v)
        self.end_headers()
        self.wfile.write(data)

    def _serve_file(self, root: Path, rel_path: str) -> None:
        safe_path = (root / rel_path).resolve()
        if not str(safe_path).startswith(str(root.resolve())) or not safe_path.is_file():
            self.send_error(HTTPStatus.NOT_FOUND, "File not found")
            return
        ctype, _ = mimetypes.guess_type(str(safe_path))
        if ctype is None:
            ctype = "application/octet-stream"
        if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
            ctype = f"{ctype}; charset=utf-8"
        self._send_bytes(
            safe_path.read_bytes(),
            ctype,
            extra_headers={"Cache-Control": "no-cache"},
        )

    def do_GET(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        path = parsed.path
        params = parse_qs(parsed.query)

        # ---- JSON Physics API ----
        try:
            if path == "/api/health":
                self._send_json({"ok": True, "offline": True})
                return

            if path == "/api/state":
                mass_solar = _parse_float(params, "mass_solar", 10.0)
                q = _parse_float(params, "q", 2.0)
                self._send_json({
                    "earth": pe.earth_reference(),
                    "black_hole": pe.black_hole_summary(mass_solar=mass_solar, q=q),
                    "clock_curve": pe.clock_dilation_curve(n_samples=200),
                    "constants": {"G": pe.G, "c": pe.C, "M_sun": pe.M_SUN, "g_earth": pe.G_EARTH_STD},
                })
                return

            if path == "/api/launch":
                mass_solar = _parse_float(params, "mass_solar", 10.0)
                speed_km_s = _parse_float(params, "speed_km_s", 11.2)
                bh_q = _parse_float(params, "bh_q", 2.0)
                self._send_json(pe.compute_launch_comparison(mass_solar, speed_km_s, bh_q))
                return

            if path == "/api/gravity":
                mass_solar = _parse_float(params, "mass_solar", 10.0)
                q = _parse_float(params, "q", 2.0)
                delta_r = _parse_float(params, "delta_r", 2.0)
                self._send_json(pe.compute_gravity_tidal_profile(mass_solar, q, delta_r))
                return

            if path == "/api/clocks":
                mass_solar = _parse_float(params, "mass_solar", 10.0)
                mode = params.get("mode", ["fixed_q"])[0]
                q = _parse_float(params, "q", 2.0)
                r_km = _parse_float(params, "r_km", 100.0)
                distant_t = _parse_float(params, "distant_t", 60.0)
                payload = pe.evaluate_clock_mode(
                    mass_solar=mass_solar,
                    mode=mode,
                    q=q,
                    r_km=r_km,
                    distant_t_s=distant_t,
                )
                self._send_json(payload)
                return

            if path == "/api/rays":
                self._send_json({"rays": _CACHED_RAYS, "b_crit_rs": 1.5 * (3.0 ** 0.5)})
                return

            if path == "/api/physics-source":
                src_path = BASE_DIR / "physics_formulas.py"
                self._send_json({
                    "filename": "physics_formulas.py",
                    "path": str(src_path),
                    "source": src_path.read_text(encoding="utf-8"),
                })
                return

            if path == "/api/research":
                self._send_json(pe.build_research_catalog())
                return

            if path == "/api/export/observations.csv":
                mass_solar = _parse_float(params, "mass_solar", 10.0)
                rows = pe.build_observation_rows(mass_solar=mass_solar)
                df = pd.DataFrame(rows)
                preferred = [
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
                df = df[preferred]
                OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
                df.to_csv(OUTPUT_DIR / "observations.csv", index=False)

                buf = io.StringIO()
                df.to_csv(buf, index=False)
                csv_bytes = buf.getvalue().encode("utf-8")
                self._send_bytes(
                    csv_bytes,
                    "text/csv; charset=utf-8",
                    extra_headers={
                        "Content-Disposition": f'attachment; filename="observations_{mass_solar:g}Msun.csv"',
                        "Cache-Control": "no-store",
                    },
                )
                return

        except ValueError as exc:
            self._send_json({"valid": False, "error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
            return
        except Exception as exc:  # pragma: no cover
            self._send_json({"valid": False, "error": f"Server error: {exc}"}, status=HTTPStatus.INTERNAL_SERVER_ERROR)
            return

        # ---- Generated Report Outputs (Plots & CSVs) ----
        if path.startswith("/output/"):
            rel = path.removeprefix("/output/")
            self._serve_file(OUTPUT_DIR, rel)
            return

        # ---- Offline Static Frontend ----
        if path == "/" or path == "":
            self._serve_file(STATIC_DIR, "index.html")
            return

        if path == "/favicon.ico":
            self._serve_file(STATIC_DIR, "favicon.png")
            return

        self._serve_file(STATIC_DIR, path.lstrip("/"))

    def do_POST(self) -> None:  # noqa: N802
        parsed = urlparse(self.path)
        if parsed.path == "/api/generate-plots":
            try:
                length = int(self.headers.get("Content-Length", "0"))
                body = self.rfile.read(length) if length > 0 else b"{}"
                data = json.loads(body.decode("utf-8") or "{}")
                mass_solar = float(data.get("mass_solar", 10.0))
                with _PLOT_LOCK:
                    res = grp.generate_all(mass_solar=mass_solar)
                self._send_json({"ok": True, **res})
            except Exception as exc:
                self._send_json({"ok": False, "error": str(exc)}, status=HTTPStatus.INTERNAL_SERVER_ERROR)
            return

        self.send_error(HTTPStatus.NOT_FOUND, "Unknown POST endpoint")


def main() -> None:
    parser = argparse.ArgumentParser(description="Earth vs. Black Hole Offline Exhibition Web App")
    parser.add_argument("--host", default="127.0.0.1", help="Bind host (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8080, help="Port to listen on (default: 8080)")
    parser.add_argument("--no-browser", action="store_true", help="Do not auto-open browser tab")
    args = parser.parse_args()

    # Ensure output directory exists at startup
    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

    server = ThreadingHTTPServer((args.host, args.port), ExhibitionRequestHandler)
    url = f"http://{args.host}:{args.port}"
    print("=" * 64)
    print("  Earth vs. Black Hole — Offline Physics Exhibition Server")
    print(f"  Running at: {url}")
    print("  Press Ctrl+C to stop.")
    print("=" * 64)

    if not args.no_browser:
        threading.Timer(0.6, lambda: webbrowser.open(url)).start()

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
