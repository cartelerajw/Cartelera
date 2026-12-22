"""Control optimista de formularios Admin, sin columnas ni versiones históricas."""

import json
from django import forms
from django.db import transaction
from django.utils.crypto import salted_hmac, constant_time_compare


def version(obj):
    def fila(instancia):
        return {
            "datos": {
                f.attname: getattr(instancia, f.attname)
                for f in instancia._meta.concrete_fields
            },
            "m2m": {
                f.name: list(
                    getattr(instancia, f.name)
                    .order_by("pk")
                    .values_list("pk", flat=True)
                )
                for f in instancia._meta.many_to_many
            },
        }

    datos = {"objeto": fila(obj), "hijos": {}}
    # Relaciones inversas de negocio: detecta también altas/bajas e inline edits.
    for rel in obj._meta.related_objects:
        if rel.one_to_many and rel.related_model._meta.app_label != "admin":
            hijos = list(
                rel.related_model.objects.filter(**{rel.field.name: obj}).order_by("pk")
            )
            datos["hijos"][rel.get_accessor_name()] = [fila(h) for h in hijos]
            if (
                obj._meta.label_lower == "reuniones.reunion"
                and rel.related_model._meta.model_name == "parte"
            ):
                datos["puestos"] = list(
                    rel.related_model.objects.filter(reunion=obj)
                    .values_list(
                        "asignaciones__id",
                        "asignaciones__rol",
                        "asignaciones__persona_id",
                        "asignaciones__orador_externo",
                        "asignaciones__requerido",
                    )
                    .order_by("pk", "asignaciones__pk")
                )
    return salted_hmac(
        "cartelera.admin.version",
        json.dumps(datos, default=str, sort_keys=True),
        algorithm="sha256",
    ).hexdigest()


class IntegridadAdmin:
    def get_queryset(self, request):
        qs = super().get_queryset(request)
        # Bloqueo de fila además del mutex: también protege frente a UPDATEs
        # puntuales (por ejemplo last_login) que no pasan por el panel.
        return qs.select_for_update() if request.method == "POST" else qs

    def delete_view(self, request, object_id, extra_context=None):
        from .panel import bloquear_edicion

        with transaction.atomic():
            bloquear_edicion(self.model)
            return super().delete_view(request, object_id, extra_context)

    def changelist_view(self, request, extra_context=None):
        if request.method != "POST":
            return super().changelist_view(request, extra_context)
        from .panel import bloquear_edicion

        with transaction.atomic():
            bloquear_edicion(self.model)
            return super().changelist_view(request, extra_context)

    def changeform_view(self, request, object_id=None, form_url="", extra_context=None):
        # Mismo mutex transaccional que panel/editores: comparar y guardar es atómico.
        from .panel import bloquear_edicion

        with transaction.atomic():
            bloquear_edicion(self.model)
            return super().changeform_view(request, object_id, form_url, extra_context)

    def get_form(self, request, obj=None, **kwargs):
        if obj is None:
            return super().get_form(request, obj, **kwargs)
        esperado = version(obj)
        base = kwargs.pop("form", self.form)

        class FormularioProtegido(base):
            version_admin = forms.CharField(
                widget=forms.HiddenInput, required=False, initial=esperado
            )

            def clean(self):
                datos = super().clean()
                if self.is_bound and not constant_time_compare(
                    self.data.get("version_admin", ""), esperado
                ):
                    raise forms.ValidationError(
                        "Otro responsable modificó este registro o sus relaciones. No se guardó ningún cambio. "
                        "Tus datos siguen en este formulario: revísalos y abre la versión actual en otra pestaña antes de reintentar."
                    )
                return datos

        kwargs["form"] = FormularioProtegido
        return super().get_form(request, obj, **kwargs)

    def get_fieldsets(self, request, obj=None):
        grupos = list(super().get_fieldsets(request, obj))
        if obj is not None:
            from django.contrib.admin.utils import flatten_fieldsets

            if "version_admin" not in flatten_fieldsets(grupos):
                grupos.append((None, {"fields": ["version_admin"]}))
        return grupos
