from django.db import migrations, models
from django.utils import timezone


class Migration(migrations.Migration):
    dependencies = [("organizacion", "0004_anuncio_pdf")]

    operations = [
        migrations.AlterField(
            model_name="anuncio",
            name="fecha",
            field=models.DateField("visible desde", default=timezone.localdate),
        ),
        migrations.AddField(
            model_name="anuncio",
            name="visible_hasta",
            field=models.DateField("visible hasta (inclusive)", blank=True, null=True),
        ),
    ]
