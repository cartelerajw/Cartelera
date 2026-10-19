from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import TestCase
from congregacion.models import Persona
from reuniones.models import Reunion, Parte, Asignacion, Apoyo
from predicacion.models import Salida


class HistorialAsignacionesTests(TestCase):
    def setUp(self):
        self.usuario = get_user_model().objects.create_superuser(
            username="historial_ficticio"
        )
        self.persona = Persona.objects.create(nombre="Persona ficticia")
        self.otra = Persona.objects.create(nombre="Persona ficticia")
        self.reunion = Reunion.objects.create(
            fecha="2026-10-18",
            hora="10:00",
            tipo="publica",
            titulo="Programa ficticio",
            acceso_virtual="SECRETO",
        )
        self.parte = Parte.objects.create(
            reunion=self.reunion,
            orden=1,
            titulo="Lectura ficticia",
            texto="NO INCLUIR TEXTO",
        )
        Asignacion.objects.create(parte=self.parte, persona=self.persona, rol="Lector")
        Asignacion.objects.create(
            parte=self.parte, persona=self.otra, rol="Otra persona"
        )
        Apoyo.objects.create(
            reunion=self.reunion, persona=self.persona, funcion="audio"
        )
        Salida.objects.create(
            fecha="2026-10-18",
            hora="09:00",
            modalidad="telefonica",
            conductor=self.persona,
            estado="cancelado",
        )
        self.client.force_login(self.usuario)

    def consultar(self, **params):
        return self.client.get(
            f"/api/personas/{self.persona.pk}/asignaciones/",
            {"desde": "2026-10-01", "hasta": "2026-10-31", **params},
        )

    def test_fuentes_estados_y_privacidad(self):
        r = self.consultar()
        self.assertEqual(r.status_code, 200)
        datos = r.json()
        self.assertEqual(datos["total"], 3)
        self.assertEqual(
            {f["categoria"] for f in datos["resultados"]},
            {"Reunión", "Apoyo", "Predicación"},
        )
        self.assertEqual(
            {f["estado"] for f in datos["resultados"]}, {"borrador", "cancelado"}
        )
        self.assertNotContains(r, "SECRETO")
        self.assertNotContains(r, "NO INCLUIR TEXTO")
        self.assertNotContains(r, "Otra persona")
        self.assertIn("no-store", r["Cache-Control"])

    def test_sesion_y_permisos_por_area(self):
        self.client.logout()
        self.assertEqual(self.consultar().status_code, 403)
        editor = get_user_model().objects.create_user(
            username="editor_historial", is_staff=True
        )
        self.client.force_login(editor)
        self.assertEqual(self.consultar().status_code, 403)
        editor.is_staff = False
        editor.save()
        editor.user_permissions.add(
            *Permission.objects.filter(
                codename__in=["view_persona", "view_salida", "change_salida"]
            )
        )
        self.assertEqual(self.consultar().json()["total"], 1)
        self.assertEqual(self.consultar().json()["areas"], ["Predicación"])

    def test_filtros_y_persona_inexistente(self):
        for params in [
            {"desde": "2026-11-01"},
            {"desde": "2024-01-01"},
            {"pagina": 0},
            {"pagina": "abc"},
        ]:
            self.assertEqual(self.consultar(**params).status_code, 400)
        self.assertEqual(
            self.client.get("/api/personas/999999/asignaciones/").status_code, 404
        )

    def test_paginacion_estable_con_fechas_iguales(self):
        Asignacion.objects.bulk_create(
            [
                Asignacion(parte=self.parte, persona=self.persona, rol=f"Puesto {i}")
                for i in range(60)
            ]
        )
        paginas = [self.consultar(pagina=i).json() for i in (1, 2, 3)]
        ids = [f["id"] for p in paginas for f in p["resultados"]]
        self.assertEqual(len(ids), 63)
        self.assertEqual(len(set(ids)), 63)
        self.assertEqual([p["hay_mas"] for p in paginas], [True, True, False])
