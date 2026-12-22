"""Selección de congregación antes de cargar la sesión de Django."""
from contextlib import contextmanager

from django.conf import settings
from django.db import connection, transaction
from django.http import HttpResponse, HttpResponseBadRequest
from django.http.request import split_domain_port
from django.utils import timezone

from .instancia import sede_actual


class SedeNoPreparada(Exception):
    pass


def por_esquema(esquema):
    for sede in settings.CARTELERA_SEDES.values():
        if sede.esquema == esquema:
            return sede
    raise SedeNoPreparada


def comprobar_catalogo():
    # Django conserva los tipos de contenido en caché por conexión lógica.
    # Los ID de modelo deben coincidir. Los usuarios y permisos son locales.
    with connection.cursor() as cursor:
        cursor.execute("""
            SELECT EXISTS (
                SELECT FROM django_content_type a FULL JOIN public.django_content_type b
                    USING (id, app_label, model) WHERE a.id IS NULL OR b.id IS NULL
            ) OR EXISTS (
                SELECT FROM django_migrations a FULL JOIN public.django_migrations b
                    USING (app, name) WHERE a.id IS NULL OR b.id IS NULL
            )
        """)
        if cursor.fetchone()[0]:
            raise SedeNoPreparada


@contextmanager
def en_sede(esquema, *, preparando=False):
    sede = por_esquema(esquema)
    anidada = connection.in_atomic_block
    with transaction.atomic(), timezone.override(sede.perfil["zona"]):
        with connection.cursor() as cursor:
            if anidada:
                cursor.execute("SHOW search_path")
                anterior = cursor.fetchone()[0]
            # Alcance transaccional incluso si se reutiliza la conexión.
            # No agregar public a la búsqueda de una sede secundaria.
            cursor.execute("SELECT set_config('search_path', %s, true)", [esquema])
            cursor.execute("""
                SELECT current_schema(), to_regclass('django_migrations'),
                       to_regclass('django_content_type'), to_regclass('congregacion_traslado')
            """)
            elegido, *tablas = cursor.fetchone()
            if elegido != esquema or (not preparando and not all(tablas)):
                raise SedeNoPreparada
        if not preparando and esquema != "public":
            comprobar_catalogo()
        token = sede_actual.set(sede)
        try:
            yield sede
            if anidada and not connection.needs_rollback:
                with connection.cursor() as cursor:
                    cursor.execute("SELECT set_config('search_path', %s, true)", [anterior])
        finally:
            sede_actual.reset(token)


def aislar_sede(get_response):
    def middleware(request):
        if not settings.CARTELERA_SEDES:
            return get_response(request)
        dominio, _ = split_domain_port(request.get_host())
        sede = settings.CARTELERA_SEDES.get(dominio)
        if not sede:
            return HttpResponseBadRequest("Dirección de cartelera desconocida.")
        try:
            with en_sede(sede.esquema):
                respuesta = get_response(request)
                if sede.prueba:
                    respuesta["X-Robots-Tag"] = "noindex, nofollow"
                if respuesta.status_code >= 500:
                    transaction.set_rollback(True)
                return respuesta
        except SedeNoPreparada:
            return HttpResponse("Cartelera pendiente de configuración.", status=503)

    return middleware
