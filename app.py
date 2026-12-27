"""
Earth vs. Black Hole — Local Offline & Vercel Serverless Exhibition Server.

Supports both:
  1. Local CLI execution (`python app.py`) via Python's `ThreadingHTTPServer`.
  2. Zero-configuration Vercel Python deployments via standard PEP 3333 WSGI
     callable `app` (and `application`), using `/tmp` on read-only serverless
     filesystems while serving static assets and live SI physics JSON APIs.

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
import os
import threading
import webbrowser
from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Callable, Iterable
from urllib.parse import parse_qs, urlparse

import physics_engine as pe

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
REPO_OUTPUT_DIR = BASE_DIR / "output"
IS_VERCEL = bool(os.environ.get("VERCEL"))
RUNTIME_OUTPUT_DIR = Path("/tmp/earth_vs_blackhole_output") if IS_VERCEL else REPO_OUTPUT_DIR

if IS_VERCEL:
    os.environ.setdefault("MPLCONFIGDIR", "/tmp/matplotlib")

# Cache deterministic light-ray trajectories once at startup (fast RK4)
_CACHED_RAYS = pe.trace_schwarzschild_light_rays()
_PLOT_LOCK = threading.Lock()


def _parse_float(params: dict[str, list[str]], key: str, default: float) -> float:
    raw = params.get(key, [None])[0]
    if raw is None or raw == "":
        return default
    return float(raw)


def _json_response(
    payload: dict[str, Any],
    status: HTTPStatus = HTTPStatus.OK,
) -> tuple[int, dict[str, str], bytes]:
    body = json.dumps(payload).encode("utf-8")
    headers = {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Length": str(len(body)),
        "Cache-Control": "no-store",
    }
    return int(status), headers, body


def _file_response(root: Path, rel_path: str) -> tuple[int, dict[str, str], bytes] | None:
    try:
        root_resolved = root.resolve()
        safe_path = (root_resolved / rel_path).resolve()
    except OSError:
        return None
    if not safe_path.is_relative_to(root_resolved) or not safe_path.is_file():
        return None

    ctype, _ = mimetypes.guess_type(str(safe_path))
    if ctype is None:
        ctype = "application/octet-stream"
    if ctype.startswith("text/") or ctype in ("application/javascript", "application/json"):
        ctype = f"{ctype}; charset=utf-8"

    data = safe_path.read_bytes()
    headers = {
        "Content-Type": ctype,
        "Content-Length": str(len(data)),
        "Cache-Control": "public, max-age=0, must-revalidate" if IS_VERCEL else "no-cache",
    }
    return int(HTTPStatus.OK), headers, data


def dispatch_request(
    method: str,
    raw_path: str,
    body: bytes = b"",
) -> tuple[int, dict[str, str], bytes]:
    """Unified HTTP request dispatcher shared by WSGI (Vercel) and BaseHTTPRequestHandler."""
    parsed = urlparse(raw_path)
    path = parsed.path or "/"
    params = parse_qs(parsed.query)
    verb = method.upper()

    if verb == "POST":
        if path == "/api/generate-plots":
            try:
                import generate_report_plots as grp

                data = json.loads(body.decode("utf-8") or "{}") if body else {}
                mass_solar = float(data.get("mass_solar", 10.0))
                with _PLOT_LOCK:
                    res = grp.generate_all(mass_solar=mass_solar)
                return _json_response({"ok": True, **res})
            except Exception as exc:
                return _json_response({"ok": False, "error": str(exc)}, status=HTTPStatus.INTERNAL_SERVER_ERROR)
        return _json_response({"ok": False, "error": "Unknown POST endpoint"}, status=HTTPStatus.NOT_FOUND)

    if verb not in ("GET", "HEAD"):
        return _json_response({"ok": False, "error": f"Method {verb} not allowed"}, status=HTTPStatus.METHOD_NOT_ALLOWED)

    # ---- JSON Physics API ----
    try:
        if path == "/api/health":
            return _json_response({"ok": True, "offline": not IS_VERCEL, "vercel": IS_VERCEL})

        if path == "/api/state":
            mass_solar = _parse_float(params, "mass_solar", 10.0)
            q = _parse_float(params, "q", 2.0)
            return _json_response({
                "earth": pe.earth_reference(),
                "black_hole": pe.black_hole_summary(mass_solar=mass_solar, q=q),
                "clock_curve": pe.clock_dilation_curve(n_samples=200),
                "constants": {"G": pe.G, "c": pe.C, "M_sun": pe.M_SUN, "g_earth": pe.G_EARTH_STD},
            })

        if path == "/api/launch":
            mass_solar = _parse_float(params, "mass_solar", 10.0)
            speed_km_s = _parse_float(params, "speed_km_s", 11.2)
            bh_q = _parse_float(params, "bh_q", 2.0)
            launch_kind = params.get("kind", ["rocket"])[0]
            return _json_response(pe.compute_launch_comparison(mass_solar, speed_km_s, bh_q, launch_kind))

        if path == "/api/gravity":
            mass_solar = _parse_float(params, "mass_solar", 10.0)
            q = _parse_float(params, "q", 2.0)
            delta_r = _parse_float(params, "delta_r", 2.0)
            return _json_response(pe.compute_gravity_tidal_profile(mass_solar, q, delta_r))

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
            return _json_response(payload)

        if path == "/api/rays":
            return _json_response({"rays": _CACHED_RAYS, "b_crit_rs": 1.5 * (3.0 ** 0.5)})

        if path == "/api/physics-source":
            src_path = BASE_DIR / "physics_formulas.py"
            return _json_response({
                "filename": "physics_formulas.py",
                "path": "earth_vs_blackhole_app/physics_formulas.py",
                "source": src_path.read_text(encoding="utf-8"),
            })

        if path == "/api/research":
            return _json_response(pe.build_research_catalog())

        if path == "/api/export/observations.csv":
            import pandas as pd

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
            try:
                RUNTIME_OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
                df.to_csv(RUNTIME_OUTPUT_DIR / "observations.csv", index=False)
            except OSError:
                pass

            buf = io.StringIO()
            df.to_csv(buf, index=False)
            csv_bytes = buf.getvalue().encode("utf-8")
            headers = {
                "Content-Type": "text/csv; charset=utf-8",
                "Content-Length": str(len(csv_bytes)),
                "Content-Disposition": f'attachment; filename="observations_{mass_solar:g}Msun.csv"',
                "Cache-Control": "no-store",
            }
            return int(HTTPStatus.OK), headers, csv_bytes

    except ValueError as exc:
        return _json_response({"valid": False, "error": str(exc)}, status=HTTPStatus.BAD_REQUEST)
    except Exception as exc:  # pragma: no cover
        return _json_response({"valid": False, "error": f"Server error: {exc}"}, status=HTTPStatus.INTERNAL_SERVER_ERROR)

    # ---- Generated Report Outputs (Runtime /tmp first on Vercel, then committed output/) ----
    if path.startswith("/output/"):
        rel = path.removeprefix("/output/")
        for out_dir in (RUNTIME_OUTPUT_DIR, REPO_OUTPUT_DIR):
            hit = _file_response(out_dir, rel)
            if hit is not None:
                status_code, headers, data = hit
                return status_code, headers, (b"" if verb == "HEAD" else data)
        return _json_response({"ok": False, "error": "Output file not found"}, status=HTTPStatus.NOT_FOUND)

    # ---- Static Frontend ----
    static_rel = "index.html" if path in ("/", "") else ("favicon.png" if path == "/favicon.ico" else path.lstrip("/"))
    hit = _file_response(STATIC_DIR, static_rel)
    if hit is not None:
        status_code, headers, data = hit
        return status_code, headers, (b"" if verb == "HEAD" else data)

    msg = b"File not found"
    return int(HTTPStatus.NOT_FOUND), {"Content-Type": "text/plain; charset=utf-8", "Content-Length": str(len(msg))}, msg


def app(
    environ: dict[str, Any],
    start_response: Callable[[str, list[tuple[str, str]]], Any],
) -> Iterable[bytes]:
    """Standard PEP 3333 WSGI entrypoint automatically detected by Vercel Python runtime."""
    method = environ.get("REQUEST_METHOD", "GET")
    path_info = environ.get("PATH_INFO", "/") or "/"
    query_string = environ.get("QUERY_STRING", "")
    raw_path = f"{path_info}?{query_string}" if query_string else path_info

    try:
        content_length = int(environ.get("CONTENT_LENGTH") or 0)
    except ValueError:
        content_length = 0
    wsgi_input = environ.get("wsgi.input")
    req_body = wsgi_input.read(content_length) if (wsgi_input and content_length > 0) else b""

    status_code, headers, resp_body = dispatch_request(method, raw_path, req_body)
    try:
        phrase = HTTPStatus(status_code).phrase
    except ValueError:
        phrase = "OK"
    start_response(f"{status_code} {phrase}", list(headers.items()))
    return [resp_body]


# Alias recognized by WSGI hosts (Vercel detects both `app` and `application`)
application = app


class ExhibitionRequestHandler(BaseHTTPRequestHandler):
    server_version = "EarthVsBlackHole/1.0"

    def log_message(self, format: str, *args: Any) -> None:  # noqa: A002
        if self.path.startswith("/api/"):
            super().log_message(format, *args)

    def _handle(self, method: str) -> None:
        length = int(self.headers.get("Content-Length", "0") or "0")
        req_body = self.rfile.read(length) if length > 0 else b""
        status_code, headers, resp_body = dispatch_request(method, self.path, req_body)
        self.send_response(status_code)
        for k, v in headers.items():
            self.send_header(k, v)
        self.end_headers()
        if method != "HEAD":
            self.wfile.write(resp_body)

    def do_GET(self) -> None:  # noqa: N802
        self._handle("GET")

    def do_HEAD(self) -> None:  # noqa: N802
        self._handle("HEAD")

    def do_POST(self) -> None:  # noqa: N802
        self._handle("POST")


def main() -> None:
    parser = argparse.ArgumentParser(description="Earth vs. Black Hole Offline Exhibition Web App")
    parser.add_argument("--host", default="127.0.0.1", help="Bind host (default: 127.0.0.1)")
    parser.add_argument("--port", type=int, default=8080, help="Port to listen on (default: 8080)")
    parser.add_argument("--no-browser", action="store_true", help="Do not auto-open browser tab")
    args = parser.parse_args()

    RUNTIME_OUTPUT_DIR.mkdir(parents=True, exist_ok=True)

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
