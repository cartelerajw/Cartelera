from datetime import date

from django.contrib.admin.models import ADDITION, CHANGE, DELETION, LogEntry
from django.contrib.auth import get_user_model
from django.contrib.contenttypes.models import ContentType
from django.test import TestCase

from congregacion.models import Persona
from reuniones.models import Apoyo, Asignacion, Parte, Reunion
from .mensajes_historial import mensaje_historial


class AuditoriaReunionesTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.user = get_user_model().objects.create_superuser(username="auditoria_ficticia")
        cls.primera = Persona.objects.create(pk=82345671, nombre="RESERVADO Participante")
        cls.segunda = Persona.objects.create(pk=82345672, nombre="RESERVADO Reemplazo")
        cls.reunion = Reunion.objects.create(
            fecha=date(2027, 3, 2), hora="19:30", tipo="entre_semana", titulo="RESERVADO Programa"
        )
        cls.parte = Parte.objects.create(
            reunion=cls.reunion, orden=1, titulo="RESERVADO Lectura", tipo_actividad="lectura"
        )
        cls.puesto = Asignacion.objects.create(parte=cls.parte, rol="Lector")
        cls.apoyo = Apoyo.objects.create(reunion=cls.reunion, funcion="audio", persona=cls.primera)
        cls.url = f"/api/editores/reuniones/{cls.reunion.pk}/"

    def setUp(self):
        self.client.force_login(self.user)

    def guardar(self, doc, accion="borrador"):
        datos = {k: v for k, v in doc.items() if k not in ("version", "estado", "id")}
        respuesta = self.client.put(
            self.url, {**datos, "accion": accion}, HTTP_IF_MATCH=doc["version"],
            content_type="application/json",
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        return respuesta.json()

    def registros(self, obj):
        return list(LogEntry.objects.filter(
            content_type=ContentType.objects.get_for_model(obj), object_id=str(obj.pk),
            user=self.user,
        ).order_by("pk").values_list("action_flag", "change_message"))

    def evento(self, accion, *campos, orden=None, flag=CHANGE):
        return flag, mensaje_historial(
            accion, campos=campos, reunion=self.reunion.pk, fecha=self.reunion.fecha, orden=orden
        )

    def test_crear_programa_con_puesto_asignado(self):
        doc = self.client.get(self.url).json()
        parte = doc["partes"][0]
        parte.pop("id")
        parte["asignaciones"] = [{"rol": "Lector", "persona": self.primera.pk}]
        datos = {k: v for k, v in doc.items() if k not in ("version", "estado", "id")}
        respuesta = self.client.post(
            "/api/editores/reuniones/",
            {**datos, "fecha": "2027-03-09", "accion": "borrador", "apoyos": []},
            content_type="application/json",
        )
        self.assertEqual(respuesta.status_code, 201, respuesta.content)
        nueva = Reunion.objects.get(pk=respuesta.json()["id"])
        puesto = nueva.partes.get().asignaciones.get()
        self.assertEqual(self.registros(nueva), [
            (ADDITION, mensaje_historial("crear", reunion=nueva.pk, fecha=nueva.fecha)),
        ])
        self.assertEqual(self.registros(puesto), [
            (ADDITION, mensaje_historial(
                "asignar", campos=["persona"], reunion=nueva.pk, fecha=nueva.fecha, orden=1
            )),
        ])
        self.comprobar_privacidad()

    def test_guardar_sin_cambios_conserva_responsables_y_registra_solo_la_reunion(self):
        self.puesto.persona = self.segunda
        self.puesto.save()
        self.guardar(self.client.get(self.url).json())
        self.assertEqual(LogEntry.objects.count(), 1)
        self.assertEqual(self.registros(self.reunion), [self.evento("guardar")])
        self.puesto.refresh_from_db()
        self.assertEqual(self.puesto.persona_id, self.segunda.pk)

    def test_publicar_corregir_retirar_y_cancelar_registran_solo_lo_persistido(self):
        doc = self.client.get(self.url).json()
        doc["notas"] = "RESERVADO Notas"
        doc = self.guardar(doc)
        doc = self.guardar(doc, "publicar")
        doc["titulo"] = "RESERVADO Corrección"
        doc["acceso_virtual"] = "RESERVADO Credencial"
        doc = self.guardar(doc, "corregir")
        doc["fecha"] = "2027-03-06"
        doc = self.guardar(doc, "retirar")
        doc["titulo"] = "RESERVADO Cambio descartado"
        doc = self.guardar(doc, "cancelar")
        self.guardar(doc, "cancelar")
        self.assertEqual(LogEntry.objects.count(), 5)
        self.assertEqual(self.registros(self.reunion), [
            self.evento("editar", "notas"),
            self.evento("publicar", "estado"),
            self.evento("corregir", "titulo", "acceso_virtual"),
            self.evento("retirar", "estado"),
            self.evento("cancelar", "estado"),
        ])
        self.comprobar_privacidad()

    def test_altas_y_bajas_conservan_contexto_incluso_tras_eliminar_componentes(self):
        doc = self.client.get(self.url).json()
        doc["partes"].append({
            **doc["partes"][0], "id": None,
            "asignaciones": [{"rol": "RESERVADO Puesto", "persona": None}],
        })
        doc["apoyos"].append({"funcion": "video", "persona": self.segunda.pk})
        doc = self.guardar(doc)
        parte = self.reunion.partes.get(orden=2)
        puesto = parte.asignaciones.get()
        apoyo = self.reunion.apoyos.get(funcion="video")
        doc["partes"].pop()
        doc["apoyos"] = [a for a in doc["apoyos"] if a["funcion"] == "audio"]
        self.guardar(doc)
        self.assertEqual(LogEntry.objects.count(), 8)
        for obj in (parte, puesto):
            self.assertEqual(self.registros(obj), [
                self.evento("crear", orden=2, flag=ADDITION),
                self.evento("eliminar", orden=2, flag=DELETION),
            ])
        self.assertEqual(self.registros(apoyo), [
            self.evento("asignar", "funcion", "persona", flag=ADDITION),
            self.evento("eliminar", flag=DELETION),
        ])
        self.comprobar_privacidad()

    def test_reordenar_y_editar_una_parte_no_modifica_los_puestos(self):
        otra = Parte.objects.create(reunion=self.reunion, orden=2, titulo="Aviso")
        doc = self.client.get(self.url).json()
        doc["partes"].reverse()
        doc["partes"][1]["texto"] = "RESERVADO Texto de lectura"
        self.guardar(doc)
        self.assertEqual(LogEntry.objects.count(), 3)
        self.assertEqual(self.registros(otra), [self.evento("editar", "orden", orden=1)])
        self.assertEqual(self.registros(self.parte), [
            self.evento("editar", "texto", "orden", orden=2)
        ])
        self.comprobar_privacidad()

    def test_distingue_asignacion_reemplazo_vacante_y_cambio_de_rol(self):
        doc = self.client.get(self.url).json()
        for persona in (self.primera.pk, self.segunda.pk, None):
            doc["partes"][0]["asignaciones"][0]["persona"] = persona
            doc = self.guardar(doc)
        doc["partes"][0]["asignaciones"][0]["rol"] = "RESERVADO Rol"
        doc["apoyos"][0]["persona"] = self.segunda.pk
        self.guardar(doc)
        self.assertEqual(self.registros(self.puesto), [
            self.evento("asignar", "persona", orden=1),
            self.evento("reemplazar", "persona", orden=1),
            self.evento("vaciar", "persona", orden=1),
            self.evento("editar", "rol", orden=1),
        ])
        self.assertEqual(self.registros(self.apoyo), [self.evento("reemplazar", "persona")])
        self.comprobar_privacidad()

    def test_cambiar_invitado_o_asociar_ficha_no_guarda_nombres(self):
        Reunion.objects.filter(pk=self.reunion.pk).update(tipo="publica")
        Asignacion.objects.filter(pk=self.puesto.pk).update(
            rol="Orador", orador_externo="RESERVADO Inicial"
        )
        doc = self.client.get(self.url).json()
        doc["partes"][0]["asignaciones"][0]["orador_externo"] = "RESERVADO Otro"
        doc = self.guardar(doc)
        doc["partes"][0]["asignaciones"][0].update(orador_externo=None, persona=self.segunda.pk)
        self.guardar(doc)
        self.assertEqual(self.registros(self.puesto), [
            self.evento("reemplazar", "persona", orden=1),
            self.evento("reemplazar", "persona", orden=1),
        ])
        self.comprobar_privacidad()

    def test_clasificacion_sola_no_duplica_el_registro_del_puesto(self):
        doc = self.client.get(self.url).json()
        doc["partes"][0]["asignaciones"][0]["requerido"] = True
        self.guardar(doc)
        registros = self.registros(self.puesto)
        self.assertEqual(len(registros), 1)
        self.assertIn('"clasificacion"', registros[0][1])
        filas = self.client.get("/api/historial-cambios/", {"buscar": f"#{self.reunion.pk}"}).json()["registros"]
        puesto = next(f for f in filas if "Asignación" in f["registro"])
        self.assertIn(f"Reunión #{self.reunion.pk}", puesto["registro"])
        self.assertIn("Por definir → Necesario", puesto["detalles"][0])

    def comprobar_privacidad(self):
        for entrada in LogEntry.objects.all():
            self.assertNotIn("RESERVADO", entrada.object_repr + entrada.change_message)
            for persona in (self.primera, self.segunda):
                self.assertNotIn(str(persona.pk), entrada.change_message)
