"""Revisión privada de la Guía y creación explícita de borradores semanales."""

import hashlib
import json
from collections import defaultdict
from datetime import date, timedelta

from django.core import signing
from django.core.exceptions import ValidationError as ErrorModelo
from django.db import IntegrityError, transaction
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from reuniones.guia import leer_pdf, MAX_PDF_BYTES, SECCIONES
from reuniones.models import Reunion, Parte, Asignacion, Apoyo
from reuniones.publicacion import mensajes_revision
from . import editor_reuniones
from .instancia import actual
from .panel import bloquear_edicion, permitido


class Opciones(editor_reuniones.Estricto):
    archivo = serializers.FileField(
        error_messages={"required": "Selecciona una Guía en PDF de hasta 10 MB."}
    )
    anio = serializers.IntegerField(min_value=2000, max_value=2100)
    accion = serializers.ChoiceField(choices=("analizar", "crear"), default="analizar")
    revision = serializers.CharField(required=False, max_length=512)
    seleccion = serializers.CharField(required=False, max_length=8192)
    minutos_intermedia = serializers.IntegerField(required=False, min_value=1, max_value=32767)


class Eleccion(editor_reuniones.Estricto):
    inicio = serializers.DateField()
    fecha = serializers.DateField()
    hora = serializers.RegexField(r"^(?:[01][0-9]|2[0-3]):[0-5][0-9]$")


def seleccionar(texto, semanas):
    try:
        datos = json.loads(texto)
    except (ValueError, RecursionError) as exc:
        raise ValidationError("Revisá la selección de semanas.") from exc
    elecciones = Eleccion(data=datos, many=True, allow_empty=False, max_length=len(semanas))
    if not elecciones.is_valid():
        raise ValidationError("Elegí semanas válidas con fecha y hora en formato de 24 horas.")
    disponibles = {s["inicio"]: s for s in semanas}
    seleccion = []
    for opcion in elecciones.validated_data:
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


@transaction.atomic
def guardar(usuario, seleccion, minutos_intermedia):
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
    creados = []
    for semana, opcion in seleccion:
        programa = Reunion()
        entrada = {
            "accion": "borrador", "tipo": "entre_semana", "titulo": "Vida y Ministerio Cristianos",
            "fecha": opcion["fecha"], "hora": opcion["hora"],
            "partes": partes_semana(semana, minutos_intermedia),
            "notas": "", "usa_imagenes": False, "apoyos": [],
        }
        try:
            editor_reuniones.procesar_programa(usuario, entrada, programa)
        except (ValidationError, ErrorModelo) as exc:
            errores = mensajes_revision(exc.detail) if isinstance(exc, ValidationError) else exc.messages
            raise ValidationError(
                f"Semana del {opcion['inicio']:%d/%m/%Y} · {' '.join(errores)}"
            ) from exc
        creados.append({"id": programa.pk, "fecha": programa.fecha})
    return creados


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
    opciones = Opciones(data=request.data)
    opciones.is_valid(raise_exception=True)
    datos = opciones.validated_data
    archivo = datos["archivo"]
    if len(request.FILES.getlist("archivo")) != 1:
        raise ValidationError("Selecciona una Guía en PDF de hasta 10 MB.")
    if archivo.size > MAX_PDF_BYTES:
        raise ValidationError("La Guía supera el máximo de 10 MB. Selecciona un PDF más pequeño.")
    crear = datos["accion"] == "crear"
    if crear:
        try:
            revision = signing.loads(datos.get("revision", ""), salt="guia.v1", max_age=1800)
        except signing.BadSignature as exc:
            raise ValidationError("Volvé a analizar la Guía antes de crear borradores.") from exc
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
            creados = guardar(request.user, seleccion, datos.get("minutos_intermedia"))
        except IntegrityError as exc:
            raise ValidationError("No se guardó el lote. Revisá los programas existentes.") from exc
        return Response({"creados": len(creados), "programas": creados}, status=201)
    por_semana = existentes(semanas)
    return Response({
        **resultado,
        "semanas": [{**s, "existentes": por_semana[s["inicio"]]} for s in semanas],
        "revision": signing.dumps(huella, salt="guia.v1"),
    })
