from .admin_privacidad import PrivacidadAdmin
from config.admin_integridad import IntegridadAdmin
from config.publicacion import PublicacionAdmin
from django.contrib import admin
from .forms import LugarForm, TrabajoForm, SalidaForm, TurnoExhibidorForm
from .telefonos import manzanas_autorizadas
from .models import TelefonoManzana
from .models import Campania
from .models import (
    Lugar,
    Manzana,
    RestriccionVisita,
    Salida,
    Territorio,
    TrabajoTerritorial,
    TurnoExhibidor,
)


class ManzanaInline(admin.TabularInline):
    model = Manzana
    extra = 0
    readonly_fields = ["activa"]

    def has_delete_permission(self, request, obj=None):
        return (not obj or not obj.definido_por_manzanas) and super().has_delete_permission(request, obj)


@admin.register(Lugar)
class LugarAdmin(PrivacidadAdmin, IntegridadAdmin, admin.ModelAdmin):
    form = LugarForm
    list_display = ["nombre", "uso", "activo"]
    list_filter = ["uso", "activo"]
    search_fields = ["nombre"]

    def get_search_results(self, request, queryset, search_term):
        if request.GET.get("field_name") == "lugar":
            uso = {
                "salida": Lugar.Uso.PREDICACION,
                "turnoexhibidor": Lugar.Uso.EXHIBIDORES,
            }.get(request.GET.get("model_name", "").lower())
            if uso:
                queryset = queryset.filter(pk__in=Lugar.disponibles(uso))
        return super().get_search_results(request, queryset, search_term)


@admin.register(Territorio)
class TerritorioAdmin(PrivacidadAdmin, IntegridadAdmin, admin.ModelAdmin):
    exclude = ["enlace_telefonos"]
    list_display = ["codigo", "activo"]
    list_filter = ["activo"]
    search_fields = ["codigo"]
    inlines = [ManzanaInline]

    def get_readonly_fields(self, request, obj=None):
        return ("geometria",) if obj and obj.definido_por_manzanas else super().get_readonly_fields(request, obj)


@admin.register(Manzana)
class ManzanaAdmin(PrivacidadAdmin, IntegridadAdmin, admin.ModelAdmin):
    list_display = ["territorio", "etiqueta", "activa", "longitud", "latitud"]
    list_filter = ["territorio", "activa"]
    readonly_fields = ["activa"]
    search_fields = ["territorio__codigo", "etiqueta"]
    autocomplete_fields = ["territorio"]

    def has_delete_permission(self, request, obj=None):
        return (not obj or not obj.contorno_id) and super().has_delete_permission(request, obj)

    def get_actions(self, request):
        acciones = super().get_actions(request)
        acciones.pop("delete_selected", None)
        return acciones


@admin.register(TelefonoManzana)
class TelefonoAdmin(PrivacidadAdmin, IntegridadAdmin, admin.ModelAdmin):
    list_display = ["manzana", "activo"]
    fields = ["manzana", "numero", "observaciones", "activo"]

    def get_queryset(self, request):
        return (
            super()
            .get_queryset(request)
            .filter(manzana__in=manzanas_autorizadas(request.user))
        )

    def formfield_for_foreignkey(self, db_field, request, **kwargs):
        if db_field.name == "manzana":
            kwargs["queryset"] = manzanas_autorizadas(request.user)
        return super().formfield_for_foreignkey(db_field, request, **kwargs)


@admin.register(Salida)
class SalidaAdmin(PrivacidadAdmin, PublicacionAdmin, IntegridadAdmin, admin.ModelAdmin):
    form = SalidaForm

    def formfield_for_choice_field(self, db_field, request, **kwargs):
        if db_field.name == "estado":
            kwargs["choices"] = [
                (v, t) for v, t in db_field.choices if v != "cancelado"
            ]
        return super().formfield_for_choice_field(db_field, request, **kwargs)

    def has_change_permission(self, request, obj=None):
        return super().has_change_permission(request, obj) and (
            obj is None or obj.estado == "borrador"
        )

    def has_delete_permission(self, request, obj=None):
        return (
            super().has_delete_permission(request, obj)
            and obj is not None
            and obj.estado == "borrador"
        )

    list_display = ["fecha", "hora", "modalidad", "punto_encuentro", "conductor", "estado"]
    list_filter = ["estado", "modalidad", "territorios"]
    search_fields = ["conductor__nombre", "auxiliar__nombre", "lugar__nombre", "encuentro"]
    autocomplete_fields = ["lugar", "conductor", "auxiliar", "territorios"]
    date_hierarchy = "fecha"

    @admin.display(description="Encuentro")
    def punto_encuentro(self, obj):
        return obj.nombre_encuentro

    fieldsets = [
        (
            "Programa",
            {
                "fields": [
                    "fecha",
                    "hora",
                    "modalidad",
                    "lugar",
                    "encuentro",
                    "conductor",
                    "auxiliar",
                    "territorios",
                    "notas",
                    "estado",
                ]
            },
        ),
        (
            "Información restringida",
            {
                "fields": [
                    "telefono_conductor",
                    "telefono_auxiliar",
                    "acceso_virtual",
                    "notas_privadas",
                ]
            },
        ),
    ]


@admin.register(TurnoExhibidor)
class TurnoExhibidorAdmin(PrivacidadAdmin, PublicacionAdmin, IntegridadAdmin, admin.ModelAdmin):
    form = TurnoExhibidorForm
    list_display = ["fecha", "inicio", "fin", "lugar", "estado"]
    list_filter = ["estado", "lugar"]
    search_fields = ["lugar__nombre", "participantes__nombre"]
    autocomplete_fields = ["lugar", "participantes"]
    date_hierarchy = "fecha"


@admin.register(TrabajoTerritorial)
class TrabajoTerritorialAdmin(PrivacidadAdmin, IntegridadAdmin, admin.ModelAdmin):
    form = TrabajoForm
    list_display = ["territorio", "fecha", "terminado", "salida_id"]
    exclude = ["campania"]
    list_filter = ["territorio", "terminado"]
    search_fields = ["territorio__codigo"]
    autocomplete_fields = ["territorio", "manzanas"]
    date_hierarchy = "fecha"


@admin.register(Campania)
class CampaniaAdmin(PrivacidadAdmin, IntegridadAdmin, admin.ModelAdmin):
    list_display = ["nombre", "inicio", "fin", "activo"]
    search_fields = ["nombre"]
    exclude = ["territorios"]


@admin.register(RestriccionVisita)
class RestriccionAdmin(PrivacidadAdmin, IntegridadAdmin, admin.ModelAdmin):
    def has_view_permission(self, request, obj=None):
        from .privacidad import autorizado

        return autorizado(request.user) and super().has_view_permission(request, obj)

    def has_change_permission(self, request, obj=None):
        from .privacidad import autorizado

        return autorizado(request.user) and super().has_change_permission(request, obj)

    def has_add_permission(self, request):
        from .privacidad import autorizado

        return autorizado(request.user) and super().has_add_permission(request)

    list_display = ["territorio", "direccion", "activo"]
    list_filter = ["territorio", "activo"]
    search_fields = ["territorio__codigo", "direccion"]
    autocomplete_fields = ["territorio"]
