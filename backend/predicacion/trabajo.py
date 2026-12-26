"""Trabajo efectivo por salida. Las asignaciones por sí solas no son trabajo."""
import csv
import json

from django.contrib.admin.models import ADDITION, CHANGE, LogEntry
from django.db import transaction
from django.http import HttpResponse
from django.utils import timezone
from django.utils.crypto import salted_hmac
from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .models import Campania, Salida, TrabajoTerritorial
from .privacidad import autorizado


def campanias_del_periodo(user, desde, hasta):
    if not user.has_perm("predicacion.view_campania"):
        return []
    return list(Campania.objects.filter(activo=True, inicio__lte=hasta, fin__gte=desde))


def nombres_campanias(campanias, fecha):
    return [str(c) for c in campanias if c.inicio <= fecha <= c.fin]


def puede_informar(user, salida):
    if not user or not user.is_authenticated or salida.estado != "publicado":
        return False
    ahora = timezone.localtime()
    return (salida.fecha, salida.hora) <= (ahora.date(), ahora.time()) and any(
        p and p.activo and p.usuario_id == user.pk
        for p in (salida.conductor, salida.auxiliar)
    )


def estado(salida, territorios, trabajos, user):
    filas = []
    for territorio in territorios:
        previo = trabajos.get(territorio.pk)
        filas.append({
            "id": territorio.pk,
            "codigo": territorio.codigo,
            "manzanas": [{"id": m.pk, "etiqueta": m.etiqueta} for m in territorio.manzanas.all() if m.activa],
            "terminado": previo.terminado if previo else False,
            "hechas": sorted(m.pk for m in previo.manzanas.all()) if previo else [],
            "notas": previo.notas if previo and autorizado(user) else "",
        })
    # Incluir también notas restringidas en el control de concurrencia sin exponerlas.
    datos = [salida.pk, salida.fecha.isoformat(), salida.hora.isoformat(),
             salida.conductor_id, salida.auxiliar_id, filas,
             sorted((t.pk, t.notas) for t in trabajos.values())]
    version = salted_hmac("trabajo.salida", json.dumps(datos), algorithm="sha256").hexdigest()
    return {"territorios": filas, "version": version}


@never_cache
@api_view(["GET", "PUT"])
@permission_classes([IsAuthenticated])
@transaction.atomic
def registrar(request, pk):
    consulta = Salida.objects.select_related("conductor", "auxiliar")
    if request.method == "PUT":
        consulta = consulta.select_for_update(of=("self",))
    salida = consulta.filter(pk=pk).first()
    if not salida or not puede_informar(request.user, salida):
        raise PermissionDenied("Solo el conductor o auxiliar asignado puede informar una salida publicada una vez iniciada.")
    territorios = list(salida.territorios.order_by("pk").prefetch_related("manzanas"))
    anteriores = salida.trabajos.prefetch_related("manzanas")
    if request.method == "PUT":
        anteriores = anteriores.select_for_update()
    trabajos = {t.territorio_id: t for t in anteriores}
    actual = estado(salida, territorios, trabajos, request.user)
    opciones = {t.pk: {m.pk for m in t.manzanas.all() if m.activa} for t in territorios}
    if any(t.fecha != salida.fecha or tid not in opciones or
           any(m.pk not in opciones[tid] for m in t.manzanas.all())
           for tid, t in trabajos.items()):
        return Response({"detail": "Cambió la fecha o la distribución de los territorios. Pedí al encargado que revise el historial."}, status=409)
    if request.method == "GET":
        return Response(actual)
    if request.headers.get("If-Match") != actual["version"]:
        return Response({"detail": "Otra persona modificó la salida o su registro. Volvé a abrirlo antes de guardar."}, status=409)
    filas = request.data.get("territorios") if isinstance(request.data, dict) else None
    if not isinstance(filas, list) or not filas or set(request.data) != {"territorios"}:
        raise ValidationError("Seleccioná los territorios o manzanas realizados.")
    vistos = set()
    for fila in filas:
        if not isinstance(fila, dict) or set(fila) - {"id", "terminado", "hechas", "nota"}:
            raise ValidationError("El registro contiene campos no permitidos.")
        tid, completo, hechas = fila.get("id"), fila.get("terminado"), fila.get("hechas")
        nota = fila.get("nota", "")
        if type(tid) is not int or tid not in opciones or tid in vistos:
            raise ValidationError("Cada territorio debe pertenecer a la salida y figurar una sola vez.")
        vistos.add(tid)
        if (type(completo) is not bool or not isinstance(hechas, list)
                or any(type(i) is not int or i not in opciones[tid] for i in hechas)
                or len(hechas) != len(set(hechas))):
            raise ValidationError("Revisá las manzanas seleccionadas para cada territorio.")
        if not isinstance(nota, str) or len(nota) > 2000:
            raise ValidationError("Cada nota admite hasta 2000 caracteres.")
        if not completo and not hechas:
            raise ValidationError("Marcá las manzanas realizadas o el territorio completo.")
        marcas = opciones[tid] if completo else set(hechas)
        previo = trabajos.get(tid)
        if previo and not nota.strip() and completo == previo.terminado and marcas == {m.pk for m in previo.manzanas.all()}:
            continue
        trabajo = previo or TrabajoTerritorial(salida=salida, territorio_id=tid, fecha=salida.fecha)
        trabajo.terminado = completo
        if nota.strip():
            trabajo.notas = "\n".join(filter(None, [trabajo.notas, nota.strip()]))
        trabajo.save()
        trabajo.manzanas.set(marcas)
        trabajos[tid] = trabajo
        LogEntry.objects.log_actions(
            user_id=request.user.pk, queryset=[trabajo],
            action_flag=CHANGE if previo else ADDITION,
            change_message=f"Registro territorial de la salida {pk}.",
        )
    return Response(estado(salida, territorios, trabajos, request.user))


def celda(valor):
    texto = str(valor)
    if texto.lstrip().startswith(("=", "+", "-", "@")) or texto.startswith(("\t", "\r", "\n")):
        return "'" + texto
    return texto


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def exportar(request):
    from config.cartelera import periodo
    from config.panel import modulo

    modulo(request, "trabajos")
    if not all(request.query_params.get(k) for k in ("desde", "hasta")):
        raise ValidationError("Indicá ambas fechas.")
    desde, hasta = periodo(request)
    notas = request.query_params.get("notas") == "1"
    if notas and not autorizado(request.user):
        raise PermissionDenied("No tenés permiso para exportar notas privadas.")
    campanias = campanias_del_periodo(request.user, desde, hasta)
    filas = TrabajoTerritorial.objects.filter(fecha__range=(desde, hasta)).select_related(
        "territorio", "salida"
    ).prefetch_related("manzanas").order_by("fecha", "salida__hora", "territorio__codigo", "pk")
    respuesta = HttpResponse(content_type="text/csv; charset=utf-8")
    respuesta["Content-Disposition"] = f'attachment; filename="trabajo-{desde}-{hasta}.csv"'
    respuesta.write("\ufeff")
    csvfile = csv.writer(respuesta, delimiter=";")
    csvfile.writerow(["Fecha", "Salida", "Hora", "Territorio", "Manzanas realizadas", "Terminado", "Campañas"]
                     + (["Notas privadas"] if notas else []))
    for t in filas:
        fila = [t.fecha, t.salida_id or "", t.salida.hora.strftime("%H:%M") if t.salida else "",
                t.territorio.codigo, ", ".join(m.etiqueta for m in t.manzanas.all()),
                "Sí" if t.terminado else "No", " | ".join(nombres_campanias(campanias, t.fecha))]
        if notas:
            fila.append(t.notas)
        csvfile.writerow(map(celda, fila))
    return respuesta
