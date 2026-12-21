"""Compara vecindades con límites y cruces oficiales en dos capas de manzanas."""

import argparse
from collections import Counter, defaultdict
from csv import DictReader, writer
from itertools import combinations
import json
from pathlib import Path

from pyproj import Transformer
from shapely import make_valid, transform
from shapely.geometry import Point, shape

from preparar_mapa_manzanas import preparar


def cruces_compartidos(datos):
    propietarios = {
        manzana: codigo
        for codigo, manzanas in datos["asignacion"].items()
        for manzana in manzanas
    }
    resultado = defaultdict(dict)
    for cruce in datos["cruces"]:
        codigos = {propietarios[m] for m in cruce["manzanas"] if m in propietarios}
        huella = (cruce["id"], *cruce["punto"], *cruce["calles"])
        for par in combinations(sorted(codigos), 2):
            resultado[par][huella] = cruce
    return resultado


def nombres(cruces):
    return " | ".join(sorted({" y ".join(c["calles"]) for c in cruces}))


def territorios_del_cruce(datos):
    propietarios = {
        manzana: codigo
        for codigo, manzanas in datos["asignacion"].items()
        for manzana in manzanas
    }
    return {
        (cruce["id"], *cruce["punto"], *cruce["calles"]): {
            propietarios[m] for m in cruce["manzanas"] if m in propietarios
        }
        for cruce in datos["cruces"]
    }


def exportar_sugerencias(materializadas, catastrales, vecinos, archivo):
    primera = territorios_del_cruce(materializadas)
    segunda = territorios_del_cruce(catastrales)
    por_calles = defaultdict(list)
    for clave, territorios in primera.items():
        por_calles[clave[-2:]].append(territorios & segunda.get(clave, set()))
    esquinas = [
        {"calles": calles, "territorios": sorted(grupos[0])}
        for calles, grupos in sorted(por_calles.items())
        if grupos[0] and all(grupo == grupos[0] for grupo in grupos)
    ]
    datos = {"vecinos": vecinos, "esquinas": esquinas}
    archivo.write_text(
        json.dumps(datos, ensure_ascii=False, separators=(",", ":")) + "\n",
        encoding="utf-8",
    )
    print(f"{len(esquinas)} esquinas con coincidencia territorial en las dos capas.")


def revisar(materializadas, catastrales, pares, salida):
    a_utm = Transformer.from_crs(4326, 32721, always_xy=True).transform
    geometrias = {
        str(f["properties"]["codigo"]): make_valid(
            transform(shape(f["geometry"]), a_utm, interleaved=False)
        )
        for f in materializadas["territorios"]["features"]
    }
    primera = cruces_compartidos(materializadas)
    segunda = cruces_compartidos(catastrales)
    totales = Counter()
    vecinos = []
    with salida.open("w", encoding="utf-8-sig", newline="") as archivo:
        tabla = writer(archivo, delimiter=";")
        tabla.writerow((
            "Territorio A", "Territorio B", "Resultado", "Separación entre límites (m)",
            "Tramo compartido (m)", "Área superpuesta (m²)", "Cruces en ambas capas",
            "Cruce corroborado más cercano a ambos límites (m)",
            "Cruces en manzanas materializadas", "Cruces en manzanas catastrales",
        ))
        for par in pares:
            a, b = (geometrias[codigo] for codigo in par)
            interseccion = a.intersection(b)
            cruces_a, cruces_b = primera[par], segunda[par]
            comunes = [cruces_a[clave] for clave in cruces_a.keys() & cruces_b.keys()]
            distancias = []
            for cruce in comunes:
                latitud, longitud = cruce["punto"]
                punto = Point(*a_utm(longitud, latitud))
                distancias.append(max(a.distance(punto), b.distance(punto)))
            if interseccion.area > 0.05:
                resultado = "Revisar solapamiento"
            elif not interseccion.is_empty:
                resultado = "Contacto directo por tramo" if interseccion.length > 0.05 else "Contacto directo por esquina"
                vecinos.append(par)
            elif comunes:
                resultado = "Cruce corroborado en ambas capas"
                vecinos.append(par)
            elif cruces_a or cruces_b:
                resultado = "Revisar: sin cruce común en ambas capas"
            else:
                resultado = "Revisar: sin evidencia cartográfica"
            totales[resultado] += 1
            tabla.writerow((
                *par, resultado, f"{a.distance(b):.2f}".replace(".", ","),
                f"{interseccion.length if interseccion.area <= 0.05 else 0:.2f}".replace(".", ","),
                f"{interseccion.area:.2f}".replace(".", ","), nombres(comunes),
                f"{min(distancias):.2f}".replace(".", ",") if distancias else "",
                nombres(cruces_a.values()), nombres(cruces_b.values()),
            ))
    return totales, vecinos


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for nombre in ("territorios", "materializadas", "catastrales", "cruces", "candidatas", "salida"):
        parser.add_argument(nombre, type=Path)
    parser.add_argument("--sugerencias", type=Path)
    args = parser.parse_args()
    with args.candidatas.open(encoding="utf-8-sig", newline="") as archivo:
        pares = sorted({
            tuple(sorted((fila["Territorio A"], fila["Territorio B"])))
            for fila in DictReader(archivo, delimiter=";")
        })
    materializadas = preparar(args.territorios, args.materializadas, args.cruces)
    catastrales = preparar(args.territorios, args.catastrales, args.cruces)
    totales, vecinos = revisar(materializadas, catastrales, pares, args.salida)
    if args.sugerencias:
        exportar_sugerencias(materializadas, catastrales, vecinos, args.sugerencias)
    print(f"{sum(totales.values())} pares analizados.")
    for resultado, cantidad in sorted(totales.items()):
        print(f"{cantidad:3}  {resultado}")
    print(args.salida.resolve())


if __name__ == "__main__":
    main()
