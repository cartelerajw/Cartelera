"""Campos públicos explícitos; Zoom de Pública autorizado, contactos restringidos."""

from rest_framework import serializers
from django.utils import timezone
from congregacion.models import Grupo, Precursor
from organizacion.models import Agasajo, Anuncio, Limpieza, Responsabilidad
from predicacion.models import Manzana, Salida, Territorio, TurnoExhibidor
from predicacion.trabajo import puede_informar, nombres_campanias
from reuniones.models import Apoyo, Asignacion, Parte, Reunion
from reuniones.horarios import calcular


class SalidaSerializer(serializers.ModelSerializer):
    direccion = serializers.SerializerMethodField()

    def to_representation(self, obj):
        datos = super().to_representation(obj)
        if obj.estado == "borrador" and getattr(obj, "con_avisos", False):
            datos["retiro_con_avisos"] = True
        if puede_informar(self.context.get("usuario"), obj) and datos["territorios"]:
            datos["puede_informar"] = True
            datos["trabajo_registrado"] = obj.trabajo_registrado
        campanias = self.context.get("campanias")
        if campanias and obj.estado == "publicado":
            datos["campanias"] = nombres_campanias(campanias, obj.fecha)
        return datos

    def get_direccion(self, obj):
        return (
            obj.lugar.direccion
            if obj.modalidad == "presencial" and obj.lugar
            else ""
        )
    telefonos_disponibles = serializers.SerializerMethodField()

    def get_telefonos_disponibles(self, obj):
        request = self.context.get("request")
        return bool(
            request
            and obj.conductor_id
            and obj.conductor.usuario_id == request.user.pk
            and obj.conductor.activo
            and obj.modalidad == "telefonica"
            and obj.estado == "publicado"
            and obj.fecha == timezone.localdate()
        )

    conductor = serializers.StringRelatedField()
    auxiliar = serializers.StringRelatedField()
    lugar = serializers.CharField(source="nombre_encuentro", read_only=True, allow_null=True)
    territorios = serializers.SlugRelatedField(
        many=True, read_only=True, slug_field="codigo"
    )

    class Meta:
        model = Salida
        fields = [
            "id",
            "fecha",
            "hora",
            "modalidad",
            "telefonos_disponibles",
            "lugar",
            "direccion",
            "conductor",
            "auxiliar",
            "territorios",
            "notas",
            "estado",
        ]


class ExhibidorSerializer(serializers.ModelSerializer):
    direccion = serializers.CharField(source="lugar.direccion", read_only=True)
    lugar = serializers.StringRelatedField()
    participantes = serializers.SerializerMethodField()
    lugar_id = serializers.IntegerField(read_only=True)

    def get_participantes(self, turno):
        return [str(p) for p in turno.previstos()]

    class Meta:
        model = TurnoExhibidor
        fields = [
            "id",
            "fecha",
            "inicio",
            "fin",
            "lugar",
            "lugar_id",
            "especial",
            "cupo",
            "lluvia",
            "direccion",
            "participantes",
            "notas",
            "estado",
        ]


class AsignacionSerializer(serializers.ModelSerializer):
    persona = serializers.SerializerMethodField()

    def get_persona(self, obj):
        return str(obj.persona) if obj.persona_id else obj.orador_externo

    class Meta:
        model = Asignacion
        fields = ["rol", "persona"]


class ParteSerializer(serializers.ModelSerializer):
    asignaciones = serializers.SerializerMethodField()

    def get_asignaciones(self, obj):
        return AsignacionSerializer(
            [a for a in obj.asignaciones.all() if a.persona_id or a.orador_externo], many=True
        ).data

    class Meta:
        model = Parte
        fields = [
            "id",
            "orden",
            "seccion",
            "tipo_actividad",
            "titulo",
            "texto",
            "duracion_minutos",
            "asignaciones",
        ]


class ApoyoSerializer(serializers.ModelSerializer):
    persona = serializers.StringRelatedField()
    funcion = serializers.CharField(source="get_funcion_display")

    class Meta:
        model = Apoyo
        fields = ["funcion", "persona"]


class ReunionSerializer(serializers.ModelSerializer):
    zoom_publico = serializers.SerializerMethodField()

    def get_zoom_publico(self, obj):
        from reuniones.zoom import zoom_publico
        return zoom_publico(obj.acceso_virtual) if obj.tipo == "publica" else None

    partes = serializers.SerializerMethodField()
    fin_previsto = serializers.SerializerMethodField()

    def get_partes(self, obj):
        partes = ParteSerializer(obj.partes.all(), many=True).data
        inicios, _ = calcular(obj.fecha, obj.hora, partes)
        return [{**p, "hora_prevista": h} for p, h in zip(partes, inicios)]

    def get_fin_previsto(self, obj):
        _, fin = calcular(
            obj.fecha,
            obj.hora,
            [
                {
                    "tipo_actividad": p.tipo_actividad,
                    "duracion_minutos": p.duracion_minutos,
                }
                for p in obj.partes.all()
            ],
        )
        return fin

    apoyos = ApoyoSerializer(many=True)

    class Meta:
        model = Reunion
        fields = [
            "id",
            "fecha",
            "hora",
            "tipo",
            "titulo",
            "notas",
            "usa_imagenes",
            "fin_previsto",
            "estado",
            "partes",
            "apoyos",
            "zoom_publico",
        ]


class GrupoSerializer(serializers.ModelSerializer):
    """Grupo actual en Grupos y Mi ficha. Se conservan los vínculos históricos."""

    superintendente = serializers.SerializerMethodField()
    auxiliar = serializers.SerializerMethodField()
    integrantes = serializers.SerializerMethodField()

    def get_superintendente(self, obj):
        persona = obj.superintendente
        return str(persona) if persona and persona.activo else None

    def get_auxiliar(self, obj):
        persona = obj.auxiliar
        return str(persona) if persona and persona.activo else None

    def get_integrantes(self, obj):
        return [str(m.persona) for m in obj.integrante_set.all() if m.activo and m.persona.activo]

    class Meta:
        model = Grupo
        fields = ["id", "nombre", "superintendente", "auxiliar", "integrantes"]


class LimpiezaSerializer(serializers.ModelSerializer):
    grupo = serializers.StringRelatedField()
    superintendente = serializers.StringRelatedField(source="grupo.superintendente")
    auxiliar = serializers.StringRelatedField(source="grupo.auxiliar")

    class Meta:
        model = Limpieza
        fields = ["id", "inicio", "fin", "grupo", "superintendente", "auxiliar", "notas", "estado"]


class AnuncioSerializer(serializers.ModelSerializer):
    archivo_pdf = serializers.SerializerMethodField()

    def get_archivo_pdf(self, obj):
        return f"/api/anuncios/{obj.pk}/pdf/" if obj.pdf_nombre else ""

    class Meta:
        model = Anuncio
        fields = ["id", "titulo", "contenido", "documento", "fecha", "archivo_pdf"]


class AgasajoSerializer(LimpiezaSerializer):
    class Meta:
        model = Agasajo
        fields = ["id", "fecha", "grupo", "superintendente", "auxiliar", "estado"]


class PrecursorSerializer(serializers.ModelSerializer):
    persona = serializers.StringRelatedField()
    tipo = serializers.CharField(source="get_tipo_display")

    class Meta:
        model = Precursor
        fields = ["id", "persona", "tipo", "fecha_referencia"]


class ResponsabilidadSerializer(serializers.ModelSerializer):
    persona = serializers.StringRelatedField()

    class Meta:
        model = Responsabilidad
        fields = ["id", "titulo", "persona", "notas"]


class ManzanaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Manzana
        fields = ["etiqueta", "longitud", "latitud"]


class TerritorioSerializer(serializers.ModelSerializer):
    manzanas = ManzanaSerializer(many=True)

    class Meta:
        model = Territorio
        fields = ["id", "codigo", "geometria", "color", "manzanas"]
