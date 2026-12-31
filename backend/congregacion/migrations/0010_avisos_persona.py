from django.db import migrations, models


class Migration(migrations.Migration):
    dependencies = [("congregacion", "0009_preservar_publicacion")]

    operations = [
        migrations.AddField(
            model_name="persona",
            name="canal_avisos",
            field=models.CharField(
                "avisos de asignaciones", max_length=8, blank=True, default="", db_default="",
                choices=[("", "Sin avisos"), ("whatsapp", "WhatsApp"), ("correo", "Correo electrónico")],
                help_text="Elegí un medio solo si la persona autorizó recibir avisos por ese canal. "
                          "Si cambia el destino, se quita la autorización. Para retirarla, elegí «Sin avisos».",
            ),
        ),
        migrations.AddField(
            model_name="persona",
            name="autorizacion_avisos",
            field=models.CharField(max_length=64, editable=False, default="", db_default=""),
        ),
    ]
