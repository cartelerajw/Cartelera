"""Regla común para los programas que se preparan como borrador."""

from django.core.exceptions import PermissionDenied


def puede_publicar(user, modelo):
    meta = modelo._meta
    return user.has_perm(f"{meta.app_label}.publicar_{meta.model_name}")


def exigir_publicacion(user, modelo):
    if not puede_publicar(user, modelo):
        raise PermissionDenied(
            "Tu cuenta puede preparar borradores, pero le falta permiso para publicar o modificar lo publicado."
        )


class PublicacionAdmin:
    """El Admin debe respetar la misma separación que los editores de la cartelera."""

    def formfield_for_choice_field(self, db_field, request, **kwargs):
        if db_field.name == "estado" and not puede_publicar(request.user, self.model):
            # Las cancelaciones también se ven en la cartelera o cambian la rotación.
            kwargs["choices"] = [(v, t) for v, t in db_field.choices if v == "borrador"]
        return super().formfield_for_choice_field(db_field, request, **kwargs)

    def has_change_permission(self, request, obj=None):
        return super().has_change_permission(request, obj) and (
            obj is None or obj.estado == "borrador" or puede_publicar(request.user, self.model)
        )

    def has_delete_permission(self, request, obj=None):
        return super().has_delete_permission(request, obj) and (
            (obj is not None and obj.estado == "borrador") or puede_publicar(request.user, self.model)
        )

    def save_model(self, request, obj, form, change):
        if obj.estado != "borrador":
            exigir_publicacion(request.user, self.model)
        return super().save_model(request, obj, form, change)
