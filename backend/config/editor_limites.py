from django.core.exceptions import ValidationError as ErrorDjango
from django.db import IntegrityError
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from shapely.errors import GEOSException

from predicacion.edicion_limites import TOLERANCIA_METROS, Superposicion, documento, guardar, preparar
from predicacion.traslado_manzanas import OrigenModificado


class Vertice(serializers.Serializer):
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


OPERACIONES = {
    "simplificar": {"objetivo"},
    "simplificar_varias": {"objetivos"},
    "renombrar_manzana": {"territorio", "puntos", "letra"},
    "intercambiar_etiquetas": {"territorio", "puntos"},
    "renumerar_manzanas": {"territorio", "formato"},
    "dibujar": {"trazo", "letra"},
    "dividir": {"ids", "trazo", "letra"},
    "fusionar_manzanas": {"ids"},
    "baja_manzana": {"ids"},
    "crear_territorio": {"ids", "codigo", "color"},
    "trasladar": {"ids", "territorio"},
    "editar_territorio": {"territorio", "codigo", "color"},
    "fusionar_territorios": {"ids", "territorio"},
    "baja_territorio": {"territorio"},
}


OBJETIVO = r"^(?:p-?|[mn])[1-9][0-9]{0,18}$"


class Operacion(serializers.Serializer):
    accion = serializers.ChoiceField(choices=list(OPERACIONES))
    objetivo = serializers.RegexField(OBJETIVO, required=False)
    objetivos = serializers.ListField(child=serializers.RegexField(OBJETIVO), min_length=1,
                                       max_length=500, required=False)
    territorio = serializers.IntegerField(required=False)
    puntos = serializers.ListField(child=serializers.IntegerField(), min_length=1, max_length=2, required=False)
    formato = serializers.ChoiceField(choices=["letras", "numeros"], required=False)
    ids = serializers.ListField(child=serializers.RegexField(r"^[mn][1-9][0-9]{0,18}$"),
                                min_length=1, max_length=500, required=False)
    codigo = serializers.CharField(max_length=30, required=False)
    color = serializers.RegexField(r"^#[0-9a-fA-F]{6}$", required=False)
    letra = serializers.CharField(max_length=50, required=False)
    trazo = serializers.ListField(child=serializers.ListField(
        child=serializers.FloatField(), min_length=2, max_length=2
    ), max_length=200, required=False)

    def validate(self, datos):
        accion = datos["accion"]
        campos = OPERACIONES[accion]
        if accion == "dibujar":
            campos = campos | ({"territorio"} if datos.get("territorio") else {"codigo", "color"})
        if set(datos) != campos | {"accion"} or datos.get("territorio") == 0:
            raise ValidationError("Completá los datos de la operación.")
        if "objetivos" in campos:
            objetivos = datos["objetivos"]
            if len(set(objetivos)) != len(objetivos) or len({k.startswith("p") for k in objetivos}) > 1:
                raise ValidationError("Elegí manzanas o perímetros, sin mezclarlos ni repetirlos.")
        if "puntos" in campos:
            cantidad = 1 if accion == "renombrar_manzana" else 2
            if len(datos["puntos"]) != cantidad or len(set(datos["puntos"])) != cantidad:
                raise ValidationError("Revisá las etiquetas seleccionadas.")
        if accion in ("dividir", "baja_manzana") and len(datos["ids"]) != 1:
            raise ValidationError("Elegí una manzana.")
        if accion == "fusionar_manzanas" and len(datos["ids"]) < 2:
            raise ValidationError("Elegí al menos dos manzanas.")
        trazo = datos.get("trazo", [])
        if (accion == "dividir" and len(trazo) != 2) or (accion == "dibujar" and len(trazo) < 3):
            raise ValidationError("Revisá la cantidad de puntos.")
        if any(not (-180 <= x <= 180 and -90 <= y <= 90) for x, y in trazo):
            raise ValidationError("Coordenadas inválidas.")
        return datos


class Paso(serializers.Field):
    def to_internal_value(self, data):
        clase = Operacion if isinstance(data, dict) and data.get("accion") in tuple(OPERACIONES) else Vertice
        return clase().run_validation(data)


PASOS_NORMALES = 60
MAX_PASOS = PASOS_NORMALES + 20


class Edicion(serializers.Serializer):
    revision = serializers.CharField(max_length=64)
    pasos = serializers.ListField(child=Paso(), min_length=1, max_length=MAX_PASOS)
    ajustar_bordes = serializers.BooleanField(default=False)
    ampliar_ajuste = serializers.BooleanField(default=False)
    confirmar = serializers.BooleanField(default=False)

    def validate_pasos(self, pasos):
        if any(p["accion"] in OPERACIONES for p in pasos[PASOS_NORMALES:]):
            raise ValidationError("Los ajustes de reserva solo permiten corregir puntos del mapa.")
        return pasos


@never_cache
@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def editor(request):
    if not request.user.has_perms((
        "predicacion.view_territorio", "predicacion.change_territorio",
        "predicacion.view_manzana", "predicacion.change_manzana",
    )):
        raise PermissionDenied("No tenés permisos para editar límites.")
    alta_m = request.user.has_perm("predicacion.add_manzana")
    alta_t = request.user.has_perm("predicacion.add_territorio")
    if request.method == "GET":
        return Response({**documento(), "alta_manzana": alta_m, "alta_territorio": alta_t,
                         "tolerancia_metros": TOLERANCIA_METROS,
                         "pasos_normales": PASOS_NORMALES, "max_pasos": MAX_PASOS})
    entrada = Edicion(data=request.data)
    entrada.is_valid(raise_exception=True)
    datos = entrada.validated_data
    if datos["ampliar_ajuste"] and not datos["ajustar_bordes"]:
        raise ValidationError({"detail": "Activá Ajustar a bordes antes de ampliar el ajuste."})
    for paso in datos["pasos"]:
        if paso["accion"] in ("dibujar", "dividir") and not alta_m:
            raise PermissionDenied("No tenés permiso para crear manzanas.")
        if (paso["accion"] == "crear_territorio" or (
            paso["accion"] == "dibujar" and "territorio" not in paso
        )) and not alta_t:
            raise PermissionDenied("No tenés permiso para crear territorios.")
    try:
        if datos["confirmar"]:
            return Response(guardar(datos["revision"], datos["pasos"], request.user,
                                    datos["ajustar_bordes"], datos["ampliar_ajuste"]))
        base = documento()
        if datos["revision"] != base["revision"]:
            raise OrigenModificado
        plan, cambios = preparar(base, datos["pasos"], datos["ajustar_bordes"], datos["ampliar_ajuste"])
        return Response({"cambios": cambios, "piezas": plan.piezas, "avisos": plan.avisos})
    except IntegrityError as exc:
        raise ValidationError({"detail": "El código o la letra ya están en uso. Revisá la selección."}) from exc
    except OrigenModificado:
        return Response({"detail": "Otra persona cambió el mapa. Cerrá el editor y abrilo de nuevo antes de guardar."}, status=409)
    except Superposicion as exc:
        return Response({"detail": exc.messages[0], "conflicto": exc.conflicto}, status=400)
    except ErrorDjango as exc:
        raise ValidationError({"detail": exc.messages[0]}) from exc
    except GEOSException as exc:
        raise ValidationError({"detail": "No se pudieron unir estos bordes. Revisá los puntos."}) from exc
