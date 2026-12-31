"""Edición completa de reuniones: validación y persistencia atómicas."""

import json
from functools import partial

from django.contrib.admin.models import ADDITION, CHANGE, DELETION
from django.db import transaction
from django.forms.models import model_to_dict
from django.shortcuts import get_object_or_404
from django.views.decorators.cache import never_cache
from django.utils.crypto import salted_hmac
from rest_framework import serializers
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from congregacion.models import Integrante, Persona
from congregacion.habilitados import clave_canonica, error_lista, listas_por_prefijos, variantes_puesto
from reuniones.models import Reunion, Parte, Asignacion, Apoyo
from reuniones.habilitaciones import error_habilitacion, requisitos_puestos
from reuniones.horarios import calcular
from reuniones.privacidad import puede_consultar_acceso, comprobar_campo_privado
from reuniones.publicacion import auditar_clasificacion, pendientes_puestos, validar_puestos
from django.core.exceptions import ValidationError as ErrorDjango
from .mensajes_historial import auditar
from .avisos_asignaciones import puede_avisar_reuniones
from .panel import permitido, bloquear_edicion
from .publicacion import exigir_publicacion


class Estricto(serializers.Serializer):
    def to_internal_value(self, data):
        if not isinstance(data, dict) or set(data) - set(self.fields):
            raise ValidationError({"non_field_errors": ["El formulario contiene campos no permitidos."]})
        return super().to_internal_value(data)


class Puesto(Estricto):
    orador_externo = serializers.CharField(max_length=150, allow_null=True, allow_blank=True, required=False)
    requerido = serializers.BooleanField(allow_null=True, required=False)
    id = serializers.IntegerField(required=False, allow_null=True)
    rol = serializers.CharField(max_length=100)
    persona = serializers.PrimaryKeyRelatedField(
        queryset=Persona.objects.all(), allow_null=True
    )


class Actividad(Estricto):
    id = serializers.IntegerField(required=False, allow_null=True)
    seccion = serializers.CharField(max_length=150, allow_blank=True)
    tipo_actividad = serializers.ChoiceField(choices=Parte.TIPOS)
    titulo = serializers.CharField(max_length=250, allow_blank=True)
    texto = serializers.CharField(allow_blank=True)
    duracion_minutos = serializers.IntegerField(
        min_value=1, max_value=32767, allow_null=True
    )
    asignaciones = Puesto(many=True)

    def validate(self, data):
        if (
            data["tipo_actividad"] == "informativa"
            and data["duracion_minutos"] is not None
        ):
            raise ValidationError(
                {"duracion_minutos": "La información sin tiempo no lleva duración."}
            )
        pares = [
            (p["rol"], p["persona"].pk) for p in data["asignaciones"] if p["persona"]
        ]
        if len(pares) != len(set(pares)):
            raise ValidationError("Una persona está duplicada en el mismo rol.")
        return data


class Soporte(Estricto):
    funcion = serializers.ChoiceField(choices=Apoyo._meta.get_field("funcion").choices)
    persona = serializers.PrimaryKeyRelatedField(queryset=Persona.objects.all())


def pendientes_contenido(partes):
    if not partes:
        return [{"mensaje": "Agrega al menos una actividad antes de publicar."}]
    pendientes = []
    for i, parte in enumerate(partes):
        if parte["titulo"] or parte["texto"]:
            continue
        seccion = f" ({parte['seccion']})" if parte["seccion"] else ""
        pendientes.append({
            "mensaje": f"Completa el tema o texto de la actividad {i + 1}{seccion}.",
            "actividad": i,
        })
    return pendientes


class Entrada(Estricto):
    fecha = serializers.DateField()
    hora = serializers.TimeField()
    tipo = serializers.ChoiceField(choices=Reunion._meta.get_field("tipo").choices)
    titulo = serializers.CharField(max_length=200)
    notas = serializers.CharField(allow_blank=True)
    acceso_virtual = serializers.CharField(allow_blank=True, required=False)
    usa_imagenes = serializers.BooleanField()
    partes = Actividad(many=True)
    apoyos = Soporte(many=True)
    accion = serializers.ChoiceField(
        choices=[
            "borrador",
            "publicar",
            "corregir",
            "retirar",
            "cancelar",
            "previsualizar",
        ]
    )

    def validate(self, data):
        funciones = [a["funcion"] for a in data["apoyos"]]
        for parte in data["partes"]:
            for puesto in parte["asignaciones"]:
                Asignacion.validar_invitado(
                    data["tipo"], puesto["rol"], puesto["persona"], puesto.get("orador_externo")
                )
        if len(funciones) != len(set(funciones)):
            raise ValidationError("Una función de apoyo está repetida.")
        if data["accion"] in ("publicar", "corregir"):
            pendientes = pendientes_contenido(data["partes"])
            if pendientes:
                raise ValidationError(pendientes[0]["mensaje"])
        return data


def acceso(user):
    for model in (Reunion, Parte, Asignacion, Apoyo, Persona):
        if not permitido(user, model, "view"):
            raise PermissionDenied("Faltan permisos para preparar reuniones completas.")


def documento(obj, user=None):
    datos = model_to_dict(
        obj,
        fields=[
            "fecha",
            "hora",
            "tipo",
            "titulo",
            "notas",
            "acceso_virtual",
            "usa_imagenes",
        ],
    )
    # El orden de Parte y Asignacion está definido en los modelos. Usar all()
    # conserva ese orden y permite reutilizar la precarga del panel de borradores.
    partes = list(obj.partes.all())
    datos["partes"] = [
        dict(
            model_to_dict(
                p,
                fields=[
                    "id",
                    "seccion",
                    "tipo_actividad",
                    "titulo",
                    "texto",
                    "duracion_minutos",
                ],
            ),
            id=p.pk,
            asignaciones=[
                {
                    "id": a.pk,
                    "rol": a.rol,
                    "persona": a.persona_id,
                    "requerido": a.requerido,
                    "orador_externo": a.orador_externo,
                }
                for a in p.asignaciones.all()
            ],
        )
        for p in partes
    ]
    datos["apoyos"] = [
        {"funcion": a.funcion, "persona": a.persona_id}
        for a in sorted(obj.apoyos.all(), key=lambda a: a.funcion)
    ]
    datos["estado"] = obj.estado
    datos["id"] = obj.pk
    # La versión cubre el secreto para detectar conflictos, sin ofrecer un hash
    # que permita probar valores privados de baja entropía fuera del servidor.
    datos["version"] = salted_hmac(
        "cartelera.reunion.version",
        json.dumps(
            {
                **datos,
                "ordenes": sorted((p.pk, p.orden) for p in partes),
            },
            default=str,
            sort_keys=True,
        ),
        algorithm="sha256",
    ).hexdigest()
    if not puede_consultar_acceso(user):
        datos.pop("acceso_virtual", None)
    return datos


def ids_validos(filas, existentes):
    ids = [r["id"] for r in filas if r.get("id") is not None]
    if len(ids) != len(set(ids)) or set(ids) - set(existentes):
        raise ValidationError(
            "Hay actividades o puestos duplicados o de otro programa."
        )
    return set(ids)


def vista_publica(datos):
    from reuniones.zoom import zoom_publico
    inicios, fin = calcular(datos["fecha"], datos["hora"], datos["partes"])
    partes = []
    for i, p in enumerate(datos["partes"]):
        inicio = inicios[i]
        partes.append(
            {
                **{
                    k: p[k]
                    for k in (
                        "seccion",
                        "tipo_actividad",
                        "titulo",
                        "texto",
                        "duracion_minutos",
                    )
                },
                "id": i + 1,
                "orden": i + 1,
                "hora_prevista": inicio,
                "asignaciones": [
                    {"rol": a["rol"], "persona": str(a["persona"] or a["orador_externo"])}
                    for a in p["asignaciones"]
                    if a["persona"] or a.get("orador_externo")
                ],
            }
        )
    return {
        **{
            k: datos[k]
            for k in ("fecha", "hora", "tipo", "titulo", "notas", "usa_imagenes")
        },
        "id": 0,
        "estado": "borrador",
        "zoom_publico": zoom_publico(datos.get("acceso_virtual", "")) if datos["tipo"] == "publica" else None,
        "partes": partes,
        "apoyos": [
            {
                "funcion": dict(Apoyo._meta.get_field("funcion").choices)[a["funcion"]],
                "persona": str(a["persona"]),
            }
            for a in datos["apoyos"]
        ],
        "fin_previsto": fin,
    }


def _actualizar(obj, datos):
    """Compara los campos validados con la fila bloqueada, antes de sobrescribirla."""
    cambios = []
    for campo, valor in datos.items():
        if obj.pk and getattr(obj, campo) != valor:
            cambios.append(campo)
        setattr(obj, campo, valor)
    return cambios


def _cambio_puesto(puesto, datos):
    # El cambio de clasificación tiene su propio registro en auditar_clasificacion.
    anterior = (puesto.persona_id, puesto.orador_externo or None)
    nuevo = (datos["persona"].pk if datos["persona"] else None, datos.get("orador_externo") or None)
    campos = ["rol"] if puesto.pk and puesto.rol != datos["rol"] else []
    if anterior == nuevo:
        return ("editar" if puesto.pk else "crear"), campos
    campos.append("persona")
    if not any(nuevo):
        return "vaciar", campos
    return ("reemplazar" if any(anterior) else "asignar"), campos


@never_cache
@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def lista(request):
    acceso(request.user)
    if request.method == "POST":
        return guardar(request)
    tipo = request.query_params.get("tipo", "entre_semana")
    if tipo not in ("entre_semana", "publica", "especial"):
        raise ValidationError("Tipo de reunión inválido.")
    requisitos = requisitos_puestos(tipo)
    listas = listas_por_prefijos("apoyo.", agrupar_puestos=True)
    roles = requisitos.keys() | variantes_puesto(tipo, listas)
    locales = set(Integrante.objects.filter(
        activo=True, grupo__activo=True
    ).values_list("persona_id", flat=True)) if tipo == "publica" else set()
    reuniones = Reunion.objects.filter(tipo=tipo)
    # El recorrido cronológico debe incluir también los borradores que ya no
    # aparecen entre las 100 reuniones recientes.
    recorrido = {}
    if puede_avisar_reuniones(request.user):
        # Un programa retirado vuelve a ser borrador, pero puede necesitar un aviso de baja.
        recorrido["retiros_con_avisos"] = list(
            reuniones.filter(estado="borrador", avisos__anulado__isnull=True, avisos__isnull=False)
            .order_by().values_list("pk", flat=True).distinct()
        )
    if tipo == "entre_semana" and permitido(request.user, Reunion, "change"):
        recorrido["borradores"] = list(
            reuniones.filter(estado="borrador")
            .order_by("fecha", "hora", "pk")
            .values("id", "fecha", "hora")
        )
    return Response(
        {
            **recorrido,
            "registros": list(
                reuniones.order_by("-fecha", "-pk")
                .values("id", "fecha", "hora", "titulo", "estado")[:100]
            ),
            "personas": list(
                {
                    "id": persona.pk,
                    "nombre": persona.nombre,
                    "activo": persona.activo,
                    **({"local": persona.pk in locales} if tipo == "publica" else {}),
                    "habilitaciones": {
                        rol: not error_habilitacion(tipo, rol, persona, requisitos, listas)
                        for rol in roles
                    },
                    "habilitaciones_apoyo": {
                        funcion: not error_lista(f"apoyo.{funcion}", persona, listas)
                        for funcion, _ in Apoyo._meta.get_field("funcion").choices
                        if clave_canonica(f"apoyo.{funcion}") in listas
                    },
                }
                for persona in Persona.objects.filter(procedencia=None).only("id", "nombre", "activo", "nombramiento").order_by("nombre", "pk")
            ),
            "tipos": Parte.TIPOS,
            "funciones": Apoyo._meta.get_field("funcion").choices,
            "puede_acceso_virtual": puede_consultar_acceso(request.user),
        }
    )


@never_cache
@api_view(["GET", "PUT"])
@permission_classes([IsAuthenticated])
def detalle(request, pk):
    acceso(request.user)
    if request.method == "GET":
        return Response(documento(get_object_or_404(Reunion, pk=pk), request.user))
    return guardar(request, pk)


@never_cache
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def previsualizar(request):
    acceso(request.user)
    comprobar_campo_privado(request.user, request.data)
    serializer = Entrada(data={**request.data, "accion": "previsualizar"})
    serializer.is_valid(raise_exception=True)
    datos = serializer.validated_data
    bloqueos = pendientes_puestos(datos["partes"]) + pendientes_contenido(datos["partes"])
    avisos = []
    requisitos = requisitos_puestos(datos["tipo"])
    listas = listas_por_prefijos("apoyo.", agrupar_puestos=True)
    for i, p in enumerate(datos['partes']):
        for j, puesto in enumerate(p["asignaciones"]):
            error = error_habilitacion(datos["tipo"], puesto["rol"], puesto["persona"], requisitos, listas)
            if error:
                avisos.append({"mensaje": error, "actividad": i, "puesto": j})
        if p['tipo_actividad'] != 'informativa' and p['duracion_minutos'] is None:
            avisos.append({'mensaje': f"Actividad {i + 1}: duración pendiente; el horario final puede quedar sin calcular.", 'actividad': i})
    for apoyo in datos["apoyos"]:
        error = error_lista(f"apoyo.{apoyo['funcion']}", apoyo["persona"], listas)
        if error:
            avisos.append({"mensaje": f"Apoyo · {apoyo['funcion']}: {error}"})
    return Response({**vista_publica(datos), 'revision_publicacion': {'bloqueos': bloqueos, 'avisos': avisos}})


@transaction.atomic
def guardar(request, pk=None):
    comprobar_campo_privado(request.user, request.data)
    bloquear_edicion(Reunion)
    obj = (
        get_object_or_404(Reunion.objects.select_for_update(), pk=pk)
        if pk
        else Reunion()
    )
    if pk:
        list(obj.partes.select_for_update())
        list(Asignacion.objects.select_for_update().filter(parte__reunion=obj))
        list(obj.apoyos.select_for_update())
    if pk and request.headers.get("If-Match") != documento(obj)["version"]:
        return Response(
            {
                "detail": "Otro editor modificó el programa. Conserva tus cambios y vuelve a abrirlo."
            },
            status=409,
        )
    procesar_programa(request.user, request.data, obj)
    return Response(documento(obj, request.user), status=200 if pk else 201)


def procesar_programa(user, entrada, obj=None, *, solo_validar=False):
    """El editor y la importación toman el bloqueo una vez por transacción."""
    if obj is None:
        if entrada.get("accion") != "borrador":
            raise ValidationError("La planilla solo admite borradores.")
        comprobar_campo_privado(user, entrada)
        obj = Reunion()
    pk = obj.pk
    serializer = Entrada(data=entrada)
    serializer.is_valid(raise_exception=True)
    datos = serializer.validated_data
    accion = datos.pop("accion")
    if accion == "previsualizar":
        raise ValidationError("Usa la vista previa sin escritura.")
    partes = datos.pop("partes")
    apoyos = datos.pop("apoyos")
    if obj.pk and datos["tipo"] != obj.tipo:
        raise ValidationError("No se puede cambiar el tipo del programa existente.")
    if not permitido(user, Reunion, "change" if pk else "add"):
        raise PermissionDenied("No puedes guardar este programa.")
    if accion in ("publicar", "corregir"):
        exigir_publicacion(user, Reunion)
    if obj.estado == "publicado" and accion not in ("corregir", "retirar", "cancelar"):
        raise ValidationError(
            "Confirma Publicar corrección; retirar es una acción independiente."
        )
    if accion == "corregir" and (not pk or obj.estado != "publicado"):
        raise ValidationError("Solo se corrige un programa publicado.")
    if accion in ("retirar", "cancelar"):
        if not pk or not user.has_perm("reuniones.retirar_programa"):
            raise PermissionDenied(
                "No tienes permiso para retirar o cancelar programas."
            )
        if accion == "cancelar" and obj.estado == "borrador":
            # La cartelera pública también muestra los programas cancelados.
            exigir_publicacion(user, Reunion)
        # Estas acciones no deben guardar accidentalmente cambios pendientes.
        estado = "borrador" if accion == "retirar" else "cancelado"
        cambios = _actualizar(obj, {"estado": estado})
        if not cambios:
            return
        obj.save(update_fields=["estado"])
        auditar(user, obj, CHANGE, evento=accion, campos=cambios, reunion=pk, fecha=obj.fecha)
        return
    if obj.estado == "cancelado":
        raise ValidationError(
            "Retira explícitamente la cancelación a borrador antes de editar."
        )
    anteriores = {p.pk: p for p in obj.partes.select_for_update()} if pk else {}
    conservadas = ids_validos(partes, anteriores)
    puestos = (
        {
            a.pk: a
            for a in Asignacion.objects.select_for_update().filter(parte__reunion=obj)
        }
        if pk
        else {}
    )
    todos = [a for p in partes for a in p["asignaciones"]]
    ids_validos(todos, puestos)
    for a in todos:
        previo = puestos.get(a.get("id"))
        if previo and previo.orador_externo and "orador_externo" not in a:
            raise ValidationError("Vuelve a abrir la reunión para conservar el orador invitado.")
        a.setdefault("requerido", previo.requerido if previo else None)
    if accion in ("publicar", "corregir"):
        try:
            validar_puestos(partes)
        except ErrorDjango as e:
            raise ValidationError(e.messages)
    nuevos_apoyos = {a["funcion"] for a in apoyos}
    viejos_apoyos = {a.funcion: a for a in obj.apoyos.select_for_update()} if pk else {}
    quitados = set(anteriores) - conservadas
    puestos_quitados = set(puestos) - {a.get("id") for a in todos}
    apoyo_quitado = set(viejos_apoyos) - nuevos_apoyos
    if quitados or puestos_quitados or apoyo_quitado:
        if obj.estado == "publicado":
            raise ValidationError(
                "No se pueden quitar componentes publicados. Retira explícitamente a borrador primero."
            )
        if not user.has_perm("reuniones.quitar_componentes_borrador"):
            raise PermissionDenied(
                "No tienes permiso para quitar componentes del borrador."
            )
    requisitos = requisitos_puestos(datos["tipo"])
    listas = listas_por_prefijos("apoyo.", agrupar_puestos=True)
    for p in partes:
        for a in p["asignaciones"]:
            viejo = puestos.get(a.get("id"))
            if viejo and viejo.parte_id != p.get("id"):
                raise ValidationError("El puesto pertenece a otra actividad.")
            error = error_habilitacion(datos["tipo"], a["rol"], a["persona"], requisitos, listas)
            conserva = viejo and a["persona"] and viejo.persona_id == a["persona"].pk and viejo.rol == a["rol"]
            if error and (not conserva or accion == "publicar"):
                raise ValidationError(error)
            if (
                obj.estado == "publicado"
                and viejo
                and (viejo.persona_id or viejo.orador_externo)
                and a["persona"] is None
                and not a.get("orador_externo")
            ):
                raise ValidationError(
                    "No se puede vaciar un puesto publicado sin retirar primero el programa."
                )
    for p in partes:
        for a in p["asignaciones"]:
            if (
                a["persona"]
                and not a["persona"].activo
                and (
                    not puestos.get(a.get("id"))
                    or puestos[a["id"]].persona_id != a["persona"].pk
                )
            ):
                raise ValidationError(
                    "Selecciona una persona activa para nuevas asignaciones."
                )
    for a in apoyos:
        anterior_apoyo = viejos_apoyos.get(a["funcion"])
        conserva = anterior_apoyo and anterior_apoyo.persona_id == a["persona"].pk
        error = error_lista(f"apoyo.{a['funcion']}", a["persona"], listas)
        if error and (not conserva or accion == "publicar"):
            raise ValidationError({a["funcion"]: error})
        if not a["persona"].activo and (
            a["funcion"] not in viejos_apoyos
            or viejos_apoyos[a["funcion"]].persona_id != a["persona"].pk
        ):
            raise ValidationError("Selecciona una persona activa para apoyo.")
    for model in (Parte, Asignacion, Apoyo):
        if not all(
            permitido(user, model, action) for action in ("add", "change")
        ):
            raise PermissionDenied(
                "Faltan permisos para guardar actividades y asignaciones."
            )
    datos["estado"] = "publicado" if accion in ("publicar", "corregir") else "borrador"
    cambios_reunion = _actualizar(obj, datos)
    obj.full_clean()
    if solo_validar:
        return
    obj.save()
    registrar = partial(auditar, user, reunion=obj.pk, fecha=obj.fecha)
    # Desplazar temporalmente evita colisiones de orden al intercambiar posiciones.
    offset = max([p.orden for p in anteriores.values()] + [len(partes)]) + 1
    for i, p in enumerate(anteriores.values()):
        Parte.objects.filter(pk=p.pk).update(orden=offset + i)
    for ident in puestos_quitados:
        puesto = puestos[ident]
        registrar(puesto, DELETION, evento="eliminar", orden=anteriores[puesto.parte_id].orden)
        puesto.delete()
    for ident in quitados:
        registrar(anteriores[ident], DELETION, evento="eliminar", orden=anteriores[ident].orden)
        anteriores[ident].delete()
    for i, p in enumerate(partes):
        asignaciones = p.pop("asignaciones")
        ident = p.pop("id", None)
        parte = anteriores.get(ident) or Parte()
        parte.reunion = obj
        # El desplazamiento temporal en SQL conservó el orden original en memoria.
        cambios = _actualizar(parte, {**p, "orden": i + 1})
        parte.full_clean()
        parte.save()
        if not ident or cambios:
            registrar(parte, CHANGE if ident else ADDITION, evento="editar" if ident else "crear",
                      campos=cambios, orden=parte.orden)
        # Vaciar primero permite intercambiar personas sin violar unicidad.
        if ident:
            Asignacion.objects.filter(parte=parte).update(persona=None)
        for a in asignaciones:
            ident = a.pop("id", None)
            puesto = puestos.get(ident) or Asignacion()
            puesto.parte = parte
            evento, cambios = _cambio_puesto(puesto, a)
            requerido_anterior = puesto.requerido
            puesto.rol, puesto.persona = a["rol"], a["persona"]
            puesto.orador_externo = a.get("orador_externo") or None
            puesto.requerido = a["requerido"]
            puesto.full_clean()
            puesto.save()
            auditar_clasificacion(user, puesto, requerido_anterior, parte=parte)
            if not ident or cambios:
                registrar(puesto, CHANGE if ident else ADDITION, evento=evento,
                          campos=cambios, orden=parte.orden)
    for funcion in apoyo_quitado:
        registrar(viejos_apoyos[funcion], DELETION, evento="eliminar")
        viejos_apoyos[funcion].delete()
    for a in apoyos:
        anterior = viejos_apoyos.get(a["funcion"])
        if anterior and anterior.persona_id == a["persona"].pk:
            continue
        apoyo, creado = Apoyo.objects.update_or_create(
            reunion=obj, funcion=a["funcion"], defaults={"persona": a["persona"]}
        )
        registrar(apoyo, ADDITION if creado else CHANGE, evento="asignar" if creado else "reemplazar",
                  campos=["funcion", "persona"] if creado else ["persona"])
    evento = accion
    if accion == "borrador":
        evento = "crear" if not pk else ("editar" if cambios_reunion else "guardar")
    registrar(obj, CHANGE if pk else ADDITION, evento=evento, campos=cambios_reunion)
