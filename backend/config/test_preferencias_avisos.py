from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.core.exceptions import ValidationError
from django.test import Client, TestCase

from congregacion.avisos import destino_aviso
from congregacion.models import Persona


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
