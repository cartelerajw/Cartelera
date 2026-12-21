"""Aplica las migraciones de Django a la conexión directa autorizada para CI."""

import os
from urllib.parse import parse_qs, urlsplit

import django
from django.core.management import call_command
from django.db import connection


def main():
    url = urlsplit(os.environ.get("DATABASE_URL", ""))
    host = os.environ.get("NEON_HOST_ESPERADO", "")
    tls = parse_qs(url.query).get("sslmode", [])
    if (
        url.scheme not in {"postgresql", "postgres"}
        or not host.endswith(".neon.tech")
        or "-pooler" in host
        or url.hostname != host
        or tls not in (["require"], ["verify-ca"], ["verify-full"])
        or not os.environ.get("DJANGO_SECRET_KEY")
    ):
        raise SystemExit("La conexión de migración no coincide con el destino Neon configurado.")

    os.environ["DJANGO_SETTINGS_MODULE"] = "config.vercel_settings"
    os.environ["DJANGO_DEBUG"] = "false"
    django.setup()
    with connection.cursor() as cursor:
        cursor.execute("SET lock_timeout = '10s'")
        cursor.execute("SET statement_timeout = '120s'")
        cursor.execute("SELECT pg_try_advisory_lock(hashtext(%s))", ["cartelera.real.migraciones"])
        if not cursor.fetchone()[0]:
            raise SystemExit("Otra ejecución está aplicando migraciones en esta base.")
    try:
        call_command("migrate", interactive=False)
        call_command("migrate", check_unapplied=True)
    finally:
        connection.close()


if __name__ == "__main__":
    main()
