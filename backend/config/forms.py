from django import forms
from django.contrib.auth.forms import AuthenticationForm, UsernameField


class FormularioIngreso(AuthenticationForm):
    # Evitar abrir el teclado y el gestor de contraseñas al entrar.
    username = UsernameField(widget=forms.TextInput(attrs={"autocomplete": "username"}))
