from .admin_privacidad import PrivacidadAdmin
from config.admin_integridad import IntegridadAdmin
from config.publicacion import PublicacionAdmin
from django.contrib import admin
from .forms import LugarForm, TrabajoForm, SalidaForm, TurnoExhibidorForm
from .permisos_lugares import puede_lugar, usos_permitidos
from .privacidad import autorizado
from .telefonos import manzanas_autorizadas
from .models import TelefonoManzana
from .models import Campania
from .models import (
    AvisoSalida,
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

    def get_queryset(self, request):
        return super().get_queryset(request).filter(uso__in=usos_permitidos(request.user, "view"))

    def get_list_filter(self, request):
        if not puede_lugar(request.user, "view", Lugar.Uso.PENDIENTE):
            return ["activo"]
        return super().get_list_filter(request)

    def has_view_permission(self, request, obj=None):
        usos = usos_permitidos(request.user, "view")
        return obj.uso in usos if obj else bool(usos)

    def has_add_permission(self, request):
        return bool(usos_permitidos(request.user, "add"))

    def has_change_permission(self, request, obj=None):
        usos = usos_permitidos(request.user, "change")
        return obj.uso in usos if obj else bool(usos)

    def has_delete_permission(self, request, obj=None):
        # La confirmación muestra relaciones privadas. El borrado en lote
        # (sin objeto) solo se ofrece cuando se pueden borrar ambos catálogos.
        uso = obj.uso if obj else Lugar.Uso.AMBOS
        return autorizado(request.user) and puede_lugar(request.user, "delete", uso)

    def get_form(self, request, obj=None, **kwargs):
        base = super().get_form(request, obj, **kwargs)
        usos = usos_permitidos(request.user, "change" if obj else "add")

        class FormularioLugar(base):
            def __init__(self, *args, **kwargs):
                super().__init__(*args, **kwargs)
                if "uso" in self.fields:
                    campo = self.fields["uso"]
                    campo.choices = [(v, t) for v, t in campo.choices if not v or v in usos]
                    if len(usos) == 1:
                        self.initial["uso"] = usos[0]

        return FormularioLugar

    def get_search_results(self, request, queryset, search_term):
        if request.GET.get("field_name") == "lugar":
            uso = {
                "salida": Lugar.Uso.PREDICACION,
                "turnoexhibidor": Lugar.Uso.EXHIBIDORES,
            }.get(request.GET.get("model_name", "").lower())
            if uso:
                if not puede_lugar(request.user, "view", uso):
                    return queryset.none(), False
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


class ProgramaConLugarAdmin(PrivacidadAdmin, PublicacionAdmin, IntegridadAdmin, admin.ModelAdmin):
    def ve_lugares(self, request):
        return puede_lugar(request.user, "view", self.uso_lugar)

    def has_view_permission(self, request, obj=None):
        return self.ve_lugares(request) and super().has_view_permission(request, obj)

    def has_add_permission(self, request):
        return self.ve_lugares(request) and super().has_add_permission(request)

    def has_change_permission(self, request, obj=None):
        return self.ve_lugares(request) and super().has_change_permission(request, obj)

    def has_delete_permission(self, request, obj=None):
        return self.ve_lugares(request) and super().has_delete_permission(request, obj)

    def formfield_for_dbfield(self, db_field, request, **kwargs):
        campo = super().formfield_for_dbfield(db_field, request, **kwargs)
        if db_field.name == "lugar" and campo:
            campo.widget.can_add_related = puede_lugar(request.user, "add", self.uso_lugar)
            campo.widget.can_change_related = puede_lugar(request.user, "change", self.uso_lugar)
        return campo


@admin.register(Salida)
class SalidaAdmin(ProgramaConLugarAdmin):
    uso_lugar = Lugar.Uso.PREDICACION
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
            and not AvisoSalida.hay_retiros_pendientes([obj.pk])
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


class FiltroLugarTurno(admin.RelatedFieldListFilter):
    def field_choices(self, field, request, model_admin):
        return list(Lugar.objects.filter(
            uso__in=(Lugar.Uso.EXHIBIDORES, Lugar.Uso.AMBOS)
        ).values_list("pk", "nombre"))


@admin.register(TurnoExhibidor)
class TurnoExhibidorAdmin(ProgramaConLugarAdmin):
    uso_lugar = Lugar.Uso.EXHIBIDORES
    form = TurnoExhibidorForm
    list_display = ["fecha", "inicio", "fin", "lugar", "estado"]
    list_filter = ["estado", ("lugar", FiltroLugarTurno)]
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
        return autorizado(request.user) and super().has_view_permission(request, obj)

    def has_change_permission(self, request, obj=None):
        return autorizado(request.user) and super().has_change_permission(request, obj)

    def has_add_permission(self, request):
        return autorizado(request.user) and super().has_add_permission(request)

    list_display = ["territorio", "direccion", "activo"]
    list_filter = ["territorio", "activo"]
    search_fields = ["territorio__codigo", "direccion"]
    autocomplete_fields = ["territorio"]
