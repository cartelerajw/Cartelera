from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from predicacion.models import Lugar
from predicacion.permisos_lugares import puede_lugar
from .mapa import puede_consultar_mapa
from .panel import MODULOS, PUBLICACION_LOTE, catalogos_exhibidores, permitido
from .publicacion import puede_publicar
from django.views.decorators.cache import never_cache
from congregacion.traslados import habilitado
from .accesos import administra_accesos


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def permisos(request):
    edicion = {
        nombre: permitido(request.user, config[0], "view")
        and permitido(request.user, config[0], "change")
        for nombre, config in MODULOS.items()
    }
    creacion = {
        nombre: permitido(request.user, config[0], "view")
        and permitido(request.user, config[0], "add")
        for nombre, config in MODULOS.items()
    }
    recursos_reunion = request.user.has_perm("congregacion.view_persona") and all(
        permitido(request.user, MODULOS[nombre][0], accion)
        for nombre in ("partes", "asignaciones", "apoyos")
        for accion in ("view", "add", "change")
    )
    recursos_salida = puede_lugar(request.user, "view", Lugar.Uso.PREDICACION) and request.user.has_perms(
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
    recursos_exhibidores = catalogos_exhibidores(request.user)
    edicion["exhibidores"] &= recursos_exhibidores
    creacion["exhibidores"] &= recursos_exhibidores
    return Response(
        {
            "administracion": request.user.is_staff,
            "accesos": administra_accesos(request.user),
            "retiro": {
                "reuniones": request.user.has_perm("reuniones.retirar_programa"),
                "salidas": request.user.has_perm("predicacion.retirar_salidas"),
            },
            "publicacion": {
                nombre: puede_publicar(request.user, MODULOS[nombre][0])
                for nombre in PUBLICACION_LOTE
            },
            **({"traslados": True} if habilitado(request.user) else {}),
            "edicion": edicion,
            "creacion": creacion,
            "mapa_actividad": puede_consultar_mapa(request.user),
            "predicacion_privada": request.user.has_perm(
                "predicacion.consultar_informacion_privada"
            ),
            "reuniones_privadas": request.user.has_perm(
                "reuniones.consultar_acceso_virtual"
            ),
            "borradores": request.user.has_perm("predicacion.view_salida"),
        }
    )
