from django.core.exceptions import PermissionDenied
from .privacidad import autorizado, campos


class PrivacidadAdmin:
    def has_delete_permission(self, request, obj=None):
        # La confirmación puede mostrar representaciones de relaciones privadas.
        if campos(self.model) and not autorizado(request.user):
            return False
        return super().has_delete_permission(request, obj)

    def get_exclude(self, request, obj=None):
        existentes = super().get_exclude(request, obj) or []
        return [*existentes, *([] if autorizado(request.user) else campos(self.model))]

    def get_fieldsets(self, request, obj=None):
        grupos = super().get_fieldsets(request, obj)
        if autorizado(request.user):
            return grupos
        secretos = campos(self.model)
        return [
            (
                titulo,
                {
                    **opciones,
                    "fields": [f for f in opciones["fields"] if f not in secretos],
                },
            )
            for titulo, opciones in grupos
            if any(f not in secretos for f in opciones["fields"])
        ]

    def lookup_allowed(self, lookup, value, request):
        from django.core.exceptions import FieldDoesNotExist

        model = self.model
        for nombre in lookup.split("__"):
            if nombre in campos(model) and not autorizado(request.user):
                return False
            try:
                field = model._meta.get_field(nombre)
            except (FieldDoesNotExist, AttributeError):
                break
            if field.is_relation:
                model = field.related_model
        return super().lookup_allowed(lookup, value, request)

    def changeform_view(self, request, object_id=None, form_url="", extra_context=None):
        if (
            request.method == "POST"
            and campos(self.model).intersection(request.POST)
            and not autorizado(request.user)
        ):
            raise PermissionDenied(
                "No tienes permiso para enviar información restringida."
            )
        return super().changeform_view(request, object_id, form_url, extra_context)
