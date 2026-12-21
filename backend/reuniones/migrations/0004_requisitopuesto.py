from django.db import migrations, models


def conservar_presidencia(apps, schema_editor):
    apps.get_model("reuniones", "RequisitoPuesto").objects.using(schema_editor.connection.alias).create(
        tipo="entre_semana", rol="presidente", requisito="anciano",
    )


class Migration(migrations.Migration):
    dependencies = [("reuniones", "0003_asignacion_requerido")]

    operations = [
        migrations.CreateModel(
            name="RequisitoPuesto",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("tipo", models.CharField("tipo de reunión", choices=[("entre_semana", "Vida y Ministerio"), ("publica", "Reunión pública"), ("especial", "Reunión especial")], max_length=20)),
                ("rol", models.CharField("nombre del puesto", max_length=100)),
                ("requisito", models.CharField("quién puede ocuparlo", choices=[("cualquiera", "Cualquier persona activa"), ("anciano", "Solo ancianos"), ("siervo_ministerial", "Solo siervos ministeriales"), ("nombrado", "Ancianos o siervos ministeriales")], max_length=20)),
            ],
            options={
                "verbose_name": "requisito de puesto",
                "verbose_name_plural": "requisitos de puestos",
                "constraints": [models.UniqueConstraint(fields=("tipo", "rol"), name="requisito_por_tipo_y_puesto")],
            },
        ),
        migrations.RunPython(conservar_presidencia, migrations.RunPython.noop),
    ]
