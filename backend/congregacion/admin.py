from django.contrib import admin
from .models import Grupo, Integrante, Persona, Precursor


class IntegranteInline(admin.TabularInline):
    model = Integrante
    autocomplete_fields = ["persona"]
    extra = 0


@admin.register(Persona)
class PersonaAdmin(admin.ModelAdmin):
    list_display = ["nombre", "activo", "usuario"]
    list_filter = ["activo"]
    search_fields = ["nombre"]
    autocomplete_fields = ["usuario"]

    def get_readonly_fields(self, request, obj=None):
        # Vincular una cuenta cambia quién puede leer la ficha individual.
        return [] if request.user.has_perm("auth.change_user") else ["usuario"]

    fieldsets = [
        (None, {"fields": ["nombre", "activo"]}),
        (
            "Datos privados y cuenta personal",
            {"fields": ["telefono", "email", "usuario"]},
        ),
    ]


@admin.register(Grupo)
class GrupoAdmin(admin.ModelAdmin):
    list_display = ["nombre", "superintendente", "auxiliar", "activo"]
    list_filter = ["activo"]
    search_fields = ["nombre"]
    autocomplete_fields = ["superintendente", "auxiliar"]
    inlines = [IntegranteInline]


@admin.register(Precursor)
class PrecursorAdmin(admin.ModelAdmin):
    list_display = ["persona", "tipo", "fecha_referencia", "activo"]
    list_filter = ["tipo", "activo"]
    search_fields = ["persona__nombre"]
    autocomplete_fields = ["persona"]
    date_hierarchy = "fecha_referencia"
