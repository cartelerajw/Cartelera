"""Cuentas y roles de la sede actual. No se crean fichas ni se deducen vínculos."""

import json

from django.contrib.admin.models import ADDITION, CHANGE, LogEntry
from django.contrib.auth.models import Group, Permission, User
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.db import IntegrityError, transaction
from django.db.models import Prefetch, Q
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.decorators.cache import never_cache
from django.views.decorators.debug import sensitive_variables
from rest_framework.decorators import api_view, parser_classes
from rest_framework.exceptions import PermissionDenied
from rest_framework.parsers import JSONParser
from rest_framework.response import Response

from congregacion.models import Persona
from predicacion.models import Lugar
from predicacion.permisos_lugares import ACTIVIDADES
from .instancia import actual
from .mensajes_historial import mensaje_historial
from .panel import MODULOS, bloquear_edicion


def administra_accesos(user):
    return user.is_active and user.is_staff and user.is_superuser


class Conflicto(Exception):
    pass


def _firma(*datos):
    return salted_hmac(
        "cartelera.accesos",
        json.dumps([actual().esquema, *datos], sort_keys=True),
        algorithm="sha256",
    ).hexdigest()


def _codigo(permiso):
    return f"{permiso.content_type.app_label}.{permiso.codename}"


def _programas():
    """Requisitos de los editores de la cartelera, en los códigos de la matriz."""
    def codigo(modulo, accion):
        meta = MODULOS[modulo][0]._meta
        return f"{meta.app_label}.{accion}_{meta.model_name}"

    personas = codigo("personas", "view")
    recursos = {
        "reuniones": [personas] + [
            codigo(modulo, accion)
            for modulo in ("partes", "asignaciones", "apoyos")
            for accion in ("view", "add", "change")
        ],
        "salidas": [personas, codigo("territorios", "view"),
                    f"predicacion.view_lugar_{Lugar.Uso.PREDICACION}"],
        "exhibidores": [personas, f"predicacion.view_lugar_{Lugar.Uso.EXHIBIDORES}"],
    }
    retiros = {"reuniones": "reuniones.retirar_programa", "salidas": "predicacion.retirar_salidas"}
    programas = []
    for modulo, nombre in (
        ("reuniones", "Reuniones"), ("salidas", "Predicación"), ("exhibidores", "Exhibidores"),
        ("limpieza", "Limpieza"), ("agasajo", "Agasajo"), ("anuncios", "Anuncios"),
    ):
        comunes = [codigo(modulo, "view"), *recursos.get(modulo, ())]
        # La primera posición identifica la acción que se intenta habilitar.
        crear = [codigo(modulo, "add"), *comunes]
        if modulo == "salidas":
            # Preparar una semana también requiere editar las salidas existentes.
            crear.append(codigo(modulo, "change"))
        programas.append({
            "id": modulo, "nombre": nombre,
            "crear": crear,
            "editar": [codigo(modulo, "change"), *comunes],
            "publicar": codigo(modulo, "publicar"),
            **({"retirar": retiros[modulo]} if modulo in retiros else {}),
        })
    return programas


def _equivalencias_lugar(disponibles):
    # El permiso general de Django equivale a marcar las dos actividades.
    for accion in Lugar._meta.default_permissions:
        general = f"predicacion.{accion}_lugar"
        ambos = {f"{general}_{uso}" for uso in ACTIVIDADES}
        if ambos.issubset(disponibles):
            yield general, ambos


def _catalogo():
    # Solo los modelos operativos del panel. Los permisos de auth, administración,
    # sesiones y otros modelos internos no se ofrecen como casillas delegables.
    acciones = {"ver": "view", "crear": "add", "editar": "change",
                "publicar": "publicar", "eliminar": "delete"}
    matriz, especiales, disponibles = [], [], {}
    permisos = {
        (p.content_type.app_label, p.content_type.model, p.codename): p
        for p in Permission.objects.select_related("content_type").filter(
            content_type__app_label__in={m._meta.app_label for m, *_ in MODULOS.values()}
        )
    }
    for modelo, area, nombre, *_ in MODULOS.values():
        meta = modelo._meta
        declarados = {f"{accion}_{meta.model_name}" for accion in meta.default_permissions}
        declarados.update(codigo for codigo, _ in meta.permissions)
        filas = [(nombre, "")]
        if modelo is Lugar:
            filas = [(f"Lugares de {uso.label}", f"_{uso}") for uso in ACTIVIDADES]
        for etiqueta, sufijo in filas:
            fila = {}
            for titulo, accion in acciones.items():
                codigo = f"{accion}_{meta.model_name}{sufijo}"
                permiso = permisos.get((meta.app_label, meta.model_name, codigo))
                if permiso and codigo in declarados:
                    fila[titulo] = _codigo(permiso)
                    disponibles[_codigo(permiso)] = permiso.pk
            if fila:
                matriz.append({"area": area, "nombre": etiqueta, "acciones": fila})
        for codigo, descripcion in meta.permissions:
            permiso = permisos.get((meta.app_label, meta.model_name, codigo))
            if permiso and _codigo(permiso) not in disponibles:
                especiales.append({"area": area, "codigo": _codigo(permiso), "nombre": str(descripcion)})
                disponibles[_codigo(permiso)] = permiso.pk
    return matriz, especiales, disponibles


def _grupos():
    return Group.objects.prefetch_related(
        "permissions__content_type", Prefetch("user_set", queryset=User.objects.only("pk"))
    )


def _rol(rol, disponibles):
    permisos = sorted(_codigo(p) for p in rol.permissions.all())
    visibles = set(permisos)
    for general, ambos in _equivalencias_lugar(disponibles):
        if general in visibles:
            visibles.remove(general)
            visibles.update(ambos)
    miembros = sorted(u.pk for u in rol.user_set.all())
    return {
        "id": rol.pk, "nombre": rol.name,
        "version": _firma("rol", rol.pk, rol.name, permisos, miembros),
        "usuarios": len(miembros),
        "permisos": sorted(visibles.intersection(disponibles)),
        "adicionales": sorted(visibles.difference(disponibles)),
    }


def _usuario(cuenta, persona):
    datos = {
        "id": cuenta.pk, "usuario": cuenta.username, "activo": cuenta.is_active,
        "personal": cuenta.is_staff, "superusuario": cuenta.is_superuser,
        "persona": persona, "roles": sorted(g.pk for g in cuenta.groups.all()),
        "directos": sorted(_codigo(p) for p in cuenta.user_permissions.all()),
    }
    return {**datos, "version": _firma("usuario", datos, cuenta.password)}


def _datos(user, catalogo):
    matriz, especiales, disponibles = catalogo
    personas = Persona.objects.filter(
        Q(activo=True, trasladada=False, procedencia__isnull=True) | Q(usuario__isnull=False)
    ).values("id", "nombre", "activo", "usuario_id")
    vinculadas = {p["usuario_id"]: p["id"] for p in personas if p["usuario_id"]}
    usuarios = User.objects.order_by("username").prefetch_related("groups", "user_permissions__content_type")
    return {
        "actual": user.pk,
        "personas": [{k: p[k] for k in ("id", "nombre", "activo")} for p in personas],
        "usuarios": [_usuario(u, vinculadas.get(u.pk)) for u in usuarios],
        "roles": [_rol(g, disponibles) for g in _grupos().order_by("name")],
        "matriz": matriz, "especiales": especiales, "programas": _programas(),
    }


def _id(valor):
    return type(valor) is int and 0 < valor <= 2147483647


def _validar(datos):
    if not isinstance(datos, dict) or datos.get("tipo") not in ("rol", "usuario"):
        raise ValidationError("Elegí un usuario o un rol.")
    campos = {"tipo", "id", "version"}
    if datos["tipo"] == "rol":
        campos.update({"nombre", "permisos"})
    else:
        campos.update({"usuario", "clave", "activo", "personal", "persona", "roles", "versiones"})
    if set(datos) != campos or not isinstance(datos["version"], str):
        raise ValidationError("Revisá los campos enviados.")
    if datos["id"] is not None and not _id(datos["id"]):
        raise ValidationError("Identificador inválido.")
    if datos["id"] is None and datos["version"]:
        raise ValidationError("Volvé a abrir el formulario de alta.")


def _verificar(datos, actual):
    if not constant_time_compare(datos["version"], actual["version"]):
        raise Conflicto("Este registro cambió. Actualizá la lista y revisá los cambios antes de guardar.")


def _diferencias(campo, antes, despues):
    anteriores, actuales = set(antes), set(despues)
    cambios = {}
    if actuales - anteriores:
        cambios[f"{campo}_agregados"] = sorted(actuales - anteriores)
    if anteriores - actuales:
        cambios[f"{campo}_quitados"] = sorted(anteriores - actuales)
    return cambios


def _guardar_rol(datos, disponibles):
    nombres = datos["permisos"]
    if not isinstance(nombres, list) or not all(isinstance(n, str) and n in disponibles for n in nombres):
        raise ValidationError("Hay permisos que no pertenecen a la matriz de accesos.")
    if not isinstance(datos["nombre"], str) or not datos["nombre"].strip():
        raise ValidationError("Escribí el nombre del rol.")
    rol = Group()
    anterior = {}
    if datos["id"]:
        rol = _grupos().select_for_update().get(pk=datos["id"])
        anterior = _rol(rol, disponibles)
        _verificar(datos, anterior)
    rol.name = datos["nombre"].strip()
    if Group.objects.exclude(pk=rol.pk).filter(name__iexact=rol.name).exists():
        raise ValidationError("Ya existe un rol con ese nombre.")
    rol.full_clean()
    rol.save()
    # Mantener los permisos avanzados y la representación original de cada
    # permiso general de lugares hasta que se desmarque alguna actividad.
    actuales = list(rol.permissions.all())
    previos = {_codigo(p): p.pk for p in actuales}
    adicionales = {p.pk for p in actuales}.difference(disponibles.values())
    elegidos = set(nombres)
    for general, ambos in _equivalencias_lugar(disponibles):
        if general not in previos:
            continue
        if ambos <= elegidos:
            elegidos -= ambos.difference(previos)
        else:
            adicionales.remove(previos[general])
    rol.permissions.set(adicionales | {disponibles[n] for n in elegidos})
    # Comparar la matriz visible, no la representación heredada de Lugar en Django.
    cambios = _diferencias("permisos", anterior.get("permisos", ()), nombres)
    campos = ["nombre"] if anterior.get("nombre") != rol.name else []
    if cambios:
        campos.append("permisos")
    return rol, mensaje_historial("editar" if anterior else "crear", campos=campos, **cambios)


@sensitive_variables("datos")
def _guardar_usuario(datos, disponibles):
    if not isinstance(datos["usuario"], str) or not isinstance(datos["clave"], str):
        raise ValidationError("Revisá el usuario y la contraseña.")
    if not all(type(datos[k]) is bool for k in ("activo", "personal")):
        raise ValidationError("El estado de la cuenta es inválido.")
    destino, roles = datos["persona"], datos["roles"]
    if destino is not None and not _id(destino):
        raise ValidationError("Elegí una ficha válida.")
    if not isinstance(roles, list) or not all(_id(g) for g in roles):
        raise ValidationError("Revisá los roles seleccionados.")
    cuenta, anterior = User(), None
    previa = {}
    if datos["id"]:
        cuenta = User.objects.select_for_update().get(pk=datos["id"])
        if cuenta.is_superuser:
            raise PermissionDenied("Las cuentas de superusuario se gestionan en Configuración avanzada.")
        anterior = Persona.objects.select_for_update().filter(usuario=cuenta).first()
        previa = _usuario(cuenta, anterior.pk if anterior else None)
        _verificar(datos, previa)
    elif not datos["clave"]:
        raise ValidationError("Ingresá una contraseña para la cuenta nueva.")
    if len(datos["clave"]) > 256:
        raise ValidationError("La contraseña admite hasta 256 caracteres.")
    grupos = list(_grupos().filter(pk__in=roles))
    if len(grupos) != len(roles):
        raise ValidationError("Hay roles repetidos o que ya no existen.")
    if datos["versiones"] != {str(g.pk): _rol(g, disponibles)["version"] for g in grupos}:
        raise Conflicto("Cambió un rol seleccionado. Actualizá la lista y revisá sus permisos.")
    ficha = None
    cambiar = destino != (anterior.pk if anterior else None)
    if destino and cambiar:
        ficha = Persona.objects.select_for_update().filter(
            pk=destino, activo=True, procedencia__isnull=True, trasladada=False
        ).first()
        if not ficha:
            raise ValidationError("Elegí una persona activa de esta congregación.")
        if ficha.usuario_id:
            raise Conflicto("Esta persona ya tiene una cuenta. Revisá el vínculo antes de continuar.")
    cuenta.username = User.normalize_username(datos["usuario"].strip())
    cuenta.is_active = datos["activo"]
    cuenta.is_staff = datos["personal"]
    if User.objects.exclude(pk=cuenta.pk).filter(username__iexact=cuenta.username).exists():
        raise ValidationError("Ese nombre de usuario ya está en uso.")
    cuenta.full_clean(exclude=["password", "email", "first_name", "last_name"])
    if datos["clave"]:
        validate_password(datos["clave"], cuenta)
        cuenta.set_password(datos["clave"])
    cuenta.save()
    cuenta.groups.set(roles)
    if cambiar and anterior:
        anterior.usuario = None
        anterior.save(update_fields=["usuario"])
    if ficha:
        ficha.usuario = cuenta
        ficha.full_clean()
        ficha.save(update_fields=["usuario"])
    # Solo nombres de campos, estados y diferencias de roles. Nunca valores de
    # identidad, identificadores de fichas, contraseñas ni versiones firmadas.
    campos = ["usuario"] if previa.get("usuario") != cuenta.username else []
    cambios = _diferencias("roles", previa.get("roles", ()), roles)
    if cambios:
        campos.append("roles")
    if cambiar:
        campos.append("persona")
    for campo in ("activo", "personal"):
        if previa.get(campo) != datos[campo]:
            campos.append(campo)
            cambios[campo] = datos[campo]
    if previa and datos["clave"]:
        campos.append("clave")
    return cuenta, mensaje_historial("editar" if previa else "crear", campos=campos, **cambios)


@never_cache
@api_view(["GET", "POST"])
@parser_classes([JSONParser])
@sensitive_variables("datos")
def accesos(request):
    if not administra_accesos(request.user):
        raise PermissionDenied()
    catalogo = _catalogo()
    if request.method == "GET":
        return Response(_datos(request.user, catalogo))
    datos = request.data
    try:
        _validar(datos)
        with transaction.atomic():
            bloquear_edicion(User)
            # El acceso pudo revocarse mientras esperábamos el bloqueo compartido.
            if not User.objects.filter(
                pk=request.user.pk, is_active=True, is_staff=True, is_superuser=True
            ).exists():
                raise PermissionDenied()
            if datos["tipo"] == "rol":
                objeto, mensaje = _guardar_rol(datos, catalogo[2])
            else:
                objeto, mensaje = _guardar_usuario(datos, catalogo[2])
            nuevo = datos["id"] is None
            LogEntry.objects.log_actions(
                user_id=request.user.pk, queryset=[objeto],
                action_flag=ADDITION if nuevo else CHANGE,
                change_message=mensaje,
            )
            return Response({"id": objeto.pk, "datos": _datos(request.user, catalogo)},
                            status=201 if nuevo else 200)
    except ValidationError as exc:
        return Response({"detail": " ".join(exc.messages)}, status=400)
    except Conflicto as exc:
        return Response({"detail": str(exc)}, status=409)
    except (User.DoesNotExist, Group.DoesNotExist, IntegrityError):
        return Response({"detail": "Los datos cambiaron. Actualizá la lista antes de guardar."}, status=409)
