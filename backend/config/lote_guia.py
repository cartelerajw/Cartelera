"""Alta conjunta de reuniones nuevas de la Guía, sin asignar responsables."""

from datetime import timedelta

from django.contrib.admin.models import ADDITION, LogEntry
from django.core.exceptions import ValidationError as ErrorModelo
from rest_framework.exceptions import PermissionDenied, ValidationError

from reuniones.models import Apoyo, Asignacion, Parte, Reunion
from reuniones.publicacion import auditar_clasificacion, mensajes_revision
from .editor_reuniones import Entrada, ids_validos
from .panel import permitido


def _preparar_semana(entrada):
    formulario = Entrada(data=entrada)
    formulario.is_valid(raise_exception=True)
    datos = formulario.validated_data
    if (
        datos.pop("accion") != "borrador"
        or datos["tipo"] != "entre_semana"
        or datos.pop("apoyos")
        or "acceso_virtual" in datos
    ):
        raise ValidationError("La Guía solo admite borradores de Vida y Ministerio sin apoyos ni acceso virtual.")

    actividades = datos.pop("partes")
    ids_validos(actividades, {})
    programa = Reunion(estado="borrador", **datos)
    programa.full_clean()
    partes, puestos = [], []
    for orden, actividad in enumerate(actividades, 1):
        asignaciones = actividad.pop("asignaciones")
        ids_validos(asignaciones, {})
        parte = Parte(reunion=programa, orden=orden, **actividad)
        # Los padres son nuevos y el orden es correlativo. Entrada y clean()
        # validan las duraciones. PostgreSQL aplica las restricciones al insertar.
        parte.full_clean(exclude=["reunion"], validate_constraints=False)
        partes.append(parte)
        for datos_puesto in asignaciones:
            if datos_puesto["persona"] is not None or datos_puesto.get("orador_externo"):
                raise ValidationError("Los puestos de la Guía deben quedar sin responsable.")
            puesto = Asignacion(parte=parte, **datos_puesto)
            puesto.full_clean(exclude=["parte"], validate_constraints=False)
            puestos.append(puesto)
    return programa, partes, puestos


def crear_borradores(usuario, entradas, *, mensaje):
    """El importador mantiene el bloqueo y la transacción desde la comprobación de semanas."""
    if not permitido(usuario, Reunion, "add") or not all(
        permitido(usuario, modelo, accion)
        for modelo in (Parte, Asignacion, Apoyo)
        for accion in ("add", "change")
    ):
        raise PermissionDenied("Faltan permisos para guardar actividades y asignaciones.")

    programas, partes, puestos = [], [], []
    for entrada in entradas:
        try:
            programa, actividades, asignaciones = _preparar_semana(entrada)
        except (ValidationError, ErrorModelo) as exc:
            errores = mensajes_revision(exc.detail) if isinstance(exc, ValidationError) else exc.messages
            fecha = entrada["fecha"]
            lunes = fecha - timedelta(days=fecha.weekday())
            raise ValidationError(f"Semana del {lunes:%d/%m/%Y} · {' '.join(errores)}") from exc
        programas.append(programa)
        partes.extend(actividades)
        puestos.extend(asignaciones)

    # PostgreSQL devuelve los ID en cada alta. Django los toma de las
    # instancias relacionadas al preparar el siguiente grupo de filas.
    Reunion.objects.bulk_create(programas)
    Parte.objects.bulk_create(partes)
    Asignacion.objects.bulk_create(puestos)
    for puesto in puestos:
        auditar_clasificacion(usuario, puesto, None)
    LogEntry.objects.log_actions(
        user_id=usuario.pk,
        queryset=[*programas, *partes, *puestos],
        action_flag=ADDITION,
        change_message=mensaje,
    )
    return programas
