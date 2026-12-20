"""Recorta los cruces oficiales en GeoJSON WGS84 a los territorios de Cartelera."""

import argparse
import csv
import json
from math import hypot, isfinite
import re
from pathlib import Path
from zipfile import ZipFile


def posicion_anillo(punto, anillo):
    """Devuelve 0 fuera, 1 dentro y 2 en el borde."""
    x, y = punto
    dentro = False
    for (ax, ay), (bx, by) in zip(anillo, anillo[1:]):
        if (
            abs((bx - ax) * (y - ay) - (by - ay) * (x - ax)) <= 1e-14
            and min(ax, bx) <= x <= max(ax, bx)
            and min(ay, by) <= y <= max(ay, by)
        ):
            return 2
        if (ay > y) != (by > y) and x < ax + (y - ay) * (bx - ax) / (by - ay):
            dentro = not dentro
    return int(dentro)


def contiene(punto, anillos):
    if not posicion_anillo(punto, anillos[0]):
        return False
    return all(posicion_anillo(punto, hueco) != 1 for hueco in anillos[1:])


def distancia_al_borde(punto, anillos):
    x, y = punto
    distancia = float("inf")
    for anillo in anillos:
        for (ax, ay), (bx, by) in zip(anillo, anillo[1:]):
            dx, dy = bx - ax, by - ay
            largo = dx * dx + dy * dy
            avance = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / largo)) if largo else 0
            distancia = min(distancia, hypot(x - (ax + avance * dx), y - (ay + avance * dy)))
    return distancia


def generar(territorios, cruces, margen=0):
    proyectar = None
    if margen:
        from pyproj import Transformer

        proyectar = Transformer.from_crs("EPSG:4326", "EPSG:32721", always_xy=True).transform

    poligonos = []
    for feature in territorios["features"]:
        codigo = str(feature["properties"]["codigo"])
        geometria = feature["geometry"]
        coordenadas = geometria["coordinates"]
        partes = [coordenadas] if geometria["type"] == "Polygon" else coordenadas
        for anillos in partes:
            if proyectar:
                anillos = [[proyectar(*punto) for punto in anillo] for anillo in anillos]
            xs, ys = zip(*anillos[0])
            poligonos.append((codigo, anillos, (min(xs), min(ys), max(xs), max(ys))))

    resultado = {}
    for feature in cruces["features"]:
        geometria = feature["geometry"]
        if not geometria or geometria["type"] != "Point":
            raise ValueError("Los cruces deben ser puntos en GeoJSON WGS84.")
        x, y = geometria["coordinates"][:2]
        if not -180 <= x <= 180 or not -90 <= y <= 90:
            raise ValueError("Exportá los cruces en WGS84 (EPSG:4326).")
        if proyectar:
            x, y = proyectar(x, y)
        propiedades = {k.lower(): v for k, v in feature["properties"].items()}
        primera = propiedades.get("nom_calle_") or propiedades.get("nom_calle")
        segunda = (
            propiedades.get("nom_call_1") or propiedades.get("nom_cal_01")
            or propiedades.get("nom_calle_1")
        )
        if not primera or not segunda:
            raise ValueError("Faltan los nombres oficiales de ambas calles.")
        par = tuple(sorted((" ".join(primera.split()), " ".join(segunda.split()))))
        if par[0] == par[1]:
            continue
        for codigo, anillos, (oeste, sur, este, norte) in poligonos:
            if not (oeste - margen <= x <= este + margen and sur - margen <= y <= norte + margen):
                continue
            if contiene((x, y), anillos):
                distancia = 0
            elif margen:
                distancia = distancia_al_borde((x, y), anillos)
            else:
                continue
            if distancia <= margen:
                pares = resultado.setdefault(codigo, {})
                pares[par] = min(distancia, pares.get(par, distancia))
    return {codigo: dict(sorted(pares.items())) for codigo, pares in sorted(resultado.items())}


def cargar_cruces(archivo):
    if archivo.suffix.lower() != ".zip":
        return json.loads(archivo.read_text(encoding="utf-8-sig"))

    # Solo para regenerar desde el archivo municipal. No se usa en el servidor.
    import shapefile
    from pyproj import CRS, Transformer

    with ZipFile(archivo) as zip_file:
        archivos = {Path(nombre).suffix.lower(): nombre for nombre in zip_file.namelist()}
        referencia = CRS.from_wkt(zip_file.read(archivos[".prj"]).decode("utf-8"))
        convertir = Transformer.from_crs(referencia, "EPSG:4326", always_xy=True)
        with shapefile.Reader(
            shp=zip_file.open(archivos[".shp"]),
            shx=zip_file.open(archivos[".shx"]),
            dbf=zip_file.open(archivos[".dbf"]),
            encoding="utf-8",
        ) as capa:
            return {"features": [
                {
                    "geometry": {
                        "type": "Point",
                        "coordinates": convertir.transform(*registro.shape.points[0]),
                    },
                    "properties": registro.record.as_dict(),
                }
                for registro in capa.iterShapeRecords()
            ]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("territorios", type=Path)
    parser.add_argument("cruces", type=Path)
    parser.add_argument("salida", type=Path)
    seleccion = parser.add_mutually_exclusive_group()
    seleccion.add_argument("--territorio", help="Genera los cruces de un solo código.")
    seleccion.add_argument("--elegir", action="store_true", help="Pide un territorio y guarda un CSV en la carpeta de salida.")
    parser.add_argument("--margen-metros", type=float, default=0, help="Incluye cruces oficiales a esta distancia del borde.")
    args = parser.parse_args()
    if not isfinite(args.margen_metros) or args.margen_metros < 0:
        parser.error("El margen debe ser una distancia en metros mayor o igual a cero.")
    territorios = json.loads(args.territorios.read_text(encoding="utf-8-sig"))
    codigos = {
        str(feature["properties"]["codigo"]) for feature in territorios["features"]
    }
    codigo = args.territorio
    salida = args.salida
    if args.elegir:
        ordenados = sorted(codigos, key=lambda valor: (not valor.isdecimal(), valor.zfill(4)))
        print("Territorios disponibles:", ", ".join(ordenados))
        codigo = input("Código del territorio: ").strip()

    if codigo is not None:
        if codigo not in codigos:
            parser.error(f"El territorio {codigo!r} no existe en el archivo de límites.")
        territorios["features"] = [
            feature for feature in territorios["features"]
            if str(feature["properties"]["codigo"]) == codigo
        ]

    if args.elegir:
        nombre = re.sub(r"[^a-zA-Z0-9_-]", "_", codigo)
        salida.mkdir(parents=True, exist_ok=True)
        salida = salida / f"cruces-territorio-{nombre}.csv"

    cruces = cargar_cruces(args.cruces)
    resultado = generar(territorios, cruces, args.margen_metros)
    if codigo is not None:
        resultado.setdefault(codigo, {})
    elif not resultado:
        parser.error("No se encontraron cruces dentro de los polígonos.")

    if salida.suffix.lower() == ".csv":
        with salida.open("w", newline="", encoding="utf-8-sig") as archivo:
            tabla = csv.writer(archivo, delimiter=";")
            tabla.writerow(("Territorio", "Primera calle", "Calle que cruza", "Encuentro", "Ubicación", "Distancia al borde (m)"))
            for territorio, pares in resultado.items():
                tabla.writerows(
                    (
                        territorio, primera, segunda, f"{primera} y {segunda}",
                        "Cerca del borde" if distancia else "Dentro o sobre el borde",
                        f"{distancia:.2f}".replace(".", ",") if distancia else "",
                    )
                    for (primera, segunda), distancia in pares.items()
                )
    else:
        texto = json.dumps({codigo: list(pares) for codigo, pares in resultado.items()},
                           ensure_ascii=False, separators=(",", ":"))
        salida.write_text(texto + "\n", encoding="utf-8")

    total = sum(map(len, resultado.values()))
    if codigo is None:
        print(f"Cruces por territorio: {total}. Territorios con cruces: {len(resultado)}.")
    else:
        print(f"Territorio {codigo}: {total} {'cruce' if total == 1 else 'cruces'}.")
    print(f"Archivo: {salida.resolve()}")


if __name__ == "__main__":
    main()
