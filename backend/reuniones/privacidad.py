"""Única política para el acceso virtual de reuniones, sin conceder permisos."""

from rest_framework.exceptions import PermissionDenied


def puede_consultar_acceso(user):
    return bool(
        user
        and user.is_authenticated
        and user.has_perm("reuniones.consultar_acceso_virtual")
    )


def comprobar_campo_privado(user, datos):
    # Rechazar incluso un valor vacío o idéntico: no comparar secretos ni
    # interpretar un campo enviado sin permiso como una orden inocua.
    if "acceso_virtual" in datos and not puede_consultar_acceso(user):
        raise PermissionDenied("No tienes permiso para enviar información restringida.")
