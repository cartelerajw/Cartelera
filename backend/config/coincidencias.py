"""Avisos de horario para reuniones y salidas. Las consultas nunca guardan cambios."""

from collections import defaultdict
from dataclasses import dataclass
from datetime import datetime, timedelta
from itertools import chain
from operator import itemgetter

from django.db.models import Count, Prefetch, Q, Sum
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import JSONParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from congregacion.models import Persona
from predicacion.models import Salida, SeguimientoExhibidor, TurnoExhibidor
from reuniones.models import Apoyo, Asignacion, Reunion
from . import editor_predicacion
from .editor_reuniones import Estricto, acceso
from .historial_asignaciones import editor
from .panel import catalogos_exhibidores, permitido


MAX_ID = 2**63 - 1
MAX_DIAS = 31


class Consulta(Estricto):
    fecha = serializers.DateField(input_formats=["%Y-%m-%d"])
    hora = serializers.TimeField(input_formats=["%H:%M", "%H:%M:%S"])
    duracion_minutos = serializers.IntegerField(
        min_value=1, max_value=MAX_DIAS * 1440, allow_null=True
    )
    personas = serializers.ListField(
        child=serializers.IntegerField(min_value=1, max_value=MAX_ID), max_length=200
    )
    reunion = serializers.IntegerField(min_value=1, max_value=MAX_ID, allow_null=True)

    def validate_fecha(self, fecha):
        if fecha.year in (1, 9999):
            raise ValidationError("La fecha está fuera del intervalo admitido.")
        return fecha


class FilaSalida(Estricto):
    id = serializers.IntegerField(min_value=1, max_value=MAX_ID, allow_null=True, default=None)
    fecha = serializers.DateField(input_formats=["%Y-%m-%d"], allow_null=True)
    hora = serializers.TimeField(input_formats=["%H:%M", "%H:%M:%S"], allow_null=True)
    conductor = serializers.IntegerField(min_value=1, max_value=MAX_ID, allow_null=True)
    auxiliar = serializers.IntegerField(min_value=1, max_value=MAX_ID, allow_null=True)

    def to_internal_value(self, data):
        # Una fila en preparación puede tener controles de fecha y hora vacíos.
        if isinstance(data, dict):
            data = data.copy()
            for campo in ("fecha", "hora"):
                if data.get(campo) == "":
                    data[campo] = None
        return super().to_internal_value(data)


class ConsultaSalidas(Estricto):
    desde = serializers.CharField(max_length=10)
    hasta = serializers.CharField(max_length=10)
    filas = FilaSalida(many=True, max_length=200)

    def validate(self, data):
        desde, hasta = editor_predicacion.fechas(data)
        if desde.year == 1 or hasta.year == 9999:
            raise ValidationError("La fecha está fuera del intervalo admitido.")
        for fila in data["filas"]:
            if fila["fecha"] and not desde <= fila["fecha"] <= hasta:
                raise ValidationError("La salida queda fuera de la semana.")
        return {"periodo": (desde, hasta), "filas": data["filas"]}


@dataclass
class Horario:
    actividad: str
    estado: str
    inicio: datetime
    fin: datetime | None
    personas: set[int]
    incompleto: bool = False

    def coincide(self, inicio, fin):
        # Un horario sin duración solo acredita el instante de inicio.
        if inicio == self.inicio:
            return True
        if inicio < self.inicio:
            return fin is not None and self.inicio < fin
        return self.fin is not None and inicio < self.fin

    def avisos(self):
        for persona in self.personas:
            yield {
                "persona": persona,
                "actividad": self.actividad,
                "fecha": self.inicio.date().isoformat(),
                "inicio": self.inicio.strftime("%H:%M"),
                "fin": self.fin.strftime("%H:%M") if self.fin and not self.incompleto else None,
                "estado": self.estado,
            }


def otras_reuniones(user, personas, periodo, excluir=None):
    # Incluye programas que empezaron antes de medianoche. Los puestos y apoyos
    # se consultan aparte para no multiplicar los minutos al sumar las partes.
    desde, hasta = periodo
    borradores = editor(user, Reunion) and user.has_perms(
        ["reuniones.view_parte", "reuniones.view_asignacion", "reuniones.view_apoyo"]
    )
    reuniones = Reunion.objects.filter(
        estado__in=["publicado", "borrador"] if borradores else ["publicado"],
        fecha__range=(desde - timedelta(days=MAX_DIAS), hasta),
    ).exclude(pk=excluir)
    participantes = defaultdict(set)
    puestos = Asignacion.objects.filter(parte__reunion__in=reuniones, persona_id__in=personas)
    apoyos = Apoyo.objects.filter(reunion__in=reuniones, persona_id__in=personas)
    for pk, persona in puestos.values_list("parte__reunion_id", "persona_id"):
        participantes[pk].add(persona)
    for pk, persona in apoyos.values_list("reunion_id", "persona_id"):
        participantes[pk].add(persona)

    con_tiempo = ~Q(partes__tipo_actividad="informativa")
    programas = reuniones.filter(pk__in=participantes).only("fecha", "hora", "estado")
    for reunion in programas.annotate(
        minutos=Sum("partes__duracion_minutos", filter=con_tiempo),
        pendientes=Count("partes", filter=con_tiempo & Q(partes__duracion_minutos=None)),
    ):
        inicio = datetime.combine(reunion.fecha, reunion.hora)
        # Si faltan minutos, la suma es un mínimo útil para detectar el cruce,
        # pero no una hora final para mostrar.
        fin = inicio + timedelta(minutes=reunion.minutos) if reunion.minutos else None
        yield Horario(
            "Reunión", reunion.estado, inicio, fin, participantes[reunion.pk],
            incompleto=bool(reunion.pendientes),
        )


def otras_salidas(user, personas, periodo):
    # Los programas publicados ya muestran conductor, auxiliar y equipo previsto.
    estados = ["publicado", "borrador"] if editor(user, Salida) else ["publicado"]
    salidas = Salida.objects.filter(
        Q(conductor_id__in=personas) | Q(auxiliar_id__in=personas),
        estado__in=estados, fecha__range=periodo,
    ).only("fecha", "hora", "estado", "conductor_id", "auxiliar_id")
    for salida in salidas:
        inicio = datetime.combine(salida.fecha, salida.hora)
        equipo = personas & {salida.conductor_id, salida.auxiliar_id}
        yield Horario("Predicación", salida.estado, inicio, None, equipo)


def turnos_exhibidores(user, personas, periodo):
    borradores = editor(user, TurnoExhibidor) and catalogos_exhibidores(user)
    # previstos() solo necesita los identificadores y la sustitución vigente.
    cambios = SeguimientoExhibidor.objects.select_related("sustituto").only(
        "turno_id", "persona_id", "ausente", "sustituto__id"
    )
    turnos = TurnoExhibidor.objects.filter(
        estado__in=["publicado", "borrador"] if borradores else ["publicado"],
        fecha__range=periodo,
    ).only("fecha", "inicio", "fin", "estado").prefetch_related(
        Prefetch("participantes", queryset=Persona.objects.only("id").order_by()),
        Prefetch("seguimientos", queryset=cambios),
    )
    for turno in turnos:
        inicio = datetime.combine(turno.fecha, turno.inicio)
        fin = datetime.combine(turno.fecha, turno.fin)
        equipo = personas & {p.pk for p in turno.previstos()}
        yield Horario("Exhibidores", turno.estado, inicio, fin, equipo)


@never_cache
@api_view(["POST"])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser])
def consultar(request):
    acceso(request.user)
    if not editor(request.user, Reunion):
        raise PermissionDenied("Necesitas permiso para crear o editar reuniones.")
    consulta = Consulta(data=request.data)
    consulta.is_valid(raise_exception=True)
    datos = consulta.validated_data
    personas = set(datos["personas"])
    if not personas:
        return Response({"coincidencias": []})
    inicio = datetime.combine(datos["fecha"], datos["hora"])
    minutos = datos["duracion_minutos"]
    fin = inicio + timedelta(minutes=minutos) if minutos else None
    periodo = (inicio.date(), (fin or inicio).date())
    horarios = chain(
        otras_reuniones(request.user, personas, periodo, datos["reunion"]),
        otras_salidas(request.user, personas, periodo),
        turnos_exhibidores(request.user, personas, periodo),
    )
    resultados = [
        aviso for horario in horarios if horario.coincide(inicio, fin) for aviso in horario.avisos()
    ]
    resultados.sort(key=itemgetter("fecha", "inicio", "actividad", "persona"))
    return Response({"coincidencias": resultados})


def salidas_en_edicion(filas, periodo):
    # La hoja reemplaza al periodo completo, incluidas las altas y bajas aún
    # sin guardar. Del servidor solo necesitamos el estado de cada fila existente.
    ids = [fila["id"] for fila in filas if fila["id"] is not None]
    estados = dict(
        editor_predicacion.conjunto(*periodo).filter(pk__in=ids).values_list("pk", "estado")
    )
    if len(estados) != len(ids):
        raise ValidationError("Hay salidas repetidas o que ya no pertenecen al periodo.")
    for indice, fila in enumerate(filas):
        estado = estados.get(fila["id"], "borrador")
        equipo = {fila["conductor"], fila["auxiliar"]} - {None}
        if estado == "cancelado" or not equipo or fila["fecha"] is None or fila["hora"] is None:
            continue
        inicio = datetime.combine(fila["fecha"], fila["hora"])
        yield indice, Horario("Predicación", estado, inicio, None, equipo)


@never_cache
@api_view(["POST"])
@permission_classes([IsAuthenticated])
@parser_classes([JSONParser])
def consultar_salidas(request):
    editor_predicacion.acceso(request.user)
    if not permitido(request.user, Salida, "change"):
        raise PermissionDenied("Necesitas permiso para editar salidas.")
    consulta = ConsultaSalidas(data=request.data)
    consulta.is_valid(raise_exception=True)
    periodo = consulta.validated_data["periodo"]
    salidas = dict(salidas_en_edicion(consulta.validated_data["filas"], periodo))
    if not salidas:
        return Response({"coincidencias": []})

    por_persona = defaultdict(list)
    for indice, salida in salidas.items():
        for persona in salida.personas:
            por_persona[persona].append((indice, salida))
    personas = set(por_persona)
    horarios = chain(
        salidas.values(),
        otras_reuniones(request.user, personas, periodo),
        turnos_exhibidores(request.user, personas, periodo),
    )
    # El mismo aviso puede repetirse si hay varias salidas simultáneas.
    resultados = {}
    for horario in horarios:
        for aviso in horario.avisos():
            for indice, salida in por_persona[aviso["persona"]]:
                if salida is not horario and horario.coincide(salida.inicio, None):
                    resultados[indice, *aviso.values()] = {"fila": indice, **aviso}
    orden = itemgetter("fila", "fecha", "inicio", "actividad", "persona")
    return Response({"coincidencias": sorted(resultados.values(), key=orden)})
