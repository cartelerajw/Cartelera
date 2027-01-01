from datetime import date, time

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import Client, TestCase

from congregacion.models import Persona
from reuniones.models import Apoyo, Asignacion, AvisoReunion, Parte, Reunion


class AvisosReunionTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.admin = get_user_model().objects.create_superuser("responsable_prueba")
        cls.ana = Persona.objects.create(nombre="Ana Ejemplo", canal_avisos="whatsapp", telefono="099 123 456")
        cls.luz = Persona.objects.create(nombre="Luz Ejemplo", canal_avisos="correo", email="luz+avisos@example.org")
        cls.reunion = Reunion.objects.create(
            fecha=date(2027, 3, 2), hora=time(19, 30), tipo="entre_semana", titulo="Programa de prueba",
            estado="publicado", acceso_virtual="CLAVE PRIVADA", notas="NO INCLUIR",
        )
        cls.parte = Parte.objects.create(
            reunion=cls.reunion, titulo="Lectura semanal", orden=1, duracion_minutos=4, texto="NO INCLUIR",
        )
        cls.puesto = Asignacion.objects.create(parte=cls.parte, persona=cls.ana, rol="Lectura")
        cls.apoyo = Apoyo.objects.create(reunion=cls.reunion, persona=cls.ana, funcion="audio")
        cls.url = f"/api/editores/reuniones/{cls.reunion.pk}/avisos/"

    def setUp(self):
        self.client.force_login(self.admin)

    def resumen(self):
        r = self.client.get(self.url)
        self.assertEqual(r.status_code, 200, r.content)
        self.assertIn("no-store", r["Cache-Control"])
        for dato in (self.ana.telefono, "59899123456", self.luz.email, "CLAVE PRIVADA", "NO INCLUIR"):
            self.assertNotContains(r, dato)
        return r.json()

    def fila(self, persona=None):
        pk = (persona or self.ana).pk
        return next(a for a in self.resumen()["avisos"] if a["persona"] == pk)

    def enviar(self, accion, fila=None, estado=200):
        fila = fila or self.fila()
        datos = {k: fila[k] for k in ("persona", "version")}
        r = self.client.post(self.url, {**datos, "accion": accion}, content_type="application/json")
        self.assertEqual(r.status_code, estado, r.content)
        return r.json()

    def test_privacidad_permisos_delegables_y_csrf(self):
        cliente = Client(enforce_csrf_checks=True)
        self.assertEqual(cliente.get(self.url).status_code, 403)
        usuario = get_user_model().objects.create_user("ayudante")
        usuario.user_permissions.set(Permission.objects.filter(codename__in=[
            "view_reunion", "view_parte", "view_asignacion", "view_apoyo", "view_persona", "publicar_reunion",
        ]))
        cliente.force_login(usuario)
        self.assertEqual(cliente.get(self.url).status_code, 403)
        self.assertFalse(cliente.get("/api/permisos/").json()["avisos_reuniones"])
        permiso = Permission.objects.get(codename="avisar_asignaciones")
        especiales = self.client.get("/api/accesos/").json()["especiales"]
        self.assertIn("reuniones.avisar_asignaciones", [e["codigo"] for e in especiales])
        usuario.user_permissions.add(permiso)
        usuario.user_permissions.remove(Permission.objects.get(codename="publicar_reunion"))
        self.assertTrue(cliente.get("/api/permisos/").json()["avisos_reuniones"])
        self.assertEqual(cliente.get(self.url).status_code, 200)
        self.assertEqual(cliente.post(self.url, {}, content_type="application/json").status_code, 403)
        self.client.force_login(usuario)
        fila = self.fila()
        usuario.user_permissions.remove(permiso)
        self.enviar("abrir", fila, 403)
        self.enviar("marcar", fila, 403)
        self.assertFalse(AvisoReunion.objects.exists())

    def test_agrupa_partes_y_apoyo_sin_exponer_destino_hasta_preparar(self):
        Apoyo.objects.create(reunion=self.reunion, persona=self.luz, funcion="plataforma")
        self.assertEqual(len(self.resumen()["avisos"]), 2)
        ana, luz = self.fila(), self.fila(self.luz)
        self.assertEqual(ana["canal"], "whatsapp")
        self.assertIn("Lectura semanal", ana["mensaje"])
        self.assertIn("Audio", ana["mensaje"])
        self.assertNotIn("Plataforma", ana["mensaje"])
        self.assertNotIn(self.luz.nombre, ana["mensaje"])
        self.assertEqual(self.enviar("abrir", ana)["destino"], "59899123456")
        self.assertEqual(self.enviar("abrir", luz)["destino"], self.luz.email)
        self.assertFalse(AvisoReunion.objects.exists())
        self.enviar("abrir", {**ana, "persona": self.luz.pk}, 409)
        self.enviar("enviar", ana, 400)
        self.assertFalse(self.fila()["avisado"])

    def test_retirar_permiso_en_mi_ficha_bloquea_el_aviso_ya_preparado(self):
        titular = get_user_model().objects.create_user("titular_avisos")
        self.ana.usuario = titular
        self.ana.save(update_fields=["usuario"])
        fila = self.fila()
        self.assertEqual(self.enviar("abrir", fila)["destino"], "59899123456")
        personal = Client()
        personal.force_login(titular)
        preferencias = personal.get("/api/mi-ficha/").json()["preferencias_avisos"]
        r = personal.post("/api/mi-ficha/avisos/", {
            "canal": "", "version": preferencias["version"],
        }, content_type="application/json")
        self.assertEqual(r.status_code, 200)
        self.assertNotIn("destino", self.enviar("abrir", fila, 409))
        self.enviar("marcar", fila, 409)
        self.assertFalse(AvisoReunion.objects.exists())

    def test_marca_manual_concurrente_y_deshacer(self):
        fila = self.fila()
        self.enviar("marcar", fila)
        self.enviar("marcar", fila, 409)
        self.enviar("marcar", self.fila(), 409)
        self.assertTrue(self.fila()["avisado"])
        self.assertEqual(AvisoReunion.objects.get().usuario, self.admin)
        self.enviar("deshacer")
        self.assertFalse(self.fila()["avisado"])
        self.assertEqual(AvisoReunion.objects.get().anulado_por, self.admin)
        self.enviar("abrir", fila, 409)

    def test_cambio_de_hora_y_reversion_de_la_marca(self):
        self.enviar("marcar")
        Reunion.objects.filter(pk=self.reunion.pk).update(hora=time(20, 0))
        cambio = self.fila()
        self.assertEqual(cambio["evento"], "Cambio")
        self.assertIn("19:30", cambio["mensaje"])
        self.assertIn("20:00", cambio["mensaje"])
        self.assertFalse(cambio["avisado"])
        self.enviar("marcar", cambio)
        self.assertTrue(self.fila()["avisado"])
        self.enviar("deshacer")
        self.assertEqual(self.fila()["mensaje"], cambio["mensaje"])

    def test_correcciones_personales_y_baja_al_reasignar(self):
        self.enviar("marcar")
        Apoyo.objects.create(reunion=self.reunion, persona=self.luz, funcion="video")
        Reunion.objects.filter(pk=self.reunion.pk).update(notas="Otro texto")
        self.assertTrue(self.fila()["avisado"])
        Asignacion.objects.filter(pk=self.puesto.pk).update(persona=self.luz)
        self.assertEqual(self.fila()["evento"], "Cambio")
        self.apoyo.delete()
        baja = self.fila()
        self.assertEqual(baja["evento"], "Baja de asignación")
        self.assertNotIn(self.luz.nombre, baja["mensaje"])
        self.assertEqual(self.fila(self.luz)["evento"], "Asignación")
        self.enviar("marcar", baja)
        self.assertTrue(self.fila()["avisado"])
        Asignacion.objects.filter(pk=self.puesto.pk).update(persona=self.ana)
        self.assertEqual(self.fila()["evento"], "Asignación")
        self.assertFalse(self.fila()["avisado"])

    def test_borrador_cancelacion_y_retiro_no_crean_avisos_para_quien_no_fue_avisado(self):
        Apoyo.objects.create(reunion=self.reunion, persona=self.luz, funcion="video")
        for estado, evento in (("borrador", "Retiro"), ("cancelado", "Cancelación")):
            Reunion.objects.filter(pk=self.reunion.pk).update(estado=estado)
            self.assertEqual(self.resumen()["avisos"], [])
            Reunion.objects.filter(pk=self.reunion.pk).update(estado="publicado")
            self.enviar("marcar")
            Reunion.objects.filter(pk=self.reunion.pk).update(estado=estado, fecha=date(2027, 4, 10))
            self.assertEqual(len(self.resumen()["avisos"]), 1)
            self.assertEqual(self.fila()["evento"], evento)
            self.assertIn("02/03/2027", self.fila()["mensaje"])
            if estado == "borrador":
                catalogo = self.client.get("/api/editores/reuniones/").json()
                self.assertIn(self.reunion.pk, catalogo["retiros_con_avisos"])
            self.enviar("deshacer", self.fila(), 409)
            self.enviar("marcar")
            self.assertTrue(self.fila()["avisado"])
            AvisoReunion.objects.all().delete()
            Reunion.objects.filter(pk=self.reunion.pk).update(fecha=self.reunion.fecha)

    def test_contacto_y_programa_se_revalidan_antes_de_mostrar_y_marcar(self):
        antigua = self.fila()
        Parte.objects.filter(pk=self.parte.pk).update(titulo="Cambio de última hora")
        self.enviar("abrir", antigua, 409)
        actual = self.fila()
        self.ana.telefono = "098123456"
        self.ana.save()
        self.enviar("abrir", actual, 409)
        self.enviar("marcar", actual, 409)
        for motivo, cambios in (("autorización", {}), ("medio", {"telefono": ""}), ("inactiva", {"activo": False})):
            if cambios:
                Persona.objects.filter(pk=self.ana.pk).update(**cambios)
            fila = self.fila()
            self.assertIn(motivo, fila["motivo"])
            self.assertFalse(fila["mensaje"])
            self.enviar("abrir", fila, 409)
            self.enviar("marcar", fila, 409)
        self.assertFalse(AvisoReunion.objects.exists())

    def test_invitado_sin_ficha_y_vacantes_no_usan_coincidencias_de_nombre(self):
        Reunion.objects.filter(pk=self.reunion.pk).update(tipo="publica")
        self.apoyo.delete()
        Asignacion.objects.filter(pk=self.puesto.pk).update(
            persona=None, rol="Orador", orador_externo=self.ana.nombre,
        )
        Asignacion.objects.create(parte=self.parte, rol="Ayudante")
        self.assertEqual(self.resumen()["sin_ficha"], 1)
        self.assertFalse(self.resumen()["avisos"])
        self.assertFalse(AvisoReunion.objects.exists())
