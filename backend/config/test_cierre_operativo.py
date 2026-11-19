"""Regresión de límites de entrada en endpoints reales, sin datos operativos."""
from django.contrib.auth import get_user_model
from django.test import TestCase, override_settings
from congregacion.models import Persona
from predicacion.models import Lugar, Salida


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


class PaginacionPDFTests(TestCase):
    def test_salida_con_notas_extensas_puede_continuar_en_otras_paginas(self):
        import pypdfium2 as pdfium

        Salida.objects.create(
            fecha="2026-11-18", hora="10:00", modalidad="telefonica",
            conductor=Persona.objects.create(nombre="Persona FICTICIA PDF extenso"),
            estado="publicado",
            notas="INICIO_FICTICIO\n" + ("Línea pública ficticia de prueba.\n" * 160) + "FIN_FICTICIO",
        )
        respuesta = self.client.get("/api/salidas/pdf/?desde=2026-11-18&hasta=2026-11-18")
        self.assertEqual(respuesta.status_code, 200)
        with pdfium.PdfDocument(respuesta.content) as documento:
            self.assertGreater(len(documento), 1)
            texto = "".join(p.get_textpage().get_text_range() for p in documento)
        self.assertIn("INICIO_FICTICIO", texto)
        self.assertIn("FIN_FICTICIO", texto)

    def test_salida_breve_conserva_encabezado_y_cuerpo_en_la_misma_pagina(self):
        import pypdfium2 as pdfium

        persona = Persona.objects.create(nombre="Persona FICTICIA PDF")
        lugar = Lugar.objects.create(nombre="Lugar FICTICIO PDF", direccion="Esquina ficticia")
        for numero in range(12):
            Salida.objects.create(
                fecha="2026-11-18",
                hora=f"{numero + 8:02}:00",
                modalidad="presencial",
                conductor=persona,
                lugar=lugar,
                estado="publicado",
                notas=f"CUERPO_FICTICIO_{numero:02}",
            )
        respuesta = self.client.get("/api/salidas/pdf/?desde=2026-11-18&hasta=2026-11-18")
        self.assertEqual(respuesta.status_code, 200)
        with pdfium.PdfDocument(respuesta.content) as documento:
            textos = [p.get_textpage().get_text_range() for p in documento]
        self.assertGreater(len(textos), 1)
        for numero in range(12):
            pagina = next(t for t in textos if f"CUERPO_FICTICIO_{numero:02}" in t)
            self.assertIn(f"{numero + 8:02}:00 - Presencial", pagina)

