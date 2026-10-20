"""C01: misma política en consulta privada, editor, panel, Admin y auditoría."""

from copy import deepcopy

from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import TestCase

from congregacion.models import Persona
from reuniones.models import Reunion, Parte, Asignacion
from .editor_reuniones import documento


class PrivacidadReunionesTests(TestCase):
    secreto = "MARCADOR_PRIVADO_NO_DIVULGAR"

    def setUp(self):
        self.reunion = Reunion.objects.create(
            fecha="2026-11-10",
            hora="19:30",
            tipo="entre_semana",
            titulo="Programa ficticio",
            acceso_virtual=self.secreto,
        )
        self.persona = Persona.objects.create(nombre="Persona ficticia")
        self.parte = Parte.objects.create(
            reunion=self.reunion,
            orden=1,
            titulo="Actividad ficticia",
            tipo_actividad="lectura",
            duracion_minutos=4,
        )
        Asignacion.objects.create(
            parte=self.parte, rol="Estudiante", persona=self.persona
        )
        self.reunion.refresh_from_db()
        self.lecturas = ["view_reunion", "view_parte", "view_asignacion", "view_apoyo"]
        self.escrituras = [
            f"{a}_{m}"
            for a in ["add", "change"]
            for m in ["reunion", "parte", "asignacion", "apoyo"]
        ]
        self.editor_url = f"/api/editores/reuniones/{self.reunion.pk}/"
        self.privado_url = f"/api/privado/reuniones/{self.reunion.pk}/"
        self.admin_url = f"/admin/reuniones/reunion/{self.reunion.pk}/change/"

    def usuario(self, nombre, editor=False, privado=False, staff=False, lectura=True):
        user = get_user_model().objects.create_user(username=nombre, is_staff=staff)
        codenames = (self.lecturas if lectura else []) + (
            self.escrituras if editor else []
        )
        if privado:
            codenames = codenames + ["consultar_acceso_virtual"]
        user.user_permissions.set(
            Permission.objects.filter(
                content_type__app_label="reuniones", codename__in=codenames
            )
        )
        if lectura:
            user.user_permissions.add(
                Permission.objects.get(
                    content_type__app_label="congregacion", codename="view_persona"
                )
            )
        return user

    def datos(self):
        return {
            "fecha": "2026-11-10",
            "hora": "19:30",
            "tipo": "entre_semana",
            "titulo": "Programa modificado",
            "notas": "",
            "usa_imagenes": False,
            "partes": [
                {
                    "id": self.parte.pk,
                    "seccion": "",
                    "tipo_actividad": "lectura",
                    "titulo": "Actividad ficticia",
                    "texto": "",
                    "duracion_minutos": 4,
                    "asignaciones": list(
                        self.parte.asignaciones.values("id", "rol", "persona")
                    ),
                }
            ],
            "apoyos": [],
            "accion": "borrador",
        }

    def enviar_editor(self, datos=None):
        return self.client.put(
            self.editor_url,
            datos or self.datos(),
            content_type="application/json",
            HTTP_IF_MATCH=documento(self.reunion)["version"],
        )

    def datos_panel(self):
        return {
            "fecha": "2026-11-10",
            "hora": "19:30",
            "tipo": "entre_semana",
            "titulo": "Cambio desde panel",
            "notas": "",
            "usa_imagenes": False,
            "estado": "borrador",
        }

    def enviar_panel(self, datos):
        r = self.client.get("/api/panel/reuniones/").json()
        version = next(
            x["version"] for x in r["registros"] if x["id"] == self.reunion.pk
        )
        return self.client.put(
            f"/api/panel/reuniones/{self.reunion.pk}/",
            datos,
            content_type="application/json",
            HTTP_IF_MATCH=version,
        )

    def datos_admin(self):
        return {
            "version_admin": self.client.get(self.admin_url)
            .context["adminform"]
            .form["version_admin"]
            .value(),
            **self.datos_panel(),
            "_save": "Guardar",
            "partes-TOTAL_FORMS": "1",
            "partes-INITIAL_FORMS": "1",
            "partes-MIN_NUM_FORMS": "0",
            "partes-MAX_NUM_FORMS": "1000",
            "partes-0-id": str(self.parte.pk),
            "partes-0-reunion": str(self.reunion.pk),
            "partes-0-orden": "1",
            "partes-0-seccion": "",
            "partes-0-tipo_actividad": "lectura",
            "partes-0-duracion_minutos": "4",
            "partes-0-titulo": "Actividad ficticia",
            "partes-0-texto": "",
            "apoyos-TOTAL_FORMS": "0",
            "apoyos-INITIAL_FORMS": "0",
            "apoyos-MIN_NUM_FORMS": "0",
            "apoyos-MAX_NUM_FORMS": "1000",
        }

    def assert_preservado(self):
        self.reunion.refresh_from_db()
        self.assertEqual(self.reunion.acceso_virtual, self.secreto)

    def test_anonimo_y_autenticado_sin_permisos(self):
        for user in [None, self.usuario("sin_permisos", lectura=False)]:
            if user:
                self.client.force_login(user)
            for url in [self.editor_url, self.privado_url, "/api/panel/reuniones/"]:
                r = self.client.get(url)
                self.assertEqual(r.status_code, 403)
                self.assertNotContains(r, self.secreto, status_code=403)

    def test_lectura_y_editor_sin_privado_omiten_en_todas_las_respuestas(self):
        for es_editor in [False, True]:
            user = self.usuario(
                f"sin_privado_{es_editor}", editor=es_editor, staff=True
            )
            self.client.force_login(user)
            for url in [
                self.editor_url,
                "/api/editores/reuniones/",
                "/api/panel/reuniones/",
                self.admin_url,
            ]:
                r = self.client.get(url)
                self.assertEqual(r.status_code, 200)
                self.assertNotContains(r, self.secreto)
                if url == self.admin_url:
                    self.assertNotIn(
                        "acceso_virtual", r.context["adminform"].form.fields
                    )
                elif url == self.editor_url:
                    self.assertNotIn("acceso_virtual", r.json())
                elif url == "/api/panel/reuniones/":
                    self.assertNotIn(
                        "acceso_virtual", r.json()["registros"][0]["datos"]
                    )
                    self.assertNotIn(
                        "acceso_virtual", [f["nombre"] for f in r.json()["campos"]]
                    )
                    self.assertNotIn("acceso_virtual", r.json()["iniciales"])
            self.assertEqual(self.client.get(self.privado_url).status_code, 403)

    def test_permiso_privado_de_lectura_no_concede_escritura(self):
        user = self.usuario("lector_privado", privado=True)
        self.client.force_login(user)
        self.assertEqual(
            self.client.get(self.privado_url).json()["acceso_virtual"], self.secreto
        )
        self.assertEqual(
            self.client.get(self.editor_url).json()["acceso_virtual"], self.secreto
        )
        self.assertEqual(
            self.enviar_editor({**self.datos(), "acceso_virtual": "OTRO"}).status_code,
            403,
        )
        self.assert_preservado()

    def test_solo_permiso_privado_consulta_publicado_no_abre_editor(self):
        self.reunion.estado = "publicado"
        self.reunion.save()
        self.client.force_login(
            self.usuario("solo_privado", privado=True, lectura=False)
        )
        self.assertEqual(self.client.get(self.privado_url).status_code, 200)
        self.assertEqual(self.client.get(self.editor_url).status_code, 403)

    def test_editor_sin_privado_omite_y_conserva_valor(self):
        self.client.force_login(self.usuario("editor", editor=True))
        r = self.enviar_editor()
        self.assertEqual(r.status_code, 200, r.content)
        self.assertNotIn("acceso_virtual", r.json())
        self.assert_preservado()
        self.assertEqual(self.reunion.titulo, "Programa modificado")

    def test_sin_privado_rechaza_envio_explicito_incluso_vacio_o_igual(self):
        self.client.force_login(self.usuario("editor_explicito", editor=True))
        for valor in ["", None, self.secreto, "INTENTO_SECRETO"]:
            d = {**self.datos(), "acceso_virtual": valor}
            for url, metodo in [
                (self.editor_url, "put"),
                ("/api/editores/reuniones/", "post"),
                ("/api/editores/reuniones/previsualizar/", "post"),
            ]:
                r = getattr(self.client, metodo)(
                    url,
                    d,
                    content_type="application/json",
                    HTTP_IF_MATCH=documento(self.reunion)["version"],
                )
                self.assertEqual(r.status_code, 403)
                self.assertNotContains(r, "INTENTO_SECRETO", status_code=403)
                self.assertNotContains(r, self.secreto, status_code=403)
        self.assert_preservado()

    def test_editor_privado_modifica_omite_y_borra_explicitamente(self):
        self.client.force_login(
            self.usuario("editor_privado", editor=True, privado=True)
        )
        self.assertEqual(self.enviar_editor().status_code, 200)
        self.assert_preservado()
        r = self.enviar_editor({**self.datos(), "acceso_virtual": "NUEVO_PRIVADO"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["acceso_virtual"], "NUEVO_PRIVADO")
        self.reunion.refresh_from_db()
        self.assertEqual(
            self.enviar_editor({**self.datos(), "acceso_virtual": ""}).status_code, 200
        )
        self.reunion.refresh_from_db()
        self.assertEqual(self.reunion.acceso_virtual, "")

    def test_crear_sin_campo_y_no_filtrar_en_previa_publico_o_auditoria(self):
        self.client.force_login(self.usuario("creador", editor=True))
        d = deepcopy(self.datos())
        d["partes"][0].pop("id")
        d["partes"][0]["asignaciones"][0].pop("id")
        r = self.client.post(
            "/api/editores/reuniones/", d, content_type="application/json"
        )
        self.assertEqual(r.status_code, 201, r.content)
        self.assertNotIn("acceso_virtual", r.json())
        self.assertEqual(Reunion.objects.get(pk=r.json()["id"]).acceso_virtual, "")
        self.assertEqual(
            self.client.post(
                "/api/editores/reuniones/previsualizar/",
                self.datos(),
                content_type="application/json",
            ).status_code,
            200,
        )
        self.client.force_login(
            self.usuario("previa_privada", editor=True, privado=True)
        )
        r = self.client.post(
            "/api/editores/reuniones/previsualizar/",
            {**self.datos(), "acceso_virtual": self.secreto},
            content_type="application/json",
        )
        self.assertEqual(r.status_code, 200)
        self.assertNotContains(r, self.secreto)
        self.assertNotIn("acceso_virtual", r.json())
        self.reunion.estado = "publicado"
        self.reunion.save()
        self.client.logout()
        for url in [
            "/api/reuniones/?desde=2026-11-10&hasta=2026-11-10",
            "/api/reuniones/siguiente/?tipo=entre_semana",
        ]:
            self.assertNotContains(self.client.get(url), self.secreto)
        self.assertTrue(
            all(
                self.secreto not in (e.change_message + e.object_repr)
                for e in LogEntry.objects.all()
            )
        )

    def test_panel_omision_preserva_y_envio_explicito_rechaza(self):
        self.client.force_login(self.usuario("panel", editor=True))
        self.assertEqual(self.enviar_panel(self.datos_panel()).status_code, 200)
        self.assert_preservado()
        r = self.enviar_panel({**self.datos_panel(), "acceso_virtual": "INTENTO"})
        self.assertEqual(r.status_code, 403)
        self.assert_preservado()
        r = self.client.post(
            "/api/panel/reuniones/",
            {**self.datos_panel(), "acceso_virtual": "INTENTO"},
            content_type="application/json",
        )
        self.assertEqual(r.status_code, 403)

    def test_panel_privado_modifica_y_omision_preserva(self):
        self.client.force_login(
            self.usuario("panel_privado", editor=True, privado=True)
        )
        self.assertEqual(self.enviar_panel(self.datos_panel()).status_code, 200)
        self.assert_preservado()
        r = self.enviar_panel({**self.datos_panel(), "acceso_virtual": "PRIVADO_PANEL"})
        self.assertEqual(r.status_code, 200)
        self.assertEqual(
            r.json()["registro"]["datos"]["acceso_virtual"], "PRIVADO_PANEL"
        )

    def test_admin_omision_preserva_con_o_sin_permiso_y_no_audita_secreto(self):
        for privado in [False, True]:
            self.client.force_login(
                self.usuario(
                    f"admin_{privado}", editor=True, privado=privado, staff=True
                )
            )
            r = self.client.post(self.admin_url, self.datos_admin())
            self.assertEqual(
                r.status_code,
                302,
                str(r.context and r.context["adminform"].form.errors),
            )
            self.assert_preservado()
        self.assertTrue(
            all(
                self.secreto not in (e.change_message + e.object_repr)
                for e in LogEntry.objects.all()
            )
        )

    def test_admin_envio_explicito_sin_permiso_rechaza_y_con_permiso_funciona(self):
        self.client.force_login(
            self.usuario("admin_no_privado", editor=True, staff=True)
        )
        self.assertEqual(
            self.client.post(
                self.admin_url, {**self.datos_admin(), "acceso_virtual": "INTENTO"}
            ).status_code,
            403,
        )
        self.assert_preservado()
        self.client.force_login(
            self.usuario("admin_privado", editor=True, privado=True, staff=True)
        )
        r = self.client.post(
            self.admin_url, {**self.datos_admin(), "acceso_virtual": "PRIVADO_ADMIN"}
        )
        self.assertEqual(r.status_code, 302)
        self.reunion.refresh_from_db()
        self.assertEqual(self.reunion.acceso_virtual, "PRIVADO_ADMIN")
        for e in LogEntry.objects.all():
            self.assertNotIn("PRIVADO_ADMIN", e.change_message + e.object_repr)
            self.assertNotIn("acceso virtual (privado)", e.change_message.casefold())
        self.client.force_login(self.usuario("lector_historial", staff=True))
        historial = self.client.get(
            f"/admin/reuniones/reunion/{self.reunion.pk}/history/"
        )
        self.assertEqual(historial.status_code, 200)
        self.assertNotContains(historial, "PRIVADO_ADMIN")
        self.assertNotContains(historial, "Acceso virtual (privado)")

    def test_versiones_cubren_cambios_privados_sin_devolver_el_campo(self):
        self.client.force_login(self.usuario("editor_version", editor=True))
        version_editor = self.client.get(self.editor_url).json()["version"]
        version_panel = self.client.get("/api/panel/reuniones/").json()["registros"][0][
            "version"
        ]
        Reunion.objects.filter(pk=self.reunion.pk).update(
            acceso_virtual="SECRETO_CAMBIADO"
        )
        for url, datos, version in [
            (self.editor_url, self.datos(), version_editor),
            (
                f"/api/panel/reuniones/{self.reunion.pk}/",
                self.datos_panel(),
                version_panel,
            ),
        ]:
            r = self.client.put(
                url, datos, content_type="application/json", HTTP_IF_MATCH=version
            )
            self.assertEqual(r.status_code, 409)
            self.assertNotContains(r, "SECRETO_CAMBIADO", status_code=409)
        self.reunion.refresh_from_db()
        self.assertEqual(self.reunion.acceso_virtual, "SECRETO_CAMBIADO")

    def test_panel_reutiliza_sin_copiar_privado_y_rechaza_envio_explicito(self):
        self.client.force_login(self.usuario("base_panel", editor=True))
        url = f"/api/panel/reuniones/?base={self.reunion.pk}"
        datos = {**self.datos_panel(), "fecha": "2026-11-17"}
        r = self.client.post(
            url, {**datos, "acceso_virtual": "INTENTO"}, content_type="application/json"
        )
        self.assertEqual(r.status_code, 403)
        r = self.client.post(url, datos, content_type="application/json")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertNotIn("acceso_virtual", r.json()["registro"]["datos"])
        self.assertEqual(
            Reunion.objects.get(pk=r.json()["registro"]["id"]).acceso_virtual, ""
        )
        self.assert_preservado()

    def test_admin_impide_inferir_el_secreto_mediante_filtros_de_url(self):
        self.client.force_login(self.usuario("admin_filtros", editor=True, staff=True))
        for modelo, campo in [
            ("reunion", "acceso_virtual__icontains"),
            ("parte", "reunion__acceso_virtual__icontains"),
            ("apoyo", "reunion__acceso_virtual__icontains"),
        ]:
            r = self.client.get(f"/admin/reuniones/{modelo}/", {campo: "MARCADOR"})
            self.assertEqual(r.status_code, 400)
            self.assertNotContains(r, self.secreto, status_code=400)
