"""Regresión de límites de entrada en endpoints reales, sin datos operativos."""
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from congregacion.models import Persona


class LimitesEntradaTests(TestCase):
    def setUp(self):
        usuario = get_user_model().objects.create_superuser(username="encargado_ficticio_cierre")
        self.client.force_login(usuario)

    @override_settings(DATA_UPLOAD_MAX_MEMORY_SIZE=64)
    def test_json_excesivo_no_crea_persona(self):
        respuesta = self.client.post(
            "/api/panel/personas/",
            {"nombre": "FICTICIO " * 40, "activo": True},
            content_type="application/json",
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertFalse(Persona.objects.exists())

    def test_codificacion_no_textual_no_es_interpretada(self):
        respuesta = self.client.generic(
            "POST",
            "/api/panel/personas/",
            b'{"nombre":"FICTICIO"}',
            content_type="application/json; charset=base64_codec",
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertFalse(Persona.objects.exists())
