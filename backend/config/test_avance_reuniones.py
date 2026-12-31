from datetime import date, time, timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext

from congregacion.models import Persona
from reuniones.models import Apoyo, Asignacion, Parte, Reunion
from .panel import avance_reunion


class AvanceReunionesTests(TestCase):
    panel = "/api/panel/reuniones/"
    editor = "/api/editores/reuniones/"
    filtros = {"estado": "borrador", "tipo": "entre_semana"}

    def setUp(self):
        self.usuario = get_user_model().objects.create_user(username="editor_ficticio")
        self.usuario.user_permissions.set(Permission.objects.filter(
            content_type__app_label="reuniones",
            codename__in=["view_reunion", "change_reunion", "view_parte", "view_asignacion", "view_apoyo"],
        ))
        self.usuario.user_permissions.add(Permission.objects.get(
            content_type__app_label="congregacion", codename="view_persona",
        ))
        self.client.force_login(self.usuario)

    def reunion(self, fecha="2027-03-02", hora="19:30", tipo="entre_semana", estado="borrador"):
        return Reunion.objects.create(
            fecha=fecha, hora=hora, tipo=tipo, estado=estado, titulo="Programa ficticio",
        )

    def test_avance_cuenta_puestos_por_clasificacion_y_excluye_apoyos(self):
        reunion = self.reunion()
        self.reunion(fecha="2027-03-09")
        persona = Persona.objects.create(nombre="Persona ficticia")
        segunda = Parte.objects.create(reunion=reunion, orden=2)
        primera = Parte.objects.create(reunion=reunion, orden=1)
        Asignacion.objects.create(parte=primera, rol="Presidente", requerido=True, persona=persona)
        Asignacion.objects.create(parte=primera, rol="Oración", requerido=None, persona=persona)
        Asignacion.objects.create(parte=segunda, rol="Estudiante", requerido=True)
        Asignacion.objects.create(parte=segunda, rol="Ayudante", requerido=False)
        Asignacion.objects.create(parte=segunda, rol="Lector", requerido=None)
        Apoyo.objects.create(reunion=reunion, funcion="video", persona=persona)
        Apoyo.objects.create(reunion=reunion, funcion="audio", persona=persona)

        fila, vacia = self.client.get(self.panel, self.filtros).json()["registros"]
        self.assertEqual(fila["avance"], {
            "total": 5, "asignados": 2, "necesarios_pendientes": 1,
            "opcionales_pendientes": 1, "sin_clasificar_pendientes": 1,
        })
        self.assertEqual(vacia["avance"], dict.fromkeys(fila["avance"], 0))
        detalle = self.client.get(f"{self.editor}{reunion.pk}/").json()
        self.assertEqual(fila["version_publicacion"], detalle["version"])
        self.assertEqual([p["id"] for p in detalle["partes"]], [primera.pk, segunda.pk])
        self.assertEqual([a["funcion"] for a in detalle["apoyos"]], ["audio", "video"])

    def test_el_orador_invitado_sin_ficha_cuenta_como_asignado(self):
        reunion = self.reunion(tipo="publica")
        parte = Parte.objects.create(reunion=reunion, orden=1)
        Asignacion.objects.create(parte=parte, rol="Orador", requerido=True, orador_externo="Invitado ficticio")
        self.assertEqual(avance_reunion(reunion)["asignados"], 1)

    def test_orden_de_borradores_solo_para_vida_y_ministerio(self):
        siguiente = self.reunion(fecha="2027-03-09")
        tarde = self.reunion(hora="20:00")
        primero = self.reunion()
        segundo = self.reunion()
        publica = self.reunion(tipo="publica")
        otra = self.reunion(tipo="publica", fecha="2027-03-09")
        self.reunion(estado="publicado")
        self.reunion(estado="cancelado")
        orden = [primero.pk, segundo.pk, tarde.pk, siguiente.pk]
        filas = self.client.get(self.panel, self.filtros).json()["registros"]
        self.assertEqual([fila["id"] for fila in filas], orden)
        recorrido = self.client.get(self.editor, {"tipo": "entre_semana"}).json()["borradores"]
        self.assertEqual([fila["id"] for fila in recorrido], orden)
        self.assertEqual(recorrido[0], {"id": primero.pk, "fecha": "2027-03-02", "hora": "19:30:00"})
        publicas = self.client.get(self.panel, {**self.filtros, "tipo": "publica"}).json()["registros"]
        self.assertEqual([fila["id"] for fila in publicas], [otra.pk, publica.pk])
        self.assertNotIn("avance", publicas[0])
        self.assertNotIn("borradores", self.client.get(self.editor, {"tipo": "publica"}).json())

    def test_recorrido_completo_aunque_el_editor_solo_liste_100_recientes(self):
        inicio = date(2027, 3, 2)
        Reunion.objects.bulk_create([
            Reunion(fecha=inicio + timedelta(weeks=i), hora=time(19, 30), tipo="entre_semana", titulo="Ficticia")
            for i in range(101)
        ])
        datos = self.client.get(self.editor, {"tipo": "entre_semana"}).json()
        self.assertEqual(len(datos["registros"]), 100)
        self.assertEqual(len(datos["borradores"]), 101)
        self.assertEqual(datos["borradores"][0]["fecha"], inicio.isoformat())
        self.assertEqual(datos["borradores"][-1]["id"], datos["registros"][0]["id"])
        self.assertNotIn(datos["borradores"][0]["id"], [r["id"] for r in datos["registros"]])

    def test_avance_exige_lectura_de_partes_y_asignaciones_y_edicion_de_reunion(self):
        self.reunion()
        for codigo in ("view_parte", "view_asignacion"):
            permiso = self.usuario.user_permissions.get(codename=codigo)
            self.usuario.user_permissions.remove(permiso)
            with self.subTest(codigo=codigo):
                fila = self.client.get(self.panel, self.filtros).json()["registros"][0]
                self.assertNotIn("avance", fila)
                self.assertEqual(self.client.get(self.editor).status_code, 403)
            self.usuario.user_permissions.add(permiso)
        self.usuario.user_permissions.remove(self.usuario.user_permissions.get(codename="change_reunion"))
        self.assertEqual(self.client.get(self.panel, self.filtros).status_code, 403)
        self.assertNotIn("borradores", self.client.get(self.editor).json())

    def test_panel_precarga_todos_los_puestos_y_apoyos_de_la_pagina(self):
        for _ in range(3):
            reunion = self.reunion()
            for orden in range(1, 5):
                parte = Parte.objects.create(reunion=reunion, orden=orden)
                Asignacion.objects.create(parte=parte, rol="Lector", requerido=True)
        with CaptureQueriesContext(connection) as consultas:
            filas = self.client.get(self.panel, self.filtros).json()["registros"]
        self.assertEqual([fila["avance"]["total"] for fila in filas], [4, 4, 4])
        for modelo in (Parte, Asignacion, Apoyo):
            tabla = connection.ops.quote_name(modelo._meta.db_table)
            self.assertEqual(sum(f"FROM {tabla}" in q["sql"] for q in consultas), 1, tabla)
