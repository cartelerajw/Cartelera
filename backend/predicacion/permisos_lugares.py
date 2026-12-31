"""Permisos del catálogo. Los permisos generales anteriores abarcan las dos actividades."""

from .models import Lugar


ACTIVIDADES = (Lugar.Uso.PREDICACION, Lugar.Uso.EXHIBIDORES)


def usos_permitidos(user, accion):
    if not user or not user.is_authenticated or not user.is_active or accion not in ("view", "add", "change", "delete"):
        return ()

    def autorizado(permiso, uso):
        codigo = f"predicacion.{permiso}_lugar"
        return user.has_perm(codigo) or user.has_perm(f"{codigo}_{uso}")

    usos = tuple(
        uso for uso in ACTIVIDADES
        if autorizado("view", uso) and (accion == "view" or autorizado(accion, uso))
    )
    # Un punto compartido se puede consultar desde cualquiera de las listas.
    # Editarlo, desactivarlo o reclasificarlo afecta a las dos actividades.
    if len(usos) == len(ACTIVIDADES):
        usos += (Lugar.Uso.AMBOS,)
        if accion != "add":
            usos += (Lugar.Uso.PENDIENTE,)
    elif usos and accion == "view":
        usos += (Lugar.Uso.AMBOS,)
    return usos


def puede_lugar(user, accion, uso):
    return uso in usos_permitidos(user, accion)


def accesos_panel(user):
    """La consulta para elegir un lugar no habilita por sí sola su administración."""
    visibles = usos_permitidos(user, "view")
    altas = usos_permitidos(user, "add")
    cambios = usos_permitidos(user, "change")
    return {
        uso: {"crear": uso in altas, "editar": uso in cambios}
        for uso in ACTIVIDADES if uso in visibles and (user.is_staff or uso in altas or uso in cambios)
    }
