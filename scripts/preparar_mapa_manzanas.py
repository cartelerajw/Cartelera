"""Genera un mapa autónomo para revisar manzanas y cruces oficiales."""

import argparse
import csv
from io import BytesIO
from itertools import combinations
import json
from pathlib import Path
from zipfile import ZipFile

import shapefile
from pyproj import CRS, Transformer
from shapely import STRtree, make_valid, transform, union_all
from shapely.geometry import LineString, box, shape
from shapely.ops import nearest_points


def leer_capa(archivo):
    with ZipFile(archivo) as comprimido:
        nombres = {Path(nombre).suffix: nombre for nombre in comprimido.namelist()}
        referencia = CRS.from_wkt(comprimido.read(nombres[".prj"]).decode())
        a_utm = Transformer.from_crs(referencia, 32721, always_xy=True).transform
        with shapefile.Reader(
            shp=BytesIO(comprimido.read(nombres[".shp"])),
            shx=BytesIO(comprimido.read(nombres[".shx"])),
            dbf=BytesIO(comprimido.read(nombres[".dbf"])),
            encoding="utf-8",
        ) as capa:
            for fila in capa.iterShapeRecords():
                if fila.shape.shapeType != shapefile.NULL and fila.shape.points:
                    geometria = shape(fila.shape.__geo_interface__)
                    yield fila.record.as_dict(), transform(geometria, a_utm, interleaved=False)


def preparar(archivo_territorios, archivo_manzanas, archivo_cruces):
    original = json.loads(archivo_territorios.read_text(encoding="utf-8-sig"))
    a_utm = Transformer.from_crs(4326, 32721, always_xy=True).transform
    a_mapa = Transformer.from_crs(32721, 4326, always_xy=True).transform
    territorios = {
        str(f["properties"]["codigo"]): make_valid(
            transform(shape(f["geometry"]), a_utm, interleaved=False)
        )
        for f in original["features"]
    }
    zona = union_all(list(territorios.values())).buffer(160)
    alcance = box(*zona.bounds)

    manzanas = []
    for propiedades, geometria in leer_capa(archivo_manzanas):
        if alcance.intersects(geometria) and zona.intersects(geometria):
            geometria = make_valid(geometria)
            if not geometria.is_empty and geometria.area > 0:
                manzanas.append((str(propiedades["GID"]), geometria))
    geometrias = [geometria for _, geometria in manzanas]
    indice = STRtree(geometrias)
    asignacion = {codigo: [] for codigo in territorios}
    for id_manzana, manzana in manzanas:
        coincidencias = [
            (manzana.intersection(territorio).area / manzana.area, codigo)
            for codigo, territorio in territorios.items() if territorio.intersects(manzana)
        ]
        proporcion, codigo = max(coincidencias, default=(0, ""))
        if proporcion > 0.5:
            asignacion[codigo].append(id_manzana)

    cruces = []
    for datos, punto in leer_capa(archivo_cruces):
        if not alcance.covers(punto):
            continue
        primera = " ".join(datos["NOM_CALLE_"].split())
        segunda = " ".join(datos["NOM_CAL_01"].split())
        if not primera or not segunda or primera == segunda:
            continue
        adyacentes = []
        for i in indice.query(punto, predicate="dwithin", distance=42):
            manzana = geometrias[i]
            destino = nearest_points(punto, manzana)[1]
            trayecto = LineString([punto, destino])
            # Un bloque interpuesto impide asociar el cruce a la manzana de atrás.
            if any(
                j != i and trayecto.intersection(geometrias[j]).length > 1
                for j in indice.query(trayecto, predicate="intersects")
            ):
                continue
            adyacentes.append(manzanas[i][0])
        if adyacentes:
            geo = transform(punto, a_mapa, interleaved=False)
            cruces.append({
                "id": str(datos["GID"]),
                "calles": sorted((primera, segunda)),
                "punto": [geo.y, geo.x],
                "manzanas": sorted(adyacentes),
            })

    return {
        "territorios": original,
        "manzanas": {
            "type": "FeatureCollection",
            "features": [{
                "type": "Feature",
                "geometry": transform(geometria, a_mapa, interleaved=False).__geo_interface__,
                "properties": {"id": identificador},
            } for identificador, geometria in manzanas],
        },
        "asignacion": asignacion,
        "cruces": cruces,
    }


def exportar_vecindades(datos, archivo):
    territorio_por_manzana = {
        id_manzana: codigo
        for codigo, manzanas in datos["asignacion"].items()
        for id_manzana in manzanas
    }
    geometria = {
        str(f["properties"]["codigo"]): shape(f["geometry"])
        for f in datos["territorios"]["features"]
    }
    contactos = {
        (a, b)
        for a, b in combinations(sorted(geometria), 2)
        if geometria[a].intersects(geometria[b])
    }
    cruces_compartidos = {}
    for cruce in datos["cruces"]:
        codigos = {
            territorio_por_manzana[identificador]
            for identificador in cruce["manzanas"]
            if identificador in territorio_por_manzana
        }
        for par in combinations(sorted(codigos), 2):
            cruces_compartidos.setdefault(par, set()).add(" y ".join(cruce["calles"]))

    with archivo.open("w", newline="", encoding="utf-8-sig") as salida:
        tabla = csv.writer(salida, delimiter=";")
        tabla.writerow(("Territorio A", "Territorio B", "Contacto entre polígonos",
                        "Cruces oficiales compartidos por manzanas propuestas", "Estado"))
        for par in sorted(contactos | cruces_compartidos.keys()):
            tabla.writerow((
                *par, "Sí" if par in contactos else "No",
                " | ".join(sorted(cruces_compartidos.get(par, ()))), "Por revisar",
            ))
    print(f"{len(contactos | cruces_compartidos.keys())} vecindades candidatas para revisar.")


def guardar_mapa(datos, salida):
    raiz = Path(__file__).resolve().parent.parent
    plantilla = (raiz / "scripts/mapa_manzanas.html").read_text(encoding="utf-8")
    leaflet = raiz / "frontend/node_modules/leaflet/dist"
    html = plantilla.replace("/* ESTILOS DE LEAFLET */", (leaflet / "leaflet.css").read_text(encoding="utf-8"))
    html = html.replace("/* CÓDIGO DE LEAFLET */", (leaflet / "leaflet.js").read_text(encoding="utf-8"))
    html = html.replace(
        "/* CATÁLOGO GEOGRÁFICO */",
        json.dumps(datos, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c"),
    )
    salida.write_text(html, encoding="utf-8")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for argumento in ("territorios", "manzanas", "cruces", "salida"):
        parser.add_argument(argumento, type=Path)
    parser.add_argument("--catalogo-calles", type=Path)
    parser.add_argument("--vecindades", type=Path, help="Exporta un CSV de vecindades candidatas.")
    args = parser.parse_args()
    datos = preparar(args.territorios, args.manzanas, args.cruces)
    if not datos["cruces"] or not any(datos["asignacion"].values()):
        parser.error("Las capas suministradas no cubren la misma zona.")
    guardar_mapa(datos, args.salida)
    if args.catalogo_calles:
        pares = sorted({tuple(cruce["calles"]) for cruce in datos["cruces"]})
        args.catalogo_calles.write_text(
            json.dumps(pares, ensure_ascii=False, separators=(",", ":")) + "\n",
            encoding="utf-8",
        )
        print(f"{len(pares)} pares de calles en el catálogo regional.")
    if args.vecindades:
        exportar_vecindades(datos, args.vecindades)
    print(f"{len(datos['asignacion'])} territorios, {len(datos['manzanas']['features'])} manzanas y {len(datos['cruces'])} cruces oficiales.")
    print("Territorios sin preselección:", ", ".join(k for k, v in datos["asignacion"].items() if not v) or "ninguno")
    print(args.salida.resolve())


if __name__ == "__main__":
    main()

