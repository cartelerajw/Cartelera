import django.utils.timezone
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("organizacion", "0002_agasajo")]
    operations = [
        migrations.CreateModel(
            name="Anuncio",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("titulo", models.CharField("título", max_length=160)),
                ("contenido", models.TextField("texto público", blank=True)),
                ("documento", models.URLField("enlace HTTPS al PDF", blank=True)),
                ("fecha", models.DateField(default=django.utils.timezone.localdate)),
                ("estado", models.CharField(choices=[("borrador", "Borrador"), ("publicado", "Publicado"), ("cancelado", "Cancelado")], default="borrador", max_length=15)),
            ],
            options={"ordering": ["-fecha", "-pk"], "verbose_name": "anuncio", "verbose_name_plural": "anuncios"},
        ),
    ]
