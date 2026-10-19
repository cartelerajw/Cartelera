from django.contrib.auth.models import Group, Permission
from django.core.management.base import BaseCommand
from django.db import transaction


class Command(BaseCommand):
    help = "Crea grupos funcionales sin asignar usuarios ni otorgar superusuario."

    @transaction.atomic
    def handle(self, *args, **options):
        catalogos = [
            "congregacion.persona",
            "congregacion.grupo",
            "congregacion.integrante",
            "predicacion.lugar",
            "predicacion.territorio",
            "predicacion.manzana",
        ]
        roles = {
            "Catálogos": catalogos,
            "Predicación": [
                "predicacion.campania",
                "predicacion.salida",
                "predicacion.turnoexhibidor",
                "predicacion.trabajoterritorial",
                "predicacion.restriccionvisita",
            ],
            "Reuniones": [
                "reuniones.reunion",
                "reuniones.parte",
                "reuniones.asignacion",
                "reuniones.apoyo",
            ],
            "Organización": [
                "organizacion.limpieza",
                "organizacion.responsabilidad",
                "congregacion.precursor",
            ],
        }
        for name, models in roles.items():
            group, _ = Group.objects.get_or_create(name=name)
            wanted = set()
            for label in models:
                app, model = label.split(".")
                # Eliminar registros históricos exige revisión; no se concede delete.
                for action in ("view", "add", "change"):
                    wanted.add(
                        Permission.objects.get(
                            content_type__app_label=app, codename=f"{action}_{model}"
                        ).pk
                    )
            lecturas = (
                catalogos
                if name in {"Catálogos", "Predicación"}
                else ["congregacion.persona"]
            )
            if name == "Organización":
                lecturas.append("congregacion.grupo")
            for label in lecturas:
                app, model = label.split(".")
                wanted.add(
                    Permission.objects.get(
                        content_type__app_label=app, codename=f"view_{model}"
                    ).pk
                )
            group.permissions.set(wanted)
            if name == "Reuniones":
                group.permissions.add(*Permission.objects.filter(content_type__app_label="reuniones", codename__in=["quitar_componentes_borrador", "retirar_programa"]))
            if name == "Predicación":
                group.permissions.add(*Permission.objects.filter(content_type__app_label="predicacion", codename__in=["quitar_salidas_borrador", "retirar_salidas"]))
        reader, _ = Group.objects.get_or_create(name="Consulta privada")
        reader.permissions.set(
            Permission.objects.filter(
                codename__in=[
                    "consultar_informacion_privada",
                    "consultar_acceso_virtual",
                ]
            )
        )
        self.stdout.write(
            self.style.SUCCESS(
                "Grupos funcionales configurados. Los editores trabajan en la cartelera; activa «Es personal» solo para encargados con administración."
            )
        )
