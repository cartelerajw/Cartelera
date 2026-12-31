"""Respuestas personales y seguimiento privado de programas publicados."""

from datetime import time, timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import Client, TestCase
from django.utils import timezone

from congregacion.models import Grupo, Integrante, Persona
from predicacion.models import AvisoSalida, Lugar, Salida, SeguimientoExhibidor, TurnoExhibidor
from reuniones.models import Apoyo, Asignacion, AvisoReunion, Parte, Reunion


class ParticipacionesTests(TestCase):
    ruta = "/api/mi-ficha/participacion/"
    listas = ("asignaciones", "apoyos", "salidas", "exhibidores")

    @classmethod
    def setUpTestData(cls):
        usuarios = get_user_model().objects
        cls.admin = usuarios.create_superuser("responsable_ficticio")
        cls.cuenta = usuarios.create_user("cuenta_ana")
        cls.otra = usuarios.create_user("cuenta_luz")
        cls.ana = Persona.objects.create(
            usuario=cls.cuenta, nombre="Ana Ejemplo", telefono="CONTACTO PRIVADO", email="ana@example.org",
        )
        cls.luz = Persona.objects.create(usuario=cls.otra, nombre="Luz Ejemplo")
        cls.sin_cuenta = Persona.objects.create(nombre="Sin vínculo")
        cls.fecha = timezone.localdate() + timedelta(days=5)
        cls.periodo = {"desde": cls.fecha, "hasta": cls.fecha}
        cls.reunion = Reunion.objects.create(
            fecha=cls.fecha, hora=time(10), tipo="publica", estado="publicado",
            titulo="Reunión de prueba", acceso_virtual="ACCESO PRIVADO",
        )
        cls.parte = Parte.objects.create(
            reunion=cls.reunion, orden=1, titulo="Lectura semanal", duracion_minutos=4,
        )
        cls.puesto = Asignacion.objects.create(parte=cls.parte, rol="Lector", persona=cls.ana)
        cls.apoyo = Apoyo.objects.create(reunion=cls.reunion, funcion="audio", persona=cls.ana)
        cls.salida = Salida.objects.create(
            fecha=cls.fecha, hora=time(15), conductor=cls.ana, auxiliar=cls.luz, estado="publicado",
            encuentro="Plaza", notas_privadas="NOTAS PRIVADAS", telefono_conductor="TELÉFONO INTERNO",
        )
        cls.turno = TurnoExhibidor.objects.create(
            fecha=cls.fecha, inicio=time(17), fin=time(18), estado="publicado",
            lugar=Lugar.objects.create(nombre="Punto de prueba", enlace="https://privado.example.org"),
        )
        cls.turno.participantes.add(cls.ana)
        cls.programas = {"reuniones": cls.reunion, "salidas": cls.salida, "exhibidores": cls.turno}

    def setUp(self):
        self.client.force_login(self.cuenta)
        self.responsable = Client()
        self.responsable.force_login(self.admin)

    def ficha(self, periodo=None):
        r = self.client.get("/api/mi-ficha/", periodo or self.periodo)
        self.assertEqual(r.status_code, 200, r.content)
        self.assertIn("no-store", r["Cache-Control"])
        return r.json()

    def tareas(self):
        ficha = self.ficha()
        return {nombre: ficha[nombre][0]["participacion"] for nombre in self.listas}

    def responder(self, tarea, respuesta="confirmado", *, codigo=200, cliente=None, **extra):
        datos = {k: tarea[k] for k in ("tipo", "id", "version")}
        r = (cliente or self.client).post(
            self.ruta, {**datos, "respuesta": respuesta, **extra}, content_type="application/json",
        )
        self.assertEqual(r.status_code, codigo, r.content)
        if codigo == 409:
            self.assertTrue(r.json()["detail"])
        if codigo == 200:
            self.assertIn("no-store", r["Cache-Control"])
            nueva = r.json()["participacion"]
            self.assertEqual(nueva["estado"], respuesta)
            self.assertNotEqual(tarea["version"], nueva["version"])
            return nueva

    def resumen(self, seccion, *, cliente=None, codigo=200):
        ruta = f"/api/participaciones/{seccion}/{self.programas[seccion].pk}/"
        r = (cliente or self.responsable).get(ruta)
        self.assertEqual(r.status_code, codigo, r.content)
        if codigo != 200:
            return
        self.assertIn("no-store", r["Cache-Control"])
        for privado in (self.ana.telefono, self.ana.email, self.reunion.acceso_virtual,
                        self.salida.notas_privadas, self.salida.telefono_conductor, self.turno.lugar.enlace):
            self.assertNotContains(r, privado)
        datos = r.json()
        self.assertEqual(set(datos), {"titulo", "fecha", "hora", "respuestas"})
        self.assertEqual(datos["fecha"], self.fecha.isoformat())
        for fila in datos["respuestas"]:
            self.assertEqual(set(fila), {"nombre", "rol", "estado"})
        return datos["respuestas"]

    def test_cada_tarea_tiene_su_respuesta_sin_cambiar_asignaciones_avisos_ni_asistencia(self):
        tareas = self.tareas()
        for nombre, tipo, objeto in (
            ("asignaciones", "asignacion", self.puesto), ("apoyos", "apoyo", self.apoyo),
            ("salidas", "salida", self.salida), ("exhibidores", "exhibidor", self.turno),
        ):
            tarea = tareas[nombre]
            self.assertEqual((tarea["tipo"], tarea["id"]), (tipo, objeto.pk))
            self.assertEqual(tarea["estado"], "pendiente")
            self.assertTrue(tarea["puede_responder"])
            self.assertTrue(tarea["rol"])
        self.responder(tareas["asignaciones"])
        self.responder(tareas["apoyos"], "rechazado")
        self.responder(tareas["salidas"], "rechazado")
        self.responder(tareas["exhibidores"])
        self.assertEqual(
            {k: v["estado"] for k, v in self.tareas().items()},
            {"asignaciones": "confirmado", "apoyos": "rechazado", "salidas": "rechazado",
             "exhibidores": "confirmado"},
        )
        reunion = self.resumen("reuniones")
        self.assertEqual(len(reunion), 2)
        self.assertEqual({r["nombre"] for r in reunion}, {self.ana.nombre})
        self.assertIn("Lectura semanal", next(r["rol"] for r in reunion if r["estado"] == "confirmado"))
        self.assertIn("Audio", next(r["rol"] for r in reunion if r["estado"] == "rechazado"))
        self.assertEqual({r["nombre"]: r["estado"] for r in self.resumen("salidas")}, {
            self.ana.nombre: "rechazado", self.luz.nombre: "pendiente",
        })
        self.assertEqual(self.resumen("exhibidores")[0]["estado"], "confirmado")
        self.assertEqual(Salida.objects.get(pk=self.salida.pk).conductor_id, self.ana.pk)
        self.assertEqual(Apoyo.objects.get(pk=self.apoyo.pk).persona_id, self.ana.pk)
        self.assertFalse(AvisoReunion.objects.exists())
        self.assertFalse(AvisoSalida.objects.exists())
        self.assertFalse(SeguimientoExhibidor.objects.exists())

    def test_cambiar_de_opinion_y_dos_pestanas(self):
        original = self.tareas()["asignaciones"]
        aceptada = self.responder(original)
        self.responder(original, "rechazado", codigo=409)
        self.assertEqual(self.tareas()["asignaciones"]["estado"], "confirmado")
        rechazada = self.responder(aceptada, "rechazado")
        self.responder(rechazada)
        self.assertEqual(self.tareas()["asignaciones"]["estado"], "confirmado")
        self.assertEqual(len(self.resumen("reuniones")), 2)

    def test_sesion_csrf_y_campos_estrictos(self):
        tarea = self.tareas()["asignaciones"]
        self.responder(tarea, cliente=Client(), codigo=403)
        protegido = Client(enforce_csrf_checks=True)
        protegido.force_login(self.cuenta)
        self.responder(tarea, cliente=protegido, codigo=403)
        self.assertEqual(self.client.get(self.ruta).status_code, 405)
        self.responder(tarea, "pendiente", codigo=400)
        self.responder(tarea, codigo=400, persona=self.luz.pk)
        self.responder(tarea, codigo=400, tipo="responsabilidad")
        self.responder(tarea, codigo=400, id=-1)
        self.assertEqual(self.tareas()["asignaciones"]["estado"], "pendiente")

    def test_solo_la_ficha_activa_propia_puede_responder(self):
        tarea = self.tareas()["asignaciones"]
        self.responder(tarea, cliente=self.responsable, codigo=404)
        self.client.force_login(self.otra)
        self.responder(tarea, codigo=404)
        self.client.force_login(self.cuenta)
        self.ana.activo = False
        self.ana.save(update_fields=["activo"])
        self.responder(tarea, codigo=404)

    def test_version_ligada_a_la_persona_aun_cuando_comparten_salida(self):
        tarea = self.tareas()["salidas"]
        self.client.force_login(self.otra)
        auxiliar = self.ficha()["salidas"][0]["participacion"]
        self.assertIn("Auxiliar", auxiliar["rol"])
        self.assertNotEqual(tarea["version"], auxiliar["version"])
        self.responder(tarea, codigo=409)
        self.responder(auxiliar)
        self.client.force_login(self.cuenta)
        self.assertEqual(self.tareas()["salidas"]["estado"], "pendiente")

    def test_respuestas_y_versiones_no_aparecen_en_cartelera_ni_en_la_ficha_de_terceros(self):
        Integrante.objects.create(grupo=Grupo.objects.create(nombre="Grupo ficticio"), persona=self.ana)
        for tarea in self.tareas().values():
            self.responder(tarea, "rechazado")
        for ruta in ("/api/reuniones/", "/api/salidas/", "/api/exhibidores/",
                     f"/api/fichas/{self.ana.pk}/"):
            with self.subTest(ruta=ruta):
                r = self.responsable.get(ruta, self.periodo)
                self.assertEqual(r.status_code, 200)
                self.assertNotContains(r, '"participacion"')
                self.assertNotContains(r, '"rechazado"')

    def test_encargados_por_area_y_revocacion_de_permisos(self):
        permisos = self.cuenta.user_permissions
        recursos = [
            f"{accion}_{modelo}" for modelo in ("parte", "asignacion", "apoyo")
            for accion in ("view", "add", "change")
        ]
        for seccion in self.programas:
            self.resumen(seccion, cliente=Client(), codigo=403)
            self.resumen(seccion, cliente=self.client, codigo=403)
        for area, codigos in (
            ("reuniones", ["view_reunion", "view_asignacion", "view_apoyo", "view_parte", "avisar_asignaciones"]),
            ("reuniones", ["view_reunion", "change_reunion", *recursos]),
            ("salidas", ["view_salida", "avisar_salidas"]),
            ("salidas", ["view_salida", "change_salida", "view_territorio", "view_lugar_predicacion"]),
            ("exhibidores", ["view_turnoexhibidor", "change_turnoexhibidor", "view_lugar_exhibidores"]),
        ):
            with self.subTest(area=area, permisos=codigos):
                permisos.set(Permission.objects.filter(codename__in=["view_persona", *codigos]))
                matriz = self.client.get("/api/permisos/").json()["participaciones"]
                for seccion in self.programas:
                    self.assertEqual(matriz[seccion], seccion == area)
                    self.resumen(seccion, cliente=self.client, codigo=200 if seccion == area else 403)
                permisos.remove(Permission.objects.get(codename="view_persona"))
                self.resumen(area, cliente=self.client, codigo=403)

    def test_sin_cuenta_e_invitado_no_se_cuentan_como_pendientes(self):
        Asignacion.objects.create(parte=self.parte, rol="Ayudante", persona=self.sin_cuenta)
        Asignacion.objects.create(parte=self.parte, rol="Orador", orador_externo="Invitado de prueba")
        Asignacion.objects.create(parte=self.parte, rol="Vacante")
        self.cuenta.is_active = False
        self.cuenta.save(update_fields=["is_active"])
        filas = self.resumen("reuniones")
        self.assertCountEqual([r["nombre"] for r in filas], [
            self.ana.nombre, self.ana.nombre, self.sin_cuenta.nombre, "Invitado de prueba",
        ])
        self.assertEqual({r["estado"] for r in filas}, {"sin_cuenta"})

    def test_corregir_notas_conserva_respuesta_cambiar_hora_la_invalida(self):
        aceptada = self.responder(self.tareas()["asignaciones"])
        self.reunion.notas = "Nota general"
        self.reunion.save(update_fields=["notas"])
        self.assertEqual(self.tareas()["asignaciones"]["estado"], "confirmado")
        self.reunion.hora = time(11)
        self.reunion.save(update_fields=["hora"])
        self.responder(aceptada, "rechazado", codigo=409)
        nueva = self.tareas()["asignaciones"]
        self.assertEqual(nueva["estado"], "pendiente")
        self.assertEqual({r["estado"] for r in self.resumen("reuniones")}, {"pendiente"})
        self.responder(nueva)

    def test_reasignar_un_puesto_no_traspasa_respuesta_ni_afecta_apoyo(self):
        tareas = self.tareas()
        anterior = self.responder(tareas["asignaciones"], "rechazado")
        self.responder(tareas["apoyos"])
        self.puesto.persona = self.luz
        self.puesto.save(update_fields=["persona"])
        self.responder(anterior, codigo=404)
        self.assertEqual(self.ficha()["asignaciones"], [])
        self.client.force_login(self.otra)
        self.assertEqual(self.ficha()["asignaciones"][0]["participacion"]["estado"], "pendiente")
        self.assertEqual({r["nombre"]: r["estado"] for r in self.resumen("reuniones")}, {
            self.luz.nombre: "pendiente", self.ana.nombre: "confirmado",
        })

    def test_sustituto_vigente_responde_y_no_modifica_el_seguimiento(self):
        anterior = self.responder(self.tareas()["exhibidores"], "rechazado")
        cambio = SeguimientoExhibidor.objects.create(
            turno=self.turno, persona=self.ana, ausente=True, sustituto=self.luz, avisado=True,
        )
        self.assertEqual(self.ficha()["exhibidores"], [])
        self.responder(anterior, codigo=404)
        self.client.force_login(self.otra)
        nueva = self.ficha()["exhibidores"][0]["participacion"]
        self.assertEqual(nueva["estado"], "pendiente")
        self.responder(nueva)
        self.assertEqual([(r["nombre"], r["estado"]) for r in self.resumen("exhibidores")], [
            (self.luz.nombre, "confirmado"),
        ])
        cambio.refresh_from_db()
        self.assertTrue(cambio.ausente and cambio.avisado)
        self.assertIsNone(cambio.asistencia)
        self.assertEqual(cambio.sustituto_id, self.luz.pk)

    def test_cancelados_y_borradores_no_permiten_responder_ni_consultar_seguimiento(self):
        tareas = self.tareas()
        for estado in ("cancelado", "borrador"):
            for seccion, programa in self.programas.items():
                programa.estado = estado
                programa.save(update_fields=["estado"])
                self.resumen(seccion, codigo=404)
            ficha = self.ficha()
            for nombre, tarea in tareas.items():
                with self.subTest(estado=estado, lista=nombre):
                    self.responder(tarea, codigo=404)
                    if estado == "borrador":
                        self.assertEqual(ficha[nombre], [])
                    else:
                        self.assertNotIn("participacion", ficha[nombre][0])

    def test_el_pasado_no_se_puede_confirmar(self):
        tarea = self.tareas()["salidas"]
        ayer = timezone.localdate() - timedelta(days=1)
        self.salida.fecha = ayer
        self.salida.save(update_fields=["fecha"])
        salida = self.ficha({"desde": ayer, "hasta": ayer})["salidas"][0]
        anterior = salida.get("participacion")
        if anterior:
            self.assertFalse(anterior["puede_responder"])
        self.responder(anterior or tarea, codigo=409)

    def test_retirar_y_republicar_el_mismo_programa_exige_nuevas_respuestas(self):
        anteriores = {nombre: self.responder(tarea) for nombre, tarea in self.tareas().items()}
        # Sin consultar la ficha entre ambos cambios. La publicación final es idéntica.
        for programa in self.programas.values():
            programa.estado = "borrador"
            programa.save(update_fields=["estado"])
            programa.estado = "publicado"
            programa.save(update_fields=["estado"])
        actuales = self.tareas()
        for nombre, anterior in anteriores.items():
            with self.subTest(lista=nombre):
                self.assertEqual(actuales[nombre]["id"], anterior["id"])
                self.assertEqual(actuales[nombre]["estado"], "pendiente")
                self.responder(anterior, "rechazado", codigo=409)
        for seccion in self.programas:
            self.assertEqual({r["estado"] for r in self.resumen(seccion)}, {"pendiente"})

    def test_devolver_el_mismo_puesto_no_recupera_el_rechazo_anterior(self):
        tareas = self.tareas()
        rechazada = self.responder(tareas["asignaciones"], "rechazado")
        self.responder(tareas["apoyos"])
        self.puesto.persona = self.luz
        self.puesto.save(update_fields=["persona"])
        self.puesto.persona = self.ana
        self.puesto.save(update_fields=["persona"])
        actuales = self.tareas()
        self.assertEqual(actuales["asignaciones"]["id"], rechazada["id"])
        self.assertEqual(actuales["asignaciones"]["estado"], "pendiente")
        self.assertEqual(actuales["apoyos"]["estado"], "confirmado")
        self.responder(rechazada, codigo=409)
        self.responder(actuales["asignaciones"])

    def test_reincorporar_al_titular_del_turno_no_reactiva_su_confirmacion(self):
        titular = self.responder(self.tareas()["exhibidores"])
        cambio = SeguimientoExhibidor(
            turno=self.turno, persona=self.ana, ausente=True, sustituto=self.luz,
        )
        cambio.save()
        self.client.force_login(self.otra)
        suplente = self.ficha()["exhibidores"][0]["participacion"]
        self.responder(suplente, "rechazado")
        cambio.ausente = False
        cambio.sustituto = None
        cambio.save(update_fields=["ausente", "sustituto"])
        self.assertEqual(self.ficha()["exhibidores"], [])
        self.client.force_login(self.cuenta)
        nueva = self.tareas()["exhibidores"]
        self.assertEqual(nueva["estado"], "pendiente")
        self.assertEqual([(r["nombre"], r["estado"]) for r in self.resumen("exhibidores")], [
            (self.ana.nombre, "pendiente"),
        ])
        self.responder(titular, "rechazado", codigo=409)
        self.responder(nueva)

    def test_cambiar_auxiliar_conserva_la_respuesta_del_conductor(self):
        self.responder(self.tareas()["salidas"])
        self.client.force_login(self.otra)
        self.responder(self.ficha()["salidas"][0]["participacion"], "rechazado")
        for persona in (self.sin_cuenta, self.luz):
            self.salida.auxiliar = persona
            self.salida.save(update_fields=["auxiliar"])
        self.assertEqual({r["nombre"]: r["estado"] for r in self.resumen("salidas")}, {
            self.ana.nombre: "confirmado", self.luz.nombre: "pendiente",
        })

    def test_volver_al_horario_anterior_no_recupera_respuestas(self):
        self.responder(self.tareas()["salidas"])
        for hora in (time(16), time(15)):
            self.salida.hora = hora
            self.salida.save(update_fields=["hora"])
        self.assertEqual(self.tareas()["salidas"]["estado"], "pendiente")

    def test_cambiar_el_tema_no_invalida_otros_puestos(self):
        for nombre in ("asignaciones", "apoyos"):
            self.responder(self.tareas()[nombre])
        self.parte.titulo = "Otro tema"
        self.parte.save(update_fields=["titulo"])
        tareas = self.tareas()
        self.assertEqual(tareas["asignaciones"]["estado"], "pendiente")
        self.assertEqual(tareas["apoyos"]["estado"], "confirmado")

    def test_avisar_conserva_respuesta_quitar_participante_la_retira(self):
        self.responder(self.tareas()["exhibidores"])
        SeguimientoExhibidor.objects.create(turno=self.turno, persona=self.ana, avisado=True)
        self.assertEqual(self.tareas()["exhibidores"]["estado"], "confirmado")
        self.turno.participantes.remove(self.ana)
        self.turno.participantes.add(self.ana)
        self.assertEqual(self.tareas()["exhibidores"]["estado"], "pendiente")
