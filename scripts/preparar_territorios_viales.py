"""Relaciona manzanas publicadas, contornos municipales y caras de la red vial."""

import argparse
from collections import defaultdict
import csv
import json
from pathlib import Path
import sys

from pyproj import Transformer
from shapely import STRtree, make_valid, transform, union_all
from shapely.geometry import Point, box, shape

from preparar_mapa_manzanas import leer_capa
from probar_manzanas_desde_ejes import coleccion, feature, leer_json, red_vial

sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "backend"))
from predicacion.geometria_manzanas import unir_caras_viales


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for nombre in ("publicados", "manzanas", "vias", "vinculos", "salida"):
        parser.add_argument(nombre, type=Path)
    parser.add_argument("--completar", nargs="*", default=[])
    parser.add_argument("--limites-actuales", type=Path)
    args = parser.parse_args()
    registros = leer_json(args.publicados)
    vinculadas = leer_json(args.vinculos)["territorios"]
    conocidas = {
        (codigo, punto["etiqueta"]): punto["contorno"]
        for codigo, puntos in vinculadas.items() for punto in puntos
    }
    a_utm = Transformer.from_crs(4326, 32721, always_xy=True).transform
    a_web = Transformer.from_crs(32721, 4326, always_xy=True).transform
    referencias = {
        fila["codigo"]: make_valid(transform(shape(fila["geometria"]), a_utm, interleaved=False))
        for fila in registros
    }
    zona = box(*union_all(list(referencias.values())).bounds).buffer(220).envelope
    _, caras = red_vial(args.vias, zona)
    por_cara = STRtree(caras)
    manzanas = [(str(d["GID"]), make_valid(g)) for d, g in leer_capa(args.manzanas)
                if zona.intersects(g) and g.area > 0]
    por_manzana = STRtree([g for _, g in manzanas])
    correspondencias = {}
    for i, cara in enumerate(caras):
        compatibles = []
        for posicion in por_manzana.query(cara, predicate="intersects"):
            identificador, manzana = manzanas[posicion]
            area = cara.intersection(manzana).area
            if area >= 0.90 * manzana.area and area >= 0.30 * cara.area:
                compatibles.append((identificador, manzana))
        if len(compatibles) == 1:
            correspondencias[i] = compatibles[0]

    puntos_por_cara = defaultdict(list)
    problemas = defaultdict(list)
    for fila in registros:
        codigo = fila["codigo"]
        for punto in fila["manzanas"]:
            lon, lat = punto["longitud"], punto["latitud"]
            opciones = por_cara.query(Point(*a_utm(lon, lat)), predicate="covered_by") if None not in (lon, lat) else []
            if len(opciones) != 1:
                problemas[codigo].append(f"{punto['etiqueta']}: sin cara vial única")
                continue
            puntos_por_cara[int(opciones[0])].append((codigo, punto))

    planes = defaultdict(list)
    for i, puntos in puntos_por_cara.items():
        propietarios = {codigo for codigo, _ in puntos}
        if len(propietarios) != 1 or i not in correspondencias:
            texto = "cara compartida" if len(propietarios) != 1 else "sin contorno municipal inequívoco"
            for codigo, punto in puntos:
                problemas[codigo].append(f"{punto['etiqueta']}: {texto}")
            continue
        identificador, _ = correspondencias[i]
        for codigo, punto in puntos:
            if conocidas.get((codigo, punto["etiqueta"]), identificador) != identificador:
                problemas[codigo].append(f"{punto['etiqueta']}: el contorno vinculado es distinto")
            else:
                planes[codigo].append({**punto, "contorno": identificador, "cara": i})

    nuevas = defaultdict(list)
    for i, (identificador, manzana) in correspondencias.items():
        if i in puntos_por_cara:
            continue
        cara = caras[i]
        candidatos = sorted([
            (referencia.intersection(cara).area / cara.area, codigo)
            for codigo, referencia in referencias.items() if referencia.intersects(cara)
        ], reverse=True)
        if not candidatos or candidatos[0][0] < .85 or sum(p for p, _ in candidatos[1:]) > .05:
            continue
        proporcion, codigo = candidatos[0]
        if codigo not in args.completar:
            continue
        centro = transform(manzana.representative_point(), a_web, interleaved=False)
        nuevas[codigo].append({"etiqueta": f"Manzana {identificador}", "longitud": centro.x,
                              "latitud": centro.y, "contorno": identificador, "cara": i,
                              "cobertura_anterior": round(proporcion, 3)})

    habilitados = {
        fila["codigo"] for fila in registros
        if planes[fila["codigo"]] and not problemas[fila["codigo"]]
    }
    publicados = leer_json(args.limites_actuales) if args.limites_actuales else registros
    limites_actuales = {
        fila["codigo"]: make_valid(transform(shape(fila["geometria"]), a_utm, interleaved=False))
        for fila in publicados
    }
    while True:
        excluir = set()
        for codigo in habilitados:
            seleccion = planes[codigo] + nuevas[codigo]
            aumento = union_all([caras[p["cara"]] for p in seleccion]).difference(limites_actuales[codigo])
            conflictos = [
                otro for otro in limites_actuales.keys() - habilitados
                if aumento.intersection(limites_actuales[otro]).area > 0.5
            ]
            if conflictos:
                problemas[codigo].append("límite compartido por revisar con " + ", ".join(sorted(conflictos)))
                excluir.add(codigo)
        if not excluir:
            break
        habilitados -= excluir
    args.salida.mkdir(parents=True, exist_ok=True)
    protegidas = [transform(g, a_web, interleaved=False) for _, g in manzanas]
    protegidas.extend(transform(g, a_web, interleaved=False)
                      for codigo, g in limites_actuales.items() if codigo not in habilitados)
    exportar(args.salida, registros, planes, nuevas, problemas, habilitados, correspondencias,
             caras, a_utm, a_web, protegidas)


def exportar(salida, registros, planes, nuevas, problemas, habilitados, correspondencias,
             caras, a_utm, a_web, protegidas):
    anteriores = {fila["codigo"]: fila for fila in registros}
    contornos = {}
    territorios = {}
    geometria_exportada = []
    caras_web = {
        codigo: {
            p["cara"]: transform(caras[p["cara"]], a_web, interleaved=False)
            for p in planes[codigo] + nuevas[codigo]
        }
        for codigo in habilitados
    }
    for codigo in sorted(habilitados):
        puntos = planes[codigo] + nuevas[codigo]
        usadas = sorted({p["cara"] for p in puntos})
        ajenas = [cara for otro, v in caras_web.items() if otro != codigo for cara in v.values()]
        union = unir_caras_viales(list(caras_web[codigo].values()), [*protegidas, *ajenas], a_utm)
        if union.geom_type not in {"Polygon", "MultiPolygon"} or not union.is_valid:
            raise ValueError(f"Contorno inválido para {codigo}.")
        cambia = feature(union, {
            "codigo": codigo, "color": anteriores[codigo]["color"],
        })
        geometria_exportada.append(cambia)
        territorios[codigo] = {"existentes": planes[codigo], "nuevas": nuevas[codigo],
                               "geometria": cambia["geometry"]}
        for i in usadas:
            identificador, manzana = correspondencias[i]
            if identificador in contornos and contornos[identificador]["cara"] != i:
                raise ValueError(f"El contorno {identificador} aparece en dos caras viales.")
            contornos[identificador] = {
                "cara": i,
                "geometria": transform(manzana, a_web, interleaved=False).__geo_interface__,
                "limite_vial": transform(caras[i], a_web, interleaved=False).__geo_interface__,
            }
    (salida/"plan-vial.json").write_text(json.dumps(
        {"territorios": territorios, "contornos": contornos}, ensure_ascii=False,
    ), encoding="utf8")
    (salida/"limites-viales.geojson").write_text(
        json.dumps(coleccion(geometria_exportada), ensure_ascii=False), encoding="utf8",
    )
    with (salida/"revision-vial.csv").open("w", newline="", encoding="utf-8-sig") as archivo:
        tabla = csv.writer(archivo, delimiter=";")
        tabla.writerow(("Territorio", "Puntos actuales", "Puntos identificados", "Manzanas añadidas", "Incidencias"))
        for fila in registros:
            codigo = fila["codigo"]
            incidencias = problemas[codigo] or ([] if codigo in habilitados else ["Faltan puntos registrados"])
            tabla.writerow((codigo, len(fila["manzanas"]), len(planes[codigo]),
                            len(nuevas[codigo]) if codigo in habilitados else 0, " | ".join(incidencias)))
    print(f"Territorios con propuesta completa: {len(habilitados)} de {len(registros)}.")
    print("Nuevas manzanas:", {c: len(nuevas[c]) for c in habilitados if nuevas[c]})
    print(salida.resolve())


if __name__ == "__main__":
    main()
