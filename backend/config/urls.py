from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.contrib.auth.views import LoginView, LogoutView
from django.urls import path
from django.utils.functional import lazy
from .instancia import actual
from .forms import FormularioIngreso
from congregacion.traslados import gestionar

from . import views
from . import cartelera
from . import panel
from . import planillas
from . import mapa
from . import editor_reuniones
from . import editor_predicacion
from . import editor_exhibidores
from . import editor_manzanas
from . import editor_limites
from . import importar_guia
from . import coincidencias
from . import participaciones
from . import cuenta_propia, preferencias_avisos
from .avisos_asignaciones import avisos_reunion, avisos_salida
from . import historial_asignaciones
from . import historial_cambios
from predicacion.telefonos import consultar as telefonos_salida
from predicacion import trabajo
from .permisos import permisos
from .pendientes import pendientes
from .accesos import accesos
from .pdf_programa import programa_predicacion

admin.site.site_header = lazy(lambda: f"Administración de la Cartelera · {actual().perfil['nombre']}", str)()
admin.site.site_title = lazy(lambda: f"Cartelera Digital · {actual().perfil['nombre']}", str)()
admin.site.index_title = "Administración"

urlpatterns = [
    path("", views.inicio, name="inicio"),
    path("panel/", views.inicio, name="panel"),
    path("api/historial-cambios/", historial_cambios.consultar),
    path("api/editores/reuniones/", editor_reuniones.lista),
    path("api/editores/reuniones/guia/", importar_guia.analizar),
    path("api/editores/reuniones/coincidencias/", coincidencias.consultar),
    path("api/editores/reuniones/<int:pk>/avisos/", avisos_reunion),
    path("api/editores/predicacion/<int:pk>/avisos/", avisos_salida),
    path("api/personas/<int:pk>/asignaciones/", historial_asignaciones.consultar),
    path("api/editores/reuniones/previsualizar/", editor_reuniones.previsualizar),
    path("api/editores/reuniones/<int:pk>/", editor_reuniones.detalle),
    path("api/editores/predicacion/", editor_predicacion.editor),
    path("api/editores/predicacion/coincidencias/", coincidencias.consultar_salidas),
    path("api/editores/exhibidores/", editor_exhibidores.lista),
    path("api/editores/exhibidores/contactos/", editor_exhibidores.contactos),
    path("api/editores/exhibidores/<int:pk>/", editor_exhibidores.guardar),
    path("api/editores/manzanas/", editor_manzanas.editor),
    path("api/editores/limites/", editor_limites.editor),
    path("api/panel/", panel.tareas, name="panel_tareas"),
    path("api/panel/pendientes/", pendientes, name="panel_pendientes"),
    path("api/planillas/<str:seccion>/", planillas.importar, name="importar_planilla"),
    path("api/panel/exhibidores/editar-lote/", editor_exhibidores.editar_lote),
    path("api/panel/personas/nombramiento/", panel.asignar_nombramiento, name="panel_asignar_nombramiento"),
    path("api/panel/anuncios/importar-pdf/", panel.importar_pdf_anuncio, name="panel_importar_pdf_anuncio"),
    path("api/panel/<str:nombre>/publicar/", panel.publicar_borradores, name="panel_publicar_borradores"),
    path("api/panel/<str:nombre>/", panel.lista, name="panel_lista"),
    path("api/panel/<str:nombre>/<int:pk>/", panel.editar, name="panel_editar"),
    path("admin/traslados/", admin.site.admin_view(gestionar), name="traslados"),
    path("admin/", admin.site.urls),
    path(
        "cuenta/ingresar/",
        LoginView.as_view(template_name="registration/login.html", authentication_form=FormularioIngreso),
        name="login",
    ),
    path("cuenta/salir/", LogoutView.as_view(), name="logout"),
    path("cuenta/contrasena/", cuenta_propia.propia, {"modo": "cambiar"}, name="cambiar_clave"),
    path("cuenta/codigo/", cuenta_propia.propia, {"modo": "codigo"}, name="codigo_recuperacion"),
    path("cuenta/recuperar/", cuenta_propia.recuperar, name="recuperar_clave"),
    path("cuenta/contrasena/lista/", cuenta_propia.resultado, {"modo": "cambiada"}, name="clave_cambiada"),
    path("cuenta/recuperar/lista/", cuenta_propia.resultado, {"modo": "recuperada"}, name="clave_recuperada"),
    path("api/estado/", views.estado, name="estado"),
    path("api/sesion/", views.sesion, name="sesion"),
    path("api/comprobacion/", views.comprobacion, name="comprobacion"),
    path("api/salidas/", cartelera.salidas, name="salidas"),
    path("api/salidas/<int:pk>/telefonos/", telefonos_salida, name="telefonos_salida"),
    path("api/salidas/<int:pk>/trabajo/", trabajo.registrar, name="trabajo_salida"),
    path("api/trabajos/exportar/", trabajo.exportar, name="exportar_trabajos"),
    path("api/salidas/pdf/", programa_predicacion, name="programa_pdf"),
    path("api/borradores/", cartelera.borradores, name="borradores"),
    path("api/exhibidores/", cartelera.exhibidores, name="exhibidores"),
    path("api/reuniones/", cartelera.reuniones, name="reuniones"),
    path(
        "api/reuniones/siguiente/",
        cartelera.siguiente_reunion,
        name="siguiente_reunion",
    ),
    path("api/limpieza/", cartelera.limpieza, name="limpieza"),
    path("api/agasajo/", cartelera.agasajo, name="agasajo"),
    path("api/anuncios/", cartelera.anuncios, name="anuncios"),
    path("api/anuncios/<int:pk>/pdf/", cartelera.anuncio_pdf, name="anuncio_pdf"),
    path("api/grupos/", cartelera.grupos, name="grupos"),
    path("api/grupos/<int:pk>/fichas/", cartelera.fichas_grupo, name="fichas_grupo"),
    path("api/fichas/<int:pk>/", cartelera.ficha_integrante, name="ficha_integrante"),
    path("api/precursores/", cartelera.precursores, name="precursores"),
    path(
        "api/responsabilidades/", cartelera.responsabilidades, name="responsabilidades"
    ),
    path("api/territorios/", cartelera.territorios, name="territorios"),
    path("api/territorios/actividad/", mapa.actividad, name="mapa_actividad"),
    path("api/mi-ficha/", cartelera.mi_ficha, name="mi_ficha"),
    path("api/mi-ficha/avisos/", preferencias_avisos.guardar),
    path("api/mi-ficha/participacion/", participaciones.responder),
    path("api/participaciones/<str:seccion>/<int:pk>/", participaciones.consultar),
    path("api/permisos/", permisos, name="permisos"),
    path("api/accesos/", accesos, name="accesos"),
    path("api/privado/<str:conjunto>/<int:pk>/", cartelera.privado, name="privado"),
]

# Solo para probar el compilado localmente. En producción lo sirve el servidor web.
for pagina in (
    "predicacion.html",
    "vida-y-ministerio.html",
    "reunion-publica.html",
    "limpieza.html",
    "publicadores.html",
    "precursores.html",
    "responsabilidades.html",
    "conductores.html",
    "exhibidores.html",
    "datos-publicadores.html",
    "territorios/",
    "territorios/index.html",
    "territorios/mapa.html",
):
    urlpatterns.append(path(pagina, views.inicio))

if settings.DEBUG:
    urlpatterns += static("/assets/", document_root=settings.FRONTEND_DIST / "assets")
