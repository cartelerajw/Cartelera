"""Edición de la malla. Una operación siempre afecta a todos los lados incidentes."""
from collections import defaultdict
from copy import deepcopy
import hashlib
import json
from math import cos, hypot, radians

from django.contrib.admin.models import ADDITION, CHANGE, LogEntry
from django.core.exceptions import ValidationError
from django.db import transaction
from shapely import get_parts, make_valid, union_all
from shapely.affinity import scale
from shapely.errors import GEOSException
from shapely.geometry import MultiPolygon, Polygon, shape

from config.panel import bloquear_edicion
from .models import ContornoManzana, Manzana, Territorio, validar_geometria
from .organizar_mapa import ETIQUETAS, Organizacion, geometria
from .simplificar_limites import simplificar
from .traslado_manzanas import OrigenModificado, recalcular_limites


TOLERANCIA_METROS = 0.10
TOLERANCIA_OPCIONAL = 0.50
AREA_RESIDUAL = 1e-16  # Grados cuadrados. Mismo umbral en el recorte y en la revisión final.


def unificar_vertices(piezas, iniciales, pasos):
    """Alinear destinos nuevos con esquinas existentes después de reproducir el lote."""
    destinos = {tuple(p["destino"]) for p in pasos if "destino" in p}
    if not destinos:
        return 0
    presentes = defaultdict(set)
    for pieza in piezas:
        for aro in anillos(pieza["geometria"]):
            for xy in aro[:-1]:
                presentes[tuple(xy)].add(pieza["id"])
    fijos = defaultdict(set)
    for clave, pieza in iniciales.items():
        for aro in anillos(pieza["geometria"]):
            for xy in aro[:-1]:
                if clave in presentes.get(tuple(xy), ()):
                    fijos[tuple(xy)].add(clave)
    equivalencias = {}
    for punto in (destinos & presentes.keys()) - fijos.keys():
        x, y = punto
        horizontal = 111320 * cos(radians(y))
        candidatos = ((hypot((a-x)*horizontal, (b-y)*111320), (a,b))
                      for (a,b), propietarios in fijos.items()
                      if abs(b-y)*111320 <= TOLERANCIA_METROS and len(propietarios | presentes[punto]) > 1)
        distancia, fijo = min(candidatos, default=(float("inf"), None))
        if distancia <= TOLERANCIA_METROS:
            equivalencias[punto] = list(fijo)
    if equivalencias:
        for p in piezas:
            if not p["editable"]:
                continue
            for aro in anillos(p["geometria"]):
                if not any(tuple(xy) in equivalencias for xy in aro):
                    continue
                nuevo = []
                for xy in aro:
                    punto = equivalencias.get(tuple(xy), xy)
                    if not nuevo or nuevo[-1] != punto:
                        nuevo.append(punto)
                if len(nuevo) < 4:
                    raise ValidationError("Dos esquinas quedarían juntas. Separalas o desactivá Ajustar a bordes.")
                aro[:] = nuevo
    return len(equivalencias)


def alinear_franja(forma, vecina, zona, historica, margen):
    """Corregir únicamente una franja estrecha pegada a ambos bordes."""
    if historica.area > 0:
        zona = zona.difference(historica)
    if zona.area <= AREA_RESIDUAL or zona.area >= forma.area * .01:
        return None
    if forma.geom_type not in ("Polygon", "MultiPolygon"):
        return None
    # Medir en metros locales. El recorte usa las coordenadas originales para
    # que ambas piezas compartan exactamente el borde, sin reproyectarlo.
    centro = zona.centroid
    horizontal = 111320 * cos(radians(centro.y))
    if horizontal < 1:
        return None

    def metros(g):
        return scale(g, xfact=horizontal, yfact=111320, origin=centro)

    try:
        franja = metros(zona)
        if not all(metros(g.boundary).buffer(margen).covers(franja)
                   for g in (forma, vecina)):
            return None
        resultado = forma.difference(zona if historica.area > 0 else vecina)
        if (resultado.is_empty or not resultado.is_valid or resultado.geom_type != forma.geom_type
                or sorted(len(p.interiors) for p in get_parts(resultado)) !=
                   sorted(len(p.interiors) for p in get_parts(forma))):
            return None
        # touches exige coincidencia exacta incluso en intersecciones calculadas
        # sobre lados oblicuos. Comprobar el contacto y el área nueva por separado.
        if (resultado.intersects(vecina)
                and resultado.intersection(vecina).difference(historica).area <= AREA_RESIDUAL):
            return resultado
    except GEOSException:
        return None


def sugerir_recorte(dibujo, vecina):
    """Solo proponer un trazo simple que conserve la mayor parte del dibujo."""
    try:
        resto = dibujo.difference(vecina)
        if (resto.geom_type == "Polygon" and resto.is_valid and not resto.interiors
                and resto.area > max(1e-16, dibujo.area / 2)
                and len(resto.exterior.coords) <= 201):
            return geometria(resto)["coordinates"][0][:-1]
    except GEOSException:
        # La sugerencia es opcional. Conservar el diagnóstico del cruce.
        return None


def nombre_pieza(pieza):
    texto = f"territorio {pieza['codigo']}"
    if pieza["letras"]:
        texto += " · " + ", ".join(pieza["letras"])
    return texto


class Superposicion(ValidationError):
    """Devolver solo la superficie nueva en conflicto, sin contactos lineales."""

    def __init__(self, primera, segunda, zona):
        super().__init__(f"Se superponen dos zonas del mapa. Revisá el {nombre_pieza(primera)} y el {nombre_pieza(segunda)}.")
        poligonos = [p for p in get_parts(zona) if p.geom_type == "Polygon" and p.area > 0]
        self.conflicto = {
            "piezas": [primera["id"], segunda["id"]],
            "zona": geometria(MultiPolygon(poligonos)),
        }


def documento(bloquear=False):
    def filas(modelo):
        consulta = modelo.objects.order_by("pk")
        return consulta.select_for_update() if bloquear else consulta

    territorios = list(filas(Territorio).filter(activo=True).exclude(geometria={}))
    vinculos = defaultdict(lambda: defaultdict(list))
    propietarios = defaultdict(set)
    for t, c, letra, pk, x, y in filas(Manzana).filter(activa=True).values_list(
        "territorio_id", "contorno_id", "etiqueta", "pk", "longitud", "latitud"
    ):
        vinculos[t][c].append((letra, pk, [x, y] if x is not None and y is not None else None))
        propietarios[c].add(t)
    viales = {c.pk: c.limite_vial for c in filas(ContornoManzana).filter(
        pk__in=propietarios.keys(), limite_vial__isnull=False
    )}
    piezas = []
    for t in territorios:
        base = {"territorio": t.pk, "codigo": t.codigo, "color": t.color}
        bloques = vinculos[t.pk]
        if t.definido_por_manzanas and t.delimitado_por_ejes and bloques and all(
            viales.get(c) and propietarios[c] == {t.pk} for c in bloques
        ):
            for c, puntos in bloques.items():
                piezas.append({**base, "id": f"m{c}", "letras": [p[0] for p in puntos],
                               "puntos": [p[1] for p in puntos], "centro": puntos[0][2],
                               "geometria": viales[c], "editable": True})
        else:
            # Nunca sustituir un límite calculado con una copia que se perdería al trasladar.
            piezas.append({**base, "id": f"t{t.pk}", "letras": [],
                           "geometria": t.geometria, "editable": not t.definido_por_manzanas})
    # Una baja reserva la etiqueta y puede alterar la numeración automática.
    reservas = list(filas(Manzana).filter(activa=False).values_list("territorio_id", "etiqueta"))
    estado = [piezas, [t.geometria for t in territorios], reservas]
    revision = hashlib.sha256(json.dumps(estado, sort_keys=True).encode()).hexdigest()
    return {"revision": revision, "piezas": piezas}


def anillos(geo):
    if geo["type"] == "Polygon":
        yield from geo["coordinates"]
    else:
        for poligono in geo["coordinates"]:
            yield from poligono


def interior(p, a, b):
    # Tolerancia solo para el redondeo de una proyección sobre el segmento.
    dx, dy = b[0] - a[0], b[1] - a[1]
    largo2 = dx * dx + dy * dy
    if not largo2:
        return False
    t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / largo2
    return (0 < t < 1 and abs(a[0] + dx*t - p[0]) < 1e-11
            and abs(a[1] + dy*t - p[1]) < 1e-11)


def dividir_tramos(piezas, punto):
    """Si un lado tiene más vértices, copiar sus divisiones antes de doblar el otro."""
    aros = [aro for p in piezas for aro in anillos(p["geometria"])]
    puntos = {tuple(p) for aro in aros for p in aro[:-1]}
    for pieza in piezas:
        if not pieza["editable"]:
            continue
        for aro in anillos(pieza["geometria"]):
            for i in range(len(aro)-2, -1, -1):
                a, b = aro[i], aro[i+1]
                if punto != a and punto != b and not interior(punto, a, b):
                    continue
                cortes = [list(p) for p in puntos if p != tuple(a) and p != tuple(b)
                          and interior(p, a, b)]
                cortes.sort(key=lambda p: (a[0]-p[0])**2 + (a[1]-p[1])**2)
                aro[i+1:i+1] = cortes


def aplicar(piezas, paso):
    """También divide tramos con distinta cantidad de puntos a cada lado."""
    origen, accion = paso["punto"], paso["accion"]
    destino = paso.get("destino")
    if accion == "mover" and destino == origen:
        raise ValidationError("Elegí una posición distinta para el vértice.")
    dividir_tramos(piezas, origen)
    if accion == "insertar":
        # El punto medio identifica el tramo aunque se arrastre fuera de la línea.
        if any(origen in aro for p in piezas for aro in anillos(p["geometria"])):
            raise ValidationError("Ese punto ya existe. Mové el vértice que está allí.")
    referencias = []
    vecinos = set()
    encontrado = False
    for pieza in piezas:
        for aro in anillos(pieza["geometria"]):
            for i, (a, b) in enumerate(zip(aro, aro[1:])):
                if a == origen:
                    encontrado = True
                    vecinos.update((tuple(aro[i-1 if i else -2]), tuple(b)))
                    referencias.append((pieza, aro, i, False))
                elif b != origen and interior(origen, a, b):
                    vecinos.update((tuple(a), tuple(b)))
                    referencias.append((pieza, aro, i+1, True))
    if not referencias or (accion != "insertar" and not encontrado):
        raise ValidationError("No se encontró ese vértice o tramo. Volvé a elegirlo.")
    if accion == "quitar" and len(vecinos) != 2:
        raise ValidationError("En este cruce confluyen varios bordes. Podés moverlo, pero no eliminarlo.")
    for pieza, aro, i, insertar in reversed(referencias):
        if not pieza["editable"]:
            raise ValidationError("Ese borde pertenece también a un contorno protegido.")
        if accion == "quitar":
            if insertar:
                continue
            if len(aro) <= 4:
                raise ValidationError("El contorno necesita al menos tres vértices.")
            aro.pop(i)
        elif insertar:
            aro.insert(i, destino)
        else:
            aro[i] = destino
        aro[-1] = aro[0]
    if destino:
        # Si el nuevo vértice cae sobre otra arista, dejarla dividida exactamente allí.
        for pieza in piezas:
            if not pieza["editable"]:
                continue
            for aro in anillos(pieza["geometria"]):
                for i in range(len(aro)-2, -1, -1):
                    a, b = aro[i:i+2]
                    if destino not in (a, b) and interior(destino, a, b):
                        aro.insert(i+1, destino)


def preparar(base, pasos, ajustar_bordes=False, ampliar_ajuste=False):
    piezas = deepcopy(base["piezas"])
    plan = Organizacion(piezas)
    iniciales = {p["id"]: p for p in base["piezas"]}
    for numero, paso in enumerate(pasos, 1):
        if paso["accion"] in ("mover", "insertar", "quitar"):
            aplicar(piezas, paso)
        elif paso["accion"] == "simplificar_varias":
            objetivos = paso["objetivos"]
            cantidad = simplificar(piezas, objetivos)
            tipo = "perímetros" if objetivos[0].startswith("p") else "manzanas"
            plan.avisos.append(f"Selección de {tipo} ({len(objetivos)}). "
                               + ("Se quitó 1 punto." if cantidad == 1 else f"Se quitaron {cantidad} puntos."))
        elif paso["accion"] == "simplificar":
            objetivo = paso["objetivo"]
            cantidad = simplificar(piezas, [objetivo])
            pieza = next(p for p in piezas if objetivo in (p["id"], f"p{p['territorio']}"))
            nombre = f"territorio {pieza['codigo']}" if objetivo.startswith("p") else nombre_pieza(pieza)
            plan.avisos.append(f"Se simplificó el borde del {nombre}. "
                               + ("Se quitó 1 punto." if cantidad == 1 else f"Se quitaron {cantidad} puntos."))
        else:
            plan.aplicar(paso, numero)
    if ajustar_bordes and unificar_vertices(piezas, iniciales, pasos):
        plan.avisos.append(f"Se unieron puntos a una esquina vecina (hasta {TOLERANCIA_METROS * 100:g} cm).")
    cambios = [p for p in piezas if p != iniciales.get(p["id"])]
    # Mostrar el resultado neto, aun cuando se traslada y renumera en el mismo lote.
    previas = {pk: (p["codigo"], letra) for p in iniciales.values()
               for pk, letra in zip(p.get("puntos", []), p["letras"])}
    for p in cambios:
        for pk, letra in zip(p.get("puntos", []), p["letras"]):
            if pk in previas and previas[pk][1] != letra:
                codigo, anterior = previas[pk]
                origen = anterior if codigo == p["codigo"] else f"{codigo} · {anterior}"
                plan.avisos.append(f"Territorio {p['codigo']} · {origen} → {letra}")
    if all(paso["accion"] in ETIQUETAS for paso in pasos):
        return plan, cambios
    originales = {p["id"]: make_valid(shape(p["geometria"])) for p in base["piezas"]}
    actuales = {p["id"]: originales[p["id"]] for p in piezas if p["id"] in originales}
    por_id = {p["id"]: p for p in piezas}
    for p in cambios:
        geo = p["geometria"]
        validar_geometria(geo)
        forma = shape(geo)
        if not forma.is_valid or forma.is_empty or any(
            a == b for aro in anillos(geo) for a, b in zip(aro, aro[1:])
        ):
            raise ValidationError(f"El contorno de {p['codigo']} se cruza o tiene puntos repetidos.")
        actuales[p["id"]] = forma
    # Agotar el ajuste normal antes de considerar la opción solicitada por el editor.
    margenes = [TOLERANCIA_METROS] if ajustar_bordes else []
    if ajustar_bordes and ampliar_ajuste:
        margenes.append(TOLERANCIA_OPCIONAL)
    for margen in margenes:
        for p in cambios:
            clave = p["id"]
            antes = originales.get(clave)
            if not p["editable"] or antes is None or actuales[clave].equals(antes):
                continue
            for k, otra in actuales.items():
                forma = actuales[clave]
                if k == clave or k not in originales or not forma.intersects(otra):
                    continue
                zona = forma.intersection(otra)
                if zona.area <= AREA_RESIDUAL:
                    continue
                alineada = alinear_franja(forma, otra, zona, antes.intersection(originales[k]), margen)
                if alineada is not None:
                    p["geometria"] = geometria(alineada)
                    validar_geometria(p["geometria"])
                    actuales[clave] = alineada
                    plan.avisos.append(
                        f"Se alineó el borde entre {nombre_pieza(p)} y {nombre_pieza(por_id[k])} "
                        f"(hasta {margen * 100:g} cm)."
                    )
    # Volver a comprobar el conjunto completo, incluidos los otros vecinos.
    for p in cambios:
        clave = p["id"]
        forma = actuales[clave]
        for k, otra in actuales.items():
            if k == clave:
                continue
            antes, vecina = originales.get(clave, Polygon()), originales.get(k, Polygon())
            if forma.intersects(otra):
                anterior = antes.intersection(vecina)
                actual = forma.intersection(otra)
                zona = actual.difference(anterior)
                if zona.area > AREA_RESIDUAL:
                    error = Superposicion(p, por_id[k], zona)
                    if (ajustar_bordes and not ampliar_ajuste and p["editable"]
                            and clave in originales and k in originales and not forma.equals(antes)
                            and alinear_franja(forma, otra, actual, anterior, TOLERANCIA_OPCIONAL) is not None):
                        error.conflicto["ajuste_opcional_cm"] = round(TOLERANCIA_OPCIONAL * 100)
                    nuevo = f"n{len(pasos)}"
                    if pasos[-1]["accion"] == "dibujar" and nuevo in (clave, k):
                        recorte = sugerir_recorte(actuales[nuevo], otra if clave == nuevo else forma)
                        if recorte:
                            error.conflicto["recorte"] = recorte
                    raise error
            elif antes.touches(vecina) and not any(
                paso["accion"] == "dividir" and (clave in paso["ids"] or k in paso["ids"]) for paso in pasos
            ):
                raise ValidationError("Ese cambio separaría dos límites que estaban unidos.")
    def huecos(formas):
        return union_all([Polygon(aro) for pol in get_parts(union_all(list(formas.values())))
                          if pol.geom_type == "Polygon" for aro in pol.interiors])
    if huecos(actuales).difference(huecos(originales)).area > 1e-16:
        plan.avisos.append("El cambio deja un nuevo espacio cerrado sin cobertura. Revisá el mapa antes de confirmar.")
    return plan, cambios


@transaction.atomic
def guardar(revision, pasos, usuario, ajustar_bordes=False, ampliar_ajuste=False):
    bloquear_edicion(Manzana)
    base = documento(bloquear=True)
    if revision != base["revision"]:
        raise OrigenModificado
    plan, cambios = preparar(base, pasos, ajustar_bordes, ampliar_ajuste)
    if not cambios and plan.piezas == base["piezas"]:
        raise ValidationError("No hay cambios que guardar.")
    ids, nuevos, recalcular = plan.persistir(cambios, base["piezas"])
    recalcular_limites(recalcular)
    afectados = Territorio.objects.filter(pk__in=ids)
    for t in afectados.filter(activo=True):
        if not t.geometria or not shape(t.geometria).is_valid:
            raise ValidationError("El límite resultante no es válido. Revisá los vértices.")
    for tipo, filas in ((ADDITION, afectados.filter(pk__in=nuevos)), (CHANGE, afectados.exclude(pk__in=nuevos))):
        if filas.exists():
            LogEntry.objects.log_actions(
                user_id=usuario.pk, queryset=filas, action_flag=tipo,
                change_message="Ajuste de límites en el mapa. " + ", ".join(p["accion"] for p in pasos)
                + (" (alineación ampliada)" if ampliar_ajuste else ""),
            )
    return documento()
