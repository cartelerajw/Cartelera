"""Simplificar el borde elegido en el borrador, manteniendo la malla compartida."""
from collections import defaultdict
from itertools import pairwise
from math import cos, hypot, radians

from django.core.exceptions import ValidationError
from shapely import STRtree
from shapely.geometry import LineString, shape


DESVIO_METROS = 0.25


def _arista(a, b):
    return (a, b) if a < b else (b, a)


def _esquina(a, b, c):
    # Conservar cambios de dirección de 30 grados o más incluso en lados cortos.
    u, v = (b[0]-a[0], b[1]-a[1]), (c[0]-b[0], c[1]-b[1])
    return u[0]*v[0]+u[1]*v[1] <= cos(radians(30))*hypot(*u)*hypot(*v)


def _redundantes(aro, fijos):
    # Simplificar en metros y retirar solo vértices originales, sin redondear
    # coordenadas ni mover los extremos de los tramos.
    horizontal = 111320 * cos(radians(aro[0][1]))
    metros = [(x*horizontal, y*111320) for x, y in aro]
    inicio = 0
    for i in range(1, len(aro)):
        if i < len(aro)-1 and aro[i] not in fijos and not _esquina(*metros[i-1:i+2]):
            continue
        if i > inicio+1:
            linea = LineString(metros[inicio:i+1])
            simples = set(linea.simplify(DESVIO_METROS, preserve_topology=True).coords)
            for j in range(inicio+1, i):
                if metros[j] not in simples:
                    yield aro[j]
        inicio = i


def simplificar(piezas, objetivos):
    # Construir la red una sola vez para todo el lote, incluso con bordes comunes.
    perimetro = objetivos[0].startswith("p")
    claves = {p["id"]: f"p{p['territorio']}" if perimetro else p["id"] for p in piezas}
    elegidos = set(objetivos)
    seleccion = {k for k, clave in claves.items() if clave in elegidos}
    bloqueadas = {p["id"] for p in piezas if not p["editable"]}
    if not elegidos.issubset(claves.values()) or seleccion & bloqueadas:
        raise ValidationError("Elegí una manzana o un territorio con límites editables.")

    aros, fijos = [], set()
    vecinos, propietarios = defaultdict(set), defaultdict(set)
    for p in piezas:
        geo = p["geometria"]
        poligonos = [geo["coordinates"]] if geo["type"] == "Polygon" else geo["coordinates"]
        for poligono in poligonos:
            for i, original in enumerate(poligono):
                aro = list(map(tuple, original))
                if i:  # Conservar los espacios interiores.
                    fijos.update(aro)
                fijos.add(aro[0])
                aros.append((p, original, aro))
                for a, b in pairwise(aro):
                    vecinos[a].add(b)
                    vecinos[b].add(a)
                    propietarios[_arista(a, b)].add(p["id"])

    # Una rama adicional, un vecino protegido o una frontera interna del
    # territorio no se pueden eliminar. Un tramo compartido se procesa una vez.
    for punto, ramas in vecinos.items():
        if len(ramas) != 2:
            fijos.add(punto)
            continue
        izquierda, derecha = (propietarios[_arista(punto, q)] for q in ramas)
        interior = perimetro and len(izquierda) == 2 and len({claves[k] for k in izquierda}) == 1
        if izquierda != derecha or izquierda & bloqueadas or len(izquierda) > 2 or interior:
            fijos.add(punto)

    # Un contacto en mitad de un segmento no figura como vértice en ambos lados.
    # Proteger ese segmento completo, incluso si los lados tienen divisiones distintas.
    # El catálogo puede tener miles de calles. Solo indexar el entorno elegido.
    xs, ys = zip(*(punto for p, _, aro in aros if p["id"] in seleccion for punto in aro))
    oeste, este, sur, norte = min(xs), max(xs), min(ys), max(ys)
    aristas = [(a, b) for a, b in propietarios if a[0] <= este and b[0] >= oeste
               and min(a[1], b[1]) <= norte and max(a[1], b[1]) >= sur]
    lineas = [LineString(par) for par in aristas]
    indice = STRtree(lineas)
    for i, (a, b) in enumerate(aristas):
        if not propietarios[a, b] & seleccion or (a in fijos and b in fijos):
            continue
        for j in indice.query(lineas[i], predicate="intersects"):
            if i == j:
                continue
            if not ({a, b}.intersection(aristas[j]) and lineas[i].touches(lineas[j])):
                fijos.update((a, b))
                break

    quitar = {punto for p, _, aro in aros if p["id"] in seleccion
              for punto in _redundantes(aro, fijos)}
    if not quitar:
        raise ValidationError("Este borde ya está simplificado. Los puntos restantes conservan curvas, esquinas o cruces.")
    for p, original, aro in aros:
        if quitar.isdisjoint(aro):
            continue
        original[:] = [xy for xy in original if tuple(xy) not in quitar]
        if len(original) < 4 or not shape(p["geometria"]).is_valid:
            raise ValidationError("La simplificación rompería el contorno. Probá con una sola manzana.")
    return len(quitar)
