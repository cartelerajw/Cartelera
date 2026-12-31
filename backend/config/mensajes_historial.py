"""Metadatos para el registro de Django. Nunca copiar el formulario ni sus valores."""

import json

from django.contrib.admin.models import LogEntry
from django.contrib.contenttypes.models import ContentType


EVENTOS = {
    "crear": "Creó", "editar": "Modificó", "publicar": "Publicó", "corregir": "Corrigió",
    "retirar": "Retiró", "cancelar": "Canceló", "eliminar": "Eliminó", "asignar": "Asignó",
    "reemplazar": "Reasignó", "vaciar": "Dejó vacante", "guardar": "Guardó",
}
CAMPOS = {
    "fecha": "fecha", "hora": "hora", "titulo": "título", "notas": "notas",
    "usa_imagenes": "uso de imágenes", "estado": "estado", "tipo": "tipo",
    "acceso_virtual": "acceso virtual", "seccion": "sección", "tipo_actividad": "actividad",
    "texto": "texto", "duracion_minutos": "duración", "orden": "orden",
    "persona": "persona", "rol": "rol", "funcion": "función",
    "nombre": "nombre", "permisos": "permisos", "usuario": "nombre de usuario",
    "activo": "estado de la cuenta", "personal": "acceso a Administración",
    "roles": "roles", "clave": "contraseña",
    "territorios": "territorios", "lugar": "lugar", "encuentro": "punto de encuentro",
    "modalidad": "modalidad", "conductor": "conductor", "auxiliar": "auxiliar",
    "notas_privadas": "notas privadas", "telefono_conductor": "teléfono del conductor",
    "telefono_auxiliar": "teléfono del auxiliar",
}


def mensaje_historial(evento, *, campos=(), reunion=None, fecha=None, orden=None,
                      permisos_agregados=(), permisos_quitados=(), roles_agregados=(),
                      roles_quitados=(), activo=None, personal=None):
    claves = [c for c in campos if c in CAMPOS]
    if evento == "editar" and not claves:
        evento = "guardar"
    datos = {"evento": evento, "campos": claves}
    for clave, valor in (
        ("reunion", reunion), ("fecha", fecha.isoformat() if fecha else None),
        ("orden", orden), ("activo", activo), ("personal", personal),
    ):
        if valor is not None:
            datos[clave] = valor
    for clave, valores in (
        ("permisos_agregados", permisos_agregados), ("permisos_quitados", permisos_quitados),
        ("roles_agregados", roles_agregados), ("roles_quitados", roles_quitados),
    ):
        if valores:
            datos[clave] = sorted(valores)
    # El administrador de Django lee «changed». El panel solo usa «cartelera».
    etiquetas = [CAMPOS[c] for c in claves] or [EVENTOS[evento]]
    return json.dumps([{"changed": {"fields": etiquetas}, "cartelera": datos}], ensure_ascii=False)


def auditar(user, obj, flag, *, evento, campos=(), reunion=None, fecha=None, orden=None):
    # __str__ puede incluir nombres, textos del programa o consultar relaciones.
    LogEntry.objects.create(
        user_id=user.pk,
        content_type=ContentType.objects.get_for_model(obj),
        object_id=str(obj.pk),
        object_repr=f"{obj._meta.verbose_name} {obj.pk}",
        action_flag=flag,
        change_message=mensaje_historial(
            evento, campos=campos, reunion=reunion, fecha=fecha, orden=orden
        ),
    )
