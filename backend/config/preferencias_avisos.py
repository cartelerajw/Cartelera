"""El titular autoriza un canal de su propia ficha, sin cambiar datos de contacto."""

import json

from django.core.exceptions import ValidationError
from django.db import transaction
from django.db.models.expressions import RawSQL
from django.shortcuts import get_object_or_404
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.parsers import JSONParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from congregacion.avisos import destino_aviso, preparar_autorizacion
from congregacion.models import Persona
from .editor_reuniones import Estricto
from .instancia import actual
from .panel import bloquear_edicion


class Preferencia(Estricto):
    canal = serializers.ChoiceField(choices=["", "whatsapp", "correo"])
    version = serializers.RegexField(r"^[0-9a-f]{64}$")


def fichas_con_revision():
    # PostgreSQL da una versión a cada escritura. También cambia al autorizar y
    # volver a «Sin avisos». Solo se incluye dentro de la firma, nunca en la API.
    return Persona.objects.annotate(revision_avisos=RawSQL('"congregacion_persona".xmin::text', ()))


def _version(ficha):
    sede = actual()
    return salted_hmac(
        "cartelera.preferencias_avisos.v1",
        json.dumps([sede.esquema, sede.prueba, ficha.usuario_id, str(ficha.identidad), ficha.telefono,
                    ficha.email, ficha.canal_avisos, ficha.autorizacion_avisos, ficha.revision_avisos]),
        algorithm="sha256",
    ).hexdigest()


def _autorizacion(ficha, canal):
    # Validar con las mismas reglas de Personas sobre una instancia sin persistir.
    # Solo un POST con la versión vigente puede aplicar la autorización a la ficha.
    prueba = Persona(identidad=ficha.identidad, telefono=ficha.telefono, email=ficha.email,
                     activo=ficha.activo, trasladada=ficha.trasladada, canal_avisos=canal)
    preparar_autorizacion(prueba)
    return prueba.autorizacion_avisos


def preferencias_avisos(ficha):
    disponibles = []
    for canal in ("whatsapp", "correo"):
        try:
            _autorizacion(ficha, canal)
        except ValidationError:
            continue
        disponibles.append(canal)
    return {
        "canal": ficha.canal_avisos if destino_aviso(ficha) else "",
        "disponibles": disponibles,
        "version": _version(ficha),
    }


@never_cache
@api_view(["POST"])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser])
@transaction.atomic
def guardar(request):
    entrada = Preferencia(data=request.data)
    entrada.is_valid(raise_exception=True)
    datos = entrada.validated_data
    bloquear_edicion(Persona)
    ficha = get_object_or_404(
        fichas_con_revision().select_for_update(of=("self",)), usuario=request.user, usuario__is_active=True,
        activo=True, trasladada=False, procedencia__isnull=True,
    )
    if not constant_time_compare(datos["version"], _version(ficha)):
        return Response({"detail": "Tu ficha cambió. Actualizala y revisá el contacto antes de guardar."}, status=409)
    canal = datos["canal"]
    try:
        autorizacion = _autorizacion(ficha, canal)
    except ValidationError:
        return Response({"detail": "Tu ficha no tiene un contacto válido para ese medio."}, status=400)
    if ficha.canal_avisos != canal or ficha.autorizacion_avisos != autorizacion:
        ficha.canal_avisos = canal
        ficha.autorizacion_avisos = autorizacion
        ficha.save(update_fields=["canal_avisos", "autorizacion_avisos"])
        ficha = fichas_con_revision().get(pk=ficha.pk)
    return Response({"preferencias_avisos": preferencias_avisos(ficha)})
