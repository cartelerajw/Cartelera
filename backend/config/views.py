"""Comprobaciones de la base del proyecto; no contienen datos operativos."""

from django.conf import settings
from .instancia import actual
from django.db import DatabaseError, connection
from django.http import HttpResponse
from django.shortcuts import render
from django.utils import timezone
from django.views.decorators.csrf import ensure_csrf_cookie
from django.views.decorators.cache import never_cache
from django.views.decorators.http import require_GET
from rest_framework.decorators import (
    api_view,
    authentication_classes,
    permission_classes,
)
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response


@require_GET
def inicio(request):
    if (settings.FRONTEND_DIST / "index.html").is_file():
        # El compilado de Vite es un archivo público, sin variables de plantilla.
        # Leerlo evita conservar referencias a hashes anteriores tras compilar.
        response = HttpResponse(
            (settings.FRONTEND_DIST / "index.html").read_bytes(),
            content_type="text/html; charset=utf-8",
        )
        response["Cache-Control"] = "no-cache"
        return response
    if settings.DEBUG:
        return render(request, "inicio_desarrollo.html")
    return render(request, "no_disponible.html", status=503)


@api_view(["GET"])
@authentication_classes([])
@permission_classes([AllowAny])
def estado(request):
    # Debe informar una caída de PostgreSQL sin intentar leer sesiones de esa base.
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
            disponible = cursor.fetchone() == (1,)
    except DatabaseError:
        disponible = False

    return Response(
        {
            "aplicacion": f"Cartelera Digital — {actual().perfil['nombre']}",
            "mensaje": "Django responde correctamente.",
            "base_de_datos": {
                "motor": "PostgreSQL",
                "disponible": disponible,
            },
        },
        status=200 if disponible else 503,
    )


@never_cache
@ensure_csrf_cookie
@api_view(["GET"])
@permission_classes([AllowAny])
def sesion(request):
    usuario = None
    if request.user.is_authenticated:
        usuario = {
            "nombre": request.user.get_username(),
            "es_personal": request.user.is_staff,
        }
    datos = {"autenticado": request.user.is_authenticated, "usuario": usuario}
    if request.query_params.get("perfil") == "1":
        datos["cartelera"] = actual().perfil
    return Response(datos)


@api_view(["GET", "POST"])
@permission_classes([IsAdminUser])
def comprobacion(request):
    # Solo escribe en la sesión para comprobar CSRF y persistencia en PostgreSQL.
    # No se crea un modelo ni se altera información de la congregación.
    if request.method == "POST":
        request.session["ultima_comprobacion"] = timezone.now().isoformat()

    return Response(
        {
            "mensaje": (
                "La escritura de comprobación se guardó en tu sesión."
                if request.method == "POST"
                else "Tienes acceso a la comprobación administrativa."
            ),
            "ultima_comprobacion": request.session.get("ultima_comprobacion"),
        }
    )
