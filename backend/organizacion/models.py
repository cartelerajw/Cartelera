"""Etapa 2: no se definen todavía modelos funcionales."""

from django.core.exceptions import ValidationError
from django.db import models
from django.utils import timezone
from config.dominio import ESTADOS
from congregacion.models import Grupo, Persona


class Limpieza(models.Model):
    inicio = models.DateField("inicio de semana")
    fin = models.DateField("fin de semana")
    grupo = models.ForeignKey(Grupo, on_delete=models.PROTECT, verbose_name="grupo")
    notas = models.TextField("notas públicas", blank=True)
    estado = models.CharField(
        "estado", max_length=15, choices=ESTADOS, default="borrador"
    )

    class Meta:
        ordering = ["inicio", "pk"]
        verbose_name = "semana de limpieza"
        verbose_name_plural = "limpieza"
        permissions = [("publicar_limpieza", "Puede publicar y corregir semanas de limpieza")]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(fin__gte=models.F("inicio")),
                name="limpieza_periodo_valido",
            )
        ]

    def clean(self):
        if self.inicio and self.fin and self.fin < self.inicio:
            raise ValidationError(
                {"fin": "La fecha final no puede ser anterior al inicio."}
            )
        anterior = type(self).objects.filter(pk=self.pk).first() if self.pk else None
        periodo_nuevo = anterior is None or (self.inicio, self.fin) != (
            anterior.inicio, anterior.fin
        )
        if self.inicio and self.fin and periodo_nuevo:
            from datetime import timedelta

            if self.inicio.weekday() != 0 or self.fin != self.inicio + timedelta(days=6):
                raise ValidationError({
                    "inicio": "Selecciona un lunes y el domingo de esa misma semana."
                })
            if type(self).objects.exclude(pk=self.pk).filter(
                inicio__lte=self.fin, fin__gte=self.inicio
            ).exists():
                raise ValidationError({
                    "inicio": "Ya existe una asignación que se cruza con esta semana. "
                    "Edita la existente; no crees otra."
                })
        # Las filas históricas conservan su intervalo y grupo, incluso si no
        # responden al formato nuevo. No hay conversión ni limpieza implícita.
        if self.grupo_id and (anterior is None or anterior.grupo_id != self.grupo_id):
            if not Grupo.objects.filter(pk=self.grupo_id, activo=True).exists():
                raise ValidationError({"grupo": "Selecciona un grupo activo."})

    def __str__(self):
        return f"{self.inicio} — {self.grupo}"


class Agasajo(models.Model):
    fecha = models.DateField("domingo", unique=True)
    grupo = models.ForeignKey(Grupo, on_delete=models.PROTECT, verbose_name="grupo")
    estado = models.CharField(max_length=15, choices=ESTADOS, default="borrador")

    class Meta:
        ordering = ["fecha"]
        verbose_name = "agasajo de oradores"
        verbose_name_plural = "agasajos de oradores"
        permissions = [("publicar_agasajo", "Puede publicar y corregir agasajos")]

    def clean(self):
        if self.fecha and self.fecha.weekday() != 6:
            raise ValidationError({"fecha": "Selecciona la fecha del domingo."})

    def __str__(self):
        return f"{self.fecha} — {self.grupo}"


class Anuncio(models.Model):
    titulo = models.CharField("título", max_length=160)
    contenido = models.TextField("texto público", blank=True)
    documento = models.URLField("enlace HTTPS al PDF", blank=True)
    pdf_nombre = models.CharField(max_length=255, blank=True, editable=False)
    pdf_datos = models.BinaryField(null=True, editable=False)
    pdf_revision = models.UUIDField(null=True, editable=False)
    fecha = models.DateField("visible desde", default=timezone.localdate)
    visible_hasta = models.DateField("visible hasta (inclusive)", blank=True, null=True)
    estado = models.CharField(max_length=15, choices=ESTADOS, default="borrador")

    class Meta:
        ordering = ["-fecha", "-pk"]
        verbose_name = "anuncio"
        verbose_name_plural = "anuncios"
        permissions = [("publicar_anuncio", "Puede publicar y corregir anuncios")]

    def clean(self):
        if self.fecha and self.visible_hasta and self.visible_hasta < self.fecha:
            raise ValidationError({"visible_hasta": "Elige una fecha igual o posterior al inicio."})
        if self.documento and not self.documento.lower().startswith("https://"):
            raise ValidationError({"documento": "Usa un enlace HTTPS."})
        if self.estado == "publicado" and not (self.contenido.strip() or self.documento or self.pdf_nombre):
            raise ValidationError("Escribe el anuncio o agrega un PDF antes de publicar.")

    def __str__(self):
        return self.titulo


class Responsabilidad(models.Model):
    titulo = models.CharField("responsabilidad", max_length=200)
    persona = models.ForeignKey(
        Persona,
        on_delete=models.PROTECT,
        related_name="responsabilidades",
        verbose_name="persona",
    )
    activo = models.BooleanField("activa", default=True)
    notas = models.TextField("notas públicas", blank=True)

    class Meta:
        ordering = ["titulo", "persona__nombre"]
        verbose_name = "responsabilidad"
        verbose_name_plural = "responsabilidades"

    def __str__(self):
        return f"{self.titulo} — {self.persona}"
