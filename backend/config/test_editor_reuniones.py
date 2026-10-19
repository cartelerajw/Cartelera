from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import TestCase, Client
from reuniones.models import Reunion, Parte, Asignacion
from congregacion.models import Persona


class EditorReunionTests(TestCase):
    def test_edicion_delegada_no_requiere_administracion(self):
        editor = get_user_model().objects.create_user(
            username="editor_sin_administracion", is_staff=False
        )
        editor.user_permissions.set(
            Permission.objects.filter(
                content_type__app_label="reuniones",
                codename__regex=r"^(view|add|change)_",
            )
        )
        editor.user_permissions.add(
            Permission.objects.get(
                content_type__app_label="congregacion", codename="view_persona"
            )
        )
        self.client.force_login(editor)
        datos = {k: v for k, v in self.datos.items() if k != "acceso_virtual"}
        permisos = self.client.get("/api/permisos/").json()
        self.assertFalse(permisos["administracion"])
        self.assertTrue(permisos["edicion"]["reuniones"])
        self.assertEqual(
            self.client.post(
                "/api/editores/reuniones/", datos, content_type="application/json"
            ).status_code,
            201,
        )
        self.assertEqual(self.client.get("/api/panel/personas/").status_code, 403)
        self.assertEqual(self.client.get("/admin/").status_code, 302)

    def setUp(self):
        self.user = get_user_model().objects.create_superuser(
            username="editor_ficticio", password="Artificial-2026!"
        )
        self.client.force_login(self.user)
        self.persona = Persona.objects.create(nombre="Persona ficticia")
        self.datos = {
            "fecha": "2026-10-22",
            "hora": "19:00",
            "tipo": "entre_semana",
            "titulo": "Programa ficticio",
            "notas": "",
            "acceso_virtual": "PRIVADO",
            "usa_imagenes": False,
            "accion": "borrador",
            "apoyos": [],
            "partes": [
                {
                    "seccion": "Apertura",
                    "tipo_actividad": "demostracion",
                    "titulo": "Tema ficticio",
                    "texto": "Referencia",
                    "duracion_minutos": 4,
                    "asignaciones": [
                        {
                            "rol": "Estudiante",
                            "persona": self.persona.pk,
                            "requerido": True,
                        },
                        {"rol": "Ayudante", "persona": None, "requerido": False},
                    ],
                }
            ],
        }

    def crear(self):
        response = self.client.post(
            "/api/editores/reuniones/", self.datos, content_type="application/json"
        )
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()

    def enviar(self, doc, accion="borrador"):
        data = {k: v for k, v in doc.items() if k not in ("id", "version", "estado")}
        data["accion"] = accion
        return self.client.put(
            f"/api/editores/reuniones/{doc['id']}/",
            data,
            content_type="application/json",
            HTTP_IF_MATCH=doc["version"],
        )

    def test_borrador_recupera_tipo_puestos_y_duracion(self):
        doc = self.crear()
        self.assertIsNotNone(doc["partes"][0]["id"])
        self.assertEqual(doc["partes"][0]["asignaciones"][1]["persona"], None)
        self.assertEqual(self.enviar(doc).status_code, 200)
        self.assertEqual(Asignacion.objects.count(), 2)
        self.assertEqual(Parte.objects.get().duracion_minutos, 4)

    def test_conflicto_en_hijos_y_original_publicado_permanece(self):
        doc = self.crear()
        response = self.enviar(doc, "publicar")
        self.assertEqual(response.status_code, 200, response.content)
        doc = response.json()
        self.assertEqual(self.enviar(doc).status_code, 400)
        self.assertEqual(Reunion.objects.get().estado, "publicado")
        response = self.enviar(doc, "corregir")
        self.assertEqual(response.status_code, 200, response.content)
        doc = response.json()
        Parte.objects.update(texto="Otro responsable")
        self.assertEqual(self.enviar(doc, "corregir").status_code, 409)

    def test_reordenar_quitar_y_validacion_atomica(self):
        doc = self.crear()
        otra = dict(doc["partes"][0], id=None, asignaciones=[], titulo="Otra")
        doc["partes"].insert(0, otra)
        response = self.enviar(doc)
        self.assertEqual(response.status_code, 200, response.content)
        doc = response.json()
        doc["partes"].reverse()
        response = self.enviar(doc)
        self.assertEqual(response.status_code, 200, response.content)
        doc = response.json()
        doc["partes"][0]["duracion_minutos"] = 0
        self.assertEqual(self.enviar(doc).status_code, 400)
        self.assertEqual(Parte.objects.count(), 2)
        doc["partes"].pop(0)
        self.assertEqual(self.enviar(doc).status_code, 200)
        self.assertEqual(Parte.objects.count(), 1)

    def test_vista_previa_excluye_acceso_y_no_persiste(self):
        response = self.client.post(
            "/api/editores/reuniones/previsualizar/",
            self.datos,
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        self.assertNotContains(response, "PRIVADO")
        self.assertEqual(response.json()["fin_previsto"], "2026-10-22T19:04:00")
        self.assertEqual(Reunion.objects.count(), 0)

    def test_csrf_permisos_y_ids_ajenos_no_escriben(self):
        protegido = Client(enforce_csrf_checks=True)
        protegido.force_login(self.user)
        self.assertEqual(
            protegido.post(
                "/api/editores/reuniones/", self.datos, content_type="application/json"
            ).status_code,
            403,
        )
        otro = get_user_model().objects.create_user(
            username="lector_ficticio", is_staff=True
        )
        self.client.force_login(otro)
        self.assertEqual(
            self.client.post(
                "/api/editores/reuniones/", self.datos, content_type="application/json"
            ).status_code,
            403,
        )
        self.client.force_login(self.user)
        doc = self.crear()
        otra = self.crear()
        doc["partes"][0]["id"] = otra["partes"][0]["id"]
        self.assertEqual(self.enviar(doc).status_code, 400)
        self.assertEqual(Parte.objects.count(), 2)

    def test_quitar_publicado_rechazado_retiro_explicito_conserva_hijos(self):
        doc = self.crear()
        doc = self.enviar(doc, "publicar").json()
        copia = dict(doc, partes=[])
        self.assertEqual(self.enviar(copia, "corregir").status_code, 400)
        respuesta = self.enviar(doc, "retirar")
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertEqual(respuesta.json()["estado"], "borrador")
        self.assertEqual(Asignacion.objects.count(), 2)
