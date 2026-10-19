"""Consulta para editores: campos explícitos, sin contactos ni accesos privados."""

from datetime import timedelta
from itertools import chain

from django.db.models import Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from congregacion.models import Persona
from predicacion.models import Salida
from reuniones.models import Reunion, Asignacion, Apoyo
from .panel import permitido


class Filtros(serializers.Serializer):
    desde = serializers.DateField()
    hasta = serializers.DateField()
    pagina = serializers.IntegerField(min_value=1, max_value=1000, default=1)

    def validate(self, data):
        if not 0 <= (data["hasta"] - data["desde"]).days <= 365:
            raise ValidationError(
                "Elige un periodo de hasta 366 días, con la fecha final posterior o igual a la inicial."
            )
        return data


def editor(user, modelo):
    return permitido(user, modelo, "view") and (
        permitido(user, modelo, "change") or permitido(user, modelo, "add")
    )


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def consultar(request, pk):
    user = request.user
    reuniones = editor(user, Reunion)
    salidas = editor(user, Salida)
    puede_partes = reuniones and user.has_perms(
        ["reuniones.view_asignacion", "reuniones.view_parte"]
    )
    puede_apoyo = reuniones and permitido(user, Apoyo, "view")
    if not permitido(user, Persona, "view") or not (
        puede_partes or puede_apoyo or salidas
    ):
        raise PermissionDenied(
            "Necesitas permisos de edición para consultar el historial de asignaciones."
        )
    persona = get_object_or_404(Persona, pk=pk)
    hoy = timezone.localdate()
    opciones = Filtros(
        data={
            "desde": request.query_params.get(
                "desde", (hoy - timedelta(days=180)).isoformat()
            ),
            "hasta": request.query_params.get("hasta", hoy.isoformat()),
            "pagina": request.query_params.get("pagina", 1),
        }
    )
    opciones.is_valid(raise_exception=True)
    datos = opciones.validated_data
    periodo = (datos["desde"], datos["hasta"])
    pagina = datos["pagina"]
    limite = pagina * 25
    conjuntos = []
    total = 0
    areas = []
    if puede_partes:
        qs = Asignacion.objects.filter(
            persona=persona, parte__reunion__fecha__range=periodo
        ).select_related("parte__reunion")
        total += qs.count()
        conjuntos.append(
            [
                {
                    "id": f"parte-{a.pk}",
                    "categoria": "Reunión",
                    "fecha": a.parte.reunion.fecha,
                    "hora": a.parte.reunion.hora,
                    "programa": a.parte.reunion.titulo,
                    "actividad": a.parte.titulo,
                    "funcion": a.rol,
                    "estado": a.parte.reunion.estado,
                }
                for a in qs.order_by(
                    "-parte__reunion__fecha", "-parte__reunion__hora", "-pk"
                )[:limite]
            ]
        )
        areas.append("Reuniones")
    if puede_apoyo:
        qs = Apoyo.objects.filter(
            persona=persona, reunion__fecha__range=periodo
        ).select_related("reunion")
        total += qs.count()
        conjuntos.append(
            [
                {
                    "id": f"apoyo-{a.pk}",
                    "categoria": "Apoyo",
                    "fecha": a.reunion.fecha,
                    "hora": a.reunion.hora,
                    "programa": a.reunion.titulo,
                    "actividad": "",
                    "funcion": a.get_funcion_display(),
                    "estado": a.reunion.estado,
                }
                for a in qs.order_by("-reunion__fecha", "-reunion__hora", "-pk")[
                    :limite
                ]
            ]
        )
        areas.append("Apoyo")
    if salidas:
        qs = Salida.objects.filter(
            Q(conductor=persona) | Q(auxiliar=persona), fecha__range=periodo
        )
        total += qs.count()
        conjuntos.append(
            [
                {
                    "id": f"salida-{s.pk}",
                    "categoria": "Predicación",
                    "fecha": s.fecha,
                    "hora": s.hora,
                    "programa": f"Predicación {s.get_modalidad_display().lower()}",
                    "actividad": "",
                    "funcion": " / ".join(
                        rol
                        for rol, valor in [
                            ("Conductor", s.conductor_id),
                            ("Auxiliar", s.auxiliar_id),
                        ]
                        if valor == persona.pk
                    ),
                    "estado": s.estado,
                }
                for s in qs.order_by("-fecha", "-hora", "-pk")[:limite]
            ]
        )
        areas.append("Predicación")
    filas = sorted(
        chain.from_iterable(conjuntos),
        key=lambda r: (
            r["fecha"],
            r["hora"],
            r["categoria"],
            int(r["id"].rsplit("-", 1)[1]),
        ),
        reverse=True,
    )
    return Response(
        {
            "persona": {"id": persona.pk, "nombre": persona.nombre},
            "areas": areas,
            "desde": datos["desde"],
            "hasta": datos["hasta"],
            "total": total,
            "pagina": pagina,
            "hay_mas": total > limite,
            "resultados": filas[(pagina - 1) * 25 : limite],
        }
    )
