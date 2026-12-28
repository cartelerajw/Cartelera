from django.contrib.auth.models import Group, Permission
from django.core.management.base import BaseCommand
from django.db import transaction


class Command(BaseCommand):
    help = "Crea los roles que falten y conserva los permisos personalizados de los demás."

    def add_arguments(self, parser):
        parser.add_argument(
            "--restablecer", action="store_true",
            help="Sustituir los permisos de los cinco roles base por sus valores iniciales.",
        )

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
            group, creado = Group.objects.get_or_create(name=name)
            if not creado and not options["restablecer"]:
                continue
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
            extras = {
                "Reuniones": ("reuniones", [
                    "publicar_reunion", "quitar_componentes_borrador", "retirar_programa",
                ]),
                "Predicación": ("predicacion", [
                    "publicar_salida", "publicar_turnoexhibidor", "quitar_salidas_borrador", "retirar_salidas",
                ]),
                "Organización": ("organizacion", ["publicar_limpieza"]),
            }
            if name in extras:
                app, codigos = extras[name]
                wanted.update(
                    Permission.objects.get(content_type__app_label=app, codename=codigo).pk
                    for codigo in codigos
                )
            group.permissions.set(wanted)
        reader, creado = Group.objects.get_or_create(name="Consulta privada")
        if creado or options["restablecer"]:
            reader.permissions.set(
                Permission.objects.filter(
                    codename__in=["consultar_informacion_privada", "consultar_acceso_virtual"]
                )
            )
        self.stdout.write(
            self.style.SUCCESS(
                "Grupos funcionales configurados. Los editores trabajan en la cartelera; activa «Es personal» solo para encargados con administración."
            )
        )
