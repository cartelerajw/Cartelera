from django.db import migrations, models
from django.db.models.functions import Lower

import congregacion.models


def iniciales(apps, schema_editor):
    tipo = apps.get_model("congregacion", "TipoNombramiento")
    tipo.objects.using(schema_editor.connection.alias).bulk_create([
        tipo(codigo="anciano", nombre="Anciano"),
        tipo(codigo="siervo_ministerial", nombre="Siervo ministerial"),
    ])


class Migration(migrations.Migration):
    dependencies = [("congregacion", "0006_identidad_traslado")]
    operations = [
        migrations.CreateModel(
            name="TipoNombramiento",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("codigo", models.CharField(default=congregacion.models.codigo_nombramiento, editable=False, max_length=20, unique=True)),
                ("nombre", models.CharField(max_length=80, verbose_name="nombre")),
                ("activo", models.BooleanField(default=True, verbose_name="disponible para nuevas asignaciones")),
            ],
            options={
                "verbose_name": "nombramiento", "ordering": ["nombre", "pk"], "default_permissions": (),
                "constraints": [models.UniqueConstraint(Lower("nombre"), name="nombre_nombramiento_unico")],
            },
        ),
        migrations.RunPython(iniciales, migrations.RunPython.noop),
        migrations.AlterField(
            model_name="persona", name="nombramiento",
            field=models.CharField(blank=True, db_default="", max_length=20, verbose_name="nombramiento"),
        ),
    ]
