"""Una baja o un cambio de titular invalida definitivamente el código anterior."""

from django.conf import settings
from django.db.models.signals import post_save, pre_delete, pre_save
from django.dispatch import receiver

from .models import CodigoRecuperacion, Persona


@receiver(post_save, sender=settings.AUTH_USER_MODEL)
def baja_cuenta(instance, created, raw, update_fields, using, **kwargs):
    if raw or created or (update_fields is not None and "is_active" not in update_fields):
        return
    if not instance.is_active:
        CodigoRecuperacion.objects.using(using).filter(usuario_id=instance.pk).delete()


def _guarda_vinculo(update_fields):
    return update_fields is None or not update_fields.isdisjoint({"usuario", "usuario_id"})


@receiver(pre_save, sender=Persona)
def recordar_cuenta(instance, raw, update_fields, using, **kwargs):
    if raw or not _guarda_vinculo(update_fields):
        return
    instance._cuenta_previa_recuperacion = None
    if instance.pk is not None:
        instance._cuenta_previa_recuperacion = (
            Persona.objects.using(using).filter(pk=instance.pk).values_list("usuario_id", flat=True).first()
        )


@receiver(post_save, sender=Persona)
def cambio_vinculo(instance, raw, update_fields, using, **kwargs):
    if raw or not _guarda_vinculo(update_fields):
        return
    anterior = instance._cuenta_previa_recuperacion
    actual = instance.usuario_id
    if anterior != actual:
        # También se revoca el código que pudo emitir la cuenta cuando aún no tenía ficha.
        CodigoRecuperacion.objects.using(using).filter(usuario_id__in=[anterior, actual]).delete()


@receiver(pre_delete, sender=Persona)
def baja_ficha(instance, using, **kwargs):
    # Leer el vínculo vigente incluso si se eliminan fichas con campos diferidos.
    ficha = Persona.objects.using(using).filter(pk=instance.pk).values("usuario_id")
    CodigoRecuperacion.objects.using(using).filter(usuario_id__in=ficha).delete()
