"""Fichas locales e identificación de traslados entre congregaciones."""
import uuid

from django.conf import settings
from django.contrib.postgres.functions import RandomUUID
from django.core.exceptions import ValidationError
from django.db import models

from .avisos import destino_aviso, preparar_autorizacion


def codigo_nombramiento():
    return "n_" + uuid.uuid4().hex[:18]


class TipoNombramiento(models.Model):
    """Catálogo de la sede. El código permanece estable al cambiar la etiqueta."""
    codigo = models.CharField(max_length=20, default=codigo_nombramiento, unique=True, editable=False)
    nombre = models.CharField("nombre", max_length=80)
    activo = models.BooleanField("disponible para nuevas asignaciones", default=True)

    class Meta:
        ordering = ["nombre", "pk"]
        default_permissions = ()
        verbose_name = "nombramiento"
        constraints = [
            models.UniqueConstraint(models.functions.Lower("nombre"), name="nombre_nombramiento_unico"),
        ]

    def clean(self):
        self.nombre = " ".join(self.nombre.split())
        reservado = {
            "sin nombramiento": "ninguno", "sin completar": "",
            "cualquier persona activa": "cualquiera", "anciano o siervo ministerial": "nombrado",
            "anciano": "anciano", "siervo ministerial": "siervo_ministerial",
        }
        if not self.nombre or reservado.get(self.nombre.casefold(), self.codigo) != self.codigo:
            raise ValidationError({"nombre": "Este nombre está reservado. Elegí otro nombre."})
        if type(self).objects.exclude(pk=self.pk).filter(nombre__iexact=self.nombre).exists():
            raise ValidationError({"nombre": "Ya existe un nombramiento con ese nombre."})

    def __str__(self):
        return self.nombre


class Congregacion(models.Model):
    """Referencia local de procedencia. No habilita una sede ni comparte fichas."""
    identidad = models.UUIDField(unique=True, editable=False, db_default=RandomUUID())
    nombre = models.CharField(max_length=120)

    class Meta:
        ordering = ["nombre", "pk"]
        verbose_name = "congregación"
        verbose_name_plural = "congregaciones"
        default_permissions = ()
        constraints = [
            models.UniqueConstraint(models.functions.Lower("nombre"), name="nombre_congregacion_unico"),
        ]

    def clean(self):
        from config.instancia import actual

        self.nombre = " ".join(self.nombre.split())
        if not self.nombre or self.nombre.casefold() == " ".join(actual().perfil["nombre"].split()).casefold():
            raise ValidationError({"nombre": "Ingresá el nombre de otra congregación. La propia ya está disponible."})
        if type(self).objects.exclude(pk=self.pk).filter(nombre__iexact=self.nombre).exists():
            raise ValidationError({"nombre": "Ya existe una congregación con ese nombre."})

    def __str__(self):
        return self.nombre


class Persona(models.Model):
    class Nombramiento(models.TextChoices):
        SIN_NOMBRAMIENTO = "ninguno", "Sin nombramiento"
        SIERVO = "siervo_ministerial", "Siervo ministerial"
        ANCIANO = "anciano", "Anciano"

    # PostgreSQL genera un UUID distinto incluso para las filas anteriores.
    identidad = models.UUIDField(unique=True, editable=False, db_default=RandomUUID())
    trasladada = models.BooleanField(editable=False, default=False, db_default=False)
    nombre = models.CharField("nombre", max_length=150)
    procedencia = models.ForeignKey(
        Congregacion, verbose_name="congregación", related_name="personas",
        null=True, blank=True, on_delete=models.PROTECT,
    )
    nombramiento = models.CharField("nombramiento", max_length=20, blank=True, db_default="")
    activo = models.BooleanField("activo", default=True)
    telefono = models.CharField("teléfono privado", max_length=50, blank=True)
    email = models.EmailField("correo privado", blank=True)
    canal_avisos = models.CharField(
        "avisos de asignaciones", max_length=8, blank=True, default="", db_default="",
        choices=[("", "Sin avisos"), ("whatsapp", "WhatsApp"), ("correo", "Correo electrónico")],
        help_text="Elegí un medio solo si la persona autorizó recibir avisos por ese canal. "
                  "Si cambia el destino, se quita la autorización. Para retirarla, elegí «Sin avisos».",
    )
    autorizacion_avisos = models.CharField(max_length=64, editable=False, default="", db_default="")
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
        constraints = [
            models.CheckConstraint(
                condition=models.Q(trasladada=False) | models.Q(activo=False, usuario=None),
                name="ficha_trasladada_inactiva",
            ),
        ]

    def clean(self):
        preparar_autorizacion(self)
        if self.procedencia_id and (self.usuario_id or self.trasladada or (self.pk and (
            Integrante.objects.filter(persona=self, activo=True, grupo__activo=True).exists()
            or Grupo.objects.filter(models.Q(superintendente=self) | models.Q(auxiliar=self), activo=True).exists()
        ))):
            raise ValidationError("Esta ficha tiene cuenta, grupo o traslado. Revisá su vinculación antes de cambiar la congregación.")
        if self.trasladada is True and (self.activo or self.usuario_id):
            raise ValidationError("Esta ficha se trasladó. Para reactivarla solicita el traslado de regreso.")
        if (self.nombramiento and self.nombramiento not in self.Nombramiento.values
                and not TipoNombramiento.objects.filter(codigo=self.nombramiento).exists()):
            raise ValidationError({"nombramiento": "El nombramiento no pertenece a esta congregación."})

    def save(self, *args, **kwargs):
        # Un cambio parcial desde Exhibidores o Traslados puede revocar, pero
        # nunca reactivar la preferencia de una versión anterior de la ficha.
        campos = kwargs.get("update_fields")
        if campos is None or "canal_avisos" in campos:
            preparar_autorizacion(self)
            if campos is not None:
                kwargs["update_fields"] = set(campos) | {"autorizacion_avisos"}
        elif ({"telefono", "email", "activo", "trasladada"}.intersection(campos)
              and self.canal_avisos and not destino_aviso(self)):
            self.canal_avisos = self.autorizacion_avisos = ""
            kwargs["update_fields"] = set(campos) | {"canal_avisos", "autorizacion_avisos"}
        return super().save(*args, **kwargs)

    def __str__(self):
        return self.nombre


class CodigoRecuperacion(models.Model):
    """Una credencial de respaldo por cuenta. Nunca se almacena el código visible."""

    usuario = models.OneToOneField(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="+")
    vinculo = models.CharField(max_length=64, editable=False)
    selector = models.CharField(max_length=64, editable=False, db_index=True)
    huella = models.CharField(max_length=64, editable=False)
    intentos = models.PositiveSmallIntegerField(default=0)
    primer_intento = models.DateTimeField(null=True)

    class Meta:
        default_permissions = ()


class RespuestaParticipacion(models.Model):
    """Respuesta vigente de la ficha a una tarea concreta. Sin fila equivale a pendiente."""

    persona = models.ForeignKey(Persona, on_delete=models.CASCADE, related_name="+")
    asignacion = models.ForeignKey("reuniones.Asignacion", null=True, on_delete=models.CASCADE, related_name="+")
    apoyo = models.ForeignKey("reuniones.Apoyo", null=True, on_delete=models.CASCADE, related_name="+")
    salida = models.ForeignKey("predicacion.Salida", null=True, on_delete=models.CASCADE, related_name="+")
    exhibidor = models.ForeignKey("predicacion.TurnoExhibidor", null=True, on_delete=models.CASCADE, related_name="+")
    estado = models.CharField(max_length=10, choices=[("confirmado", "Confirmado"), ("rechazado", "Rechazado")])
    huella = models.CharField(max_length=64)
    actualizada = models.DateTimeField(auto_now=True)

    class Meta:
        default_permissions = ()
        constraints = [
            models.CheckConstraint(
                condition=models.Q(estado__in=["confirmado", "rechazado"]),
                name="participacion_respuesta_valida",
            ),
            models.CheckConstraint(
                condition=(
                    models.Q(asignacion__isnull=False, apoyo=None, salida=None, exhibidor=None)
                    | models.Q(asignacion=None, apoyo__isnull=False, salida=None, exhibidor=None)
                    | models.Q(asignacion=None, apoyo=None, salida__isnull=False, exhibidor=None)
                    | models.Q(asignacion=None, apoyo=None, salida=None, exhibidor__isnull=False)
                ),
                name="participacion_una_tarea",
            ),
            *[
                models.UniqueConstraint(fields=["persona", tarea], name=f"participacion_{tarea}_unica")
                for tarea in ("asignacion", "apoyo", "salida", "exhibidor")
            ],
        ]


class Traslado(models.Model):
    """Registro de decisiones en public. Los ID de cuenta solo valen en su sede."""
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    identidad = models.UUIDField()
    nombre = models.CharField(max_length=150)
    origen = models.CharField(max_length=50)
    destino = models.CharField(max_length=50)
    cuenta_origen = models.PositiveBigIntegerField(null=True)
    solicitado_por = models.PositiveBigIntegerField()
    solicitado = models.DateTimeField(auto_now_add=True)
    resuelto_por = models.PositiveBigIntegerField(null=True)
    resuelto = models.DateTimeField(null=True)
    estado = models.CharField(max_length=12, default="pendiente", choices=[
        ("pendiente", "Pendiente"), ("aceptado", "Aceptado"),
        ("rechazado", "Rechazado"), ("cancelado", "Cancelado"),
    ])

    class Meta:
        default_permissions = ()
        constraints = [
            models.UniqueConstraint(fields=["identidad"], condition=models.Q(estado="pendiente"),
                                    name="un_traslado_pendiente"),
            models.CheckConstraint(condition=~models.Q(origen=models.F("destino")),
                                   name="traslado_entre_sedes"),
        ]


class ListaHabilitados(models.Model):
    ROL_CHOICES = [
        ("predicacion.conductor", "Predicación · Conductor"),
        ("predicacion.auxiliar", "Predicación · Auxiliar"),
    ]
    rol = models.CharField(max_length=230, unique=True)
    personas = models.ManyToManyField(Persona, blank=True)

    class Meta:
        verbose_name = "lista de habilitados"
        verbose_name_plural = "listas de habilitados"

    def __str__(self):
        from .habilitados import admite_lista, etiqueta_rol

        etiqueta = etiqueta_rol(self.rol)
        return etiqueta if admite_lista(self.rol) else f"{etiqueta} (lista inactiva)"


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
        from .habilitados import validar_cambio_lista

        if self.superintendente_id and self.superintendente_id == self.auxiliar_id:
            raise ValidationError({"auxiliar": "El auxiliar debe ser otra persona."})
        if self.activo and any(p and p.procedencia_id for p in (self.superintendente, self.auxiliar)):
            raise ValidationError("Elegí responsables de esta congregación.")
        validar_cambio_lista(self, "grupo.superintendente", "superintendente")
        validar_cambio_lista(self, "grupo.auxiliar", "auxiliar")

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

    def clean(self):
        if self.activo and self.persona_id and self.persona.procedencia_id:
            raise ValidationError("Solo se pueden agregar integrantes de esta congregación.")

    def __str__(self):
        return str(self.persona)


class MarcaAviso(models.Model):
    """Marca manual sin guardar el contacto ni el mensaje. No acredita la entrega."""

    persona = models.ForeignKey(Persona, on_delete=models.CASCADE, related_name="+")
    evento = models.CharField(max_length=20)
    canal = models.CharField(max_length=12)
    huella = models.CharField(max_length=64)
    # Si el programa se mueve o retira hay que identificar la fecha ya comunicada.
    fecha = models.DateField()
    hora = models.TimeField()
    usuario = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")
    marcado = models.DateTimeField(auto_now_add=True)
    anulado = models.DateTimeField(null=True)
    anulado_por = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, related_name="+")

    class Meta:
        abstract = True
        default_permissions = ()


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

    def clean(self):
        from .habilitados import validar_cambio_lista

        validar_cambio_lista(self, f"precursor.{self.tipo}", "persona", "tipo")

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
