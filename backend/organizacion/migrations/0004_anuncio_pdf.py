from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("organizacion", "0003_anuncio")]
    operations = [
        migrations.AddField("anuncio", "pdf_nombre", models.CharField(blank=True, editable=False, max_length=255)),
        migrations.AddField("anuncio", "pdf_datos", models.BinaryField(editable=False, null=True)),
        migrations.AddField("anuncio", "pdf_revision", models.UUIDField(editable=False, null=True)),
    ]
