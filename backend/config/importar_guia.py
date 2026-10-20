"""Análisis privado sin persistencia: el guardado usa el editor ya existente."""

from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from reuniones.guia import leer_pdf, MAX_PDF_BYTES
from reuniones.models import Reunion, Parte, Asignacion, Apoyo
from .editor_reuniones import acceso
from .panel import permitido


class Opciones(serializers.Serializer):
    anio = serializers.IntegerField(min_value=2000, max_value=2100)


@never_cache
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def analizar(request):
    acceso(request.user)
    if not all(
        permitido(request.user, model, "add")
        for model in (Reunion, Parte, Asignacion, Apoyo)
    ):
        raise PermissionDenied("No tienes permisos para preparar programas nuevos.")
    opciones = Opciones(data=request.data)
    opciones.is_valid(raise_exception=True)
    archivo = request.FILES.get("archivo")
    if archivo is None:
        raise ValidationError("Selecciona una Guía en PDF de hasta 10 MB.")
    if archivo.size > MAX_PDF_BYTES:
        raise ValidationError("La Guía supera el máximo de 10 MB. Selecciona un PDF más pequeño.")
    try:
        resultado = leer_pdf(archivo.read(), opciones.validated_data["anio"])
    except (ValueError, TypeError, KeyError, OverflowError) as exc:
        raise ValidationError(
            str(exc)
            if isinstance(exc, ValueError)
            else "No se reconoce el formato de semanas del PDF."
        ) from exc
    for semana in resultado["semanas"]:
        semana["existentes"] = list(
            Reunion.objects.filter(
                tipo="entre_semana",
                fecha__range=(semana["inicio"], semana["fin"]),
            ).values("id", "fecha", "titulo", "estado")
        )
    return Response(resultado)
