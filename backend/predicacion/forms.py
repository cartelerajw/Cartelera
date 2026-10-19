"""Formulario compartido por el panel y Django Admin."""

from django import forms
from .models import TrabajoTerritorial, Salida


def validar_territorios_publicacion(data):
    if (
        data.get("estado") == "publicado"
        and data.get("modalidad") in ("presencial", "telefonica")
        and not data.get("territorios")
    ):
        return "Selecciona al menos un territorio antes de publicar."
    return None


class SalidaForm(forms.ModelForm):
    class Meta:
        model = Salida
        fields = "__all__"

    def clean(self):
        data = super().clean()
        error = validar_territorios_publicacion(data)
        if error:
            self.add_error("territorios", error)
        return data


class TrabajoForm(forms.ModelForm):
    class Meta:
        model = TrabajoTerritorial
        fields = "__all__"

    def clean(self):
        data = super().clean()
        territory = data.get("territorio")
        blocks = data.get("manzanas")
        if (
            territory
            and blocks is not None
            and blocks.exclude(territorio=territory).exists()
        ):
            self.add_error(
                "manzanas", "Todas las manzanas deben pertenecer a este territorio."
            )
        return data
