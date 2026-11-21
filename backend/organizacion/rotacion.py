"""Propuestas de limpieza sin persistencia ni inferencia desde semanas guardadas."""
from datetime import date, timedelta

from django.core.exceptions import ValidationError

from congregacion.models import Grupo


ANCLA = date(2026, 11, 16)
CICLO = tuple(f"Grupo {numero}" for numero in range(1, 6))


def semana(fecha):
    inicio = fecha - timedelta(days=fecha.weekday())
    return inicio, inicio + timedelta(days=6)


def nombre_grupo(fecha):
    inicio, _ = semana(fecha)
    return CICLO[((inicio - ANCLA).days // 7) % len(CICLO)]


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
