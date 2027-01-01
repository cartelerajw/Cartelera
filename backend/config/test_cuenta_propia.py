"""Cambios y recuperación de cuentas existentes, sin altas ni cambios de permisos."""

from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.core import mail
from django.test import Client, TestCase, override_settings

from congregacion.models import CodigoRecuperacion, Persona


Usuario = get_user_model()
INGRESO = "/cuenta/ingresar/"
CAMBIAR = "/cuenta/contrasena/"
GENERAR = "/cuenta/codigo/"
RECUPERAR = "/cuenta/recuperar/"


@override_settings(
    CACHES={"default": {"BACKEND": "django.core.cache.backends.dummy.DummyCache"}},
    STORAGES={
        **settings.STORAGES,
        "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
    },
    EMAIL_BACKEND="django.core.mail.backends.locmem.EmailBackend",
)
class CuentaPropiaTests(TestCase):
    inicial = "Manzanas!Solo-Prueba-497"
    nueva = "Estrellas!De-Prueba-538"
    distinta = "Bosque!De-Prueba-824"

    @classmethod
    def setUpTestData(cls):
        cls.titular = Usuario.objects.create_user("titular_ficticio", password=cls.inicial)
        cls.otra = Usuario.objects.create_user("sin_ficha_ficticio", password=cls.distinta)
        cls.rol = Group.objects.create(name="Rol de prueba")
        cls.titular.groups.add(cls.rol)
        cls.permiso = Permission.objects.get(content_type__app_label="reuniones", codename="view_reunion")
        cls.titular.user_permissions.add(cls.permiso)
        cls.persona = Persona.objects.create(
            usuario=cls.titular, nombre="Ficha de prueba", email="ficha@example.org", canal_avisos="correo",
        )

    def setUp(self):
        self.client.force_login(self.titular)

    def datos_clave(self, clave=None):
        return {"new_password1": clave or self.nueva, "new_password2": clave or self.nueva}

    def generar(self, cliente=None, clave=None):
        r = (cliente or self.client).post(GENERAR, {"old_password": clave or self.inicial})
        self.assertEqual(r.status_code, 200)
        self.assertIn("no-store", r["Cache-Control"])
        codigo = r.context["codigo"]
        self.assertTrue(codigo)
        self.assertContains(r, codigo)
        self.assertNotContains(r, clave or self.inicial)
        return codigo

    def recuperar(self, codigo, *, cuenta=None, cliente=None, **cambios):
        return (cliente or Client()).post(RECUPERAR, {
            "username": cuenta or self.titular.username, "codigo": codigo, **self.datos_clave(), **cambios,
        })

    def comprobar_integridad(self):
        self.titular.refresh_from_db()
        self.otra.refresh_from_db()
        self.persona.refresh_from_db()
        self.assertEqual(Usuario.objects.count(), 2)
        self.assertEqual(Persona.objects.count(), 1)
        self.assertEqual(self.titular.username, "titular_ficticio")
        self.assertFalse(self.titular.is_superuser or self.titular.is_staff)
        self.assertEqual(list(self.titular.groups.all()), [self.rol])
        self.assertEqual(list(self.titular.user_permissions.all()), [self.permiso])
        self.assertEqual(self.persona.usuario_id, self.titular.pk)
        self.assertEqual((self.persona.email, self.persona.canal_avisos), ("ficha@example.org", "correo"))
        self.assertTrue(self.otra.check_password(self.distinta))
        self.assertEqual(mail.outbox, [])

    def test_ingreso_ofrece_recuperacion_y_la_cuenta_propia_exige_sesion(self):
        anonimo = Client()
        ingreso = anonimo.get(INGRESO)
        self.assertContains(ingreso, "Olvidé mi contraseña")
        self.assertContains(ingreso, RECUPERAR)
        self.assertEqual(anonimo.get(RECUPERAR).status_code, 200)
        self.assertRedirects(self.client.get(RECUPERAR), CAMBIAR)
        for url in (CAMBIAR, GENERAR):
            for r in (anonimo.get(url), anonimo.post(url, {"old_password": self.inicial, **self.datos_clave()})):
                self.assertEqual(r.status_code, 302)
                self.assertTrue(r.url.startswith(INGRESO))
            self.assertEqual(self.client.get(url).status_code, 200)
            self.assertEqual(self.client.put(url).status_code, 405)
        self.assertEqual(anonimo.put(RECUPERAR).status_code, 405)
        self.assertFalse(CodigoRecuperacion.objects.exists())
        self.titular.refresh_from_db()
        self.assertTrue(self.titular.check_password(self.inicial))

    def test_csrf_tambien_al_recuperar_sin_sesion(self):
        cliente = Client(enforce_csrf_checks=True)
        cliente.force_login(self.titular)
        for url in (CAMBIAR, GENERAR):
            self.assertEqual(cliente.get(url)["Referrer-Policy"], "same-origin")
            r = cliente.post(url, {"old_password": self.inicial, **self.datos_clave()})
            self.assertEqual(r.status_code, 403)
        self.assertFalse(CodigoRecuperacion.objects.exists())
        codigo = self.generar()
        anonimo = Client(enforce_csrf_checks=True)
        self.assertEqual(self.recuperar(codigo, cliente=anonimo).status_code, 403)
        self.assertEqual(anonimo.get(RECUPERAR)["Referrer-Policy"], "same-origin")
        token = anonimo.cookies[settings.CSRF_COOKIE_NAME].value
        r = self.recuperar(codigo, cliente=anonimo, csrfmiddlewaretoken=token)
        self.assertEqual(r.status_code, 302)

    def test_cambio_valida_la_clave_actual_la_confirmacion_y_la_calidad(self):
        for cambio in ({"old_password": self.distinta}, {"new_password2": self.distinta}, self.datos_clave("1234")):
            datos = {"old_password": self.inicial, **self.datos_clave(), **cambio}
            r = self.client.post(CAMBIAR, datos)
            self.assertEqual(r.status_code, 200)
            self.assertTrue(r.context["form"].errors)
            for secreto in (self.inicial, self.nueva, self.distinta):
                self.assertNotContains(r, secreto)
        self.titular.refresh_from_db()
        self.assertTrue(self.titular.check_password(self.inicial))

    def test_cambio_conserva_solo_la_sesion_actual_e_invalida_el_codigo(self):
        otra_sesion = Client()
        otra_sesion.force_login(self.titular)
        codigo = self.generar()
        r = self.client.post(CAMBIAR, {"old_password": self.inicial, **self.datos_clave()})
        self.assertEqual(r.status_code, 302)
        self.assertEqual(self.client.get(r.url).status_code, 200)
        self.assertEqual(self.client.get("/api/sesion/").json()["usuario"]["nombre"], self.titular.username)
        self.assertFalse(otra_sesion.get("/api/sesion/").json()["autenticado"])
        self.assertEqual(self.recuperar(codigo, **self.datos_clave(self.distinta)).status_code, 200)
        self.comprobar_integridad()
        self.assertTrue(self.titular.check_password(self.nueva))

    def test_codigo_privado_y_renovacion_solo_con_clave_actual(self):
        codigo = self.generar()
        self.assertRegex(codigo, r"^[0-9A-Fa-f]{4}(-[0-9A-Fa-f]{4}){7}$")
        anterior = CodigoRecuperacion.objects.get(usuario=self.titular)
        secretos = (anterior.huella, anterior.selector, anterior.vinculo)
        for dato in secretos:
            self.assertTrue(dato)
            self.assertNotIn(codigo.replace("-", "").lower(), dato.replace("-", "").lower())
        for url in (CAMBIAR, GENERAR, RECUPERAR):
            cliente = Client() if url == RECUPERAR else self.client
            respuesta = cliente.get(url)
            for secreto in (codigo, *secretos):
                self.assertNotContains(respuesta, secreto)
        r = self.client.post(GENERAR, {"old_password": self.distinta})
        self.assertEqual(r.status_code, 200)
        self.assertTrue(r.context["form"].errors)
        self.assertNotContains(r, self.distinta)
        self.assertNotContains(r, codigo)
        self.assertEqual(CodigoRecuperacion.objects.get(usuario=self.titular).huella, anterior.huella)
        nuevo = self.generar()
        self.assertNotEqual(nuevo, codigo)
        self.assertEqual(CodigoRecuperacion.objects.filter(usuario=self.titular).count(), 1)
        self.assertEqual(self.recuperar(codigo).status_code, 200)
        self.assertEqual(self.recuperar(nuevo).status_code, 302)

    def test_recuperacion_de_un_uso_no_inicia_sesion_ni_modifica_permisos(self):
        codigo = self.generar()
        anonimo = Client()
        r = self.recuperar(codigo, cliente=anonimo)
        self.assertEqual(r.status_code, 302)
        self.assertNotIn(codigo, r.url)
        self.assertNotContains(anonimo.get(r.url), codigo)
        self.assertFalse(anonimo.get("/api/sesion/").json()["autenticado"])
        self.assertFalse(self.client.get("/api/sesion/").json()["autenticado"])
        repetido = self.recuperar(codigo, **self.datos_clave(self.distinta))
        self.assertEqual(repetido.status_code, 200)
        self.assertNotContains(repetido, codigo)
        self.comprobar_integridad()
        self.assertTrue(self.titular.check_password(self.nueva))
        self.assertFalse(self.titular.check_password(self.inicial))

    def test_clave_invalida_no_consume_el_codigo_ni_refleja_secretos(self):
        codigo = self.generar()
        for cambios in (self.datos_clave("1234"), {"new_password2": self.distinta}):
            r = self.recuperar(codigo, **cambios)
            self.assertEqual(r.status_code, 200)
            self.assertTrue(r.context["form"].errors)
            for secreto in (codigo, self.nueva, self.distinta):
                self.assertNotContains(r, secreto)
        self.assertEqual(self.recuperar(codigo).status_code, 302)

    def test_error_generico_sin_alta_para_usuario_inexistente_inactivo_o_codigo_ajeno(self):
        codigo = self.generar()
        self.titular.is_active = False
        self.titular.save(update_fields=["is_active"])
        errores = []
        for usuario in ("no_existe", self.titular.username, self.otra.username):
            r = self.recuperar(codigo, cuenta=usuario)
            self.assertEqual(r.status_code, 200)
            self.assertNotContains(r, codigo)
            self.assertNotContains(r, self.persona.email)
            errores.append(r.context["form"].errors.get_json_data())
        self.assertTrue(errores[0])
        self.assertEqual(errores[0], errores[1])
        self.assertEqual(errores[0], errores[2])
        self.comprobar_integridad()
        self.assertFalse(self.titular.is_active)
        self.assertTrue(self.titular.check_password(self.inicial))

    def test_cambio_administrativo_tambien_invalida_el_codigo_anterior(self):
        codigo = self.generar()
        self.titular.set_password(self.distinta)
        self.titular.save(update_fields=["password"])
        self.assertEqual(self.recuperar(codigo).status_code, 200)
        self.titular.refresh_from_db()
        self.assertTrue(self.titular.check_password(self.distinta))

    def test_reactivar_cuenta_no_restablece_el_codigo_anterior(self):
        codigo = self.generar()
        self.titular.is_active = False
        self.titular.save(update_fields=["is_active"])
        self.assertFalse(CodigoRecuperacion.objects.filter(usuario=self.titular).exists())
        self.titular.is_active = True
        self.titular.save()
        self.assertEqual(self.recuperar(codigo).status_code, 200)
        self.comprobar_integridad()
        self.assertTrue(self.titular.check_password(self.inicial))

    def test_reasignar_ficha_revoca_ambos_codigos_aunque_se_restituya_el_vinculo(self):
        codigo = self.generar()
        cliente = Client()
        cliente.force_login(self.otra)
        otro = self.generar(cliente, self.distinta)
        self.persona.usuario_id = self.otra.pk
        self.persona.save(update_fields=["usuario_id"])
        self.assertFalse(CodigoRecuperacion.objects.exists())
        self.persona.usuario = self.titular
        self.persona.save()
        self.assertEqual(self.recuperar(codigo).status_code, 200)
        self.assertEqual(self.recuperar(otro, cuenta=self.otra.username).status_code, 200)
        self.comprobar_integridad()
        self.assertTrue(self.titular.check_password(self.inicial))

    def test_desvincular_crear_y_eliminar_ficha_revoca_solo_el_codigo_afectado(self):
        cliente = Client()
        cliente.force_login(self.otra)
        self.generar(cliente, self.distinta)
        self.generar()
        self.persona.usuario = None
        self.persona.save(update_fields=["usuario"])
        self.assertFalse(CodigoRecuperacion.objects.filter(usuario=self.titular).exists())
        self.generar()
        ficha = Persona.objects.create(usuario=self.titular, nombre="Otra ficha de prueba")
        self.assertFalse(CodigoRecuperacion.objects.filter(usuario=self.titular).exists())
        self.generar()
        Persona.objects.only("pk").filter(pk=ficha.pk).delete()
        self.assertFalse(CodigoRecuperacion.objects.filter(usuario=self.titular).exists())
        self.assertTrue(CodigoRecuperacion.objects.filter(usuario=self.otra).exists())

    def test_guardar_otros_datos_conserva_el_codigo_y_omite_consultas_en_cambios_parciales(self):
        codigo = self.generar()
        self.persona.nombre = "Cambio de nombre"
        with self.assertNumQueries(2):
            self.persona.save(update_fields=["nombre"])
            self.titular.save(update_fields=["last_login"])
        self.persona.save()
        self.titular.save()
        self.assertEqual(self.recuperar(codigo).status_code, 302)

    def test_cuenta_sin_ficha_puede_cambiar_y_recuperar_su_clave(self):
        cliente = Client()
        cliente.force_login(self.otra)
        r = cliente.post(CAMBIAR, {"old_password": self.distinta, **self.datos_clave()})
        self.assertEqual(r.status_code, 302)
        codigo = self.generar(cliente, self.nueva)
        r = self.recuperar(codigo, cuenta=self.otra.username, **self.datos_clave(self.inicial))
        self.assertEqual(r.status_code, 302)
        self.otra.refresh_from_db()
        self.assertTrue(self.otra.check_password(self.inicial))
        self.assertFalse(Persona.objects.filter(usuario=self.otra).exists())
