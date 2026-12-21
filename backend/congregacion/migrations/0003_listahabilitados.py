from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("congregacion", "0002_integrante_activo_alter_integrante_grupo")]

    operations = [
        migrations.CreateModel(
            name="ListaHabilitados",
            fields=[
                ("id", models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name="ID")),
                ("rol", models.CharField(choices=[("predicacion.conductor", "Predicación · Conductor"), ("predicacion.auxiliar", "Predicación · Auxiliar")], max_length=80, unique=True)),
                ("personas", models.ManyToManyField(blank=True, to="congregacion.persona")),
            ],
            options={"verbose_name": "lista de habilitados", "verbose_name_plural": "listas de habilitados"},
        ),
    ]
