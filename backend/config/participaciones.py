"""Respuestas privadas de la ficha vinculada. No cambian el programa ni la asistencia."""

from dataclasses import dataclass
from datetime import datetime, timedelta
import json

from django.db import transaction
from django.db.models import Prefetch, Q, prefetch_related_objects
from django.shortcuts import get_object_or_404
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.exceptions import NotFound, PermissionDenied
from rest_framework.parsers import JSONParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from congregacion.models import Persona, RespuestaParticipacion
from predicacion.models import Salida, Territorio, TurnoExhibidor
from reuniones.models import Apoyo, Asignacion, Reunion
from .editor_reuniones import Estricto
from .instancia import actual
from .panel import bloquear_edicion


TIPOS = ("asignacion", "apoyo", "salida", "exhibidor")


def _firma(*valores):
    sede = actual()
    return salted_hmac(
        "cartelera.participacion.v1",
        json.dumps([sede.esquema, sede.prueba, *valores], default=str),
        algorithm="sha256",
    ).hexdigest()


@dataclass(frozen=True)
class Tarea:
    tipo: str
    id: int
    programa: Reunion | Salida | TurnoExhibidor
    persona: int | None
    rol: str
    detalles: tuple
    invitado: str = ""

    @property
    def hora(self):
        return self.programa.inicio if self.tipo == "exhibidor" else self.programa.hora

    def huella(self, ficha):
        # Solo los cambios de esta tarea invalidan la respuesta. Ni contactos,
        # ni notas privadas, ni cambios de otros participantes afectan la decisión.
        return _firma(
            ficha.identidad, ficha.usuario_id, self.tipo, self.id, self.programa.pk,
            self.programa.fecha, self.hora, self.rol, self.detalles,
        )


def tareas(obj):
    if isinstance(obj, Asignacion):
        if obj.persona_id or obj.orador_externo:
            parte = obj.parte
            rol = obj.rol
            if parte.titulo and parte.titulo.casefold() != rol.casefold():
                rol += " · " + parte.titulo
            yield Tarea("asignacion", obj.pk, parte.reunion, obj.persona_id, rol,
                        (parte.reunion.tipo, parte.pk, parte.tipo_actividad, parte.duracion_minutos, parte.texto),
                        obj.orador_externo or "")
    elif isinstance(obj, Apoyo):
        yield Tarea("apoyo", obj.pk, obj.reunion, obj.persona_id, obj.get_funcion_display(),
                    (obj.reunion.tipo, obj.funcion))
    elif isinstance(obj, Salida):
        punto = (obj.lugar_id, obj.nombre_encuentro, obj.lugar.direccion if obj.lugar else "") \
            if obj.modalidad == "presencial" else None
        detalles = (obj.modalidad, punto, sorted(t.codigo for t in obj.territorios.all()))
        for persona, rol in ((obj.conductor_id, "Conductor"), (obj.auxiliar_id, "Auxiliar")):
            if persona:
                yield Tarea("salida", obj.pk, obj, persona, rol, detalles)
    elif isinstance(obj, TurnoExhibidor):
        detalles = (obj.fin, obj.lugar_id, obj.lugar.nombre, obj.lugar.direccion, obj.especial)
        for persona in obj.previstos():
            yield Tarea("exhibidor", obj.pk, obj, persona.pk, "Participante", detalles)


def _respuestas(lista):
    # Una consulta para toda la ficha o el programa, incluso si hay varios puestos por persona.
    ids = {tipo: set() for tipo in TIPOS}
    personas = set()
    for tarea in lista:
        if tarea.persona:
            ids[tarea.tipo].add(tarea.id)
            personas.add(tarea.persona)
    if not personas:
        return {}
    filtro = Q()
    for tipo, claves in ids.items():
        if claves:
            filtro |= Q(**{tipo + "_id__in": claves})
    resultado = {}
    for r in RespuestaParticipacion.objects.filter(filtro, persona_id__in=personas):
        for tipo in TIPOS:
            ident = getattr(r, tipo + "_id")
            if ident:
                resultado[tipo, ident, r.persona_id] = r
                break
    return resultado


def _estado(huella, respuesta):
    return respuesta.estado if respuesta and respuesta.huella == huella else "pendiente"


def _personal(tarea, persona, respuesta):
    huella = tarea.huella(persona)
    return {
        "tipo": tarea.tipo, "id": tarea.id, "rol": tarea.rol,
        "estado": _estado(huella, respuesta),
        "puede_responder": datetime.combine(tarea.programa.fecha, tarea.hora) > timezone.localtime().replace(tzinfo=None),
        "version": _firma(huella, respuesta.actualizada if respuesta else None),
    }


def completar_ficha(persona, datos, fuentes):
    """Agregar los controles solo a Mi ficha. No modificar los serializadores públicos."""
    filas = []
    for campo, objetos in fuentes.items():
        for fila, obj in zip(datos[campo], objetos, strict=True):
            if fila["estado"] != "publicado":
                continue
            tarea = next((t for t in tareas(obj) if t.persona == persona.pk), None)
            if tarea:
                filas.append((fila, tarea))
    respuestas = _respuestas(t for _, t in filas)
    for fila, t in filas:
        fila["participacion"] = _personal(t, persona, respuestas.get((t.tipo, t.id, persona.pk)))


class Decision(Estricto):
    tipo = serializers.ChoiceField(choices=TIPOS)
    id = serializers.IntegerField(min_value=1, max_value=2**63 - 1)
    respuesta = serializers.ChoiceField(choices=["confirmado", "rechazado"])
    version = serializers.RegexField(r"^[0-9a-f]{64}$")


def _propia(tipo, pk, persona):
    if tipo == "asignacion":
        consulta = Asignacion.objects.select_related("parte__reunion").filter(
            persona=persona, parte__reunion__estado="publicado",
        )
    elif tipo == "apoyo":
        consulta = Apoyo.objects.select_related("reunion").filter(persona=persona, reunion__estado="publicado")
    elif tipo == "salida":
        consulta = Salida.objects.select_related("lugar").filter(
            Q(conductor=persona) | Q(auxiliar=persona), estado="publicado",
        )
    else:
        consulta = TurnoExhibidor.objects.select_related("lugar").prefetch_related(
            "participantes", "seguimientos__sustituto",
        ).filter(estado="publicado")
    obj = get_object_or_404(consulta, pk=pk)
    for tarea in tareas(obj):
        if tarea.persona == persona.pk:
            return tarea
    raise NotFound()


@never_cache
@api_view(["POST"])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser])
@transaction.atomic
def responder(request):
    entrada = Decision(data=request.data)
    entrada.is_valid(raise_exception=True)
    datos = entrada.validated_data
    # Mismo orden de bloqueo que ediciones de programas, sustituciones y vínculos.
    bloquear_edicion(Persona)
    ficha = get_object_or_404(
        Persona.objects.select_for_update(of=("self",)), usuario=request.user, usuario__is_active=True,
        activo=True, trasladada=False,
    )
    tarea = _propia(datos["tipo"], datos["id"], ficha)
    clave = {"persona": ficha, tarea.tipo + "_id": tarea.id}
    anterior = RespuestaParticipacion.objects.select_for_update().filter(**clave).first()
    vigente = _personal(tarea, ficha, anterior)
    if not vigente["puede_responder"]:
        return Response({"detail": "La actividad ya comenzó. Actualizá tu ficha."}, status=409)
    if not constant_time_compare(datos["version"], vigente["version"]):
        return Response({"detail": "La asignación o tu respuesta cambió. Actualizá tu ficha."}, status=409)
    respuesta = anterior or RespuestaParticipacion(**clave)
    if datos["respuesta"] != vigente["estado"]:
        respuesta.estado = datos["respuesta"]
        respuesta.huella = tarea.huella(ficha)
        respuesta.save()
    return Response({"participacion": _personal(tarea, ficha, respuesta)})


def _estados_programa(lista, *, nombres=False):
    """El resumen y el detalle deben interpretar igual las sustituciones y respuestas desactualizadas."""
    respuestas = _respuestas(lista)
    campos = ["identidad", "activo", "trasladada", "usuario__is_active"]
    if nombres:
        campos.append("nombre")
    personas = Persona.objects.select_related("usuario").only(*campos).in_bulk(
        {t.persona for t in lista if t.persona}
    )
    for tarea in lista:
        ficha = personas.get(tarea.persona)
        estado = "sin_cuenta"
        if ficha and ficha.activo and not ficha.trasladada and ficha.usuario_id and ficha.usuario.is_active:
            respuesta = respuestas.get((tarea.tipo, tarea.id, ficha.pk))
            estado = _estado(tarea.huella(ficha), respuesta) if respuesta else "pendiente"
        yield tarea, ficha, estado


def recuento_respuestas(programas, ahora):
    """Solo puestos futuros de una misma área autorizada, sin consultas por cada programa."""
    inicios = {
        p.pk: datetime.combine(p.fecha, p.inicio if isinstance(p, TurnoExhibidor) else p.hora)
        for p in programas if p.estado == "publicado"
    }
    futuros = [p for p in programas if p.pk in inicios and inicios[p.pk] > ahora]
    if not futuros:
        return {}
    if isinstance(futuros[0], Reunion):
        puestos = Asignacion.objects.filter(parte__reunion__in=futuros, persona__isnull=False).select_related(
            "parte__reunion"
        ).only("persona_id", "rol", "orador_externo", "parte__titulo", "parte__tipo_actividad", "parte__duracion_minutos",
               "parte__texto", "parte__reunion__tipo", "parte__reunion__fecha", "parte__reunion__hora")
        apoyos = Apoyo.objects.filter(reunion__in=futuros).select_related("reunion").only(
            "persona_id", "funcion", "reunion__tipo", "reunion__fecha", "reunion__hora"
        )
        objetos = [*puestos, *apoyos]
    else:
        if isinstance(futuros[0], Salida):
            prefetch_related_objects(futuros, Prefetch("territorios", queryset=Territorio.objects.only("codigo")))
        objetos = futuros
    lista = [t for obj in objetos for t in tareas(obj)]
    limite = ahora + timedelta(hours=48)
    cuentas = {}
    for tarea, _, estado in _estados_programa(lista):
        pk = tarea.programa.pk
        reemplazos, pendientes = cuentas.get(pk, (0, 0))
        if estado == "rechazado":
            cuentas[pk] = (reemplazos + 1, pendientes)
        elif estado == "pendiente" and inicios[pk] <= limite:
            cuentas[pk] = (reemplazos, pendientes + 1)
    return cuentas


def _programa(seccion, pk):
    if seccion == "reuniones":
        programa = get_object_or_404(Reunion, pk=pk, estado="publicado")
        puestos = Asignacion.objects.filter(parte__reunion=programa).select_related("parte__reunion").order_by(
            "parte__orden", "pk",
        )
        return programa.titulo or programa.get_tipo_display(), programa, [*puestos, *programa.apoyos.all()]
    if seccion == "salidas":
        programa = get_object_or_404(Salida.objects.select_related("lugar"), pk=pk, estado="publicado")
        return "Salida de predicación", programa, [programa]
    programa = get_object_or_404(
        TurnoExhibidor.objects.select_related("lugar").prefetch_related("participantes", "seguimientos__sustituto"),
        pk=pk, estado="publicado",
    )
    return "Exhibidores · " + programa.lugar.nombre, programa, [programa]


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def consultar(request, seccion, pk):
    from .permisos import permisos_participaciones

    if not permisos_participaciones(request.user).get(seccion):
        raise PermissionDenied()
    if pk > 2**63 - 1:
        raise NotFound()
    titulo, programa, objetos = _programa(seccion, pk)
    lista = [t for obj in objetos for t in tareas(obj)]
    filas = [
        {"nombre": ficha.nombre if ficha else tarea.invitado, "rol": tarea.rol, "estado": estado}
        for tarea, ficha, estado in _estados_programa(lista, nombres=True)
    ]
    hora = programa.inicio if seccion == "exhibidores" else programa.hora
    return Response({"titulo": titulo, "fecha": programa.fecha, "hora": hora.strftime("%H:%M"), "respuestas": filas})
