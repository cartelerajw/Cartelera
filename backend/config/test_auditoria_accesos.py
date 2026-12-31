import json

from django.contrib.admin.models import ADDITION, CHANGE, LogEntry
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.test import TestCase

from congregacion.models import Persona


Usuario = get_user_model()


class AuditoriaAccesosTests(TestCase):
    url = "/api/accesos/"
    clave = "Ejemplo!Senda-482"

    @classmethod
    def setUpTestData(cls):
        cls.admin = Usuario.objects.create_superuser(username="admin_ficticio")
        cls.rol = Group.objects.create(name="Equipo de prueba")
        cls.ficha = Persona.objects.create(
            nombre="Persona de prueba", telefono="000-1234", email="uno@example.org",
        )

    def setUp(self):
        self.client.force_login(self.admin)

    def version(self, lista, obj):
        filas = self.client.get(self.url).json()[lista]
        return next(f["version"] for f in filas if f["id"] == obj.pk)

    def guardar(self, datos):
        alta = datos["id"] is None
        respuesta = self.client.post(self.url, datos, content_type="application/json")
        self.assertEqual(respuesta.status_code, 201 if alta else 200)
        entrada = LogEntry.objects.get()
        self.assertEqual(entrada.user_id, self.admin.pk)
        self.assertEqual(entrada.action_flag, ADDITION if alta else CHANGE)
        self.assertEqual(entrada.object_id, str(respuesta.json()["id"]))
        objeto = entrada.get_edited_object()
        self.assertEqual(entrada.object_repr, str(objeto))
        privados = [str(objeto), self.ficha.nombre, self.ficha.telefono, self.ficha.email,
                    self.clave, datos["version"], *datos.get("versiones", {}).values()]
        if isinstance(objeto, Usuario):
            privados.append(objeto.password)
        for valor in privados:
            if valor:
                self.assertNotIn(valor, entrada.change_message)
        detalle = json.loads(entrada.change_message)[0]["cartelera"]
        self.assertEqual(detalle["evento"], "crear" if alta else "editar")
        return detalle

    def test_alta_rol_registra_codigos_visibles_ordenados(self):
        detalle = self.guardar({
            "tipo": "rol", "id": None, "version": "", "nombre": "Equipo nuevo",
            "permisos": ["reuniones.view_reunion", "reuniones.change_reunion"],
        })
        self.assertCountEqual(detalle["campos"], ["nombre", "permisos"])
        self.assertEqual(detalle["permisos_agregados"], ["reuniones.change_reunion", "reuniones.view_reunion"])
        self.assertFalse(detalle.get("permisos_quitados"))

    def test_editar_rol_compara_actividades_de_lugar_y_omite_permisos_avanzados(self):
        self.rol.permissions.add(
            Permission.objects.get(codename="view_lugar"),
            Permission.objects.get(codename="change_user"),
        )
        detalle = self.guardar({
            "tipo": "rol", "id": self.rol.pk, "version": self.version("roles", self.rol),
            "nombre": self.rol.name,
            "permisos": ["predicacion.view_lugar_predicacion", "reuniones.view_reunion"],
        })
        self.assertEqual(detalle["campos"], ["permisos"])
        self.assertEqual(detalle["permisos_agregados"], ["reuniones.view_reunion"])
        self.assertEqual(detalle["permisos_quitados"], ["predicacion.view_lugar_exhibidores"])
        self.assertTrue(self.rol.permissions.filter(codename="change_user").exists())

    def test_alta_cuenta_con_ficha_registra_estados_y_rol(self):
        detalle = self.guardar({
            "tipo": "usuario", "id": None, "version": "", "usuario": "alta_ficticia",
            "clave": self.clave, "activo": True, "personal": False, "persona": self.ficha.pk,
            "roles": [self.rol.pk], "versiones": {str(self.rol.pk): self.version("roles", self.rol)},
        })
        self.assertCountEqual(detalle["campos"], ["usuario", "persona", "roles", "activo", "personal"])
        self.assertIs(detalle["activo"], True)
        self.assertIs(detalle["personal"], False)
        self.assertEqual(detalle["roles_agregados"], [self.rol.pk])
        self.assertFalse(detalle.get("roles_quitados"))
        self.assertNotIn("persona", detalle)

    def test_editar_cuenta_registra_diferencias_y_omite_estados_sin_cambios(self):
        cuenta = Usuario.objects.create_user(username="usuario_anterior")
        comun = Group.objects.create(name="Equipo que conserva")
        nuevo = Group.objects.create(name="Equipo que se agrega")
        cuenta.groups.add(self.rol, comun)
        self.ficha.usuario = cuenta
        self.ficha.save(update_fields=["usuario"])
        detalle = self.guardar({
            "tipo": "usuario", "id": cuenta.pk, "version": self.version("usuarios", cuenta),
            "usuario": "usuario_nuevo", "clave": self.clave, "activo": False, "personal": False,
            "persona": None, "roles": [nuevo.pk, comun.pk],
            "versiones": {str(g.pk): self.version("roles", g) for g in (comun, nuevo)},
        })
        self.assertCountEqual(detalle["campos"], ["usuario", "persona", "roles", "activo", "clave"])
        self.assertIs(detalle["activo"], False)
        self.assertNotIn("personal", detalle)
        self.assertEqual(detalle["roles_agregados"], [nuevo.pk])
        self.assertEqual(detalle["roles_quitados"], [self.rol.pk])
        self.assertNotIn(cuenta.username, LogEntry.objects.get().change_message)

    def test_guardar_rol_sin_cambios_no_indica_modificacion_de_permisos(self):
        respuesta = self.client.post(self.url, {
            "tipo": "rol", "id": self.rol.pk, "version": self.version("roles", self.rol),
            "nombre": self.rol.name, "permisos": [],
        }, content_type="application/json")
        self.assertEqual(respuesta.status_code, 200)
        registro = self.client.get("/api/historial-cambios/").json()["registros"][0]
        self.assertEqual(registro["accion"], "Guardó")
        self.assertFalse(registro["detalles"])

    def test_conflicto_no_agrega_una_entrada(self):
        respuesta = self.client.post(self.url, {
            "tipo": "rol", "id": self.rol.pk, "version": "obsoleta",
            "nombre": self.rol.name, "permisos": [],
        }, content_type="application/json")
        self.assertEqual(respuesta.status_code, 409)
        self.assertFalse(LogEntry.objects.exists())
