"""Separar publicación de escritura sin revocar accesos en las sedes existentes."""

from django.db import migrations


def preservar_publicacion(apps, schema_editor):
    db = schema_editor.connection.alias
    tipos = apps.get_model("contenttypes", "ContentType").objects.using(db)
    permisos = apps.get_model("auth", "Permission").objects.using(db)
    vinculos = (
        (apps.get_model("auth", "Group").permissions.through, "group_id"),
        (apps.get_model("auth", "User").user_permissions.through, "user_id"),
    )
    for app, modelo in (
        ("reuniones", "reunion"),
        ("predicacion", "salida"),
        ("predicacion", "turnoexhibidor"),
        ("organizacion", "anuncio"),
        ("organizacion", "limpieza"),
        ("organizacion", "agasajo"),
    ):
        # Django crea los permisos al finalizar migrate. En una sede nueva no
        # hay concesiones que trasladar y se deja actuar a post_migrate.
        tipo = tipos.filter(app_label=app, model=modelo).first()
        if not tipo:
            continue
        codigo = f"publicar_{modelo}"
        nombre = dict(apps.get_model(app, modelo)._meta.permissions)[codigo]
        publicar, _ = permisos.get_or_create(
            content_type=tipo, codename=codigo, defaults={"name": nombre}
        )
        # Antes se podía publicar al crear y al editar. Copiar las concesiones
        # directas por separado de las heredadas para que sigan siendo revocables.
        anteriores = permisos.filter(
            content_type=tipo, codename__in=[f"add_{modelo}", f"change_{modelo}"]
        )
        for tabla, campo in vinculos:
            relaciones = tabla.objects.using(db)
            ids = relaciones.filter(permission__in=anteriores).values_list(campo, flat=True).distinct()
            relaciones.bulk_create(
                [tabla(permission_id=publicar.pk, **{campo: pk}) for pk in ids],
                ignore_conflicts=True,
            )


class Migration(migrations.Migration):
    dependencies = [
        ("auth", "0012_alter_user_first_name_max_length"),
        ("congregacion", "0008_directorio_congregaciones"),
        ("organizacion", "0006_publicar_programas"),
        ("predicacion", "0013_publicar_programas"),
        ("reuniones", "0007_publicar_reunion"),
    ]

    operations = [migrations.RunPython(preservar_publicacion, migrations.RunPython.noop)]
