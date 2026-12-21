from unittest.mock import patch
from datetime import date
from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import TestCase, Client
from reuniones.models import Reunion
from reuniones.guia import MAX_PDF_BYTES, analizar_semana, leer_pdf


class ImportarGuiaTests(TestCase):
    url = "/api/editores/reuniones/guia/"

    def setUp(self):
        self.usuario = get_user_model().objects.create_superuser(
            username="guia_ficticia"
        )
        self.client.force_login(self.usuario)

    def archivo(self):
        return SimpleUploadedFile(
            "guia.pdf", b"%PDF-ficticio", content_type="application/pdf"
        )

    def test_cancion_y_oracion_duran_cinco_minutos_sin_absorber_las_palabras(self):
        texto = (
            "Canción 10 y oración Palabras de introducción (1 min.)\n"
            "TESOROS DE LA BIBLIA\n1. Parte inicial (8 mins.)\n"
            "SEAMOS MEJORES MAESTROS\n2. Demostración (3 mins.)\n"
            "NUESTRA VIDA CRISTIANA\nCanción 20\n3. Parte final (10 mins.)\n"
            "Palabras de conclusión (3 mins.) Canción 30 y oración"
        )
        partes = analizar_semana(texto, date(2026, 11, 2), date(2026, 11, 8), "Referencia", [1])["partes"]
        por_titulo = {parte["titulo"]: parte for parte in partes}
        for titulo in ("Canción 10 y oración", "Canción 30 y oración"):
            self.assertEqual(por_titulo[titulo]["duracion_minutos"], 5)
            self.assertEqual(por_titulo[titulo]["asignaciones"][0]["rol"], "Oración")
        self.assertEqual(por_titulo["Palabras de introducción"]["duracion_minutos"], 1)
        self.assertEqual(por_titulo["Palabras de conclusión"]["duracion_minutos"], 3)
        self.assertIsNone(por_titulo["Canción 20"]["duracion_minutos"])

    @patch("config.importar_guia.leer_pdf")
    def test_analizar_no_escribe_y_avisa_programas_existentes(self, leer):
        Reunion.objects.create(
            fecha="2026-11-06", hora="19:30", tipo="entre_semana", titulo="Existente"
        )
        leer.return_value = {
            "semanas": [{"inicio": "2026-11-02", "fin": "2026-11-08", "partes": []}],
            "advertencias": [],
        }
        respuesta = self.client.post(
            self.url, {"archivo": self.archivo(), "anio": 2026}
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(len(respuesta.json()["semanas"][0]["existentes"]), 1)
        self.assertEqual(Reunion.objects.count(), 1)
        self.assertIn("no-store", respuesta["Cache-Control"])

    def test_exige_sesion_permisos_y_csrf(self):
        self.client.logout()
        self.assertEqual(self.client.post(self.url).status_code, 403)
        lector = get_user_model().objects.create_user(username="lector_guia")
        self.client.force_login(lector)
        self.assertEqual(
            self.client.post(
                self.url, {"archivo": self.archivo(), "anio": 2026}
            ).status_code,
            403,
        )
        estricto = Client(enforce_csrf_checks=True)
        estricto.force_login(self.usuario)
        self.assertEqual(
            estricto.post(
                self.url, {"archivo": self.archivo(), "anio": 2026}
            ).status_code,
            403,
        )

    def test_rechaza_faltantes_ano_invalido_y_pdf_danado(self):
        for datos in (
            {"anio": 2026},
            {"archivo": self.archivo(), "anio": 1800},
            {"archivo": self.archivo(), "anio": 2026},
        ):
            self.assertEqual(self.client.post(self.url, datos).status_code, 400)
        self.assertFalse(Reunion.objects.exists())

    @patch("config.importar_guia.leer_pdf")
    def test_limite_de_archivo_incluye_maximo_y_excluye_exceso(self, leer):
        leer.return_value = {"semanas": [], "advertencias": []}
        for tamano in (3 * 1024 * 1024, MAX_PDF_BYTES, MAX_PDF_BYTES + 1):
            with self.subTest(tamano=tamano):
                leer.reset_mock()
                archivo = SimpleUploadedFile("guia.pdf", b"%PDF-" + b" " * (tamano - 5), content_type="application/pdf")
                r = self.client.post(self.url, {"archivo": archivo, "anio": 2026})
                self.assertEqual(r.status_code, 400 if tamano > MAX_PDF_BYTES else 200)
                if tamano > MAX_PDF_BYTES:
                    leer.assert_not_called()
                    self.assertIn("10 MB", str(r.json()))
                else:
                    self.assertEqual(len(leer.call_args.args[0]), tamano)
        self.assertFalse(Reunion.objects.exists())

    def test_tipo_real_no_confia_en_nombre_o_mime_y_lector_limita_tamano(self):
        falso = SimpleUploadedFile("guia.pdf", b"<html>no es PDF</html>", content_type="application/pdf")
        r = self.client.post(self.url, {"archivo": falso, "anio": 2026})
        self.assertEqual(r.status_code, 400)
        self.assertIn("no es un PDF", str(r.json()))
        with self.assertRaisesMessage(ValueError, "10 MB"):
            leer_pdf(b"%PDF-" + b" " * MAX_PDF_BYTES, 2026)
        self.assertFalse(Reunion.objects.exists())
