"""Revisión privada de la Guía y creación explícita de borradores semanales."""

import hashlib
import json
from collections import defaultdict
from datetime import date, timedelta

from django.contrib.admin.models import ADDITION, LogEntry
from django.contrib.contenttypes.models import ContentType
from django.core import signing
from django.db import IntegrityError, transaction
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from reuniones.guia import leer_pdf, MAX_PDF_BYTES, SECCIONES
from reuniones.models import Reunion, Parte, Asignacion, Apoyo
from . import editor_reuniones
from .instancia import actual
from .lote_guia import crear_borradores
from .panel import bloquear_edicion, permitido


class ConsultaLote(editor_reuniones.Estricto):
    accion = serializers.ChoiceField(choices=("comprobar",))
    revision = serializers.CharField(max_length=512)
    seleccion = serializers.CharField(max_length=8192)
    minutos_intermedia = serializers.IntegerField(required=False, min_value=1, max_value=32767)


class Opciones(ConsultaLote):
    archivo = serializers.FileField(
        error_messages={"required": "Selecciona una Guía en PDF de hasta 10 MB."}
    )
    anio = serializers.IntegerField(min_value=2000, max_value=2100)
    accion = serializers.ChoiceField(choices=("analizar", "crear"), default="analizar")
    revision = serializers.CharField(required=False, max_length=512)
    seleccion = serializers.CharField(required=False, max_length=8192)


class Eleccion(editor_reuniones.Estricto):
    inicio = serializers.DateField()
    fecha = serializers.DateField()
    hora = serializers.RegexField(r"^(?:[01][0-9]|2[0-3]):[0-5][0-9]$")


def elecciones_validas(texto, limite):
    try:
        datos = json.loads(texto)
    except (ValueError, RecursionError) as exc:
        raise ValidationError("Revisá la selección de semanas.") from exc
    elecciones = Eleccion(data=datos, many=True, allow_empty=False, max_length=limite)
    if not elecciones.is_valid():
        raise ValidationError("Elegí semanas válidas con fecha y hora en formato de 24 horas.")
    return elecciones.validated_data


def seleccionar(texto, semanas):
    disponibles = {s["inicio"]: s for s in semanas}
    seleccion = []
    for opcion in elecciones_validas(texto, len(semanas)):
        semana = disponibles.pop(opcion["inicio"].isoformat(), None)
        if not semana:
            raise ValidationError("Una semana está repetida o no figura en esta Guía.")
        if not opcion["inicio"] <= opcion["fecha"] <= date.fromisoformat(semana["fin"]):
            raise ValidationError(f"Elegí una fecha dentro de la semana del {opcion['inicio']:%d/%m/%Y}.")
        seleccion.append((semana, opcion))
    return seleccion


def existentes(semanas):
    por_semana = defaultdict(list)
    fechas = [
        date.fromisoformat(s["inicio"]) + timedelta(days=dia)
        for s in semanas for dia in range(7)
    ]
    for programa in Reunion.objects.filter(
        tipo="entre_semana", fecha__in=fechas
    ).values("id", "fecha", "titulo", "estado"):
        fecha = programa["fecha"]
        lunes = fecha - timedelta(days=fecha.weekday())
        por_semana[lunes.isoformat()].append(programa)
    return por_semana


def partes_semana(semana, minutos_intermedia):
    if minutos_intermedia is None:
        return semana["partes"]
    return [
        {**p, "duracion_minutos": minutos_intermedia}
        if (p["seccion"] == SECCIONES[2] and p["tipo_actividad"] == "cancion"
            and not p["asignaciones"] and p["duracion_minutos"] is None)
        else p
        for p in semana["partes"]
    ]


def referencia_lote(usuario, datos):
    # La referencia vincula la revisión firmada y las opciones exactas. Dos
    # programas con las mismas fechas no demuestran que esta importación terminó.
    contenido = [actual().esquema, usuario.pk, datos["revision"],
                 datos.get("seleccion"), datos.get("minutos_intermedia")]
    clave = hashlib.sha256(json.dumps(contenido).encode()).hexdigest()
    return f"Importación de Guía PDF · {clave}"


def comprobar(usuario, datos, mensaje):
    # Las altas se auditan en la misma transacción. Una segunda petición
    # nunca ve un lote a medio guardar ni tiene que volver a procesar el PDF.
    seleccion = elecciones_validas(datos["seleccion"], 32)
    altas = LogEntry.objects.filter(
        user_id=usuario.pk, content_type=ContentType.objects.get_for_model(Reunion),
        action_flag=ADDITION, change_message=mensaje,
    ).order_by("pk").values_list("object_id", flat=True)
    ids = [int(pk) for pk in altas]
    if len(ids) == len(seleccion):
        fechas = dict(Reunion.objects.filter(
            pk__in=ids, tipo="entre_semana", estado="borrador",
        ).values_list("pk", "fecha"))
        if all(fechas.get(pk) == semana["fecha"] for pk, semana in zip(ids, seleccion)):
            return Response({"creados": len(ids), "programas": [
                {"id": pk, "fecha": fechas[pk]} for pk in ids
            ]})
    return Response({"pendiente": True}, status=202)


@transaction.atomic
def guardar(usuario, seleccion, minutos_intermedia, *, mensaje):
    # Compartir el bloqueo del editor, Admin y planillas cierra la carrera
    # entre comprobar si la semana sigue libre y crear el último borrador.
    bloquear_edicion(Reunion)
    ocupadas = existentes([semana for semana, _ in seleccion])
    if ocupadas:
        lunes = date.fromisoformat(min(ocupadas))
        raise ValidationError(
            f"Ya hay un programa en la semana del {lunes:%d/%m/%Y}. "
            "Volvé a analizar la Guía. No se guardó ningún borrador."
        )
    entradas = [
        {
            "accion": "borrador", "tipo": "entre_semana", "titulo": "Vida y Ministerio Cristianos",
            "fecha": opcion["fecha"], "hora": opcion["hora"],
            "partes": partes_semana(semana, minutos_intermedia),
            "notas": "", "usa_imagenes": False, "apoyos": [],
        }
        for semana, opcion in seleccion
    ]
    programas = crear_borradores(usuario, entradas, mensaje=mensaje)
    return [{"id": programa.pk, "fecha": programa.fecha} for programa in programas]


@never_cache
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def analizar(request):
    editor_reuniones.acceso(request.user)
    if not all(
        permitido(request.user, model, "add")
        for model in (Reunion, Parte, Asignacion, Apoyo)
    ):
        raise PermissionDenied("No tienes permisos para preparar programas nuevos.")
    consulta = isinstance(request.data, dict) and request.data.get("accion") == "comprobar"
    opciones = (ConsultaLote if consulta else Opciones)(data=request.data)
    opciones.is_valid(raise_exception=True)
    datos = opciones.validated_data
    crear = datos["accion"] == "crear"
    if crear or consulta:
        try:
            revision = signing.loads(datos.get("revision", ""), salt="guia.v1", max_age=1800)
        except signing.BadSignature as exc:
            raise ValidationError("Volvé a analizar la Guía antes de crear borradores.") from exc
        mensaje = referencia_lote(request.user, datos)
        if consulta:
            return comprobar(request.user, datos, mensaje)
    archivo = datos["archivo"]
    if len(request.FILES.getlist("archivo")) != 1:
        raise ValidationError("Selecciona una Guía en PDF de hasta 10 MB.")
    if archivo.size > MAX_PDF_BYTES:
        raise ValidationError("La Guía supera el máximo de 10 MB. Selecciona un PDF más pequeño.")
    contenido = archivo.read()
    try:
        resultado = leer_pdf(contenido, datos["anio"])
    except (ValueError, TypeError, KeyError, OverflowError) as exc:
        raise ValidationError(
            str(exc)
            if isinstance(exc, ValueError)
            else "No se reconoce el formato de semanas del PDF."
        ) from exc
    # Se vinculan los bytes y su interpretación. El cliente solo elige fechas
    # y horas, nunca envía las actividades, los puestos ni su estado.
    semanas = resultado["semanas"]
    resumen = [actual().esquema, request.user.pk, datos["anio"],
               resultado.get("sha256") or hashlib.sha256(contenido).hexdigest(), semanas]
    huella = hashlib.sha256(json.dumps(resumen, sort_keys=True).encode()).hexdigest()
    if crear:
        if revision != huella:
            raise ValidationError("La Guía cambió. Volvé a analizarla antes de guardar.")
        seleccion = seleccionar(datos.get("seleccion", ""), semanas)
        try:
            creados = guardar(request.user, seleccion, datos.get("minutos_intermedia"), mensaje=mensaje)
        except IntegrityError as exc:
            raise ValidationError("No se guardó el lote. Revisá los programas existentes.") from exc
        return Response({"creados": len(creados), "programas": creados}, status=201)
    por_semana = existentes(semanas)
    return Response({
        **resultado,
        "semanas": [{**s, "existentes": por_semana[s["inicio"]]} for s in semanas],
        "revision": signing.dumps(huella, salt="guia.v1"),
    })
