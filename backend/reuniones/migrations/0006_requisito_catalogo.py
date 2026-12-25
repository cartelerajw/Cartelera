from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [
        ("congregacion", "0007_catalogo_nombramientos"),
        ("reuniones", "0005_orador_externo"),
    ]
    operations = [
        migrations.AlterField(
            model_name="requisitopuesto", name="requisito",
            field=models.CharField(max_length=20, verbose_name="quién puede ocuparlo"),
        ),
    ]
