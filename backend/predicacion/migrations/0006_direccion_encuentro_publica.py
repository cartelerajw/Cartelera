from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("predicacion", "0005_unificar_modalidad_telefonica")]

    # Solo etiquetas y ayuda: no modifica columnas ni valores almacenados.
    operations = [
        migrations.AlterField(
            model_name="lugar",
            name="nombre",
            field=models.CharField(
                "nombre público", max_length=150,
                help_text="Nombre del punto de encuentro del grupo.",
            ),
        ),
        migrations.AlterField(
            model_name="lugar",
            name="direccion",
            field=models.CharField(
                "dirección del punto de encuentro (pública)", max_length=250, blank=True
            ),
        ),
    ]
