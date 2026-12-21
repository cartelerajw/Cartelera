import django.db.models.deletion
import predicacion.models
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("predicacion", "0007_salida_encuentro")]

    operations = [
        migrations.AddField(
            model_name="territorio", name="definido_por_manzanas",
            field=models.BooleanField(default=False, editable=False),
        ),
        migrations.CreateModel(
            name="ContornoManzana",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("codigo", models.CharField(max_length=40, unique=True, verbose_name="identificador cartográfico")),
                ("geometria", models.JSONField(validators=[predicacion.models.validar_geometria], verbose_name="contorno")),
            ],
        ),
        migrations.AddField(
            model_name="manzana", name="contorno",
            field=models.ForeignKey(blank=True, editable=False, null=True,
                on_delete=django.db.models.deletion.PROTECT, related_name="puntos", to="predicacion.contornomanzana"),
        ),
    ]
