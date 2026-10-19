from django.contrib.auth import get_user_model
from django.test import TestCase
from congregacion.models import Persona
from predicacion.models import Salida, Territorio


class EditorPredicacionTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_superuser(
            username="programador_ficticio"
        )
        self.client.force_login(self.user)
        self.persona = Persona.objects.create(nombre="Persona ficticia")
        self.territorio = Territorio.objects.create(codigo="Ficticio")
        self.periodo = {"desde": "2026-10-19", "hasta": "2026-10-25"}
        self.fila = {
            "fecha": "2026-10-22",
            "hora": "09:00",
            "modalidad": "telefonica",
            "lugar": None,
            "conductor": None,
            "auxiliar": None,
            "territorios": [],
            "notas": "",
            "notas_privadas": "NO_PUBLICAR",
            "telefono_conductor": "",
            "telefono_auxiliar": "",
            "acceso_virtual": "",
            "estado": "borrador",
        }

    def enviar(self, filas, accion="guardar", version=None, eliminar=None):
        version = (
            version
            or self.client.get("/api/editores/predicacion/", self.periodo).json()[
                "version"
            ]
        )
        return self.client.post(
            "/api/editores/predicacion/",
            {
                **self.periodo,
                "filas": filas,
                "accion": accion,
                "eliminar": eliminar or [],
            },
            content_type="application/json",
            HTTP_IF_MATCH=version,
        )

    def test_borrador_sin_conductor_publicacion_y_conflicto(self):
        respuesta = self.enviar([self.fila])
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        documento = respuesta.json()
        self.assertEqual(self.enviar(documento["filas"], "publicar").status_code, 400)
        documento["filas"][0]["conductor"] = self.persona.pk
        documento["filas"][0]["territorios"] = [self.territorio.pk]
        respuesta = self.enviar(documento["filas"], "publicar")
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        publicado = respuesta.json()
        self.assertEqual(self.enviar(publicado["filas"]).status_code, 400)
        self.assertEqual(Salida.objects.get().estado, "publicado")
        Salida.objects.update(notas="Otro responsable")
        self.assertEqual(
            self.enviar(
                publicado["filas"], "corregir", publicado["version"]
            ).status_code,
            409,
        )

    def test_no_hay_eliminaciones_implicitas_y_preview_privado(self):
        respuesta = self.enviar([self.fila])
        fila = respuesta.json()["filas"][0]
        self.assertEqual(self.enviar([]).status_code, 400)
        respuesta = self.enviar([fila], "previsualizar")
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertNotContains(respuesta, "NO_PUBLICAR")
        self.assertEqual(self.enviar([], eliminar=[fila["id"]]).status_code, 200)
        self.assertEqual(Salida.objects.count(), 0)
