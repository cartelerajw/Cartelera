import django.db.models.deletion
from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("congregacion", "0002_integrante_activo_alter_integrante_grupo"),
        ("organizacion", "0001_initial"),
    ]
    operations = [
        migrations.CreateModel(
            name="Agasajo",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("fecha", models.DateField("domingo", unique=True)),
                ("estado", models.CharField(choices=[("borrador", "Borrador"), ("publicado", "Publicado"), ("cancelado", "Cancelado")], default="borrador", max_length=15)),
                ("grupo", models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, to="congregacion.grupo", verbose_name="grupo")),
            ],
            options={"ordering": ["fecha"], "verbose_name": "agasajo de oradores", "verbose_name_plural": "agasajos de oradores"},
        ),
    ]
