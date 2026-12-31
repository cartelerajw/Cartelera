import json

from django.db import connection
from django.utils.crypto import salted_hmac
from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from congregacion.traslados import habilitado
from predicacion.models import Lugar
from predicacion.permisos_lugares import puede_lugar
from .accesos import administra_accesos
from .avisos_asignaciones import puede_avisar_reuniones, puede_avisar_salidas
from .instancia import actual
from .mapa import puede_consultar_mapa
from .panel import MODULOS, PUBLICACION_LOTE, catalogos_exhibidores, permitido
from .publicacion import puede_publicar


def _clave_recuperacion(usuario, seccion, *, crear, editar, publicar, privadas):
    # Debe sobrevivir al cierre de sesión, pero no servir en otra instalación,
    # sede o cuenta, ni con permisos distintos sobre el mismo programa.
    base = connection.settings_dict
    sede = actual()
    contexto = [
        base["HOST"], str(base["PORT"]), base["NAME"], sede.esquema, sede.prueba,
        usuario.pk, usuario.date_joined.isoformat(), crear, editar, publicar, privadas,
    ]
    # Mantener el contexto original de las copias de reuniones ya guardadas.
    if seccion == "predicacion":
        contexto.extend([
            usuario.has_perm("predicacion.retirar_salidas"),
            usuario.has_perm("predicacion.quitar_salidas_borrador"),
        ])
    return salted_hmac(
        f"cartelera.{seccion}.recuperacion_local.v1",
        json.dumps(contexto),
        algorithm="sha256",
    ).hexdigest()


def acciones_panel(user):
    """Aplicar las mismas condiciones de los editores en el menú y en los pendientes."""
    edicion = {
        nombre: permitido(user, config[0], "view")
        and permitido(user, config[0], "change")
        for nombre, config in MODULOS.items()
    }
    creacion = {
        nombre: permitido(user, config[0], "view")
        and permitido(user, config[0], "add")
        for nombre, config in MODULOS.items()
    }
    recursos_reunion = user.has_perm("congregacion.view_persona") and all(
        permitido(user, MODULOS[nombre][0], accion)
        for nombre in ("partes", "asignaciones", "apoyos")
        for accion in ("view", "add", "change")
    )
    recursos_salida = puede_lugar(user, "view", Lugar.Uso.PREDICACION) and user.has_perms(
        [
            "congregacion.view_persona",
            "predicacion.view_territorio",
            "predicacion.change_salida",
        ]
    )
    edicion["reuniones"] &= recursos_reunion
    creacion["reuniones"] &= recursos_reunion
    edicion["salidas"] &= recursos_salida
    creacion["salidas"] &= recursos_salida
    recursos_exhibidores = catalogos_exhibidores(user)
    edicion["exhibidores"] &= recursos_exhibidores
    creacion["exhibidores"] &= recursos_exhibidores
    return edicion, creacion


def permisos_participaciones(user, edicion=None):
    """Coordinar respuestas no habilita el acceso a teléfonos ni al correo."""
    if edicion is None:
        edicion, _ = acciones_panel(user)
    return {
        "reuniones": edicion["reuniones"] or puede_avisar_reuniones(user),
        "salidas": edicion["salidas"] or puede_avisar_salidas(user),
        "exhibidores": edicion["exhibidores"],
    }


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def permisos(request):
    edicion, creacion = acciones_panel(request.user)
    publicacion = {
        nombre: puede_publicar(request.user, MODULOS[nombre][0])
        for nombre in PUBLICACION_LOTE
    }
    privadas = request.user.has_perm("reuniones.consultar_acceso_virtual")
    privadas_salidas = request.user.has_perm("predicacion.consultar_informacion_privada")
    recuperacion = {}
    if creacion["reuniones"] or edicion["reuniones"]:
        recuperacion["clave_recuperacion"] = _clave_recuperacion(
            request.user, "vida_ministerio", crear=creacion["reuniones"], editar=edicion["reuniones"],
            publicar=publicacion["reuniones"], privadas=privadas,
        )
    if edicion["salidas"]:
        recuperacion["clave_recuperacion_salidas"] = _clave_recuperacion(
            request.user, "predicacion", crear=creacion["salidas"], editar=edicion["salidas"],
            publicar=publicacion["salidas"], privadas=privadas_salidas,
        )
    return Response(
        {
            "administracion": request.user.is_staff,
            "accesos": administra_accesos(request.user),
            "avisos_reuniones": puede_avisar_reuniones(request.user),
            "avisos_salidas": puede_avisar_salidas(request.user),
            "participaciones": permisos_participaciones(request.user, edicion),
            "retiro": {
                "reuniones": request.user.has_perm("reuniones.retirar_programa"),
                "salidas": request.user.has_perm("predicacion.retirar_salidas"),
            },
            "publicacion": publicacion,
            **recuperacion,
            **({"traslados": True} if habilitado(request.user) else {}),
            "edicion": edicion,
            "creacion": creacion,
            "mapa_actividad": puede_consultar_mapa(request.user),
            "predicacion_privada": privadas_salidas,
            "reuniones_privadas": privadas,
            "borradores": request.user.has_perm("predicacion.view_salida"),
        }
    )
