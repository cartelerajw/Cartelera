import predicacion.models
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("predicacion", "0008_contornomanzana_manzana_contorno")]

    operations = [
        migrations.AddField(
            model_name="contornomanzana", name="limite_vial",
            field=models.JSONField(blank=True, null=True, validators=[predicacion.models.validar_geometria], verbose_name="límite al eje de calle"),
        ),
        migrations.AddField(
            model_name="territorio", name="delimitado_por_ejes",
            field=models.BooleanField(default=False, editable=False),
        ),
    ]
