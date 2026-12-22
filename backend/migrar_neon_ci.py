"""Aplica las migraciones de Django a la conexión directa autorizada para CI."""

import argparse
import os
from urllib.parse import parse_qs, urlsplit

import django
from django.conf import settings
from django.core.management import call_command
from django.db import connection, transaction
from django.db.migrations.executor import MigrationExecutor


def sedes_configuradas(*, solo_lectura):
    if not settings.CARTELERA_SEDES:
        return
    # Solo esquemas existentes y declarados. Dar de alta otra congregación
    # requiere una operación independiente, nunca un push.
    if not solo_lectura:
        for sede in settings.CARTELERA_SEDES.values():
            if sede.esquema != "public":
                call_command("sedes", actualizar=sede.esquema)
    call_command("sedes", comprobar=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--comprobar", action="store_true", help="Verifica el plan sin escribir.")
    args = parser.parse_args()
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
    if args.comprobar:
        with transaction.atomic(), connection.cursor() as cursor:
            cursor.execute("SET TRANSACTION READ ONLY")
            executor = MigrationExecutor(connection)
            executor.loader.check_consistent_history(connection)
            if executor.migration_plan(executor.loader.graph.leaf_nodes()):
                raise SystemExit("Hay migraciones pendientes. Este ensayo solo verifica una base al día.")
            sedes_configuradas(solo_lectura=True)
        print("Conexión directa y esquema al día, verificados en solo lectura.")
        return
    with connection.cursor() as cursor:
        cursor.execute("SET lock_timeout = '10s'")
        cursor.execute("SET statement_timeout = '120s'")
        cursor.execute("SELECT pg_try_advisory_lock(hashtext(%s))", ["cartelera.real.migraciones"])
        if not cursor.fetchone()[0]:
            raise SystemExit("Otra ejecución está aplicando migraciones en esta base.")
    try:
        call_command("migrate", interactive=False)
        call_command("migrate", check_unapplied=True)
        sedes_configuradas(solo_lectura=False)
    finally:
        connection.close()


if __name__ == "__main__":
    main()
