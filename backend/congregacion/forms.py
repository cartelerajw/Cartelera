from django import forms
from .habilitados import admite_lista, etiqueta_rol, opciones_roles
from .models import ListaHabilitados


class ListaHabilitadosForm(forms.ModelForm):
    rol = forms.ChoiceField(label="Función")

    class Meta:
        model = ListaHabilitados
        fields = "__all__"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        opciones = [("", "Seleccionar…"), *opciones_roles()]
        rol_actual = self.instance.rol
        if self.instance.pk and rol_actual not in dict(opciones) and admite_lista(rol_actual):
            opciones.append((rol_actual, f"{etiqueta_rol(rol_actual)} (lista anterior)"))
        self.fields["rol"].choices = opciones
