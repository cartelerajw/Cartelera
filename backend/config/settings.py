"""Configuración única y explícita; PostgreSQL también en las pruebas."""

import os
from pathlib import Path

from django.core.exceptions import ImproperlyConfigured
from dotenv import load_dotenv
from psycopg import ProgrammingError
from psycopg.conninfo import conninfo_to_dict

from .instancia import Sede, leer_perfil, leer_rotacion, leer_sedes, leer_utm, verificar_destino

BASE_DIR = Path(__file__).resolve().parent.parent
FRONTEND_DIST = BASE_DIR.parent / "frontend" / "dist"
load_dotenv(BASE_DIR / ".env")

SECRET_KEY = os.environ.get("DJANGO_SECRET_KEY", "").strip()
if not SECRET_KEY:
    raise ImproperlyConfigured(
        "Define DJANGO_SECRET_KEY en backend/.env. Consulta docs/instalacion.md."
    )


def variable_booleana(nombre, predeterminado=False):
    valor = os.environ.get(nombre, str(predeterminado)).strip().lower()
    if valor not in {"true", "false"}:
        raise ImproperlyConfigured(f"{nombre} debe ser True o False.")
    return valor == "true"


DEBUG = variable_booleana("DJANGO_DEBUG")

ALLOWED_HOSTS = [
    host.strip()
    for host in os.environ.get("DJANGO_ALLOWED_HOSTS", "localhost,127.0.0.1").split(",")
    if host.strip()
]
CSRF_TRUSTED_ORIGINS = [
    origin.strip()
    for origin in os.environ.get("DJANGO_CSRF_TRUSTED_ORIGINS", "").split(",")
    if origin.strip()
]

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    "congregacion.apps.CongregacionConfig",
    "reuniones.apps.ReunionesConfig",
    "predicacion.apps.PredicacionConfig",
    "organizacion.apps.OrganizacionConfig",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "config.sedes.aislar_sede",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [BASE_DIR / "templates", FRONTEND_DIST],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "config.instancia.identidad",
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    }
]

DATABASES = {
    "default": {
        "ENGINE": "django.db.backends.postgresql",
        "NAME": os.environ.get("POSTGRES_DB", "cartelera"),
        "USER": os.environ.get("POSTGRES_USER", "cartelera"),
        "PASSWORD": os.environ.get("POSTGRES_PASSWORD", ""),
        "HOST": os.environ.get("POSTGRES_HOST", "127.0.0.1"),
        "PORT": os.environ.get("POSTGRES_PORT", "5432"),
        "OPTIONS": {
            "connect_timeout": 3,
            "sslmode": os.environ.get("POSTGRES_SSLMODE", "prefer"),
        },
    }
}

database_url = os.environ.get("DATABASE_URL", "").strip()
if database_url:
    if not database_url.startswith(("postgresql://", "postgres://")):
        raise ImproperlyConfigured("DATABASE_URL debe ser una URL PostgreSQL.")
    try:
        connection_values = conninfo_to_dict(database_url)
    except ProgrammingError:
        # El error original puede contener la URL con contraseña.
        raise ImproperlyConfigured(
            "DATABASE_URL no tiene un formato PostgreSQL válido."
        ) from None
    if not all(connection_values.get(key) for key in ("dbname", "host", "user")):
        raise ImproperlyConfigured("DATABASE_URL necesita base, host y usuario.")
    database_port = connection_values.get("port", "5432")
    if not database_port.isdecimal() or not 1 <= int(database_port) <= 65535:
        raise ImproperlyConfigured("DATABASE_URL contiene un puerto inválido.")
    DATABASES["default"].update(
        {
            "NAME": connection_values["dbname"],
            "USER": connection_values["user"],
            "PASSWORD": connection_values.get("password", ""),
            "HOST": connection_values["host"],
            "PORT": connection_values.get("port", "5432"),
        }
    )
    DATABASES["default"]["OPTIONS"]["sslmode"] = connection_values.get(
        "sslmode", os.environ.get("POSTGRES_SSLMODE", "prefer")
    )

AUTH_PASSWORD_VALIDATORS = [
    {
        "NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"
    },
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "es"
CARTELERA = leer_perfil(os.environ)
TIME_ZONE = CARTELERA["zona"]
_original = CARTELERA["nombre"] == "Punta Gorda"
verificar_destino(os.environ, DATABASES["default"], _original)
ROTACION_LIMPIEZA = leer_rotacion(os.environ, "LIMPIEZA", _original)
ROTACION_AGASAJO = leer_rotacion(os.environ, "AGASAJO", _original)
MAPA_UTM = leer_utm(os.environ)
CARTELERA_SEDES = leer_sedes(
    os.environ.get("CARTELERA_SEDES", ""), ALLOWED_HOSTS,
    Sede("public", CARTELERA, ROTACION_LIMPIEZA, ROTACION_AGASAJO, MAPA_UTM),
)
if CARTELERA_SEDES:
    verificar_destino(os.environ, DATABASES["default"], False)
    # Cada host solo admite su propio origen y sus propias cookies.
    CSRF_TRUSTED_ORIGINS = []
    SESSION_COOKIE_NAME = "sessionid" if DEBUG else "__Host-sessionid"
    CSRF_COOKIE_NAME = "csrftoken" if DEBUG else "__Host-csrftoken"
USE_I18N = True
USE_TZ = True
DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
STATICFILES_DIRS = [BASE_DIR / "static"]
STORAGES = {
    "default": {"BACKEND": "django.core.files.storage.FileSystemStorage"},
    "staticfiles": {
        "BACKEND": "django.contrib.staticfiles.storage.ManifestStaticFilesStorage"
    },
}
# Una misma sesión para la API, las vistas de acceso y Django Admin.
SESSION_ENGINE = "django.contrib.sessions.backends.db"
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
CSRF_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG
SECURE_SSL_REDIRECT = variable_booleana("DJANGO_SSL_REDIRECT", not DEBUG)
# Solo activar detrás de un proxy conocido que establece esta cabecera.
if variable_booleana("DJANGO_TRUST_PROXY"):
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")
try:
    SECURE_HSTS_SECONDS = int(
        os.environ.get("DJANGO_HSTS_SECONDS", "0" if DEBUG else "3600")
    )
except ValueError:
    raise ImproperlyConfigured(
        "DJANGO_HSTS_SECONDS debe ser un entero no negativo."
    ) from None
if SECURE_HSTS_SECONDS < 0:
    raise ImproperlyConfigured("DJANGO_HSTS_SECONDS debe ser un entero no negativo.")
SECURE_HSTS_INCLUDE_SUBDOMAINS = variable_booleana("DJANGO_HSTS_INCLUDE_SUBDOMAINS")
SECURE_HSTS_PRELOAD = False

LOGIN_URL = "/cuenta/ingresar/"
LOGIN_REDIRECT_URL = "/"
LOGOUT_REDIRECT_URL = "/"

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework.authentication.SessionAuthentication",
    ],
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticated",
    ],
    "DEFAULT_RENDERER_CLASSES": [
        "rest_framework.renderers.JSONRenderer",
    ],
}
