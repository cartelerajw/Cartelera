from datetime import time, timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import Client, TestCase
from django.utils import timezone

from congregacion.models import Persona
from predicacion.models import Lugar, TurnoExhibidor


class PruebasCoordinacion(TestCase):
    ruta = "/api/editores/exhibidores/"
    contactos = ruta + "contactos/"

    def setUp(self):
        self.editor = get_user_model().objects.create_user("editor_de_prueba")
        self.editor.user_permissions.add(*Permission.objects.filter(codename__in=(
            "view_turnoexhibidor", "change_turnoexhibidor", "add_turnoexhibidor", "view_lugar", "view_persona",
        )))
        self.client.force_login(self.editor)
        self.a = Persona.objects.create(nombre="Ensayo A", telefono="PRIVADO", usuario=self.editor)
        self.b = Persona.objects.create(nombre="Ensayo B", usuario=get_user_model().objects.create_user("suplente"))
        self.hoy = timezone.localdate()
        self.turno = TurnoExhibidor.objects.create(
            fecha=self.hoy, inicio=time(9), fin=time(10), lugar=Lugar.objects.create(nombre="Ensayo"),
            estado="publicado",
        )
        self.turno.participantes.add(self.a)
        self.url = f"{self.ruta}{self.turno.pk}/"

    def detalle(self):
        return self.client.get(self.ruta).json()["turnos"][0]

    def guardar(self, datos, url=None):
        return self.client.put(url or self.url, datos, content_type="application/json",
                               HTTP_IF_MATCH=datos["version"])

    def test_sustitucion_fichas_privacidad_conflicto(self):
        datos = self.detalle()
        datos["filas"][0].update(ausente=True, sustituto=self.b.pk, avisado=True, asistencia=False)
        respuesta = self.guardar(datos)
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertEqual(self.guardar(datos).status_code, 409)
        self.assertIs(self.detalle()["filas"][0]["asistencia"], False)
        self.assertEqual(self.client.get("/api/mi-ficha/").json()["exhibidores"], [])
        self.client.force_login(self.b.usuario)
        self.assertEqual(len(self.client.get("/api/mi-ficha/").json()["exhibidores"]), 1)
        self.assertEqual(self.client.get(self.ruta).status_code, 403)
        self.assertEqual(self.guardar(datos).status_code, 403)
        self.assertEqual(Client().get(self.ruta).status_code, 403)
        publico = Client().get("/api/exhibidores/").json()["resultados"][0]
        self.assertEqual(publico["participantes"], ["Ensayo B"])
        self.assertTrue({"sustituto", "avisado", "ausente", "asistencia", "telefono"}.isdisjoint(publico))
        self.assertEqual(self.turno.participantes.get(), self.a)

    def test_privacidad_contactos_y_csrf(self):
        self.assertEqual(self.client.get(self.contactos).status_code, 403)
        self.assertNotContains(self.client.get(self.ruta), "PRIVADO")
        self.editor.user_permissions.add(Permission.objects.get(codename="change_persona"))
        contacto = self.client.get(self.contactos).json()[0]
        contacto.update(avisar_a=self.b.pk, trato="hermana", nota="NOTA_INTERNA", telefono="TEL_INTERNO")
        self.assertEqual(self.guardar(contacto, self.contactos).status_code, 200)
        self.assertEqual(self.guardar(contacto, self.contactos).status_code, 409)
        self.assertNotContains(Client().get("/api/exhibidores/"), "INTERNO")
        self.assertNotContains(self.client.get(self.ruta), "INTERNO")
        seguro = Client(enforce_csrf_checks=True)
        seguro.force_login(self.editor)
        self.assertEqual(seguro.put(self.url, {}, content_type="application/json").status_code, 403)

    def test_avisos_y_validacion(self):
        datos = self.detalle()
        datos["filas"][0].update(avisado_lluvia=True, avisado=True)
        datos["lluvia"] = True
        self.assertEqual(self.guardar(datos).status_code, 200)
        datos = self.detalle()
        self.assertTrue(datos["filas"][0]["avisado_lluvia"])
        datos["lluvia"] = False
        self.assertEqual(self.guardar(datos).status_code, 200)
        self.assertFalse(self.detalle()["filas"][0]["avisado_lluvia"])
        self.turno.fecha += timedelta(days=1)
        self.turno.save()
        datos = self.detalle()
        datos["filas"][0]["asistencia"] = True
        self.assertEqual(self.guardar(datos).status_code, 400)
        datos = self.detalle()
        datos["filas"][0].update(ausente=True, sustituto=self.a.pk)
        self.assertEqual(self.guardar(datos).status_code, 400)
        datos["filas"] = []
        self.assertEqual(self.guardar(datos).status_code, 400)
        self.turno.estado = "borrador"
        self.turno.save()
        self.assertEqual(self.guardar(datos).status_code, 404)
        self.assertEqual(self.client.get(self.ruta).json()["turnos"], [])

    def test_serie_atomica(self):
        datos = {"fecha": self.hoy.isoformat(), "fechas": [(self.hoy + timedelta(days=7)).isoformat()],
                 "inicio": "10:00", "fin": "12:00", "especial": "Prueba", "cupo": 4,
                 "horarios": [{"inicio": "12:00", "fin": "14:00"}],
                 "ubicaciones": [{"lugar": self.turno.lugar_id, "participantes": [self.a.pk]},
                                 {"lugar": Lugar.objects.create(nombre="Ensayo 2").pk}]}

        def crear():
            return self.client.post("/api/panel/exhibidores/", datos, content_type="application/json")

        resultado = crear()
        self.assertEqual(resultado.status_code, 201, resultado.content)
        self.assertEqual(len(resultado.json()["borradores"]), 8)
        self.assertEqual(TurnoExhibidor.objects.filter(estado="borrador", especial="Prueba", cupo=4).count(), 8)
        self.assertEqual(self.a.turnos_exhibidor.filter(estado="borrador").count(), 4)
        self.assertEqual(len(self.client.get(self.ruta).json()["turnos"]), 1)
        datos["ubicaciones"].insert(0, {"lugar": Lugar.objects.create(nombre="Ensayo 3").pk})
        self.assertEqual(crear().status_code, 400)
        self.assertEqual(TurnoExhibidor.objects.count(), 9)
        datos["fechas"] = [datos["fecha"]]
        self.assertEqual(crear().status_code, 400)
        datos["fechas"] = ["incorrecta"]
        self.assertEqual(crear().status_code, 400)

    def test_panel_y_admin_protegen_el_seguimiento(self):
        from predicacion.forms import TurnoExhibidorForm
        from .panel import MODULOS, registro

        def version_panel():
            return registro(self.turno, MODULOS["exhibidores"], self.editor)["version"]

        previa = version_panel()
        datos = self.detalle()
        datos["filas"][0].update(asistencia=True)
        self.assertEqual(self.guardar(datos).status_code, 200)
        self.assertNotEqual(previa, version_panel())
        valores = dict(fecha=self.hoy, inicio="09:00", fin="10:00", lugar=self.turno.lugar_id,
                       estado="publicado", cupo=2, participantes=[self.a.pk])
        for cambio in (dict(participantes=[]), dict(inicio="08:00")):
            form = TurnoExhibidorForm(data={**valores, **cambio}, instance=TurnoExhibidor.objects.get(pk=self.turno.pk))
            self.assertFalse(form.is_valid())
