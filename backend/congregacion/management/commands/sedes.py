"""Alta explícita de esquemas secundarios en la misma base PostgreSQL."""
from django.conf import settings
from django.contrib.contenttypes.models import ContentType
from django.core.management import BaseCommand, CommandError, call_command
from django.db import connection, transaction
from django.db.migrations.executor import MigrationExecutor

from config.sedes import SedeNoPreparada, comprobar_catalogo, en_sede


def comprobar_migraciones():
    executor = MigrationExecutor(connection)
    executor.loader.check_consistent_history(connection)
    if executor.migration_plan(executor.loader.graph.leaf_nodes()):
        raise CommandError("Hay migraciones pendientes en la sede.")


def iniciar_catalogo():
    # Sin post_migrate hasta inicializar los ID que cachea Django. Se copian
    # únicamente nombres técnicos de modelos, nunca permisos ni otras filas.
    executor = MigrationExecutor(connection)
    executor.migrate(executor.loader.graph.leaf_nodes("contenttypes"))
    with connection.cursor() as cursor:
        cursor.execute("""
            INSERT INTO django_content_type (id, app_label, model)
            SELECT id, app_label, model FROM public.django_content_type
        """)
        cursor.execute("""
            SELECT setval(pg_get_serial_sequence('django_content_type','id'), max(id))
            FROM django_content_type
        """)


class Command(BaseCommand):
    help = "Comprueba todas las sedes o prepara una sede secundaria configurada."

    def add_arguments(self, parser):
        acciones = parser.add_mutually_exclusive_group(required=True)
        acciones.add_argument("--comprobar", action="store_true")
        for accion in ("crear", "actualizar", "administrador"):
            acciones.add_argument("--" + accion, metavar="ESQUEMA")

    def handle(self, *args, **opts):
        if not settings.CARTELERA_SEDES:
            raise CommandError("Falta configurar CARTELERA_SEDES.")
        try:
            with transaction.atomic():
                self.preparar(opts)
        except SedeNoPreparada:
            raise CommandError("Esquema ausente o catálogo incompatible. Revisa las migraciones de las sedes.") from None
        finally:
            ContentType.objects.clear_cache()
        self.stdout.write(self.style.SUCCESS("Operación de sedes completada."))

    def preparar(self, opts):
        esquemas = {s.esquema for s in settings.CARTELERA_SEDES.values()}
        if opts["comprobar"]:
            for esquema in sorted(esquemas):
                with en_sede(esquema):
                    comprobar_migraciones()
            return
        esquema = opts["crear"] or opts["actualizar"] or opts["administrador"]
        if esquema not in esquemas or esquema == "public":
            raise CommandError("Indica un esquema secundario configurado.")
        with en_sede("public"):
            comprobar_migraciones()
        if opts["administrador"]:
            with en_sede(esquema):
                comprobar_migraciones()
                call_command("createsuperuser")
            return
        with connection.cursor() as cursor:
            cursor.execute("SELECT to_regnamespace(%s)", [esquema])
            existe = cursor.fetchone()[0] is not None
            if opts["crear"]:
                if existe:
                    raise CommandError("Ya existe el esquema. No se reemplaza.")
                cursor.execute("CREATE SCHEMA " + connection.ops.quote_name(esquema))
            elif not existe:
                raise CommandError("El esquema aún no existe.")
        with en_sede(esquema, preparando=True):
            if opts["crear"]:
                iniciar_catalogo()
            elif not MigrationExecutor(connection).loader.applied_migrations:
                raise CommandError("El esquema no tiene historial de migraciones.")
            call_command("migrate", interactive=False, verbosity=0)
            comprobar_migraciones()
            comprobar_catalogo()
