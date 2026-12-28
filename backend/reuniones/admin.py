from config.admin_integridad import IntegridadAdmin
from config.publicacion import PublicacionAdmin
from django.contrib import admin
from django import forms
from django.forms.models import BaseInlineFormSet
from django.core.exceptions import ValidationError
from django.core.exceptions import PermissionDenied
from .models import Apoyo, Asignacion, Parte, Reunion
from .privacidad import puede_consultar_acceso
from .forms import AsignacionForm
from .publicacion import validar_puestos, auditar_clasificacion
from .habilitaciones import validar_habilitaciones_registradas


class ReunionAdminForm(forms.ModelForm):
    class Meta:
        model = Reunion
        fields = "__all__"
        labels = {"acceso_virtual": "Acceso virtual (Zoom de Pública es público)"}
        help_texts = {"acceso_virtual": "En Reunión Pública se publican el enlace, ID y contraseña de Zoom. Otros accesos y el texto completo conservan su restricción."}

    def clean_acceso_virtual(self):
        if self.add_prefix("acceso_virtual") not in self.data:
            return self.instance.acceso_virtual
        return self.cleaned_data["acceso_virtual"]


class ProgramaProtegido(IntegridadAdmin, admin.ModelAdmin):
    def lookup_allowed(self, lookup, value, request):
        # Ocultar un campo no basta: los filtros por URL tampoco deben permitir
        # adivinar su contenido contando resultados, ni desde modelos hijos.
        if "acceso_virtual" in lookup.split("__") and not puede_consultar_acceso(
            request.user
        ):
            return False
        return super().lookup_allowed(lookup, value, request)

    def reunion_de(self, obj):
        return obj if isinstance(obj, Reunion) else obj.reunion

    def has_change_permission(self, request, obj=None):
        return super().has_change_permission(request, obj) and (
            obj is None or self.reunion_de(obj).estado == "borrador"
        )

    def has_delete_permission(self, request, obj=None):
        return (
            super().has_delete_permission(request, obj)
            and obj is not None
            and self.reunion_de(obj).estado == "borrador"
        )

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "reunion":
            kwargs["queryset"] = Reunion.objects.filter(estado="borrador")
        return super().formfield_for_foreignkey(db_field, request, **kwargs)


class PartesFormSet(BaseInlineFormSet):
    def clean(self):
        super().clean()
        if any(self.errors):
            return
        if self.instance.estado != "publicado":
            return
        partes = [
            f.cleaned_data
            for f in self.forms
            if f.cleaned_data and not f.cleaned_data.get("DELETE")
        ]
        if not partes or any(
            not p.get("titulo") and not p.get("texto") for p in partes
        ):
            raise ValidationError(
                "Publicar requiere al menos una actividad con tema o texto. Puedes guardar borrador incompleto."
            )

        validar_puestos(
            [
                {
                    "orden": p["orden"],
                    "titulo": p["titulo"],
                    "asignaciones": list(
                        p["id"].asignaciones.values("rol", "persona", "requerido", "orador_externo")
                    )
                    if p.get("id")
                    else [],
                }
                for p in partes
            ]
        )
        if self.instance.pk and not Reunion.objects.filter(pk=self.instance.pk, estado="publicado").exists():
            validar_habilitaciones_registradas(self.instance, [p["id"].pk for p in partes if p.get("id")])


class ParteInline(admin.TabularInline):
    formset = PartesFormSet
    model = Parte
    fields = [
        "orden",
        "seccion",
        "tipo_actividad",
        "titulo",
        "texto",
        "duracion_minutos",
    ]
    extra = 0
    show_change_link = True


class ApoyoInline(admin.TabularInline):
    model = Apoyo
    autocomplete_fields = ["persona"]
    extra = 0


class AsignacionesFormSet(BaseInlineFormSet):
    def clean(self):
        super().clean()
        if not self.usuario.has_perm("reuniones.change_reunion"):
            for form in self.forms:
                if form.add_prefix("requerido") in form.data:
                    raise ValidationError(
                        "Necesitas permiso de edición de la reunión para clasificar puestos."
                    )


class AsignacionInline(admin.TabularInline):
    model = Asignacion
    form = AsignacionForm
    formset = AsignacionesFormSet
    autocomplete_fields = ["persona"]
    extra = 0

    def get_readonly_fields(self, request, obj=None):
        return (
            () if request.user.has_perm("reuniones.change_reunion") else ("requerido",)
        )

    def get_formset(self, request, obj=None, **kwargs):
        base = super().get_formset(request, obj, **kwargs)

        class FormSetUsuario(base):
            usuario = request.user

        return FormSetUsuario


@admin.register(Reunion)
class ReunionAdmin(PublicacionAdmin, ProgramaProtegido):
    form = ReunionAdminForm

    def formfield_for_choice_field(self, db_field, request, **kwargs):
        if db_field.name == "estado":
            kwargs["choices"] = [
                (v, t) for v, t in db_field.choices if v != "cancelado"
            ]
        return super().formfield_for_choice_field(db_field, request, **kwargs)

    def get_fieldsets(self, request, obj=None):
        return [
            (titulo, opciones)
            for titulo, opciones in super().get_fieldsets(request, obj)
            if "acceso_virtual" not in opciones["fields"]
            or puede_consultar_acceso(request.user)
        ]

    def changeform_view(self, request, object_id=None, form_url="", extra_context=None):
        if (
            request.method == "POST"
            and "acceso_virtual" in request.POST
            and not puede_consultar_acceso(request.user)
        ):
            raise PermissionDenied(
                "No tienes permiso para enviar información restringida."
            )
        return super().changeform_view(request, object_id, form_url, extra_context)

    def construct_change_message(self, request, form, formsets, add=False):
        mensaje = super().construct_change_message(request, form, formsets, add)
        etiqueta = str(Reunion._meta.get_field("acceso_virtual").verbose_name)
        for entrada in mensaje:
            if "changed" in entrada:
                entrada["changed"]["fields"] = [
                    campo
                    for campo in entrada["changed"]["fields"]
                    if str(campo).casefold() != etiqueta.casefold()
                ]
        mensaje = [e for e in mensaje if "changed" not in e or e["changed"]["fields"]]
        return mensaje or "Guardado desde Django Admin."

    list_display = ["fecha", "hora", "tipo", "titulo", "estado"]
    list_filter = ["tipo", "estado", "usa_imagenes"]
    search_fields = ["titulo"]
    date_hierarchy = "fecha"
    inlines = [ParteInline, ApoyoInline]
    fieldsets = [
        (
            "Programa",
            {
                "fields": [
                    "fecha",
                    "hora",
                    "tipo",
                    "titulo",
                    "notas",
                    "usa_imagenes",
                    "estado",
                ]
            },
        ),
        ("Información restringida", {"fields": ["acceso_virtual"]}),
    ]


@admin.register(Parte)
class ParteAdmin(ProgramaProtegido):
    list_display = ["reunion", "orden", "seccion", "titulo"]
    list_filter = ["reunion__tipo"]
    search_fields = ["titulo", "reunion__titulo"]
    autocomplete_fields = ["reunion"]
    inlines = [AsignacionInline]

    def save_formset(self, request, form, formset, change):
        if formset.model is not Asignacion:
            return super().save_formset(request, form, formset, change)
        anteriores = {
            f.instance.pk: f.initial.get("requerido")
            for f in formset.forms
            if f.instance.pk
        }
        instancias = formset.save(commit=False)
        for obj in formset.deleted_objects:
            obj.delete()
        for puesto in instancias:
            anterior = anteriores.get(puesto.pk)
            puesto.save()
            auditar_clasificacion(request.user, puesto, anterior)
        formset.save_m2m()


@admin.register(Apoyo)
class ApoyoAdmin(ProgramaProtegido):
    list_display = ["reunion", "funcion", "persona"]
    list_filter = ["funcion"]
    search_fields = ["persona__nombre", "reunion__titulo"]
    autocomplete_fields = ["reunion", "persona"]
