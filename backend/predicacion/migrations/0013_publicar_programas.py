from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [("predicacion", "0012_coordinacion_exhibidores")]

    operations = [
        migrations.AlterModelOptions(
            name="salida",
            options={
                "ordering": ["fecha", "hora", "pk"],
                "verbose_name": "salida",
                "verbose_name_plural": "salidas y borradores para conductores",
                "permissions": [
                    ("publicar_salida", "Puede publicar y corregir salidas"),
                    ("quitar_salidas_borrador", "Puede quitar salidas en borrador"),
                    ("retirar_salidas", "Puede retirar o cancelar salidas explícitamente"),
                ],
            },
        ),
        migrations.AlterModelOptions(
            name="turnoexhibidor",
            options={
                "ordering": ["fecha", "inicio", "pk"],
                "verbose_name": "turno de exhibidor",
                "verbose_name_plural": "arreglos de exhibidores",
                "permissions": [
                    ("publicar_turnoexhibidor", "Puede publicar y corregir turnos de exhibidores"),
                ],
            },
        ),
    ]
