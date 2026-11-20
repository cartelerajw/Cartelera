import unittest
from comun import huella
from matrices import validar_revision, comprobar_corte


class RevisionHumanaTests(unittest.TestCase):
    def setUp(self):
        self.plan = {"version_plan": "FICTICIO", "entradas": [
            {"id_aparicion": "CASO-01", "destino": {"modelo": "reuniones.Asignacion", "id": 1}}]}
        self.plan["huella_sha256"] = huella(self.plan)
        self.fila = {"id_aparicion": "CASO-01", "version_plan": "FICTICIO",
                     "huella_plan": self.plan["huella_sha256"], "modelo_destino": "reuniones.Asignacion",
                     "destino_id": "1", "decision_revision": "pendiente", "persona_confirmada_id": "",
                     "motivo": "", "revisor": "", "fecha_revision": "", "autorizacion_creacion": "no_concedida",
                     "autorizacion_aplicacion": "no_concedida", "estado_aplicacion": "no_aplicado"}

    def test_pendiente_no_se_convierte_en_confirmacion(self):
        r = validar_revision([self.fila], self.plan, {1})
        self.assertEqual(r["errores"], [])
        self.assertEqual(r["decisiones"], {"pendiente": 1})
        self.assertFalse(r["autorizacion_aplicacion"])

    def test_no_mezcla_catalogo_o_destino_de_otro_corte(self):
        e = self.plan["entradas"][0]
        e["candidatos_no_confirmados"] = [{"id": 1, "nombre": "Persona FICTICIA", "activo": True}]
        e["valores_actuales"] = {"persona_id": None}
        detalle = {"personas": [{"id": 1, "nombre": "Persona FICTICIA", "activo": True}],
                   "a02": [{"id": 1, "persona_id": None}]}
        comprobar_corte(detalle, self.plan)
        detalle["personas"][0]["nombre"] = "Otra FICTICIA"
        with self.assertRaises(ValueError):
            comprobar_corte(detalle, self.plan)
        detalle["personas"][0]["nombre"] = "Persona FICTICIA"
        detalle["a02"][0]["persona_id"] = 1
        with self.assertRaises(ValueError):
            comprobar_corte(detalle, self.plan)

    def test_confirmacion_exige_persona_existente_y_evidencia(self):
        self.fila.update(decision_revision="identidad_confirmada", persona_confirmada_id="999")
        self.assertGreaterEqual(len(validar_revision([self.fila], self.plan, {1})["errores"]), 2)
        self.fila.update(persona_confirmada_id="1", motivo="Evidencia ficticia", revisor="R01", fecha_revision="2026-11-19")
        r = validar_revision([self.fila], self.plan, {1})
        self.assertEqual(r["errores"], [])
        self.assertEqual(r["cambios_aplicados"], 0)
        self.assertFalse(r["autorizacion_aplicacion"])

    def test_no_permite_autorizar_por_editar_csv(self):
        self.fila["autorizacion_aplicacion"] = "si"
        self.assertTrue(validar_revision([self.fila], self.plan, {1})["errores"])

    def test_ids_duplicados_o_destino_alterado(self):
        self.assertTrue(validar_revision([self.fila, self.fila], self.plan, {1})["errores"])
        self.fila["destino_id"] = "2"
        self.assertTrue(validar_revision([self.fila], self.plan, {1})["errores"])

    def test_dos_decisiones_contradictorias_sobre_mismo_destino(self):
        self.plan["entradas"].append({"id_aparicion": "CASO-02", "destino": {"modelo": "reuniones.Asignacion", "id": 1}})
        self.plan.pop("huella_sha256")
        self.plan["huella_sha256"] = huella(self.plan)
        self.fila.update(huella_plan=self.plan["huella_sha256"], decision_revision="identidad_confirmada",
                         persona_confirmada_id="1", motivo="Ficticio", revisor="R01", fecha_revision="2026-11-19")
        otra = dict(self.fila, id_aparicion="CASO-02", persona_confirmada_id="2")
        self.assertTrue(any("incompatibles" in e for e in validar_revision([self.fila, otra], self.plan, {1, 2})["errores"]))
