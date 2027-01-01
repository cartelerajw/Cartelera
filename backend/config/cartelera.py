"""Consultas de programas. Las escrituras funcionales se realizan en Admin."""

from datetime import date, timedelta
from django.db.models import Exists, OuterRef, Prefetch, Q
from django.shortcuts import get_object_or_404
from django.http import FileResponse
from io import BytesIO
from django.utils import timezone
from django.views.decorators.cache import never_cache
from rest_framework.decorators import api_view, permission_classes
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from congregacion.models import Grupo, Integrante, Persona, Precursor
from organizacion.models import Agasajo, Anuncio, Limpieza, Responsabilidad
from organizacion.rotacion import completar_rotacion
from predicacion.models import Manzana, Salida, Territorio, TrabajoTerritorial, TurnoExhibidor
from predicacion.trabajo import campanias_del_periodo, nombres_campanias
from reuniones.models import Reunion
from .avisos_asignaciones import con_marcas_salidas, puede_avisar_salidas
from .participaciones import completar_ficha
from .preferencias_avisos import fichas_con_revision, preferencias_avisos
from .serializers import (
    AgasajoSerializer,
    AnuncioSerializer,
    ExhibidorSerializer,
    GrupoSerializer,
    LimpiezaSerializer,
    PrecursorSerializer,
    ResponsabilidadSerializer,
    ReunionSerializer,
    SalidaSerializer,
    TerritorioSerializer,
)


def periodo(request):
    today = timezone.localdate()
    try:
        start = date.fromisoformat(request.query_params.get("desde", today.isoformat()))
        end = date.fromisoformat(
            request.query_params.get("hasta", (today + timedelta(days=42)).isoformat())
        )
    except ValueError:
        raise ValidationError("Utiliza fechas con formato AAAA-MM-DD.")
    if end < start or (end - start).days > 366:
        raise ValidationError("El periodo debe ser ordenado y no superar 366 días.")
    return start, end


def paginar(request, queryset, serializer, *, contexto=None):
    try:
        page = int(request.query_params.get("pagina", "1"))
        if page < 1 or page > 100000:
            raise ValueError
    except ValueError:
        raise ValidationError("La página debe ser un entero positivo.")
    count = len(queryset) if isinstance(queryset, list) else queryset.count()
    items = queryset[(page - 1) * 50 : page * 50]
    return Response(
        {
            "total": count,
            "pagina": page,
            "hay_mas": page * 50 < count,
            "resultados": serializer(items, many=True, context=contexto or {}).data,
        }
    )


def salidas_queryset(*, indicar_trabajo=False):
    qs = Salida.objects.select_related(
        "lugar", "conductor", "auxiliar"
    ).prefetch_related("territorios")
    if indicar_trabajo:
        qs = qs.annotate(trabajo_registrado=Exists(
            TrabajoTerritorial.objects.filter(salida_id=OuterRef("pk"))
        ))
    return qs


def reuniones_queryset():
    return Reunion.objects.prefetch_related(
        "partes__asignaciones__persona", "apoyos__persona"
    )


@never_cache
@api_view(["GET"])
@permission_classes([AllowAny])
def salidas(request):
    start, end = periodo(request)
    salidas_publicas = salidas_queryset(indicar_trabajo=request.user.is_authenticated).exclude(
        estado="borrador"
    ).filter(fecha__range=(start, end))
    if request.query_params.get("orden") == "reciente":
        salidas_publicas = salidas_publicas.filter(estado="publicado").order_by("-fecha", "-hora", "-pk")
    return paginar(
        request,
        salidas_publicas,
        SalidaSerializer,
        contexto={"usuario": request.user, "campanias": campanias_del_periodo(request.user, start, end)},
    )


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def borradores(request):
    if not request.user.has_perm("predicacion.view_salida"):
        raise PermissionDenied(
            "Necesitas permiso para consultar los borradores de salidas."
        )
    start, end = periodo(request)
    pendientes = salidas_queryset().filter(estado="borrador", fecha__range=(start, end))
    if puede_avisar_salidas(request.user):
        pendientes = con_marcas_salidas(pendientes)
    return paginar(request, pendientes, SalidaSerializer)


@api_view(["GET"])
@permission_classes([AllowAny])
def exhibidores(request):
    start, end = periodo(request)
    qs = (
        TurnoExhibidor.objects.select_related("lugar")
        .prefetch_related("participantes", "seguimientos__sustituto")
        .exclude(estado="borrador")
        .filter(fecha__range=(start, end))
    )
    return paginar(request, qs, ExhibidorSerializer)


@api_view(["GET"])
@permission_classes([AllowAny])
def reuniones(request):
    start, end = periodo(request)
    qs = (
        reuniones_queryset()
        .exclude(estado="borrador")
        .filter(fecha__range=(start, end))
    )
    kind = request.query_params.get("tipo")
    if kind:
        if kind not in {"entre_semana", "publica", "especial"}:
            raise ValidationError("Tipo de reunión desconocido.")
        qs = qs.filter(tipo=kind)
    return paginar(request, qs, ReunionSerializer)


@api_view(["GET"])
@permission_classes([AllowAny])
def siguiente_reunion(request):
    now = timezone.localtime()
    qs = (
        reuniones_queryset()
        .filter(estado="publicado")
        .filter(Q(fecha__gt=now.date()) | Q(fecha=now.date(), hora__gte=now.time()))
    )
    kind = request.query_params.get("tipo")
    if kind:
        if kind not in {"entre_semana", "publica", "especial"}:
            raise ValidationError("Tipo de reunión desconocido.")
        qs = qs.filter(tipo=kind)
    obj = qs.first()
    return Response({"fecha": obj.fecha if obj else None})


@api_view(["GET"])
@permission_classes([AllowAny])
def limpieza(request):
    start, end = periodo(request)
    semanas = Limpieza.objects.select_related("grupo__superintendente", "grupo__auxiliar").exclude(
        estado="borrador"
    ).filter(inicio__lte=end, fin__gte=start)
    if request.query_params.get("orden") == "reciente":
        semanas = semanas.filter(estado="publicado").order_by("-inicio", "-pk")
    else:
        semanas = completar_rotacion(list(semanas), start, end, Limpieza)
    return paginar(
        request,
        semanas,
        LimpiezaSerializer,
    )


def anuncios_visibles():
    hoy = timezone.localdate()
    return Anuncio.objects.filter(estado="publicado", fecha__lte=hoy).filter(
        Q(visible_hasta__isnull=True) | Q(visible_hasta__gte=hoy)
    )


@never_cache
@api_view(["GET"])
@permission_classes([AllowAny])
def anuncios(request):
    return paginar(request, anuncios_visibles().defer("pdf_datos"), AnuncioSerializer)


@never_cache
@api_view(["GET"])
@permission_classes([AllowAny])
def anuncio_pdf(request, pk):
    anuncio = get_object_or_404(
        anuncios_visibles(), pk=pk, pdf_datos__isnull=False,
    )
    vista_previa = request.query_params.get("vista") == "1"
    respuesta = FileResponse(
        BytesIO(bytes(anuncio.pdf_datos)), as_attachment=not vista_previa,
        filename=anuncio.pdf_nombre, content_type="application/pdf",
    )
    respuesta["X-Content-Type-Options"] = "nosniff"
    if vista_previa:
        respuesta["X-Frame-Options"] = "SAMEORIGIN"
    return respuesta


@api_view(["GET"])
@permission_classes([AllowAny])
def agasajo(request):
    start, end = periodo(request)
    asignaciones = Agasajo.objects.exclude(estado="borrador").filter(
        fecha__range=(start, end)
    ).select_related("grupo__superintendente", "grupo__auxiliar")
    calendario = completar_rotacion(list(asignaciones), start, end, Agasajo)
    return paginar(request, [r for r in calendario if r.estado == "publicado"], AgasajoSerializer)


@api_view(["GET"])
@permission_classes([AllowAny])
def grupos(request):
    return paginar(
        request,
        Grupo.objects.filter(activo=True)
        .select_related("superintendente", "auxiliar")
        .prefetch_related("integrante_set__persona"),
        GrupoSerializer,
    )


@api_view(["GET"])
@permission_classes([AllowAny])
def precursores(request):
    return paginar(
        request,
        Precursor.objects.filter(activo=True).select_related("persona"),
        PrecursorSerializer,
    )


@api_view(["GET"])
@permission_classes([AllowAny])
def responsabilidades(request):
    return paginar(
        request,
        Responsabilidad.objects.filter(activo=True).select_related("persona"),
        ResponsabilidadSerializer,
    )


@api_view(["GET"])
@permission_classes([AllowAny])
def territorios(request):
    return paginar(
        request,
        Territorio.objects.filter(activo=True).prefetch_related(
            Prefetch("manzanas", queryset=Manzana.objects.filter(activa=True))
        ),
        TerritorioSerializer,
    )


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def privado(request, conjunto, pk):
    if conjunto in {"salidas", "territorios", "exhibidores"}:
        required = "predicacion.consultar_informacion_privada"
    elif conjunto == "reuniones":
        required = "reuniones.consultar_acceso_virtual"
    else:
        raise ValidationError("Conjunto privado desconocido.")
    if not request.user.has_perm(required):
        raise PermissionDenied(
            "No tienes permiso para consultar esta información privada."
        )
    if conjunto == "salidas":
        qs = Salida.objects.select_related("lugar")
        if not request.user.has_perm("predicacion.view_salida"):
            qs = qs.exclude(estado="borrador")
        obj = get_object_or_404(qs, pk=pk)
        return Response(
            {
                "enlace": obj.lugar.enlace if obj.lugar else "",
                "telefono_conductor": obj.telefono_conductor,
                "telefono_auxiliar": obj.telefono_auxiliar,
                "acceso_virtual": obj.acceso_virtual,
                "notas": obj.notas_privadas,
            }
        )
    if conjunto == "exhibidores":
        obj = get_object_or_404(
            TurnoExhibidor.objects.select_related("lugar").exclude(estado="borrador"),
            pk=pk,
        )
        return Response({"enlace": obj.lugar.enlace})
    if conjunto == "reuniones":
        qs = Reunion.objects.all()
        if not request.user.has_perm("reuniones.view_reunion"):
            qs = qs.exclude(estado="borrador")
        obj = get_object_or_404(qs, pk=pk)
        return Response({"acceso_virtual": obj.acceso_virtual})
    obj = get_object_or_404(Territorio, pk=pk)
    trabajos = list(obj.trabajos.prefetch_related("manzanas"))
    fechas = [t.fecha for t in trabajos]
    campanias = campanias_del_periodo(request.user, min(fechas), max(fechas)) if fechas else []
    return Response(
        {
            "enlace_casa": obj.enlace_casa,
            "restricciones": list(
                obj.restricciones.filter(activo=True).values("direccion", "notas")
            ),
            "trabajos": [
                {
                    "fecha": t.fecha,
                    "terminado": t.terminado,
                    "manzanas": list(t.manzanas.values_list("etiqueta", flat=True)),
                    "notas": t.notas,
                    "campania": " · ".join(nombres_campanias(campanias, t.fecha)) or None,
                }
                for t in trabajos
            ],
        }
    )


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def mi_ficha(request):
    # La identidad proviene de la sesión, nunca de un nombre o ID enviado por el cliente.
    obj = get_object_or_404(fichas_con_revision(), usuario=request.user, activo=True)
    return datos_ficha(request, obj, personal=True)


def comprobar_acceso_fichas(user):
    if not user.has_perms(("congregacion.view_persona", "congregacion.change_persona")):
        raise PermissionDenied("Necesitas permiso para gestionar personas.")


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def fichas_grupo(request, pk):
    comprobar_acceso_fichas(request.user)
    grupo = get_object_or_404(Grupo, pk=pk, activo=True)
    integrantes = Integrante.objects.filter(grupo=grupo, activo=True, persona__activo=True)
    return Response(list(integrantes.order_by("persona__nombre", "persona_id").values(
        "persona_id", "persona__nombre"
    )))


@never_cache
@api_view(["GET"])
@permission_classes([IsAuthenticated])
def ficha_integrante(request, pk):
    comprobar_acceso_fichas(request.user)
    integrantes = Integrante.objects.filter(activo=True, grupo__activo=True).values("persona_id")
    obj = get_object_or_404(Persona, pk=pk, activo=True, pk__in=integrantes)
    return datos_ficha(request, obj, personal=False)


def datos_ficha(request, obj, *, personal):
    start, end = periodo(request)
    salidas = salidas_queryset(indicar_trabajo=personal).exclude(estado="borrador").filter(
        Q(conductor=obj) | Q(auxiliar=obj), fecha__range=(start, end),
    )
    exhibidores = (
        TurnoExhibidor.objects.exclude(estado="borrador")
        .filter(Q(participantes=obj) | Q(seguimientos__sustituto=obj))
        .exclude(seguimientos__in=obj.seguimientoexhibidor_set.filter(ausente=True))
        .distinct()
        .filter(fecha__range=(start, end))
        .select_related("lugar")
        .prefetch_related("participantes", "seguimientos__sustituto")
    )
    asignaciones = (
        obj.asignaciones_reunion.exclude(parte__reunion__estado="borrador")
        .filter(parte__reunion__fecha__range=(start, end))
        .select_related("parte__reunion")
        .order_by("parte__reunion__fecha", "parte__orden")
    )
    apoyos = (
        obj.apoyos_reunion.exclude(reunion__estado="borrador")
        .filter(reunion__fecha__range=(start, end))
        .select_related("reunion")
        .order_by("reunion__fecha")
    )
    datos = {
        "nombre": obj.nombre,
        "telefono": obj.telefono,
        "email": obj.email,
        **({} if personal else {
            "cuenta_vinculada": bool(obj.usuario_id),
            "puede_vincular_cuenta": request.user.is_staff and request.user.has_perm("auth.change_user"),
            **({"gestiona_accesos": True} if request.user.is_staff and request.user.is_superuser else {}),
        }),
        "grupos": GrupoSerializer(
            obj.grupos.filter(
                activo=True, integrante__persona=obj, integrante__activo=True
            )
            .select_related("superintendente", "auxiliar")
            .prefetch_related("integrante_set__persona"),
            many=True,
        ).data,
        "salidas": SalidaSerializer(
            salidas,
            many=True,
            context={"request": request, "usuario": request.user,
                     "campanias": campanias_del_periodo(request.user, start, end)} if personal else {},
        ).data,
        "exhibidores": ExhibidorSerializer(exhibidores, many=True).data,
        "asignaciones": [
            {
                "fecha": a.parte.reunion.fecha,
                "hora": a.parte.reunion.hora,
                "reunion": a.parte.reunion.titulo,
                "estado": a.parte.reunion.estado,
                "parte": a.parte.titulo,
                "rol": a.rol,
            }
            for a in asignaciones
        ],
        "apoyos": [
            {
                "fecha": a.reunion.fecha,
                "hora": a.reunion.hora,
                "reunion": a.reunion.titulo,
                "estado": a.reunion.estado,
                "rol": a.get_funcion_display(),
            }
            for a in apoyos
        ],
        "responsabilidades": ResponsabilidadSerializer(
            obj.responsabilidades.filter(activo=True), many=True
        ).data,
    }
    if personal:
        if not obj.trasladada and not obj.procedencia_id:
            datos["preferencias_avisos"] = preferencias_avisos(obj)
        completar_ficha(obj, datos, {
            "asignaciones": asignaciones, "apoyos": apoyos, "salidas": salidas, "exhibidores": exhibidores,
        })
    return Response(datos)
