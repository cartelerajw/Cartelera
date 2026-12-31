"""Regla única de puestos para todas las vías de publicación."""

import json
from django.core.exceptions import ValidationError
from django.contrib.admin.models import CHANGE, LogEntry
from django.contrib.contenttypes.models import ContentType


def mensajes_revision(errores):
    """Mensajes de serializers sin representaciones técnicas de ErrorDetail."""
    if isinstance(errores, dict):
        return [mensaje for campo, valor in errores.items()
                for mensaje in mensajes_revision(valor)]
    if isinstance(errores, (list, tuple)):
        return [mensaje for valor in errores for mensaje in mensajes_revision(valor)]
    return [str(errores)]


def pendientes_puestos(partes):
    errores = []
    for i, parte in enumerate(partes, 1):
        es_dict = isinstance(parte, dict)
        titulo = parte.get("titulo", "") if es_dict else parte.titulo
        orden = parte.get("orden", i) if es_dict else parte.orden
        puestos = parte.get("asignaciones", []) if es_dict else parte.asignaciones.all()
        for j, puesto in enumerate(puestos, 1):
            dic = isinstance(puesto, dict)
            requerido = puesto.get("requerido") if dic else puesto.requerido
            persona = puesto.get("persona") if dic else puesto.persona_id
            rol = puesto["rol"] if dic else puesto.rol
            contexto = f"Actividad {orden} «{titulo}» · Puesto {j} ({rol})"
            invitado = puesto.get("orador_externo") if dic else puesto.orador_externo
            if requerido is True and persona is None and not invitado:
                errores.append({"mensaje": f"{contexto}: puesto requerido sin participante.", "actividad": i - 1, "puesto": j - 1})
    return errores


def validar_puestos(partes):
    errores = pendientes_puestos(partes)
    if errores:
        raise ValidationError([e["mensaje"] for e in errores])


def auditar_clasificacion(user, puesto, anterior, *, parte=None):
    nuevo = puesto.requerido
    if anterior == nuevo:
        return
    etiquetas = {None: "Por definir", True: "Sí", False: "No"}
    mensaje = [
        {
            "changed": {
                "fields": [
                    f"Necesario para publicar: {etiquetas[anterior]} → {etiquetas[nuevo]}"
                ]
            },
            "clasificacion": {"anterior": anterior, "nuevo": nuevo},
        }
    ]
    if parte is not None:
        mensaje[0]["cartelera"] = {
            "reunion": parte.reunion_id, "orden": parte.orden, "fecha": parte.reunion.fecha.isoformat(),
        }
    LogEntry.objects.create(
        user_id=user.pk,
        content_type=ContentType.objects.get_for_model(puesto),
        object_id=str(puesto.pk),
        object_repr=f"Puesto {puesto.pk}",
        action_flag=CHANGE,
        change_message=json.dumps(mensaje, ensure_ascii=False),
    )
