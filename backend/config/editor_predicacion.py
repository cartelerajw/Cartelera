"""Editor de un periodo de salidas, sin un modelo semanal adicional."""

import hashlib
import json
from datetime import date
from django.contrib.admin.models import ADDITION, CHANGE, DELETION
from django.db import transaction
from django.db.models import Prefetch
from django.forms.models import model_to_dict
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from congregacion.models import Persona
from predicacion.models import AvisoSalida, Salida, Lugar, Territorio
from predicacion.permisos_lugares import puede_lugar
from predicacion.forms import errores_edicion_salida, habilitados_predicacion, validar_territorios_publicacion
from predicacion.privacidad import autorizado, comprobar, CAMPOS_SALIDA
from django.utils.crypto import salted_hmac
from .avisos_asignaciones import con_marcas_salidas, puede_avisar_salidas
from .panel import permitido, bloquear_edicion
from .publicacion import exigir_publicacion
from .mensajes_historial import auditar


CAMPOS = [
    "fecha",
    "hora",
    "modalidad",
    "lugar",
    "encuentro",
    "conductor",
    "auxiliar",
    "territorios",
    "notas",
    "notas_privadas",
    "telefono_conductor",
    "telefono_auxiliar",
    "acceso_virtual",
    "estado",
]


class Fila(serializers.ModelSerializer):
    id = serializers.IntegerField(required=False, allow_null=True)

    class Meta:
        model = Salida
        fields = ["id", *CAMPOS]

    def to_internal_value(self, data):
        if not isinstance(data, dict) or set(data) - set(self.fields):
            raise ValidationError("La salida contiene campos no permitidos.")
        return super().to_internal_value(data)

    def validate(self, data):
        if data.get("lugar") and data.get("encuentro"):
            raise ValidationError({"encuentro": "Escribe el encuentro o elige un lugar guardado."})
        error = validar_territorios_publicacion(data)
        if error:
            raise ValidationError({"territorios": error})
        if data.get("conductor") and data.get("conductor") == data.get("auxiliar"):
            raise ValidationError("Conductor y auxiliar deben ser personas distintas.")
        if data.get("estado") == "publicado":
            if not data.get("conductor"):
                raise ValidationError(
                    {"conductor": "Selecciona un conductor antes de publicar."}
                )
            if data.get("modalidad") == "presencial" and not (
                data.get("lugar") or data.get("encuentro")
            ):
                raise ValidationError(
                    {"encuentro": "Indica el punto de encuentro presencial."}
                )
        return data


def acceso(user):
    if not puede_lugar(user, "view", Lugar.Uso.PREDICACION):
        raise PermissionDenied("Falta acceso a los lugares de Predicación.")
    for model in (Salida, Persona, Territorio):
        if not permitido(user, model, "view"):
            raise PermissionDenied("Faltan permisos para el editor de predicación.")


def fechas(data):
    try:
        desde, hasta = (
            date.fromisoformat(data.get("desde", "")),
            date.fromisoformat(data.get("hasta", "")),
        )
    except (ValueError, TypeError):
        raise ValidationError("Selecciona las fechas del periodo.")
    if not 0 <= (hasta - desde).days <= 6:
        raise ValidationError("Selecciona un periodo de hasta siete días.")
    return desde, hasta


def conjunto(desde, hasta):
    return Salida.objects.filter(fecha__range=(desde, hasta)).order_by(
        "fecha", "hora", "pk"
    )


def documento(desde, hasta, user=None):
    salidas = conjunto(desde, hasta).prefetch_related(
        Prefetch("territorios", queryset=Territorio.objects.order_by("pk"))
    )
    mostrar_avisos = user is not None and puede_avisar_salidas(user)
    if mostrar_avisos:
        salidas = con_marcas_salidas(salidas)
    filas = [
        {
            **model_to_dict(s, fields=[c for c in CAMPOS if c != "territorios"]),
            "id": s.pk,
            "territorios": [t.pk for t in s.territorios.all()],
        }
        for s in salidas
    ]
    version = hashlib.sha256(
        json.dumps(filas, sort_keys=True, default=str).encode()
    ).hexdigest()
    version = salted_hmac(
        "cartelera.predicacion.version", version, algorithm="sha256"
    ).hexdigest()
    if not autorizado(user):
        filas = [
            {k: v for k, v in fila.items() if k not in CAMPOS_SALIDA} for fila in filas
        ]
    resultado = {"desde": desde, "hasta": hasta, "filas": filas, "version": version}
    if mostrar_avisos:
        resultado["retiros_con_avisos"] = [s.pk for s in salidas if s.estado == "borrador" and s.con_avisos]
    return resultado


@never_cache
@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def editor(request):
    acceso(request.user)
    if request.method == "POST":
        return guardar(request)
    desde, hasta = fechas(request.query_params)
    return Response(
        {
            **documento(desde, hasta, request.user),
            "puede_privado": autorizado(request.user),
            "habilitados": habilitados_predicacion(),
            "personas": list(
                Persona.objects.filter(procedencia=None).order_by("nombre").values("id", "nombre", "activo")
            ),
            "lugares": list(
                Lugar.disponibles(Lugar.Uso.PREDICACION).values("id", "nombre", "direccion")
            ),
            "territorios": list(
                Territorio.objects.filter(activo=True).values("id", "codigo")
            ),
        }
    )


@transaction.atomic
def guardar(request):
    if not isinstance(request.data, dict) or set(request.data) - {
        "desde",
        "hasta",
        "filas",
        "eliminar",
        "accion",
        "objetivos",
    }:
        raise ValidationError("Hay campos no permitidos.")
    desde, hasta = fechas(request.data)
    accion = request.data.get("accion")
    if accion not in (
        "guardar",
        "guardar_salida",
        "publicar",
        "corregir",
        "retirar",
        "cancelar",
        "previsualizar",
    ):
        raise ValidationError("Acción inválida.")
    # Serializa también escrituras de Admin/panel y cambios M2M sin entidad semanal.
    bloquear_edicion(Salida)
    actuales = {s.pk: s for s in conjunto(desde, hasta).prefetch_related("territorios")}
    if (
        accion != "previsualizar"
        and request.headers.get("If-Match") != documento(desde, hasta)["version"]
    ):
        return Response(
            {
                "detail": "Otro responsable cambió las salidas del periodo. Conserva tus cambios y vuelve a abrirlo."
            },
            status=409,
        )
    if not isinstance(request.data.get("filas"), list):
        raise ValidationError("Envía las salidas del programa.")
    if not permitido(request.user, Salida, "change"):
        raise PermissionDenied("No puedes editar salidas.")
    if accion in ("publicar", "corregir"):
        exigir_publicacion(request.user, Salida)
    individual = accion == "guardar_salida"
    if individual and (len(request.data["filas"]) != 1 or request.data.get("eliminar")):
        raise ValidationError("Para guardar una salida, envía únicamente ese borrador.")
    if accion in ("retirar", "cancelar"):
        if not request.user.has_perm("predicacion.retirar_salidas"):
            raise PermissionDenied("No puedes retirar o cancelar salidas.")
        objetivos = request.data.get("objetivos", [])
        if (
            not isinstance(objetivos, list)
            or not objetivos
            or any(type(i) is not int or i not in actuales for i in objetivos)
        ):
            raise ValidationError(
                "Selecciona las salidas de este periodo que deseas retirar o cancelar."
            )
        if accion == "cancelar" and any(actuales[i].estado == "borrador" for i in objetivos):
            # La cartelera pública también muestra las salidas canceladas.
            exigir_publicacion(request.user, Salida)
        for i in set(objetivos):
            obj = actuales[i]
            estado = "borrador" if accion == "retirar" else "cancelado"
            if obj.estado == estado:
                continue
            obj.estado = estado
            obj.save(update_fields=["estado"])
            auditar(request.user, obj, CHANGE, evento=accion, campos=["estado"], fecha=obj.fecha)
        return Response(documento(desde, hasta, request.user))
    filas, ids = [], set()
    habilitados = habilitados_predicacion()
    for i, data in enumerate(request.data["filas"]):
        if not isinstance(data, dict):
            raise ValidationError(f"La salida {i + 1} debe contener los datos de una salida.")
        data = dict(data)
        comprobar(request.user, data, Salida)
        ident = data.get("id")
        if ident is not None and (
            type(ident) is not int or ident not in actuales or ident in ids
        ):
            raise ValidationError(
                f"La salida {i + 1} no pertenece al periodo o está repetida."
            )
        if ident:
            ids.add(ident)
        anterior = actuales.get(ident)
        if anterior and anterior.estado == "cancelado" and accion == "guardar":
            # Las cancelaciones también aparecen en el programa público.
            exigir_publicacion(request.user, Salida)
        if individual and anterior and anterior.estado != "borrador":
            raise ValidationError("Solo puedes guardar por separado una salida en borrador.")
        if anterior:
            data.setdefault("encuentro", "" if data.get("lugar") else anterior.encuentro)
            for campo in CAMPOS_SALIDA:
                data.setdefault(campo, getattr(anterior, campo))
        data.setdefault("estado", anterior.estado if anterior else "borrador")
        if data["estado"] != (anterior.estado if anterior else "borrador"):
            raise ValidationError(
                "El estado no se cambia desde una fila: usa publicar, retirar o cancelar explícitamente."
            )
        if accion in ("publicar", "corregir") and data.get("estado") != "cancelado":
            data["estado"] = "publicado"
        if anterior and anterior.estado == "publicado":
            if data.get("estado") != "publicado":
                raise ValidationError(
                    "Retirar un publicado es una acción independiente."
                )
            if accion not in ("corregir", "previsualizar"):
                raise ValidationError(
                    "Confirma Publicar corrección para modificar un periodo con salidas publicadas."
                )
        if (
            anterior
            and anterior.estado == "cancelado"
            and data.get("estado") != "cancelado"
        ):
            raise ValidationError(
                "Retira explícitamente la cancelación a borrador primero."
            )
        serial = Fila(data=data)
        if not serial.is_valid():
            raise ValidationError({f"Salida {i + 1}": serial.errors})
        validos = serial.validated_data
        if not desde <= validos["fecha"] <= hasta:
            raise ValidationError(f"La salida {i + 1} queda fuera de la semana.")
        errores = dict(errores_edicion_salida(validos, anterior, habilitados))
        if errores:
            raise ValidationError({f"Salida {i + 1}": errores})
        filas.append((anterior, validos))
    eliminar = request.data.get("eliminar", [])
    if not isinstance(eliminar, list) or any(
        type(i) is not int or i not in actuales or i in ids for i in eliminar
    ):
        raise ValidationError("Solo se pueden quitar salidas explícitas del periodo.")
    if not individual and set(actuales) != ids | set(eliminar):
        raise ValidationError(
            "Faltan salidas del periodo. No se quitarán implícitamente."
        )
    if eliminar and (
        not request.user.has_perm("predicacion.quitar_salidas_borrador")
        or any(actuales[i].estado != "borrador" for i in eliminar)
    ):
        raise PermissionDenied(
            "Solo puedes quitar salidas en borrador con permiso específico."
        )
    if eliminar and AvisoSalida.hay_retiros_pendientes(eliminar):
        raise ValidationError(
            "Antes de quitar una salida ya comunicada, revisá los avisos de retiro pendientes con el responsable."
        )
    if accion == "previsualizar":
        bloqueos = []
        for i, original in enumerate(request.data['filas']):
            if original.get('estado') == 'cancelado':
                continue
            revision = Fila(data={**original, 'estado': 'publicado'})
            if not revision.is_valid():
                from reuniones.publicacion import mensajes_revision
                bloqueos.extend({'mensaje': f"Salida {i + 1}: {m}", 'salida': i} for m in mensajes_revision(revision.errors))
        resultado = []
        for anterior, data in filas:
            territorios = data.pop("territorios", [])
            data.pop("id", None)
            lugar = data.get("lugar")
            modalidad = data["modalidad"]
            punto = Salida(modalidad=modalidad, lugar=lugar, encuentro=data.get("encuentro", ""))
            # DTO explícito; no serializar información privada del formulario.
            resultado.append(
                {
                    "id": len(resultado) + 1,
                    **{
                        k: str(data[k])
                        for k in ("fecha", "hora", "modalidad", "estado")
                    },
                    "lugar": punto.nombre_encuentro or "",
                      "direccion": (
                          data["lugar"].direccion
                          if data.get("lugar") and data["modalidad"] == "presencial"
                          else ""
                      ),
                    "conductor": str(data.get("conductor") or ""),
                    "auxiliar": str(data.get("auxiliar") or ""),
                    "territorios": [t.codigo for t in territorios],
                    "notas": data.get("notas", ""),
                }
            )
        return Response({"resultados": resultado, "revision_publicacion": {"bloqueos": bloqueos, "avisos": []}})
    for ident in eliminar:
        auditar(request.user, actuales[ident], DELETION, evento="eliminar", fecha=actuales[ident].fecha)
        actuales[ident].delete()
    for anterior, data in filas:
        if not anterior and not permitido(request.user, Salida, "add"):
            raise PermissionDenied("No puedes crear salidas.")
        data.pop("id", None)
        territorios = data.pop("territorios", [])
        obj = anterior or Salida()
        publicado = obj.estado == "publicado"
        cambios = []
        if anterior and {t.pk for t in obj.territorios.all()} != {t.pk for t in territorios}:
            cambios.append("territorios")
        for k, v in data.items():
            if anterior and getattr(obj, obj._meta.get_field(k).attname) != getattr(v, "pk", v):
                cambios.append(k)
            setattr(obj, k, v)
        obj.full_clean()
        obj.save()
        obj.territorios.set(territorios)
        if not anterior or cambios:
            evento = "editar" if anterior else "crear"
            if obj.estado == "publicado":
                evento = "corregir" if publicado else "publicar"
            auditar(request.user, obj, CHANGE if anterior else ADDITION,
                    evento=evento, campos=cambios, fecha=obj.fecha)
    resultado = documento(desde, hasta, request.user)
    if individual:
        resultado["salida_guardada"] = obj.pk
    return Response(resultado)
