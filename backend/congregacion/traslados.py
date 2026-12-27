"""Cada cambio requiere la solicitud de origen y la aceptación en destino."""
from uuid import UUID

from django.conf import settings
from django.contrib import admin, messages
from django.contrib.auth import get_user_model
from django.core.exceptions import PermissionDenied, ValidationError
from django.db import transaction
from django.db.models import Q
from django.http import Http404
from django.shortcuts import redirect, render
from django.utils import timezone
from django.views.decorators.http import require_http_methods

from config.instancia import actual
from config.panel import bloquear_edicion
from config.sedes import en_sede
from .models import Persona, Traslado


def sedes_operativas():
    return {s.esquema: s.perfil["nombre"] for s in settings.CARTELERA_SEDES.values() if not s.prueba}


def habilitado(usuario):
    operativas = sedes_operativas()
    return (len(operativas) > 1 and actual().esquema in operativas
            and usuario.is_active and usuario.is_staff and usuario.is_superuser)


def comprobar_salida(persona):
    if (persona.grupos_supervisados.filter(activo=True).exists()
            or persona.grupos_auxiliados.filter(activo=True).exists()
            or persona.responsabilidades.filter(activo=True).exists()):
        raise ValidationError("Primero reasigna los cargos de grupo y las responsabilidades vigentes.")
    if persona.usuario_id:
        cuenta = get_user_model().objects.select_for_update().get(pk=persona.usuario_id)
        if cuenta.is_staff or cuenta.is_superuser:
            raise ValidationError("Revisa primero la cuenta administrativa vinculada en origen.")
        return cuenta


def solicitar(datos, origen, actor):
    destino = datos.get("destino")
    if destino not in sedes_operativas().keys() - {origen}:
        raise ValidationError("Elige otra congregación.")
    try:
        identidad = UUID(datos.get("persona", ""))
        persona = Persona.objects.select_for_update().get(identidad=identidad, activo=True, procedencia=None)
    except (ValueError, Persona.DoesNotExist):
        raise ValidationError("Selecciona una ficha activa de tu congregación.") from None
    comprobar_salida(persona)
    with en_sede("public"):
        if Traslado.objects.filter(identidad=identidad, estado="pendiente").exists():
            raise ValidationError("Esta persona ya tiene una solicitud pendiente.")
        Traslado.objects.create(
            identidad=identidad, nombre=persona.nombre, cuenta_origen=persona.usuario_id,
            origen=origen, destino=destino, solicitado_por=actor,
        )


def trasladar(solicitud):
    with en_sede(solicitud.origen):
        ficha = Persona.objects.select_for_update().filter(
            identidad=solicitud.identidad, activo=True, nombre=solicitud.nombre, procedencia=None,
            usuario_id=solicitud.cuenta_origen,
        ).first()
        if not ficha:
            raise ValidationError("La ficha de origen cambió. Rechaza la solicitud y pide una nueva.")
        cuenta = comprobar_salida(ficha)
        if cuenta:
            cuenta.is_active = False
            cuenta.save(update_fields=["is_active"])
        ficha.integrante_set.filter(activo=True).update(activo=False)
        ficha.precursor_set.filter(activo=True).update(activo=False)
        ficha.listahabilitados_set.clear()
        ficha.usuario = None
        ficha.activo = False
        ficha.trasladada = True
        ficha.save(update_fields=["usuario", "activo", "trasladada"])

    with en_sede(solicitud.destino):
        fichas = Persona.objects.select_for_update()
        previa = fichas.filter(identidad=solicitud.identidad).first()
        if (previa and not previa.trasladada) or fichas.exclude(
                identidad=solicitud.identidad).filter(nombre__iexact=solicitud.nombre).exists():
            raise ValidationError("Hay una posible coincidencia en destino. Revisa las fichas antes de aceptar.")
        if previa:
            # Regreso: se conservan la clave local, el historial y los datos
            # privados propios. No reactivar nombramientos ni cuentas previas.
            previa.activo, previa.trasladada = True, False
            previa.nombre, previa.nombramiento = solicitud.nombre, ""
            previa.save(update_fields=["activo", "trasladada", "nombre", "nombramiento"])
        else:
            Persona.objects.create(identidad=solicitud.identidad, nombre=solicitud.nombre)


@transaction.atomic
def decidir(usuario, datos):
    if not habilitado(usuario):
        raise PermissionDenied
    bloquear_edicion(Persona)
    if not get_user_model().objects.select_for_update().filter(
            pk=usuario.pk, is_active=True, is_superuser=True, is_staff=True).exists():
        raise PermissionDenied
    local = actual().esquema
    accion = datos.get("accion")
    if datos.get("confirmar") != "si":
        raise ValidationError("Confirma la decisión antes de continuar.")
    if accion == "solicitar":
        solicitar(datos, local, usuario.pk)
        return "Solicitud enviada. La ficha sigue activa aquí hasta que la acepten."
    estados = {"aceptar": "aceptado", "rechazar": "rechazado", "cancelar": "cancelado"}
    if accion not in estados:
        raise ValidationError("Acción desconocida.")
    lado = {"origen": local} if accion == "cancelar" else {"destino": local}
    with en_sede("public"):
        try:
            solicitud = Traslado.objects.select_for_update().get(
                pk=UUID(datos.get("id", "")), estado="pendiente", **lado,
            )
        except (ValueError, Traslado.DoesNotExist):
            raise ValidationError("La solicitud no está pendiente en esta congregación.") from None
        if accion == "aceptar":
            if solicitud.origen not in sedes_operativas():
                raise ValidationError("La congregación de origen no está operativa.")
            trasladar(solicitud)
        solicitud.estado = estados[accion]
        solicitud.resuelto_por = usuario.pk
        solicitud.resuelto = timezone.now()
        solicitud.save(update_fields=["estado", "resuelto_por", "resuelto"])
    return "Traslado " + solicitud.estado + "."


@require_http_methods(["GET", "POST"])
def gestionar(request):
    if not settings.CARTELERA_SEDES:
        raise Http404
    if not habilitado(request.user):
        raise PermissionDenied
    if request.method == "POST":
        try:
            messages.success(request, decidir(request.user, request.POST))
        except ValidationError as error:
            messages.error(request, " ".join(error.messages))
        return redirect("traslados")

    local = actual().esquema
    nombres = sedes_operativas()
    with en_sede("public"):
        locales = Traslado.objects.filter(Q(origen=local) | Q(destino=local)).order_by("-solicitado")
        pendientes = list(locales.filter(estado="pendiente"))
        recientes = list(locales.exclude(estado="pendiente").order_by("-resuelto")[:20])
    for fila in pendientes + recientes:
        fila.entrante = fila.destino == local
        otra = fila.origen if fila.entrante else fila.destino
        fila.otra = nombres.get(otra, "Congregación fuera de servicio")
    return render(request, "admin/traslados.html", {
        **admin.site.each_context(request), "title": "Traslados de personas",
        "pendientes": pendientes, "recientes": recientes,
        "personas": Persona.objects.filter(activo=True, procedencia=None).only("id", "nombre", "identidad"),
        "destinos": [(k, v) for k, v in nombres.items() if k != local],
    })
