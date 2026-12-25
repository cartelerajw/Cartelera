from datetime import date

from django.core.exceptions import ImproperlyConfigured
from django.test import SimpleTestCase, TestCase, override_settings

from congregacion.models import Grupo
from organizacion.models import Agasajo, Limpieza
from organizacion.rotacion import proponer
from .instancia import leer_perfil, leer_rotacion, verificar_destino


class PerfilTests(SimpleTestCase):
    def test_compatibilidad(self):
        self.assertEqual(leer_perfil({}), {
            "nombre": "Punta Gorda", "siglas": "PG", "zona": "America/Montevideo",
            "entre_semana": "19:30", "publica": "10:00",
            "salidas": ["09:30", "10:00", "16:00", "16:30", "17:00", "18:00"],
        })

    def test_otra_identidad(self):
        perfil = leer_perfil({
            "CARTELERA_NOMBRE": "Ejemplo Norte", "CARTELERA_ZONA": "Europe/Madrid",
            "CARTELERA_HORA_SEMANA": "18:15", "CARTELERA_HORA_PUBLICA": "11:00",
            "CARTELERA_HORAS_SALIDAS": "08:30, 09:00,08:30",
            "DATABASE_URL": "dato reservado",
        })
        self.assertEqual(perfil, {
            "nombre": "Ejemplo Norte", "siglas": "EN", "zona": "Europe/Madrid",
            "entre_semana": "18:15", "publica": "11:00", "salidas": ["08:30", "09:00"],
        })
        with self.settings(CARTELERA=perfil):
            respuesta = self.client.get("/api/sesion/?perfil=1")
            self.assertEqual(respuesta.json(), {
                "autenticado": False, "usuario": None, "cartelera": perfil,
            })
            self.assertIn("csrftoken", respuesta.cookies)
            self.assertIn("no-store", respuesta.headers["Cache-Control"])
            ingreso = self.client.get("/cuenta/ingresar/")
            self.assertContains(ingreso, "CONGREGACIÓN EJEMPLO NORTE")
            self.assertContains(ingreso, '<span class="siglas" aria-hidden="true">EN</span>', html=True)

    def test_ingreso_conserva_autocompletado_y_destino_sin_enfocar_al_abrir(self):
        respuesta = self.client.get("/cuenta/ingresar/", {"next": "/#territorios"})
        self.assertNotContains(respuesta, "autofocus")
        self.assertContains(respuesta, 'autocomplete="username"')
        self.assertContains(respuesta, 'autocomplete="current-password"')
        self.assertContains(respuesta, 'type="password"')
        self.assertContains(respuesta, 'aria-controls="id_password"')
        self.assertContains(respuesta, 'aria-label="Mostrar contraseña"')
        self.assertContains(respuesta, 'type="button"')
        self.assertContains(respuesta, 'name="csrfmiddlewaretoken"')
        self.assertContains(respuesta, '<input type="hidden" name="next" value="/#territorios">', html=True)

    def test_errores_de_ingreso_vinculados_a_cada_campo(self):
        respuesta = self.client.post("/cuenta/ingresar/", {})
        for campo in ("username", "password"):
            self.assertContains(respuesta, f'aria-describedby="id_{campo}_error"')
            self.assertContains(respuesta, f'id="id_{campo}_error"', count=1)

    def test_destino_independiente(self):
        base = {"HOST": "localhost", "PORT": "5432", "NAME": "norte"}
        verificar_destino({}, base, True)
        verificar_destino({"CARTELERA_DB_ESPERADA": "localhost:5432/norte"}, base, False)
        for valor in ("", "localhost:5432/sur", "otro:5432/norte", "localhost:5433/norte"):
            with self.subTest(valor=valor), self.assertRaises(ImproperlyConfigured):
                verificar_destino({"CARTELERA_DB_ESPERADA": valor}, base, False)

    def test_configuracion_invalida(self):
        for campo, valor in [
            ("ZONA", "Zona/Inexistente"), ("NOMBRE", " "), ("SIGLAS", "<>"),
            ("HORA_SEMANA", "24:00"), ("HORA_PUBLICA", "9:60"), ("HORAS_SALIDAS", "09:15"),
        ]:
            with self.subTest(campo=campo), self.assertRaises(ImproperlyConfigured):
                leer_perfil({"CARTELERA_" + campo: valor})
        for orden, fecha in [("A|a", "2026-12-21"), ("A||B", "2026-12-21"),
                             ("A|B", "2026-12-22"), ("A|B", "")]:
            with self.subTest(orden=orden, fecha=fecha), self.assertRaises(ImproperlyConfigured):
                leer_rotacion({"CARTELERA_LIMPIEZA_GRUPOS": orden,
                               "CARTELERA_LIMPIEZA_REFERENCIA": fecha}, "LIMPIEZA", False)


class CiclosTests(TestCase):
    def test_ciclos_distintos_por_instancia(self):
        for nombre in ["Grupo 1", "Costa", "Parque", "Centro"]:
            Grupo.objects.create(nombre=nombre)
        fechas = {"desde": "2026-12-21", "hasta": "2027-01-10"}
        def calendario(tipo):
            datos = self.client.get(f"/api/{tipo}/", fechas).json()
            return [fila["grupo"] for fila in datos["resultados"]]

        env = {
            "CARTELERA_LIMPIEZA_GRUPOS": "Parque|Costa",
            "CARTELERA_LIMPIEZA_REFERENCIA": "2026-12-21",
            "CARTELERA_AGASAJO_GRUPOS": "Costa|Centro|Parque",
            "CARTELERA_AGASAJO_REFERENCIA": "2026-12-27",
        }
        with override_settings(ROTACION_LIMPIEZA=leer_rotacion(env, "LIMPIEZA", False),
                               ROTACION_AGASAJO=leer_rotacion(env, "AGASAJO", False)):
            self.assertEqual(calendario("limpieza"), ["Parque", "Costa", "Parque"])
            self.assertEqual(calendario("agasajo"), ["Costa", "Centro", "Parque"])
            self.assertEqual(proponer(date(2026, 12, 23))["grupo"]["nombre"], "Parque")
        self.assertFalse(Limpieza.objects.exists())
        self.assertFalse(Agasajo.objects.exists())
        with override_settings(ROTACION_LIMPIEZA=leer_rotacion({}, "LIMPIEZA", False),
                               ROTACION_AGASAJO=leer_rotacion({}, "AGASAJO", False)):
            self.assertEqual(calendario("limpieza"), [])
            self.assertEqual(calendario("agasajo"), [])
            propuesta = proponer(date(2026, 12, 24))
            self.assertIsNone(propuesta["grupo"])
            self.assertEqual(propuesta["inicio"], date(2026, 12, 21))
