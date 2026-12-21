"""Comprueba y aplica contornos derivados de los ejes oficiales de las calles."""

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
        contornos = datos["contornos"]
        for contorno in contornos.values():
            for campo in ("geometria", "limite_vial"):
                if not contorno[campo]:
                    raise CommandError("Hay una manzana sin contorno completo.")
                validar_geometria(contorno[campo])

        propietarios = {}
        vinculos = []
        altas = []
        territorios = []
        for codigo, referencia in datos["territorios"].items():
            territorio = Territorio.objects.get(codigo=codigo, activo=True)
            if territorio.delimitado_por_ejes:
                raise CommandError(f"El territorio {codigo} ya tiene límites viales.")
            actuales = list(territorio.manzanas.select_related("contorno").order_by("etiqueta"))
            previstos = sorted(referencia["existentes"], key=lambda p: p["etiqueta"])
            if len(actuales) != len(previstos):
                raise CommandError(f"Cambió la cantidad de puntos en el territorio {codigo}.")
            etiquetas = {punto.etiqueta for punto in actuales}
            for punto, previsto in zip(actuales, previstos):
                if (punto.etiqueta, punto.longitud, punto.latitud) != (
                    previsto["etiqueta"], previsto["longitud"], previsto["latitud"]
                ):
                    raise CommandError(f"Cambiaron las manzanas del territorio {codigo}.")
                if punto.contorno_id and punto.contorno.codigo != previsto["contorno"]:
                    raise CommandError(f"El contorno asignado en {codigo} no coincide con el plan.")
                vinculos.append((punto, previsto["contorno"]))
            for nueva in referencia["nuevas"]:
                if nueva["etiqueta"] in etiquetas:
                    raise CommandError(f"Etiqueta nueva repetida en el territorio {codigo}.")
                etiquetas.add(nueva["etiqueta"])
                altas.append((Manzana(
                    territorio=territorio, etiqueta=nueva["etiqueta"],
                    longitud=nueva["longitud"], latitud=nueva["latitud"],
                ), nueva["contorno"]))
            for punto in [*previstos, *referencia["nuevas"]]:
                contorno = punto["contorno"]
                if contorno not in contornos or propietarios.setdefault(contorno, codigo) != codigo:
                    raise CommandError("El plan incluye contornos faltantes o con más de un territorio.")
            if not referencia["geometria"]:
                raise CommandError(f"El territorio {codigo} no tiene polígono.")
            validar_geometria(referencia["geometria"])
            territorio.geometria = referencia["geometria"]
            territorio.definido_por_manzanas = True
            territorio.delimitado_por_ejes = True
            territorios.append(territorio)

        for codigo_manzana, codigo_territorio in Manzana.objects.filter(
            contorno__codigo__in=propietarios
        ).values_list("contorno__codigo", "territorio__codigo"):
            if propietarios[codigo_manzana] != codigo_territorio:
                raise CommandError("Un contorno del plan pertenece a un territorio diferente.")
        if opciones["aplicar"]:
            ContornoManzana.objects.bulk_create(
                [ContornoManzana(codigo=c, geometria=g["geometria"], limite_vial=g["limite_vial"])
                 for c, g in contornos.items()],
                update_conflicts=True, unique_fields=["codigo"], update_fields=["limite_vial"],
            )
            por_codigo = ContornoManzana.objects.in_bulk(contornos, field_name="codigo")
            for punto, codigo in vinculos + altas:
                punto.contorno = por_codigo[codigo]
            Manzana.objects.bulk_update([p for p, _ in vinculos], ["contorno"])
            Manzana.objects.bulk_create([p for p, _ in altas])
            Territorio.objects.bulk_update(
                territorios, ["geometria", "definido_por_manzanas", "delimitado_por_ejes"],
            )
        estado = "Aplicado" if opciones["aplicar"] else "Comprobación sin escritura"
        self.stdout.write(f"{estado}: {len(territorios)} territorios, {len(vinculos)} puntos y {len(altas)} manzanas nuevas.")
