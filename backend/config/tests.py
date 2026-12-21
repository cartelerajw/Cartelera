"""Pruebas de integración de la base, con PostgreSQL y CSRF real."""

from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.sessions.models import Session
from django.db import OperationalError
from django.test import Client, SimpleTestCase, TestCase
from django.urls import reverse


class EstadoSinBaseDeDatosTests(SimpleTestCase):
    def test_informa_fallo_sin_exponer_detalles_de_conexion(self):
        with patch("config.views.connection") as conexion:
            conexion.cursor.side_effect = OperationalError("detalle privado")
            respuesta = self.client.get(reverse("estado"))

        self.assertEqual(respuesta.status_code, 503)
        self.assertFalse(respuesta.json()["base_de_datos"]["disponible"])
        self.assertNotContains(respuesta, "detalle privado", status_code=503)

    def test_la_sesion_anonima_entrega_cookie_csrf(self):
        respuesta = self.client.get(reverse("sesion"))
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.json(), {"autenticado": False, "usuario": None})
        self.assertIn("csrftoken", respuesta.cookies)
        self.assertIn("no-store", respuesta.headers["Cache-Control"])
        self.assertIn("private", respuesta.headers["Cache-Control"])

    def test_estado_no_consulta_sesiones_si_la_base_falla(self):
        self.client.cookies["sessionid"] = "a" * 32
        with patch("config.views.connection") as conexion:
            conexion.cursor.side_effect = OperationalError("detalle privado")
            respuesta = self.client.get(reverse("estado"))

        self.assertEqual(respuesta.status_code, 503)
        self.assertFalse(respuesta.json()["base_de_datos"]["disponible"])


class SesionesYPermisosTests(TestCase):
    # Credencial artificial utilizada exclusivamente en la base de pruebas.
    clave_prueba = "Solo-para-pruebas-2026!"

    @classmethod
    def setUpTestData(cls):
        usuarios = get_user_model()
        usuarios.objects.create_user(
            username="administrador_prueba",
            password=cls.clave_prueba,
            is_staff=True,
        )
        usuarios.objects.create_user(
            username="usuario_prueba",
            password=cls.clave_prueba,
        )

    def setUp(self):
        self.client = Client(enforce_csrf_checks=True)

    def test_sesion_autenticada_es_privada_y_no_se_almacena(self):
        self.client.force_login(get_user_model().objects.get(username="usuario_prueba"))
        respuesta = self.client.get(reverse("sesion"))
        self.assertEqual(respuesta.json()["usuario"]["nombre"], "usuario_prueba")
        self.assertIn("private", respuesta.headers["Cache-Control"])
        self.assertIn("no-store", respuesta.headers["Cache-Control"])

    def token_csrf(self):
        return self.client.cookies["csrftoken"].value

    def iniciar_sesion(self, usuario="administrador_prueba"):
        self.client.get(reverse("login"))
        respuesta = self.client.post(
            reverse("login"),
            {"username": usuario, "password": self.clave_prueba},
            HTTP_X_CSRFTOKEN=self.token_csrf(),
        )
        self.assertRedirects(respuesta, "/", fetch_redirect_response=False)

    def test_estado_comprueba_postgresql(self):
        respuesta = self.client.get(reverse("estado"))
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(
            respuesta.json()["base_de_datos"],
            {"motor": "PostgreSQL", "disponible": True},
        )

    def test_acceso_protegido_rechaza_anonimos(self):
        respuesta = self.client.get(reverse("comprobacion"))
        self.assertEqual(respuesta.status_code, 403)

    def test_escritura_rechaza_anonimos_incluso_con_csrf(self):
        self.client.get(reverse("sesion"))
        respuesta = self.client.post(
            reverse("comprobacion"),
            {},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.token_csrf(),
        )
        self.assertEqual(respuesta.status_code, 403)

    def test_login_requiere_csrf_incluso_sin_sesion(self):
        respuesta = self.client.post(
            reverse("login"),
            {"username": "administrador_prueba", "password": self.clave_prueba},
        )
        self.assertEqual(respuesta.status_code, 403)
        self.assertFalse(self.client.get(reverse("sesion")).json()["autenticado"])

    def test_login_rechaza_credenciales_invalidas(self):
        self.client.get(reverse("login"))
        respuesta = self.client.post(
            reverse("login"),
            {"username": "administrador_prueba", "password": "incorrecta"},
            HTTP_X_CSRFTOKEN=self.token_csrf(),
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertTrue(respuesta.context["form"].errors)
        self.assertFalse(self.client.get(reverse("sesion")).json()["autenticado"])

    def test_login_no_redirige_a_un_sitio_ajeno(self):
        self.client.get(reverse("login"))
        respuesta = self.client.post(
            reverse("login"),
            {
                "username": "administrador_prueba",
                "password": self.clave_prueba,
                "next": "https://otro-sitio.example/",
            },
            HTTP_X_CSRFTOKEN=self.token_csrf(),
        )
        self.assertRedirects(respuesta, "/", fetch_redirect_response=False)

    def test_login_reconocido_por_la_api(self):
        self.iniciar_sesion()
        respuesta = self.client.get(reverse("sesion"))
        self.assertEqual(
            respuesta.json(),
            {
                "autenticado": True,
                "usuario": {"nombre": "administrador_prueba", "es_personal": True},
            },
        )

    def test_usuario_sin_acceso_administrativo_rechazado(self):
        self.iniciar_sesion("usuario_prueba")
        for metodo in ("get", "post"):
            with self.subTest(metodo=metodo):
                respuesta = getattr(self.client, metodo)(
                    reverse("comprobacion"),
                    HTTP_X_CSRFTOKEN=self.token_csrf(),
                )
                self.assertEqual(respuesta.status_code, 403)

    def test_personal_puede_consultar_ruta_protegida(self):
        self.iniciar_sesion()
        respuesta = self.client.get(reverse("comprobacion"))
        self.assertEqual(respuesta.status_code, 200)
        self.assertIsNone(respuesta.json()["ultima_comprobacion"])

    def test_escritura_sin_csrf_es_rechazada(self):
        self.iniciar_sesion()
        respuesta = self.client.post(
            reverse("comprobacion"), {}, content_type="application/json"
        )
        self.assertEqual(respuesta.status_code, 403)
        self.assertNotIn("ultima_comprobacion", self.client.session)

    def test_escritura_con_csrf_incorrecto_es_rechazada(self):
        self.iniciar_sesion()
        respuesta = self.client.post(
            reverse("comprobacion"),
            {},
            content_type="application/json",
            HTTP_X_CSRFTOKEN="x" * 64,
        )
        self.assertEqual(respuesta.status_code, 403)
        self.assertNotIn("ultima_comprobacion", self.client.session)

    def test_escritura_con_origen_ajeno_es_rechazada(self):
        self.iniciar_sesion()
        respuesta = self.client.post(
            reverse("comprobacion"),
            {},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.token_csrf(),
            HTTP_ORIGIN="https://otro-sitio.example",
        )
        self.assertEqual(respuesta.status_code, 403)
        self.assertNotIn("ultima_comprobacion", self.client.session)

    def test_escritura_con_origen_local_es_aceptada(self):
        self.iniciar_sesion()
        respuesta = self.client.post(
            reverse("comprobacion"),
            {},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.token_csrf(),
            HTTP_HOST="localhost:5173",
            HTTP_ORIGIN="http://localhost:5173",
        )
        self.assertEqual(respuesta.status_code, 200)

    def test_escritura_con_csrf_persiste_en_postgresql(self):
        self.iniciar_sesion()
        respuesta = self.client.post(
            reverse("comprobacion"),
            {},
            content_type="application/json",
            HTTP_X_CSRFTOKEN=self.token_csrf(),
        )
        self.assertEqual(respuesta.status_code, 200)
        ultima = respuesta.json()["ultima_comprobacion"]
        self.assertIsNotNone(ultima)
        sesion_guardada = Session.objects.get(
            session_key=self.client.cookies["sessionid"].value
        )
        self.assertEqual(sesion_guardada.get_decoded()["ultima_comprobacion"], ultima)
        self.assertEqual(
            self.client.get(reverse("comprobacion")).json()["ultima_comprobacion"],
            ultima,
        )

    def test_admin_redirige_a_anonimos(self):
        respuesta = self.client.get("/admin/")
        self.assertRedirects(
            respuesta, "/admin/login/?next=/admin/", fetch_redirect_response=False
        )

    def test_admin_rechaza_usuario_sin_acceso_administrativo(self):
        self.iniciar_sesion("usuario_prueba")
        respuesta = self.client.get("/admin/")
        self.assertEqual(respuesta.status_code, 302)
        self.assertIn("/admin/login/", respuesta.url)

    def test_admin_reconoce_la_misma_sesion(self):
        self.iniciar_sesion()
        respuesta = self.client.get("/admin/")
        self.assertContains(respuesta, "Administración de la Cartelera")

    def test_logout_no_acepta_get(self):
        self.iniciar_sesion()
        respuesta = self.client.get(reverse("logout"))
        self.assertEqual(respuesta.status_code, 405)
        self.assertTrue(self.client.get(reverse("sesion")).json()["autenticado"])

    def test_logout_sin_csrf_es_rechazado(self):
        self.iniciar_sesion()
        respuesta = self.client.post(reverse("logout"))
        self.assertEqual(respuesta.status_code, 403)
        self.assertTrue(self.client.get(reverse("sesion")).json()["autenticado"])

    def test_logout_invalida_la_sesion_y_el_acceso(self):
        self.iniciar_sesion()
        clave_sesion = self.client.cookies["sessionid"].value
        respuesta = self.client.post(
            reverse("logout"), HTTP_X_CSRFTOKEN=self.token_csrf()
        )
        self.assertRedirects(respuesta, "/", fetch_redirect_response=False)
        self.assertFalse(Session.objects.filter(session_key=clave_sesion).exists())
        self.assertFalse(self.client.get(reverse("sesion")).json()["autenticado"])
        self.assertEqual(self.client.get(reverse("comprobacion")).status_code, 403)
