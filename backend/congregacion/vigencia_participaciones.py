"""Una tarea que desaparece y vuelve a asignarse requiere otra confirmación."""

from django.db.models import Q
from django.db.models.signals import m2m_changed, post_delete, post_save, pre_save
from django.dispatch import receiver

from predicacion.models import Salida, SeguimientoExhibidor, TurnoExhibidor
from reuniones.models import Apoyo, Asignacion, Reunion
from .models import RespuestaParticipacion


HORARIOS = {
    Reunion: ("fecha", "hora", "tipo"),
    Salida: ("fecha", "hora", "lugar_id", "encuentro", "modalidad"),
    TurnoExhibidor: ("fecha", "inicio", "fin", "lugar_id"),
}


@receiver(pre_save, sender=Reunion)
@receiver(pre_save, sender=Salida)
@receiver(pre_save, sender=TurnoExhibidor)
def recordar_programa(sender, instance, raw, update_fields, **kwargs):
    instance._publicacion_anterior = None
    if raw or instance._state.adding:
        return
    campos = HORARIOS[sender] + (("conductor_id", "auxiliar_id") if sender is Salida else ())
    if update_fields is not None:
        campos = tuple(c for c in campos if c in update_fields or c.removesuffix("_id") in update_fields)
    if campos:
        instance._publicacion_anterior = sender.objects.filter(
            pk=instance.pk, estado="publicado",
        ).values(*campos).first()


@receiver(post_save, sender=Reunion)
@receiver(post_save, sender=Salida)
@receiver(post_save, sender=TurnoExhibidor)
def programa_guardado(sender, instance, created, raw, **kwargs):
    if raw or created:
        return
    anterior = instance._publicacion_anterior or {}
    cambios = {
        c for c, valor in anterior.items()
        if valor != sender._meta.get_field(c).to_python(getattr(instance, c))
    }
    if instance.estado != "publicado" or cambios.intersection(HORARIOS[sender]):
        if sender is Reunion:
            filtro = Q(asignacion__parte__reunion=instance) | Q(apoyo__reunion=instance)
        else:
            filtro = Q(salida=instance) if sender is Salida else Q(exhibidor=instance)
        RespuestaParticipacion.objects.filter(filtro).delete()
    elif sender is Salida and cambios:
        # Cambiar el conductor conserva la respuesta del auxiliar y viceversa.
        RespuestaParticipacion.objects.filter(
            salida=instance, persona_id__in=[anterior[c] for c in cambios],
        ).delete()


@receiver(post_save, sender=Asignacion)
@receiver(post_save, sender=Apoyo)
def puesto_guardado(sender, instance, created, raw, **kwargs):
    if raw or created:
        return
    # El editor vacía temporalmente los puestos para intercambiar personas.
    # Comparar con el titular final, después de guardar el puesto.
    filtro = {"asignacion" if sender is Asignacion else "apoyo": instance}
    RespuestaParticipacion.objects.filter(**filtro).exclude(persona_id=instance.persona_id).delete()


@receiver(pre_save, sender=SeguimientoExhibidor)
def titular_anterior(instance, raw, **kwargs):
    instance._previsto_anterior = instance.persona_id
    if raw or instance._state.adding:
        return
    anterior = SeguimientoExhibidor.objects.filter(pk=instance.pk).values("ausente", "sustituto_id").first()
    if anterior and anterior["ausente"]:
        instance._previsto_anterior = anterior["sustituto_id"]


@receiver(post_save, sender=SeguimientoExhibidor)
def sustitucion(instance, raw, **kwargs):
    # Registrar asistencia o un aviso no reinicia las respuestas.
    previsto = instance.sustituto_id if instance.ausente else instance.persona_id
    anterior = instance._previsto_anterior
    if not raw and anterior and anterior != previsto:
        RespuestaParticipacion.objects.filter(exhibidor_id=instance.turno_id, persona_id=anterior).delete()


@receiver(post_delete, sender=SeguimientoExhibidor)
def fin_sustitucion(instance, **kwargs):
    if instance.sustituto_id:
        RespuestaParticipacion.objects.filter(
            exhibidor_id=instance.turno_id, persona_id=instance.sustituto_id,
        ).delete()


@receiver(m2m_changed, sender=TurnoExhibidor.participantes.through)
def quitar_participantes(instance, action, reverse, pk_set, **kwargs):
    if action not in ("pre_remove", "pre_clear"):
        return
    if reverse:
        filas = RespuestaParticipacion.objects.filter(persona=instance, exhibidor__participantes=instance)
        if pk_set is not None:
            filas = filas.filter(exhibidor_id__in=pk_set)
    else:
        filas = RespuestaParticipacion.objects.filter(exhibidor=instance)
        if pk_set is not None:
            filas = filas.filter(persona_id__in=pk_set)
    filas.delete()
