"""Etapa 2: no se definen todavía modelos funcionales."""

import math
from django.core.exceptions import ValidationError
from django.db import models
from config.dominio import ESTADOS
from congregacion.models import MarcaAviso, Persona
from congregacion.avisos import destino_aviso


def validar_geometria(value):
    if not value:
        return
    if not isinstance(value, dict) or value.get("type") not in (
        "Polygon",
        "MultiPolygon",
    ):
        raise ValidationError("Utiliza una geometría GeoJSON Polygon o MultiPolygon.")
    polygons = (
        [value.get("coordinates")]
        if value["type"] == "Polygon"
        else value.get("coordinates")
    )
    if not isinstance(polygons, list) or not polygons:
        raise ValidationError("La geometría debe contener polígonos.")
    count = 0
    for polygon in polygons:
        if not isinstance(polygon, list) or not polygon:
            raise ValidationError("Cada polígono debe contener anillos.")
        for ring in polygon:
            if not isinstance(ring, list) or len(ring) < 4 or ring[0] != ring[-1]:
                raise ValidationError(
                    "Los anillos deben estar cerrados y tener al menos cuatro puntos."
                )
            for point in ring:
                count += 1
                if (
                    not isinstance(point, list)
                    or len(point) != 2
                    or any(
                        isinstance(n, bool)
                        or not isinstance(n, (int, float))
                        or not math.isfinite(n)
                        for n in point
                    )
                    or not -180 <= point[0] <= 180
                    or not -90 <= point[1] <= 90
                ):
                    raise ValidationError(
                        "Coordenadas inválidas: utiliza longitud, latitud."
                    )
    if count > 10000:
        raise ValidationError(
            "La geometría supera los 10.000 puntos permitidos por territorio."
        )


class Lugar(models.Model):
    class Uso(models.TextChoices):
        PREDICACION = "predicacion", "Predicación"
        EXHIBIDORES = "exhibidores", "Exhibidores"
        AMBOS = "ambos", "Ambas actividades"
        PENDIENTE = "pendiente", "Por clasificar"

    nombre = models.CharField(
        "nombre público",
        max_length=150,
        help_text="Nombre del punto de encuentro o de exhibidores.",
    )
    uso = models.CharField("uso", max_length=16, choices=Uso.choices, default=Uso.AMBOS)
    direccion = models.CharField(
        "dirección del punto de encuentro (pública)", max_length=250, blank=True
    )
    enlace = models.URLField("enlace privado", max_length=1000, blank=True)
    activo = models.BooleanField("activo", default=True)

    class Meta:
        ordering = ["nombre", "pk"]
        verbose_name = "lugar"
        verbose_name_plural = "lugares"
        permissions = [
            ("view_lugar_predicacion", "Puede ver lugares de Predicación"),
            ("add_lugar_predicacion", "Puede crear lugares de Predicación"),
            ("change_lugar_predicacion", "Puede editar lugares de Predicación"),
            ("delete_lugar_predicacion", "Puede eliminar lugares de Predicación"),
            ("view_lugar_exhibidores", "Puede ver lugares de Exhibidores"),
            ("add_lugar_exhibidores", "Puede crear lugares de Exhibidores"),
            ("change_lugar_exhibidores", "Puede editar lugares de Exhibidores"),
            ("delete_lugar_exhibidores", "Puede eliminar lugares de Exhibidores"),
        ]

    @classmethod
    def _usos_compatibles(cls, uso):
        if uso in (cls.Uso.PREDICACION, cls.Uso.EXHIBIDORES):
            return (uso, cls.Uso.AMBOS)
        if uso == cls.Uso.AMBOS:
            return (cls.Uso.AMBOS,)
        return ()

    @classmethod
    def disponibles(cls, uso, actual_id=None):
        criterio = models.Q(activo=True, uso__in=cls._usos_compatibles(uso))
        if actual_id is not None:
            # Editar una actividad histórica no obliga a reemplazar su lugar.
            criterio |= models.Q(pk=actual_id)
        return cls.objects.filter(criterio)

    def admite(self, uso):
        return self.activo and self.uso in self._usos_compatibles(uso)

    def clean(self):
        if self.uso == self.Uso.PENDIENTE and (
            self._state.adding or not type(self).objects.filter(pk=self.pk, uso=self.Uso.PENDIENTE).exists()
        ):
            raise ValidationError({"uso": "Elegí en qué actividades se podrá usar este lugar."})

    def __str__(self):
        return self.nombre


class Territorio(models.Model):
    codigo = models.CharField("código", max_length=30, unique=True)
    definido_por_manzanas = models.BooleanField(default=False, editable=False)
    delimitado_por_ejes = models.BooleanField(default=False, editable=False)
    geometria = models.JSONField(
        "geometría GeoJSON", default=dict, blank=True, validators=[validar_geometria]
    )
    color = models.CharField("color", max_length=7, default="#163f5c")
    enlace_telefonos = models.URLField(
        "documento de teléfonos (privado)", max_length=1000, blank=True
    )
    enlace_casa = models.URLField(
        "documento de casa en casa (privado)", max_length=1000, blank=True
    )
    activo = models.BooleanField("activo", default=True)

    class Meta:
        ordering = ["codigo"]
        verbose_name = "territorio"
        verbose_name_plural = "territorios"
        permissions = [
            (
                "consultar_informacion_privada",
                "Puede consultar direcciones y documentación privada de predicación",
            )
        ]

    def clean(self):
        import re

        if not re.fullmatch(r"#[0-9a-fA-F]{6}", self.color):
            raise ValidationError(
                {"color": "Utiliza un color hexadecimal como #163f5c."}
            )

    def __str__(self):
        return self.codigo


class ContornoManzana(models.Model):
    codigo = models.CharField("identificador cartográfico", max_length=40, unique=True)
    geometria = models.JSONField("contorno", validators=[validar_geometria])
    limite_vial = models.JSONField(
        "límite al eje de calle", null=True, blank=True, validators=[validar_geometria]
    )

    def __str__(self):
        return self.codigo


class Manzana(models.Model):
    activa = models.BooleanField(default=True, editable=False)
    territorio = models.ForeignKey(
        Territorio,
        on_delete=models.PROTECT,
        related_name="manzanas",
        verbose_name="territorio",
    )
    etiqueta = models.CharField("etiqueta", max_length=50)
    longitud = models.FloatField("longitud", null=True, blank=True)
    latitud = models.FloatField("latitud", null=True, blank=True)
    contorno = models.ForeignKey(
        ContornoManzana, null=True, blank=True, on_delete=models.PROTECT,
        editable=False, related_name="puntos",
    )

    class Meta:
        ordering = ["territorio__codigo", "etiqueta"]
        verbose_name = "punto de manzana"
        verbose_name_plural = "puntos de manzanas"
        constraints = [
            models.UniqueConstraint(
                fields=["territorio", "etiqueta"], name="manzana_por_territorio"
            )
        ]

    def clean(self):
        if self.territorio_id and not self.contorno_id and self.territorio.definido_por_manzanas:
            raise ValidationError({"territorio": "Este territorio usa contornos cartográficos. Vincula la manzana antes de incorporarla."})
        if self.pk and self.contorno_id and not Manzana.objects.filter(
            pk=self.pk, territorio_id=self.territorio_id
        ).exists():
            raise ValidationError({"territorio": "Usa Trasladar manzana para recalcular sus límites."})
        if (self.longitud is None) != (self.latitud is None):
            raise ValidationError("Completa ambas coordenadas o deja ambas vacías.")
        if self.longitud is not None and (
            not math.isfinite(self.longitud) or not -180 <= self.longitud <= 180
        ):
            raise ValidationError({"longitud": "Longitud inválida."})
        if self.latitud is not None and (
            not math.isfinite(self.latitud) or not -90 <= self.latitud <= 90
        ):
            raise ValidationError({"latitud": "Latitud inválida."})

    def __str__(self):
        return f"{self.territorio} — {self.etiqueta}"


class Salida(models.Model):
    fecha = models.DateField("fecha")
    hora = models.TimeField("hora")
    modalidad = models.CharField(
        "modalidad",
        max_length=15,
        choices=[
            ("presencial", "Presencial"),
            ("telefonica", "Telefónica"),
        ],
        default="presencial",
    )
    lugar = models.ForeignKey(
        Lugar, null=True, blank=True, on_delete=models.PROTECT, verbose_name="lugar"
    )
    encuentro = models.CharField(
        "encuentro escrito (público)",
        max_length=250,
        blank=True,
        help_text="Escribe una esquina, un hogar o un sitio de interés cuando no uses un lugar guardado.",
    )
    conductor = models.ForeignKey(
        Persona,
        on_delete=models.PROTECT,
        related_name="salidas_conducidas",
        null=True,
        blank=True,
        verbose_name="conductor",
    )
    auxiliar = models.ForeignKey(
        Persona,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="salidas_auxiliadas",
        verbose_name="auxiliar",
    )
    territorios = models.ManyToManyField(
        Territorio, blank=True, verbose_name="territorios"
    )
    notas = models.TextField(
        "notas públicas",
        blank=True,
        help_text="No incluir teléfonos, direcciones ni claves.",
    )
    notas_privadas = models.TextField("notas privadas", blank=True)
    telefono_conductor = models.CharField(
        "teléfono conductor (privado)", max_length=50, blank=True
    )
    telefono_auxiliar = models.CharField(
        "teléfono auxiliar (privado)", max_length=50, blank=True
    )
    acceso_virtual = models.TextField("acceso virtual (privado)", blank=True)
    estado = models.CharField(
        "estado", max_length=15, choices=ESTADOS, default="borrador"
    )

    class Meta:
        ordering = ["fecha", "hora", "pk"]
        verbose_name = "salida"
        verbose_name_plural = "salidas y borradores para conductores"
        permissions = [
            ("publicar_salida", "Puede publicar y corregir salidas"),
            ("quitar_salidas_borrador", "Puede quitar salidas en borrador"),
            ("retirar_salidas", "Puede retirar o cancelar salidas explícitamente"),
            ("avisar_salidas", "Puede avisar asignaciones de predicación y consultar el contacto autorizado"),
        ]

    def clean(self):
        self.encuentro = (self.encuentro or "").strip()
        if self.lugar_id and self.encuentro:
            raise ValidationError({"encuentro": "Escribe el encuentro o elige un lugar guardado."})
        if self.estado == "publicado" and not self.conductor_id:
            raise ValidationError(
                {"conductor": "Selecciona un conductor antes de publicar."}
            )
        if self.conductor_id and self.conductor_id == self.auxiliar_id:
            raise ValidationError({"auxiliar": "El auxiliar debe ser otra persona."})
        if (
            self.estado != "borrador"
            and self.modalidad == "presencial"
            and not self.lugar_id
            and not self.encuentro
        ):
            raise ValidationError({"encuentro": "Indica el punto de encuentro presencial."})

    @property
    def nombre_encuentro(self):
        return (self.encuentro if self.modalidad == "presencial" else "") or (
            str(self.lugar) if self.lugar_id else None
        )

    def __str__(self):
        return f"{self.fecha} {self.hora:%H:%M} — {self.get_modalidad_display()}"


class AvisoSalida(MarcaAviso):
    salida = models.ForeignKey(Salida, on_delete=models.CASCADE, related_name="avisos")

    @classmethod
    def hay_retiros_pendientes(cls, salidas):
        # Consultar la última marca vigente por salida y ficha, igual que en la revisión.
        ultimas = cls.objects.filter(salida_id__in=salidas, anulado__isnull=True).select_related(
            "persona"
        ).order_by("salida_id", "persona_id", "-pk").distinct("salida_id", "persona_id")
        return any(m.evento in ("asignacion", "cambio") and destino_aviso(m.persona) for m in ultimas)

    class Meta(MarcaAviso.Meta):
        indexes = [models.Index(fields=["salida", "persona", "-id"], name="avisos_salida_persona")]


class TurnoExhibidor(models.Model):
    especial = models.CharField("evento especial", max_length=120, blank=True, db_default="")
    cupo = models.PositiveSmallIntegerField("personas previstas", default=2, db_default=2)
    lluvia = models.BooleanField("aviso de lluvia", default=False, db_default=False)
    fecha = models.DateField("fecha")
    inicio = models.TimeField("inicio")
    fin = models.TimeField("fin")
    lugar = models.ForeignKey(Lugar, on_delete=models.PROTECT, verbose_name="lugar")
    participantes = models.ManyToManyField(
        Persona,
        blank=True,
        verbose_name="participantes",
        related_name="turnos_exhibidor",
    )
    notas = models.TextField("notas públicas", blank=True)
    estado = models.CharField(
        "estado", max_length=15, choices=ESTADOS, default="borrador"
    )

    class Meta:
        ordering = ["fecha", "inicio", "pk"]
        verbose_name = "turno de exhibidor"
        verbose_name_plural = "arreglos de exhibidores"
        permissions = [
            ("publicar_turnoexhibidor", "Puede publicar y corregir turnos de exhibidores"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(fin__gt=models.F("inicio")),
                name="exhibidor_fin_despues_inicio",
            )
        ]

    def clean(self):
        if self.cupo is not None and self.cupo < 1:
            raise ValidationError({"cupo": "Indicá al menos una persona por punto."})
        if self.inicio and self.fin and self.fin <= self.inicio:
            raise ValidationError(
                {
                    "fin": "La hora final debe ser posterior al inicio, dentro del mismo día."
                }
            )

    def __str__(self):
        return f"{self.fecha} {self.inicio:%H:%M} — {self.lugar}"


    def previstos(self):
        cambios = {p.persona_id: p for p in self.seguimientos.all()}
        for persona in self.participantes.all():
            cambio = cambios.get(persona.pk)
            if not cambio or not cambio.ausente:
                yield persona
            elif cambio.sustituto_id:
                yield cambio.sustituto


class SeguimientoExhibidor(models.Model):
    """La persona titular se conserva aunque para esta fecha vaya otra."""
    turno = models.ForeignKey(TurnoExhibidor, on_delete=models.CASCADE, related_name="seguimientos")
    persona = models.ForeignKey(Persona, on_delete=models.PROTECT)
    ausente = models.BooleanField(default=False)
    sustituto = models.ForeignKey(Persona, on_delete=models.PROTECT, null=True, related_name="+")
    asistencia = models.BooleanField(null=True)
    avisado = models.BooleanField(default=False)
    avisado_lluvia = models.BooleanField(default=False)

    class Meta:
        default_permissions = ()
        constraints = [
            models.UniqueConstraint(fields=["turno", "persona"], name="seguimiento_exhibidor_unico"),
        ]


class ContactoExhibidor(models.Model):
    persona = models.OneToOneField(Persona, on_delete=models.CASCADE, related_name="contacto_exhibidor")
    avisar_a = models.ForeignKey(Persona, on_delete=models.SET_NULL, null=True, related_name="+")
    trato = models.CharField(max_length=10, blank=True)
    congregacion = models.CharField(max_length=120, blank=True)
    nota = models.CharField(max_length=500, blank=True)

    class Meta:
        default_permissions = ()


class TrabajoTerritorial(models.Model):
    salida = models.ForeignKey(
        Salida, null=True, blank=True, editable=False, on_delete=models.PROTECT,
        related_name="trabajos",
    )
    # Asociación histórica. Las campañas actuales se determinan por fecha.
    campania = models.ForeignKey(
        "Campania",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="trabajos",
        verbose_name="campaña",
    )
    territorio = models.ForeignKey(
        Territorio,
        on_delete=models.PROTECT,
        related_name="trabajos",
        verbose_name="territorio",
    )
    fecha = models.DateField("fecha de trabajo conocida")
    terminado = models.BooleanField("terminado", default=False)
    manzanas = models.ManyToManyField(
        Manzana, blank=True, verbose_name="manzanas hechas"
    )
    notas = models.TextField("notas privadas", blank=True)

    class Meta:
        ordering = ["-fecha", "-pk"]
        verbose_name = "registro de trabajo territorial"
        verbose_name_plural = "trabajo territorial"
        constraints = [
            models.UniqueConstraint(fields=["salida", "territorio"], name="trabajo_unico_por_salida_territorio")
        ]

    def __str__(self):
        return f"{self.territorio} — {self.fecha}"


class RestriccionVisita(models.Model):
    territorio = models.ForeignKey(
        Territorio,
        on_delete=models.PROTECT,
        related_name="restricciones",
        verbose_name="territorio",
    )
    direccion = models.CharField("dirección privada", max_length=250)
    notas = models.TextField("notas privadas", blank=True)
    activo = models.BooleanField("activa", default=True)

    class Meta:
        verbose_name = "restricción de visita"
        verbose_name_plural = "direcciones «No llegar»"

    def __str__(self):
        return f"{self.territorio} — {self.direccion}"


class TelefonoManzana(models.Model):
    manzana = models.ForeignKey(
        Manzana, on_delete=models.PROTECT, related_name="telefonos"
    )
    numero = models.CharField("número", max_length=50)
    observaciones = models.TextField("observaciones privadas", blank=True)
    activo = models.BooleanField(default=True)

    class Meta:
        verbose_name = "teléfono de manzana"
        verbose_name_plural = "teléfonos de manzanas"

    def __str__(self):
        # El historial Admin no debe registrar números ni observaciones.
        return f"Contacto {self.pk or 'nuevo'} de manzana {self.manzana_id}"


class Campania(models.Model):
    nombre = models.CharField(max_length=150, blank=True)
    inicio = models.DateField()
    fin = models.DateField()
    # Se conserva la selección antigua, sin usarla para calcular la cobertura.
    territorios = models.ManyToManyField(
        Territorio, blank=True, related_name="campanias"
    )
    activo = models.BooleanField(default=True)

    class Meta:
        verbose_name = "campaña"
        verbose_name_plural = "campañas"
        ordering = ["-inicio", "nombre", "pk"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(fin__gte=models.F("inicio")),
                name="campania_periodo_valido",
            )
        ]

    def clean(self):
        if self.inicio and self.fin and self.fin < self.inicio:
            raise ValidationError(
                {"fin": "La fecha final no puede ser anterior al inicio."}
            )

    def __str__(self):
        return self.nombre or f"Campaña del {self.inicio:%d/%m/%Y} al {self.fin:%d/%m/%Y}"
