from datetime import timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import Client, TestCase
from django.utils import timezone

from congregacion.models import Grupo, Persona
from organizacion.models import Agasajo, Anuncio, Limpieza
from predicacion.models import Lugar, Salida, SeguimientoExhibidor, TurnoExhibidor
from reuniones.models import Asignacion, Parte, Reunion


class PendientesTests(TestCase):
    url = "/api/panel/pendientes/"

    @classmethod
    def setUpTestData(cls):
        cls.admin = get_user_model().objects.create_superuser("prueba_panel")
        cls.hoy = timezone.localdate()
        cls.persona = Persona.objects.create(nombre="Ficha privada", email="ficha@example.org")
        cls.grupo = Grupo.objects.create(nombre="Grupo local")
        cls.lugar = Lugar.objects.create(nombre="Parque del centro")

    def setUp(self):
        self.client.force_login(self.admin)

    def filas(self, **filtros):
        respuesta = self.client.get(self.url, filtros)
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertIn("no-store", respuesta["Cache-Control"])
        for dato in (self.persona.nombre, self.persona.email, "DATOS PRIVADOS"):
            self.assertNotContains(respuesta, dato)
        return respuesta.json()["filas"]

    def test_solo_administracion_y_sin_acceso_a_areas_ajenas(self):
        Anuncio.objects.create(titulo="Solo con permiso", fecha=self.hoy)
        self.assertEqual(Client().get(self.url).status_code, 403)
        responsable = get_user_model().objects.create_user("limitado")
        responsable.user_permissions.set(Permission.objects.filter(codename__in=["view_anuncio", "change_anuncio"]))
        self.client.force_login(responsable)
        self.assertEqual(self.client.get(self.url).status_code, 403)
        responsable.is_staff = True
        responsable.save()
        Salida.objects.create(fecha=self.hoy, hora="09:30")
        self.assertEqual([f["tarea"] for f in self.filas()], ["anuncios"])
        responsable.user_permissions.clear()
        self.assertEqual(self.filas(), [])
        self.assertFalse(any(self.client.get(self.url).json()["categorias"].values()))

    def test_periodo_inclusivo_y_borradores_vigentes(self):
        Limpieza.objects.create(inicio=self.hoy - timedelta(days=6), fin=self.hoy, grupo=self.grupo)
        Agasajo.objects.create(fecha=self.hoy + timedelta(days=6 - self.hoy.weekday()), grupo=self.grupo)
        Anuncio.objects.create(titulo="Vigente", fecha=self.hoy - timedelta(days=1), contenido="DATOS PRIVADOS")
        Anuncio.objects.create(titulo="Vencido", fecha=self.hoy - timedelta(days=7), visible_hasta=self.hoy - timedelta(days=1))
        for dias in (-1, 6, 7, 29, 30, 89, 90):
            Salida.objects.create(fecha=self.hoy + timedelta(days=dias), hora="10:30")
        for dias, cantidad in [(7, 1), (30, 3), (90, 5)]:
            filas = self.filas(dias=dias)
            self.assertEqual([f["fecha"] for f in filas], sorted(f["fecha"] for f in filas))
            self.assertCountEqual([f["tarea"] for f in filas], ["limpieza", "agasajo", "anuncios"] + ["salidas"] * cantidad)
            self.assertTrue(all(f["borrador"] for f in filas))
        self.assertEqual(self.filas(), self.filas(dias=30))
        self.assertEqual(self.client.get(self.url, {"dias": 366}).status_code, 400)
        self.assertEqual(self.client.post(self.url, {}).status_code, 405)

    def test_reunion_importada_vacantes_opcionales_e_invitado(self):
        reunion = Reunion.objects.create(fecha=self.hoy, tipo="publica", hora="10:00", titulo="Programa de prueba")
        parte = Parte.objects.create(reunion=reunion, orden=1, titulo="Discurso")
        Asignacion.objects.create(parte=parte, rol="Orador", orador_externo="Invitado", requerido=True)
        Asignacion.objects.create(parte=parte, rol="Presidente", requerido=True)
        Asignacion.objects.create(parte=parte, rol="Lector", requerido=None)
        Asignacion.objects.create(parte=parte, rol="Opcional", requerido=False)
        Asignacion.objects.create(parte=parte, rol="Conductor", persona=self.persona)
        fila, = self.filas()
        self.assertEqual((fila["vacantes"], fila["sin_clasificar"]), (2, 1))
        self.assertEqual((fila["avisos"], fila["revisar"]), (0, 0))
        Reunion.objects.filter(pk=reunion.pk).update(estado="cancelado")
        self.assertEqual(self.filas(), [])

    def test_predicacion_auxiliar_opcional_y_un_registro_por_salida(self):
        for hora, conductor in [("15:00", None), ("09:00", self.persona)]:
            Salida.objects.create(fecha=self.hoy, hora=hora, conductor=conductor, notas_privadas="DATOS PRIVADOS")
        Salida.objects.create(fecha=self.hoy, hora="16:30", estado="cancelado")
        self.assertEqual([(f["hora"], f["vacantes"]) for f in self.filas()], [("09:00", 0), ("15:00", 1)])

    def test_turno_distingue_reemplazo_recordatorio_y_lluvia(self):
        turno = TurnoExhibidor.objects.create(
            fecha=self.hoy, inicio="09:30", fin="11:30", lugar=self.lugar, cupo=2, lluvia=True
        )
        turno.participantes.add(self.persona)
        fila, = self.filas()
        self.assertEqual((fila["vacantes"], fila["avisos"]), (1, 0))
        TurnoExhibidor.objects.filter(pk=turno.pk).update(estado="publicado")
        fila, = self.filas()
        self.assertEqual((fila["vacantes"], fila["avisos"], fila["lluvia"]), (1, 2, 1))
        cambio = SeguimientoExhibidor.objects.create(turno=turno, persona=self.persona, ausente=True)
        fila, = self.filas()
        self.assertEqual((fila["vacantes"], fila["avisos"]), (2, 0))
        cambio.sustituto = Persona.objects.create(nombre="Relevo")
        cambio.avisado = True
        cambio.save()
        fila, = self.filas()
        self.assertEqual((fila["vacantes"], fila["avisos"], fila["lluvia"]), (1, 1, 1))
        TurnoExhibidor.objects.filter(pk=turno.pk).update(estado="cancelado")
        self.assertEqual(self.filas(), [])
