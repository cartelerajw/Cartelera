"""Coordinación privada por fecha. El programa público solo recibe los nombres previstos."""
import json

from django.contrib.admin.models import CHANGE, LogEntry
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.crypto import salted_hmac
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from congregacion.models import Persona
from predicacion.models import ContactoExhibidor, SeguimientoExhibidor, TurnoExhibidor
from .cartelera import comprobar_acceso_fichas, periodo
from .panel import bloquear_edicion, modulo
from .instancia import actual as sede_actual
from .serializers import ExhibidorSerializer


def version(datos):
    return salted_hmac("cartelera.exhibidores", json.dumps(datos, default=str, sort_keys=True),
                       algorithm="sha256").hexdigest()


def detalle(turno):
    cambios = {c.persona_id: c for c in turno.seguimientos.all()}
    filas = []
    for p in turno.participantes.all():
        c = cambios.get(p.pk)
        filas.append({
            "persona": p.pk, "nombre": p.nombre,
            "ausente": c.ausente if c else False,
            "sustituto": c.sustituto_id if c else None,
            "asistencia": c.asistencia if c else None,
            "avisado": c.avisado if c else False,
            "avisado_lluvia": c.avisado_lluvia if c else False,
        })
    datos = {"id": turno.pk, "filas": filas, "lluvia": turno.lluvia}
    datos["version"] = version([turno.fecha, turno.inicio, turno.fin, turno.lugar_id, turno.cupo, turno.especial, turno.notas, datos])
    return datos


class Fila(serializers.Serializer):
    persona = serializers.IntegerField(min_value=1, max_value=2**63-1)
    ausente = serializers.BooleanField()
    sustituto = serializers.IntegerField(min_value=1, max_value=2**63-1, allow_null=True)
    asistencia = serializers.BooleanField(allow_null=True)
    avisado = serializers.BooleanField()
    avisado_lluvia = serializers.BooleanField()


class Cambios(serializers.Serializer):
    filas = Fila(many=True)
    lluvia = serializers.BooleanField()


def auditar(user, objeto, mensaje):
    LogEntry.objects.log_actions(user_id=user.pk, queryset=type(objeto).objects.filter(pk=objeto.pk),
                                 action_flag=CHANGE, change_message=mensaje)


def conflicto():
    return Response({"detail": "Este registro cambió. Volvé a abrir la sección para revisar los datos."}, status=409)


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def lista(request):
    modulo(request, "exhibidores", "change")
    turnos = TurnoExhibidor.objects.filter(estado="publicado", fecha__range=periodo(request))
    personas = Persona.objects.filter(activo=True).values("id", "nombre")
    return Response({
        "turnos": [detalle(t) for t in turnos.prefetch_related("participantes", "seguimientos")],
        "personas": list(personas),
    })


@never_cache
@api_view(["PUT"])
@permission_classes([IsAuthenticated])
@transaction.atomic
def guardar(request, pk):
    modulo(request, "exhibidores", "change")
    bloquear_edicion(TurnoExhibidor)
    turno = get_object_or_404(TurnoExhibidor.objects.select_for_update(), pk=pk, estado="publicado")
    actual = detalle(turno)
    if request.headers.get("If-Match") != actual["version"]:
        return conflicto()
    entrada = Cambios(data=request.data)
    entrada.is_valid(raise_exception=True)
    filas = entrada.validated_data["filas"]
    anteriores = {f["persona"]: f for f in actual["filas"]}
    titulares = set(anteriores)
    if len(filas) != len(titulares) or {f["persona"] for f in filas} != titulares:
        raise ValidationError("Revisá los participantes del turno.")
    suplentes = [f["sustituto"] for f in filas if f["sustituto"]]
    nuevos = [f["sustituto"] for f in filas if f["sustituto"] and f["sustituto"] != anteriores[f["persona"]]["sustituto"]]
    if (titulares.intersection(suplentes)
            or len(set(suplentes)) != len(suplentes)
            or Persona.objects.filter(activo=True, pk__in=nuevos).count() != len(nuevos)):
        raise ValidationError("Elegí sustitutos activos que no estén ya en el turno.")
    lluvia = entrada.validated_data["lluvia"]
    for fila in filas:
        if not fila["ausente"] and fila["sustituto"]:
            raise ValidationError("Marcá primero quién no va.")
        if fila["asistencia"] is not None and turno.fecha > timezone.localdate():
            raise ValidationError("La asistencia se registra a partir del día del turno.")
        if fila["ausente"] and not fila["sustituto"] and (fila["asistencia"] or fila["avisado"] or fila["avisado_lluvia"]):
            raise ValidationError("No hay un participante previsto para ese lugar.")
        if not lluvia:
            fila["avisado_lluvia"] = False
        anterior = anteriores[fila["persona"]]
        if all(anterior[k] == v for k, v in fila.items()):
            continue
        persona = fila.pop("persona")
        clave = {"turno": turno, "persona_id": persona}
        if not any(fila.values()) and fila["asistencia"] is None:
            SeguimientoExhibidor.objects.filter(**clave).delete()
        else:
            fila["sustituto_id"] = fila.pop("sustituto")
            SeguimientoExhibidor.objects.update_or_create(**clave, defaults=fila)
    turno.lluvia = lluvia
    turno.save(update_fields=["lluvia"])
    auditar(request.user, turno, "Seguimiento del turno de exhibidores actualizado.")
    return Response({"turno": detalle(turno), "publico": ExhibidorSerializer(turno).data})


class Contacto(serializers.Serializer):
    trato = serializers.ChoiceField(choices=["", "hermano", "hermana"])
    avisar_a = serializers.IntegerField(min_value=1, max_value=2**63-1, allow_null=True)
    congregacion = serializers.CharField(max_length=120, allow_blank=True, required=False)
    nota = serializers.CharField(max_length=500, allow_blank=True)
    telefono = serializers.CharField(max_length=50, allow_blank=True)


def ficha(p):
    contacto = getattr(p, "contacto_exhibidor", None)
    datos = {"id": p.pk, "nombre": p.nombre, "telefono": p.telefono,
             "trato": contacto.trato if contacto else "", "nota": contacto.nota if contacto else "",
             "avisar_a": contacto.avisar_a_id if contacto else None,
             "congregacion": p.procedencia.nombre if p.procedencia_id else sede_actual().perfil["nombre"]}
    datos["version"] = version(datos)
    return datos


@never_cache
@api_view(["GET", "PUT"])
@permission_classes([IsAuthenticated])
def contactos(request):
    modulo(request, "exhibidores", "change")
    comprobar_acceso_fichas(request.user)
    personas = Persona.objects.filter(activo=True)
    if request.method == "GET":
        return Response([ficha(p) for p in personas.select_related("contacto_exhibidor", "procedencia")])
    with transaction.atomic():
        bloquear_edicion(Persona)
        if not isinstance(request.data, dict) or type(request.data.get("id")) is not int or not 0 < request.data["id"] < 2**63:
            raise ValidationError("Elegí una persona.")
        p = get_object_or_404(personas.select_for_update(), pk=request.data["id"])
        if request.headers.get("If-Match") != ficha(p)["version"]:
            return conflicto()
        entrada = Contacto(data=request.data)
        entrada.is_valid(raise_exception=True)
        datos = entrada.validated_data
        if "congregacion" in datos and datos.pop("congregacion") != ficha(p)["congregacion"]:
            raise ValidationError("Cambiá la congregación desde Administración → Personas.")
        via = datos.pop("avisar_a")
        if via and not personas.exclude(pk=p.pk).filter(pk=via).exists():
            raise ValidationError("Elegí otra persona activa para recibir los avisos.")
        p.telefono = datos.pop("telefono")
        p.save(update_fields=["telefono"])
        ContactoExhibidor.objects.update_or_create(persona=p, defaults={**datos, "avisar_a_id": via})
        auditar(request.user, p, "Datos de contacto para exhibidores actualizados.")
        return Response(ficha(personas.select_related("contacto_exhibidor").get(pk=p.pk)))
