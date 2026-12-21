from unicodedata import normalize, combining

from .models import ListaHabilitados


GRUPOS = {
    "grupo.superintendente": "Grupos · Superintendente",
    "grupo.auxiliar": "Grupos · Auxiliar",
}
PRECURSORES = {
    "precursor.regular": "Precursores · Regular",
    "precursor.auxiliar": "Precursores · Auxiliar",
}
ORACIONES = {
    "oracion", "oraciones", "oracion inicial", "oracion final",
    "oracion de apertura", "oracion de cierre", "oracion de conclusion",
}
EQUIVALENCIAS = {
    "entre_semana": {
        "estudiante": {"estudiante", "estudiante 1", "estudiante 2"},
        "ayudante": {"ayudante", "ayudante 1", "ayudante 2"},
    },
    "publica": {
        "conductor": {"conductor", "conductor de la atalaya"},
        "lector": {"lector", "lector de la atalaya"},
    },
}
CLAVE_ORACIONES = "reunion.comun.oracion"
CLAVE_MICROFONOS = "apoyo.microfonos"


def normalizar_rol(rol):
    texto = "".join(c for c in normalize("NFD", rol.lower()) if not combining(c))
    return " ".join(texto.split())


def admite_lista(clave):
    if clave.startswith("responsabilidad."):
        return False
    if not clave.startswith("reunion."):
        return True
    _, tipo, rol = clave.split(".", 2)
    rol = normalizar_rol(rol)
    return (
        tipo != "especial"
        and not rol.startswith(("orador", "oradora"))
        and not (tipo == "entre_semana" and rol in {"presidente", "presidencia"})
    )


def clave_puesto(tipo, rol):
    normalizado = normalizar_rol(rol)
    if normalizado in ORACIONES:
        return CLAVE_ORACIONES
    for familia, variantes in EQUIVALENCIAS.get(tipo, {}).items():
        if normalizado in variantes:
            return f"reunion.{tipo}.{familia}"
    return f"reunion.{tipo}.{rol.strip().lower()}"


def clave_canonica(clave):
    if clave in ("apoyo.microfono_1", "apoyo.microfono_2"):
        return CLAVE_MICROFONOS
    if clave.startswith("reunion."):
        _, tipo, rol = clave.split(".", 2)
        return clave_puesto(tipo, rol)
    return clave


def variantes_puesto(tipo, listas):
    prefijo = f"reunion.{tipo}."
    roles = {clave.removeprefix(prefijo) for clave in listas if clave.startswith(prefijo)}
    if tipo != "especial" and CLAVE_ORACIONES in listas:
        roles.update(ORACIONES)
    for familia, variantes in EQUIVALENCIAS.get(tipo, {}).items():
        if clave_puesto(tipo, familia) in listas:
            roles.update(variantes)
    return roles


def etiqueta_rol(clave):
    from reuniones.models import Apoyo, Reunion

    fijas = dict(ListaHabilitados.ROL_CHOICES) | GRUPOS | PRECURSORES | {
        CLAVE_ORACIONES: "Reuniones · Oraciones",
        CLAVE_MICROFONOS: "Audio, video y acomodadores · Micrófonos",
    }
    if clave in fijas:
        return fijas[clave]
    prefijo, _, sufijo = clave.partition(".")
    if prefijo == "apoyo":
        opciones = dict(Apoyo._meta.get_field("funcion").choices)
        return f"Audio, video y acomodadores · {opciones.get(sufijo, sufijo)}"
    if prefijo == "reunion":
        tipo, _, rol = sufijo.partition(".")
        opciones = dict(Reunion._meta.get_field("tipo").choices)
        return f"{opciones.get(tipo, tipo)} · {rol.capitalize()}"
    if prefijo == "responsabilidad":
        return f"Responsabilidades · {sufijo.capitalize()}"
    return clave


def opciones_roles():
    from reuniones.models import Apoyo, Asignacion, RequisitoPuesto, Reunion

    claves = dict.fromkeys(dict(ListaHabilitados.ROL_CHOICES) | GRUPOS | PRECURSORES)
    for funcion, _ in Apoyo._meta.get_field("funcion").choices:
        claves[clave_canonica(f"apoyo.{funcion}")] = None
    iniciales = {
        "entre_semana": ("Oración", "Estudiante", "Ayudante"),
        "publica": ("Presidente", "Conductor", "Lector"),
        "especial": (),
    }
    for tipo, _ in Reunion._meta.get_field("tipo").choices:
        for rol in iniciales[tipo]:
            claves[clave_puesto(tipo, rol)] = None
    for tipo, rol in Asignacion.objects.values_list("parte__reunion__tipo", "rol").distinct():
        if admite_lista(f"reunion.{tipo}.{rol}"):
            claves[clave_puesto(tipo, rol)] = None
    for tipo, rol in RequisitoPuesto.objects.values_list("tipo", "rol"):
        if admite_lista(f"reunion.{tipo}.{rol}"):
            claves[clave_puesto(tipo, rol)] = None
    claves.update(dict.fromkeys(
        clave_canonica(rol) for rol in ListaHabilitados.objects.values_list("rol", flat=True)
        if admite_lista(rol)
    ))
    return sorted(((clave, etiqueta_rol(clave)) for clave in claves), key=lambda opcion: opcion[1].casefold())


def listas_por_prefijos(*prefijos, agrupar_puestos=False):
    from django.db.models import Q

    filtro = Q()
    for prefijo in prefijos:
        filtro |= Q(rol__startswith=prefijo)
    if agrupar_puestos:
        filtro |= Q(rol__startswith="reunion.")
    listas = {
        lista.rol: {p.pk for p in lista.personas.all() if p.activo}
        for lista in ListaHabilitados.objects.filter(filtro).prefetch_related("personas")
        if admite_lista(lista.rol)
    }
    if not agrupar_puestos:
        return listas
    agrupadas = {}
    for clave, personas in listas.items():
        canonica = clave_canonica(clave)
        if canonica in listas:
            agrupadas[canonica] = listas[canonica]
        elif canonica in agrupadas:
            agrupadas[canonica] &= personas
        else:
            agrupadas[canonica] = personas
    return agrupadas


def error_lista(clave, persona, listas=None):
    if not persona:
        return None
    canonica = clave_canonica(clave)
    if listas is None and canonica == CLAVE_MICROFONOS:
        listas = listas_por_prefijos("apoyo.", agrupar_puestos=True)
    if listas is None:
        lista = ListaHabilitados.objects.filter(rol=clave).first()
        if not lista:
            return None
        permitido = persona.activo and lista.personas.filter(pk=persona.pk).exists()
    else:
        permitido = canonica not in listas or persona.pk in listas[canonica]
    if not permitido:
        return "Selecciona una persona de la lista de habilitados para esta función."
    return None


def validar_cambio_lista(obj, clave, campo, *contexto):
    from django.core.exceptions import ValidationError

    persona = getattr(obj, campo, None)
    error = error_lista(clave, persona)
    if not error:
        return
    valores = {campo + "_id": persona.pk, **{f: getattr(obj, f) for f in contexto}}
    if not type(obj).objects.filter(pk=obj.pk, **valores).exists():
        raise ValidationError({campo: error})
