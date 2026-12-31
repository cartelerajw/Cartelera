from datetime import date, time

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import Client, TestCase

from congregacion.models import Persona
from predicacion.models import AvisoSalida, Lugar, Salida, Territorio


class AvisosSalidasTests(TestCase):
    editor = "/api/editores/predicacion/"
    periodo = {"desde": "2027-03-01", "hasta": "2027-03-07"}

    @classmethod
    def setUpTestData(cls):
        cls.admin = get_user_model().objects.create_superuser("responsable_salidas")
        cls.ana = Persona.objects.create(nombre="Ana Ejemplo", canal_avisos="whatsapp", telefono="099 123 456")
        cls.luz = Persona.objects.create(nombre="Luz Ejemplo", canal_avisos="correo", email="luz+avisos@example.org")
        cls.salida = Salida.objects.create(
            fecha=date(2027, 3, 2), hora=time(9, 30), encuentro="Plaza Central", estado="publicado",
            conductor=cls.ana, auxiliar=cls.luz, telefono_conductor="098111111", telefono_auxiliar="098222222",
            notas_privadas="NOTAS PRIVADAS", acceso_virtual="ACCESO PRIVADO",
        )
        cls.url = f"{cls.editor}{cls.salida.pk}/avisos/"

    def setUp(self):
        self.client.force_login(self.admin)

    def avisos(self):
        respuesta = self.client.get(self.url)
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertIn("no-store", respuesta["Cache-Control"])
        for dato in (
            self.ana.telefono, "59899123456", self.luz.email, self.salida.telefono_conductor,
            self.salida.telefono_auxiliar, self.salida.notas_privadas, self.salida.acceso_virtual,
        ):
            self.assertNotContains(respuesta, dato)
        return {fila["persona"]: fila for fila in respuesta.json()["avisos"]}

    def accion(self, accion, fila, estado=200):
        datos = {"accion": accion, "persona": fila["persona"], "version": fila["version"]}
        respuesta = self.client.post(self.url, datos, content_type="application/json")
        self.assertEqual(respuesta.status_code, estado, respuesta.content)
        return respuesta.json()

    def test_permisos_de_salidas_y_reuniones_son_independientes(self):
        especiales = self.client.get("/api/accesos/").json()["especiales"]
        self.assertIn("predicacion.avisar_salidas", [e["codigo"] for e in especiales])
        self.assertEqual(Client().get(self.url).status_code, 403)
        usuario = get_user_model().objects.create_user("responsable")
        self.client.force_login(usuario)
        reuniones = ["avisar_asignaciones", "view_reunion", "view_parte", "view_asignacion", "view_apoyo"]
        usuario.user_permissions.set(Permission.objects.filter(
            codename__in=[*reuniones, "view_persona", "view_salida", "publicar_salida"]
        ))
        permisos = self.client.get("/api/permisos/").json()
        self.assertTrue(permisos["avisos_reuniones"])
        self.assertFalse(permisos["avisos_salidas"])
        self.assertEqual(self.client.get(self.url).status_code, 403)
        necesarios = Permission.objects.filter(codename__in=["avisar_salidas", "view_salida", "view_persona"])
        usuario.user_permissions.set(necesarios)
        permisos = self.client.get("/api/permisos/").json()
        self.assertTrue(permisos["avisos_salidas"])
        self.assertFalse(permisos["avisos_reuniones"])
        self.assertEqual(self.client.get("/api/editores/reuniones/1/avisos/").status_code, 403)
        fila = self.avisos()[self.ana.pk]
        self.assertEqual(self.accion("abrir", fila)["destino"], "59899123456")
        for permiso in necesarios:
            with self.subTest(permiso=permiso.codename):
                usuario.user_permissions.remove(permiso)
                self.assertEqual(self.client.get(self.url).status_code, 403)
                self.accion("abrir", fila, 403)
                self.accion("marcar", fila, 403)
                usuario.user_permissions.add(permiso)
        self.assertFalse(AvisoSalida.objects.exists())

    def test_cada_persona_recibe_solo_su_funcion_y_se_usa_su_contacto_autorizado(self):
        avisos = self.avisos()
        self.assertEqual(set(avisos), {self.ana.pk, self.luz.pk})
        for persona, otra, rol, destino in (
            (self.ana, self.luz, "conductor", "59899123456"),
            (self.luz, self.ana, "auxiliar", self.luz.email),
        ):
            fila = avisos[persona.pk]
            self.assertEqual(fila["evento"], "Asignación")
            self.assertIn(rol, fila["mensaje"].casefold())
            self.assertIn("presencial", fila["mensaje"].casefold())
            self.assertIn("Plaza Central", fila["mensaje"])
            self.assertNotIn(otra.nombre, fila["mensaje"])
            self.assertEqual(self.accion("abrir", fila), {
                "canal": persona.canal_avisos, "destino": destino, "mensaje": fila["mensaje"],
            })
            self.accion("abrir", {**fila, "persona": otra.pk}, 409)
        self.assertFalse(AvisoSalida.objects.exists())

    def test_revocar_autorizacion_impide_usar_telefonos_de_la_salida(self):
        anterior = self.avisos()[self.ana.pk]
        self.ana.canal_avisos = ""
        self.ana.save()
        bloqueada = self.avisos()[self.ana.pk]
        self.assertTrue(bloqueada["motivo"])
        self.assertFalse(bloqueada["canal"])
        self.assertFalse(bloqueada["mensaje"])
        for fila in (anterior, bloqueada):
            self.accion("abrir", fila, 409)
            self.accion("marcar", fila, 409)
        self.assertFalse(AvisoSalida.objects.exists())

    def test_cambio_de_lugar_hora_y_modalidad_invalida_la_revision(self):
        anterior = self.avisos()[self.ana.pk]
        self.accion("marcar", anterior)
        self.accion("marcar", anterior, 409)
        lugar = Lugar.objects.create(nombre="Parque Norte", enlace="https://privado.example.org")
        salida = Salida.objects.filter(pk=self.salida.pk)
        salida.update(lugar=lugar, encuentro="")
        cambio = self.avisos()[self.ana.pk]
        self.assertEqual(cambio["evento"], "Cambio")
        self.assertIn(lugar.nombre, cambio["mensaje"])
        self.assertNotIn(lugar.enlace, cambio["mensaje"])
        salida.update(hora=time(10))
        self.accion("abrir", cambio, 409)
        self.accion("marcar", cambio, 409)
        nueva = self.avisos()[self.ana.pk]
        self.assertIn("09:30", nueva["mensaje"])
        self.assertIn("10:00", nueva["mensaje"])
        self.accion("marcar", nueva)
        salida.update(modalidad="telefonica", lugar=None)
        telefonica = self.avisos()[self.ana.pk]
        self.assertFalse(telefonica["avisado"])
        self.assertIn("telefónica", telefonica["mensaje"].casefold())
        self.assertNotIn(lugar.nombre, telefonica["mensaje"])

    def test_reemplazo_no_repite_avisos_ajenos_y_se_puede_deshacer_la_baja(self):
        for fila in self.avisos().values():
            self.accion("marcar", fila)
        relevo = Persona.objects.create(nombre="Sol Ejemplo", canal_avisos="correo", email="sol@example.org")
        Salida.objects.filter(pk=self.salida.pk).update(auxiliar=relevo, notas_privadas="Otra nota")
        avisos = self.avisos()
        self.assertTrue(avisos[self.ana.pk]["avisado"])
        self.assertEqual(avisos[relevo.pk]["evento"], "Asignación")
        baja = avisos[self.luz.pk]
        self.assertEqual(baja["evento"], "Baja de asignación")
        self.assertNotIn(relevo.nombre, baja["mensaje"])
        self.accion("marcar", baja)
        registrada = self.avisos()[self.luz.pk]
        self.assertTrue(registrada["avisado"])
        self.accion("deshacer", registrada)
        self.assertFalse(self.avisos()[self.luz.pk]["avisado"])
        self.accion("marcar", baja, 409)

    def test_retiro_desde_el_editor_conserva_el_aviso_sin_revelar_el_nuevo_borrador(self):
        documento = self.client.get(self.editor, self.periodo).json()
        self.accion("marcar", self.avisos()[self.ana.pk])
        respuesta = self.client.post(
            self.editor, {**self.periodo, "filas": [], "accion": "retirar", "objetivos": [self.salida.pk]},
            content_type="application/json", HTTP_IF_MATCH=documento["version"],
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertIn(self.salida.pk, respuesta.json()["retiros_con_avisos"])
        Salida.objects.filter(pk=self.salida.pk).update(hora=time(11), encuentro="Otro lugar")
        self.assertIn(self.salida.pk, self.client.get(self.editor, self.periodo).json()["retiros_con_avisos"])
        avisos = self.avisos()
        self.assertEqual(set(avisos), {self.ana.pk})
        retiro = avisos[self.ana.pk]
        self.assertEqual(retiro["evento"], "Retiro")
        self.assertIn("09:30", retiro["mensaje"])
        self.assertNotIn("11:00", retiro["mensaje"])
        self.assertNotIn("Otro lugar", retiro["mensaje"])

    def test_sin_marcas_no_hay_aviso_de_borrador_ni_cancelacion(self):
        salida = Salida.objects.filter(pk=self.salida.pk)
        for estado in ("borrador", "cancelado"):
            salida.update(estado=estado)
            self.assertFalse(self.avisos())
        salida.update(estado="publicado")
        self.accion("marcar", self.avisos()[self.luz.pk])
        salida.update(estado="cancelado", fecha=date(2027, 3, 9))
        avisos = self.avisos()
        self.assertEqual(set(avisos), {self.luz.pk})
        aviso = avisos[self.luz.pk]
        self.assertEqual(aviso["evento"], "Cancelación")
        self.assertIn("02/03/2027", aviso["mensaje"])
        self.accion("marcar", aviso)
        self.assertTrue(self.avisos()[self.luz.pk]["avisado"])

    def test_territorios_publicos_sin_documentos_privados(self):
        self.accion("marcar", self.avisos()[self.ana.pk])
        territorio = Territorio.objects.create(
            codigo="T-23", enlace_telefonos="https://example.org/telefonos", enlace_casa="https://example.org/casas"
        )
        self.salida.territorios.add(territorio)
        cambio = self.avisos()[self.ana.pk]
        self.assertEqual(cambio["evento"], "Cambio")
        self.assertIn("T-23", cambio["mensaje"])
        self.assertNotIn("example.org", cambio["mensaje"])
        self.accion("marcar", cambio)
        territorio.enlace_casa = "https://example.org/otro"
        territorio.save()
        self.assertTrue(self.avisos()[self.ana.pk]["avisado"])

    def test_solo_el_responsable_ve_la_marca_en_borradores(self):
        self.accion("marcar", self.avisos()[self.ana.pk])
        self.assertNotContains(self.client.get("/api/salidas/", self.periodo), "retiro_con_avisos")
        Salida.objects.filter(pk=self.salida.pk).update(estado="borrador")
        persona = get_user_model().objects.create_user("consulta_salidas")
        persona.user_permissions.set(Permission.objects.filter(codename__in=["view_salida", "view_persona"]))
        self.client.force_login(persona)
        self.assertNotContains(self.client.get("/api/borradores/", self.periodo), "retiro_con_avisos")
        persona.user_permissions.add(Permission.objects.get(codename="avisar_salidas"))
        borrador = self.client.get("/api/borradores/", self.periodo).json()["resultados"][0]
        self.assertTrue(borrador["retiro_con_avisos"])
        self.assertEqual(self.client.get(self.editor, self.periodo).status_code, 403)
        self.assertEqual(self.avisos()[self.ana.pk]["evento"], "Retiro")

    def test_antes_de_quitar_una_salida_comunicada_hay_que_avisar_el_retiro(self):
        self.accion("marcar", self.avisos()[self.ana.pk])
        Salida.objects.filter(pk=self.salida.pk).update(estado="borrador")
        version = self.client.get(self.editor, self.periodo).json()["version"]

        def quitar():
            return self.client.post(
                self.editor, {**self.periodo, "filas": [], "accion": "guardar", "eliminar": [self.salida.pk]},
                content_type="application/json", HTTP_IF_MATCH=version,
            )

        self.assertContains(quitar(), "avisos de retiro", status_code=400)
        self.accion("marcar", self.avisos()[self.ana.pk])
        self.accion("deshacer", self.avisos()[self.ana.pk])
        self.assertEqual(quitar().status_code, 400)
        self.accion("marcar", self.avisos()[self.ana.pk])
        self.assertEqual(quitar().status_code, 200)
        self.assertFalse(Salida.objects.filter(pk=self.salida.pk).exists())
