"""Coordinación privada por fecha. El programa público solo recibe los nombres previstos."""
import json

from django.contrib.admin.models import CHANGE, LogEntry
from django.core.exceptions import ValidationError as ErrorDjango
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

from congregacion.models import Persona, RespuestaParticipacion
from predicacion.forms import validar_seguimientos
from predicacion.models import ContactoExhibidor, Lugar, SeguimientoExhibidor, TurnoExhibidor
from .cartelera import comprobar_acceso_fichas, periodo
from .panel import bloquear_edicion, modulo, registro
from .publicacion import exigir_publicacion
from .instancia import actual as sede_actual
from .serializers import ExhibidorSerializer


class CambiosTurnos(serializers.ModelSerializer):
    lugar = serializers.PrimaryKeyRelatedField(queryset=Lugar.disponibles(Lugar.Uso.EXHIBIDORES))
    agregar = serializers.PrimaryKeyRelatedField(queryset=Persona.objects.filter(activo=True))
    quitar = serializers.PrimaryKeyRelatedField(queryset=Persona.objects.all())

    class Meta:
        model = TurnoExhibidor
        fields = ("fecha", "inicio", "fin", "lugar", "especial", "cupo", "lluvia", "notas", "agregar", "quitar")


def comprobar_destinos(turnos):
    """Comparar el resultado final del lote con los turnos que quedan fuera."""
    ocupados = set(TurnoExhibidor.objects.filter(
        fecha__in={t.fecha for t in turnos}, lugar_id__in={t.lugar_id for t in turnos},
    ).exclude(pk__in=[t.pk for t in turnos]).exclude(estado="cancelado")
        .values_list("fecha", "inicio", "fin", "lugar_id"))
    for turno in turnos:
        clave = (turno.fecha, turno.inicio, turno.fin, turno.lugar_id)
        if clave in ocupados:
            raise ValidationError(f"Se repetiría el turno «{turno}». Revisá el lugar y el horario.")
        ocupados.add(clave)


@never_cache
@api_view(["POST"])
@permission_classes([IsAuthenticated])
@transaction.atomic
def editar_lote(request):
    config = modulo(request, "exhibidores", "change")
    datos = request.data if isinstance(request.data, dict) else {}
    filas, cambios = datos.get("turnos"), datos.get("cambios")
    if not isinstance(filas, list) or not 1 <= len(filas) <= 500:
        raise ValidationError("Seleccioná entre 1 y 500 turnos.")
    versiones = {}
    for fila in filas:
        if (not isinstance(fila, dict) or type(fila.get("id")) is not int or not 0 < fila["id"] < 2**63
                or fila["id"] in versiones or not isinstance(fila.get("version"), str)):
            raise ValidationError("Hay turnos repetidos o sin identificar.")
        versiones[fila["id"]] = fila["version"]
    if (not isinstance(cambios, dict) or not cambios or set(cambios) - set(CambiosTurnos.Meta.fields)
            or ("agregar" in cambios and "quitar" in cambios)):
        raise ValidationError("Elegí los campos que querés modificar. El estado se cambia por separado.")

    bloquear_edicion(TurnoExhibidor)
    entrada = CambiosTurnos(data=cambios, partial=True)
    entrada.is_valid(raise_exception=True)
    valores = dict(entrada.validated_data)
    agregar = valores.pop("agregar", None)
    quitar = valores.pop("quitar", None)
    turnos = list(TurnoExhibidor.objects.select_for_update(of=("self",)).filter(pk__in=versiones)
                  .select_related("lugar").prefetch_related("participantes", "seguimientos").order_by("pk"))
    if len(turnos) != len(filas):
        return Response({"detail": "Falta un turno. Actualizá la lista."}, status=409)
    movidos, lluvia, altas, bajas, editados = [], [], [], [], []
    for turno in turnos:
        if registro(turno, config, request.user)["version"] != versiones[turno.pk]:
            return Response({"detail": f"«{turno}» cambió. Actualizá la lista."}, status=409)
        if turno.estado == "cancelado":
            raise ValidationError("Los turnos cancelados se editan individualmente.")
        if turno.estado == "publicado":
            exigir_publicacion(request.user, TurnoExhibidor)
            if datos.get("confirmar_publicados") is not True:
                raise ValidationError("Confirmá los cambios que quedarán visibles en la cartelera.")
        distintos = {k for k, v in valores.items() if getattr(turno, k) != v}
        mover = bool(distintos & {"fecha", "inicio", "fin", "lugar"})
        equipo = {p.pk for p in turno.participantes.all()}
        anterior = equipo.copy()
        if agregar and agregar.pk not in equipo:
            equipo.add(agregar.pk)
            altas.append(TurnoExhibidor.participantes.through(turnoexhibidor_id=turno.pk, persona_id=agregar.pk))
        if quitar and quitar.pk in equipo:
            equipo.remove(quitar.pk)
            bajas.append(turno.pk)
        if not distintos and anterior == equipo:
            continue
        titulo = str(turno)
        for campo in distintos:
            setattr(turno, campo, valores[campo])
        try:
            turno.clean()
            validar_seguimientos(turno, equipo, mover)
        except ErrorDjango as exc:
            raise ValidationError(f"«{titulo}» — {' '.join(exc.messages)}") from exc
        editados.append(turno)
        if mover:
            movidos.append(turno.pk)
        elif "lluvia" in distintos:
            lluvia.append(turno.pk)

    if movidos:
        comprobar_destinos(turnos)
        # bulk_update y el acceso directo a la tabla intermedia no emiten señales.
        RespuestaParticipacion.objects.filter(exhibidor_id__in=movidos).delete()
        SeguimientoExhibidor.objects.filter(turno_id__in=movidos).update(avisado=False, avisado_lluvia=False)
    if lluvia:
        SeguimientoExhibidor.objects.filter(turno_id__in=lluvia).update(avisado_lluvia=False)
    if valores:
        TurnoExhibidor.objects.bulk_update(editados, list(valores))
    if altas:
        TurnoExhibidor.participantes.through.objects.bulk_create(altas)
    if bajas:
        RespuestaParticipacion.objects.filter(exhibidor_id__in=bajas, persona=quitar).delete()
        TurnoExhibidor.participantes.through.objects.filter(turnoexhibidor_id__in=bajas, persona_id=quitar.pk).delete()
    if editados:
        LogEntry.objects.log_actions(
            user_id=request.user.pk, queryset=editados, action_flag=CHANGE,
            change_message="Edición de turnos en lote. Campos: " + ", ".join(sorted(cambios)),
        )
    return Response({"editados": len(editados)})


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
    exigir_publicacion(request.user, TurnoExhibidor)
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
