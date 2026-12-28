"""Formulario compartido por el panel y Django Admin."""

from django import forms
from congregacion.models import ListaHabilitados
from .models import Lugar, TrabajoTerritorial, Salida, TurnoExhibidor


class LugarForm(forms.ModelForm):
    class Meta:
        model = Lugar
        fields = "__all__"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if "uso" in self.fields:
            pendiente = self.instance.pk and self.instance.uso == Lugar.Uso.PENDIENTE
            opciones = [(v, t) for v, t in Lugar.Uso.choices if pendiente or v != Lugar.Uso.PENDIENTE]
            if not self.instance.pk:
                opciones.insert(0, ("", "Elegí una actividad"))
                self.fields["uso"].initial = ""
            self.fields["uso"].choices = opciones


def filtrar_lugares(form, uso):
    if "lugar" in form.fields:
        actual_id = form.instance.lugar_id if form.instance.pk else None
        campo = form.fields["lugar"]
        campo.queryset = Lugar.disponibles(uso, actual_id)
        campo.error_messages["invalid_choice"] = f"Elegí un lugar disponible para {uso.label}."


def validar_seguimientos(turno, personas, mover):
    for cambio in turno.seguimientos.all():
        if personas is not None and (cambio.persona_id not in personas or cambio.sustituto_id in personas):
            raise forms.ValidationError({"participantes": "Antes de quitar a alguien o asignar a su sustituto, revisá el seguimiento en Coordinar."})
        if mover and cambio.asistencia is not None:
            raise forms.ValidationError("No se puede mover un turno con asistencia registrada.")


class TurnoExhibidorForm(forms.ModelForm):
    class Meta:
        model = TurnoExhibidor
        fields = "__all__"

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        filtrar_lugares(self, Lugar.Uso.EXHIBIDORES)

    def clean(self):
        datos = super().clean()
        if not self.instance.pk:
            return datos
        personas = {p.pk for p in datos["participantes"]} if "participantes" in datos else None
        validar_seguimientos(self.instance, personas, self.se_mueve())
        return datos

    def se_mueve(self):
        return bool(set(self.changed_data) & {"fecha", "inicio", "fin", "lugar"})

    def _save_m2m(self):
        super()._save_m2m()
        if self.se_mueve():
            self.instance.seguimientos.update(avisado=False, avisado_lluvia=False)
        elif "lluvia" in self.changed_data:
            self.instance.seguimientos.update(avisado_lluvia=False)


def habilitados_predicacion():
    return {
        lista.rol.removeprefix("predicacion."): [persona.pk for persona in lista.personas.all() if persona.activo]
        for lista in ListaHabilitados.objects.filter(rol__startswith="predicacion.").prefetch_related("personas")
    }


def errores_edicion_salida(data, anterior, habilitados):
    lugar = data.get("lugar")
    if lugar and not lugar.admite(Lugar.Uso.PREDICACION) and (
        not anterior or lugar.pk != anterior.lugar_id
    ):
        yield "lugar", "Elegí un lugar disponible para Predicación."
    hora = data.get("hora")
    if hora and (hora.minute not in (0, 30) or hora.second or hora.microsecond) and (
        not anterior or anterior.hora != hora
    ):
        yield "hora", "Elige una hora en punto o y media."
    for campo in ("conductor", "auxiliar"):
        persona = data.get(campo)
        if not persona or (anterior and getattr(anterior, campo + "_id") == persona.pk):
            continue
        if not persona.activo:
            yield campo, "El participante debe estar activo."
        elif campo in habilitados and persona.pk not in habilitados[campo]:
            yield campo, "Selecciona una persona habilitada para esta función."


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

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        filtrar_lugares(self, Lugar.Uso.PREDICACION)

    def clean(self):
        data = super().clean()
        error = validar_territorios_publicacion(data)
        if error:
            self.add_error("territorios", error)
        for campo, mensaje in errores_edicion_salida(data, self.instance, habilitados_predicacion()):
            self.add_error(campo if campo in self.fields else None, mensaje)
        return data


class TrabajoForm(forms.ModelForm):
    class Meta:
        model = TrabajoTerritorial
        exclude = ["campania"]

    def __init__(self, *args, **kwargs):
        super().__init__(*args, **kwargs)
        if "manzanas" in self.fields:
            campo = self.fields["manzanas"]
            activas = campo.queryset.filter(activa=True)
            campo.queryset = (activas | campo.queryset.filter(pk__in=self.instance.manzanas.all())
                              if self.instance.pk else activas)

    def clean(self):
        data = super().clean()
        territory = data.get("territorio")
        if self.instance.salida_id and (
            territory != self.instance.territorio or data.get("fecha") != self.instance.fecha
        ):
            raise forms.ValidationError("La fecha y el territorio corresponden a la salida registrada.")
        blocks = data.get("manzanas")
        historicas = (
            self.instance.manzanas.values_list("pk", flat=True)
            if self.instance.pk and self.instance.territorio_id == getattr(territory, "pk", None)
            else []
        )
        if (
            territory
            and blocks is not None
            and blocks.exclude(territorio=territory, activa=True).exclude(pk__in=historicas).exists()
        ):
            self.add_error(
                "manzanas", "Todas las manzanas deben pertenecer a este territorio."
            )
        return data
