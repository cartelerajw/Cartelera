"""Las pruebas solo usan cuentas aisladas en la base de tests de Django."""

from concurrent.futures import ThreadPoolExecutor
from dataclasses import replace
from datetime import timedelta
from threading import Barrier
from unittest.mock import patch

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.db import connections
from django.test import Client, TestCase, TransactionTestCase, override_settings
from django.utils import timezone

from congregacion.models import CodigoRecuperacion
from .cuenta_propia import ESPERAR, MAX_INTENTOS, VENTANA, _emitir
from .instancia import actual


Usuario = get_user_model()
INICIAL = "Solo-Prueba!Llave-732"
NUEVA = "Local-Segunda!843-Avellana"
RECUPERAR = "/cuenta/recuperar/"
CAMBIAR = "/cuenta/contrasena/"


def datos(codigo, clave=NUEVA):
    return {"username": "prueba", "codigo": codigo, "new_password1": clave, "new_password2": clave}


@override_settings(CACHES={"default": {
    "BACKEND": "django.core.cache.backends.locmem.LocMemCache", "LOCATION": "limites-prueba-cuenta",
}})
class ProteccionCuentaTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.usuario = Usuario.objects.create_user("prueba", password=INICIAL)

    def setUp(self):
        cache.clear()
        self.codigo = _emitir(self.usuario)

    def test_limite_por_origen_no_valida_claves_ni_consume_el_codigo(self):
        self.client.force_login(self.usuario)
        with patch("config.cuenta_propia._limite", return_value=True), \
                patch("config.cuenta_propia.check_password") as verificar, \
                patch("config.cuenta_propia._comprobar") as comprobar:
            for url, cliente in ((CAMBIAR, self.client), ("/cuenta/codigo/", self.client), (RECUPERAR, Client())):
                r = cliente.post(url, {**datos(self.codigo), "old_password": INICIAL})
                self.assertContains(r, ESPERAR)
                self.assertNotContains(r, self.codigo)
            verificar.assert_not_called()
            comprobar.assert_not_called()
        self.assertEqual(Client().post(RECUPERAR, datos(self.codigo)).status_code, 302)

    def test_ventana_de_reintento_persistente_y_acotada(self):
        distinto = self.codigo[:-1] + ("F" if self.codigo[-1] != "F" else "0")
        for _ in range(MAX_INTENTOS):
            self.assertEqual(self.client.post(RECUPERAR, datos(distinto)).status_code, 200)
        fila = CodigoRecuperacion.objects.get(usuario=self.usuario)
        self.assertEqual(fila.intentos, MAX_INTENTOS)
        self.assertEqual(Client().post(RECUPERAR, datos(self.codigo)).status_code, 200)
        self.assertTrue(self.client.login(username="prueba", password=INICIAL))
        fila.primer_intento = timezone.now() - VENTANA - timedelta(seconds=1)
        fila.save(update_fields=["primer_intento"])
        self.assertEqual(Client().post(RECUPERAR, datos(self.codigo)).status_code, 302)

    def test_otra_sede_y_otra_cuenta_no_consumen_intentos(self):
        with patch("config.cuenta_propia.actual", return_value=replace(actual(), esquema="sede_otra")):
            self.assertEqual(self.client.post(RECUPERAR, datos(self.codigo)).status_code, 200)
        ajeno = {**datos(self.codigo), "username": "otra"}
        self.assertEqual(self.client.post(RECUPERAR, ajeno).status_code, 200)
        self.assertEqual(CodigoRecuperacion.objects.get(usuario=self.usuario).intentos, 0)
        self.assertEqual(self.client.post(RECUPERAR, datos(self.codigo.lower().replace("-", " "))).status_code, 302)

    def test_no_reutiliza_la_contrasena_ni_muestra_exito_por_url_directa(self):
        self.assertRedirects(self.client.get("/cuenta/recuperar/lista/"), "/cuenta/ingresar/")
        self.assertEqual(self.client.post(RECUPERAR, datos(self.codigo, INICIAL)).status_code, 200)
        self.client.force_login(self.usuario)
        r = self.client.post(CAMBIAR, {"old_password": INICIAL, **datos(self.codigo, INICIAL)})
        self.assertEqual(r.status_code, 200)
        self.assertTrue(CodigoRecuperacion.objects.filter(usuario=self.usuario).exists())


class RecuperacionSimultaneaTests(TransactionTestCase):
    def test_dos_solicitudes_con_el_mismo_codigo_solo_pueden_guardar_una_vez(self):
        usuario = Usuario.objects.create_user("prueba", password=INICIAL)
        codigo = _emitir(usuario)
        inicio = Barrier(2, timeout=10)

        def recuperar(clave):
            try:
                inicio.wait()
                return Client().post(RECUPERAR, datos(codigo, clave)).status_code
            finally:
                connections.close_all()

        claves = [NUEVA, "Tercera-De-Prueba!728"]
        with ThreadPoolExecutor(max_workers=2) as hilos:
            resultados = list(hilos.map(recuperar, claves))
        self.assertCountEqual(resultados, [302, 200])
        usuario.refresh_from_db()
        self.assertTrue(usuario.check_password(claves[resultados.index(302)]))
        self.assertFalse(CodigoRecuperacion.objects.filter(usuario=usuario).exists())
