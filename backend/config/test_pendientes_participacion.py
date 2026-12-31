"""Los pendientes de Administración cuentan tareas vigentes, sin revelar las fichas."""

from datetime import datetime, time, timedelta
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.db import connection
from django.test import Client, TestCase
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from congregacion.models import Persona
from predicacion.models import Lugar, Salida, SeguimientoExhibidor, TurnoExhibidor
from reuniones.models import Apoyo, Asignacion, Parte, Reunion


class PendientesParticipacionTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        usuarios = get_user_model().objects
        cls.admin = usuarios.create_superuser("admin_pendientes")
        cls.editor = usuarios.create_user("editor_pendientes", is_staff=True)
        cls.ana = Persona.objects.create(
            usuario=usuarios.create_user("cuenta_ana"), nombre="Ana Ficticia", email="ana@example.org",
        )
        cls.luz = Persona.objects.create(usuario=usuarios.create_user("cuenta_luz"), nombre="Luz Ficticia")
        cls.hoy = timezone.localdate()
        cls.manana = cls.hoy + timedelta(days=1)

    def setUp(self):
        ahora = timezone.make_aware(datetime.combine(self.hoy, time(10)))
        self.reloj = self.enterContext(patch.object(timezone, "now", return_value=ahora))
        self.client.force_login(self.admin)

    def resumen(self, dias=30):
        r = self.client.get("/api/panel/pendientes/", {"dias": dias})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertIn("no-store", r["Cache-Control"])
        for privado in (self.ana.nombre, self.ana.email, self.luz.nombre, "Invitado ficticio", "NOTA PRIVADA",
                        '"respuestas"', '"huella"', '"version"', '"persona_id"'):
            self.assertNotContains(r, privado)
        return r.json()

    def tareas(self, dias=30):
        return [(f["tarea"], f["id"], f["reemplazos"], f["por_confirmar"]) for f in self.resumen(dias)["filas"]]

    def responder(self, persona, lista, objeto, decision="rechazado"):
        cliente = Client()
        cliente.force_login(persona.usuario)
        ficha = cliente.get("/api/mi-ficha/", {"desde": self.hoy, "hasta": self.hoy + timedelta(days=90)})
        self.assertEqual(ficha.status_code, 200, ficha.content)
        tarea = next(
            f["participacion"] for f in ficha.json()[lista] if f.get("participacion", {}).get("id") == objeto.pk
        )
        datos = {k: tarea[k] for k in ("tipo", "id", "version")}
        r = cliente.post("/api/mi-ficha/participacion/", {**datos, "respuesta": decision},
                         content_type="application/json")
        self.assertEqual(r.status_code, 200, r.content)

    def reunion(self):
        reunion = Reunion.objects.create(
            fecha=self.manana, hora=time(9), tipo="entre_semana", titulo="Programa de prueba", estado="publicado",
        )
        parte = Parte.objects.create(reunion=reunion, orden=1, titulo="Lectura")
        return Asignacion.objects.create(parte=parte, rol="Lector", persona=self.ana)

    def salida(self, dias=1, hora=time(12), estado="publicado", **extra):
        return Salida.objects.create(
            fecha=self.hoy + timedelta(days=dias), hora=hora, estado=estado,
            conductor=self.ana, notas_privadas="NOTA PRIVADA", **extra,
        )

    def turno(self):
        turno = TurnoExhibidor.objects.create(
            fecha=self.manana, inicio=time(16), fin=time(17), cupo=1, estado="publicado",
            lugar=Lugar.objects.create(nombre="Punto de prueba"),
        )
        turno.participantes.add(self.ana)
        return turno

    def test_una_fila_por_programa_y_una_respuesta_por_tarea_incluso_con_la_misma_persona(self):
        lectura = self.reunion()
        reunion = lectura.parte.reunion
        audio = Apoyo.objects.create(reunion=reunion, funcion="audio", persona=self.ana)
        Asignacion.objects.create(parte=lectura.parte, rol="Otro", requerido=True)
        self.assertEqual(self.tareas(), [("reuniones", reunion.pk, 0, 2)])
        self.responder(self.ana, "asignaciones", lectura)
        fila, = self.resumen()["filas"]
        self.assertEqual((fila["reemplazos"], fila["por_confirmar"]), (1, 1))
        self.assertEqual((fila["vacantes"], fila["avisos"], fila["revisar"]), (1, 0, 1))
        self.responder(self.ana, "apoyos", audio)
        self.assertEqual(self.tareas(), [("reuniones", reunion.pk, 2, 0)])
        self.responder(self.ana, "asignaciones", lectura, "confirmado")
        self.assertEqual(self.tareas(), [("reuniones", reunion.pk, 1, 0)])
        # Cambiar el tema invalida la lectura, pero deja vigente el rechazo de Audio.
        lectura.parte.titulo = "Otra lectura"
        lectura.parte.save(update_fields=["titulo"])
        self.assertEqual(self.tareas(), [("reuniones", reunion.pk, 1, 1)])
        reunion.hora = time(10)
        reunion.save(update_fields=["hora"])
        self.assertEqual(self.tareas(), [("reuniones", reunion.pk, 0, 2)])

    def test_solo_proximas_48_horas_hasta_el_inicio_y_solo_publicados(self):
        comienzo = self.salida(0, time(10, 1), auxiliar=self.luz)
        limite = self.salida(2, time(10))
        fuera = self.salida(2, time(10, 1))
        borrador = self.salida(1, estado="borrador")
        self.salida(1, estado="cancelado")
        self.responder(self.ana, "salidas", comienzo)
        self.assertEqual(self.tareas(90), [
            ("salidas", comienzo.pk, 1, 1), ("salidas", borrador.pk, 0, 0),
            ("salidas", limite.pk, 0, 1), ("salidas", fuera.pk, 0, 0),
        ])
        self.reloj.return_value += timedelta(minutes=1)
        self.assertEqual(self.tareas(7), [
            ("salidas", comienzo.pk, 0, 0), ("salidas", borrador.pk, 0, 0),
            ("salidas", limite.pk, 0, 1), ("salidas", fuera.pk, 0, 1),
        ])

    def test_consultas_en_lote_al_ampliar_el_periodo(self):
        lugar = Lugar.objects.create(nombre="Plaza de prueba", direccion="Dirección ficticia")
        for dias in (1, 8, 15, 22):
            self.manana = self.hoy + timedelta(days=dias)
            lectura = self.reunion()
            Apoyo.objects.create(reunion=lectura.parte.reunion, funcion="audio", persona=self.luz)
            salida = self.salida(dias, lugar=lugar, auxiliar=self.luz)
            turno = TurnoExhibidor.objects.create(
                fecha=self.manana, inicio=time(15), fin=time(16), lugar=lugar, estado="publicado", cupo=1,
            )
            turno.participantes.add(self.luz)
            SeguimientoExhibidor.objects.create(turno=turno, persona=self.luz, ausente=True, sustituto=self.ana)
            for lista, tarea in (("asignaciones", lectura), ("salidas", salida), ("exhibidores", turno)):
                self.responder(self.ana, lista, tarea)
        with CaptureQueriesContext(connection) as semana:
            self.assertEqual(sum(f["reemplazos"] for f in self.resumen(7)["filas"]), 3)
        with CaptureQueriesContext(connection) as trimestre:
            self.assertEqual(sum(f["reemplazos"] for f in self.resumen(90)["filas"]), 12)
        self.assertLessEqual(len(trimestre), len(semana))

    def test_reemplazos_en_todo_el_periodo_y_solo_si_sigue_vigente_la_respuesta(self):
        salidas = [self.salida(dias, auxiliar=self.luz) for dias in (6, 7, 30, 90)]
        for salida in salidas:
            self.responder(self.luz, "salidas", salida)
        for dias, cantidad in ((7, 1), (30, 2), (90, 3)):
            with self.subTest(dias=dias):
                self.assertEqual(self.tareas(dias), [("salidas", s.pk, 1, 0) for s in salidas[:cantidad]])
        salidas[0].auxiliar = None
        salidas[0].save(update_fields=["auxiliar"])
        self.assertEqual(self.tareas(7), [("salidas", salidas[0].pk, 0, 0)])

    def test_invitados_y_fichas_sin_cuenta_activa_no_generan_alertas(self):
        lectura = self.reunion()
        parte = lectura.parte
        Asignacion.objects.create(parte=parte, rol="Orador", orador_externo="Invitado ficticio")
        Asignacion.objects.create(parte=parte, rol="Ayudante", persona=Persona.objects.create(nombre="Sin cuenta"))
        Asignacion.objects.create(parte=parte, rol="Presidente", persona=self.luz)
        self.responder(self.ana, "asignaciones", lectura)
        self.ana.usuario.is_active = False
        self.ana.usuario.save(update_fields=["is_active"])
        self.luz.activo = False
        self.luz.save(update_fields=["activo"])
        self.assertEqual(self.tareas(), [("reuniones", parte.reunion_id, 0, 0)])

    def test_en_exhibidores_cuenta_el_sustituto_y_se_conserva_el_seguimiento(self):
        turno = self.turno()
        self.responder(self.ana, "exhibidores", turno)
        self.assertEqual(self.tareas(), [("exhibidores", turno.pk, 1, 0)])
        seguimiento = SeguimientoExhibidor.objects.create(
            turno=turno, persona=self.ana, ausente=True, sustituto=self.luz, avisado=True,
        )
        fila, = self.resumen()["filas"]
        self.assertEqual((fila["reemplazos"], fila["por_confirmar"], fila["vacantes"], fila["avisos"]), (0, 1, 0, 0))
        self.responder(self.luz, "exhibidores", turno)
        self.assertEqual(self.tareas(), [("exhibidores", turno.pk, 1, 0)])
        self.responder(self.luz, "exhibidores", turno, "confirmado")
        self.assertEqual(self.tareas(), [])
        seguimiento.refresh_from_db()
        self.assertTrue(seguimiento.avisado)
        self.assertIsNone(seguimiento.asistencia)

    def test_solo_las_areas_autorizadas_aunque_no_pueda_editar_publicados(self):
        lectura = self.reunion()
        salida = self.salida()
        turno = self.turno()
        self.responder(self.ana, "salidas", salida)
        self.client.force_login(self.editor)
        for area, programa, permisos, esperado in (
            ("reuniones", lectura.parte.reunion, ["view_reunion", "view_asignacion", "view_apoyo",
                                                 "view_parte", "avisar_asignaciones"], (0, 1)),
            ("salidas", salida, ["view_salida", "change_salida", "view_territorio", "view_lugar_predicacion"], (1, 0)),
            ("exhibidores", turno, ["view_turnoexhibidor", "change_turnoexhibidor", "view_lugar_exhibidores"], (0, 1)),
        ):
            with self.subTest(area=area):
                self.editor.user_permissions.set(Permission.objects.filter(codename__in=["view_persona", *permisos]))
                datos = self.resumen()
                self.assertTrue(datos["categorias"]["reemplazos"] and datos["categorias"]["por_confirmar"])
                fila, = datos["filas"]
                self.assertEqual((fila["tarea"], fila["id"]), (area, programa.pk))
                self.assertEqual((fila["reemplazos"], fila["por_confirmar"]), esperado)
                self.assertFalse(fila["editable"])
                self.assertEqual((fila["vacantes"], fila["avisos"]), (0, 0))
        self.editor.user_permissions.remove(Permission.objects.get(codename="view_persona"))
        datos = self.resumen()
        self.assertFalse(datos["categorias"]["reemplazos"] or datos["categorias"]["por_confirmar"])
        self.assertEqual(datos["filas"], [])
