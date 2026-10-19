"""Preparación previa al arranque. Solo esquema y grupos, sin usuarios ni datos reales."""

from pathlib import Path
import subprocess
import sys


def main():
    backend = Path(__file__).resolve().parent.parent / "backend"
    for args in (
        ["migrate", "--noinput"],
        ["configurar_permisos"],
        ["migrate", "--check"],
    ):
        subprocess.run([sys.executable, "manage.py", *args], cwd=backend, check=True)


if __name__ == "__main__":
    main()
