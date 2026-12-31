from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.db import connection
from django.test import Client, TestCase
from django.test.utils import CaptureQueriesContext

from congregacion.models import Persona
from predicacion.models import Lugar, Salida, SeguimientoExhibidor, TurnoExhibidor
from reuniones.models import Apoyo, Asignacion, Parte, Reunion


class BaseCoincidencias(TestCase):
    fecha = "2027-03-02"

    def setUp(self):
        self.usuario = get_user_model().objects.create_user("editor_ficticio")
        self.client.force_login(self.usuario)
        self.persona = Persona.objects.create(nombre="Persona ficticia")
        self.otra = Persona.objects.create(nombre="Persona ficticia")

    def permitir(self, *permisos):
        self.usuario.user_permissions.add(*Permission.objects.filter(codename__in=permisos))

    def consultar(self, **cambios):
        return self.client.post(self.ruta, {**self.datos, **cambios}, content_type="application/json")

    def avisos(self, **cambios):
        respuesta = self.consultar(**cambios)
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        return respuesta.json()["coincidencias"]

    def reunion(self, hora="19:00", minutos=60, estado="borrador"):
        reunion = Reunion.objects.create(
            fecha=self.fecha, hora=hora, tipo="publica", titulo="Programa de prueba",
            acceso_virtual="PRIVADO", estado=estado,
        )
        parte = Parte.objects.create(reunion=reunion, orden=1, duracion_minutos=minutos)
        Asignacion.objects.create(parte=parte, persona=self.persona, rol="Lector")
        return reunion

    def turno(self, estado="publicado"):
        turno = TurnoExhibidor.objects.create(
            fecha=self.fecha, inicio="19:30", fin="20:00", estado=estado,
            lugar=Lugar.objects.create(nombre="Punto de prueba", enlace="PRIVADO"),
        )
        turno.participantes.add(self.persona)
        return turno


class CoincidenciasTests(BaseCoincidencias):
    ruta = "/api/editores/reuniones/coincidencias/"

    def setUp(self):
        super().setUp()
        self.permitir(
            "view_persona", "view_reunion", "change_reunion",
            "view_parte", "view_asignacion", "view_apoyo",
        )
        self.datos = {
            "fecha": self.fecha, "hora": "19:30", "duracion_minutos": 90,
            "personas": [self.persona.pk], "reunion": None,
        }

    def test_sesion_permisos_csrf_y_metodo(self):
        self.assertEqual(self.client.get(self.ruta).status_code, 405)
        protegido = Client(enforce_csrf_checks=True)
        protegido.force_login(self.usuario)
        self.assertEqual(
            protegido.post(self.ruta, self.datos, content_type="application/json").status_code,
            403,
        )
        self.client.logout()
        self.assertEqual(self.consultar().status_code, 403)
        self.client.force_login(self.usuario)
        self.usuario.user_permissions.remove(Permission.objects.get(codename="change_reunion"))
        self.assertEqual(self.consultar().status_code, 403)
        self.permitir("add_reunion")
        self.assertEqual(self.consultar().status_code, 200)
        self.usuario.user_permissions.remove(Permission.objects.get(codename="view_persona"))
        self.assertEqual(self.consultar().status_code, 403)

    def test_validacion(self):
        for datos in (
            {"fecha": "2027-02-30"}, {"hora": "25:30"}, {"duracion_minutos": -1},
            {"duracion_minutos": 999999}, {"personas": [0]}, {"personas": [2**63]},
            {"personas": [1] * 201}, {"reunion": -1}, {"notas": "campo desconocido"},
        ):
            with self.subTest(datos=datos):
                self.assertEqual(self.consultar(**datos).status_code, 400)
        self.assertEqual(self.avisos(personas=[]), [])

    def test_programa_completo_apoyos_sin_duplicados_ni_datos_privados(self):
        reunion = self.reunion(minutos=10)
        Parte.objects.create(reunion=reunion, orden=2, tipo_actividad="informativa")
        parte = Parte.objects.create(reunion=reunion, orden=3, duracion_minutos=50)
        Asignacion.objects.create(parte=parte, persona=self.persona, rol="Lector")
        Apoyo.objects.create(reunion=reunion, persona=self.persona, funcion="audio")
        Apoyo.objects.create(reunion=reunion, persona=self.otra, funcion="video")
        self.reunion(estado="cancelado")
        personas = [self.persona.pk, self.otra.pk, self.persona.pk]
        respuesta = self.consultar(personas=personas)
        self.assertIn("no-store", respuesta["Cache-Control"])
        self.assertEqual(respuesta.json(), {"coincidencias": [
            {
                "persona": pk, "actividad": "Reunión", "fecha": self.fecha,
                "inicio": "19:00", "fin": "20:00", "estado": "borrador",
            }
            for pk in (self.persona.pk, self.otra.pk)
        ]})
        self.assertEqual(self.avisos(reunion=reunion.pk, personas=personas), [])

    def test_publica_no_vincula_al_invitado_por_nombre_y_cuenta_el_apoyo(self):
        publica = Reunion.objects.create(
            fecha=self.fecha, hora="19:30", tipo="publica", estado="publicado",
            titulo="Discurso de prueba", acceso_virtual="ACCESO RESERVADO",
        )
        discurso = Parte.objects.create(
            reunion=publica, orden=1, tipo_actividad="expositiva", duracion_minutos=30,
        )
        Asignacion.objects.create(parte=discurso, rol="Orador", orador_externo=self.persona.nombre)
        Parte.objects.create(reunion=publica, orden=2, tipo_actividad="informativa", titulo="Congregación")
        Parte.objects.create(reunion=publica, orden=3, tipo_actividad="estudio", duracion_minutos=None)
        Apoyo.objects.create(reunion=publica, persona=self.otra, funcion="audio")
        personas = [self.persona.pk, self.otra.pk]
        self.assertEqual(self.avisos(personas=personas, hora="19:59"), [{
            "persona": self.otra.pk, "actividad": "Reunión", "fecha": self.fecha,
            "inicio": "19:30", "fin": None, "estado": "publicado",
        }])
        self.assertEqual(self.avisos(personas=personas, hora="20:00"), [])
        self.assertEqual(self.consultar(personas=[self.persona.nombre]).status_code, 400)

    def test_al_editar_publica_excluye_su_programa_y_detecta_otra_reunion(self):
        propia = self.reunion(hora="19:30", estado="publicado")
        Apoyo.objects.create(reunion=propia, persona=self.otra, funcion="video")
        otra = Reunion.objects.create(
            fecha=self.fecha, hora="20:00", tipo="entre_semana", estado="borrador", titulo="Otra reunión",
        )
        parte = Parte.objects.create(reunion=otra, orden=1, duracion_minutos=15)
        Asignacion.objects.create(parte=parte, persona=self.persona, rol="Presidente")
        consulta = {"reunion": propia.pk, "personas": [self.persona.pk, self.otra.pk]}
        self.assertEqual(self.avisos(**consulta, duracion_minutos=30), [])
        self.assertEqual(self.avisos(**consulta, duracion_minutos=31), [{
            "persona": self.persona.pk, "actividad": "Reunión", "fecha": self.fecha,
            "inicio": "20:00", "fin": "20:15", "estado": "borrador",
        }])
        self.usuario.user_permissions.remove(Permission.objects.get(codename="view_apoyo"))
        self.assertEqual(self.consultar(**consulta).status_code, 403)

    def test_publicados_visibles_y_borradores_segun_responsabilidad(self):
        for estado in ("publicado", "borrador", "cancelado"):
            Salida.objects.create(
                fecha=self.fecha, hora="19:45", conductor=self.otra, auxiliar=self.persona,
                estado=estado, notas="PRIVADO",
            )
            self.turno(estado)
        self.assertEqual(self.avisos(), [
            {
                "persona": self.persona.pk, "actividad": "Exhibidores", "fecha": self.fecha,
                "inicio": "19:30", "fin": "20:00", "estado": "publicado",
            },
            {
                "persona": self.persona.pk, "actividad": "Predicación", "fecha": self.fecha,
                "inicio": "19:45", "fin": None, "estado": "publicado",
            },
        ])
        self.permitir("view_salida", "view_turnoexhibidor")
        self.assertEqual(len(self.avisos()), 2)
        self.permitir("change_salida", "add_turnoexhibidor")
        self.assertEqual(
            [a["actividad"] for a in self.avisos() if a["estado"] == "borrador"],
            ["Predicación"],
        )
        self.permitir("view_lugar_exhibidores")
        self.assertEqual(len(self.avisos()), 4)

    def test_cuenta_solo_quienes_se_esperan_en_el_turno(self):
        turno = self.turno()
        cambio = SeguimientoExhibidor.objects.create(
            turno=turno, persona=self.persona, ausente=True, sustituto=self.otra,
        )
        personas = [self.persona.pk, self.otra.pk]
        self.assertEqual([a["persona"] for a in self.avisos(personas=personas)], [self.otra.pk])
        cambio.sustituto = None
        cambio.save()
        self.assertEqual(self.avisos(personas=personas), [])

    def test_consultas_no_crecen_por_programa_ni_participante(self):
        self.reunion()
        self.turno()
        with CaptureQueriesContext(connection) as consultas:
            self.assertEqual(len(self.avisos()), 2)
        for _ in range(3):
            self.reunion()
            SeguimientoExhibidor.objects.create(
                turno=self.turno(), persona=self.persona, ausente=True, sustituto=self.otra,
            )
        with self.assertNumQueries(len(consultas)):
            self.assertEqual(len(self.avisos(personas=[self.persona.pk, self.otra.pk])), 8)

    def test_intervalos_contiguos_y_salidas_sin_hora_final(self):
        self.reunion(hora="18:30")
        self.reunion(hora="21:00")
        for hora in ("19:29", "19:30", "20:59", "21:00"):
            Salida.objects.create(fecha=self.fecha, hora=hora, conductor=self.persona, estado="publicado")
        self.assertEqual([a["inicio"] for a in self.avisos()], ["19:30", "20:59"])
        self.assertEqual([a["inicio"] for a in self.avisos(duracion_minutos=None)], ["19:30"])

    def test_duracion_incompleta_usa_solo_minutos_conocidos(self):
        reunion = self.reunion(minutos=None)
        self.assertEqual(self.avisos(), [])
        self.assertEqual(len(self.avisos(hora="19:00", duracion_minutos=None)), 1)
        Parte.objects.create(reunion=reunion, orden=2, duracion_minutos=45)
        self.assertEqual([a["fin"] for a in self.avisos(duracion_minutos=None)], [None])
        self.assertEqual(self.avisos(hora="19:45"), [])

    def test_medianoche_en_ambas_direcciones(self):
        reunion = self.reunion(hora="23:30", minutos=60, estado="publicado")
        siguiente = "2027-03-03"
        Salida.objects.create(fecha=siguiente, hora="00:10", conductor=self.persona, estado="publicado")
        avisos = self.avisos(fecha=siguiente, hora="00:05", duracion_minutos=None)
        self.assertEqual([(a["fecha"], a["fin"]) for a in avisos], [(self.fecha, "00:30")])
        avisos = self.avisos(hora="23:30", duracion_minutos=60, reunion=reunion.pk)
        self.assertEqual([(a["fecha"], a["inicio"]) for a in avisos], [(siguiente, "00:10")])


class CoincidenciasSalidasTests(BaseCoincidencias):
    ruta = "/api/editores/predicacion/coincidencias/"

    def setUp(self):
        super().setUp()
        self.permitir(
            "view_persona", "view_lugar_predicacion", "view_territorio",
            "view_salida", "change_salida",
        )
        self.fila = {
            "id": None, "fecha": self.fecha, "hora": "19:30",
            "conductor": self.persona.pk, "auxiliar": None,
        }
        self.datos = {"desde": "2027-03-01", "hasta": "2027-03-07", "filas": [self.fila]}

    def test_requiere_sesion_csrf_post_y_permisos_del_editor(self):
        self.assertEqual(self.client.get(self.ruta).status_code, 405)
        protegido = Client(enforce_csrf_checks=True)
        protegido.force_login(self.usuario)
        self.assertEqual(
            protegido.post(self.ruta, self.datos, content_type="application/json").status_code,
            403,
        )
        self.client.logout()
        self.assertEqual(self.consultar().status_code, 403)
        self.client.force_login(self.usuario)
        self.permitir("add_salida", "view_lugar_exhibidores")
        for permiso in ("change_salida", "view_lugar_predicacion", "view_persona", "view_territorio", "view_salida"):
            with self.subTest(permiso=permiso):
                self.usuario.user_permissions.remove(Permission.objects.get(codename=permiso))
                self.assertEqual(self.consultar().status_code, 403)
                self.permitir(permiso)
        self.assertEqual(self.consultar().status_code, 200)

    def test_rechaza_campos_ajenos_y_filas_invalidas_o_fuera_del_periodo(self):
        propia = Salida.objects.create(fecha=self.fecha, hora="19:30")
        fuera = Salida.objects.create(fecha="2027-03-08", hora="19:30")
        for datos in (
            {"desde": "2027-03-08"}, {"hasta": "2027-03-08"},
            {"desde": "0001-01-01", "hasta": "0001-01-07", "filas": []},
            {"duracion_minutos": 30}, {"filas": [self.fila] * 201},
            {"filas": [{**self.fila, "id": propia.pk}] * 2},
        ):
            with self.subTest(datos=datos):
                self.assertEqual(self.consultar(**datos).status_code, 400)
        for datos in (
            {"id": fuera.pk}, {"id": -1}, {"fecha": "2027-03-08"}, {"hora": "24:00"},
            {"conductor": 2**63}, {"auxiliar": 0}, {"estado": "cancelado"},
            {"notas_privadas": "PRIVADO"}, {"telefono_conductor": "PRIVADO"},
        ):
            with self.subTest(datos=datos):
                self.assertEqual(self.consultar(filas=[{**self.fila, **datos}]).status_code, 400)
        self.assertEqual(self.avisos(filas=[]), [])

    def test_compara_la_hoja_actual_sin_duplicar_originales_ni_guardar(self):
        publicada = Salida.objects.create(
            fecha=self.fecha, hora="19:30", estado="publicado", conductor=self.persona,
            telefono_conductor="PRIVADO", acceso_virtual="PRIVADO",
        )
        cancelada = Salida.objects.create(
            fecha=self.fecha, hora="19:30", estado="cancelado", conductor=self.persona,
        )
        # Este borrador se quitó en el editor. No se debe comparar con su versión guardada.
        Salida.objects.create(fecha=self.fecha, hora="19:30", conductor=self.persona)
        filas = [
            {**self.fila, "fecha": ""}, self.fila,
            {**self.fila, "id": publicada.pk, "hora": "19:31:00"},
            {**self.fila, "hora": ""}, {**self.fila, "id": cancelada.pk},
            {**self.fila, "conductor": None},
        ]
        self.assertEqual(self.avisos(filas=filas), [])
        filas.append({**self.fila, "hora": "19:31", "conductor": self.otra.pk, "auxiliar": self.persona.pk})
        respuesta = self.consultar(filas=filas)
        self.assertIn("no-store", respuesta["Cache-Control"])
        self.assertEqual(respuesta.json(), {"coincidencias": [
            {
                "fila": indice, "persona": self.persona.pk, "actividad": "Predicación",
                "fecha": self.fecha, "inicio": "19:31", "fin": None, "estado": estado,
            }
            for indice, estado in [(2, "borrador"), (6, "publicado")]
        ]})
        publicada.refresh_from_db()
        self.assertEqual(publicada.hora.strftime("%H:%M"), "19:30")
        self.assertEqual(Salida.objects.count(), 3)

    def test_agrupa_coincidencias_identicas_sin_inventar_duracion(self):
        filas = [self.fila] * 3 + [
            {**self.fila, "hora": "19:31"}, {**self.fila, "fecha": "2027-03-03"},
            {**self.fila, "conductor": self.otra.pk},
        ]
        self.assertEqual([a["fila"] for a in self.avisos(filas=filas)], [0, 1, 2])

    def test_reuniones_apoyos_y_sustituciones_publicados_sin_datos_privados(self):
        reunion = self.reunion(estado="publicado")
        Apoyo.objects.create(reunion=reunion, persona=self.persona, funcion="audio")
        Apoyo.objects.create(reunion=reunion, persona=self.otra, funcion="video")
        SeguimientoExhibidor.objects.create(
            turno=self.turno(), persona=self.persona, ausente=True, sustituto=self.otra,
        )
        self.reunion(estado="cancelado")
        self.turno(estado="cancelado")
        fila = {**self.fila, "auxiliar": self.otra.pk}
        avisos = self.avisos(filas=[fila, {**fila, "hora": "20:00"}, {**fila, "hora": "18:59"}])
        self.assertEqual(avisos, [
            {
                "fila": 0, "persona": persona.pk, "actividad": actividad, "fecha": self.fecha,
                "inicio": inicio, "fin": "20:00", "estado": "publicado",
            }
            for persona, actividad, inicio in [
                (self.persona, "Reunión", "19:00"), (self.otra, "Reunión", "19:00"),
                (self.otra, "Exhibidores", "19:30"),
            ]
        ])

    def test_borradores_solo_con_acceso_al_editor_correspondiente(self):
        self.reunion()
        self.turno(estado="borrador")
        self.assertEqual(self.avisos(), [])
        self.permitir("view_reunion", "view_parte", "view_asignacion", "view_turnoexhibidor")
        self.assertEqual(self.avisos(), [])
        self.permitir("change_reunion", "add_turnoexhibidor")
        self.assertEqual(self.avisos(), [])
        self.permitir("view_apoyo")
        self.assertEqual([a["actividad"] for a in self.avisos()], ["Reunión"])
        self.permitir("view_lugar_exhibidores")
        self.assertEqual([a["actividad"] for a in self.avisos()], ["Reunión", "Exhibidores"])

    def test_reunion_del_dia_anterior_solo_cuenta_los_minutos_conocidos(self):
        reunion = self.reunion(hora="23:30", minutos=60, estado="publicado")
        Parte.objects.create(reunion=reunion, orden=2, duracion_minutos=None)
        siguiente = "2027-03-03"
        filas = [{**self.fila, "fecha": siguiente, "hora": hora} for hora in ("00:00", "00:30")]
        self.assertEqual(self.avisos(desde=siguiente, hasta=siguiente, filas=filas), [{
            "fila": 0, "persona": self.persona.pk, "actividad": "Reunión", "fecha": self.fecha,
            "inicio": "23:30", "fin": None, "estado": "publicado",
        }])

    def test_consultas_no_crecen_por_salida(self):
        self.reunion(estado="publicado")
        self.turno()
        with CaptureQueriesContext(connection) as consultas:
            self.assertEqual(len(self.avisos()), 2)
        filas = [{**self.fila, "hora": f"19:{i:02d}"} for i in range(30, 50)]
        with self.assertNumQueries(len(consultas)):
            self.assertEqual(len(self.avisos(filas=filas)), 40)
