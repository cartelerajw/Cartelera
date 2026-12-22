"""Configuración del servicio Django en Vercel."""
import os
import json
from pathlib import Path
from urllib.parse import urlsplit

from django.core.exceptions import ImproperlyConfigured

if not os.environ.get("DATABASE_URL", "").strip():
    raise ImproperlyConfigured("Define DATABASE_URL en el entorno de Vercel.")

# La migración directa y la aplicación usan el mismo mapa versionado de hosts.
if os.environ.get("CARTELERA_SEDES") == "@real":
    if os.environ.get("VERCEL_ENV") == "preview":
        raise ImproperlyConfigured("La vista previa requiere una configuración independiente.")
    mapa = Path(__file__).with_name("sedes_real.json").read_text(encoding="utf-8")
    os.environ["CARTELERA_SEDES"] = mapa
    os.environ["DJANGO_ALLOWED_HOSTS"] = ",".join(json.loads(mapa))
    # Aceptar exclusivamente el endpoint directo verificado o su pool de Neon.
    esperado = os.environ.get("CARTELERA_DB_ESPERADA", "")
    host, _, resto = esperado.partition(":")
    endpoint, _, region = host.partition(".")
    pool = f"{endpoint}-pooler.{region}"
    if host.endswith(".neon.tech") and urlsplit(os.environ["DATABASE_URL"]).hostname == pool:
        os.environ["CARTELERA_DB_ESPERADA"] = f"{pool}:{resto}"

from .settings import *  # noqa: E402,F403

# Preview URLs are assigned after the deployment starts.
if os.environ.get("VERCEL_ENV") == "preview":
    preview_host = os.environ.get("VERCEL_URL", "")
    if preview_host.endswith(".vercel.app"):
        ALLOWED_HOSTS = [preview_host]
        CSRF_TRUSTED_ORIGINS = [f"https://{preview_host}"]

if DEBUG or not ALLOWED_HOSTS or "*" in ALLOWED_HOSTS:
    raise ImproperlyConfigured("Configura DEBUG desactivado y hosts explícitos.")

if DATABASES["default"]["OPTIONS"]["sslmode"] not in {"require", "verify-ca", "verify-full"}:
    raise ImproperlyConfigured("DATABASE_URL debe exigir TLS con sslmode=require o superior.")

DATABASES["default"]["DISABLE_SERVER_SIDE_CURSORS"] = True
SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
