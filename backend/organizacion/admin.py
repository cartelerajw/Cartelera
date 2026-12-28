from config.admin_integridad import IntegridadAdmin
from config.publicacion import PublicacionAdmin
from django.contrib import admin
from .models import Agasajo, Limpieza, Responsabilidad


@admin.register(Agasajo)
class AgasajoAdmin(PublicacionAdmin, IntegridadAdmin, admin.ModelAdmin):
    list_display = ["fecha", "grupo", "estado"]
    list_filter = ["estado", "grupo"]
    autocomplete_fields = ["grupo"]


@admin.register(Limpieza)
class LimpiezaAdmin(PublicacionAdmin, IntegridadAdmin, admin.ModelAdmin):
    list_display = ["inicio", "fin", "grupo", "estado"]
    list_filter = ["estado", "grupo"]
    search_fields = ["grupo__nombre"]
    autocomplete_fields = ["grupo"]
    date_hierarchy = "inicio"


@admin.register(Responsabilidad)
class ResponsabilidadAdmin(IntegridadAdmin, admin.ModelAdmin):
    list_display = ["titulo", "persona", "activo"]
    list_filter = ["activo"]
    search_fields = ["titulo", "persona__nombre"]
    autocomplete_fields = ["persona"]
