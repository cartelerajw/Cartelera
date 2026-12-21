"""Importación específica de límites; siempre comprueba primero y nunca lee hogares."""

import hashlib
import json
from pathlib import Path
from django.core.exceptions import ValidationError
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from predicacion.models import Territorio


class Command(BaseCommand):
    help = "Comprueba un GeoJSON de territorios. Solo escribe con --aplicar. No importa lugares ni restricciones."

    def add_arguments(self, parser):
        parser.add_argument("archivo", type=Path)
        parser.add_argument(
            "--aplicar",
            action="store_true",
            help="Aplicar después de revisar la comprobación previa.",
        )

    @transaction.atomic
    def handle(self, *args, **options):
        try:
            raw = options["archivo"].read_bytes()
            document = json.loads(raw.decode("utf-8-sig"))
        except (OSError, ValueError) as exc:
            raise CommandError("No se pudo leer un GeoJSON UTF-8 válido.") from exc
        if (
            not isinstance(document, dict)
            or document.get("type") != "FeatureCollection"
            or not isinstance(document.get("features"), list)
        ):
            raise CommandError("Se requiere una FeatureCollection GeoJSON.")
        seen = set()
        prepared = []
        created = updated = unchanged = 0
        for index, feature in enumerate(document["features"], 1):
            if not isinstance(feature, dict) or not isinstance(
                feature.get("properties"), dict
            ):
                raise CommandError(f"Elemento {index}: faltan propiedades.")
            properties = feature["properties"]
            code = properties.get("codigo", properties.get("name"))
            if not isinstance(code, str) or not code.strip() or code.strip() in seen:
                raise CommandError(
                    f"Elemento {index}: código textual vacío o duplicado."
                )
            code = code.strip()
            seen.add(code)
            obj = Territorio.objects.filter(codigo=code).first()
            new = obj is None
            if new:
                obj = Territorio(codigo=code)
            geometry = feature.get("geometry")
            if not geometry:
                raise CommandError(f"Elemento {index}: falta geometría.")
            color = properties.get("color", properties.get("fill", obj.color))
            if obj.definido_por_manzanas and obj.geometria != geometry:
                raise CommandError(f"Elemento {index}: el territorio {code} se define por manzanas.")
            changed = obj.geometria != geometry or obj.color != color
            obj.geometria = geometry
            obj.color = color
            try:
                obj.full_clean()
            except ValidationError as exc:
                raise CommandError(
                    f"Elemento {index}: " + "; ".join(exc.messages)
                ) from exc
            if new:
                created += 1
            elif changed:
                updated += 1
            else:
                unchanged += 1
            prepared.append((obj, new, changed))
        if options["aplicar"]:
            for obj, new, changed in prepared:
                if new:
                    obj.save()
                elif changed:
                    obj.save(update_fields=["geometria", "color"])
        self.stdout.write(f"SHA-256: {hashlib.sha256(raw).hexdigest()}")
        self.stdout.write(
            f"Elementos: {len(prepared)}; nuevos: {created}; actualizados: {updated}; sin cambios: {unchanged}."
        )
        self.stdout.write(
            "Aplicado en una transacción."
            if options["aplicar"]
            else "Comprobación sin escritura. Revisa el original y el resultado antes de usar --aplicar."
        )
