"""Avisos revisados por el responsable. La aplicación no envía mensajes."""

import json
from collections import defaultdict

from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Exists, OuterRef
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import JSONParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from congregacion.avisos import destino_aviso
from congregacion.models import Persona
from predicacion.models import AvisoSalida, Salida
from reuniones.models import Asignacion, Reunion
from .instancia import actual
from .panel import bloquear_edicion


EVENTOS = {
    "asignacion": "Asignación", "cambio": "Cambio", "baja": "Baja de asignación",
    "cancelacion": "Cancelación", "retiro": "Retiro",
}
BAJAS = {"baja", "retiro", "cancelacion"}


def puede_avisar_reuniones(user):
    return user.is_active and user.has_perms((
        "reuniones.avisar_asignaciones", "reuniones.view_reunion", "reuniones.view_parte",
        "reuniones.view_asignacion", "reuniones.view_apoyo", "congregacion.view_persona",
    ))


def puede_avisar_salidas(user):
    return user.is_active and user.has_perms((
        "predicacion.avisar_salidas", "predicacion.view_salida", "congregacion.view_persona",
    ))


def con_marcas_salidas(salidas):
    return salidas.annotate(con_avisos=Exists(
        AvisoSalida.objects.filter(salida_id=OuterRef("pk"), anulado__isnull=True)
    ))


class Accion(serializers.Serializer):
    persona = serializers.IntegerField(min_value=1, max_value=2**63 - 1)
    accion = serializers.ChoiceField(choices=["abrir", "marcar", "deshacer"])
    version = serializers.RegexField(r"^[a-f0-9]{64}$")


def _firma(*datos):
    return salted_hmac(
        "cartelera.avisos.v1", json.dumps([actual().esquema, *datos], default=str),
        algorithm="sha256",
    ).hexdigest()


def _tareas_reunion(reunion):
    """Leer solo el programa publicado y agrupar por ficha, sin resolver nombres."""
    tareas = defaultdict(list)
    invitados = 0
    if reunion.estado == "publicado":
        puestos = Asignacion.objects.filter(parte__reunion=reunion).order_by(
            "parte__orden", "pk"
        ).values_list("persona_id", "rol", "parte__titulo", "parte__duracion_minutos", "orador_externo")
        for persona, rol, titulo, minutos, invitado in puestos:
            if persona is None:
                invitados += int(bool(invitado))
                continue
            actividad = rol
            if titulo and titulo.casefold() != rol.casefold():
                actividad += " · " + titulo
            if minutos:
                actividad += f" ({minutos} min)"
            tareas[persona].append(" ".join(actividad.split()))
        for apoyo in reunion.apoyos.order_by("funcion"):
            tareas[apoyo.persona_id].append("Apoyo · " + apoyo.get_funcion_display())
    return tareas, invitados


def _tareas_salida(salida):
    """Solo la función propia y datos públicos de la salida. Nunca los teléfonos internos."""
    tareas = defaultdict(list)
    if salida.estado == "publicado":
        detalles = []
        if salida.modalidad == "presencial" and salida.nombre_encuentro:
            detalles.append("Encuentro · " + " ".join(salida.nombre_encuentro.split()))
        codigos = list(salida.territorios.order_by("codigo").values_list("codigo", flat=True))
        if codigos:
            detalles.append(("Territorio · " if len(codigos) == 1 else "Territorios · ") + ", ".join(codigos))
        for persona, rol in ((salida.conductor_id, "Conductor"), (salida.auxiliar_id, "Auxiliar")):
            if persona:
                tareas[persona] = [f"{rol} · {salida.get_modalidad_display()}", *detalles]
    return tareas, 0


def _cuando(fecha, hora):
    return f"{fecha:%d/%m/%Y} a las {hora:%H:%M}"


def _aviso(programa, titulo, tareas, anterior):
    # La última marca vigente es la versión que conoce esa persona. Un cambio
    # ajeno o guardar de nuevo el mismo programa no genera otra notificación.
    if not tareas:
        evento = {"cancelado": "cancelacion", "borrador": "retiro"}.get(programa.estado, "baja")
        if anterior.evento in BAJAS:
            evento = anterior.evento
        fecha, hora = anterior.fecha, anterior.hora
        actividad = "la salida de predicación" if isinstance(programa, Salida) else "la reunión"
        texto = {
            "cancelacion": f"Se canceló {actividad}",
            "retiro": f"Se retiró {actividad} del programa",
            "baja": f"Quedó sin efecto tu participación en {actividad}",
        }[evento]
        mensaje = f"{texto} del {_cuando(fecha, hora)}. Ya no tenés que realizar esas asignaciones."
        return evento, fecha, hora, _firma(evento, fecha, hora), mensaje

    fecha, hora = programa.fecha, programa.hora
    huella = _firma("tareas", titulo, fecha, hora, tareas)
    evento = "asignacion"
    cuando = _cuando(fecha, hora)
    actividad = "la salida de predicación" if isinstance(programa, Salida) else titulo
    texto = f"Te paso tus asignaciones para {actividad} del {cuando}."
    if isinstance(programa, Salida):
        texto = f"Te paso tu asignación para {actividad} del {cuando}."
    if anterior and anterior.evento not in BAJAS:
        if anterior.huella == huella:
            evento = anterior.evento
        else:
            evento = "cambio"
            if (fecha, hora) != (anterior.fecha, anterior.hora):
                previo = _cuando(anterior.fecha, anterior.hora)
                texto = f"Cambió el horario de {actividad} del {previo}. Ahora es el {cuando}."
            else:
                texto = f"Hay cambios en {actividad} del {cuando}. Te paso los detalles."
    mensaje = texto + "\n\n" + "\n".join(f"• {t}" for t in tareas)
    return evento, fecha, hora, huella, mensaje + "\n\nSi no podés participar, avisame. ¡Gracias!"


def _bloqueo(persona, destino):
    if not persona.activo or persona.trasladada:
        return "Ficha inactiva o trasladada"
    if not persona.telefono and not persona.email:
        return "Sin medio de contacto"
    if not persona.canal_avisos:
        return "Sin autorización para avisos"
    if not destino:
        return "Revisá el contacto y la autorización en Personas"
    return ""


def _preparar(programa, user, objetivo=None):
    if isinstance(programa, Salida):
        tareas, invitados = _tareas_salida(programa)
        titulo = "Salida de predicación"
    else:
        tareas, invitados = _tareas_reunion(programa)
        titulo = programa.get_tipo_display()
    marcas = programa.avisos.order_by("persona_id", "-pk")
    if objetivo:
        marcas = marcas.filter(persona_id=objetivo)
    anteriores, ultimas = {}, {}
    for marca in marcas:
        ultimas.setdefault(marca.persona_id, marca.pk)
        if marca.anulado is None:
            anteriores.setdefault(marca.persona_id, marca)

    personas = Persona.objects.filter(pk__in=set(tareas) | set(anteriores)).order_by("nombre", "pk")
    if objetivo:
        personas = personas.filter(pk=objetivo).select_for_update()
    filas = []
    for persona in personas:
        pk = persona.pk
        anterior = anteriores.get(pk)
        evento, fecha, hora, huella, texto = _aviso(programa, titulo, tareas.get(pk), anterior)
        destino = destino_aviso(persona)
        bloqueo = _bloqueo(persona, destino)
        avisado = bool(anterior and anterior.huella == huella)
        version = _firma(
            user.pk, programa._meta.label_lower, programa.pk, programa.estado, pk, persona.nombre, persona.canal_avisos,
            destino, bloqueo, huella, evento, ultimas.get(pk), anterior.pk if anterior else None,
        )
        fila = {
            "persona": pk, "nombre": persona.nombre, "evento": EVENTOS[evento],
            "canal": "" if bloqueo else persona.canal_avisos, "motivo": bloqueo,
            "mensaje": "" if bloqueo else f"Hola, {persona.nombre}. {texto}",
            "avisado": avisado, "version": version,
        }
        # El contacto solo se entrega en la comprobación individual previa a abrir el canal.
        if objetivo:
            return fila, destino, anterior, dict(evento=evento, fecha=fecha, hora=hora, huella=huella)
        filas.append(fila)
    if objetivo:
        return None
    return {
        "fecha": programa.fecha, "hora": programa.hora.strftime("%H:%M"), "tipo": titulo,
        "estado": programa.estado, "avisos": filas, "sin_ficha": invitados,
    }


@never_cache
@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser])
def avisos_reunion(request, pk):
    return _gestionar(request, pk, Reunion, puede_avisar_reuniones)


@never_cache
@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser])
def avisos_salida(request, pk):
    return _gestionar(request, pk, Salida, puede_avisar_salidas)


def _gestionar(request, pk, modelo, puede_avisar):
    if not puede_avisar(request.user):
        raise PermissionDenied()
    if pk > 2**63 - 1:
        raise serializers.ValidationError("Número de programa inválido.")
    if request.method == "GET":
        return Response(_preparar(get_object_or_404(modelo, pk=pk), request.user))

    entrada = Accion(data=request.data)
    entrada.is_valid(raise_exception=True)
    datos = entrada.validated_data
    accion = datos["accion"]
    with transaction.atomic():
        bloquear_edicion(modelo)
        # El rol o el programa pueden haber cambiado durante la revisión.
        user = get_user_model().objects.filter(pk=request.user.pk).first()
        if not user or not puede_avisar(user):
            raise PermissionDenied()
        programa = get_object_or_404(modelo.objects.select_for_update(), pk=pk)
        actual = _preparar(programa, user, datos["persona"])
        if not actual or not constant_time_compare(datos["version"], actual[0]["version"]):
            return Response({"detail": "El programa, el contacto o el aviso cambió. Revisá la lista."}, status=409)
        fila, destino, anterior, marca = actual
        if fila["motivo"] or fila["avisado"] != (accion == "deshacer"):
            return Response({"detail": "Esta acción ya no está disponible."}, status=409)
        if accion == "abrir":
            return Response({"canal": fila["canal"], "destino": destino, "mensaje": fila["mensaje"]})
        if accion == "deshacer":
            anterior.anulado, anterior.anulado_por = timezone.now(), user
            anterior.save(update_fields=["anulado", "anulado_por"])
        else:
            programa.avisos.create(persona_id=datos["persona"], usuario=user, canal=fila["canal"], **marca)
        return Response(_preparar(programa, user))
