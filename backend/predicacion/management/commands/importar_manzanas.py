"""Carga explícita de puntos públicos; no importa contactos ni trabajo realizado."""

import hashlib
import json
from pathlib import Path

from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from predicacion.models import Manzana, Territorio


class Command(BaseCommand):
    help = "Comprueba puntos de manzanas JSON. Escribe solo con --aplicar; rechaza conflictos."

    def add_arguments(self, parser):
        parser.add_argument("archivo", type=Path)
        parser.add_argument("--aplicar", action="store_true")

    @transaction.atomic
    def handle(self, *args, **options):
        try:
            raw = options["archivo"].read_bytes()
            rows = json.loads(raw.decode("utf-8-sig"))
        except (OSError, ValueError) as exc:
            raise CommandError("Se requiere un archivo JSON UTF-8 válido.") from exc
        if not isinstance(rows, list) or not rows:
            raise CommandError("Se requiere una lista no vacía de manzanas.")
        prepared, seen = [], set()
        for index, row in enumerate(rows, 1):
            if not isinstance(row, dict) or set(row) != {
                "territorio", "etiqueta", "longitud", "latitud"
            }:
                raise CommandError(f"Fila {index}: campos incorrectos.")
            code, label = row["territorio"], row["etiqueta"]
            if not all(isinstance(v, str) and v.strip() for v in (code, label)):
                raise CommandError(f"Fila {index}: código o etiqueta vacíos.")
            key = (code.strip(), label.strip())
            if key in seen:
                raise CommandError(f"Fila {index}: territorio/etiqueta repetidos.")
            seen.add(key)
            territory = Territorio.objects.filter(codigo=key[0]).first()
            if territory is None:
                raise CommandError(f"Fila {index}: territorio inexistente.")
            coords = (row["longitud"], row["latitud"])
            if any(isinstance(v, bool) or not isinstance(v, (int, float)) for v in coords):
                raise CommandError(f"Fila {index}: coordenadas numéricas requeridas.")
            existing = Manzana.objects.filter(territorio=territory, etiqueta=key[1]).first()
            if existing:
                if (existing.longitud, existing.latitud) != coords:
                    raise CommandError(f"Fila {index}: coordenadas distintas; revisar sin sobrescribir.")
                continue
            obj = Manzana(territorio=territory, etiqueta=key[1], longitud=coords[0], latitud=coords[1])
            try:
                obj.full_clean()
            except ValidationError as exc:
                raise CommandError(f"Fila {index}: " + "; ".join(exc.messages)) from exc
            prepared.append(obj)
        if options["aplicar"]:
            for obj in prepared:
                obj.save()
        self.stdout.write(f"SHA-256: {hashlib.sha256(raw).hexdigest()}")
        self.stdout.write(f"Filas: {len(rows)}; nuevas: {len(prepared)}; sin cambios: {len(rows) - len(prepared)}.")
        self.stdout.write("Aplicado en una transacción." if options["aplicar"] else "Comprobación sin escritura.")
