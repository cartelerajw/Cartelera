"""Ciclos semanales y propuestas sin persistencia."""
from datetime import date, timedelta

from config.instancia import actual
from django.core.exceptions import ValidationError

from congregacion.models import Grupo


def semana(fecha):
    inicio = fecha - timedelta(days=fecha.weekday())
    return inicio, inicio + timedelta(days=6)


def nombre_grupo(fecha):
    inicio, _ = semana(fecha)
    ciclo = actual().limpieza
    return ciclo.grupo(inicio) if ciclo else None


def completar_rotacion(registros, desde, hasta, modelo):
    from .models import Limpieza

    limpieza = modelo is Limpieza
    ciclo = actual().limpieza if limpieza else actual().agasajo
    if not ciclo:
        return registros
    if limpieza:
        inicio = max(desde, ciclo.desde)
        inicio -= timedelta(days=inicio.weekday())
    else:
        al_domingo = 6 - desde.weekday()
        if (hasta - desde).days < al_domingo:
            return registros
        inicio = max(desde + timedelta(days=al_domingo), ciclo.desde)
    if inicio > hasta:
        return registros
    catalogo = {}
    for grupo in Grupo.objects.select_related("superintendente", "auxiliar"):
        catalogo.setdefault(grupo.nombre.casefold(), []).append(grupo)

    calendario = list(registros)
    while inicio <= hasta:
        fin = inicio + timedelta(days=min(6, (date.max - inicio).days)) if limpieza else inicio
        nombre = ciclo.grupo(inicio)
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
    grupos = [g for g in Grupo.objects.select_related("superintendente", "auxiliar")
              if g.nombre.casefold() == nombre.casefold()] if nombre else []
    if nombre and (len(grupos) != 1 or not grupos[0].activo):
        raise ValidationError(
            f"No se puede proponer la limpieza: {nombre} falta, está inactivo "
            "o su nombre no es inequívoco. Revisa el catálogo; no se eligió otro grupo."
        )
    # La consulta no crea, publica ni sustituye registros existentes.
    from .models import Limpieza

    return {
        "inicio": inicio,
        "fin": fin,
        "grupo": datos_grupo(grupos[0]) if grupos else None,
        "existentes": list(Limpieza.objects.filter(
            inicio__lte=fin, fin__gte=inicio
        ).values("id", "inicio", "fin", "estado")),
    }
