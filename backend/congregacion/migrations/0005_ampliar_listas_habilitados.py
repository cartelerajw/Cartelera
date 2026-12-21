from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("congregacion", "0004_persona_nombramiento")]

    operations = [
        migrations.AlterField(
            model_name="listahabilitados",
            name="rol",
            field=models.CharField(max_length=230, unique=True),
        ),
    ]
