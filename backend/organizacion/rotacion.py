"""Ciclos semanales y propuestas sin persistencia."""
from datetime import date, timedelta

from django.core.exceptions import ValidationError

from congregacion.models import Grupo


ANCLA = date(2026, 11, 16)
CICLO = tuple(f"Grupo {numero}" for numero in range(1, 6))
ANCLA_AGASAJO = date(2026, 11, 29)
CICLO_AGASAJO = tuple(f"Grupo {numero}" for numero in (1, 4, 3, 5, 2))
INICIO_LIMPIEZA_PUBLICA = date(2026, 12, 7)


def semana(fecha):
    inicio = fecha - timedelta(days=fecha.weekday())
    return inicio, inicio + timedelta(days=6)


def nombre_grupo(fecha):
    inicio, _ = semana(fecha)
    return CICLO[((inicio - ANCLA).days // 7) % len(CICLO)]


def completar_rotacion(registros, desde, hasta, modelo):
    from .models import Limpieza

    limpieza = modelo is Limpieza
    if limpieza:
        inicio = max(desde, INICIO_LIMPIEZA_PUBLICA)
        inicio -= timedelta(days=inicio.weekday())
        nombres = CICLO
    else:
        al_domingo = 6 - desde.weekday()
        if (hasta - desde).days < al_domingo:
            return registros
        inicio = max(desde + timedelta(days=al_domingo), ANCLA_AGASAJO)
        nombres = CICLO_AGASAJO
    if inicio > hasta:
        return registros
    catalogo = {}
    for grupo in Grupo.objects.filter(
        nombre__iregex=r"^Grupo [1-5]$"
    ).select_related("superintendente", "auxiliar"):
        catalogo.setdefault(grupo.nombre.casefold(), []).append(grupo)

    calendario = list(registros)
    while inicio <= hasta:
        fin = inicio + timedelta(days=min(6, (date.max - inicio).days)) if limpieza else inicio
        nombre = nombre_grupo(inicio) if limpieza else nombres[((inicio - ANCLA_AGASAJO).days // 7) % len(nombres)]
        grupos = catalogo.get(nombre.casefold(), [])
        cubierto = any(
            (r.inicio <= fin and r.fin >= inicio) if limpieza else r.fecha == inicio
            for r in registros
        )
        if not cubierto and len(grupos) == 1 and grupos[0].activo:
            fechas = {"inicio": inicio, "fin": fin} if limpieza else {"fecha": inicio}
            # ID estable para el renderizado. Esta fila se calcula y nunca se guarda.
            calendario.append(modelo(pk=-inicio.toordinal(), grupo=grupos[0], estado="publicado", **fechas))
        if (hasta - inicio).days < 7:
            break
        inicio += timedelta(days=7)
    return sorted(calendario, key=lambda r: (r.inicio if limpieza else r.fecha, r.pk))


def datos_grupo(grupo):
    return {
        "id": grupo.pk,
        "nombre": grupo.nombre,
        "superintendente": str(grupo.superintendente) if grupo.superintendente else None,
        "auxiliar": str(grupo.auxiliar) if grupo.auxiliar else None,
    }


def proponer(fecha):
    inicio, fin = semana(fecha)
    nombre = nombre_grupo(inicio)
    grupos = list(Grupo.objects.filter(nombre__iexact=nombre).select_related(
        "superintendente", "auxiliar"
    ))
    if len(grupos) != 1 or not grupos[0].activo:
        raise ValidationError(
            f"No se puede proponer la limpieza: {nombre} falta, está inactivo "
            "o su nombre no es inequívoco. Revisa el catálogo; no se eligió otro grupo."
        )
    # La consulta no crea, publica ni sustituye registros existentes.
    from .models import Limpieza

    return {
        "inicio": inicio,
        "fin": fin,
        "grupo": datos_grupo(grupos[0]),
        "existentes": list(Limpieza.objects.filter(
            inicio__lte=fin, fin__gte=inicio
        ).values("id", "inicio", "fin", "estado")),
    }
