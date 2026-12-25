from django.core.exceptions import ValidationError as ErrorDjango
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from shapely.errors import GEOSException

from predicacion.edicion_limites import documento, guardar, preparar
from predicacion.traslado_manzanas import OrigenModificado


class Paso(serializers.Serializer):
    accion = serializers.ChoiceField(choices=["mover", "insertar", "quitar"])
    punto = serializers.ListField(child=serializers.FloatField(), min_length=2, max_length=2)
    destino = serializers.ListField(child=serializers.FloatField(), min_length=2, max_length=2, required=False)

    def validate(self, datos):
        if ("destino" in datos) != (datos["accion"] != "quitar"):
            raise serializers.ValidationError("Revisá el destino de la operación.")
        for p in [datos["punto"], datos.get("destino", datos["punto"])]:
            if not (-180 <= p[0] <= 180 and -90 <= p[1] <= 90):
                raise serializers.ValidationError("Coordenadas inválidas.")
        return datos


class Edicion(serializers.Serializer):
    revision = serializers.CharField(max_length=64)
    pasos = Paso(many=True, allow_empty=False, max_length=60)
    confirmar = serializers.BooleanField(default=False)


@never_cache
@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def editor(request):
    if not request.user.has_perms((
        "predicacion.view_territorio", "predicacion.change_territorio",
        "predicacion.view_manzana", "predicacion.change_manzana",
    )):
        raise PermissionDenied("No tenés permisos para editar límites.")
    if request.method == "GET":
        return Response(documento())
    entrada = Edicion(data=request.data)
    entrada.is_valid(raise_exception=True)
    datos = entrada.validated_data
    try:
        if datos["confirmar"]:
            return Response(guardar(datos["revision"], datos["pasos"], request.user))
        base = documento()
        if datos["revision"] != base["revision"]:
            raise OrigenModificado
        return Response({"cambios": preparar(base, datos["pasos"])})
    except OrigenModificado:
        return Response({"detail": "Otra persona cambió el mapa. Cerrá el editor y abrilo de nuevo antes de guardar."}, status=409)
    except ErrorDjango as exc:
        raise ValidationError({"detail": exc.messages[0]}) from exc
    except GEOSException as exc:
        raise ValidationError({"detail": "No se pudieron unir estos bordes. Revisá los puntos."}) from exc
