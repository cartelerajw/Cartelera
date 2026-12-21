from django import forms
from .habilitaciones import error_habilitacion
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

    def clean(self):
        data = super().clean()
        parte, rol, persona = data.get("parte"), data.get("rol"), data.get("persona")
        if parte and rol and persona:
            error = error_habilitacion(parte.reunion.tipo, rol, persona)
            anterior = self.instance
            if error and (parte.pk, rol, persona.pk) != (anterior.parte_id, anterior.rol, anterior.persona_id):
                self.add_error("persona", error)
        return data
