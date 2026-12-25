from congregacion.models import Persona, TipoNombramiento
from congregacion.habilitados import admite_lista, clave_puesto, error_lista, listas_por_prefijos
from django.core.exceptions import ValidationError
from .models import RequisitoPuesto


def requisitos_puestos(tipo):
    reglas = dict(RequisitoPuesto.objects.filter(tipo=tipo)
                .exclude(requisito=RequisitoPuesto.Requisito.CUALQUIERA)
                .values_list("rol", "requisito"))
    if not reglas:
        return {}
    nombres = dict(TipoNombramiento.objects.values_list("codigo", "nombre"))
    nombres["nombrado"] = f"{nombres.get('anciano', 'Anciano')} o {nombres.get('siervo_ministerial', 'Siervo ministerial')}"
    return {rol: (codigo, nombres.get(codigo, "nombramiento requerido")) for rol, codigo in reglas.items()}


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
    requisito, nombre = requisitos.get(rol.strip().lower(), (None, None))
    if requisito and not cumple_requisito(persona, requisito):
        return f"{rol}: selecciona a alguien con el nombramiento de {nombre.lower()} activo."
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
