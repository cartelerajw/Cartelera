"""Etapa 2: no se definen todavía modelos funcionales."""

from django.core.exceptions import ValidationError
from django.db import models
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

    def __str__(self):
        return f"{self.inicio} — {self.grupo}"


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
