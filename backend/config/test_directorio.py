from importlib import import_module
from types import SimpleNamespace

from django.apps import apps
from django.contrib.auth.models import Permission, User
from django.db import connection
from django.test import TestCase

from congregacion.models import Congregacion, Grupo, Integrante, Persona
from predicacion.models import ContactoExhibidor
from .instancia import actual


class DirectorioTests(TestCase):
    def setUp(self):
        self.admin = User.objects.create_superuser("directorio")
        self.client.force_login(self.admin)
        self.local = Persona.objects.create(nombre="Local")
        self.otra = Congregacion.objects.create(nombre="Otra sede")
        self.visita = Persona.objects.create(nombre="Visita", procedencia=self.otra)
        self.ruta = "/api/panel/personas/"

    def test_vincular_sin_fusionar_ni_cambiar_grupos(self):
        vincular = import_module("congregacion.migrations.0008_directorio_congregaciones").vincular
        grupo = Grupo.objects.create(nombre="Grupo")
        Integrante.objects.create(grupo=grupo, persona=self.local)
        ContactoExhibidor.objects.create(persona=self.local, congregacion="Otra sede")
        for nombre in [" Norte  Uno ", "norte uno", actual().perfil["nombre"], ""]:
            p = Persona.objects.create(nombre="Homónimo", telefono="privado")
            ContactoExhibidor.objects.create(persona=p, congregacion=nombre)
        antes = list(Persona.objects.values_list("pk", "identidad", "telefono"))
        for _ in range(2):
            vincular(apps, SimpleNamespace(connection=connection))
        self.assertEqual(antes, list(Persona.objects.values_list("pk", "identidad", "telefono")))
        self.assertEqual(Congregacion.objects.count(), 2)
        self.assertEqual(Congregacion.objects.get(nombre="Norte Uno").personas.count(), 2)
        self.local.refresh_from_db()
        self.assertIsNone(self.local.procedencia_id)
        self.assertEqual(Persona.objects.filter(procedencia=None).count(), 3)

    def test_filtro_y_turnos(self):
        for origen, persona in [("local", self.local), (self.otra.pk, self.visita)]:
            lista = self.client.get(self.ruta, {"congregacion": origen}).json()
            self.assertEqual([r["id"] for r in lista["registros"]], [persona.pk])
            self.assertEqual(lista["iniciales"]["procedencia"], persona.procedencia_id)
        self.assertEqual(self.client.get(self.ruta, {"congregacion": "invalida"}).status_code, 400)
        for tarea, campo, cantidad in [("grupos", "miembros", 1), ("exhibidores", "participantes", 2)]:
            campos = self.client.get(f"/api/panel/{tarea}/").json()["campos"]
            self.assertEqual(len(next(c["opciones"] for c in campos if c["nombre"] == campo)), cantidad)

    def test_editar_ficha_y_contacto(self):
        r = self.client.get(self.ruta, {"congregacion": self.otra.pk}).json()["registros"][0]
        def editar(**datos):
            return self.client.put(f"{self.ruta}{r['id']}/", {**r["datos"], **datos},
                                   content_type="application/json", HTTP_IF_MATCH=r["version"])
        self.assertEqual(editar(avisar_a=r["id"]).status_code, 400)
        respuesta = editar(avisar_a=self.local.pk, trato="hermana", nota="privada")
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertEqual(editar(nota="obsoleta").status_code, 409)
        self.assertEqual(respuesta.json()["registro"]["datos"]["nota"], "privada")
        self.otra.nombre = "Sede actualizada"
        self.otra.save()
        agenda = self.client.get("/api/editores/exhibidores/contactos/").json()
        fila = next(c for c in agenda if c["id"] == self.visita.pk)
        self.assertEqual(fila["congregacion"], self.otra.nombre)
        self.assertEqual(fila["avisar_a"], self.local.pk)

    def test_permisos_y_duplicados(self):
        ruta = "/api/panel/congregaciones/"
        for nombre in [" otra   SEDE ", actual().perfil["nombre"]]:
            self.assertEqual(self.client.post(ruta, {"nombre": nombre}, content_type="application/json").status_code, 400)
        editor = User.objects.create_user("solo_personas")
        self.client.force_login(editor)
        self.assertEqual(self.client.get(ruta).status_code, 403)
        editor.user_permissions.add(*Permission.objects.filter(codename__in=["view_persona", "change_persona"]))
        self.assertEqual(self.client.post(ruta, {"nombre": "Nueva"}, content_type="application/json").status_code, 403)
        self.assertNotContains(self.client.get(self.ruta), "avisar_a")

    def test_no_reclasifica_integrantes(self):
        Integrante.objects.create(grupo=Grupo.objects.create(nombre="Grupo"), persona=self.local)
        r = self.client.get(self.ruta, {"congregacion": "local"}).json()["registros"][0]
        respuesta = self.client.put(f"{self.ruta}{r['id']}/", {**r["datos"], "procedencia": self.otra.pk},
                                    content_type="application/json", HTTP_IF_MATCH=r["version"])
        self.assertEqual(respuesta.status_code, 400)
        self.local.refresh_from_db()
        self.assertIsNone(self.local.procedencia_id)
