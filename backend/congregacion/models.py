"""Etapa 2: no se definen todavía modelos funcionales."""

from django.conf import settings
from django.core.exceptions import ValidationError
from django.db import models


class Persona(models.Model):
    nombre = models.CharField("nombre", max_length=150)
    activo = models.BooleanField("activo", default=True)
    telefono = models.CharField("teléfono privado", max_length=50, blank=True)
    email = models.EmailField("correo privado", blank=True)
    usuario = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        verbose_name="cuenta para su ficha",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
    )

    class Meta:
        ordering = ["nombre", "pk"]
        verbose_name = "persona"
        verbose_name_plural = "personas"

    def __str__(self):
        return self.nombre


class Grupo(models.Model):
    nombre = models.CharField("nombre", max_length=100, unique=True)
    superintendente = models.ForeignKey(
        Persona,
        verbose_name="superintendente",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="grupos_supervisados",
    )
    auxiliar = models.ForeignKey(
        Persona,
        verbose_name="auxiliar",
        null=True,
        blank=True,
        on_delete=models.PROTECT,
        related_name="grupos_auxiliados",
    )
    activo = models.BooleanField("activo", default=True)
    integrantes = models.ManyToManyField(
        Persona, through="Integrante", related_name="grupos", verbose_name="integrantes"
    )

    class Meta:
        ordering = ["nombre"]
        verbose_name = "grupo"
        verbose_name_plural = "grupos"

    def clean(self):
        if self.superintendente_id and self.superintendente_id == self.auxiliar_id:
            raise ValidationError({"auxiliar": "El auxiliar debe ser otra persona."})

    def __str__(self):
        return self.nombre


class Integrante(models.Model):
    grupo = models.ForeignKey(Grupo, on_delete=models.PROTECT, verbose_name="grupo")
    persona = models.ForeignKey(
        Persona, on_delete=models.PROTECT, verbose_name="persona"
    )
    activo = models.BooleanField("pertenencia activa", default=True)

    class Meta:
        verbose_name = "integrante"
        verbose_name_plural = "integrantes"
        constraints = [
            models.UniqueConstraint(
                fields=["grupo", "persona"], name="integrante_unico"
            )
        ]

    def __str__(self):
        return str(self.persona)


class Precursor(models.Model):
    persona = models.ForeignKey(
        Persona, on_delete=models.PROTECT, verbose_name="persona"
    )
    tipo = models.CharField(
        "tipo",
        max_length=20,
        choices=[("regular", "Regular"), ("auxiliar", "Auxiliar")],
        default="regular",
    )
    fecha_referencia = models.DateField("fecha de referencia")
    activo = models.BooleanField("activo", default=True)

    class Meta:
        ordering = ["persona__nombre"]
        verbose_name = "precursor"
        verbose_name_plural = "precursores"
        constraints = [
            models.UniqueConstraint(
                fields=["persona", "tipo", "fecha_referencia"],
                name="precursor_referencia_unica",
            )
        ]

    def __str__(self):
        return f"{self.persona} — {self.get_tipo_display()}"
