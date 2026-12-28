from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("reuniones", "0006_requisito_catalogo")]

    operations = [
        migrations.AlterModelOptions(
            name="reunion",
            options={
                "ordering": ["fecha", "hora", "pk"],
                "verbose_name": "reunión",
                "verbose_name_plural": "reuniones",
                "permissions": [
                    ("publicar_reunion", "Puede publicar y corregir reuniones"),
                    ("quitar_componentes_borrador", "Puede quitar componentes de reuniones en borrador"),
                    ("retirar_programa", "Puede retirar o cancelar un programa explícitamente"),
                    ("consultar_acceso_virtual", "Puede consultar el acceso virtual de reuniones"),
                ],
            },
        ),
    ]
