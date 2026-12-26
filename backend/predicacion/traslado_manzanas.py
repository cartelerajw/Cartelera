from collections import defaultdict
import json

from config.instancia import actual
from django.contrib.admin.models import CHANGE, LogEntry
from django.core.exceptions import ValidationError
from django.db import transaction
from pyproj import Transformer
from shapely import make_valid, to_geojson, transform, union_all
from shapely.geometry import shape

from config.panel import bloquear_edicion
from .geometria_manzanas import rellenar_calles, unir_caras_viales
from .models import ContornoManzana, Manzana, Territorio, validar_geometria


def recalcular_limites(ids):
    """Recalcula origen y destino, conservando los límites de terceros."""
    territorios = list(Territorio.objects.filter(pk__in=ids, activo=True, definido_por_manzanas=True))
    if not territorios:
        return
    a_metros = Transformer.from_crs(4326, actual().utm, always_xy=True).transform
    a_mapa = Transformer.from_crs(actual().utm, 4326, always_xy=True).transform
    oficial = {
        pk: make_valid(transform(shape(geometria), a_metros, interleaved=False))
        for pk, geometria in ContornoManzana.objects.values_list("pk", "geometria")
    }
    grupos = defaultdict(set)
    for territorio, contorno in Manzana.objects.filter(
        territorio__in=territorios, activa=True
    ).values_list("territorio_id", "contorno_id"):
        if contorno is None:
            raise ValidationError("Hay territorios con manzanas pendientes de vincular.")
        grupos[territorio].add(contorno)
    viales = {territorio.pk for territorio in territorios if territorio.delimitado_por_ejes}
    if viales:
        vial_por_manzana = {
            pk: shape(geometria)
            for pk, geometria in ContornoManzana.objects.filter(
                pk__in={pk for t in viales for pk in grupos[t]}, limite_vial__isnull=False
            ).values_list("pk", "limite_vial")
        }
        protecciones = [
            shape(g) for g in ContornoManzana.objects.values_list("geometria", flat=True)
        ] + [
            shape(g) for g in Territorio.objects.filter(activo=True).exclude(pk__in=viales)
            .exclude(geometria={}).values_list("geometria", flat=True)
        ]
        caras_otras = {
            t: [vial_por_manzana[pk] for pk in sorted(grupos[t]) if pk in vial_por_manzana]
            for t in viales
        }
        for territorio in viales:
            partes = grupos.pop(territorio, set())
            if not partes <= vial_por_manzana.keys():
                raise ValidationError("Falta el límite al eje de calle de una manzana del territorio.")
            objeto = next(t for t in territorios if t.pk == territorio)
            adyacentes = [cara for t, caras in caras_otras.items() if t != territorio for cara in caras]
            objeto.geometria = json.loads(to_geojson(unir_caras_viales(
                [vial_por_manzana[pk] for pk in sorted(partes)], [*protecciones, *adyacentes], a_metros,
            ))) if partes else {}
            validar_geometria(objeto.geometria)
        Territorio.objects.bulk_update([t for t in territorios if t.pk in viales], ["geometria"])
        territorios = [t for t in territorios if t.pk not in viales]
        if not territorios:
            return
    bases = {territorio: union_all([oficial[pk] for pk in sorted(pks)])
             for territorio, pks in grupos.items()}
    protecciones = [make_valid(transform(shape(g), a_metros, interleaved=False))
                    for g in Territorio.objects.filter(activo=True).exclude(pk__in=ids)
                    .exclude(geometria={}).values_list("geometria", flat=True)]
    try:
        limites = rellenar_calles(bases, [*oficial.values(), *protecciones])
    except ValueError as error:
        raise ValidationError("El traslado no produjo límites válidos. No se guardó.") from error
    cambios = []
    for territorio in territorios:
        limite = limites.get(territorio.pk)
        geometria = json.loads(to_geojson(transform(limite, a_mapa, interleaved=False))) if limite is not None else {}
        validar_geometria(geometria)
        if territorio.geometria != geometria:
            territorio.geometria = geometria
            cambios.append(territorio)
    Territorio.objects.bulk_update(cambios, ["geometria"])


class OrigenModificado(Exception):
    pass


@transaction.atomic
def trasladar(contorno_id, origen_id, destino_id, usuario):
    bloquear_edicion(Manzana)
    territorios = {
        t.pk: t for t in Territorio.objects.select_for_update().filter(
            pk__in=[origen_id, destino_id], activo=True, definido_por_manzanas=True
        )
    }
    if origen_id == destino_id or len(territorios) != 2:
        raise ValidationError("Elige dos territorios activos preparados para editar por manzanas.")
    if territorios[origen_id].delimitado_por_ejes != territorios[destino_id].delimitado_por_ejes:
        raise ValidationError("Ambos territorios deben usar el mismo tipo de límite para trasladar una manzana.")
    contorno = ContornoManzana.objects.filter(pk=contorno_id).first()
    puntos = list(Manzana.objects.select_for_update().filter(contorno=contorno, activa=True)) if contorno else []
    if not puntos or any(punto.territorio_id != origen_id for punto in puntos):
        raise OrigenModificado
    ocupadas = set(Manzana.objects.filter(territorio_id=destino_id).values_list("etiqueta", flat=True))
    reservadas = ocupadas | {punto.etiqueta for punto in puntos}
    renombradas = []
    for punto in puntos:
        original = punto.etiqueta
        if original in ocupadas:
            contador = 1
            while True:
                sufijo = f" ({territorios[origen_id].codigo})" if contador == 1 else f" ({territorios[origen_id].codigo}, {contador})"
                etiqueta = original[:50 - len(sufijo)] + sufijo
                if etiqueta not in reservadas:
                    break
                contador += 1
            punto.etiqueta = etiqueta
            reservadas.add(etiqueta)
            renombradas.append({"anterior": original, "nueva": etiqueta})
        punto.territorio_id = destino_id
    Manzana.objects.bulk_update(puntos, ["territorio", "etiqueta"])
    recalcular_limites(territorios.keys())
    LogEntry.objects.log_actions(
        user_id=usuario.pk,
        queryset=ContornoManzana.objects.filter(pk=contorno_id),
        action_flag=CHANGE,
        change_message=(
            f"Traslado de manzana: {territorios[origen_id].codigo} → {territorios[destino_id].codigo}."
            + "".join(f" Etiqueta {cambio['anterior']} → {cambio['nueva']}." for cambio in renombradas)
        ),
    )
    return renombradas
