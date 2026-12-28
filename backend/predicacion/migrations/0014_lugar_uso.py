from django.db import migrations, models


def clasificar_lugares(apps, schema_editor):
    db = schema_editor.connection.alias
    lugares = apps.get_model("predicacion", "Lugar").objects.using(db)
    salidas = apps.get_model("predicacion", "Salida").objects.using(db)
    turnos = apps.get_model("predicacion", "TurnoExhibidor").objects.using(db)
    predicacion = models.Exists(salidas.filter(lugar_id=models.OuterRef("pk")))
    exhibidores = models.Exists(turnos.filter(lugar_id=models.OuterRef("pk")))
    # Todos los estados cuentan como antecedente. No inferir usos por el texto.
    lugares.update(uso=models.Case(
        models.When(predicacion & exhibidores, then=models.Value("ambos")),
        models.When(predicacion, then=models.Value("predicacion")),
        models.When(exhibidores, then=models.Value("exhibidores")),
        default=models.Value("pendiente"),
    ))


class Migration(migrations.Migration):
    dependencies = [("predicacion", "0013_publicar_programas")]

    operations = [
        migrations.AddField(
            model_name="lugar",
            name="uso",
            field=models.CharField(
                choices=[
                    ("predicacion", "Predicación"), ("exhibidores", "Exhibidores"),
                    ("ambos", "Ambas actividades"), ("pendiente", "Por clasificar"),
                ],
                default="ambos", max_length=16, verbose_name="uso",
            ),
        ),
        migrations.AlterField(
            model_name="lugar",
            name="nombre",
            field=models.CharField(
                help_text="Nombre del punto de encuentro o de exhibidores.",
                max_length=150, verbose_name="nombre público",
            ),
        ),
        migrations.RunPython(clasificar_lugares, migrations.RunPython.noop),
    ]
