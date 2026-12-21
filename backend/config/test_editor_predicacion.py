from django.contrib.auth import get_user_model
from django.test import TestCase
from django.db import connection
from django.test.utils import CaptureQueriesContext
from congregacion.models import ListaHabilitados, Persona
from predicacion.models import Salida, Territorio


class EditorPredicacionTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_superuser(
            username="programador_ficticio"
        )
        self.client.force_login(self.user)
        self.persona = Persona.objects.create(nombre="Persona ficticia")
        self.territorio = Territorio.objects.create(codigo="Ficticio")
        self.periodo = {"desde": "2026-10-19", "hasta": "2026-10-25"}
        self.fila = {
            "fecha": "2026-10-22",
            "hora": "09:00",
            "modalidad": "telefonica",
            "lugar": None,
            "conductor": None,
            "auxiliar": None,
            "territorios": [],
            "notas": "",
            "notas_privadas": "NO_PUBLICAR",
            "telefono_conductor": "",
            "telefono_auxiliar": "",
            "acceso_virtual": "",
            "estado": "borrador",
        }

    def enviar(self, filas, accion="guardar", version=None, eliminar=None):
        version = (
            version
            or self.client.get("/api/editores/predicacion/", self.periodo).json()[
                "version"
            ]
        )
        return self.client.post(
            "/api/editores/predicacion/",
            {
                **self.periodo,
                "filas": filas,
                "accion": accion,
                "eliminar": eliminar or [],
            },
            content_type="application/json",
            HTTP_IF_MATCH=version,
        )

    def test_borrador_sin_conductor_publicacion_y_conflicto(self):
        respuesta = self.enviar([self.fila])
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        documento = respuesta.json()
        self.assertEqual(self.enviar(documento["filas"], "publicar").status_code, 400)
        documento["filas"][0]["conductor"] = self.persona.pk
        documento["filas"][0]["territorios"] = [self.territorio.pk]
        respuesta = self.enviar(documento["filas"], "publicar")
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        publicado = respuesta.json()
        self.assertEqual(self.enviar(publicado["filas"]).status_code, 400)
        self.assertEqual(Salida.objects.get().estado, "publicado")
        Salida.objects.update(notas="Otro responsable")
        self.assertEqual(
            self.enviar(
                publicado["filas"], "corregir", publicado["version"]
            ).status_code,
            409,
        )

    def test_no_hay_eliminaciones_implicitas_y_preview_privado(self):
        respuesta = self.enviar([self.fila])
        fila = respuesta.json()["filas"][0]
        self.assertEqual(self.enviar([]).status_code, 400)
        respuesta = self.enviar([fila], "previsualizar")
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertNotContains(respuesta, "NO_PUBLICAR")
        self.assertEqual(self.enviar([], eliminar=[fila["id"]]).status_code, 200)
        self.assertEqual(Salida.objects.count(), 0)

    def test_guardar_solo_una_salida_en_un_periodo_con_publicados(self):
        publicada = Salida.objects.create(
            fecha="2026-10-22", hora="10:00", modalidad="telefonica",
            estado="publicado", conductor=self.persona,
        )
        otra = Salida.objects.create(fecha="2026-10-23", hora="16:00", modalidad="telefonica")
        respuesta = self.enviar([{**self.fila, "hora": "09:30"}], "guardar_salida")
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        documento = respuesta.json()
        guardada = Salida.objects.get(pk=documento["salida_guardada"])
        self.assertEqual(guardada.estado, "borrador")
        publicada.refresh_from_db()
        otra.refresh_from_db()
        self.assertEqual(publicada.estado, "publicado")
        self.assertEqual(otra.hora.strftime("%H:%M"), "16:00")
        fila_publicada = next(f for f in documento["filas"] if f["id"] == publicada.pk)
        self.assertEqual(self.enviar([fila_publicada], "guardar_salida").status_code, 400)

    def test_horarios_y_habilitados_se_validan_en_el_servidor(self):
        lista = ListaHabilitados.objects.create(rol="predicacion.conductor")
        lista.personas.add(self.persona)
        otra = Persona.objects.create(nombre="Otra persona ficticia")
        catalogo = self.client.get("/api/editores/predicacion/", self.periodo).json()
        self.assertEqual(catalogo["habilitados"], {"conductor": [self.persona.pk]})
        self.assertEqual(self.enviar([{**self.fila, "hora": "09:15"}]).status_code, 400)
        self.assertEqual(self.enviar([{**self.fila, "conductor": otra.pk}]).status_code, 400)
        respuesta = self.enviar([{**self.fila, "hora": "17:30", "conductor": self.persona.pk, "auxiliar": otra.pk}])
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertEqual(Salida.objects.count(), 1)

    def test_encuentro_escrito_se_guarda_y_publica_sin_crear_lugar(self):
        texto = "Esquina de Calle Uno y Calle Dos"
        datos = {
            **self.fila,
            "modalidad": "presencial",
            "encuentro": texto,
            "conductor": self.persona.pk,
            "territorios": [self.territorio.pk],
        }
        respuesta = self.enviar([datos])
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        fila = respuesta.json()["filas"][0]
        self.assertEqual(fila["encuentro"], texto)
        previa = self.enviar([fila], "previsualizar")
        self.assertEqual(previa.json()["resultados"][0]["lugar"], texto)
        self.assertEqual(self.enviar([fila], "publicar").status_code, 200)
        self.assertIsNone(Salida.objects.get().lugar_id)
        self.client.logout()
        publica = self.client.get("/api/salidas/", self.periodo)
        self.assertContains(publica, texto)
        self.assertNotContains(publica, "NO_PUBLICAR")

    def test_rechaza_filas_nulas_o_de_tipo_incorrecto_sin_escrituras(self):
        for valor in (None, [], 7, "salida"):
            with self.subTest(valor=valor):
                respuesta = self.enviar([self.fila, valor])
                self.assertEqual(respuesta.status_code, 400)
                self.assertIn("salida 2", str(respuesta.json()))
                self.assertFalse(Salida.objects.exists())

    def test_relaciones_nulas_validas_y_relaciones_invalidas(self):
        # Lugar, conductor y auxiliar pendientes son válidos en borradores.
        r = self.enviar([self.fila])
        self.assertEqual(r.status_code, 200)
        fila = r.json()["filas"][0]
        for campo in ("lugar", "conductor", "auxiliar"):
            self.assertIsNone(fila[campo])
        for campo, valor in (("territorios", None), ("territorios", [None]),
                             ("conductor", []), ("id", {}), ("id", True)):
            with self.subTest(campo=campo, valor=valor):
                self.assertEqual(self.enviar([{**fila, campo: valor}]).status_code, 400)
        self.assertEqual(Salida.objects.count(), 1)

    def test_identificadores_de_operaciones_invalidos_y_documento_no_objeto(self):
        for campo, accion in (("eliminar", "guardar"), ("objetivos", "retirar")):
            for valor in (None, {}, [], True):
                with self.subTest(campo=campo, valor=valor):
                    version = self.client.get("/api/editores/predicacion/", self.periodo).json()["version"]
                    r = self.client.post("/api/editores/predicacion/",
                        {**self.periodo, "filas": [], "accion": accion, campo: [valor]},
                        content_type="application/json", HTTP_IF_MATCH=version)
                    self.assertEqual(r.status_code, 400)
        r = self.client.post("/api/editores/predicacion/", [None], content_type="application/json")
        self.assertEqual(r.status_code, 400)

    def test_consultas_no_crecen_por_salida_y_version_conserva_contrato(self):
        import hashlib
        import json
        from django.forms.models import model_to_dict
        from django.utils.crypto import salted_hmac
        from config.editor_predicacion import CAMPOS, conjunto, documento

        otro = Territorio.objects.create(codigo="A-antes-por-codigo")
        for cantidad in (2, 22, 100):
            while Salida.objects.count() < cantidad:
                s = Salida.objects.create(fecha="2026-10-22", hora="10:00", modalidad="telefonica",
                                           notas_privadas="PRIVADO_FICTICIO")
                s.territorios.set([otro, self.territorio])
            with CaptureQueriesContext(connection) as consultas:
                r = self.client.get("/api/editores/predicacion/", self.periodo)
            self.assertEqual(r.status_code, 200)
            self.assertEqual(len(r.json()["filas"]), cantidad)
            self.assertEqual(len(consultas), 8)
        # Comparación contra el DTO/hash previo, incluidos privados y orden por PK.
        anterior = [{**model_to_dict(s, fields=CAMPOS), "id": s.pk,
                     "territorios": list(s.territorios.order_by("pk").values_list("pk", flat=True))}
                    for s in conjunto("2026-10-19", "2026-10-25")]
        huella = hashlib.sha256(json.dumps(anterior, sort_keys=True, default=str).encode()).hexdigest()
        version = salted_hmac("cartelera.predicacion.version", huella, algorithm="sha256").hexdigest()
        with self.assertNumQueries(2):
            actual = documento("2026-10-19", "2026-10-25", self.user)
        self.assertEqual(actual["filas"], anterior)
        self.assertEqual(actual["version"], version)
        publico = documento("2026-10-19", "2026-10-25")
        self.assertEqual(publico["version"], version)
        self.assertTrue(all("notas_privadas" not in fila for fila in publico["filas"]))
