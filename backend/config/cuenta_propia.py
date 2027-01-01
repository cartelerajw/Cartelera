"""Contraseña y recuperación de una cuenta creada por Administración."""

from datetime import timedelta
import json
import re
import secrets

from django import forms
from django.contrib.auth import get_user_model, update_session_auth_hash
from django.contrib.auth.decorators import login_required
from django.contrib.auth.forms import PasswordChangeForm, SetPasswordForm, UsernameField
from django.contrib.auth.hashers import check_password
from django.core.cache import cache
from django.core.validators import MaxLengthValidator
from django.db import transaction
from django.shortcuts import redirect, render
from django.utils import timezone
from django.utils.crypto import constant_time_compare, salted_hmac
from django.views.decorators.cache import never_cache
from django.views.decorators.debug import sensitive_post_parameters, sensitive_variables
from django.views.decorators.http import require_http_methods, require_safe

from congregacion.models import CodigoRecuperacion
from .instancia import actual
from .panel import bloquear_edicion


User = get_user_model()
INVALIDO = "El usuario o el código no son válidos. Revisá los datos o pedile ayuda al administrador."
ESPERAR = "Hubo varios intentos. Esperá unos minutos antes de volver a probar."
VENTANA = timedelta(minutes=15)
MAX_INTENTOS = 5


class ClaveActual(forms.Form):
    old_password = forms.CharField(
        label="Contraseña actual", strip=False,
        widget=forms.PasswordInput(attrs={"autocomplete": "current-password"}),
    )


class Cambio(PasswordChangeForm):
    @sensitive_variables()
    def clean_old_password(self):
        # Comprobar sin actualizar de forma implícita el hash de la cuenta.
        clave = self.cleaned_data["old_password"]
        if not check_password(clave, self.user.password):
            raise forms.ValidationError("La contraseña actual no es correcta.")
        return clave

    @sensitive_variables()
    def clean(self):
        datos = super().clean()
        if datos.get("old_password") and datos["old_password"] == datos.get("new_password1"):
            self.add_error("new_password1", "Elegí una contraseña diferente de la actual.")
        return datos


class Recuperacion(SetPasswordForm):
    username = UsernameField(label="Usuario", max_length=150, widget=forms.TextInput(attrs={
        "autocomplete": "username", "autocapitalize": "none", "spellcheck": "false",
    }))
    codigo = forms.CharField(
        label="Código de recuperación", max_length=64,
        widget=forms.PasswordInput(attrs={
            "autocomplete": "one-time-code", "autocapitalize": "none", "spellcheck": "false",
        }),
    )
    field_order = ["username", "codigo", "new_password1", "new_password2"]

    @sensitive_variables()
    def clean(self):
        datos = super().clean()
        if self.user and datos.get("new_password2") and check_password(datos["new_password2"], self.user.password):
            self.add_error("new_password1", "Elegí una contraseña diferente de la actual.")
        return datos


def _formulario(clase, usuario, datos):
    form = clase(usuario, datos)
    if "old_password" in form.fields:
        form.fields["old_password"].label = "Contraseña actual"
        form.fields["old_password"].widget.attrs.pop("autofocus", None)
    for campo, etiqueta in [("new_password1", "Nueva contraseña"), ("new_password2", "Repetí la nueva contraseña")]:
        form.fields[campo].label = etiqueta
        form.fields[campo].max_length = 256
        form.fields[campo].widget.attrs["maxlength"] = 256
        form.fields[campo].validators.append(MaxLengthValidator(256))
    form.fields["new_password1"].help_text = "Usá entre 8 y 256 caracteres. Evitá datos personales y claves comunes."
    form.fields["new_password2"].help_text = ""
    return form


@sensitive_variables()
def _firma(uso, *datos):
    sede = actual()
    return salted_hmac(
        "cartelera.recuperacion." + uso,
        json.dumps([sede.esquema, sede.prueba, *datos]), algorithm="sha256",
    ).hexdigest()


def _vinculo(usuario):
    # También invalida el código si Administración restablece la contraseña.
    return _firma("cuenta", usuario.pk, usuario.username, usuario.password, usuario.date_joined.isoformat())


@sensitive_variables()
def _emitir(usuario):
    codigo = secrets.token_hex(16).upper()
    vinculo = _vinculo(usuario)
    CodigoRecuperacion.objects.update_or_create(usuario=usuario, defaults={
        "vinculo": vinculo, "selector": _firma("selector", usuario.username, codigo[:8]),
        "huella": _firma("codigo", vinculo, codigo), "intentos": 0, "primer_intento": None,
    })
    return "-".join(codigo[i:i + 4] for i in range(0, len(codigo), 4))


@sensitive_variables()
def _pagina(request, modo, **contexto):
    respuesta = render(request, "registration/clave.html", {"modo": modo, **contexto})
    # El navegador debe conservar el origen en los POST locales para la comprobación CSRF.
    respuesta["Referrer-Policy"] = "same-origin"
    respuesta["X-Robots-Tag"] = "noindex, nofollow"
    return respuesta


def _limite(request, uso):
    # Límite adicional de corta duración por origen. El del código es persistente.
    clave = _firma("limite", uso, request.META.get("REMOTE_ADDR", ""))
    if cache.add(clave, 1, timeout=60):
        return False
    try:
        return cache.incr(clave) > 30
    except ValueError:  # La entrada venció entre add e incr.
        return False


@never_cache
@login_required
@require_http_methods(["GET", "POST"])
@sensitive_post_parameters()
@sensitive_variables()
def propia(request, modo):
    usuario = request.user
    limitado = request.method == "POST" and _limite(request, "propia")
    datos = request.POST if request.method == "POST" and not limitado else None
    form = ClaveActual(datos) if modo == "codigo" else _formulario(Cambio, usuario, datos)
    if form.is_valid():
        if modo == "codigo" and not check_password(form.cleaned_data["old_password"], usuario.password):
            form.add_error("old_password", "La contraseña actual no es correcta.")
        else:
            with transaction.atomic():
                bloquear_edicion(User)
                vigente = User.objects.select_for_update().filter(pk=usuario.pk, is_active=True).first()
                if not vigente or not constant_time_compare(_vinculo(vigente), _vinculo(usuario)):
                    return redirect("login")
                if modo == "codigo":
                    return _pagina(request, "generado", codigo=_emitir(vigente))
                form.user = vigente
                form.save(commit=False).save(update_fields=["password"])
                CodigoRecuperacion.objects.filter(usuario=vigente).delete()
                update_session_auth_hash(request, vigente)
                request.session["resultado_clave"] = "cambiada"
                return redirect("clave_cambiada")
    tiene_codigo = CodigoRecuperacion.objects.filter(usuario=usuario, vinculo=_vinculo(usuario)).exists()
    return _pagina(request, modo, form=form, tiene_codigo=tiene_codigo, aviso=ESPERAR if limitado else "")


@sensitive_variables()
def _comprobar(usuario, codigo):
    # Solo quien conoce parte del código puede consumir intentos de esa cuenta.
    # Las solicitudes anónimas comunes no bloquean ediciones administrativas.
    selector = _firma("selector", usuario, codigo[:8])
    pk = CodigoRecuperacion.objects.filter(selector=selector).values_list("usuario_id", flat=True).first()
    if not pk:
        return None
    bloquear_edicion(User)
    cuenta = User.objects.select_for_update().filter(pk=pk, username=usuario, is_active=True).first()
    if not cuenta or not cuenta.has_usable_password():
        return None
    registro = CodigoRecuperacion.objects.select_for_update().filter(usuario=cuenta, selector=selector).first()
    if not registro or not constant_time_compare(registro.vinculo, _vinculo(cuenta)):
        return None
    ahora = timezone.now()
    if not registro.primer_intento or ahora >= registro.primer_intento + VENTANA:
        registro.primer_intento = ahora
        registro.intentos = 0
    if registro.intentos >= MAX_INTENTOS:
        return None
    if constant_time_compare(registro.huella, _firma("codigo", registro.vinculo, codigo)):
        return cuenta
    registro.intentos += 1
    registro.save(update_fields=["intentos", "primer_intento"])
    return None


@never_cache
@require_http_methods(["GET", "POST"])
@sensitive_post_parameters()
@sensitive_variables()
def recuperar(request):
    if request.user.is_authenticated:
        return redirect("cambiar_clave")
    if request.method == "GET" or _limite(request, "recuperar"):
        return _pagina(request, "recuperar", form=_formulario(Recuperacion, None, None),
                       aviso=ESPERAR if request.method == "POST" else "")
    usuario = User.normalize_username(request.POST.get("username", "")[:151].strip())
    codigo = re.sub(r"[-\s]", "", request.POST.get("codigo", "")[:65]).upper()
    with transaction.atomic():
        cuenta = _comprobar(usuario, codigo) if re.fullmatch("[0-9A-F]{32}", codigo) else None
        form = _formulario(Recuperacion, cuenta, request.POST)
        if cuenta is None:
            form.add_error(None, INVALIDO)
        elif form.is_valid():
            form.save(commit=False).save(update_fields=["password"])
            CodigoRecuperacion.objects.filter(usuario=cuenta).delete()
            request.session["resultado_clave"] = "recuperada"
            return redirect("clave_recuperada")
    return _pagina(request, "recuperar", form=form)


@never_cache
@require_safe
def resultado(request, modo):
    if request.session.pop("resultado_clave", None) != modo:
        return redirect("cambiar_clave" if request.user.is_authenticated else "login")
    return _pagina(request, modo)
