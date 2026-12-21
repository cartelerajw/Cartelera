"""Etapa 2: no se definen todavía modelos funcionales."""

from django.db import models
from config.dominio import ESTADOS
from congregacion.models import Persona


class Reunion(models.Model):
    fecha = models.DateField("fecha")
    hora = models.TimeField("hora")
    tipo = models.CharField(
        "tipo",
        max_length=20,
        choices=[
            ("entre_semana", "Vida y Ministerio"),
            ("publica", "Reunión pública"),
            ("especial", "Reunión especial"),
        ],
    )
    titulo = models.CharField("título", max_length=200)
    notas = models.TextField("notas públicas", blank=True)
    acceso_virtual = models.TextField("acceso virtual (privado)", blank=True)
    usa_imagenes = models.BooleanField("usa imágenes", default=False)
    estado = models.CharField(
        "estado", max_length=15, choices=ESTADOS, default="borrador"
    )

    class Meta:
        ordering = ["fecha", "hora", "pk"]
        verbose_name = "reunión"
        verbose_name_plural = "reuniones"
        permissions = [
            (
                "quitar_componentes_borrador",
                "Puede quitar componentes de reuniones en borrador",
            ),
            ("retirar_programa", "Puede retirar o cancelar un programa explícitamente"),
            (
                "consultar_acceso_virtual",
                "Puede consultar el acceso virtual de reuniones",
            ),
        ]

    def __str__(self):
        return f"{self.fecha} — {self.titulo}"


class RequisitoPuesto(models.Model):
    class Requisito(models.TextChoices):
        CUALQUIERA = "cualquiera", "Cualquier persona activa"
        ANCIANO = "anciano", "Solo ancianos"
        SIERVO = "siervo_ministerial", "Solo siervos ministeriales"
        NOMBRADO = "nombrado", "Ancianos o siervos ministeriales"

    tipo = models.CharField("tipo de reunión", max_length=20, choices=Reunion._meta.get_field("tipo").choices)
    rol = models.CharField("nombre del puesto", max_length=100)
    requisito = models.CharField("quién puede ocuparlo", max_length=20, choices=Requisito.choices)

    class Meta:
        verbose_name = "requisito de puesto"
        verbose_name_plural = "requisitos de puestos"
        constraints = [models.UniqueConstraint(fields=["tipo", "rol"], name="requisito_por_tipo_y_puesto")]

    def clean(self):
        self.rol = self.rol.strip().lower()

    def __str__(self):
        return f"{self.get_tipo_display()} · {self.rol.capitalize()}"


class Parte(models.Model):
    TIPOS = [
        (v, t)
        for v, t in (
            ("sin_clasificar", "Sin clasificar"),
            ("informativa", "Información sin tiempo"),
            ("cancion", "Canción"),
            ("oracion", "Oración"),
            ("introduccion", "Introducción"),
            ("conclusion", "Conclusión"),
            ("expositiva", "Parte expositiva"),
            ("preguntas_respuestas", "Preguntas y respuestas"),
            ("lectura", "Lectura"),
            ("demostracion", "Demostración"),
            ("estudio", "Estudio"),
            ("aviso", "Aviso"),
            ("otra", "Otra actividad"),
        )
    ]
    tipo_actividad = models.CharField(
        "tipo de actividad", max_length=30, choices=TIPOS, default="sin_clasificar"
    )
    duracion_minutos = models.PositiveSmallIntegerField(
        "duración en minutos", null=True, blank=True
    )
    reunion = models.ForeignKey(
        Reunion, on_delete=models.CASCADE, related_name="partes", verbose_name="reunión"
    )
    orden = models.PositiveIntegerField("orden")
    seccion = models.CharField("sección", max_length=150, blank=True)
    titulo = models.CharField("título o referencia", max_length=250, blank=True)
    texto = models.TextField("texto público", blank=True)

    class Meta:
        ordering = ["orden", "pk"]
        verbose_name = "parte del programa"
        verbose_name_plural = "partes del programa"
        constraints = [
            models.CheckConstraint(
                condition=models.Q(duracion_minutos__isnull=True)
                | models.Q(duracion_minutos__gt=0),
                name="parte_duracion_positiva",
            ),
            models.CheckConstraint(
                condition=~models.Q(tipo_actividad="informativa")
                | models.Q(duracion_minutos__isnull=True),
                name="parte_informativa_sin_tiempo",
            ),
            models.UniqueConstraint(
                fields=["reunion", "orden"], name="orden_parte_por_reunion"
            ),
        ]

    def __str__(self):
        return f"{self.orden}. {self.titulo or self.seccion or 'Texto del programa'}"

    def clean(self):
        from django.core.exceptions import ValidationError

        if self.duracion_minutos is not None and self.duracion_minutos <= 0:
            raise ValidationError(
                {"duracion_minutos": "Introduce minutos positivos o deja pendiente."}
            )
        if self.tipo_actividad == "informativa" and self.duracion_minutos is not None:
            raise ValidationError(
                {"duracion_minutos": "La información sin tiempo no lleva duración."}
            )


class Asignacion(models.Model):
    requerido = models.BooleanField(
        "necesario para publicar", null=True, default=None, blank=True
    )
    parte = models.ForeignKey(
        Parte,
        on_delete=models.CASCADE,
        related_name="asignaciones",
        verbose_name="parte",
    )
    rol = models.CharField("función", max_length=100)
    persona = models.ForeignKey(
        Persona,
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="asignaciones_reunion",
        verbose_name="persona",
    )

    class Meta:
        ordering = ["pk"]
        verbose_name = "asignación"
        verbose_name_plural = "asignaciones"
        constraints = [
            models.UniqueConstraint(
                fields=["parte", "rol", "persona"], name="asignacion_reunion_unica"
            )
        ]

    def __str__(self):
        return f"{self.rol}: {self.persona or 'Pendiente'}"

class Apoyo(models.Model):
    reunion = models.ForeignKey(
        Reunion, on_delete=models.CASCADE, related_name="apoyos", verbose_name="reunión"
    )
    funcion = models.CharField(
        "función",
        max_length=25,
        choices=[
            ("video", "Video"),
            ("audio", "Audio"),
            ("microfono_1", "Micrófono 1"),
            ("microfono_2", "Micrófono 2"),
            ("plataforma", "Plataforma"),
            ("entrada", "Acomodador de entrada"),
            ("auditorio", "Acomodador de auditorio"),
        ],
    )
    persona = models.ForeignKey(
        Persona,
        on_delete=models.PROTECT,
        related_name="apoyos_reunion",
        verbose_name="persona",
    )

    def clean(self):
        from congregacion.habilitados import validar_cambio_lista

        validar_cambio_lista(self, f"apoyo.{self.funcion}", "persona", "funcion", "reunion_id")

    class Meta:
        ordering = ["pk"]
        verbose_name = "asignación de apoyo"
        verbose_name_plural = "audio, video y acomodadores"
        constraints = [
            models.UniqueConstraint(
                fields=["reunion", "funcion"], name="apoyo_por_reunion_funcion"
            )
        ]

    def __str__(self):
        return f"{self.get_funcion_display()}: {self.persona}"
