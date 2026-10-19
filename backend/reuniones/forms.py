from django import forms
from .models import Asignacion


class AsignacionForm(forms.ModelForm):
    class Meta:
        model = Asignacion
        fields = "__all__"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if "requerido" in self.fields:
            self.fields["requerido"].widget.choices = [
                ("unknown", "Por definir"),
                ("true", "Sí"),
                ("false", "No"),
            ]

    def clean_requerido(self):
        if self.instance.pk and self.add_prefix("requerido") not in self.data:
            return self.instance.requerido
        return self.cleaned_data["requerido"]
