"""Resumen de trabajo para Administración. No descarga agendas ni prepara mensajes."""

from datetime import timedelta

from django.db.models import Count, Q, Prefetch
from django.utils import timezone
from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAdminUser
from rest_framework.response import Response

from congregacion.models import Persona
from organizacion.models import Agasajo, Anuncio, Limpieza
from predicacion.models import Salida, SeguimientoExhibidor, TurnoExhibidor
from reuniones.models import Asignacion, Reunion
from .avisos_asignaciones import puede_avisar_reuniones, puede_avisar_salidas, recuento_avisos
from .participaciones import recuento_respuestas
from .permisos import acciones_panel, permisos_participaciones
from .publicacion import puede_publicar


def _fila(tarea, obj, titulo, fecha, hora=None, *, editable=True, vacantes=0, sin_clasificar=0,
          avisos=0, revisar=0, reemplazos=0, por_confirmar=0, **extra):
    return {
        "tarea": tarea, "id": obj.pk, "titulo": titulo, "fecha": fecha,
        "hora": hora.strftime("%H:%M") if hora else "", "estado": obj.estado,
        "editable": editable, "borrador": editable and obj.estado == "borrador",
        "vacantes": vacantes, "sin_clasificar": sin_clasificar,
        "avisos": avisos, "revisar": revisar, "reemplazos": reemplazos, "por_confirmar": por_confirmar, **extra,
    }


def _vacantes_reuniones(ids):
    # Los puestos importados de la Guía pueden venir sin clasificar. Distinguirlos
    # de los obligatorios, sin pedir que se cubran los explícitamente opcionales.
    puestos = Asignacion.objects.filter(
        Q(orador_externo="") | Q(orador_externo__isnull=True), parte__reunion_id__in=ids, persona__isnull=True
    ).exclude(requerido=False).values("parte__reunion_id").annotate(
        vacantes=Count("pk"), sin_clasificar=Count("pk", filter=Q(requerido__isnull=True))
    )
    return {p["parte__reunion_id"]: (p["vacantes"], p["sin_clasificar"]) for p in puestos}


def _programas(user, tarea, periodo, editar, avisar, seguimiento, ahora):
    if not (editar or avisar or seguimiento):
        return
    reuniones = tarea == "reuniones"
    modelo = Reunion if reuniones else Salida
    publicar = editar and puede_publicar(user, modelo)
    consulta = modelo.objects.filter(fecha__range=periodo)
    if not avisar:
        consulta = consulta.exclude(estado="cancelado") if publicar or seguimiento else consulta.filter(estado="borrador")
    if reuniones:
        consulta = consulta.only("fecha", "hora", "estado", "titulo", "tipo")
    else:
        consulta = consulta.select_related("lugar").only(
            "fecha", "hora", "estado", "modalidad", "encuentro", "lugar__nombre", "lugar__direccion",
            "conductor_id", "auxiliar_id"
        )
    programas = list(consulta)
    cuentas = recuento_avisos(programas) if avisar else {}
    respuestas = recuento_respuestas(programas, ahora) if seguimiento else {}
    puestos = _vacantes_reuniones([
        r.pk for r in programas if r.estado == "borrador" or (publicar and r.estado == "publicado")
    ]) if reuniones and editar else {}
    for p in programas:
        editable = (editar and p.estado == "borrador") or (publicar and p.estado == "publicado")
        cantidad, revisar = cuentas.get(p.pk, (0, 0))
        reemplazos, por_confirmar = respuestas.get(p.pk, (0, 0))
        vacantes, sin_clasificar = puestos.get(p.pk, (0, 0))
        if not reuniones and editable:
            vacantes = int(not p.conductor_id)
        if not (reemplazos or por_confirmar or cantidad or revisar or vacantes or (editable and p.estado == "borrador")):
            continue
        # Una baja pendiente no habilita ver el contenido que se está preparando.
        titulo = ""
        if editable or p.estado == "publicado":
            if reuniones:
                titulo = p.titulo
            else:
                titulo = (p.nombre_encuentro if p.modalidad == "presencial" else "") or p.get_modalidad_display()
        yield _fila(
            tarea, p, titulo, p.fecha, p.hora, editable=editable, vacantes=vacantes,
            sin_clasificar=sin_clasificar, avisos=cantidad, revisar=revisar,
            reemplazos=reemplazos, por_confirmar=por_confirmar,
            **({"tipo": p.tipo} if reuniones else {}),
        )


def _turnos(periodo, publicar, seguimiento, ahora):
    estados = ["borrador", "publicado"] if publicar or seguimiento else ["borrador"]
    cambios = SeguimientoExhibidor.objects.select_related("sustituto").only(
        "turno_id", "persona_id", "ausente", "avisado", "avisado_lluvia", "sustituto__id"
    )
    turnos = list(TurnoExhibidor.objects.filter(fecha__range=periodo, estado__in=estados).select_related(
        "lugar"
    ).prefetch_related(Prefetch("participantes", queryset=Persona.objects.only("pk")),
                       Prefetch("seguimientos", queryset=cambios)))
    respuestas = recuento_respuestas(turnos, ahora) if seguimiento else {}
    for t in turnos:
        reemplazos, por_confirmar = respuestas.get(t.pk, (0, 0))
        if t.estado == "publicado" and not publicar:
            if reemplazos or por_confirmar:
                yield _fila("exhibidores", t, t.lugar.nombre, t.fecha, t.inicio, editable=False,
                            reemplazos=reemplazos, por_confirmar=por_confirmar)
            continue
        # Mismo cupo por turno que en Administración. Al sustituir a un titular
        # se conserva su puesto y se usa el seguimiento del sustituto.
        por_persona = {s.persona_id: s for s in t.seguimientos.all()} if t.estado == "publicado" else {}
        cubiertos = recordatorios = lluvia = 0
        for persona in t.participantes.all():
            cambio = por_persona.get(persona.pk)
            if cambio and cambio.ausente and not cambio.sustituto_id:
                continue
            cubiertos += 1
            if t.estado == "publicado":
                recordatorios += int(not cambio or not cambio.avisado)
                lluvia += int(t.lluvia and (not cambio or not cambio.avisado_lluvia))
        libres = max(0, t.cupo - cubiertos)
        if reemplazos or por_confirmar or libres or recordatorios or lluvia or t.estado == "borrador":
            yield _fila("exhibidores", t, t.lugar.nombre, t.fecha, t.inicio,
                        reemplazos=reemplazos, por_confirmar=por_confirmar,
                        vacantes=libres, avisos=recordatorios + lluvia, lluvia=lluvia)


def _otros(edicion, desde, hasta):
    if edicion["limpieza"]:
        for obj in Limpieza.objects.filter(estado="borrador", inicio__lte=hasta, fin__gte=desde).select_related("grupo"):
            yield _fila("limpieza", obj, obj.grupo.nombre, obj.inicio)
    if edicion["agasajo"]:
        for obj in Agasajo.objects.filter(estado="borrador", fecha__range=(desde, hasta)).select_related("grupo"):
            yield _fila("agasajo", obj, obj.grupo.nombre, obj.fecha)
    if edicion["anuncios"]:
        anuncios = Anuncio.objects.filter(estado="borrador", fecha__lte=hasta).filter(
            Q(visible_hasta__isnull=True) | Q(visible_hasta__gte=desde)
        ).only("fecha", "titulo", "estado")
        for obj in anuncios:
            yield _fila("anuncios", obj, obj.titulo, obj.fecha)


@never_cache
@api_view(["GET"])
@permission_classes([IsAdminUser])
def pendientes(request):
    dias = request.query_params.get("dias", "30")
    if dias not in ("7", "30", "90"):
        raise ValidationError("Elegí un período de 7, 30 o 90 días.")
    ahora = timezone.localtime().replace(tzinfo=None)
    desde = ahora.date()
    hasta = desde + timedelta(days=int(dias) - 1)
    user = request.user
    edicion, _ = acciones_panel(user)
    if not user.has_perm("congregacion.view_grupo"):
        edicion["limpieza"] = edicion["agasajo"] = False
    reuniones = puede_avisar_reuniones(user)
    salidas = puede_avisar_salidas(user)
    turnos = edicion["exhibidores"] and puede_publicar(user, TurnoExhibidor)
    seguimiento = permisos_participaciones(user, edicion)
    periodo = (desde, hasta)
    filas = [
        *_programas(user, "reuniones", periodo, edicion["reuniones"], reuniones, seguimiento["reuniones"], ahora),
        *_programas(user, "salidas", periodo, edicion["salidas"], salidas, seguimiento["salidas"], ahora),
        *_otros(edicion, desde, hasta),
    ]
    if edicion["exhibidores"]:
        filas.extend(_turnos(periodo, turnos, seguimiento["exhibidores"], ahora))
    filas.sort(key=lambda f: (f["fecha"], f["hora"], f["tarea"], f["id"]))
    puestos = any(edicion[k] for k in ("reuniones", "salidas", "exhibidores"))
    return Response({
        "desde": desde, "hasta": hasta, "filas": filas,
        "categorias": {
            "reemplazos": any(seguimiento.values()), "por_confirmar": any(seguimiento.values()),
            "borrador": puestos or any(edicion[k] for k in ("limpieza", "agasajo", "anuncios")),
            "vacantes": puestos, "avisos": reuniones or salidas or turnos, "revisar": reuniones or salidas,
        },
    })
