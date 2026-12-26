"""Autorización por asignación real; nunca por permisos privados generales."""

from django.utils import timezone
from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from .models import Salida, TelefonoManzana, Manzana


def salidas_autorizadas(user):
    return Salida.objects.filter(
        conductor__usuario=user,
        conductor__activo=True,
        modalidad="telefonica",
        estado="publicado",
        fecha=timezone.localdate(),
    )


def manzanas_autorizadas(user):
    return Manzana.objects.filter(
        activa=True, territorio__activo=True, territorio__salida__in=salidas_autorizadas(user)
    ).distinct()


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def consultar(request, pk):
    salida = salidas_autorizadas(request.user).filter(pk=pk).first()
    if not salida:
        raise PermissionDenied(
            "Solo el conductor de una salida telefónica publicada puede consultar números durante el día de esa salida, según la hora local de la congregación."
        )
    filas = (
        TelefonoManzana.objects.filter(
            activo=True,
            manzana__activa=True,
            manzana__territorio__activo=True,
            manzana__territorio__in=salida.territorios.all(),
        )
        .select_related("manzana__territorio")
        .order_by("manzana__territorio__codigo", "manzana__etiqueta", "pk")
    )
    return Response(
        {
            "fecha": timezone.localdate(),
            "zona": timezone.get_current_timezone_name(),
            "resultados": [
                {
                    "id": t.pk,
                    "territorio": t.manzana.territorio.codigo,
                    "manzana": t.manzana.etiqueta,
                    "numero": t.numero,
                    "observaciones": t.observaciones,
                }
                for t in filas
            ],
        }
    )
