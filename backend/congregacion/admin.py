from config.admin_integridad import IntegridadAdmin
from django.contrib import admin
from .models import Grupo, Integrante, ListaHabilitados, Persona, Precursor
from .forms import ListaHabilitadosForm, PersonaForm
from .models import TipoNombramiento


@admin.register(ListaHabilitados)
class ListaHabilitadosAdmin(IntegridadAdmin, admin.ModelAdmin):
    form = ListaHabilitadosForm
    autocomplete_fields = ["personas"]


class IntegranteInline(admin.TabularInline):
    model = Integrante
    autocomplete_fields = ["persona"]
    extra = 0


class FiltroNombramiento(admin.SimpleListFilter):
    title = "nombramiento"
    parameter_name = "nombramiento"

    def lookups(self, request, model_admin):
        return [("pendiente", "Sin completar"), ("ninguno", "Sin nombramiento"),
                *TipoNombramiento.objects.values_list("codigo", "nombre")]

    def queryset(self, request, queryset):
        if self.value():
            return queryset.filter(nombramiento="" if self.value() == "pendiente" else self.value())
        return queryset


@admin.register(Persona)
class PersonaAdmin(IntegridadAdmin, admin.ModelAdmin):
    form = PersonaForm
    list_display = ["nombre", "procedencia", "activo", "usuario"]
    list_filter = ["activo", "procedencia", FiltroNombramiento]
    search_fields = ["nombre"]
    autocomplete_fields = ["usuario"]

    def get_readonly_fields(self, request, obj=None):
        # Vincular una cuenta cambia quién puede leer la ficha individual.
        return [] if request.user.has_perm("auth.change_user") else ["usuario"]

    fieldsets = [
        (None, {"fields": ["nombre", "procedencia", "activo", "nombramiento"]}),
        (
            "Datos privados y cuenta personal",
            {"fields": ["telefono", "email", "canal_avisos", "usuario"]},
        ),
    ]


@admin.register(Grupo)
class GrupoAdmin(IntegridadAdmin, admin.ModelAdmin):
    list_display = ["nombre", "superintendente", "auxiliar", "activo"]
    list_filter = ["activo"]
    search_fields = ["nombre"]
    autocomplete_fields = ["superintendente", "auxiliar"]
    inlines = [IntegranteInline]


@admin.register(Precursor)
class PrecursorAdmin(IntegridadAdmin, admin.ModelAdmin):
    list_display = ["persona", "tipo", "fecha_referencia", "activo"]
    list_filter = ["tipo", "activo"]
    search_fields = ["persona__nombre"]
    autocomplete_fields = ["persona"]
    date_hierarchy = "fecha_referencia"


# Los formularios de cuentas/grupos también pueden abrirse en dos sesiones.
# Se conservan UserAdmin/GroupAdmin, sus permisos y sus validaciones originales.
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.contrib.auth.admin import UserAdmin, GroupAdmin

admin.site.unregister(get_user_model())
admin.site.unregister(Group)


@admin.register(get_user_model())
class CuentasAdmin(IntegridadAdmin, UserAdmin):
    def user_change_password(self, request, id, form_url=""):
        from django.db import transaction
        from config.panel import bloquear_edicion
        with transaction.atomic():
            bloquear_edicion(self.model)
            return super().user_change_password(request, id, form_url)


@admin.register(Group)
class RolesAdmin(IntegridadAdmin, GroupAdmin):
    pass


# La contraseña propia usa una vista del AdminSite, no CuentasAdmin.
_password_change = admin.site.password_change


def password_change_coordinado(request, extra_context=None):
    from django.db import transaction
    from config.panel import bloquear_edicion
    with transaction.atomic():
        bloquear_edicion(get_user_model())
        if request.user.is_authenticated:
            request.user.refresh_from_db()
        return _password_change(request, extra_context=extra_context)


admin.site.password_change = password_change_coordinado
