"""Compila y recoge archivos. No aplica migraciones ni carga datos."""

import os
from pathlib import Path
import shutil
import subprocess
import sys

ROOT = Path(__file__).resolve().parent.parent


def main():
    npm = shutil.which("npm.cmd" if os.name == "nt" else "npm")
    if not npm:
        raise SystemExit("Instala Node.js 22.19.0 antes de compilar.")
    environment = dict(os.environ)
    environment["DJANGO_DEBUG"] = "False"
    subprocess.run(
        [
            sys.executable,
            "-m",
            "pip",
            "install",
            "-r",
            str(ROOT / "backend/requirements-production.txt"),
        ],
        cwd=ROOT,
        env=environment,
        check=True,
    )
    subprocess.run([npm, "ci"], cwd=ROOT / "frontend", env=environment, check=True)
    subprocess.run(
        [npm, "run", "build"], cwd=ROOT / "frontend", env=environment, check=True
    )
    subprocess.run(
        [sys.executable, "manage.py", "collectstatic", "--noinput"],
        cwd=ROOT / "backend",
        env=environment,
        check=True,
    )
    subprocess.run(
        [sys.executable, "manage.py", "check", "--deploy", "--fail-level", "ERROR"],
        cwd=ROOT / "backend",
        env=environment,
        check=True,
    )


if __name__ == "__main__":
    main()
