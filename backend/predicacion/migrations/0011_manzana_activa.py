from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("predicacion", "0010_trabajo_por_salida")]
    operations = [
        migrations.AddField(
            model_name="manzana", name="activa",
            field=models.BooleanField(default=True, editable=False),
        ),
    ]
