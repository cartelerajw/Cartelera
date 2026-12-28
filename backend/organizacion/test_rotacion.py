from datetime import date, timedelta

from django.contrib.admin.models import LogEntry
from django.contrib.auth.models import Permission, User
from django.core.exceptions import ValidationError
from django.test import Client, TestCase, TransactionTestCase

from congregacion.models import Grupo, Persona
from .models import Agasajo, Limpieza
from .rotacion import nombre_grupo, proponer


class RotacionTests(TestCase):
    def setUp(self):
        self.personas = [Persona.objects.create(nombre=f"Persona FICTICIA {n}") for n in range(2)]
        self.grupos = [Grupo.objects.create(
            nombre=f"Grupo {n}", superintendente=self.personas[0], auxiliar=self.personas[1]
        ) for n in range(1, 6)]
        self.user = User.objects.create_user("editor_ficticio_rotacion")
        self.user.user_permissions.set(Permission.objects.filter(
            content_type__app_label="organizacion",
            codename__in=["view_limpieza", "add_limpieza", "change_limpieza"],
        ))
        self.user.user_permissions.add(Permission.objects.get(
            content_type__app_label="congregacion", codename="view_grupo"
        ))
        self.client.force_login(self.user)

    def datos(self, inicio="2026-11-23", fin="2026-11-29", grupo=None):
        return dict(inicio=inicio, fin=fin, grupo=grupo or self.grupos[1].pk,
                    estado="borrador", notas="ENSAYO FICTICIO")

    def test_ciclos_publicos_y_excepciones_sin_crear_registros(self):
        visitante = Client()
        limpieza = visitante.get("/api/limpieza/", {"desde": "2026-12-07", "hasta": "2027-01-10"}).json()
        agasajo = visitante.get("/api/agasajo/", {"desde": "2026-11-29", "hasta": "2027-01-03"}).json()
        self.assertEqual([r["grupo"] for r in limpieza["resultados"]], [f"Grupo {n}" for n in (4, 5, 1, 2, 3)])
        self.assertEqual([r["grupo"] for r in agasajo["resultados"]], [f"Grupo {n}" for n in (1, 4, 3, 5, 2, 1)])
        self.assertEqual(limpieza["resultados"][3]["fin"], "2027-01-03")
        self.assertFalse(Limpieza.objects.exists())
        self.assertFalse(Agasajo.objects.exists())
        excepcion = Agasajo.objects.create(fecha="2026-12-27", grupo=self.grupos[3], estado="publicado")
        agasajo = visitante.get("/api/agasajo/", {"desde": "2026-12-27", "hasta": "2027-01-03"}).json()
        self.assertEqual([(r["fecha"], r["grupo"]) for r in agasajo["resultados"]], [
            ("2026-12-27", "Grupo 4"), ("2027-01-03", "Grupo 1"),
        ])
        excepcion.estado = "cancelado"
        excepcion.save(update_fields=["estado"])
        self.assertEqual(visitante.get("/api/agasajo/", {"desde": "2026-12-27", "hasta": "2026-12-27"}).json()["total"], 0)

    def crear(self, **kwargs):
        return self.client.post("/api/panel/limpieza/", self.datos(**kwargs), content_type="application/json")

    def test_fechas_confirmadas_antes_y_despues_del_ancla(self):
        for inicio, numero in [("2026-11-09", 5), ("2026-11-16", 1),
                               ("2026-11-23", 2), ("2026-11-30", 3),
                               ("2026-12-07", 4), ("2026-12-14", 5),
                               ("2026-12-21", 1), ("2026-12-28", 2),
                               ("2027-01-04", 3)]:
            with self.subTest(inicio=inicio):
                self.assertEqual(nombre_grupo(date.fromisoformat(inicio)), f"Grupo {numero}")

    def test_ciclo_indefinido_y_dias_de_semana(self):
        for desplazamiento in [-1000, -35, 0, 35, 1000]:
            fecha = date(2026, 11, 16) + timedelta(weeks=desplazamiento)
            self.assertEqual(nombre_grupo(fecha), nombre_grupo(fecha + timedelta(weeks=5)))
        for dia in range(7):
            self.assertEqual(nombre_grupo(date(2026, 11, 23) + timedelta(days=dia)), "Grupo 2")

    def test_propuesta_no_persiste_y_cataloga_responsables(self):
        response = self.client.get("/api/panel/limpieza/?proponer_semana=2026-11-25")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["inicio"], "2026-11-23")
        self.assertEqual(response.json()["fin"], "2026-11-29")
        self.assertEqual(response.json()["grupo"]["id"], self.grupos[1].pk)
        self.assertEqual(response.json()["grupo"]["superintendente"], self.personas[0].nombre)
        self.assertFalse(Limpieza.objects.exists())
        self.assertFalse(LogEntry.objects.exists())

    def test_grupo_inactivo_o_ausente_no_se_sustituye(self):
        self.grupos[1].activo = False
        self.grupos[1].save()
        self.assertEqual(self.client.get("/api/panel/limpieza/?proponer_semana=2026-11-23").status_code, 400)
        self.grupos[1].delete()
        with self.assertRaises(ValidationError):
            proponer(date(2026, 11, 23))
        self.assertFalse(Limpieza.objects.exists())

    def test_fecha_invalida(self):
        self.assertEqual(self.client.get("/api/panel/limpieza/?proponer_semana=no-fecha").status_code, 400)

    def test_no_se_agrega_reutilizacion_por_ruta_alternativa(self):
        self.assertEqual(self.client.post("/api/panel/limpieza/?base=1", self.datos(), content_type="application/json").status_code, 400)
        self.assertFalse(Limpieza.objects.exists())

    def test_propuesta_respeta_permiso_de_catalogo(self):
        self.user.user_permissions.remove(Permission.objects.get(
            content_type__app_label="congregacion", codename="view_grupo"
        ))
        self.assertEqual(self.client.get("/api/panel/limpieza/?proponer_semana=2026-11-23").status_code, 403)

    def test_excepcion_no_modifica_ciclo_ni_semanas_guardadas(self):
        response = self.crear(grupo=self.grupos[4].pk)
        self.assertEqual(response.status_code, 201, response.content)
        propuesta = self.client.get("/api/panel/limpieza/?proponer_semana=2026-11-23").json()
        self.assertEqual(len(propuesta["existentes"]), 1)
        self.assertEqual(propuesta["grupo"]["id"], self.grupos[1].pk)
        self.assertEqual(Limpieza.objects.get().grupo_id, self.grupos[4].pk)
        self.assertEqual(proponer(date(2026, 11, 30))["grupo"]["id"], self.grupos[2].pk)
        self.assertEqual(Limpieza.objects.get().estado, "borrador")

    def test_duplicados_intervalos_y_grupo_obligatorio(self):
        self.assertEqual(self.crear().status_code, 201)
        self.assertEqual(self.crear().status_code, 400)
        self.assertEqual(self.crear(inicio="2026-11-24").status_code, 400)
        self.assertEqual(self.crear(inicio="2026-11-30", fin="2026-12-07").status_code, 400)
        datos = self.datos(inicio="2026-11-30", fin="2026-12-06")
        datos["grupo"] = None
        self.assertEqual(self.client.post("/api/panel/limpieza/", datos, content_type="application/json").status_code, 400)
        self.assertEqual(Limpieza.objects.count(), 1)

    def test_historia_no_se_convierte_y_solapamiento_con_historia_se_rechaza(self):
        viejo = Limpieza.objects.create(inicio=date(2026, 11, 22), fin=date(2026, 11, 28), grupo=self.grupos[0])
        self.assertEqual(self.crear().status_code, 400)
        viejo.notas = "Nota FICTICIA modificada"
        viejo.full_clean()  # Misma fecha: no convierte historia ni impide corregir una nota.
        viejo.save()
        viejo.refresh_from_db()
        self.assertEqual(viejo.inicio, date(2026, 11, 22))
        self.assertEqual(viejo.grupo_id, self.grupos[0].pk)

    def test_publicacion_explicita_y_catalogo_vigente(self):
        self.user.user_permissions.add(Permission.objects.get(codename="publicar_limpieza"))
        registro = self.crear().json()["registro"]
        self.assertEqual(self.client.get("/api/limpieza/?desde=2026-11-23&hasta=2026-11-29").json()["total"], 0)
        response = self.client.put(f"/api/panel/limpieza/{registro['id']}/",
            {**self.datos(), "estado": "publicado"}, content_type="application/json", HTTP_IF_MATCH=registro["version"])
        self.assertEqual(response.status_code, 200, response.content)
        self.personas[0].nombre = "Persona FICTICIA actualizada"
        self.personas[0].save()
        publico = self.client.get("/api/limpieza/?desde=2026-11-23&hasta=2026-11-29").json()
        self.assertIn("Persona FICTICIA actualizada", str(publico))
        version = response.json()["registro"]["version"]
        self.assertEqual(self.client.put(f"/api/panel/limpieza/{registro['id']}/",
            self.datos(grupo=self.grupos[3].pk), content_type="application/json", HTTP_IF_MATCH=registro["version"]).status_code, 409)
        self.assertTrue(version)

    def test_permisos_y_csrf_se_conservan(self):
        self.assertEqual(Client().get("/api/panel/limpieza/?proponer_semana=2026-11-23").status_code, 403)
        sin = User.objects.create_user("sin_permisos_ficticio")
        self.client.force_login(sin)
        self.assertEqual(self.client.get("/api/panel/limpieza/?proponer_semana=2026-11-23").status_code, 403)
        self.assertEqual(self.crear().status_code, 403)
        seguro = Client(enforce_csrf_checks=True)
        seguro.force_login(self.user)
        self.assertEqual(seguro.post("/api/panel/limpieza/", self.datos(), content_type="application/json").status_code, 403)

    def test_grupo_inactivo_no_se_guarda_como_excepcion(self):
        self.grupos[4].activo = False
        self.grupos[4].save()
        self.assertEqual(self.crear(grupo=self.grupos[4].pk).status_code, 400)


class ConcurrenciaRotacionTests(TransactionTestCase):
    def test_dos_creaciones_simultaneas_solo_guardan_una(self):
        from concurrent.futures import ThreadPoolExecutor
        from threading import Barrier
        from django.db import connections

        grupo = Grupo.objects.create(nombre="Grupo 2")
        user = User.objects.create(username="actor_ficticio_concurrencia", is_staff=True, is_superuser=True)
        barrera = Barrier(2)

        def intento(_):
            try:
                client = Client()
                client.force_login(User.objects.get(pk=user.pk))
                barrera.wait(timeout=10)
                return client.post("/api/panel/limpieza/", {
                    "inicio": "2026-11-23", "fin": "2026-11-29",
                    "grupo": grupo.pk, "estado": "borrador", "notas": "",
                }, content_type="application/json").status_code
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            respuestas = list(pool.map(intento, range(2)))
        self.assertEqual(sorted(respuestas), [201, 400])
        self.assertEqual(Limpieza.objects.count(), 1)
