"""Altas de borradores por CSV. La revisión no escribe ni almacena archivos."""
import csv
import hashlib
import io
import json
import re
from collections import defaultdict
from datetime import datetime
from pathlib import Path

from django.contrib.admin.models import ADDITION, LogEntry
from django.core import signing
from django.core.exceptions import ValidationError as ErrorModelo
from django.db import IntegrityError, transaction
from django.http import HttpResponse, QueryDict
from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view, parser_classes, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from congregacion.models import Persona
from predicacion.models import Lugar, Salida, Territorio, TurnoExhibidor
from reuniones.models import Parte, Reunion
from reuniones.publicacion import mensajes_revision
from . import editor_reuniones, panel
from .instancia import actual
from .planillas_excel import leer_excel

COLUMNAS = {
    "entre-semana": "fecha hora seccion tipo tema referencia minutos rol persona rol_2 persona_2",
    "reunion-publica": "fecha hora presidente cantico discurso orador orador_invitado congregacion conductor lector",
    "predicacion": "fecha hora modalidad lugar encuentro conductor auxiliar territorios notas",
    "exhibidores": "fecha inicio fin lugar participantes evento cupo lluvia notas",
}
TAREAS = {"entre-semana": "reuniones", "reunion-publica": "reuniones",
          "predicacion": "salidas", "exhibidores": "exhibidores"}
MAX_FILAS = 200


def acceso(request, seccion):
    if seccion not in COLUMNAS:
        raise ValidationError("Esta sección no admite planillas.")
    if not request.user.is_staff:
        raise PermissionDenied("Solo los administradores pueden importar planillas.")
    tarea = TAREAS[seccion]
    config = panel.modulo(request, tarea, "add")
    if tarea == "reuniones":
        editor_reuniones.acceso(request.user)
        for nombre in ("partes", "asignaciones", "apoyos"):
            for accion in ("add", "change"):
                panel.modulo(request, nombre, accion)
    if tarea == "salidas":
        panel.modulo(request, tarea, "change")
        for nombre in ("personas", "lugares", "territorios"):
            panel.modulo(request, nombre)
    return config


def leer(archivo, columnas):
    nombre = archivo.name.lower()
    if archivo.size > 512 * 1024 or not nombre.endswith((".xlsx", ".csv")):
        raise ValidationError("Elegí un archivo de Excel (.xlsx) o CSV de hasta 512 KB.")
    if nombre.endswith(".xlsx"):
        return leer_excel(archivo, columnas, MAX_FILAS)
    try:
        texto = archivo.read().decode("utf-8-sig")
    except UnicodeDecodeError:
        raise ValidationError("Guardá la planilla como CSV UTF-8 en Excel.") from None
    if not texto.strip() or "\x00" in texto:
        raise ValidationError("El archivo está vacío o no es un CSV válido.")
    separador = ";" if ";" in texto.splitlines()[0] else ","
    lector = csv.reader(io.StringIO(texto, newline=""), delimiter=separador, strict=True)
    filas = []
    try:
        if [v.strip().lower() for v in next(lector)] != columnas:
            raise ValidationError("Los encabezados no coinciden. Descargá la plantilla de esta sección.")
        for numero, celdas in enumerate(lector, 2):
            if not any(v.strip() for v in celdas):
                continue
            if len(celdas) != len(columnas):
                raise ValidationError(f"Fila {numero}. Se esperaban {len(columnas)} columnas.")
            if len(filas) >= MAX_FILAS:
                raise ValidationError(f"Dividí el archivo en lotes de hasta {MAX_FILAS} filas.")
            filas.append((numero, dict(zip(columnas, (v.strip() for v in celdas)))))
    except csv.Error:
        raise ValidationError(f"Revisá las comillas y separadores cerca de la línea {lector.line_num}.") from None
    if not filas:
        raise ValidationError("Completá al menos una fila debajo de los encabezados.")
    return filas


def normal(valor):
    return " ".join(valor.casefold().split())


class Catalogos:
    def __init__(self, seccion):
        personas = Persona.objects.filter(activo=True, trasladada=False)
        if seccion != "exhibidores":
            personas = personas.filter(procedencia=None)
        self.fuentes = {
            "persona": personas.values_list("nombre", "pk"),
            "lugar": Lugar.disponibles(
                Lugar.Uso.EXHIBIDORES if seccion == "exhibidores" else Lugar.Uso.PREDICACION
            ).values_list("nombre", "pk"),
            "territorio": Territorio.objects.filter(activo=True).values_list("codigo", "pk"),
        }
        self.indices = {}

    def resolver(self, tipo, nombre):
        if not nombre:
            return None
        if tipo not in self.indices:
            indice = defaultdict(list)
            for etiqueta, pk in self.fuentes[tipo]:
                indice[normal(etiqueta)].append(pk)
            self.indices[tipo] = indice
        ids = self.indices[tipo].get(normal(nombre), [])
        if len(ids) != 1:
            motivo = "hay varias coincidencias" if ids else "no hay una coincidencia activa"
            raise ValidationError(f"{tipo.capitalize()} «{nombre}» — {motivo}. Revisá el catálogo.")
        return ids[0]

    def varios(self, tipo, valor):
        if not valor:
            return []
        ids = [self.resolver(tipo, nombre.strip()) for nombre in valor.split("|")]
        if None in ids or len(set(ids)) != len(ids):
            raise ValidationError(f"Hay un valor vacío o repetido en la lista de {tipo}.")
        return ids


def fecha(valor):
    for formato in ("%d/%m/%Y", "%Y-%m-%d"):
        try:
            return datetime.strptime(valor, formato).date().isoformat()
        except ValueError:
            pass
    raise ValidationError("Usá una fecha válida en formato DD/MM/AAAA.")


def hora(valor):
    if not re.fullmatch(r"(?:[01]?\d|2[0-3]):[0-5]\d(?::00)?", valor):
        raise ValidationError("Indicá la hora en formato de 24 horas, por ejemplo 09:30.")
    return ":".join(valor.split(":")[:2]).zfill(5)


def actividad(seccion, tipo, tema, texto="", minutos=None, puestos=()):
    return dict(seccion=seccion, tipo_actividad=tipo, titulo=tema, texto=texto,
                duracion_minutos=minutos, asignaciones=list(puestos))


def partes(f, catalogos, publica):
    def puesto(rol, campo, invitado=""):
        return dict(rol=rol, persona=catalogos.resolver("persona", f[campo]),
                    requerido=None, orador_externo=invitado or None)

    if publica:
        return [
            actividad("Apertura", "informativa", "Presidente", puestos=[puesto("Presidente", "presidente")]),
            actividad("Apertura", "cancion", "Cántico", f["cantico"]),
            actividad("Discurso público", "expositiva", f["discurso"],
                      puestos=[puesto("Orador", "orador", f["orador_invitado"])]),
            actividad("Datos", "informativa", "Congregación", f["congregacion"]),
            actividad("Estudio", "informativa", "Conductor y lector",
                      puestos=[puesto("Conductor", "conductor"), puesto("Lector", "lector")]),
        ]
    puestos = []
    for sufijo in ("", "_2"):
        rol = f["rol" + sufijo]
        if rol:
            puestos.append(puesto(rol, "persona" + sufijo))
        elif f["persona" + sufijo]:
            raise ValidationError("Indicá el rol junto a cada participante.")
    tipos = {normal(s): k for k, etiqueta in Parte.TIPOS for s in (k, etiqueta)}
    tipo = tipos.get(normal(f["tipo"] or "sin_clasificar"))
    if not tipo:
        raise ValidationError("Tipo de actividad desconocido. Usá " + ", ".join(dict(Parte.TIPOS)) + ".")
    minutos = f["minutos"] or None
    if not minutos and re.fullmatch(r"canci[oó]n\s+\d+\s+y\s+oraci[oó]n", f["tema"], re.I):
        minutos = 5
    if not any((puestos, f["tema"], f["referencia"], f["tipo"], f["seccion"])):
        raise ValidationError("Completá la actividad o quitá la fila vacía.")
    return [actividad(f["seccion"], tipo, f["tema"], f["referencia"], minutos, puestos)]


def arreglo(f, catalogos, exhibidores):
    lugar = catalogos.resolver("lugar", f["lugar"])
    datos = dict(fecha=fecha(f["fecha"]), estado="borrador", lugar=lugar, notas=f["notas"])
    if exhibidores:
        if not lugar:
            raise ValidationError("Indicá el nombre de un lugar registrado.")
        lluvia = normal(f["lluvia"])
        if lluvia not in ("", "no", "sí", "si"):
            raise ValidationError("En lluvia escribí sí o no.")
        datos.update(inicio=hora(f["inicio"]), fin=hora(f["fin"]), especial=f["evento"],
                     cupo=f["cupo"] or 2, lluvia=lluvia in ("sí", "si"),
                     participantes=catalogos.varios("persona", f["participantes"]))
        clave = (datos["fecha"], datos["inicio"], datos["fin"], lugar)
    else:
        modalidad = normal(f["modalidad"])
        if modalidad in ("telefónica", "virtual"):
            modalidad = "telefonica"
        if modalidad not in ("presencial", "telefonica"):
            raise ValidationError("Indicá presencial o telefónica en modalidad.")
        if modalidad == "telefonica" and (f["encuentro"] or lugar):
            raise ValidationError("Una salida telefónica no lleva punto de encuentro.")
        datos.update(hora=hora(f["hora"]), modalidad=modalidad, encuentro=f["encuentro"],
                     conductor=catalogos.resolver("persona", f["conductor"]),
                     auxiliar=catalogos.resolver("persona", f["auxiliar"]),
                     territorios=catalogos.varios("territorio", f["territorios"]))
        clave = (datos["fecha"], datos["hora"], modalidad, lugar, normal(f["encuentro"]),
                 datos["conductor"], tuple(sorted(datos["territorios"])))
    return clave, datos


def preparar_formulario(config, datos, user):
    valores = QueryDict(mutable=True)
    for nombre, valor in datos.items():
        if isinstance(valor, list):
            valores.setlist(nombre, valor)
        elif valor is not None:
            valores[nombre] = valor
    form = panel.formulario(config, data=valores, user=user)
    if not form.is_valid():
        raise ValidationError([
            f"{campo} — {mensaje}" if campo != "__all__" else str(mensaje)
            for campo, mensajes in form.errors.items() for mensaje in mensajes
        ])
    if config[0] is TurnoExhibidor:
        panel.comprobar_ubicacion(form.instance)
    else:
        anteriores = Salida.objects.filter(
            fecha=datos["fecha"], hora=datos["hora"], modalidad=datos["modalidad"],
            lugar_id=datos["lugar"], conductor_id=datos["conductor"],
        ).prefetch_related("territorios")
        for anterior in anteriores:
            if (normal(anterior.encuentro) == normal(datos["encuentro"])
                    and sorted(t.pk for t in anterior.territorios.all()) == sorted(datos["territorios"])):
                raise ValidationError("Ya existe una salida con estos datos. Revisá los borradores.")
    return form


def errores_actividades(detalle, filas):
    """Asocia índices de actividad del programa con filas originales de la planilla."""
    if not isinstance(detalle, dict) or set(detalle) != {"partes"}:
        return []
    partes = detalle["partes"]
    # DRF 3.16 incluye las actividades válidas como {}. 3.18 envía solo los
    # índices con errores. Un error general debe conservarse a nivel de programa.
    if isinstance(partes, list) and len(partes) == len(filas):
        partes = dict(enumerate(partes))
    if not isinstance(partes, dict) or not all(
        isinstance(i, int) and 0 <= i < len(filas) for i in partes
    ):
        return []
    return [
        f"Fila {filas[i]} · " + " ".join(mensajes_revision(error))
        for i, error in sorted(partes.items()) if error
    ]


def preparar(request, seccion, config, filas):
    catalogos = Catalogos(seccion)
    programas, numeros, formularios = {}, {}, []
    errores = []
    for numero, f in filas:
        try:
            if config[0] is Reunion:
                publica = seccion == "reunion-publica"
                dia, inicio = fecha(f["fecha"]), hora(f["hora"])
                clave = dia, inicio
                nuevas = partes(f, catalogos, publica)
                if clave in programas:
                    if publica or nuevas[0] in programas[clave]["partes"]:
                        raise ValidationError("La reunión o actividad ya figura en la planilla.")
                    programas[clave]["partes"].extend(nuevas)
                    numeros[clave].append(numero)
                    continue
                datos = dict(fecha=dia, hora=inicio, tipo="publica" if publica else "entre_semana",
                             titulo="Reunión Pública" if publica else "Vida y Ministerio Cristianos",
                             accion="borrador", usa_imagenes=False, notas="", partes=nuevas, apoyos=[])
                if Reunion.objects.filter(tipo=datos["tipo"], fecha=dia, hora=inicio).exists():
                    raise ValidationError("Ya existe esa reunión. Abrí el programa existente para modificarlo.")
            else:
                clave, datos = arreglo(f, catalogos, config[0] is TurnoExhibidor)
                if clave in programas:
                    raise ValidationError(f"El horario y el arreglo se repiten en la fila {numeros[clave][0]}.")
                formularios.append(preparar_formulario(config, datos, request.user))
            programas[clave] = datos
            numeros[clave] = [numero]
        except ValidationError as exc:
            errores.append(f"Fila {numero} · " + " ".join(mensajes_revision(exc.detail)))
    if config[0] is Reunion:
        for clave, datos in programas.items():
            try:
                editor_reuniones.procesar_programa(request.user, datos, solo_validar=True)
            except (ValidationError, ErrorModelo) as exc:
                if seccion == "entre-semana" and isinstance(exc, ValidationError):
                    por_fila = errores_actividades(exc.detail, numeros[clave])
                    if por_fila:
                        errores.extend(por_fila)
                        continue
                mensajes = mensajes_revision(exc.detail) if isinstance(exc, ValidationError) else exc.messages
                referencias = ", ".join(map(str, numeros[clave]))
                etiqueta = "Fila" if len(numeros[clave]) == 1 else "Filas"
                errores.append(f"{etiqueta} {referencias} · " + " ".join(mensajes))
    if errores:
        raise ValidationError({"errores": errores})
    return list(programas.values()), formularios


def huella(request, seccion, filas, programas):
    # Incluye los ID resueltos para no confirmar una persona o lugar diferente.
    datos = [actual().esquema, request.user.pk, seccion, filas, programas]
    return hashlib.sha256(json.dumps(datos, sort_keys=True).encode()).hexdigest()


@never_cache
@api_view(["GET", "POST"])
@parser_classes([MultiPartParser])
@permission_classes([IsAuthenticated])
def importar(request, seccion):
    config = acceso(request, seccion)
    columnas = COLUMNAS[seccion].split()
    if request.method == "GET":
        if request.query_params.get("formato", "xlsx") == "xlsx":
            plantilla = Path(__file__).with_name("plantillas") / f"plantilla-{seccion}.xlsx"
            respuesta = HttpResponse(
                plantilla.read_bytes(),
                content_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
            respuesta["Content-Disposition"] = f'attachment; filename="{plantilla.name}"'
            return respuesta
        if request.query_params.get("formato") != "csv":
            raise ValidationError("Formato de plantilla desconocido.")
        respuesta = HttpResponse(content_type="text/csv; charset=utf-8")
        respuesta["Content-Disposition"] = f'attachment; filename="plantilla-{seccion}.csv"'
        respuesta.write("\ufeff")
        csv.writer(respuesta, delimiter=";").writerow(columnas)
        return respuesta

    archivos = request.FILES.getlist("archivo")
    accion = request.data.get("accion")
    if len(archivos) != 1 or accion not in ("revisar", "crear"):
        raise ValidationError("Seleccioná una sola planilla y revisala antes de crear borradores.")
    filas = leer(archivos[0], columnas)
    if accion == "revisar":
        programas, _ = preparar(request, seccion, config, filas)
        return Response({
            "revision": signing.dumps(huella(request, seccion, filas, programas), salt="planilla.v1"),
            "cantidad": len(programas), "columnas": columnas,
            "filas": [[n, *f.values()] for n, f in filas],
        })

    try:
        revision = signing.loads(request.data.get("revision") or "", salt="planilla.v1", max_age=1800)
    except (signing.BadSignature, TypeError, AttributeError):
        raise ValidationError("Volvé a revisar la planilla antes de guardar.") from None
    try:
        with transaction.atomic():
            panel.bloquear_edicion(config[0])
            programas, formularios = preparar(request, seccion, config, filas)
            if revision != huella(request, seccion, filas, programas):
                raise ValidationError("La planilla o sus referencias cambiaron. Volvé a revisarla.")
            if config[0] is Reunion:
                for datos in programas:
                    editor_reuniones.procesar_programa(request.user, datos)
            else:
                creados = [form.save() for form in formularios]
                LogEntry.objects.log_actions(
                    user_id=request.user.pk, queryset=creados, action_flag=ADDITION,
                    change_message="Borrador creado desde una planilla.",
                )
    except ErrorModelo as exc:
        raise ValidationError({"errores": exc.messages}) from None
    except IntegrityError:
        raise ValidationError("No se guardó el lote. Revisá los datos y los borradores existentes.") from None
    return Response({"creados": len(programas)}, status=201)
