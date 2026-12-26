from collections import defaultdict

from django.core.exceptions import ValidationError as ErrorDjango
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from predicacion.models import ContornoManzana, Manzana, Territorio
from predicacion.traslado_manzanas import OrigenModificado, trasladar


class Traslado(serializers.Serializer):
    contorno = serializers.IntegerField(min_value=1)
    origen = serializers.IntegerField(min_value=1)
    destino = serializers.IntegerField(min_value=1)


def documento():
    territorios = Territorio.objects.filter(activo=True, definido_por_manzanas=True)
    etiquetas = defaultdict(set)
    propietarios = defaultdict(set)
    for contorno, territorio, etiqueta in Manzana.objects.filter(
        activa=True, contorno__isnull=False
    ).values_list("contorno_id", "territorio_id", "etiqueta"):
        etiquetas[contorno].add(etiqueta)
        propietarios[contorno].add(territorio)
    modos = {t.pk: t.delimitado_por_ejes for t in territorios}
    manzanas = [
        {"id": contorno.pk, "codigo": contorno.codigo, "geometria": (
            contorno.limite_vial if modos[next(iter(propietarios[contorno.pk]))] else contorno.geometria
         ),
         "territorio": next(iter(propietarios[contorno.pk])), "etiquetas": sorted(etiquetas[contorno.pk])}
        for contorno in ContornoManzana.objects.filter(pk__in=propietarios).order_by("codigo")
        if len(propietarios[contorno.pk]) == 1 and propietarios[contorno.pk] <= modos.keys()
    ]
    return {"territorios": [{"id": t.pk, "codigo": t.codigo, "color": t.color,
                            "geometria": t.geometria or None,
                            "delimitado_por_ejes": t.delimitado_por_ejes} for t in territorios],
            "manzanas": manzanas}


@never_cache
@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def editor(request):
    if not request.user.has_perms((
        "predicacion.view_territorio", "predicacion.change_territorio",
        "predicacion.view_manzana", "predicacion.change_manzana",
    )):
        raise PermissionDenied("No tienes permisos para trasladar manzanas.")
    if request.method == "POST":
        entrada = Traslado(data=request.data)
        entrada.is_valid(raise_exception=True)
        datos = entrada.validated_data
        try:
            renombradas = trasladar(datos["contorno"], datos["origen"], datos["destino"], request.user)
        except OrigenModificado:
            return Response({"detail": "La manzana cambió de territorio. Actualiza el mapa antes de volver a intentarlo."}, status=409)
        except ErrorDjango as error:
            raise ValidationError({"detail": error.messages[0]}) from error
        return Response({**documento(), "renombradas": renombradas})
    return Response(documento())
