"""Campos privados de predicación; los teléfonos por manzana tienen otra política."""

from rest_framework.exceptions import PermissionDenied

CAMPOS_SALIDA = {
    "notas_privadas",
    "telefono_conductor",
    "telefono_auxiliar",
    "acceso_virtual",
}
CAMPOS = {
    "salida": CAMPOS_SALIDA,
    "lugar": {"direccion", "enlace"},
    "territorio": {"enlace_casa", "enlace_telefonos"},
    "trabajoterritorial": {"notas"},
    "restriccionvisita": {"direccion", "notas"},
}


def autorizado(user):
    return bool(
        user
        and user.is_authenticated
        and user.has_perm("predicacion.consultar_informacion_privada")
    )


def campos(model):
    return (
        CAMPOS.get(model._meta.model_name, set())
        if model._meta.app_label == "predicacion"
        else set()
    )


def comprobar(user, datos, model):
    if campos(model).intersection(datos) and not autorizado(user):
        raise PermissionDenied("No tienes permiso para enviar información restringida.")
