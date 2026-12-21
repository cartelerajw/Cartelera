"""Vincula contornos verificados a puntos existentes, sin modificar sus pertenencias."""

import json
from pathlib import Path

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from config.panel import bloquear_edicion
from predicacion.models import ContornoManzana, Manzana, Territorio, validar_geometria


class Command(BaseCommand):
    help = __doc__

    def add_arguments(self, parser):
        parser.add_argument("archivo", type=Path)
        parser.add_argument("--aplicar", action="store_true")

    @transaction.atomic
    def handle(self, *args, **opciones):
        datos = json.loads(opciones["archivo"].read_text(encoding="utf-8-sig"))
        bloquear_edicion(Manzana)
        contornos = {}
        for feature in datos["contornos"]["features"]:
            codigo, geometria = feature["properties"]["id"], feature["geometry"]
            if codigo in contornos or not geometria:
                raise CommandError("Contorno repetido o vacío.")
            validar_geometria(geometria)
            contornos[codigo] = geometria

        planes = []
        propietarios = {}
        for codigo, referencia in datos["territorios"].items():
            territorio = Territorio.objects.get(codigo=codigo, activo=True)
            actuales = list(territorio.manzanas.select_related("contorno").order_by("etiqueta"))
            esperados = sorted(referencia, key=lambda p: p["etiqueta"])
            if [p.etiqueta for p in actuales] != [p["etiqueta"] for p in esperados] or not actuales:
                raise CommandError(f"Cambiaron las manzanas del territorio {codigo}.")
            for punto, esperado in zip(actuales, esperados):
                identificador = esperado["contorno"]
                if (punto.longitud, punto.latitud) != (esperado["longitud"], esperado["latitud"]):
                    raise CommandError(f"Cambiaron los puntos del territorio {codigo}.")
                if identificador not in contornos or propietarios.setdefault(identificador, codigo) != codigo:
                    raise CommandError("Hay contornos faltantes o asignados a dos territorios.")
                if punto.contorno_id and punto.contorno.codigo != identificador:
                    raise CommandError(f"Ya existe otro vínculo en el territorio {codigo}.")
                planes.append((punto, identificador))

        for actual in ContornoManzana.objects.filter(codigo__in=contornos):
            if actual.geometria != contornos[actual.codigo]:
                raise CommandError(f"El contorno {actual.codigo} ya existe con una geometría distinta.")
        for contorno, territorio in Manzana.objects.filter(
            contorno__codigo__in=propietarios
        ).values_list("contorno__codigo", "territorio__codigo"):
            if propietarios[contorno] != territorio:
                raise CommandError(f"El contorno {contorno} ya está vinculado a otro territorio.")
        if opciones["aplicar"]:
            ContornoManzana.objects.bulk_create(
                [ContornoManzana(codigo=c, geometria=g) for c, g in contornos.items()],
                ignore_conflicts=True,
            )
            por_codigo = ContornoManzana.objects.in_bulk(contornos, field_name="codigo")
            for punto, identificador in planes:
                punto.contorno_id = por_codigo[identificador].pk
            Manzana.objects.bulk_update([punto for punto, _ in planes], ["contorno"])
            Territorio.objects.filter(codigo__in=datos["territorios"]).update(definido_por_manzanas=True)
        estado = "Vinculados" if opciones["aplicar"] else "Comprobación sin escritura"
        self.stdout.write(f"{estado}: {len(planes)} puntos en {len(datos['territorios'])} territorios.")
