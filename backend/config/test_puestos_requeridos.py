import json
from copy import deepcopy
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.contrib.admin.models import LogEntry
from django.test import TestCase, TransactionTestCase
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from reuniones.models import Reunion, Parte, Asignacion
from reuniones.guia import parte as parte_guia
from congregacion.models import Persona
from .editor_reuniones import documento


class PuestosRequeridosTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_superuser(
            username="puestos_ficticios"
        )
        self.client.force_login(self.user)
        self.persona = Persona.objects.create(nombre="Persona ficticia")
        self.reunion = Reunion.objects.create(
            fecha="2026-11-10", hora="19:30", tipo="entre_semana", titulo="Prueba A02"
        )
        self.parte = Parte.objects.create(
            reunion=self.reunion,
            orden=1,
            titulo="Lectura ficticia",
            tipo_actividad="lectura",
            duracion_minutos=4,
        )
        self.puesto = Asignacion.objects.create(parte=self.parte, rol="Lector")
        self.url = f"/api/editores/reuniones/{self.reunion.pk}/"

    def doc(self):
        return self.client.get(self.url).json()

    def enviar(self, doc, accion="borrador"):
        datos = {
            k: deepcopy(v)
            for k, v in doc.items()
            if k not in ("id", "estado", "version")
        }
        datos["accion"] = accion
        return self.client.put(
            self.url,
            datos,
            content_type="application/json",
            HTTP_IF_MATCH=doc["version"],
        )

    def admin_datos(self):
        return {
            "fecha": "2026-11-10",
            "hora": "19:30",
            "tipo": "entre_semana",
            "titulo": "Prueba A02",
            "notas": "",
            "estado": "publicado",
            "_save": "Guardar",
            "partes-TOTAL_FORMS": "1",
            "partes-INITIAL_FORMS": "1",
            "partes-MIN_NUM_FORMS": "0",
            "partes-MAX_NUM_FORMS": "1000",
            "partes-0-id": self.parte.pk,
            "partes-0-reunion": self.reunion.pk,
            "partes-0-orden": "1",
            "partes-0-seccion": "",
            "partes-0-tipo_actividad": "lectura",
            "partes-0-titulo": "Lectura ficticia",
            "partes-0-texto": "",
            "partes-0-duracion_minutos": "4",
            "apoyos-TOTAL_FORMS": "0",
            "apoyos-INITIAL_FORMS": "0",
            "apoyos-MIN_NUM_FORMS": "0",
            "apoyos-MAX_NUM_FORMS": "1000",
        }

    def test_borradores_tres_estados_y_reapertura(self):
        for estado in [True, False, None]:
            d = self.doc()
            d["partes"][0]["asignaciones"][0]["requerido"] = estado
            r = self.enviar(d)
            self.assertEqual(r.status_code, 200, r.content)
            self.assertIs(
                self.doc()["partes"][0]["asignaciones"][0]["requerido"], estado
            )
            self.assertIsNone(self.doc()["partes"][0]["asignaciones"][0]["persona"])

    def test_matriz_de_publicacion(self):
        for requerido, persona, status in [
            (None, None, 200),
            (None, self.persona, 200),
            (True, None, 400),
            (False, None, 200),
            (True, self.persona, 200),
            (False, self.persona, 200),
        ]:
            Reunion.objects.filter(pk=self.reunion.pk).update(estado="borrador")
            Asignacion.objects.filter(pk=self.puesto.pk).update(
                requerido=requerido, persona=persona
            )
            r = self.enviar(self.doc(), "publicar")
            self.assertEqual(r.status_code, status, r.content)
            if status == 400:
                self.assertContains(r, "Actividad 1", status_code=400)
                self.assertContains(r, "Puesto 1 (Lector)", status_code=400)
                self.reunion.refresh_from_db()
                self.assertEqual(self.reunion.estado, "borrador")
            else:
                self.assertEqual(r.json()["estado"], "publicado")
            self.puesto.refresh_from_db()
            self.assertIs(self.puesto.requerido, requerido)

    def test_omision_conserva_clasificacion_y_nuevo_sin_campo_es_null(self):
        self.puesto.requerido = False
        self.puesto.save()
        d = self.doc()
        d["partes"][0]["asignaciones"][0].pop("requerido")
        r = self.enviar(d)
        self.assertEqual(r.status_code, 200)
        self.puesto.refresh_from_db()
        self.assertIs(self.puesto.requerido, False)
        d = self.doc()
        d["partes"][0]["asignaciones"].append({"rol": "Ayudante", "persona": None})
        self.assertEqual(self.enviar(d).status_code, 200)
        self.assertIsNone(Asignacion.objects.get(rol="Ayudante").requerido)
        self.assertEqual(self.enviar(self.doc(), "publicar").status_code, 200)
        self.assertIsNone(Asignacion.objects.get(rol="Ayudante").requerido)

    def test_auditoria_anterior_nuevo_autor_y_asignacion(self):
        self.test_borradores_tres_estados_y_reapertura()
        cambios = []
        for log in LogEntry.objects.filter(object_id=str(self.puesto.pk)).order_by(
            "pk"
        ):
            if log.change_message.startswith("["):
                for e in json.loads(log.change_message):
                    if "clasificacion" in e:
                        cambios.append(e["clasificacion"])
                        self.assertEqual(log.user_id, self.user.pk)
                        self.assertEqual(log.object_repr, f"Puesto {self.puesto.pk}")
        self.assertEqual(
            cambios,
            [
                {"anterior": None, "nuevo": True},
                {"anterior": True, "nuevo": False},
                {"anterior": False, "nuevo": None},
            ],
        )

    def test_correccion_publicada_no_reemplaza_si_es_invalida(self):
        self.puesto.requerido = False
        self.puesto.save()
        self.assertEqual(self.enviar(self.doc(), "publicar").status_code, 200)
        d = self.doc()
        d["titulo"] = "Corrección ficticia"
        d["partes"][0]["asignaciones"][0]["requerido"] = True
        self.assertEqual(self.enviar(d, "corregir").status_code, 400)
        self.reunion.refresh_from_db()
        self.assertEqual(self.reunion.titulo, "Prueba A02")
        self.assertEqual(self.reunion.estado, "publicado")
        d["partes"][0]["asignaciones"][0]["persona"] = self.persona.pk
        self.assertEqual(self.enviar(d, "corregir").status_code, 200)

    def test_conflicto_incluye_clasificacion(self):
        d = self.doc()
        Asignacion.objects.filter(pk=self.puesto.pk).update(requerido=True)
        self.assertEqual(self.enviar(d).status_code, 409)
        self.puesto.refresh_from_db()
        self.assertIs(self.puesto.requerido, True)

    def test_panel_publicacion_misma_regla(self):
        url = f"/api/panel/reuniones/{self.reunion.pk}/"
        data = {
            k: v
            for k, v in self.admin_datos().items()
            if not k.startswith(("partes-", "apoyos-", "_"))
        }
        for valor, status in [(None, 200), (True, 400), (False, 200)]:
            Reunion.objects.filter(pk=self.reunion.pk).update(estado="borrador")
            self.puesto.requerido = valor
            self.puesto.save()
            v = self.client.get("/api/panel/reuniones/").json()["registros"][0][
                "version"
            ]
            r = self.client.put(
                url, data, content_type="application/json", HTTP_IF_MATCH=v
            )
            self.assertEqual(r.status_code, status, r.content)
            self.reunion.refresh_from_db()
            self.assertEqual(self.reunion.estado, "publicado" if status == 200 else "borrador")
            self.puesto.refresh_from_db()
            self.assertIs(self.puesto.requerido, valor)

    def test_admin_publicacion_misma_regla(self):
        for valor, redireccion in [(None, True), (True, False), (False, True)]:
            Reunion.objects.filter(pk=self.reunion.pk).update(estado="borrador")
            self.puesto.requerido = valor
            self.puesto.save()
            r = self.client.post(
                f"/admin/reuniones/reunion/{self.reunion.pk}/change/",
                {
                    **self.admin_datos(),
                    "version_admin": self.client.get(
                        f"/admin/reuniones/reunion/{self.reunion.pk}/change/"
                    )
                    .context["adminform"]
                    .form["version_admin"]
                    .value(),
                },
            )
            self.assertEqual(r.status_code, 302 if redireccion else 200)
            if not redireccion:
                self.assertContains(r, "Puesto 1 (Lector)")
            self.reunion.refresh_from_db()
            self.assertEqual(
                self.reunion.estado, "publicado" if redireccion else "borrador"
            )
            self.puesto.refresh_from_db()
            self.assertIs(self.puesto.requerido, valor)

    def test_admin_clasifica_en_actividad_y_audita(self):
        datos = {
            "reunion": self.reunion.pk,
            "orden": 1,
            "seccion": "",
            "tipo_actividad": "lectura",
            "titulo": "Lectura ficticia",
            "texto": "",
            "duracion_minutos": 4,
            "_save": "Guardar",
            "asignaciones-TOTAL_FORMS": "1",
            "asignaciones-INITIAL_FORMS": "1",
            "asignaciones-MIN_NUM_FORMS": "0",
            "asignaciones-MAX_NUM_FORMS": "1000",
            "asignaciones-0-id": self.puesto.pk,
            "asignaciones-0-parte": self.parte.pk,
            "asignaciones-0-rol": "Lector",
            "asignaciones-0-persona": "",
            "asignaciones-0-requerido": "true",
        }
        datos["version_admin"] = (
            self.client.get(f"/admin/reuniones/parte/{self.parte.pk}/change/")
            .context["adminform"]
            .form["version_admin"]
            .value()
        )
        r = self.client.post(f"/admin/reuniones/parte/{self.parte.pk}/change/", datos)
        self.assertEqual(r.status_code, 302)
        self.puesto.refresh_from_db()
        self.assertIs(self.puesto.requerido, True)
        self.assertTrue(
            LogEntry.objects.filter(
                object_id=str(self.puesto.pk),
                change_message__contains='"clasificacion"',
            ).exists()
        )
        limitado = get_user_model().objects.create_user(
            username="admin_parcial_ficticio", is_staff=True
        )
        limitado.user_permissions.set(
            Permission.objects.filter(
                codename__in=[
                    "view_parte",
                    "change_parte",
                    "view_asignacion",
                    "change_asignacion",
                    "view_persona",
                ]
            )
        )
        self.client.force_login(limitado)
        datos["asignaciones-0-requerido"] = "false"
        datos["version_admin"] = (
            self.client.get(f"/admin/reuniones/parte/{self.parte.pk}/change/")
            .context["adminform"]
            .form["version_admin"]
            .value()
        )
        r = self.client.post(f"/admin/reuniones/parte/{self.parte.pk}/change/", datos)
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, "Necesitas permiso de edición de la reunión")
        self.puesto.refresh_from_db()
        self.assertIs(self.puesto.requerido, True)

    def test_permiso_panel_clasificacion_y_widget(self):
        u = get_user_model().objects.create_user(username="editor_parcial_ficticio")
        u.user_permissions.set(
            Permission.objects.filter(
                codename__in=[
                    "view_asignacion",
                    "change_asignacion",
                    "view_parte",
                    "view_persona",
                ]
            )
        )
        self.client.force_login(u)
        cat = self.client.get("/api/panel/asignaciones/").json()
        r = cat["registros"][0]
        campo = next(c for c in cat["campos"] if c["nombre"] == "requerido")
        self.assertEqual(campo["tipo"], "select")
        self.assertEqual(
            [o["etiqueta"] for o in campo["opciones"]], ["Por definir", "Sí", "No"]
        )
        data = {**r["datos"], "requerido": "false"}
        result = self.client.put(
            f"/api/panel/asignaciones/{self.puesto.pk}/",
            data,
            content_type="application/json",
            HTTP_IF_MATCH=r["version"],
        )
        self.assertEqual(result.status_code, 403)
        self.puesto.refresh_from_db()
        self.assertIsNone(self.puesto.requerido)
        u.user_permissions.add(
            Permission.objects.get(
                content_type__app_label="reuniones", codename="change_reunion"
            )
        )
        self.client.force_login(u)
        self.assertEqual(
            self.client.put(
                f"/api/panel/asignaciones/{self.puesto.pk}/",
                data,
                content_type="application/json",
                HTTP_IF_MATCH=r["version"],
            ).status_code,
            200,
        )

    def test_reutilizacion_panel_conserva_clasificacion_sin_persona(self):
        self.puesto.requerido = True
        self.puesto.persona = self.persona
        self.puesto.save()
        datos = {
            "fecha": "2026-11-17",
            "hora": "19:30",
            "tipo": "entre_semana",
            "titulo": "Copia ficticia",
            "notas": "",
            "estado": "borrador",
            "usa_imagenes": False,
        }
        r = self.client.post(
            f"/api/panel/reuniones/?base={self.reunion.pk}",
            datos,
            content_type="application/json",
        )
        self.assertEqual(r.status_code, 201, r.content)
        nuevo = Asignacion.objects.get(parte__reunion_id=r.json()["registro"]["id"])
        self.assertTrue(nuevo.requerido)
        self.assertIsNone(nuevo.persona_id)
        self.puesto.refresh_from_db()
        self.assertEqual(self.puesto.persona_id, self.persona.pk)

    def test_guia_no_infiere_obligatoriedad(self):
        p = parte_guia("Apertura", "oracion", "Oración inicial", roles=["Oración"])
        self.assertIsNone(p["asignaciones"][0]["requerido"])


class MigracionPuestosTests(TransactionTestCase):
    anterior = (
        "reuniones",
        "0002_alter_reunion_options_parte_duracion_minutos_and_more",
    )
    nueva = ("reuniones", "0003_asignacion_requerido")

    def test_migracion_aditiva_preserva_historicos_y_estados(self):
        executor = MigrationExecutor(connection)
        executor.migrate([self.anterior])
        try:
            apps = executor.loader.project_state([self.anterior]).apps
            R = apps.get_model("reuniones", "Reunion")
            P = apps.get_model("reuniones", "Parte")
            A = apps.get_model("reuniones", "Asignacion")
            PersonaVieja = apps.get_model("congregacion", "Persona")
            persona = PersonaVieja.objects.create(nombre="Histórico ficticio")
            for estado in ["borrador", "publicado"]:
                r = R.objects.create(
                    fecha="2026-11-10",
                    hora="19:30",
                    tipo="entre_semana",
                    titulo="Histórico ficticio",
                    estado=estado,
                )
                p = P.objects.create(reunion=r, orden=1, titulo="Parte ficticia")
                A.objects.create(parte=p, rol="Lector", persona=persona)
                A.objects.create(parte=p, rol="Auxiliar", persona=None)
            antes = list(A.objects.order_by("pk").values())
            estados = list(R.objects.order_by("pk").values("id", "estado"))
            executor = MigrationExecutor(connection)
            executor.migrate([self.nueva])
            apps = executor.loader.project_state([self.nueva]).apps
            nuevo = apps.get_model("reuniones", "Asignacion")
            r_nuevo = apps.get_model("reuniones", "Reunion")
            despues = list(nuevo.objects.order_by("pk").values())
            self.assertTrue(all(f.pop("requerido") is None for f in despues))
            self.assertEqual(antes, despues)
            self.assertEqual(
                estados, list(r_nuevo.objects.order_by("pk").values("id", "estado"))
            )
        finally:
            executor = MigrationExecutor(connection)
            executor.migrate(executor.loader.graph.leaf_nodes())
