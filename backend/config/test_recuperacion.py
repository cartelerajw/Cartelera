from dataclasses import replace
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.db import connection
from django.test import TestCase

from .instancia import actual


class RecuperacionReunionesTests(TestCase):
    ruta = "/api/permisos/"

    def editor(self, nombre):
        usuario = get_user_model().objects.create_user(username=nombre)
        usuario.user_permissions.set(Permission.objects.filter(
            content_type__app_label="reuniones", codename__regex=r"^(view|add|change)_",
        ))
        usuario.user_permissions.add(Permission.objects.get(
            content_type__app_label="congregacion", codename="view_persona",
        ))
        return usuario

    def setUp(self):
        self.usuario = self.editor("editor_ficticio")
        self.client.force_login(self.usuario)

    def clave(self):
        respuesta = self.client.get(self.ruta)
        self.assertEqual(respuesta.status_code, 200)
        self.assertIn("no-store", respuesta["Cache-Control"])
        clave = respuesta.json()["clave_recuperacion"]
        self.assertRegex(clave, r"^[a-f0-9]{64}$")
        return clave

    def test_estable_por_cuenta_entre_sesiones(self):
        clave = self.clave()
        self.client.logout()
        self.assertEqual(self.client.get(self.ruta).status_code, 403)
        self.client.force_login(self.usuario)
        self.assertEqual(self.clave(), clave)
        self.client.force_login(self.editor("otra_cuenta_ficticia"))
        self.assertNotEqual(self.clave(), clave)

    def test_aislamiento_de_sede_y_base(self):
        clave = self.clave()
        sede = actual()
        for variante in (replace(sede, esquema="sede_otra"), replace(sede, prueba=not sede.prueba)):
            with patch("config.permisos.actual", return_value=variante):
                self.assertNotEqual(self.clave(), clave)
        with patch("config.permisos.connection") as destino:
            destino.settings_dict = {**connection.settings_dict, "NAME": "otra_base_ficticia"}
            self.assertNotEqual(self.clave(), clave)

    def test_solo_con_permiso_efectivo_de_crear_o_editar(self):
        permisos = self.usuario.user_permissions
        completo = self.clave()
        crear = permisos.get(codename="add_reunion")
        editar = permisos.get(codename="change_reunion")
        permisos.remove(editar)
        solo_crear = self.clave()
        permisos.remove(crear)
        self.assertNotIn("clave_recuperacion", self.client.get(self.ruta).json())
        permisos.add(editar)
        solo_editar = self.clave()
        self.assertEqual(len({completo, solo_crear, solo_editar}), 3)
        permisos.remove(permisos.get(codename="view_persona"))
        self.assertNotIn("clave_recuperacion", self.client.get(self.ruta).json())

    def test_perder_publicacion_o_acceso_privado_cambia_la_clave(self):
        permisos = self.usuario.user_permissions
        inicial = self.clave()
        for codigo in ("publicar_reunion", "consultar_acceso_virtual"):
            with self.subTest(codigo=codigo):
                permiso = Permission.objects.get(content_type__app_label="reuniones", codename=codigo)
                permisos.add(permiso)
                ampliada = self.clave()
                permisos.remove(permiso)
                self.assertNotEqual(self.clave(), ampliada)
                self.assertEqual(self.clave(), inicial)


class RecuperacionPredicacionTests(TestCase):
    campo = "clave_recuperacion_salidas"

    def editor(self, nombre):
        usuario = get_user_model().objects.create_user(username=nombre)
        usuario.user_permissions.set(Permission.objects.filter(codename__in=[
            "view_persona", "view_salida", "change_salida", "view_territorio",
            "view_lugar_predicacion",
        ]))
        return usuario

    def setUp(self):
        self.usuario = self.editor("editor_salidas_ficticio")
        self.client.force_login(self.usuario)

    def permisos(self):
        respuesta = self.client.get("/api/permisos/")
        self.assertEqual(respuesta.status_code, 200)
        self.assertIn("no-store", respuesta["Cache-Control"])
        return respuesta.json()

    def test_solo_para_editores_con_acceso_a_catalogos(self):
        datos = self.permisos()
        self.assertRegex(datos[self.campo], r"^[a-f0-9]{64}$")
        self.assertNotIn("clave_recuperacion", datos)
        permisos = self.usuario.user_permissions
        for permiso in list(permisos.all()):
            with self.subTest(permiso=permiso.codename):
                permisos.remove(permiso)
                self.assertNotIn(self.campo, self.permisos())
                permisos.add(permiso)

    def test_separa_secciones_y_permisos_de_edicion(self):
        permisos = self.usuario.user_permissions
        clave = self.permisos()[self.campo]
        permisos.add(*Permission.objects.filter(
            content_type__app_label="reuniones", codename__regex=r"^(view|add|change)_",
        ))
        self.assertEqual(self.permisos()[self.campo], clave)
        reuniones = self.permisos()["clave_recuperacion"]
        self.assertNotEqual(reuniones, clave)
        for codigo in ("add_salida", "publicar_salida", "consultar_informacion_privada",
                       "retirar_salidas", "quitar_salidas_borrador"):
            with self.subTest(codigo=codigo):
                permiso = Permission.objects.get(content_type__app_label="predicacion", codename=codigo)
                permisos.add(permiso)
                datos = self.permisos()
                self.assertNotEqual(datos[self.campo], clave)
                self.assertEqual(datos["clave_recuperacion"], reuniones)
                permisos.remove(permiso)

    def test_estable_por_sesion_aislada_por_sede_y_usuario(self):
        clave = self.permisos()[self.campo]
        self.client.logout()
        self.client.force_login(self.usuario)
        self.assertEqual(self.permisos()[self.campo], clave)
        with patch("config.permisos.actual", return_value=replace(actual(), esquema="otra_sede")):
            self.assertNotEqual(self.permisos()[self.campo], clave)
        self.client.force_login(self.editor("otra_cuenta_salidas"))
        self.assertNotEqual(self.permisos()[self.campo], clave)
