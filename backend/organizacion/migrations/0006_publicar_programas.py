from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("organizacion", "0005_anuncio_vigencia")]

    operations = [
        migrations.AlterModelOptions(
            name="limpieza",
            options={
                "ordering": ["inicio", "pk"],
                "verbose_name": "semana de limpieza",
                "verbose_name_plural": "limpieza",
                "permissions": [("publicar_limpieza", "Puede publicar y corregir semanas de limpieza")],
            },
        ),
        migrations.AlterModelOptions(
            name="agasajo",
            options={
                "ordering": ["fecha"],
                "verbose_name": "agasajo de oradores",
                "verbose_name_plural": "agasajos de oradores",
                "permissions": [("publicar_agasajo", "Puede publicar y corregir agasajos")],
            },
        ),
        migrations.AlterModelOptions(
            name="anuncio",
            options={
                "ordering": ["-fecha", "-pk"],
                "verbose_name": "anuncio",
                "verbose_name_plural": "anuncios",
                "permissions": [("publicar_anuncio", "Puede publicar y corregir anuncios")],
            },
        ),
    ]
