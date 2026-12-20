"""Configuración del servicio Django en Vercel."""
import os

from django.core.exceptions import ImproperlyConfigured

if not os.environ.get("DATABASE_URL", "").strip():
    raise ImproperlyConfigured("Define DATABASE_URL en el entorno de Vercel.")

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
