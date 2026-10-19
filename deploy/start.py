"""Arranque WSGI de Linux; escucha el puerto asignado por el alojamiento."""

import os
from pathlib import Path
import sys


def main():
    if os.name == "nt":
        raise SystemExit(
            "Gunicorn requiere Linux. En Windows usa runserver solo para desarrollo."
        )
    port = os.environ.get("PORT", "8000")
    if not port.isdecimal() or not 1 <= int(port) <= 65535:
        raise SystemExit("PORT debe ser un número entre 1 y 65535.")
    workers = os.environ.get("WEB_CONCURRENCY", "2")
    if not workers.isdecimal() or not 1 <= int(workers) <= 8:
        raise SystemExit("WEB_CONCURRENCY debe ser un número entre 1 y 8.")
    host = os.environ.get("GUNICORN_HOST", "127.0.0.1")
    if host not in {"0.0.0.0", "127.0.0.1"}:
        raise SystemExit("GUNICORN_HOST debe ser 0.0.0.0 o 127.0.0.1.")
    os.chdir(Path(__file__).resolve().parent.parent / "backend")
    os.execv(
        sys.executable,
        [
            sys.executable,
            "-m",
            "gunicorn",
            "config.wsgi:application",
            "--bind",
            f"{host}:{port}",
            "--workers",
            workers,
            "--timeout",
            "60",
            "--error-logfile",
            "-",
        ],
    )


if __name__ == "__main__":
    main()
