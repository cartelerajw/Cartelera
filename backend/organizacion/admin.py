from config.admin_integridad import IntegridadAdmin
from django.contrib import admin
from .models import Limpieza, Responsabilidad


@admin.register(Limpieza)
class LimpiezaAdmin(IntegridadAdmin, admin.ModelAdmin):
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
