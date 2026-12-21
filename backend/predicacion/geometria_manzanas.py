"""Geometría local en metros para unir manzanas y rellenar calles internas."""

from itertools import combinations

from shapely import STRtree, get_parts, transform, union_all
from shapely.geometry import Polygon


def unir_caras_viales(caras, protecciones, proyectar):
    """Une manzanas al eje de calle y cierra isletas viales interiores pequeñas."""
    unido = union_all(caras)
    indice = STRtree(protecciones)
    isletas = []
    for parte in get_parts(unido):
        for anillo in parte.interiors:
            hueco = Polygon(anillo)
            if transform(hueco, proyectar, interleaved=False).area > 700:
                continue
            ajenas = [protecciones[i] for i in indice.query(hueco, predicate="intersects")]
            if hueco.intersection(union_all(ajenas)).area < 1e-11:
                isletas.append(hueco)
    return union_all([unido, *isletas])


def rellenar_calles(geometrias, contornos, ancho=45):
    indice = STRtree(contornos)
    rellenos = {}
    for codigo, manzanas in geometrias.items():
        if manzanas.geom_type != "MultiPolygon":
            continue
        componentes = list(get_parts(manzanas))
        bandas = [parte.buffer(ancho, quad_segs=8) for parte in componentes]
        puentes = [
            union_all([componentes[a], componentes[b]]).convex_hull
            .intersection(bandas[a]).intersection(bandas[b])
            for a, b in combinations(range(len(componentes)), 2)
            if componentes[a].distance(componentes[b]) <= ancho
        ]
        cierre = manzanas.buffer(ancho / 2, quad_segs=4).buffer(-ancho / 2, quad_segs=4)
        posible = union_all([*puentes, cierre.intersection(manzanas.convex_hull)]).difference(manzanas)
        ocupadas = indice.query(posible, predicate="intersects")
        calle = posible.difference(union_all([contornos[i] for i in ocupadas]))
        if not calle.is_empty:
            rellenos[codigo] = calle

    resultado = dict(geometrias)
    for codigo, calle in rellenos.items():
        otras = [otra for clave, otra in rellenos.items()
                 if clave != codigo and calle.intersects(otra)]
        libre = calle.difference(union_all(otras))
        superficies = [
            parte for parte in get_parts(libre)
            if parte.geom_type in {"Polygon", "MultiPolygon"}
        ]
        ampliado = union_all([geometrias[codigo], *superficies])
        if ampliado.geom_type not in {"Polygon", "MultiPolygon"} or not ampliado.is_valid:
            raise ValueError(f"El relleno de calles de {codigo} no es válido.")
        resultado[codigo] = union_all([
            parte for parte in get_parts(ampliado)
            if parte.intersection(geometrias[codigo]).area > 0.01
        ])

    # Los huecos rodeados por un solo territorio también pueden ser cruces
    # internos. Se cierran únicamente si no contienen superficie protegida.
    huecos = {}
    for codigo, geometria in resultado.items():
        candidatos = (Polygon(anillo) for parte in get_parts(geometria) for anillo in parte.interiors)
        libres = []
        for hueco in candidatos:
            if hueco.area > ancho * ancho:
                continue
            protegidos = [contornos[i] for i in indice.query(hueco, predicate="intersects")]
            vecinos = [otra for clave, otra in resultado.items()
                       if clave != codigo and otra.intersects(hueco)]
            if hueco.intersection(union_all([*protegidos, *vecinos])).area < 0.0001:
                libres.append(hueco)
        if libres:
            huecos[codigo] = union_all(libres)
    for codigo, zona in huecos.items():
        otras = [otra for clave, otra in huecos.items() if clave != codigo and otra.intersects(zona)]
        disponible = zona.difference(union_all(otras))
        superficies = [
            parte for parte in get_parts(disponible)
            if parte.geom_type in {"Polygon", "MultiPolygon"}
        ]
        resultado[codigo] = union_all([resultado[codigo], *superficies])
    return resultado
