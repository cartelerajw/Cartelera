"""Panel de trabajo: formularios Django y permisos existentes, sin otro modelo de negocio."""

from django import forms
from django.contrib.admin.models import ADDITION, CHANGE, LogEntry
import hashlib
import json
from django.core.paginator import Paginator
from django.db import transaction, connection
from django.db.models import Case, Func, Prefetch, Q, Value, When
from django.db.models.functions import Collate, Lower, Replace, Trim
from django.forms import modelform_factory
from django.http import HttpResponse, QueryDict
from http.client import HTTPSConnection, HTTPException
from django.shortcuts import get_object_or_404
from django.views.decorators.cache import never_cache
from django.utils.crypto import salted_hmac
from .pdf import pdf_legible
from .publicacion import exigir_publicacion, puede_publicar
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from congregacion.models import Grupo, Integrante, ListaHabilitados, Persona, Precursor
from congregacion.forms import ListaHabilitadosForm, campo_nombramiento
from congregacion.models import Congregacion, TipoNombramiento
from .instancia import actual as sede_actual
from reuniones.habilitaciones import validar_habilitaciones_registradas
from reuniones.models import RequisitoPuesto
from organizacion.models import Agasajo, Anuncio, Limpieza, Responsabilidad
from uuid import uuid4
from organizacion.rotacion import datos_grupo
from predicacion.forms import LugarForm, TrabajoForm, SalidaForm, TurnoExhibidorForm
from predicacion.permisos_lugares import accesos_panel, puede_lugar, usos_permitidos
from predicacion.models import Campania, ContactoExhibidor
from predicacion.models import (
    Lugar,
    Manzana,
    RestriccionVisita,
    Salida,
    Territorio,
    TrabajoTerritorial,
    TurnoExhibidor,
)
from reuniones.models import Apoyo, Asignacion, Parte, Reunion
from reuniones.privacidad import puede_consultar_acceso, comprobar_campo_privado
from reuniones.forms import AsignacionForm
from reuniones.publicacion import auditar_clasificacion, mensajes_revision, validar_puestos
from predicacion.privacidad import (
    autorizado as privado_predicacion,
    campos as campos_privados,
    comprobar as comprobar_predicacion,
)
from django.core.exceptions import ValidationError as ErrorDjango

# Campos explícitos. Las cuentas y los permisos se gestionan en config.accesos.
MODULOS = {
    "campanias": (
        Campania,
        "Predicación",
        "Campañas",
        "inicio fin nombre activo",
        "nombre",
    ),
    "salidas": (
        Salida,
        "Predicación",
        "Salidas y conductores",
        "fecha hora modalidad lugar encuentro conductor auxiliar territorios notas estado telefono_conductor telefono_auxiliar acceso_virtual notas_privadas",
        "conductor__nombre lugar__nombre encuentro",
    ),
    "exhibidores": (
        TurnoExhibidor,
        "Predicación",
        "Turnos de exhibidores",
        "fecha inicio fin lugar participantes especial cupo lluvia notas estado",
        "lugar__nombre",
    ),
    "reuniones": (
        Reunion,
        "Reuniones",
        "Reuniones",
        "fecha hora tipo titulo notas acceso_virtual usa_imagenes estado",
        "titulo",
    ),
    "partes": (
        Parte,
        "Reuniones",
        "Partes del programa",
        "reunion orden seccion tipo_actividad titulo texto duracion_minutos",
        "titulo reunion__titulo",
    ),
    "asignaciones": (
        Asignacion,
        "Reuniones",
        "Personas asignadas a partes",
        "parte rol persona orador_externo requerido",
        "persona__nombre orador_externo rol parte__reunion__titulo",
    ),
    "apoyos": (
        Apoyo,
        "Reuniones",
        "Audio, video y acomodadores",
        "reunion funcion persona",
        "persona__nombre reunion__titulo",
    ),
    "personas": (
        Persona,
        "Personas y grupos",
        "Personas",
        "nombre procedencia activo nombramiento telefono email canal_avisos",
        "nombre",
    ),
    "congregaciones": (
        Congregacion,
        "Personas y grupos",
        "Otras congregaciones",
        "nombre",
        "nombre",
    ),
    "nombramientos": (
        TipoNombramiento,
        "Personas y grupos",
        "Nombramientos",
        "nombre activo",
        "nombre",
    ),
    "grupos": (
        Grupo,
        "Personas y grupos",
        "Grupos",
        "nombre superintendente auxiliar activo",
        "nombre",
    ),
    "integrantes": (
        Integrante,
        "Personas y grupos",
        "Integrantes de grupos",
        "grupo persona activo",
        "persona__nombre grupo__nombre",
    ),
    "habilitados": (
        ListaHabilitados,
        "Personas y grupos",
        "Listas de habilitados",
        "rol personas",
        "rol personas__nombre",
    ),
    "requisitos-puestos": (
        RequisitoPuesto,
        "Personas y grupos",
        "Requisitos de puestos",
        "tipo rol requisito",
        "rol",
    ),
    "limpieza": (
        Limpieza,
        "Organización",
        "Semanas de limpieza",
        "inicio fin grupo notas estado",
        "grupo__nombre",
    ),
    "agasajo": (
        Agasajo,
        "Organización",
        "Agasajo de oradores",
        "fecha grupo estado",
        "grupo__nombre",
    ),
    "anuncios": (Anuncio, "Organización", "Anuncios", "titulo contenido documento fecha visible_hasta estado", "titulo"),
    "precursores": (
        Precursor,
        "Organización",
        "Precursores",
        "persona tipo fecha_referencia activo",
        "persona__nombre",
    ),
    "responsabilidades": (
        Responsabilidad,
        "Organización",
        "Responsabilidades",
        "titulo persona activo notas",
        "titulo persona__nombre",
    ),
    "lugares": (
        Lugar,
        "Territorios y lugares",
        "Lugares de encuentro",
        "nombre uso activo direccion enlace",
        "nombre",
    ),
    "territorios": (
        Territorio,
        "Territorios y lugares",
        "Territorios",
        "codigo color activo enlace_casa",
        "codigo",
    ),
    "manzanas": (
        Manzana,
        "Territorios y lugares",
        "Puntos de manzanas",
        "territorio etiqueta longitud latitud",
        "territorio__codigo etiqueta",
    ),
    "trabajos": (
        TrabajoTerritorial,
        "Territorios y lugares",
        "Trabajo territorial",
        "territorio fecha terminado manzanas notas",
        "territorio__codigo",
    ),
    "restricciones": (
        RestriccionVisita,
        "Territorios y lugares",
        "Direcciones No llegar",
        "territorio direccion notas activo",
        "territorio__codigo direccion",
    ),
}

PUBLICACION_LOTE = {"anuncios", "reuniones", "salidas", "limpieza", "agasajo", "exhibidores"}


def bloquear_edicion(model):
    # Orden único compartido con Admin: evita validar y guardar sobre snapshots distintos.
    with connection.cursor() as cursor:
        cursor.execute("SELECT pg_advisory_xact_lock(746231, 1)")
    # Orden común antes de bloquear filas: evita interbloqueos entre ambos paneles.
    tablas = (
        [
            "reuniones_reunion",
            "reuniones_parte",
            "reuniones_asignacion",
            "reuniones_apoyo",
        ]
        if model in (Reunion, Parte, Asignacion, Apoyo)
        else ["predicacion_salida", "predicacion_salida_territorios"]
        if model is Salida
        else ["organizacion_limpieza"]
        if model is Limpieza
        else []
    )
    with connection.cursor() as cursor:
        for tabla in tablas:
            cursor.execute(f"LOCK TABLE {tabla} IN SHARE ROW EXCLUSIVE MODE")


def permitido(user, model, action):
    if model is Lugar:
        return bool(usos_permitidos(user, action))
    if model is Congregacion:
        model = Persona
    if model is TipoNombramiento:
        return user.is_authenticated and user.is_active and user.is_superuser
    return user.is_authenticated and user.has_perm(
        f"{model._meta.app_label}.{action}_{model._meta.model_name}"
    )


def ordenar_personas(qs, orden):
    if orden == "recientes":
        return qs.order_by("-pk")
    # Mismo orden en PostgreSQL local y alojado, sin exigir una extensión o locale.
    texto = Func(
        Trim("nombre"), Value("ÁÉÍÓÚÜÑáéíóúü"), Value("aeiouuñaeiouu"),
        function="TRANSLATE",
    )
    nombre = Collate(Replace(Lower(texto), Value("ñ"), Value("n~")), "C")
    if orden == "nombramiento":
        codigos = list(TipoNombramiento.objects.values_list("codigo", flat=True))
        codigos.append(Persona.Nombramiento.SIN_NOMBRAMIENTO)
        rangos = Case(*(When(nombramiento=c, then=Value(i)) for i, c in enumerate(codigos)),
                      default=Value(len(codigos)))
        return qs.order_by(rangos, nombre, "pk")
    if orden in ("activas", "inactivas"):
        return qs.order_by("-activo" if orden == "activas" else "activo", nombre, "pk")
    if orden in ("nombre", "-nombre"):
        return qs.order_by(nombre if orden == "nombre" else nombre.desc(), "pk")
    raise ValidationError("Elegí un orden válido para las personas.")


def puede_editar_integrantes(user):
    return user is not None and all(
        permitido(user, Integrante, accion) for accion in ("view", "add", "change")
    )


def pertenencias_editables():
    # Una ficha inactiva no se ofrece ni se da de baja al editar el grupo.
    return Integrante.objects.filter(persona__activo=True).order_by("persona_id")


def guardar_integrantes(grupo, seleccion, user):
    elegidos = {persona.pk for persona in seleccion}
    existentes = {
        fila.persona_id: fila
        for fila in pertenencias_editables().filter(grupo=grupo).select_for_update()
    }
    altas = [
        Integrante(grupo=grupo, persona_id=pk) for pk in elegidos - existentes.keys()
    ]
    cambios = []
    for pk, fila in existentes.items():
        activo = pk in elegidos
        if fila.activo != activo:
            fila.activo = activo
            cambios.append(fila)
    if altas:
        Integrante.objects.bulk_create(altas)
    if cambios:
        Integrante.objects.bulk_update(cambios, ["activo"])
    for filas, accion, mensaje in (
        (altas, ADDITION, "Alta"),
        ([f for f in cambios if f.activo], CHANGE, "Reactivación"),
        ([f for f in cambios if not f.activo], CHANGE, "Baja"),
    ):
        if filas:
            LogEntry.objects.log_actions(
                user_id=user.pk, action_flag=accion,
                queryset=Integrante.objects.filter(pk__in=[f.pk for f in filas]).select_related("persona"),
                change_message=f"{mensaje} de integrante desde el grupo {grupo.pk}.",
            )


def modulo(request, nombre, action="view"):
    if nombre not in MODULOS:
        raise ValidationError("Tarea desconocida.")
    config = MODULOS[nombre]
    if config[0] is Salida and not puede_lugar(request.user, "view", Lugar.Uso.PREDICACION):
        raise PermissionDenied("Falta acceso a los lugares de Predicación.")
    if config[0] is TurnoExhibidor and not catalogos_exhibidores(request.user):
        raise PermissionDenied("Falta acceso a los lugares o a las personas.")
    if config[0] is ListaHabilitados and not permitido(request.user, Persona, "view"):
        raise PermissionDenied("Necesitas permiso para consultar el catálogo de personas.")
    if config[0] is RestriccionVisita and not privado_predicacion(request.user):
        raise PermissionDenied(
            "Necesitas permiso privado para consultar restricciones."
        )
    # view_persona permite resolver nombres para asignaciones, no leer fichas
    # completas desde el catálogo genérico de una cuenta sin administración.
    if not request.user.is_staff and not any(
        permitido(request.user, config[0], a) for a in ("add", "change")
    ):
        raise PermissionDenied(
            "Este catálogo solo está disponible para responsables de su edición."
        )
    if not permitido(request.user, config[0], "view") or not permitido(
        request.user, config[0], action
    ):
        raise PermissionDenied("Tu cuenta no tiene permiso para realizar esta tarea.")
    return config


def catalogos_exhibidores(user):
    return permitido(user, Persona, "view") and puede_lugar(user, "view", Lugar.Uso.EXHIBIDORES)


CONTACTO = ("trato", "avisar_a", "nota")


def edita_contacto(user):
    return (user and catalogos_exhibidores(user) and permitido(user, TurnoExhibidor, "view")
            and permitido(user, TurnoExhibidor, "change")
            and permitido(user, Persona, "change"))


def formulario(config, instance=None, data=None, user=None, *, solo_valores=False):
    model, _, _, fields, _ = config
    fields = fields.split()
    if not privado_predicacion(user):
        fields = [f for f in fields if f not in campos_privados(model)]
    if model is Reunion and not puede_consultar_acceso(user):
        fields.remove("acceso_virtual")
    base = (
        ListaHabilitadosForm
        if model is ListaHabilitados
        else LugarForm
        if model is Lugar
        else TrabajoForm
        if model is TrabajoTerritorial
        else SalidaForm
        if model is Salida
        else TurnoExhibidorForm
        if model is TurnoExhibidor
        else AsignacionForm
        if model is Asignacion
        else forms.ModelForm
    )
    form_class = modelform_factory(model, form=base, fields=fields)
    form = form_class(data=data, instance=instance)
    if model is Persona:
        form.fields["procedencia"].help_text = "Si falta una congregación, agregala en Administración → Otras congregaciones."
        if edita_contacto(user):
            contacto = getattr(instance, "contacto_exhibidor", None)
            form.fields["trato"] = forms.ChoiceField(label="Trato para avisos de exhibidores", required=False,
                choices=[("", "Sin indicar"), ("hermano", "Hermano"), ("hermana", "Hermana")])
            form.fields["avisar_a"] = forms.ModelChoiceField(
                label="Avisar a través de", required=False, help_text="Dejá vacío para avisar directamente.",
                queryset=Persona.objects.filter(activo=True).exclude(pk=instance.pk if instance else None),
            )
            form.fields["nota"] = forms.CharField(
                label="Nota privada de exhibidores", required=False, max_length=500, widget=forms.Textarea,
            )
            if contacto:
                form.initial.update(trato=contacto.trato, avisar_a=contacto.avisar_a_id, nota=contacto.nota)
    if model is TurnoExhibidor and data is not None:
        if instance is None:
            form.fields["participantes"].queryset = Persona.objects.filter(activo=True)
        else:
            form.fields["participantes"].queryset = Persona.objects.filter(
                Q(activo=True) | Q(pk__in=instance.participantes.values("pk"))
            )
    if not solo_valores and model in (Persona, RequisitoPuesto):
        campo = "nombramiento" if model is Persona else "requisito"
        form.fields[campo] = campo_nombramiento(
            getattr(instance, campo, ""), requisito=model is RequisitoPuesto, mostrar_inactivos=data is None,
        )
    if model is Grupo and puede_editar_integrantes(user):
        # Campo virtual: el ManyToMany directo también incluiría bajas históricas.
        form.fields["miembros"] = forms.ModelMultipleChoiceField(
            label="Integrantes", required=False,
            queryset=Persona.objects.filter(activo=True).order_by("nombre", "pk"),
            help_text="Marca las personas activas que integran el grupo. Desmarcar conserva la ficha y el historial.",
        )
        filas = getattr(instance, "pertenencias_panel", None)
        if filas is None and instance is not None:
            filas = pertenencias_editables().filter(grupo=instance)
        form.initial["miembros"] = [fila.persona_id for fila in filas or [] if fila.activo]
    if model is Reunion and "acceso_virtual" in form.fields:
        form.fields["acceso_virtual"].label = "Acceso virtual (Zoom de Pública es público)"
        form.fields["acceso_virtual"].help_text = "En Reunión Pública se publican el enlace, ID y contraseña de Zoom. El texto completo y los accesos de otras reuniones siguen restringidos."
    if model is ListaHabilitados:
        personas = form.fields["personas"]
        personas.label_from_instance = lambda persona: (
            persona.nombre if persona.activo else f"{persona.nombre} (inactiva)"
        )
        personas.help_text = "Solo se pueden asignar personas activas. Una lista vacía impide nuevas asignaciones para esta función."
    if model is RequisitoPuesto:
        form.fields["rol"].help_text = "Usa el nombre que figura en el programa, por ejemplo Presidente."
    if not solo_valores and model not in (TurnoExhibidor, Persona):
        for name, field in form.fields.items():
            if isinstance(field, forms.ModelChoiceField) and field.queryset.model is Persona:
                locales = Q(procedencia=None)
                if instance and form.initial.get(name):
                    anteriores = field.prepare_value(form.initial[name])
                    locales |= Q(pk__in=anteriores if field.widget.allow_multiple_selected else [anteriores])
                field.queryset = field.queryset.filter(locales)
    return form


def descripcion(form, user):
    campos = []
    for name, field in form.fields.items():
        tipo = "text"
        opciones = None
        if isinstance(field, (forms.ModelChoiceField, forms.ModelMultipleChoiceField)):
            if not permitido(user, field.queryset.model, "view"):
                raise PermissionDenied(
                    "Falta permiso de lectura del catálogo necesario para este formulario."
                )
            opciones = [
                {
                    "valor": str(obj.pk),
                    **({"inactiva": True} if isinstance(form.instance, TurnoExhibidor) and not obj.activo else {}),
                    "etiqueta": f"{obj.reunion} — {obj}"
                    if isinstance(obj, Parte)
                    else str(field.label_from_instance(obj)),
                }
                for obj in field.queryset
            ]
            if field.queryset.model is Congregacion:
                opciones.insert(0, {"valor": "", "etiqueta": sede_actual().perfil["nombre"]})
            tipo = (
                "multiple"
                if isinstance(field, forms.ModelMultipleChoiceField)
                else "select"
            )
        elif isinstance(field, forms.ChoiceField):
            opciones = [
                {"valor": str(value), "etiqueta": str(label),
                 **({"inactiva": True} if value in getattr(field, "inactivos", ()) else {})}
                for value, label in field.choices
                if name != "estado" or value == "borrador" or puede_publicar(user, type(form.instance))
            ]
            tipo = "select"
        elif isinstance(field, forms.NullBooleanField):
            tipo = "select"
            opciones = [{"valor": v, "etiqueta": t} for v, t in field.widget.choices]
        elif isinstance(field, forms.BooleanField):
            tipo = "checkbox"
        elif isinstance(field, forms.DateField):
            tipo = "date"
        elif isinstance(field, forms.TimeField):
            tipo = "time"
        elif isinstance(
            field, (forms.IntegerField, forms.FloatField, forms.DecimalField)
        ):
            tipo = "number"
        elif isinstance(field, forms.EmailField):
            tipo = "email"
        elif isinstance(field, forms.URLField):
            tipo = "url"
        elif name == "color":
            tipo = "color"
        elif isinstance(field.widget, forms.Textarea):
            tipo = "textarea"
        campos.append(
            {
                "nombre": name,
                "etiqueta": str(field.label).capitalize(),
                "tipo": tipo,
                "obligatorio": field.required,
                "ayuda": str(field.help_text),
                "privado": "privad" in str(field.label).lower() or (
                    isinstance(form.instance, Persona) and name in (*CONTACTO, "canal_avisos")
                ),
                "opciones": opciones,
            }
        )
    return campos


def valor_formulario(form, name):
    valor = form[name].value()
    if isinstance(form.fields[name], forms.NullBooleanField):
        return "unknown" if valor is None else str(valor).lower()
    return valor


def registro(obj, config, user=None, incluir_version_publicacion=False):
    form = formulario(config, instance=obj, user=user, solo_valores=True)
    datos = {name: valor_formulario(form, name) for name in form.fields}
    # Añadir contexto para que nombres repetidos no hagan ambiguas las listas.
    contexto = [
        str(getattr(obj, name))
        for name in ("fecha", "reunion", "parte", "grupo", "territorio")
        if hasattr(obj, name)
    ]
    version = hashlib.sha256(
        json.dumps(
            {
                **datos,
                **({"pdf_revision": obj.pdf_revision} if isinstance(obj, Anuncio) else {}),
                **({"seguimiento": sorted((s.persona_id, s.ausente, s.sustituto_id, s.asistencia,
                                            s.avisado, s.avisado_lluvia) for s in obj.seguimientos.all())}
                   if isinstance(obj, TurnoExhibidor) else {}),
                **{campo: getattr(obj, campo) for campo in campos_privados(type(obj))},
                **(
                    {"acceso_virtual": obj.acceso_virtual}
                    if isinstance(obj, Reunion)
                    else {}
                ),
            },
            default=str,
            sort_keys=True,
        ).encode()
    ).hexdigest()
    if isinstance(obj, (Reunion, TurnoExhibidor)) or campos_privados(type(obj)):
        version = salted_hmac(
            "cartelera.panel.reunion.version", version, algorithm="sha256"
        ).hexdigest()
    return {
        "id": obj.pk,
        "titulo": f"Restricción {obj.pk}"
        if obj._meta.model_name == "restriccionvisita" and not privado_predicacion(user)
        else str(obj),
        "contexto": " · ".join(contexto),
        "datos": datos,
        "version": version,
        **({"trasladada": obj.trasladada} if isinstance(obj, Persona) else {}),
        **({"cuenta_vinculada": bool(obj.usuario_id)}
           if isinstance(obj, Persona) and user and user.is_superuser else {}),
        **({"base": dict(Persona.Nombramiento.choices).get(obj.codigo)} if isinstance(obj, TipoNombramiento) else {}),
        **({"pdf_nombre": obj.pdf_nombre} if isinstance(obj, Anuncio) else {}),
        **({"version_publicacion": version_publicacion(obj)} if incluir_version_publicacion and isinstance(obj, Reunion) and obj.estado == "borrador" else {}),
    }


def version_publicacion(obj):
    from .editor_reuniones import documento

    return documento(obj)["version"]


def avance_reunion(reunion):
    asignados = 0
    pendientes = {True: 0, False: 0, None: 0}
    for parte in reunion.partes.all():
        for puesto in parte.asignaciones.all():
            if puesto.persona_id is not None or puesto.orador_externo:
                asignados += 1
            else:
                pendientes[puesto.requerido] += 1
    return {
        "total": asignados + sum(pendientes.values()),
        "asignados": asignados,
        "necesarios_pendientes": pendientes[True],
        "opcionales_pendientes": pendientes[False],
        "sin_clasificar_pendientes": pendientes[None],
    }


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def tareas(request):
    disponibles = [
        {
            "id": name,
            "grupo": group,
            "titulo": title,
            **({"usos": accesos_panel(request.user)} if model is Lugar else {}),
            "crear": permitido(request.user, model, "add"),
            "editar": permitido(request.user, model, "change"),
            "reutilizar": permitido(request.user, model, "add")
            and (
                model is Salida
                or model is Reunion
                and all(
                    permitido(request.user, Parte, action) for action in ("view", "add")
                )
            ),
        }
        for name, (model, group, title, _, _) in MODULOS.items()
        if permitido(request.user, model, "view")
        and (model is not Salida or puede_lugar(request.user, "view", Lugar.Uso.PREDICACION))
        and (model is not TurnoExhibidor or catalogos_exhibidores(request.user))
        and (model is not ListaHabilitados or permitido(request.user, Persona, "view"))
        and (model is not RestriccionVisita or privado_predicacion(request.user))
        and (
            request.user.is_staff
            or any(permitido(request.user, model, a) for a in ("add", "change"))
        )
    ]
    return Response({"tareas": disponibles})


def comprobar_ubicacion(turno):
    if turno.estado == "cancelado":
        return
    existentes = TurnoExhibidor.objects.filter(
        fecha=turno.fecha, inicio=turno.inicio, fin=turno.fin, lugar=turno.lugar,
    ).exclude(estado="cancelado").exclude(pk=turno.pk)
    if existentes.exists():
        raise ValidationError(f"Ya hay un arreglo en {turno.lugar} para ese turno. Revisá la cartelera y los borradores.")


@transaction.atomic
def crear_turno(request, config):
    """Cada combinación de fecha, franja y punto conserva su propio borrador."""
    from datetime import date, time

    datos = request.data
    filas = datos["ubicaciones"]
    if (set(datos) - {"fecha", "inicio", "fin", "ubicaciones", "fechas", "horarios", "especial", "cupo"}
            or not all(isinstance(datos.get(c), str) for c in ("fecha", "inicio", "fin"))
            or not isinstance(filas, list) or not 1 <= len(filas) <= 50):
        raise ValidationError("Indicá fecha, inicio, fin y entre 1 y 50 ubicaciones.")
    fechas, horarios = datos.get("fechas", []), datos.get("horarios", [])
    especial, cupo = datos.get("especial", ""), datos.get("cupo", 2)
    if (not isinstance(especial, str) or len(especial) > 120 or type(cupo) is not int or not 1 <= cupo <= 32767
            or not isinstance(fechas, list) or not isinstance(horarios, list)
            or (len(fechas) + 1) * (len(horarios) + 1) * len(filas) > 500):
        raise ValidationError("Revisá el nombre y el cupo. Podés preparar hasta 500 borradores por vez.")
    try:
        dias = [date.fromisoformat(d) for d in [datos["fecha"], *fechas]]
        franjas = [(time.fromisoformat(h["inicio"]), time.fromisoformat(h["fin"])) for h in [datos, *horarios]]
    except (KeyError, ValueError, TypeError):
        raise ValidationError("Revisá las fechas y los horarios.") from None
    if any(h.tzinfo or h.second or h.microsecond for par in franjas for h in par):
        raise ValidationError("Elegí horas locales con precisión de minutos.")
    if any(fin <= inicio for inicio, fin in franjas):
        raise ValidationError("La hora final debe ser posterior al inicio, dentro del mismo día.")
    if len(set(dias)) != len(dias) or len(set(franjas)) != len(franjas):
        raise ValidationError("Hay fechas u horarios repetidos.")
    bloquear_edicion(TurnoExhibidor)
    ids = []
    lugares_nuevos = []
    for numero, fila in enumerate(filas, 1):
        if not isinstance(fila, dict) or set(fila) - {"lugar", "nuevo_lugar", "participantes", "notas"}:
            raise ValidationError(f"Ubicación {numero} inválida.")
        participantes = fila.get("participantes", [])
        if not isinstance(participantes, list) or any(
            type(p) not in (int, str) or not str(p).isdecimal() or len(str(p)) > 19 or not 0 < int(p) < 2**63
            for p in participantes
        ):
            raise ValidationError(f"Revisá los participantes de la ubicación {numero}.")
        lugar = fila.get("lugar")
        if not isinstance(fila.get("notas", ""), str) or (
            lugar is not None and (type(lugar) not in (int, str) or not str(lugar).isdecimal()
                                   or len(str(lugar)) > 19 or not 0 < int(lugar) < 2**63)
        ):
            raise ValidationError(f"Revisá el lugar y las notas de la ubicación {numero}.")
        if "nuevo_lugar" in fila:
            if not puede_lugar(request.user, "add", Lugar.Uso.EXHIBIDORES):
                raise PermissionDenied("Falta permiso para crear lugares de Exhibidores.")
            nombre = fila["nuevo_lugar"]
            if lugar or not isinstance(nombre, str) or not nombre.strip():
                raise ValidationError(f"Escribí el nombre de la ubicación {numero}.")
            nombre = nombre.strip()
            coincidencias = Lugar.objects.filter(nombre__iexact=nombre).exclude(uso=Lugar.Uso.PREDICACION)
            if coincidencias.exists():
                raise ValidationError(
                    f"«{nombre}» ya existe. Elegilo de la lista o revisá su uso y estado en "
                    "Administración → Lugares de Exhibidores."
                )
            alta = modelform_factory(Lugar, fields=["nombre", "uso"])(
                data={"nombre": nombre, "uso": Lugar.Uso.EXHIBIDORES}
            )
            if not alta.is_valid():
                raise ValidationError(alta.errors)
            lugar = alta.save().pk
            lugares_nuevos.append({"valor": str(lugar), "etiqueta": nombre})
            LogEntry.objects.log_actions(user_id=request.user.pk, queryset=Lugar.objects.filter(pk=lugar),
                                         action_flag=ADDITION, change_message="Lugar creado desde Exhibidores.")
        form = formulario(config, user=request.user, data={
            "fecha": dias[0], "inicio": franjas[0][0], "fin": franjas[0][1],
            "especial": especial, "cupo": cupo,
            "lugar": lugar, "participantes": participantes, "notas": fila.get("notas", ""), "estado": "borrador",
        })
        if not form.is_valid():
            raise ValidationError({f"Ubicación {numero}": form.errors})
        ocupados = set(TurnoExhibidor.objects.filter(lugar=form.instance.lugar, fecha__in=dias)
                       .exclude(estado="cancelado").values_list("fecha", "inicio", "fin"))
        nuevos = []
        for dia in dias:
            for inicio, fin in franjas:
                if (dia, inicio, fin) in ocupados:
                    raise ValidationError(f"Ya existe un turno en {form.instance.lugar} el {dia:%d/%m/%Y} a las {inicio:%H:%M}. Revisá también los borradores.")
                nuevos.append(TurnoExhibidor(
                    fecha=dia, inicio=inicio, fin=fin, lugar=form.instance.lugar, cupo=cupo,
                    especial=form.instance.especial, notas=form.instance.notas, estado="borrador",
                ))
        TurnoExhibidor.objects.bulk_create(nuevos)
        ids.extend(t.pk for t in nuevos)
        relacion = TurnoExhibidor.participantes.through
        relacion.objects.bulk_create([
            relacion(turnoexhibidor_id=t.pk, persona_id=p.pk)
            for t in nuevos for p in form.cleaned_data["participantes"]
        ])
    LogEntry.objects.log_actions(user_id=request.user.pk, queryset=TurnoExhibidor.objects.filter(pk__in=ids),
                                 action_flag=ADDITION, change_message="Borrador de exhibidores creado desde la cartelera.")
    return Response({"borradores": ids, "lugares": lugares_nuevos}, status=201)


def lugares_visibles(user):
    actividades = tuple(accesos_panel(user))
    if not actividades:
        return ()
    if len(actividades) == 2:
        return Lugar.Uso.values
    return (*actividades, Lugar.Uso.AMBOS)


@never_cache
@api_view(["GET", "POST"])
@permission_classes([IsAuthenticated])
def lista(request, nombre):
    config = modulo(request, nombre, "add" if request.method == "POST" else "view")
    if request.method == "GET" and nombre == "limpieza" and "proponer_semana" in request.query_params:
        from datetime import date
        from organizacion.rotacion import proponer
        from django.core.exceptions import ValidationError as ErrorDjango

        if not permitido(request.user, Grupo, "view"):
            raise PermissionDenied("Falta permiso de lectura del catálogo necesario para este formulario.")
        try:
            fecha = date.fromisoformat(request.query_params["proponer_semana"])
            return Response(proponer(fecha))
        except (ValueError, OverflowError):
            raise ValidationError("Selecciona una fecha válida para la semana.") from None
        except ErrorDjango as exc:
            raise ValidationError(exc.messages) from None
    if request.method == "POST":
        if config[0] is Limpieza and "base" not in request.query_params:
            # Validate the overlap against the same serialized state we save.
            with transaction.atomic():
                bloquear_edicion(Limpieza)
                return guardar(request, config)
        if "base" in request.query_params:
            if config[0] not in (Reunion, Salida):
                raise ValidationError("Esta tarea no admite un programa como base.")
            try:
                base_id = int(request.query_params["base"])
            except ValueError:
                raise ValidationError("El programa base no es válido.") from None
            if config[0] is Reunion and not all(
                permitido(request.user, Parte, action) for action in ("view", "add")
            ):
                raise PermissionDenied(
                    "Faltan permisos para reutilizar las partes del programa."
                )
            with transaction.atomic():
                bloquear_edicion(config[0])
                base = get_object_or_404(
                    config[0].objects.select_for_update(), pk=base_id
                )
                return guardar(request, config, base=base)
        if config[0] is TurnoExhibidor and isinstance(request.data, dict) and "ubicaciones" in request.data:
            return crear_turno(request, config)
        if config[0] in (Persona, Congregacion, TipoNombramiento, RequisitoPuesto, ListaHabilitados,
                         Grupo, Integrante, Lugar, Salida, TurnoExhibidor):
            with transaction.atomic():
                bloquear_edicion(config[0])
                return guardar(request, config)
        return guardar(request, config)
    # Incluye permisos sobre los catálogos, nunca opciones sin autorización.
    form = formulario(config, user=request.user)
    campos = descripcion(form, request.user)
    qs = config[0].objects.all()
    if config[0] is Lugar:
        uso = request.query_params.get("uso", "")
        visibles = lugares_visibles(request.user)
        if uso and uso in Lugar.Uso.values and uso not in visibles:
            raise PermissionDenied("Tu cuenta no puede consultar estos lugares.")
        qs = qs.filter(uso__in=visibles)
        if uso in (Lugar.Uso.PREDICACION, Lugar.Uso.EXHIBIDORES):
            qs = qs.filter(uso__in=(uso, Lugar.Uso.AMBOS))
        elif uso in (Lugar.Uso.AMBOS, Lugar.Uso.PENDIENTE):
            qs = qs.filter(uso=uso)
        elif uso:
            raise ValidationError("Seleccioná un uso válido para los lugares.")
        form.initial["uso"] = "" if uso == Lugar.Uso.PENDIENTE else uso
    if config[0] is Salida:
        qs = qs.select_related("lugar")
    if config[0] is TurnoExhibidor:
        qs = qs.select_related("lugar").prefetch_related("participantes", "seguimientos")
    if config[0] is Manzana:
        qs = qs.filter(activa=True, territorio__activo=True)
    if config[0] is Grupo and "miembros" in form.fields:
        qs = qs.prefetch_related(Prefetch(
            "integrante_set", queryset=pertenencias_editables(), to_attr="pertenencias_panel"
        ))
    borradores_vm = False
    if nombre in PUBLICACION_LOTE and request.query_params.get("estado") == "borrador":
        modulo(request, nombre, "change")
        qs = qs.filter(estado="borrador")
        if config[0] is Reunion and "tipo" in request.query_params:
            qs = qs.filter(tipo=request.query_params["tipo"])
            borradores_vm = request.query_params["tipo"] == "entre_semana"
    if config[0] is Anuncio:
        if request.query_params.get("estado") == "cancelado":
            modulo(request, nombre, "change")
            qs = qs.filter(estado="cancelado")
        qs = qs.defer("pdf_datos")
    if config[0] is Integrante and request.query_params.get("grupo"):
        try:
            grupo_id = int(request.query_params["grupo"])
        except ValueError:
            raise ValidationError("Grupo inválido.") from None
        qs = qs.filter(grupo_id=grupo_id)
        form.initial["grupo"] = grupo_id
    if request.query_params.get("registro"):
        try:
            registro_id = int(request.query_params["registro"])
        except ValueError:
            raise ValidationError("Registro inválido.") from None
        qs = qs.filter(pk=registro_id)
    search = request.query_params.get("buscar", "").strip()[:150]
    if search:
        conditions = Q()
        for field in config[4].split():
            if field.split("__")[0] in campos_privados(
                config[0]
            ) and not privado_predicacion(request.user):
                continue
            conditions |= Q(**{f"{field}__icontains": search})
        qs = qs.filter(conditions).distinct()
    if config[0] is Persona:
        if edita_contacto(request.user):
            qs = qs.select_related("contacto_exhibidor")
        origen = request.query_params.get("congregacion", "todas")
        if origen == "local":
            qs = qs.filter(procedencia=None)
        elif origen != "todas":
            if not origen or origen not in {str(c.pk) for c in form.fields["procedencia"].queryset}:
                raise ValidationError("Elegí una congregación del directorio.")
            qs = qs.filter(procedencia_id=int(origen))
            form.initial["procedencia"] = int(origen)
        qs = ordenar_personas(qs, request.query_params.get("orden", "nombre"))
    elif config[0] is Congregacion:
        qs = qs.order_by("nombre", "pk")
    elif borradores_vm:
        # El avance y la versión de publicación usan los mismos puestos de la página.
        qs = qs.order_by("fecha", "hora", "pk").prefetch_related("partes__asignaciones", "apoyos")
    else:
        qs = qs.order_by("-pk")
    try:
        numero = int(request.query_params.get("pagina", "1"))
        if numero < 1:
            raise ValueError
    except ValueError:
        raise ValidationError("La página debe ser un número positivo.") from None
    vista_turnos = config[0] is TurnoExhibidor and request.query_params.get("vista") == "turnos"
    incluir_equipo = vista_turnos and permitido(request.user, TurnoExhibidor, "change")
    if incluir_equipo:
        qs = qs.prefetch_related("seguimientos__sustituto")
    pager = Paginator(qs, 250 if vista_turnos else 50)
    page = pager.get_page(numero)
    if config[0] in (Salida, TurnoExhibidor):
        # Solo la fila que ya lo usaba puede conservar un punto fuera del catálogo.
        opciones = next(c["opciones"] for c in campos if c["nombre"] == "lugar")
        conocidos = {o["valor"] for o in opciones}
        for obj in page:
            if obj.lugar_id and str(obj.lugar_id) not in conocidos:
                opciones.append({"valor": str(obj.lugar_id), "etiqueta": obj.lugar.nombre, "inactiva": True})
                conocidos.add(str(obj.lugar_id))
    incluir_avance = borradores_vm and request.user.has_perms(
        ["reuniones.view_parte", "reuniones.view_asignacion"]
    )
    registros = []
    for obj in page:
        fila = registro(obj, config, request.user, incluir_version_publicacion=True)
        if incluir_avance:
            fila["avance"] = avance_reunion(obj)
        if incluir_equipo and obj.estado == "publicado":
            fila["previstos"] = [p.pk for p in obj.previstos()]
        registros.append(fila)
    return Response(
        {
            "campos": campos,
            "iniciales": {name: valor_formulario(form, name) for name in form.fields},
            "total": pager.count,
            "pagina": page.number,
            "hay_mas": page.has_next(),
            "registros": registros,
            **({"grupos_limpieza": [
                datos_grupo(grupo)
                for grupo in Grupo.objects.select_related("superintendente", "auxiliar")
            ]} if config[0] is Limpieza else {}),
        }
    )


@never_cache
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def asignar_nombramiento(request):
    config = modulo(request, "personas", "change")
    datos = request.data
    if not isinstance(datos, dict) or set(datos) != {"personas", "nombramiento", "etiqueta"}:
        raise ValidationError("Revisá el nombramiento y las personas seleccionadas.")
    seleccion, codigo = datos["personas"], datos["nombramiento"]
    if not isinstance(seleccion, list) or not 1 <= len(seleccion) <= 200:
        raise ValidationError("Seleccioná entre 1 y 200 personas.")
    versiones = {}
    for ficha in seleccion:
        if (not isinstance(ficha, dict) or set(ficha) != {"id", "version"}
                or type(ficha["id"]) is not int or not 0 < ficha["id"] < 2**63
                or ficha["id"] in versiones or not isinstance(ficha["version"], str)):
            raise ValidationError("La selección de personas es inválida o contiene duplicados.")
        versiones[ficha["id"]] = ficha["version"]
    if not isinstance(codigo, str) or not codigo:
        raise ValidationError("Elegí un nombramiento o «Sin nombramiento».")
    with transaction.atomic():
        bloquear_edicion(Persona)
        opciones = dict(campo_nombramiento().choices)
        if codigo not in opciones or opciones[codigo] != datos["etiqueta"]:
            return Response({"detail": "El nombramiento cambió o ya no está disponible. Actualizá la lista."}, status=409)
        fichas = list(Persona.objects.select_for_update().filter(pk__in=versiones).order_by("pk"))
        if len(fichas) != len(versiones):
            return Response({"detail": "Alguna ficha ya no está disponible. Actualizá la lista."}, status=409)
        cambios = []
        for persona in fichas:
            if persona.trasladada or registro(persona, config, request.user)["version"] != versiones[persona.pk]:
                return Response({"detail": f"La ficha de {persona} cambió o se trasladó. No se guardó ningún cambio."}, status=409)
            if persona.nombramiento != codigo:
                cambios.append(persona.pk)
        if cambios:
            afectadas = Persona.objects.filter(pk__in=cambios)
            afectadas.update(nombramiento=codigo)
            LogEntry.objects.log_actions(
                user_id=request.user.pk, queryset=afectadas, action_flag=CHANGE,
                change_message=f"Nombramiento asignado en lote: {opciones[codigo]}.",
            )
    return Response({"actualizadas": len(cambios)})


@never_cache
@api_view(["PUT"])
@permission_classes([IsAuthenticated])
def editar(request, nombre, pk):
    config = modulo(request, nombre, "change")
    with transaction.atomic():
        bloquear_edicion(config[0])
        consulta = config[0].objects.select_for_update()
        if config[0] is Lugar:
            consulta = consulta.filter(uso__in=lugares_visibles(request.user))
        if config[0] is Manzana:
            consulta = consulta.filter(activa=True, territorio__activo=True)
        instance = get_object_or_404(consulta, pk=pk)
        if isinstance(instance, Lugar) and not puede_lugar(request.user, "change", instance.uso):
            raise PermissionDenied("Falta permiso para editar este lugar.")
        if request.headers.get("If-Match") != registro(instance, config, request.user)["version"]:
            return Response(
                {
                    "errores": {
                        "__all__": [
                            "Otro editor modificó este registro. Vuelve a abrirlo antes de guardar."
                        ]
                    }
                },
                status=409,
            )
        return guardar(request, config, instance)


@never_cache
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def importar_pdf_anuncio(request):
    if not isinstance(request.data, dict):
        raise ValidationError("Indica el enlace al PDF.")
    modulo(request, "anuncios", "change" if request.data.get("existente") else "add")
    ruta = "/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf"
    if request.data.get("enlace") != f"https://www.w3.org{ruta}":
        raise ValidationError("Este sitio no permite importar el PDF directamente. Descárgalo y adjúntalo al anuncio.")
    # El servidor solo consulta este recurso fijo y no sigue redirecciones.
    conexion = HTTPSConnection("www.w3.org", timeout=5)
    try:
        conexion.request("GET", ruta)
        respuesta = conexion.getresponse()
        if respuesta.status != 200 or respuesta.headers.get_content_type() != "application/pdf":
            raise ValidationError("El proveedor no devolvió un PDF disponible.")
        contenido = respuesta.read(3_000_001)
    except (OSError, HTTPException) as exc:
        raise ValidationError("No se pudo obtener el PDF del proveedor. Intenta de nuevo.") from exc
    finally:
        conexion.close()
    if len(contenido) > 3_000_000 or not pdf_legible(contenido):
        raise ValidationError("El archivo debe ser un PDF válido de hasta 3 MB.")
    return HttpResponse(contenido, content_type="application/pdf", headers={
        "X-Content-Type-Options": "nosniff",
        "Content-Disposition": 'attachment; filename="dummy.pdf"',
    })


@never_cache
@api_view(["POST"])
@permission_classes([IsAuthenticated])
def publicar_borradores(request, nombre):
    if nombre not in PUBLICACION_LOTE:
        raise ValidationError("Esta sección no admite publicación por lote.")
    config = modulo(request, nombre, "change")
    modelo = config[0]
    exigir_publicacion(request.user, modelo)
    seleccion = request.data.get("borradores", request.data.get("anuncios")) if isinstance(request.data, dict) else None
    if not isinstance(seleccion, list) or not 1 <= len(seleccion) <= 50:
        raise ValidationError("Selecciona entre 1 y 50 borradores.")

    versiones = {}
    for item in seleccion:
        if not isinstance(item, dict) or type(item.get("id")) is not int or not isinstance(item.get("version"), str):
            raise ValidationError("La selección de borradores no es válida.")
        versiones[item["id"]] = item["version"]
    if len(versiones) != len(seleccion):
        raise ValidationError("La selección contiene borradores repetidos.")

    with transaction.atomic():
        bloquear_edicion(modelo)
        consulta = modelo.objects.select_for_update().filter(pk__in=versiones).order_by("pk")
        if modelo is Anuncio:
            consulta = consulta.defer("pdf_datos")
        borradores = list(consulta)
        if len(borradores) != len(versiones):
            return Response({"detail": "Algún borrador ya no está disponible. Actualiza la lista."}, status=409)
        for borrador in borradores:
            if modelo is Reunion:
                list(borrador.partes.select_for_update())
                list(Asignacion.objects.select_for_update().filter(parte__reunion=borrador))
                list(borrador.apoyos.select_for_update())
            actual = registro(borrador, config, request.user, incluir_version_publicacion=True)
            version = actual.get("version_publicacion", actual["version"])
            if borrador.estado != "borrador" or version != versiones[borrador.pk]:
                return Response({"detail": f"«{borrador}» cambió. Actualiza la lista antes de publicar."}, status=409)
            if modelo is Reunion:
                from .editor_reuniones import Entrada, acceso, documento

                acceso(request.user)
                if not all(permitido(request.user, m, a) for m in (Parte, Asignacion, Apoyo) for a in ("add", "change")):
                    raise PermissionDenied("Faltan permisos para publicar actividades y asignaciones.")
                datos = documento(borrador)
                for campo in ("id", "estado", "version"):
                    datos.pop(campo)
                entrada = Entrada(data={**datos, "accion": "publicar"})
                if not entrada.is_valid():
                    raise ValidationError(f"«{borrador}» — {' '.join(mensajes_revision(entrada.errors))}")
                try:
                    validar_puestos(borrador.partes.order_by("orden", "pk"))
                    validar_habilitaciones_registradas(borrador)
                except ErrorDjango as exc:
                    raise ValidationError(f"«{borrador}» — {' '.join(exc.messages)}") from exc
            if modelo is Salida:
                from .editor_predicacion import Fila, acceso

                acceso(request.user)
                fila = Fila(data={**actual["datos"], "estado": "publicado"})
                if not fila.is_valid():
                    raise ValidationError(f"«{borrador}» — {' '.join(mensajes_revision(fila.errors))}")
            form = formulario(config, instance=borrador, data={**actual["datos"], "estado": "publicado"}, user=request.user)
            if not form.is_valid():
                errores = " ".join(str(error) for campo in form.errors.values() for error in campo)
                raise ValidationError(f"«{borrador}» — {errores}")
        for borrador in borradores:
            borrador.estado = "publicado"
            borrador.save(update_fields=["estado"])
        LogEntry.objects.log_actions(
            user_id=request.user.pk,
            queryset=modelo.objects.filter(pk__in=versiones),
            action_flag=CHANGE,
            change_message="Publicado desde la selección de borradores de la Cartelera.",
        )
    return Response({"publicados": len(borradores)})


def guardar(request, config, instance=None, base=None):
    comprobar_predicacion(request.user, request.data, config[0])
    # ModelForm.is_valid() muta la instancia, conservar el estado original.
    estado_previo = getattr(instance, "estado", "borrador")
    requerido_anterior = (
        instance.requerido if isinstance(instance, Asignacion) else None
    )
    if config[0] is Reunion:
        comprobar_campo_privado(request.user, request.data)
    if isinstance(instance, Salida) and instance.estado != "borrador":
        raise ValidationError(
            "Usa el editor semanal para confirmar correcciones, retiro o cancelación."
        )
    if instance is not None:
        reunion = (
            instance
            if isinstance(instance, Reunion)
            else getattr(instance, "reunion", None)
        )
        if isinstance(instance, Asignacion):
            reunion = instance.parte.reunion
        if reunion and reunion.estado != "borrador":
            raise ValidationError(
                "Usa el editor integrado para confirmar correcciones de un programa publicado."
            )
    if not isinstance(request.data, dict):
        raise ValidationError("Envía los campos de un formulario.")
    permitted_fields = config[3].split()
    if config[0] is Persona and edita_contacto(request.user):
        permitted_fields.extend(CONTACTO)
    if config[0] is Grupo and "miembros" in request.data:
        if not puede_editar_integrantes(request.user):
            raise PermissionDenied("Faltan permisos para editar integrantes del grupo.")
        miembros = request.data["miembros"]
        if not isinstance(miembros, list) or any(
            type(pk) not in (int, str) or not str(pk).isdecimal()
            or len(str(pk)) > 19 or not 0 < int(pk) < 2**63
            for pk in miembros
        ):
            raise ValidationError("La selección de integrantes no es válida.")
        permitted_fields.append("miembros")
    if config[0] is Anuncio:
        permitted_fields += ["archivo_pdf", "quitar_pdf"]
    if set(request.data) - set(permitted_fields):
        raise ValidationError("El formulario contiene campos no permitidos.")
    values = QueryDict(mutable=True)
    if config[0] is TurnoExhibidor:
        for campo, defecto in (("cupo", 2), ("especial", ""), ("lluvia", False)):
            if campo not in request.data:
                values[campo] = getattr(instance, campo, defecto)
    if config[0] is Campania and "activo" not in request.data:
        values["activo"] = instance.activo if instance else True
    if isinstance(instance, Asignacion) and instance.orador_externo and "orador_externo" not in request.data:
        values["orador_externo"] = instance.orador_externo
    if isinstance(instance, Anuncio) and "visible_hasta" not in request.data:
        values["visible_hasta"] = instance.visible_hasta or ""
    if config[0] is Reunion and instance and "acceso_virtual" not in request.data:
        values["acceso_virtual"] = instance.acceso_virtual
    if config[0] is Parte and "tipo_actividad" not in request.data:
        values["tipo_actividad"] = (
            instance.tipo_actividad if instance else "sin_clasificar"
        )
    if config[0] is Persona and instance:
        if "canal_avisos" not in request.data:
            values["canal_avisos"] = instance.canal_avisos
        if "procedencia" not in request.data:
            values["procedencia"] = instance.procedencia_id or ""
        if "nombramiento" not in request.data:
            values["nombramiento"] = instance.nombramiento
        elif instance.trasladada and request.data["nombramiento"] != instance.nombramiento:
            raise ValidationError("No se puede cambiar el nombramiento de una ficha trasladada.")
    if (
        config[0] is Parte
        and "duracion_minutos" not in request.data
        and instance
        and instance.duracion_minutos is not None
    ):
        values["duracion_minutos"] = instance.duracion_minutos
    for name, value in request.data.items():
        if config[0] is Anuncio and name in {"archivo_pdf", "quitar_pdf"}:
            continue
        if config[0] is Asignacion and name == "requerido" and value is None:
            values[name] = "unknown"
            continue
        if isinstance(value, list):
            values.setlist(name, value)
        elif value is not None:
            values[name] = value
    form = formulario(config, instance=instance, data=values, user=request.user)
    if config[0] is Anuncio:
        archivos = request.FILES.getlist("archivo_pdf")
        if "archivo_pdf" in request.data and len(archivos) != 1:
            raise ValidationError("Selecciona un único archivo PDF.")
        if archivos:
            archivo = archivos[0]
            if archivo.size > 3_000_000:
                raise ValidationError("El PDF debe pesar como máximo 3 MB.")
            pdf = archivo.read()
            if not pdf_legible(pdf):
                raise ValidationError("El archivo seleccionado no tiene un formato PDF válido.")
            form.instance.pdf_nombre = archivo.name
            form.instance.pdf_datos = pdf
            form.instance.pdf_revision = uuid4()
        elif request.data.get("quitar_pdf") in (True, "true"):
            form.instance.pdf_nombre = ""
            form.instance.pdf_datos = None
            form.instance.pdf_revision = None
    descripcion(form, request.user)
    if not form.is_valid():
        return Response(
            {
                "errores": {
                    name: [str(error) for error in errors]
                    for name, errors in form.errors.items()
                }
            },
            status=400,
        )
    if config[0] is Lugar and not puede_lugar(
        request.user, "change" if instance else "add", form.cleaned_data["uso"]
    ):
        raise PermissionDenied("Falta permiso para guardar el lugar en la actividad elegida.")
    destino = form.cleaned_data.get("reunion")
    if config[0] is Asignacion and form.cleaned_data["requerido"] != requerido_anterior:
        if not request.user.has_perm("reuniones.change_reunion"):
            raise PermissionDenied(
                "Necesitas permiso de edición de la reunión para clasificar puestos."
            )
    if (
        config[0] in (Reunion, Salida)
        and form.cleaned_data.get("estado") == "cancelado"
    ):
        raise ValidationError(
            "Cancelar requiere la acción explícita del editor integrado y su permiso."
        )
    if (
        config[0] is Reunion
        and form.cleaned_data.get("estado") == "publicado"
        and base is None
    ):
        if (
            not instance
            or not instance.partes.exists()
            or instance.partes.filter(titulo="", texto="").exists()
        ):
            raise ValidationError(
                "Publicar requiere actividades con tema o texto; usa el editor integrado o guarda borrador."
            )
        try:
            validar_puestos(instance.partes.order_by("orden", "pk"))
            validar_habilitaciones_registradas(instance)
        except ErrorDjango as e:
            raise ValidationError(e.messages)
    parte_destino = form.cleaned_data.get("parte")
    if parte_destino:
        destino = parte_destino.reunion
    if destino and destino.estado != "borrador":
        raise ValidationError(
            "Prepara los componentes publicados desde el editor integrado."
        )
    if base is not None:
        errores = {}
        if form.cleaned_data["estado"] != "borrador":
            errores["estado"] = [
                "Crea primero el borrador y revisa el programa antes de publicarlo."
            ]
        if form.cleaned_data["fecha"] == base.fecha:
            errores["fecha"] = [
                "Selecciona la fecha del nuevo programa, distinta a la del programa base."
            ]
        if isinstance(base, Reunion) and form.cleaned_data["tipo"] != base.tipo:
            errores["tipo"] = ["El programa base debe ser del mismo tipo de reunión."]
        if errores:
            return Response({"errores": errores}, status=400)
    if "estado" in form.cleaned_data and (
        estado_previo != "borrador" or form.cleaned_data["estado"] != "borrador"
    ):
        exigir_publicacion(request.user, config[0])
    with transaction.atomic():
        bloquear_edicion(config[0])
        if (
            destino
            and not Reunion.objects.filter(pk=destino.pk, estado="borrador").exists()
        ):
            raise ValidationError(
                "La reunión ya no está en borrador. Vuelve a abrir el editor integrado."
            )
        if config[0] is TurnoExhibidor:
            comprobar_ubicacion(form.instance)
        obj = form.save()
        if isinstance(obj, Persona) and any(k in request.data for k in CONTACTO):
            datos = {k: form.cleaned_data[k] for k in CONTACTO if k in request.data}
            if any(datos.values()) or ContactoExhibidor.objects.filter(persona=obj).exists():
                ContactoExhibidor.objects.update_or_create(persona=obj, defaults=datos)
                obj.refresh_from_db()
        if isinstance(obj, Grupo) and "miembros" in request.data:
            guardar_integrantes(obj, form.cleaned_data["miembros"], request.user)
        if isinstance(obj, Asignacion):
            auditar_clasificacion(request.user, obj, requerido_anterior)
        if isinstance(base, Reunion):
            if base.partes.filter(asignaciones__isnull=False).exists() and not all(
                permitido(request.user, Asignacion, a) for a in ("view", "add")
            ):
                raise PermissionDenied(
                    "Falta permiso para reutilizar los puestos de asignación."
                )
            for parte in base.partes.select_for_update().order_by("orden", "pk"):
                nueva = Parte(
                    reunion=obj,
                    orden=parte.orden,
                    seccion=parte.seccion,
                    titulo="",
                    texto="",
                    tipo_actividad=parte.tipo_actividad,
                    duracion_minutos=parte.duracion_minutos,
                )
                nueva.full_clean()
                nueva.save()
                for anterior in parte.asignaciones.all():
                    puesto = Asignacion.objects.create(
                        parte=nueva,
                        rol=anterior.rol,
                        persona=None,
                        requerido=anterior.requerido,
                    )
                    auditar_clasificacion(request.user, puesto, None)
                    LogEntry.objects.log_actions(
                        user_id=request.user.pk,
                        queryset=Asignacion.objects.filter(pk=puesto.pk),
                        action_flag=ADDITION,
                        change_message="Puesto pendiente reutilizado sin participante.",
                    )
                LogEntry.objects.log_actions(
                    user_id=request.user.pk,
                    queryset=Parte.objects.filter(pk=nueva.pk),
                    action_flag=ADDITION,
                    change_message="Estructura reutilizada desde un programa anterior.",
                )
        LogEntry.objects.log_actions(
            user_id=request.user.pk,
            queryset=config[0].objects.filter(pk=obj.pk),
            action_flag=CHANGE if instance else ADDITION,
            change_message=f"Programa creado usando como base el registro {base.pk}."
            if base
            else "Guardado desde el panel de la Cartelera.",
        )
    return Response(
        {"registro": registro(obj, config, request.user)},
        status=200 if instance else 201,
    )
