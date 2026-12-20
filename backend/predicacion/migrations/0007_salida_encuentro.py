from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("predicacion", "0006_direccion_encuentro_publica")]

    operations = [
        migrations.AddField(
            model_name="salida",
            name="encuentro",
            field=models.CharField(
                "encuentro escrito (público)",
                max_length=250,
                blank=True,
                help_text="Escribe una esquina, un hogar o un sitio de interés cuando no uses un lugar guardado.",
            ),
        ),
    ]
