from dataclasses import replace
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.core.exceptions import ValidationError
from django.test import Client, TestCase

from congregacion.avisos import destino_aviso
from congregacion.models import Grupo, Integrante, Persona
from .instancia import actual


class PreferenciasAvisosTests(TestCase):
    url = "/api/panel/personas/"
    contactos = "/api/editores/exhibidores/contactos/"

    def setUp(self):
        self.admin = get_user_model().objects.create_superuser("prueba_preferencias")
        self.client.force_login(self.admin)
        self.persona = Persona.objects.create(
            nombre="Persona de ejemplo", telefono="099 123 456", email="ejemplo@example.org",
        )

    def editar(self, *, omitir_canal=False, estado=200, **cambios):
        registro = self.client.get(self.url).json()["registros"][0]
        datos = {**registro["datos"], **cambios}
        if omitir_canal:
            datos.pop("canal_avisos")
        respuesta = self.client.put(
            f"{self.url}{self.persona.pk}/", datos, content_type="application/json",
            HTTP_IF_MATCH=registro["version"],
        )
        self.assertEqual(respuesta.status_code, estado, respuesta.content)
        self.persona.refresh_from_db()
        return respuesta

    def test_contacto_sin_cuenta_requiere_autorizacion_explicita_y_revocable(self):
        self.assertIsNone(self.persona.usuario_id)
        self.assertEqual(destino_aviso(self.persona), "")
        campos = self.client.get(self.url).json()["campos"]
        selector = next(c for c in campos if c["nombre"] == "canal_avisos")
        self.assertTrue(selector["privado"])
        self.assertIn("autorizó", selector["ayuda"])
        self.assertEqual([o["valor"] for o in selector["opciones"]], ["", "whatsapp", "correo"])
        respuesta = self.editar(canal_avisos="whatsapp")
        self.assertEqual(destino_aviso(self.persona), "59899123456")
        self.assertNotContains(respuesta, "autorizacion_avisos")
        self.assertNotContains(respuesta, self.persona.autorizacion_avisos)
        self.editar(canal_avisos="correo")
        self.assertEqual(destino_aviso(self.persona), "ejemplo@example.org")
        self.editar(canal_avisos="")
        self.assertEqual(destino_aviso(self.persona), "")
        self.assertEqual(self.persona.autorizacion_avisos, "")

    def test_rechaza_contactos_invalidos_y_canal_desconocido(self):
        for telefono in ["", "abc099123456", "098123456/098654321", "+598 099 123 456", "123"]:
            with self.subTest(telefono=telefono):
                self.editar(telefono=telefono, canal_avisos="whatsapp", estado=400)
        for email in ["", "sin-correo", "ejemplo?cc@example.org", "uno@example.org,dos@example.org"]:
            with self.subTest(email=email):
                self.editar(email=email, canal_avisos="correo", estado=400)
        self.editar(canal_avisos="sms", estado=400)
        self.editar(canal_avisos="correo", activo=False, estado=400)
        self.editar(autorizacion_avisos="no autorizada", estado=400)
        self.assertEqual(destino_aviso(self.persona), "")

    def test_alta_y_edicion_desde_un_cliente_anterior(self):
        self.editar(canal_avisos="correo")
        self.editar(omitir_canal=True, telefono="Otro teléfono")
        self.assertEqual(destino_aviso(self.persona), "ejemplo@example.org")
        self.editar(omitir_canal=True, email="otro@example.org")
        self.assertEqual(self.persona.canal_avisos, "")
        self.assertEqual(destino_aviso(self.persona), "")
        respuesta = self.client.post(self.url, {
            "nombre": "Ejemplo internacional", "activo": True,
            "telefono": "+34 612 345 678", "canal_avisos": "whatsapp",
        }, content_type="application/json")
        self.assertEqual(respuesta.status_code, 201, respuesta.content)
        nueva = Persona.objects.get(pk=respuesta.json()["registro"]["id"])
        self.assertEqual(destino_aviso(nueva), "34612345678")

    def test_actualizar_exhibidores_no_renueva_permiso_ni_expone_preferencias(self):
        self.editar(canal_avisos="whatsapp")
        for numero in ["099 222 333", "099 123 456"]:
            ficha = self.client.get(self.contactos).json()[0]
            self.assertNotIn("canal_avisos", ficha)
            self.assertNotIn("autorizacion_avisos", ficha)
            r = self.client.put(self.contactos, {**ficha, "telefono": numero},
                                content_type="application/json", HTTP_IF_MATCH=ficha["version"])
            self.assertEqual(r.status_code, 200, r.content)
            self.persona.refresh_from_db()
            self.assertEqual(self.persona.canal_avisos, "")
            self.assertEqual(destino_aviso(self.persona), "")

    def test_desactivar_o_trasladar_no_reactiva_autorizacion_al_volver(self):
        self.editar(canal_avisos="correo")
        self.editar(activo=False)
        self.editar(activo=True)
        self.assertEqual(destino_aviso(self.persona), "")
        self.editar(canal_avisos="whatsapp")
        for activa in [False, True]:
            self.persona.activo, self.persona.trasladada = activa, not activa
            self.persona.save(update_fields=["activo", "trasladada"])
            self.persona.refresh_from_db()
            self.assertEqual(destino_aviso(self.persona), "")

    def test_guardar_contacto_en_una_ficha_anterior_no_reactiva_avisos(self):
        self.editar(canal_avisos="whatsapp")
        anterior = Persona.objects.get(pk=self.persona.pk)
        self.editar(canal_avisos="")
        anterior.telefono = "+598 99 123 456"
        anterior.save(update_fields=["telefono"])
        self.persona.refresh_from_db()
        self.assertEqual(self.persona.canal_avisos, "")
        self.assertEqual(destino_aviso(self.persona), "")

    def test_no_infiere_autorizacion_por_cambios_directos_o_copias_entre_fichas(self):
        self.editar(canal_avisos="whatsapp")
        otra = Persona(nombre="Otra", telefono=self.persona.telefono, canal_avisos="whatsapp",
                       autorizacion_avisos=self.persona.autorizacion_avisos)
        self.assertEqual(destino_aviso(otra), "")
        Persona.objects.filter(pk=self.persona.pk).update(telefono="099 222 333")
        self.persona.refresh_from_db()
        self.assertEqual(destino_aviso(self.persona), "")
        with self.assertRaises(ValidationError):
            Persona.objects.create(nombre="Sin correo", canal_avisos="correo")

    def test_sin_permisos_no_puede_ver_o_autorizar_desde_el_panel(self):
        editor = get_user_model().objects.create_user("editor_de_programa")
        editor.user_permissions.add(Permission.objects.get(codename="view_persona"))
        self.client.force_login(editor)
        self.assertEqual(self.client.get(self.url).status_code, 403)
        self.assertEqual(self.client.put(
            f"{self.url}{self.persona.pk}/", {"canal_avisos": "correo"}, content_type="application/json",
        ).status_code, 403)
        self.assertEqual(Client().get(self.url).status_code, 403)


class AvisosMiFichaTests(TestCase):
    ruta = "/api/mi-ficha/avisos/"

    @classmethod
    def setUpTestData(cls):
        usuarios = get_user_model().objects
        cls.ana = usuarios.create_user("titular_ana")
        cls.luz = usuarios.create_user("titular_luz")
        cls.admin = usuarios.create_superuser("prueba_admin_avisos")
        cls.ficha = Persona.objects.create(
            usuario=cls.ana, nombre="Ana Ficticia", telefono="099 123 456", email="ana@example.org",
        )
        cls.otra = Persona.objects.create(usuario=cls.luz, nombre="Luz Ficticia", email="luz@example.org")

    def setUp(self):
        self.client.force_login(self.ana)

    def preferencias(self):
        r = self.client.get("/api/mi-ficha/", {"persona": self.otra.pk})
        self.assertEqual(r.status_code, 200, r.content)
        self.assertIn("no-store", r["Cache-Control"])
        self.assertNotContains(r, "autorizacion_avisos")
        return r.json()["preferencias_avisos"]

    def guardar(self, canal, vista, estado=200, cliente=None, **extra):
        r = (cliente or self.client).post(self.ruta, {
            "canal": canal, "version": vista["version"], **extra,
        }, content_type="application/json")
        self.assertEqual(r.status_code, estado, r.content)
        self.ficha.refresh_from_db()
        if estado == 200:
            self.assertIn("no-store", r["Cache-Control"])
            for privado in ("autorizacion_avisos", self.ficha.telefono, self.ficha.email, self.ficha.autorizacion_avisos):
                if privado:
                    self.assertNotContains(r, privado)
            return r.json()["preferencias_avisos"]

    def test_autorizar_cambiar_y_revocar_sin_modificar_datos_ni_permisos(self):
        original = self.preferencias()
        self.assertEqual(original["canal"], "")
        self.assertEqual(original["disponibles"], ["whatsapp", "correo"])
        self.assertEqual(destino_aviso(self.ficha), "")
        telefono, email = self.ficha.telefono, self.ficha.email
        whatsapp = self.guardar("whatsapp", original)
        self.assertEqual(destino_aviso(self.ficha), "59899123456")
        self.assertEqual(whatsapp["canal"], "whatsapp")
        self.assertEqual(whatsapp, self.preferencias())
        correo = self.guardar("correo", whatsapp)
        self.assertEqual(destino_aviso(self.ficha), email)
        self.assertEqual(correo["canal"], "correo")
        self.assertEqual(self.guardar("", correo)["canal"], "")
        self.assertEqual(destino_aviso(self.ficha), "")
        self.assertEqual(self.ficha.autorizacion_avisos, "")
        self.assertEqual((self.ficha.telefono, self.ficha.email, self.ficha.usuario_id), (telefono, email, self.ana.pk))
        self.assertEqual(self.client.get("/api/panel/personas/").status_code, 403)

    def test_canal_invalido_o_contacto_ambiguo(self):
        self.ficha.telefono = "099 123 456 / 098 234 567"
        self.ficha.email = "a?cc@example.org"
        self.ficha.save(update_fields=["telefono", "email"])
        vista = self.preferencias()
        self.assertEqual(vista["disponibles"], [])
        for opcion in ("whatsapp", "correo", "sms", None, False):
            with self.subTest(opcion=opcion):
                self.guardar(opcion, vista, 400)
        self.assertEqual(destino_aviso(self.ficha), "")

    def test_solo_canal_y_version_con_sesion_y_csrf(self):
        vista = self.preferencias()
        self.guardar("whatsapp", vista, 403, cliente=Client())
        protegido = Client(enforce_csrf_checks=True)
        protegido.force_login(self.ana)
        self.guardar("correo", vista, 403, cliente=protegido)
        self.assertEqual(self.client.get(self.ruta).status_code, 405)
        for extra in ({"usuario": self.luz.pk}, {"persona": self.otra.pk}, {"telefono": "098 444 444"},
                      {"email": "otra@example.org"}, {"roles": []}, {"version": ""}):
            self.guardar("correo", vista, 400, **extra)
        self.assertEqual(destino_aviso(self.ficha), "")

    def test_no_ofrece_un_correo_que_el_dialogo_no_puede_abrir(self):
        self.ficha.email = '"a@b"@example.org'
        self.ficha.save(update_fields=["email"])
        vista = self.preferencias()
        self.assertEqual(vista["disponibles"], ["whatsapp"])
        self.guardar("correo", vista, 400)

    def test_cuenta_sin_ficha_inactiva_o_trasladada(self):
        vista = self.preferencias()
        self.client.force_login(self.admin)
        self.guardar("whatsapp", vista, 404)
        self.client.force_login(self.ana)
        self.ficha.activo = False
        self.ficha.save(update_fields=["activo"])
        self.guardar("correo", vista, 404)
        self.ficha.trasladada = True
        self.ficha.usuario = None
        self.ficha.save(update_fields=["usuario", "trasladada"])
        self.guardar("correo", vista, 404)
        self.assertEqual(self.client.get("/api/mi-ficha/").status_code, 404)

    def test_cambio_de_contacto_o_preferencia_en_otra_pestana(self):
        anterior = self.preferencias()
        correo = self.guardar("correo", anterior)
        self.guardar("whatsapp", anterior, 409)
        self.assertEqual(destino_aviso(self.ficha), "ana@example.org")
        self.ficha.email = "nuevo@example.org"
        self.ficha.save(update_fields=["email"])
        self.guardar("correo", correo, 409)
        self.assertEqual(self.preferencias()["canal"], "")
        self.assertEqual(destino_aviso(self.ficha), "")
        self.guardar("correo", self.preferencias())
        self.assertEqual(destino_aviso(self.ficha), "nuevo@example.org")

    def test_retirar_autorizacion_invalida_el_formulario_anterior_al_alta(self):
        inicial = self.preferencias()
        autorizada = self.guardar("whatsapp", inicial)
        revocada = self.guardar("", autorizada)
        self.assertEqual(revocada["canal"], inicial["canal"])
        self.assertNotEqual(revocada["version"], inicial["version"])
        self.guardar("whatsapp", inicial, 409)
        self.assertEqual(destino_aviso(self.ficha), "")
        self.assertEqual(self.preferencias(), revocada)

    def test_autorizacion_anterior_no_vale_si_el_contacto_cambia_fuera_del_formulario(self):
        aceptada = self.guardar("correo", self.preferencias())
        Persona.objects.filter(pk=self.ficha.pk).update(email="nuevo@example.org")
        self.guardar("correo", aceptada, 409)
        actualizada = self.preferencias()
        self.assertEqual(actualizada["canal"], "")
        self.assertEqual(destino_aviso(self.ficha), "")
        self.guardar("correo", actualizada)
        self.assertEqual(destino_aviso(self.ficha), "nuevo@example.org")

    def test_version_por_sede_y_titular_sin_preferencia_en_fichas_de_grupo(self):
        vista = self.preferencias()
        with patch("config.preferencias_avisos.actual", return_value=replace(actual(), esquema="otra_sede")):
            self.guardar("correo", vista, 409)
        self.client.force_login(self.luz)
        self.guardar("correo", vista, 409)
        self.otra.refresh_from_db()
        self.assertEqual(destino_aviso(self.otra), "")
        Integrante.objects.create(grupo=Grupo.objects.create(nombre="Grupo ficticio"), persona=self.ficha)
        self.client.force_login(self.admin)
        r = self.client.get(f"/api/fichas/{self.ficha.pk}/")
        self.assertEqual(r.status_code, 200)
        self.assertNotContains(r, "preferencias_avisos")
        self.assertNotContains(r, vista["version"])
