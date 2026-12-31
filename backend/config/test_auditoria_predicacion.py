import json

from django.contrib.admin.models import CHANGE, DELETION, LogEntry
from django.contrib.auth import get_user_model
from django.test import TestCase

from congregacion.models import Persona
from predicacion.models import Salida, Territorio


class AuditoriaPredicacionTests(TestCase):
    url = "/api/editores/predicacion/"
    periodo = {"desde": "2026-10-19", "hasta": "2026-10-25"}

    def setUp(self):
        self.admin = get_user_model().objects.create_superuser(username="admin_ficticio")
        self.client.force_login(self.admin)
        self.persona = Persona.objects.create(nombre="Conductor ficticio")
        self.salida = Salida.objects.create(
            fecha="2026-10-22", hora="09:00", modalidad="telefonica", conductor=self.persona,
        )
        self.salida.territorios.add(
            Territorio.objects.create(codigo="Ficticio A"), Territorio.objects.create(codigo="Ficticio B"),
        )

    def enviar(self, accion, **datos):
        documento = self.client.get(self.url, self.periodo).json()
        respuesta = self.client.post(
            self.url, {**self.periodo, "accion": accion, "filas": documento["filas"], **datos},
            content_type="application/json", HTTP_IF_MATCH=documento["version"],
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        return respuesta.json()["filas"]

    def test_guardar_sin_cambios_ignora_el_orden_de_los_territorios(self):
        filas = self.enviar("guardar")
        filas[0]["territorios"].reverse()
        self.enviar("guardar_salida", filas=filas)
        self.assertFalse(LogEntry.objects.exists())

    def test_guardar_semana_registra_solo_campos_de_la_salida_modificada(self):
        Salida.objects.create(fecha="2026-10-23", hora="10:00", modalidad="telefonica")
        filas = self.enviar("guardar")
        privados = {
            "notas_privadas": "Instrucción confidencial", "telefono_conductor": "000-1234",
            "acceso_virtual": "acceso-ficticio",
        }
        filas[0].update(privados, hora="09:30", conductor=None, territorios=[])
        self.enviar("guardar", filas=filas)
        entrada = LogEntry.objects.get()
        self.assertEqual(entrada.user_id, self.admin.pk)
        self.assertEqual(entrada.object_id, str(self.salida.pk))
        self.assertEqual(entrada.action_flag, CHANGE)
        detalle = json.loads(entrada.change_message)[0]["cartelera"]
        self.assertEqual(detalle["evento"], "editar")
        self.assertEqual(detalle["fecha"], self.salida.fecha)
        self.assertCountEqual(detalle["campos"], ["hora", "conductor", "territorios", *privados])
        for valor in [self.persona.nombre, *privados.values()]:
            self.assertNotIn(valor, entrada.change_message + entrada.object_repr)

    def test_publicacion_correccion_cambios_de_estado_y_eliminacion(self):
        filas = self.enviar("publicar")
        filas[0]["hora"] = "11:00"
        self.enviar("corregir", filas=filas)
        for accion in ("cancelar", "cancelar", "retirar", "retirar"):
            self.enviar(accion, objetivos=[self.salida.pk])
        self.enviar("guardar", filas=[], eliminar=[self.salida.pk])
        entradas = list(LogEntry.objects.order_by("pk"))
        detalles = [json.loads(e.change_message)[0]["cartelera"] for e in entradas]
        self.assertEqual(
            [(d["evento"], d["campos"]) for d in detalles],
            [("publicar", ["estado"]), ("corregir", ["hora"]), ("cancelar", ["estado"]),
             ("retirar", ["estado"]), ("eliminar", [])],
        )
        self.assertEqual(entradas[-1].action_flag, DELETION)
        self.assertEqual(entradas[-1].object_id, str(self.salida.pk))
