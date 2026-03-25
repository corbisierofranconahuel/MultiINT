from __future__ import annotations

import os
import socket
import sys
import threading
import time
import webbrowser
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
BACKEND_DIR = BASE_DIR / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import uvicorn

from app.main import app
from app.settings_store import get_settings


def _port_available(host: str, port: int) -> bool:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.settimeout(0.5)
        return sock.connect_ex((host, port)) != 0


def _wait_for_server(host: str, port: int, timeout_sec: float = 20.0) -> bool:
    deadline = time.time() + timeout_sec
    while time.time() < deadline:
        if not _port_available(host, port):
            return True
        time.sleep(0.2)
    return False


def _resolve_host_port() -> tuple[str, int]:
    settings = get_settings()
    host = str(settings.host or "127.0.0.1")
    port = int(settings.port or 8700)
    env_host = os.getenv("INTEL_HOST")
    env_port = os.getenv("INTEL_PORT")
    if env_host:
        host = env_host
    if env_port and env_port.isdigit():
        port = int(env_port)
    return host, port


def main() -> None:
    host, port = _resolve_host_port()
    if not _port_available(host, port):
        webbrowser.open(f"http://{host}:{port}")
        return

    config = uvicorn.Config(
        app,
        host=host,
        port=port,
        reload=False,
        log_level="info",
    )
    server = uvicorn.Server(config)
    thread = threading.Thread(target=server.run, daemon=True)
    thread.start()

    if _wait_for_server(host, port):
        webbrowser.open(f"http://{host}:{port}")
        try:
            while thread.is_alive():
                thread.join(timeout=0.5)
        except KeyboardInterrupt:
            server.should_exit = True
            thread.join(timeout=2.0)
    else:
        raise SystemExit(f"No se pudo iniciar INTEL Platform en http://{host}:{port}")


if __name__ == "__main__":
    main()
