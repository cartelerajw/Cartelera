from datetime import timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import TestCase
from django.utils import timezone

from congregacion.models import Persona
from predicacion.models import Lugar, Salida, Territorio, TrabajoTerritorial, Campania
from .mapa import PERMISOS_MAPA


class MapaTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.hoy = timezone.localdate()
        cls.editor = get_user_model().objects.create_user(
            username="mapa_editor", is_staff=True
        )
        cls.editor.user_permissions.add(
            *Permission.objects.filter(
                content_type__app_label="predicacion",
                codename__in=[p.split(".")[1] for p in PERMISOS_MAPA],
            )
        )
        cls.territorio = Territorio.objects.create(
            codigo="Ficticio", enlace_casa="https://example.com/privado"
        )
        cls.sin_datos = Territorio.objects.create(codigo="Sin datos")
        Territorio.objects.create(codigo="Inactivo", activo=False)
        persona = Persona.objects.create(nombre="Persona ficticia")
        lugar = Lugar.objects.create(nombre="Lugar ficticio")
        for estado in ("publicado", "publicado", "borrador", "cancelado"):
            salida = Salida.objects.create(
                fecha=cls.hoy,
                hora="09:00",
                lugar=lugar,
                conductor=persona,
                estado=estado,
                notas_privadas="NO_PUBLICAR",
            )
            salida.territorios.add(cls.territorio)
        salida = Salida.objects.create(
            fecha=cls.hoy + timedelta(days=50),
            hora="09:00",
            lugar=lugar,
            conductor=persona,
            estado="publicado",
        )
        salida.territorios.add(cls.territorio)
        for dias in (10, 40, -5):
            TrabajoTerritorial.objects.create(
                territorio=cls.territorio,
                fecha=cls.hoy - timedelta(days=dias),
                notas="NO_PUBLICAR",
            )

    def test_resumen_distingue_planificacion_trabajo_y_ausencia_de_datos(self):
        self.client.force_login(self.editor)
        respuesta = self.client.get(
            "/api/territorios/actividad/",
            {"desde": self.hoy.isoformat(), "hasta": self.hoy.isoformat()},
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertIn("no-store", respuesta["Cache-Control"])
        datos = {r["id"]: r for r in respuesta.json()["resultados"]}
        self.assertEqual(len(datos), 2)
        self.assertEqual(datos[self.territorio.pk]["salidas_publicadas"], 2)
        self.assertEqual(datos[self.territorio.pk]["dias_sin_registro"], 10)
        self.assertEqual(
            datos[self.territorio.pk]["ultimo_trabajo"],
            (self.hoy - timedelta(days=10)).isoformat(),
        )
        self.assertIsNone(datos[self.sin_datos.pk]["ultimo_trabajo"])
        self.assertEqual(datos[self.sin_datos.pk]["salidas_publicadas"], 0)
        self.assertNotContains(respuesta, "NO_PUBLICAR")
        self.assertNotContains(respuesta, "example.com")

    def test_exige_permisos_operativos_sin_exigir_administracion(self):
        self.assertEqual(
            self.client.get("/api/territorios/actividad/").status_code, 403
        )
        limitado = get_user_model().objects.create_user(
            username="mapa_limitado", is_staff=True
        )
        self.client.force_login(limitado)
        self.assertFalse(self.client.get("/api/permisos/").json()["mapa_actividad"])
        self.assertEqual(
            self.client.get("/api/territorios/actividad/").status_code, 403
        )
        limitado.user_permissions.set(self.editor.user_permissions.all())
        limitado.is_staff = False
        limitado.save()
        self.assertEqual(
            self.client.get("/api/territorios/actividad/").status_code, 200
        )
        self.client.force_login(self.editor)
        self.assertTrue(self.client.get("/api/permisos/").json()["mapa_actividad"])

    def test_valida_periodo_y_no_expone_metricas_en_catalogo_publico(self):
        self.client.force_login(self.editor)
        for query in (
            {"desde": "incorrecta"},
            {"desde": "2026-10-13", "hasta": "2026-10-12"},
            {"desde": "2020-01-01", "hasta": "2026-01-01"},
        ):
            self.assertEqual(
                self.client.get("/api/territorios/actividad/", query).status_code, 400
            )
        self.client.logout()
        respuesta = self.client.get("/api/territorios/")
        self.assertEqual(respuesta.status_code, 200)
        self.assertNotContains(respuesta, "salidas_publicadas")
        self.assertNotContains(respuesta, "ultimo_trabajo")

    def test_campanias_solo_con_permiso_y_sin_confundir_cobertura(self):
        campania = Campania.objects.create(
            nombre="Campaña ficticia", inicio=self.hoy, fin=self.hoy
        )
        campania.territorios.add(self.territorio)
        self.client.force_login(self.editor)
        self.assertEqual(
            self.client.get("/api/territorios/actividad/").json()["campanias"], []
        )
        self.editor.user_permissions.add(
            Permission.objects.get(
                content_type__app_label="predicacion", codename="view_campania"
            )
        )
        respuesta = self.client.get("/api/territorios/actividad/").json()
        self.assertCountEqual(respuesta["campanias"][0]["territorios"], [self.territorio.pk, self.sin_datos.pk])
        self.assertEqual(respuesta["campanias"][0]["nombre"], "Campaña ficticia")
