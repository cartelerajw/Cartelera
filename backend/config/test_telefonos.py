from datetime import timedelta
from unittest.mock import patch
from django.contrib.auth import get_user_model
from django.test import TestCase
from django.utils import timezone
from congregacion.models import Persona
from predicacion.models import Territorio, Manzana, TelefonoManzana, Salida


class TelefonosTests(TestCase):
    def test_migracion_unifica_virtual_sin_cambiar_asignacion_ni_acceso(self):
        from importlib import import_module
        from django.apps import apps
        from django.db import connection

        Salida.objects.filter(pk=self.salida.pk).update(modalidad="virtual")
        migration = import_module(
            "predicacion.migrations.0005_unificar_modalidad_telefonica"
        )
        with connection.schema_editor() as editor:
            migration.unificar_modalidad(apps, editor)
        self.salida.refresh_from_db()
        self.assertEqual(self.salida.modalidad, "telefonica")
        self.assertEqual(self.salida.conductor_id, self.persona.pk)
        self.assertEqual(self.salida.estado, "publicado")
        self.assertEqual(list(self.salida.territorios.all()), [self.territorio])
        self.client.force_login(self.usuario)
        self.assertContains(self.client.get(self.url), "NUMERO_FICTICIO_PRIVADO")
        self.assertNotContains(self.client.get(self.url), "NO_AUTORIZADO")

    def setUp(self):
        self.usuario = get_user_model().objects.create_user(
            username="conductor_ficticio"
        )
        self.persona = Persona.objects.create(
            nombre="Conductor ficticio", usuario=self.usuario
        )
        self.territorio = Territorio.objects.create(codigo="Ficticio")
        self.manzana = Manzana.objects.create(territorio=self.territorio, etiqueta="A")
        TelefonoManzana.objects.create(
            manzana=self.manzana, numero="NUMERO_FICTICIO_PRIVADO"
        )
        otro = Territorio.objects.create(codigo="Otro")
        manzana = Manzana.objects.create(territorio=otro, etiqueta="B")
        TelefonoManzana.objects.create(manzana=manzana, numero="NO_AUTORIZADO")
        self.salida = Salida.objects.create(
            fecha=timezone.localdate(),
            hora="09:00",
            modalidad="telefonica",
            conductor=self.persona,
            estado="publicado",
        )
        self.salida.territorios.add(self.territorio)
        self.url = f"/api/salidas/{self.salida.pk}/telefonos/"

    def test_solo_conductor_telefonica_publicada_hoy_y_territorios_asignados(self):
        self.assertEqual(self.client.get(self.url).status_code, 403)
        self.client.force_login(self.usuario)
        respuesta = self.client.get(self.url)
        self.assertEqual(respuesta.status_code, 200)
        self.assertContains(respuesta, "NUMERO_FICTICIO_PRIVADO")
        self.assertNotContains(respuesta, "NO_AUTORIZADO")
        self.assertIn("no-store", respuesta["Cache-Control"])
        for cambio in (
            {"modalidad": "presencial"},
            {"modalidad": "virtual"},
            {"estado": "borrador"},
            {"estado": "cancelado"},
            {"fecha": timezone.localdate() - timedelta(days=1)},
            {"fecha": timezone.localdate() + timedelta(days=1)},
        ):
            original = Salida.objects.get(pk=self.salida.pk)
            Salida.objects.filter(pk=self.salida.pk).update(**cambio)
            self.assertEqual(self.client.get(self.url).status_code, 403)
            Salida.objects.filter(pk=self.salida.pk).update(
                **{k: getattr(original, k) for k in cambio}
            )
        with patch(
            "predicacion.telefonos.timezone.localdate",
            return_value=timezone.localdate() + timedelta(days=1),
        ):
            self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_admin_auxiliar_y_revocacion_no_eluden_asignacion(self):
        admin = get_user_model().objects.create_superuser(username="admin_ficticio")
        self.client.force_login(admin)
        self.assertEqual(self.client.get(self.url).status_code, 403)
        otra = Persona.objects.create(nombre="Otro conductor")
        self.salida.auxiliar = self.persona
        self.salida.conductor = otra
        self.salida.save()
        self.client.force_login(self.usuario)
        self.assertEqual(self.client.get(self.url).status_code, 403)
        self.salida.conductor = self.persona
        self.salida.auxiliar = None
        self.salida.save()
        self.salida.territorios.clear()
        self.assertEqual(self.client.get(self.url).json()["resultados"], [])

    def test_no_aparece_en_catalogo_publico_y_admin_sin_asignacion(self):
        self.assertNotContains(
            self.client.get("/api/territorios/"), "NUMERO_FICTICIO_PRIVADO"
        )
        admin = get_user_model().objects.create_superuser(username="otro_admin")
        self.client.force_login(admin)
        respuesta = self.client.get("/admin/predicacion/telefonomanzana/")
        self.assertEqual(respuesta.status_code, 200)
        self.assertNotContains(respuesta, "NUMERO_FICTICIO_PRIVADO")
        self.assertEqual(
            self.client.get(
                f"/admin/predicacion/telefonomanzana/1/change/"
            ).status_code,
            302,
        )
