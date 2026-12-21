from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("congregacion", "0003_listahabilitados")]

    operations = [
        migrations.AddField(
            model_name="persona",
            name="nombramiento",
            field=models.CharField(
                "nombramiento", blank=True, max_length=20, db_default="",
                choices=[("ninguno", "Sin nombramiento"), ("siervo_ministerial", "Siervo ministerial"), ("anciano", "Anciano")],
            ),
        ),
    ]
