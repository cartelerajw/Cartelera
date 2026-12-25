from datetime import timedelta
from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from congregacion.models import Persona
from predicacion.models import Campania, Manzana, Salida, Territorio, TrabajoTerritorial


class TrabajoSalidaTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.dia = timezone.localdate() - timedelta(days=1)
        cls.conductor, cls.auxiliar, cls.otro = [
            get_user_model().objects.create_user(username=u) for u in ("conductor", "auxiliar", "otro")
        ]
        cls.encargado = get_user_model().objects.create_superuser(username="encargado")
        cls.salida = Salida.objects.create(
            conductor=Persona.objects.create(nombre="Conductor ficticio", usuario=cls.conductor),
            auxiliar=Persona.objects.create(nombre="Auxiliar ficticio", usuario=cls.auxiliar),
            estado="publicado", fecha=cls.dia, hora="10:00", modalidad="telefonica",
        )
        cls.t = Territorio.objects.create(codigo="A")
        cls.otro_t = Territorio.objects.create(codigo="B")
        cls.salida.territorios.add(cls.t, cls.otro_t)
        cls.a, cls.b = [Manzana.objects.create(territorio=cls.t, etiqueta=x) for x in "AB"]
        cls.url = f"/api/salidas/{cls.salida.pk}/trabajo/"
        cls.filtro = f"?desde={cls.dia}&hasta={cls.dia}"
        cls.csv = "/api/trabajos/exportar/" + cls.filtro

    def setUp(self):
        self.client = APIClient()
        self.client.force_login(self.conductor)
        self.fila = {"id": self.t.pk, "terminado": False, "hechas": [self.a.pk], "nota": "=PRIVADO"}

    def guardar(self, *filas, version=None):
        if version is None:
            version = self.client.get(self.url).json()["version"]
        return self.client.put(self.url, {"territorios": filas}, format="json", HTTP_IF_MATCH=version)

    def test_parcial_completo_conflicto_y_privacidad(self):
        version = self.client.get(self.url).json()["version"]
        r = self.guardar(self.fila, version=version)
        self.assertEqual(r.status_code, 200)
        self.assertNotContains(r, "PRIVADO")
        self.assertEqual(r.json()["territorios"][0]["hechas"], [self.a.pk])
        self.client.force_login(self.auxiliar)
        self.assertTrue(self.client.get("/api/mi-ficha/" + self.filtro).json()["salidas"][0]["trabajo_registrado"])
        self.assertEqual(self.guardar(self.fila, version=version).status_code, 409)
        self.assertNotContains(self.client.get(self.url), "PRIVADO")
        r = self.guardar(dict(self.fila, terminado=True, nota=""))
        self.assertEqual(r.status_code, 200)
        t = TrabajoTerritorial.objects.get()
        self.assertEqual(t.fecha, self.dia)
        self.assertEqual(t.salida_id, self.salida.pk)
        self.assertEqual(t.notas, "=PRIVADO")
        self.assertEqual(t.manzanas.count(), 2)
        self.assertTrue(t.terminado)
        self.assertEqual(LogEntry.objects.filter(content_type__model="trabajoterritorial").count(), 2)
        self.assertEqual(self.client.get(f"/api/salidas/{self.salida.pk}/telefonos/").status_code, 403)

    def test_otra_salida_mismo_dia_y_traslado_de_manzana(self):
        self.assertEqual(self.guardar(self.fila).status_code, 200)
        original = self.url
        self.salida.pk = None
        self.salida.save()
        self.salida.territorios.add(self.t)
        self.url = f"/api/salidas/{self.salida.pk}/trabajo/"
        self.assertEqual(self.guardar(dict(self.fila, hechas=[self.b.pk])).status_code, 200)
        self.assertEqual(TrabajoTerritorial.objects.count(), 2)
        self.a.territorio = self.otro_t
        self.a.save()
        self.assertEqual(self.client.get(original).status_code, 409)
        self.assertEqual(self.client.get(self.url).status_code, 200)

    def test_permisos_y_fechas(self):
        for ruta in ("/api/salidas/", "/api/mi-ficha/"):
            r = self.client.get(ruta + self.filtro)
            self.assertContains(r, "puede_informar")
        for usuario in (self.otro, self.encargado, None):
            self.client.force_login(usuario) if usuario else self.client.logout()
            self.assertEqual(self.client.get(self.url).status_code, 403)
            self.assertEqual(self.guardar(self.fila, version="x").status_code, 403)
            self.assertNotContains(self.client.get("/api/salidas/" + self.filtro), "puede_informar")
        self.client.force_login(self.conductor)
        for valores in ({"estado": "cancelado"}, {"estado": "borrador"},
                        {"estado": "publicado", "fecha": timezone.localdate() + timedelta(days=1)}):
            Salida.objects.update(**valores)
            self.assertEqual(self.client.get(self.url).status_code, 403)
        Salida.objects.update(fecha=self.dia)
        Persona.objects.filter(usuario=self.conductor).update(activo=False)
        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_csrf_territorios_y_atomicidad(self):
        self.client = APIClient(enforce_csrf_checks=True)
        self.client.force_login(self.conductor)
        self.assertEqual(self.guardar(self.fila).status_code, 403)
        self.client = APIClient()
        self.client.force_login(self.conductor)
        for mal in (self.fila, dict(self.fila, id=0), dict(self.fila, id=self.otro_t.pk),
                    dict(self.fila, id=self.otro_t.pk, hechas=[]), dict(self.fila, fecha="2026-01-01")):
            self.assertEqual(self.guardar(self.fila, mal).status_code, 400)
            self.assertFalse(TrabajoTerritorial.objects.exists())
            self.assertFalse(LogEntry.objects.exists())

    def test_campanias_por_fecha_y_exportacion(self):
        self.assertEqual(self.guardar(self.fila).status_code, 200)
        self.assertEqual(self.client.get(self.csv).status_code, 403)
        self.client.force_login(self.encargado)
        c = Campania.objects.create(nombre="Primera", inicio=self.dia, fin=self.dia + timedelta(days=2))
        c.territorios.add(self.otro_t)
        Campania.objects.create(nombre="Segunda", inicio=self.dia - timedelta(days=2), fin=self.dia)
        Campania.objects.create(nombre="Desactivada", inicio=self.dia, fin=self.dia, activo=False)
        Campania.objects.create(nombre="Futura", inicio=timezone.localdate(), fin=timezone.localdate())
        r = self.client.get("/api/salidas/" + self.filtro)
        self.assertCountEqual(r.json()["resultados"][0]["campanias"], ["Primera", "Segunda"])
        mapa = self.client.get("/api/territorios/actividad/").json()
        campania = next(x for x in mapa["campanias"] if x["id"] == c.pk)
        self.assertCountEqual(campania["territorios"], [self.t.pk, self.otro_t.pk])
        self.assertEqual(campania["trabajados"], [self.t.pk])
        self.assertEqual(campania["terminados"], [])
        privado = self.client.get(f"/api/privado/territorios/{self.t.pk}/")
        self.assertContains(privado, "Primera")
        self.assertContains(privado, "Segunda")
        TrabajoTerritorial.objects.create(territorio=self.t, fecha=self.dia, notas="Anterior")
        TrabajoTerritorial.objects.create(territorio=self.t, fecha=timezone.localdate(), notas="Fuera")
        self.assertNotContains(self.client.get(self.csv), "PRIVADO")
        r = self.client.get(self.csv + "&notas=1")
        for dato in ("Primera", "Segunda", "'=PRIVADO", "Anterior", "10:00"):
            self.assertContains(r, dato)
        for dato in ("Desactivada", "Futura", "Fuera"):
            self.assertNotContains(r, dato)
        self.assertIn("no-store", r["Cache-Control"])
        self.assertEqual(self.client.get("/api/trabajos/exportar/").status_code, 400)
        self.otro.is_staff = True
        self.otro.save()
        self.otro.user_permissions.add(Permission.objects.get(codename="view_trabajoterritorial"))
        self.client.force_login(self.otro)
        self.assertEqual(self.client.get(self.csv + "&notas=1").status_code, 403)
        self.assertNotContains(self.client.get(self.csv), "Primera")

    def test_formulario_campania_solo_fechas(self):
        self.client.force_login(self.encargado)
        url = "/api/panel/campanias/"
        campos = self.client.get(url).json()["campos"]
        self.assertNotIn("territorios", [c["nombre"] for c in campos])
        r = self.client.post(url, {"inicio": str(self.dia), "fin": str(self.dia)}, format="json")
        self.assertIn(r.status_code, (200, 201))
        self.assertTrue(Campania.objects.get().activo)
