from congregacion.models import Persona
from congregacion.habilitados import admite_lista, clave_puesto, error_lista, listas_por_prefijos
from django.core.exceptions import ValidationError
from .models import RequisitoPuesto


def requisitos_puestos(tipo):
    return dict(RequisitoPuesto.objects.filter(tipo=tipo)
                .exclude(requisito=RequisitoPuesto.Requisito.CUALQUIERA)
                .values_list("rol", "requisito"))


def cumple_requisito(persona, requisito):
    if requisito == RequisitoPuesto.Requisito.NOMBRADO:
        return persona.activo and persona.nombramiento in (Persona.Nombramiento.ANCIANO, Persona.Nombramiento.SIERVO)
    return persona.activo and persona.nombramiento == requisito


def error_habilitacion(tipo, rol, persona, requisitos=None, listas=None):
    if persona is None:
        return None
    if requisitos is None:
        requisitos = requisitos_puestos(tipo)
    if listas is None:
        listas = listas_por_prefijos(agrupar_puestos=True)
    requisito = requisitos.get(rol.strip().lower())
    if requisito and not cumple_requisito(persona, requisito):
        if requisito == RequisitoPuesto.Requisito.ANCIANO:
            return f"{rol}: selecciona un anciano activo."
        if requisito == RequisitoPuesto.Requisito.SIERVO:
            return f"{rol}: selecciona un siervo ministerial activo."
        return f"{rol}: selecciona un anciano o siervo ministerial activo."
    if admite_lista(f"reunion.{tipo}.{rol}"):
        return error_lista(clave_puesto(tipo, rol), persona, listas)
    return None


def validar_habilitaciones_registradas(reunion, partes=None):
    requisitos = requisitos_puestos(reunion.tipo)
    listas = listas_por_prefijos("apoyo.", agrupar_puestos=True)
    if not requisitos and not listas:
        return
    from .models import Asignacion

    puestos = Asignacion.objects.filter(parte__reunion=reunion, persona__isnull=False)
    if partes is not None:
        puestos = puestos.filter(parte_id__in=partes)
    for puesto in puestos.select_related("persona"):
        error = error_habilitacion(reunion.tipo, puesto.rol, puesto.persona, requisitos, listas)
        if error:
            raise ValidationError(error)
    for apoyo in reunion.apoyos.select_related("persona"):
        error = error_lista(f"apoyo.{apoyo.funcion}", apoyo.persona, listas)
        if error:
            raise ValidationError(error)
