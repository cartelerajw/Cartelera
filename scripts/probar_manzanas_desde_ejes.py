"""Prepara un mapa local de manzanas delimitadas por ejes de calles."""

import argparse
import json
from pathlib import Path

from pyproj import Transformer
from shapely import STRtree, get_parts, polygonize, set_precision, transform, union_all
from shapely.geometry import box, shape

from preparar_mapa_manzanas import guardar_mapa, leer_capa


def leer_json(archivo):
    return json.loads(archivo.read_text(encoding="utf-8-sig"))


def feature(geometria, propiedades):
    return {"type": "Feature", "geometry": geometria.__geo_interface__, "properties": propiedades}


def coleccion(features):
    return {"type": "FeatureCollection", "features": features}


def red_vial(archivo, zona):
    segmentos = [
        set_precision(via.intersection(zona), 0.1)
        for _, via in leer_capa(archivo) if via.intersects(zona)
    ]
    red = union_all(segmentos)
    return red, [cara for cara in get_parts(polygonize(get_parts(red))) if cara.area >= 50]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for nombre in ("vinculos", "territorios", "vias", "salida"):
        parser.add_argument(nombre, type=Path)
    parser.add_argument("codigos", nargs="+")
    args = parser.parse_args()
    datos = leer_json(args.vinculos)
    asignacion = {
        codigo: sorted({punto["contorno"] for punto in datos["territorios"][codigo]})
        for codigo in args.codigos
    }
    ids = {identificador for valores in asignacion.values() for identificador in valores}
    if not ids or len(ids) != sum(map(len, asignacion.values())):
        parser.error("Las manzanas de prueba deben existir y pertenecer a un solo territorio.")

    a_utm = Transformer.from_crs(4326, 32721, always_xy=True).transform
    a_web = Transformer.from_crs(32721, 4326, always_xy=True).transform
    contornos = {
        f["properties"]["id"]: transform(shape(f["geometry"]), a_utm, interleaved=False)
        for f in datos["contornos"]["features"] if f["properties"]["id"] in ids
    }
    if contornos.keys() != ids:
        parser.error("Faltan contornos en el catálogo de manzanas.")

    zona = box(*union_all(list(contornos.values())).bounds).buffer(300).envelope
    red, celdas = red_vial(args.vias, zona)
    indice = STRtree(celdas)
    usadas = set()
    manzanas = []
    seleccion = {}
    for identificador, forma in sorted(contornos.items()):
        coincidencias = [
            (forma.intersection(celdas[i]).area / forma.area, int(i))
            for i in indice.query(forma, predicate="intersects")
        ]
        candidatas = [(cobertura, i) for cobertura, i in coincidencias if cobertura >= 0.90]
        if len(candidatas) != 1 or candidatas[0][1] in usadas:
            parser.error(f"La manzana {identificador} no tiene una cara vial inequívoca.")
        cobertura, posicion = candidatas[0]
        usadas.add(posicion)
        celda = celdas[posicion]
        seleccion[identificador] = celda
        manzanas.append(feature(transform(celda, a_web, interleaved=False), {
            "id": identificador,
            "cobertura": round(cobertura, 3),
        }))

    anteriores = [
        f for f in leer_json(args.territorios)["features"]
        if str(f["properties"]["codigo"]) in asignacion
    ]
    if len(anteriores) != len(asignacion):
        parser.error("Faltan territorios de referencia.")
    mapa = {
        "modoEjes": True,
        "territorios": coleccion(anteriores),
        "manzanas": coleccion(manzanas),
        "ejes": coleccion([feature(transform(red, a_web, interleaved=False), {})]),
        "asignacion": asignacion,
        "cruces": [],
    }
    for codigo, conjunto in asignacion.items():
        territorio = union_all([seleccion[i] for i in conjunto])
        if not territorio.is_valid:
            raise ValueError(f"El territorio {codigo} tiene un contorno inválido.")
        componentes = len(list(get_parts(territorio)))
        print(f"Territorio {codigo}: {len(conjunto)} manzanas en {componentes} "
              f"{'superficie' if componentes == 1 else 'superficies'}.")
    guardar_mapa(mapa, args.salida)
    print(args.salida.resolve())


if __name__ == "__main__":
    main()
