from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.contrib.auth.views import LoginView, LogoutView
from django.urls import path

from . import views

admin.site.site_header = "Administración de la Cartelera"
admin.site.site_title = "Cartelera Digital"
admin.site.index_title = "Administración"

urlpatterns = [
    path("", views.inicio, name="inicio"),
    path("admin/", admin.site.urls),
    path(
        "cuenta/ingresar/",
        LoginView.as_view(template_name="registration/login.html"),
        name="login",
    ),
    path("cuenta/salir/", LogoutView.as_view(), name="logout"),
    path("api/estado/", views.estado, name="estado"),
    path("api/sesion/", views.sesion, name="sesion"),
    path("api/comprobacion/", views.comprobacion, name="comprobacion"),
]

# Solo para probar el compilado localmente. En producción lo sirve el servidor web.
if settings.DEBUG:
    urlpatterns += static("/assets/", document_root=settings.FRONTEND_DIST / "assets")

