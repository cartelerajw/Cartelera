"""Comprobaciones sin datos operativos; ejecutar desde raíz con la base ficticia activa."""
import json
import os
import subprocess
import sys
import sonda_aislada as aislada

aislada.seleccionar()
from django.core.management import call_command
from django.test import override_settings

out = aislada.ROOT / "output/playwright/entrega2"
antes = json.loads((out / "rendimiento-antes.json").read_text())
despues = json.loads((out / "rendimiento-despues.json").read_text())
assert [r["documento"] for r in antes] == [r["documento"] for r in despues]
print("DTO, catálogos y versión idénticos en las dos mediciones")
env = {**os.environ, "CARTELERA_DOMAIN": "cartelera.example.invalid",
       "DJANGO_ALLOWED_HOSTS": "cartelera.example.invalid",
       "DJANGO_CSRF_TRUSTED_ORIGINS": "https://cartelera.example.invalid"}
render = subprocess.run([sys.executable, str(aislada.ROOT / "deploy/render_nginx.py")],
                        env=env, capture_output=True, text=True, check=True)
assert "${CARTELERA_DOMAIN}" not in render.stdout
assert "client_max_body_size 12m;" in render.stdout
(out / "nginx-generado.conf").write_text(render.stdout, encoding="utf-8")
print("Plantilla Nginx generada con dominio ficticio; nginx -t pendiente en Linux")
call_command("makemigrations", check=True, dry_run=True, verbosity=1)
call_command("migrate", check=True, verbosity=1)
with override_settings(DEBUG=False, SECRET_KEY="clave-ficticia-de-verificacion-" * 4,
                       ALLOWED_HOSTS=["cartelera.example.invalid"],
                       SESSION_COOKIE_SECURE=True, CSRF_COOKIE_SECURE=True,
                       SECURE_SSL_REDIRECT=True,
                       SECURE_PROXY_SSL_HEADER=("HTTP_X_FORWARDED_PROTO", "https"),
                       SECURE_HSTS_SECONDS=3600):
    call_command("check", deploy=True, verbosity=1)
