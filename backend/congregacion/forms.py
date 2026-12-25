from django import forms
from .habilitados import admite_lista, etiqueta_rol, opciones_roles
from .models import ListaHabilitados, Persona, TipoNombramiento


def campo_nombramiento(actual="", *, requisito=False, mostrar_inactivos=False):
    catalogo = list(TipoNombramiento.objects.all())
    nombres = {t.codigo: t.nombre for t in catalogo}
    if requisito:
        opciones = [("", "Seleccionar…"), ("cualquiera", "Cualquier persona activa"),
                    ("nombrado", f"{nombres.get('anciano', 'Anciano')} o {nombres.get('siervo_ministerial', 'Siervo ministerial')}")]
    else:
        opciones = [("", "Sin completar"), ("ninguno", "Sin nombramiento")]
    inactivos = set()
    for tipo in catalogo:
        if not tipo.activo:
            inactivos.add(tipo.codigo)
            if not mostrar_inactivos and actual != tipo.codigo:
                continue
        opciones.append((tipo.codigo, tipo.nombre if tipo.activo else f"{tipo.nombre} (inactivo)"))
    campo = forms.ChoiceField(label="Quién puede ocuparlo" if requisito else "Nombramiento",
                              choices=opciones, required=requisito)
    campo.inactivos = inactivos
    return campo


class PersonaForm(forms.ModelForm):
    class Meta:
        model = Persona
        fields = "__all__"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if "nombramiento" in self.fields:
            self.fields["nombramiento"] = campo_nombramiento(self.instance.nombramiento)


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
