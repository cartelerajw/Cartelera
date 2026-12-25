"""Resumen operativo del mapa; no modifica territorios ni sus relaciones."""

from django.db.models import Count, Max, Q
from django.utils import timezone
from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from predicacion.models import Territorio
from predicacion.models import Campania, TrabajoTerritorial
from .cartelera import periodo


PERMISOS_MAPA = (
    "predicacion.view_territorio",
    "predicacion.view_salida",
    "predicacion.view_trabajoterritorial",
)


def resumen_campanias(hoy, territorios):
    campanias = list(Campania.objects.filter(activo=True))
    if not campanias:
        return []
    trabajos = list(TrabajoTerritorial.objects.filter(
        territorio__activo=True, fecha__gte=min(c.inicio for c in campanias), fecha__lte=hoy,
    ).values_list("territorio_id", "fecha", "terminado"))
    resumen = []
    for c in campanias:
        realizados = [(pk, completo) for pk, fecha, completo in trabajos if c.inicio <= fecha <= c.fin]
        resumen.append({
            "id": c.pk, "nombre": c.nombre or "Campaña", "inicio": c.inicio, "fin": c.fin,
            "territorios": [t.pk for t in territorios],
            "trabajados": sorted({pk for pk, _ in realizados}),
            "terminados": sorted({pk for pk, completo in realizados if completo}),
        })
    return resumen


def puede_consultar_mapa(user):
    return user.is_authenticated and user.has_perms(PERMISOS_MAPA)


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def actividad(request):
    if not puede_consultar_mapa(request.user):
        raise PermissionDenied("No tienes permiso para las vistas operativas del mapa.")
    desde, hasta = periodo(request)
    hoy = timezone.localdate()
    territorios = Territorio.objects.filter(activo=True).annotate(
        salidas_publicadas=Count(
            "salida",
            filter=Q(salida__estado="publicado", salida__fecha__range=(desde, hasta)),
            distinct=True,
        ),
        ultimo_trabajo=Max("trabajos__fecha", filter=Q(trabajos__fecha__lte=hoy)),
    )
    return Response(
        {
            "desde": desde,
            "hasta": hasta,
            "referencia": hoy,
            "campanias": resumen_campanias(hoy, territorios)
            if request.user.has_perm("predicacion.view_campania")
            else [],
            "resultados": [
                {
                    "id": t.pk,
                    "salidas_publicadas": t.salidas_publicadas,
                    "ultimo_trabajo": t.ultimo_trabajo,
                    "dias_sin_registro": (hoy - t.ultimo_trabajo).days
                    if t.ultimo_trabajo
                    else None,
                }
                for t in territorios
            ],
        }
    )
