"""La preferencia autoriza un canal para un destino concreto de la ficha."""

import re
from uuid import uuid4

from django.core.exceptions import ValidationError
from django.core.validators import validate_email
from django.db.models.expressions import DatabaseDefault
from django.utils.crypto import constant_time_compare, salted_hmac


def _telefono(numero):
    # No concatenar números separados por «/», anotaciones o extensiones.
    if not re.fullmatch(r"\+?[0-9 ().-]+", numero.strip()):
        return ""
    digitos = re.sub(r"[ ().-]", "", numero)
    if re.fullmatch(r"09[0-9]{7}", digitos):
        return "598" + digitos[1:]
    digitos = digitos.removeprefix("+") if digitos.startswith("+") else digitos.removeprefix("00")
    if digitos.startswith("598") and not re.fullmatch(r"5989[0-9]{7}", digitos):
        return ""
    return digitos if re.fullmatch(r"[1-9][0-9]{8,14}", digitos) else ""


def _destino(persona):
    if not persona.activo or persona.trasladada:
        return ""
    if persona.canal_avisos == "whatsapp":
        return _telefono(persona.telefono or "")
    if persona.canal_avisos == "correo":
        correo = persona.email or ""
        # Una única dirección, sin parámetros ni cabeceras de mailto.
        if correo.count("@") != 1 or re.search(r"[,;:%?#\s<>]", correo):
            return ""
        try:
            validate_email(correo)
        except ValidationError:
            return ""
        return correo
    return ""


def _huella(persona, destino):
    return salted_hmac(
        "cartelera.avisos.autorizacion.v1",
        f"{persona.identidad}|{persona.canal_avisos}|{destino}",
        algorithm="sha256",
    ).hexdigest()


def destino_aviso(persona):
    """Comprobar la ficha vigente incluso si se actualizó por fuera de los formularios."""
    destino = _destino(persona)
    if destino and constant_time_compare(persona.autorizacion_avisos, _huella(persona, destino)):
        return destino
    return ""


def preparar_autorizacion(persona):
    if not persona.canal_avisos:
        persona.autorizacion_avisos = ""
        return
    # En altas con autorización la identidad se necesita antes del INSERT.
    # En todas las demás PostgreSQL conserva su generación predeterminada.
    if isinstance(persona.identidad, DatabaseDefault):
        persona.identidad = uuid4()
    if destino_aviso(persona):
        return
    if not persona._state.adding and type(persona).objects.filter(
        pk=persona.pk, canal_avisos=persona.canal_avisos
    ).exists():
        # El selector conservó su valor, pero el contacto o la vigencia cambió.
        # Guardar el nuevo dato nunca implica renovar el permiso para avisarle.
        persona.canal_avisos = persona.autorizacion_avisos = ""
        return
    destino = _destino(persona)
    if not destino:
        if not persona.activo or persona.trasladada:
            mensaje = "Solo se pueden autorizar avisos para una ficha activa."
        elif persona.canal_avisos == "whatsapp":
            mensaje = "Indicá un solo celular uruguayo (09 seguido de 7 dígitos) o un número internacional."
        else:
            mensaje = "Indicá un único correo válido para recibir los avisos."
        raise ValidationError({"canal_avisos": mensaje})
    persona.autorizacion_avisos = _huella(persona, destino)
