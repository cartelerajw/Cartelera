"""Construye límites candidatos a partir de las manzanas ya asignadas en la API."""

import argparse
from collections import Counter, defaultdict
import csv
import json
from math import isfinite
from pathlib import Path
import sys

from pyproj import Transformer
from shapely import STRtree, make_valid, transform, union_all
from shapely.geometry import Point, shape

from preparar_mapa_manzanas import guardar_mapa, leer_capa, preparar

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
from predicacion.geometria_manzanas import rellenar_calles


def coleccion(features):
    return {"type": "FeatureCollection", "features": features}


def feature(geometria, **propiedades):
    return {"type": "Feature", "geometry": geometria, "properties": propiedades}


def guardar_json(salida, datos):
    salida.write_text(json.dumps(datos, ensure_ascii=False) + "\n", encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for argumento in ("publicados", "manzanas", "cruces", "salida"):
        parser.add_argument(argumento, type=Path)
    parser.add_argument(
        "--ancho-calle", type=float, default=0,
        help="Ancho máximo en metros de los huecos a rellenar entre manzanas.",
    )
    args = parser.parse_args()
    if not isfinite(args.ancho_calle) or args.ancho_calle < 0:
        parser.error("El ancho de calle debe ser un número no negativo.")
    registros = json.loads(args.publicados.read_text(encoding="utf-8-sig"))
    por_codigo = {r["codigo"]: r for r in registros}
    if len(por_codigo) != len(registros) or not por_codigo:
        parser.error("Los territorios publicados deben tener códigos únicos.")

    args.salida.mkdir(parents=True, exist_ok=True)
    anteriores = coleccion([
        feature(r["geometria"], codigo=r["codigo"], color=r["color"])
        for r in registros
    ])
    archivo_anteriores = args.salida / "limites-publicados.geojson"
    guardar_json(archivo_anteriores, anteriores)
    mapa = preparar(archivo_anteriores, args.manzanas, args.cruces)

    bloques = {}
    for datos, geometria in leer_capa(args.manzanas):
        codigo = str(datos["GID"])
        if codigo in bloques:
            raise ValueError("Identificador municipal duplicado")
        bloques[codigo] = make_valid(geometria)

    claves = list(bloques)
    indice = STRtree(list(bloques.values()))
    a_utm = Transformer.from_crs(4326, 32721, always_xy=True).transform
    a_web = Transformer.from_crs(32721, 4326, always_xy=True).transform
    asignadas = {}
    vinculos = defaultdict(list)
    pendientes = {}
    propietarios = defaultdict(set)
    for codigo, territorio in por_codigo.items():
        asignadas[codigo] = set()
        pendientes[codigo] = []
        for manzana in territorio["manzanas"]:
            lon, lat = manzana["longitud"], manzana["latitud"]
            if lon is None or lat is None:
                pendientes[codigo].append(manzana["etiqueta"])
                continue
            encontrados = indice.query(Point(*a_utm(lon, lat)), predicate="covered_by")
            if len(encontrados) != 1:
                pendientes[codigo].append(manzana["etiqueta"])
                continue
            identificador = claves[encontrados[0]]
            asignadas[codigo].add(identificador)
            propietarios[identificador].add(codigo)
            vinculos[codigo].append({**manzana, "contorno": identificador})

    estados = {}
    limites = []
    derivados = []
    bases = {
        codigo: union_all([bloques[m] for m in sorted(ids)])
        for codigo, ids in asignadas.items()
        if ids and not pendientes[codigo] and all(len(propietarios[m]) == 1 for m in ids)
    }
    geometria_preparada = bases
    if args.ancho_calle:
        pendientes_geograficos = [
            make_valid(transform(shape(territorio["geometria"]), a_utm, interleaved=False))
            for codigo, territorio in por_codigo.items() if codigo not in bases and territorio["geometria"]
        ]
        geometria_preparada = rellenar_calles(
            bases, [*bloques.values(), *pendientes_geograficos], args.ancho_calle,
        )

    with (args.salida / "revision-limites.csv").open(
        "w", encoding="utf-8-sig", newline=""
    ) as archivo:
        tabla = csv.writer(archivo, delimiter=";")
        tabla.writerow(("Territorio", "Puntos asignados", "Manzanas identificadas",
                        "Puntos sin contorno inequívoco", "Manzanas compartidas",
                        "Superficie de calle incorporada (m²)", "Resultado"))
        for codigo, territorio in por_codigo.items():
            ids = asignadas[codigo]
            compartidas = sorted(m for m in ids if len(propietarios[m]) > 1)
            geometria = None
            if not territorio["manzanas"]:
                estado = "Pendiente · faltan manzanas en el registro"
            elif pendientes[codigo] or compartidas:
                estado = "Pendiente · asignación por revisar"
            else:
                resultado = geometria_preparada[codigo]
                if resultado.geom_type not in {"Polygon", "MultiPolygon"} or not resultado.is_valid:
                    raise ValueError(f"El territorio {codigo} no produjo un límite poligonal válido.")
                geometria = transform(resultado, a_web, interleaved=False).__geo_interface__
                estado = "Límite derivado de manzanas"
                if resultado.area > bases[codigo].area + 0.01:
                    estado = "Límite derivado de manzanas y calles intermedias"
                derivados.append(feature(geometria, codigo=codigo, color=territorio["color"]))
            estados[codigo] = estado
            limites.append(feature(geometria, codigo=codigo, color=territorio["color"]))
            tabla.writerow((codigo, len(territorio["manzanas"]), len(ids),
                            ", ".join(pendientes[codigo]), ", ".join(compartidas),
                            round(geometria_preparada[codigo].area - bases[codigo].area, 2)
                            if codigo in bases else "", estado))

    if not derivados:
        parser.error("Ningún territorio produjo un límite con todas sus manzanas identificadas.")
    guardar_json(args.salida / "limites-derivados.geojson", coleccion(derivados))
    guardar_json(args.salida / "limites-completos.geojson", coleccion(limites))

    # Mantener disponibles las manzanas cercanas al revisar, junto a las asignadas.
    mostradas = {f["properties"]["id"] for f in mapa["manzanas"]["features"]}
    for identificador in sorted(propietarios.keys() - mostradas):
        geometria = transform(bloques[identificador], a_web, interleaved=False)
        mapa["manzanas"]["features"].append(feature(geometria.__geo_interface__, id=identificador))
    mapa.update(
        territorios=coleccion(limites),
        limitesAnteriores=anteriores,
        estados=estados,
        asignacion={
            codigo: sorted(m for m in ids if len(propietarios[m]) == 1)
            for codigo, ids in asignadas.items()
        },
    )
    guardar_json(args.salida / "vinculos-manzanas.json", {
        "territorios": {codigo: vinculos[codigo] for codigo in bases},
        "contornos": mapa["manzanas"],
    })
    guardar_mapa(mapa, args.salida / "mapa-limites-por-manzanas.html")
    for estado, total in Counter(estados.values()).items():
        print(f"{estado}: {total}")


if __name__ == "__main__":
    main()
