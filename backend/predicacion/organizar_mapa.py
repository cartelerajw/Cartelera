"""Operaciones sobre una copia del mapa. Los ids negativos solo viven en el borrador."""
from collections import Counter, defaultdict
import json
from uuid import uuid4

from django.core.exceptions import ValidationError
from shapely import to_geojson, union_all
from shapely.geometry import LineString, Point, Polygon, shape
from shapely.ops import split

from .models import ContornoManzana, Manzana, Territorio


ETIQUETAS = {"renombrar_manzana", "intercambiar_etiquetas", "renumerar_manzanas"}


def etiqueta_automatica(numero, formato):
    if formato == "numeros":
        return str(numero)
    letras = ""
    while numero:
        numero, resto = divmod(numero - 1, 26)
        letras = chr(65 + resto) + letras
    return letras


def geometria(forma):
    return json.loads(to_geojson(forma))


def exigir(condicion, mensaje):
    if not condicion:
        raise ValidationError(mensaje)


def dividir(pieza, linea):
    forma = shape(pieza["geometria"])
    exigir(forma.geom_type == "Polygon", "Elegí una manzana de una sola superficie.")
    a, b = linea
    dx, dy = b[0]-a[0], b[1]-a[1]
    largo = max(abs(dx), abs(dy))
    exigir(largo > 1e-10, "Marcá dos puntos distintos para definir el corte.")
    xmin, ymin, xmax, ymax = forma.bounds
    factor = 2 * max(xmax-xmin, ymax-ymin) / largo
    recta = LineString([(a[0]-dx*factor, a[1]-dy*factor), (b[0]+dx*factor, b[1]+dy*factor)])
    partes = list(split(forma, recta).geoms)
    exigir(len(partes) == 2 and all(p.area > 1e-16 for p in partes),
           "La recta debe atravesar la manzana y dejar exactamente dos partes.")
    # La etiqueta original queda del lado del punto actual o en la parte mayor.
    punto = pieza.get("centro")
    return sorted(partes, key=lambda p: (bool(punto and p.covers(Point(punto))), p.area), reverse=True)


class Organizacion:
    def __init__(self, piezas):
        self.piezas = piezas
        self.avisos = []
        self.divididas = set()
        self.bajas = set()
        self.absorbidos = set()
        self.originales = {p["id"]: p["territorio"] for p in piezas}
        self.reservadas = defaultdict(Counter)
        for tid, letra in Manzana.objects.values_list("territorio_id", "etiqueta"):
            self.reservadas[tid][letra.casefold()] += 1
        self.codigos = {c.casefold() for c in Territorio.objects.values_list("codigo", flat=True)}

    def grupo(self, tid):
        grupo = [p for p in self.piezas if p["territorio"] == tid]
        exigir(grupo and all(p["editable"] for p in grupo), "Seleccioná un territorio editable.")
        return grupo

    def nombre(self, paso, anterior=None):
        codigo = paso["codigo"]
        if codigo != anterior:
            exigir(codigo.casefold() not in self.codigos, "Ese código ya existe o está reservado por una baja.")
            self.codigos.add(codigo.casefold())
        return {"codigo": codigo, "color": paso["color"]}

    def trasladar(self, seleccion, destino):
        exigir(all(p["territorio"] != destino["territorio"] for p in seleccion),
               "Elegí otro territorio de destino.")
        for p in seleccion:
            ocupadas = self.reservadas[destino["territorio"]]
            for i, letra in enumerate(p["letras"]):
                self.reservadas[p["territorio"]][letra.casefold()] -= 1
                nueva, n = letra, 1
                while ocupadas[nueva.casefold()]:
                    sufijo = f" ({p['codigo']}{', '+str(n) if n > 1 else ''})"
                    nueva = letra[:50-len(sufijo)] + sufijo
                    n += 1
                ocupadas[nueva.casefold()] += 1
                p["letras"][i] = nueva
            p.update(destino)

    def etiquetar(self, paso, grupo):
        exigir(all(p.get("puntos") for p in grupo), "Elegí un territorio con manzanas editables.")
        indices = {pk: (p, i) for p in grupo for i, pk in enumerate(p["puntos"])}
        seleccion = paso.get("puntos", list(indices))
        exigir(all(pk in indices for pk in seleccion), "Las etiquetas deben ser del mismo territorio.")
        ocupadas = self.reservadas[paso["territorio"]]
        anteriores = {}
        for pk in seleccion:
            pieza, i = indices[pk]
            anteriores[pk] = pieza["letras"][i]
            ocupadas[anteriores[pk].casefold()] -= 1
        if paso["accion"] == "renombrar_manzana":
            nuevas = {seleccion[0]: paso["letra"]}
        elif paso["accion"] == "intercambiar_etiquetas":
            a, b = seleccion
            nuevas = {a: anteriores[b], b: anteriores[a]}
        else:
            # Un punto interior por contorno. Los puntos de un contorno fusionado
            # se numeran juntos, independientemente de sus etiquetas anteriores.
            orden = []
            for p in grupo:
                centro = shape(p["geometria"]).representative_point()
                orden.extend((-centro.y, centro.x, pk) for pk in p["puntos"])
            nuevas = {}
            n = 0
            for _, _, pk in sorted(orden):
                while True:
                    n += 1
                    candidata = etiqueta_automatica(n, paso["formato"])
                    if not ocupadas[candidata.casefold()]:
                        break
                nuevas[pk] = candidata
        exigir(anteriores != nuevas, "Las etiquetas ya coinciden. No hay cambios para aplicar.")
        for pk, letra in nuevas.items():
            exigir(not ocupadas[letra.casefold()],
                   "Esa etiqueta ya existe o está reservada por una baja. Elegí otra o usá Intercambiar etiquetas.")
            pieza, i = indices[pk]
            pieza["letras"][i] = letra
            ocupadas[letra.casefold()] += 1

    def aplicar(self, paso, numero):
        accion = paso["accion"]
        tid = paso.get("territorio")
        grupo = self.grupo(tid) if tid else []
        if accion in ETIQUETAS:
            self.etiquetar(paso, grupo)
            return
        if accion == "editar_territorio":
            datos = self.nombre(paso, grupo[0]["codigo"])
            for p in grupo:
                p.update(datos)
            return
        if accion == "baja_territorio":
            exigir({p["id"] for p in grupo} == {k for k, t in self.originales.items() if t == tid},
                   "El territorio tiene cambios de manzanas. Deshacelos o guardalos antes de darlo de baja.")
            self.bajas.add(tid)
            self.avisos.append(f"Se dará de baja el territorio {grupo[0]['codigo']} completo.")
            self.piezas[:] = [p for p in self.piezas if p["territorio"] != tid]
            return

        claves = paso.get("ids", [])
        por_id = {p["id"]: p for p in self.piezas}
        exigir(len(set(claves)) == len(claves) and all(k in por_id for k in claves),
               "Revisá las manzanas seleccionadas.")
        seleccion = [por_id[k] for k in claves]
        exigir(all(p["editable"] and p["letras"] for p in grupo + seleccion),
               "Esta operación requiere manzanas delimitadas por ejes de calle.")
        if accion in ("crear_territorio", "trasladar", "fusionar_territorios"):
            origenes = {p["territorio"] for p in seleccion}
            if accion == "fusionar_territorios":
                seleccion = [p for p in self.piezas if p["territorio"] in origenes]
                self.absorbidos.update(origenes)
                self.avisos.append("Se darán de baja los territorios absorbidos. Las salidas anteriores conservan su territorio.")
            else:
                exigir(all(any(p["id"] not in claves for p in self.grupo(t)) for t in origenes),
                       "Un territorio quedaría vacío. Usá Fusionar territorios o cambiá su número.")
            destino = ({"territorio": -numero, **self.nombre(paso)} if accion == "crear_territorio"
                       else {k: grupo[0][k] for k in ("territorio", "codigo", "color")})
            self.trasladar(seleccion, destino)
            return

        if accion == "fusionar_manzanas":
            exigir(len({p["territorio"] for p in seleccion}) == 1,
                   "Las manzanas deben pertenecer al mismo territorio.")
            formas = [shape(p["geometria"]) for p in seleccion]
            unida = union_all(formas)
            exigir(unida.geom_type == "Polygon" and unida.is_valid and
                   abs(sum(f.area for f in formas)-unida.area) <= 1e-16,
                   "Elegí manzanas vecinas que compartan un borde y no se superpongan.")
            # Un contorno admite varias etiquetas. Se conservan los puntos y sus teléfonos.
            self.piezas[:] = [p for p in self.piezas if p["id"] not in claves]
            self.piezas.append({**seleccion[0], "id": f"n{numero}", "geometria": geometria(unida),
                                "letras": [l for p in seleccion for l in p["letras"]],
                                "puntos": [i for p in seleccion for i in p["puntos"]]})
            return
        if accion == "baja_manzana":
            p = seleccion[0]
            exigir(len(self.grupo(p["territorio"])) > 1,
                   "Es la última manzana. Para quitarla, da de baja el territorio.")
            self.avisos.append(f"Se retirará {p['codigo']} · {', '.join(p['letras'])}. Quedará sin cobertura.")
            self.piezas.remove(p)
            return

        if accion == "dividir":
            origen = seleccion[0]
            original, nueva = dividir(origen, paso["trazo"])
            self.divididas.add(origen["id"])
            origen["geometria"] = geometria(original)
        else:
            nueva = Polygon(paso["trazo"])
            exigir(nueva.is_valid and nueva.area > 1e-16, "Revisá el dibujo. Los lados no deben cruzarse.")
            origen = grupo[0] if grupo else {"territorio": -numero, **self.nombre(paso)}
        letra = paso["letra"]
        reservadas = self.reservadas[origen["territorio"]]
        exigir(not reservadas[letra.casefold()], "Esa letra ya está en uso o reservada. Elegí otra.")
        reservadas[letra.casefold()] += 1
        self.piezas.append({**{k: origen[k] for k in ("territorio", "codigo", "color")},
                            "editable": True, "id": f"n{numero}", "letras": [letra],
                            "puntos": [-numero], "geometria": geometria(nueva)})

    def persistir(self, cambios, iniciales):
        """Se ejecuta bajo el bloqueo del editor, únicamente tras confirmar."""
        bajas = self.bajas | self.absorbidos
        Territorio.objects.filter(pk__in=self.bajas).update(activo=False)
        Territorio.objects.filter(pk__in=self.absorbidos).update(activo=False, geometria={})
        anteriores = {i for p in iniciales for i in p.get("puntos", [])}
        actuales = {i for p in self.piezas for i in p.get("puntos", [])}
        Manzana.objects.filter(pk__in=anteriores-actuales).exclude(territorio_id__in=self.bajas).update(activa=False)
        antiguos = {p["id"]: p for p in iniciales}
        vigentes = {p["id"] for p in self.piezas}
        recalcular = {p["territorio"] for p in iniciales if p["id"] not in vigentes}
        ids = set()
        nuevos = {}
        existentes = Manzana.objects.in_bulk({pk for p in cambios for pk in p.get("puntos", []) if pk > 0})
        # PostgreSQL comprueba la unicidad por fila. Liberar las etiquetas en
        # la misma transacción permite permutaciones sin borrar ni recrear puntos.
        liberar = [existentes[pk] for p in cambios for pk, letra in zip(p.get("puntos", []), p["letras"])
                   if pk > 0 and (existentes[pk].etiqueta != letra or existentes[pk].territorio_id != p["territorio"])]
        for punto in liberar:
            punto.etiqueta = uuid4().hex
        Manzana.objects.bulk_update(liberar, ["etiqueta"])
        modificar = []
        for p in cambios:
            tid = p["territorio"]
            datos = {"codigo": p["codigo"], "color": p["color"]}
            if tid < 0:
                if tid not in nuevos:
                    nuevos[tid] = Territorio.objects.create(
                        **datos, definido_por_manzanas=True, delimitado_por_ejes=True).pk
                tid = nuevos[tid]
            elif tid not in ids:
                Territorio.objects.filter(pk=tid).update(**datos)
            ids.add(tid)
            if not p["letras"]:
                Territorio.objects.filter(pk=tid).update(geometria=p["geometria"])
                continue
            if p["id"].startswith("n"):
                recalcular.add(tid)
                cid = ContornoManzana.objects.create(codigo="mapa-"+uuid4().hex,
                    geometria=p["geometria"], limite_vial=p["geometria"]).pk
            else:
                inicial = antiguos[p["id"]]
                cid = int(p["id"][1:])
                if inicial["geometria"] != p["geometria"]:
                    ContornoManzana.objects.filter(pk=cid).update(limite_vial=p["geometria"])
                    recalcular.add(tid)
                if inicial["territorio"] != tid:
                    recalcular.update([inicial["territorio"], tid])
                elif p["id"] not in self.divididas and inicial["letras"] == p["letras"]:
                    continue
            forma = shape(p["geometria"])
            for pk, letra in zip(p["puntos"], p["letras"], strict=True):
                punto = existentes[pk] if pk > 0 else Manzana()
                punto.territorio_id, punto.etiqueta, punto.contorno_id = tid, letra, cid
                if pk < 0 or (p["id"] in self.divididas and (None in (punto.longitud, punto.latitud)
                              or not forma.covers(Point(punto.longitud, punto.latitud)))):
                    centro = forma.representative_point()
                    punto.longitud, punto.latitud = centro.x, centro.y
                if pk < 0:
                    punto.save()
                else:
                    modificar.append(punto)
        Manzana.objects.bulk_update(modificar, ["territorio", "etiqueta", "contorno", "longitud", "latitud"])
        return ids | recalcular | {i for i in bajas if i > 0}, set(nuevos.values()), recalcular
