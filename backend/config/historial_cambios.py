"""Vista de solo lectura del registro administrativo de la sede actual."""

import json
from datetime import date, datetime, time, timedelta
from zoneinfo import ZoneInfo

from django.contrib.admin.models import ADDITION, CHANGE, DELETION, LogEntry
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.contrib.contenttypes.models import ContentType
from django.db.models import Q, TextField
from django.db.models.functions import Cast
from django.views.decorators.cache import never_cache
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from .accesos import _catalogo, administra_accesos
from .instancia import actual
from .mensajes_historial import CAMPOS, EVENTOS
from .panel import MODULOS


Usuario = get_user_model()
TAMANO = 20
AREAS = {
    "reuniones": "Reuniones", "predicacion": "Predicación", "exhibidores": "Exhibidores",
    "organizacion": "Organización", "accesos": "Usuarios y roles",
}
ACCIONES = {"alta": ("Alta", ADDITION), "cambio": ("Modificación", CHANGE),
            "eliminacion": ("Eliminación", DELETION)}
VERBOS = {ADDITION: "Creó", CHANGE: "Modificó", DELETION: "Eliminó"}
REGISTROS = {
    "reuniones": ("reuniones", "Reunión"), "partes": ("reuniones", "Parte"),
    "asignaciones": ("reuniones", "Asignación"), "apoyos": ("reuniones", "Apoyo"),
    "salidas": ("predicacion", "Salida"), "exhibidores": ("exhibidores", "Turno"),
    "limpieza": ("organizacion", "Limpieza"), "agasajo": ("organizacion", "Agasajo"),
    "anuncios": ("organizacion", "Anuncio"), "responsabilidades": ("organizacion", "Responsabilidad"),
    "cuentas": ("accesos", "Cuenta"), "roles": ("accesos", "Rol"),
}
GUIA = "Importación de Guía PDF · "


class Filtros(serializers.Serializer):
    buscar = serializers.CharField(max_length=150, required=False, allow_blank=True)
    area = serializers.ChoiceField(choices=AREAS, required=False)
    accion = serializers.ChoiceField(choices=ACCIONES, required=False)
    desde = serializers.DateField(required=False)
    hasta = serializers.DateField(required=False)
    pagina = serializers.IntegerField(min_value=1, max_value=10**8, default=1)

    def validate(self, datos):
        desde, hasta = datos.get("desde", date(2, 1, 1)), datos.get("hasta", date(9998, 12, 31))
        if desde.year < 2 or hasta.year > 9998 or desde > hasta:
            raise ValidationError("Revisá el intervalo de fechas.")
        return datos


def _tipos():
    # Los identificadores de ContentType pueden variar entre sedes.
    modelos = {k: MODULOS[k][0] for k in REGISTROS if k in MODULOS}
    modelos.update(cuentas=Usuario, roles=Group)
    claves = {(m._meta.app_label, m._meta.model_name): k for k, m in modelos.items()}
    return {tipo.pk: claves[tipo.natural_key()] for tipo in ContentType.objects.all()
            if tipo.natural_key() in claves}


def _filtrar(datos, tipos, zona):
    por_modulo = {modulo: pk for pk, modulo in tipos.items()}
    ids = [pk for pk, modulo in tipos.items()
           if not datos.get("area") or REGISTROS[modulo][0] == datos["area"]]
    filas = LogEntry.objects.filter(content_type_id__in=ids, action_flag__in=VERBOS)
    # La Guía crea puestos vacíos y partes automáticamente. Mostrar una alta por semana.
    hijos = [pk for pk, modulo in tipos.items() if modulo in ("partes", "asignaciones", "apoyos")]
    filas = filas.exclude(action_flag=ADDITION, content_type_id__in=hijos, change_message__startswith=GUIA)
    if "accion" in datos:
        filas = filas.filter(action_flag=ACCIONES[datos["accion"]][1])
    if "desde" in datos:
        filas = filas.filter(action_time__gte=datetime.combine(datos["desde"], time.min, zona))
    if "hasta" in datos:
        fin = datos["hasta"] + timedelta(days=1)
        filas = filas.filter(action_time__lt=datetime.combine(fin, time.min, zona))
    if texto := datos.get("buscar"):
        # No buscar en object_repr ni en texto de auditoría libre.
        criterio = Q(user__username__icontains=texto)
        for modulo, modelo, campo in (("cuentas", Usuario, "username"), ("roles", Group, "name")):
            coincidencias = modelo.objects.filter(**{campo + "__icontains": texto})
            criterio |= Q(content_type_id=por_modulo.get(modulo),
                          object_id__in=coincidencias.values_list(Cast("pk", TextField()), flat=True))
        numero = texto.removeprefix("#")
        if numero.isascii() and numero.isdecimal():
            ident = str(int(numero))
            registro = Q(object_id=ident)
            # Solo la referencia numérica emitida por mensaje_historial en los hijos.
            registro |= Q(content_type_id__in=hijos, change_message__startswith='[{"changed":',
                          change_message__regex=rf'"reunion": {ident}[,}}]')
            criterio = registro if texto.startswith("#") else criterio | registro
        filas = filas.filter(criterio)
    return filas.order_by("-action_time", "-pk")


def _metadatos(mensaje):
    if mensaje.startswith("["):
        try:
            datos = json.loads(mensaje)
        except (ValueError, RecursionError):
            return {}
        if isinstance(datos, list) and datos and isinstance(datos[0], dict):
            return datos[0]
    return {}


def _lista(datos, clave):
    valor = datos.get(clave)
    return valor if isinstance(valor, list) else []


def _id(valor):
    return type(valor) is int and 0 < valor < 2**63


def _permisos():
    matriz, especiales, _ = _catalogo()
    permisos = {codigo: f"{fila['nombre']} · {accion}"
                for fila in matriz for accion, codigo in fila["acciones"].items()}
    permisos.update({p["codigo"]: p["nombre"] for p in especiales})
    return permisos


def _nombre(tipo, pk, nombres):
    nombre = nombres.get(pk)
    return f"{tipo} «{nombre}» · #{pk}" if nombre else f"{tipo} #{pk}"


def _detalles(datos, modulo, roles, permisos):
    campos = [c for c in _lista(datos, "campos") if isinstance(c, str) and c in CAMPOS]
    nombres = ["vínculo con Personas" if c == "persona" and modulo == "cuentas" else CAMPOS[c] for c in campos]
    detalles = ["Campos modificados · " + ", ".join(nombres)] if nombres else []
    if modulo == "cuentas":
        if type(datos.get("activo")) is bool:
            detalles.append("Cuenta activa" if datos["activo"] else "Cuenta desactivada")
        if type(datos.get("personal")) is bool:
            detalles.append("Acceso a Administración " + ("habilitado" if datos["personal"] else "deshabilitado"))
        for clave, verbo in (("roles_agregados", "Agregó"), ("roles_quitados", "Quitó")):
            detalles.extend(f"{verbo} · " + _nombre("Rol", pk, roles)
                            for pk in _lista(datos, clave) if _id(pk))
    if modulo == "roles":
        for clave, verbo in (("permisos_agregados", "Concedió"), ("permisos_quitados", "Quitó")):
            detalles.extend(f"{verbo} · {permisos[c]}" for c in _lista(datos, clave)
                            if isinstance(c, str) and c in permisos)
    return detalles


def _resumen(fila, roles, cuentas, permisos):
    modulo, pk, datos = fila["modulo"], fila["pk_objeto"], fila["datos"]
    area, tipo = REGISTROS[modulo]
    nombres = roles if modulo == "roles" else cuentas if modulo == "cuentas" else {}
    registro = _nombre(tipo, pk, nombres) if pk else tipo
    if modulo in ("partes", "asignaciones", "apoyos") and _id(datos.get("reunion")):
        registro += f" · Reunión #{datos['reunion']}"
    if modulo in ("partes", "asignaciones") and _id(datos.get("orden")):
        registro += f" · Orden {datos['orden']}"
    if isinstance(datos.get("fecha"), str):
        try:
            fecha = date.fromisoformat(datos["fecha"])
        except ValueError:
            pass
        else:
            registro += fecha.strftime(" · %d/%m/%Y")

    mensaje, flag = fila["change_message"], fila["action_flag"]
    evento = datos.get("evento")
    accion = VERBOS[flag]
    detalles = _detalles(datos, modulo, roles, permisos)
    clasificacion = fila["clasificacion"]
    if isinstance(evento, str) and evento in EVENTOS:
        accion = EVENTOS[evento]
    elif modulo == "asignaciones" and isinstance(clasificacion, dict):
        etiquetas = {None: "Por definir", True: "Necesario", False: "Opcional"}
        valores = [clasificacion.get(k, "") for k in ("anterior", "nuevo")]
        if all(v is None or type(v) is bool for v in valores) and valores[0] != valores[1]:
            detalles.append("Para publicar · " + " → ".join(etiquetas[v] for v in valores))
    elif mensaje.startswith(GUIA) and modulo == "reuniones" and flag == ADDITION:
        detalles.append("Borrador importado desde la Guía de actividades en PDF.")
    elif mensaje == "Borrador creado desde una planilla.":
        detalles.append("Borrador importado desde una planilla.")
    elif mensaje == "Publicado desde la selección de borradores de la Cartelera." and flag == CHANGE:
        accion = "Publicó"
    elif mensaje in ("Editor integrado de reunión.", "Guardado desde el panel de la Cartelera.") and flag == CHANGE:
        accion = "Guardó"
    elif mensaje == "Seguimiento del turno de exhibidores actualizado.":
        detalles.append("Seguimiento del turno.")
    elif mensaje.startswith("Edición de turnos en lote. Campos: "):
        detalles.append("Edición de turnos en lote.")
    return {
        "id": fila["id"], "fecha": fila["action_time"].isoformat(), "usuario": fila["user__username"],
        "area": AREAS[area], "accion": accion, "registro": registro, "detalles": detalles,
    }


def _registros(filas, tipos):
    # Resolver los nombres actuales por página, incluso si ya se eliminó algún objeto.
    roles, cuentas = set(), set()
    for fila in filas:
        modulo = fila["modulo"] = tipos[fila["content_type_id"]]
        bruto = fila["object_id"] or ""
        pk = int(bruto) if len(bruto) <= 19 and bruto.isascii() and bruto.isdecimal() else None
        fila["pk_objeto"] = pk if _id(pk) else None
        if fila["pk_objeto"] and modulo in ("roles", "cuentas"):
            (roles if modulo == "roles" else cuentas).add(pk)
        meta = _metadatos(fila["change_message"])
        fila["clasificacion"] = meta.get("clasificacion")
        datos = meta.get("cartelera")
        fila["datos"] = datos if isinstance(datos, dict) else {}
        if modulo == "cuentas":
            for clave in ("roles_agregados", "roles_quitados"):
                roles.update(v for v in _lista(fila["datos"], clave) if _id(v))
    nombres_roles = dict(Group.objects.filter(pk__in=roles).values_list("pk", "name"))
    nombres_cuentas = dict(Usuario.objects.filter(pk__in=cuentas).values_list("pk", "username"))
    permisos = _permisos() if any(f["modulo"] == "roles" for f in filas) else {}
    return [_resumen(f, nombres_roles, nombres_cuentas, permisos) for f in filas]


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def consultar(request):
    if not administra_accesos(request.user):
        raise PermissionDenied()
    filtros = Filtros(data=request.query_params)
    filtros.is_valid(raise_exception=True)
    datos = filtros.validated_data
    tipos = _tipos()
    filas = _filtrar(datos, tipos, ZoneInfo(actual().perfil["zona"]))
    total, pagina = filas.count(), datos["pagina"]
    inicio = (pagina - 1) * TAMANO
    seleccion = list(filas.values("id", "action_time", "user__username", "action_flag",
                                  "content_type_id", "object_id", "change_message")[inicio:inicio + TAMANO])
    return Response({
        "registros": _registros(seleccion, tipos), "total": total, "pagina": pagina,
        "hay_mas": inicio + TAMANO < total,
        "areas": [{"id": k, "nombre": v} for k, v in AREAS.items()],
        "acciones": [{"id": k, "nombre": v[0]} for k, v in ACCIONES.items()],
    })
