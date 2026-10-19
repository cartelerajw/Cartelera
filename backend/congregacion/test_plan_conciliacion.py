from django.test import SimpleTestCase

from congregacion.management.commands.preparar_plan_conciliacion import (
    Command,
    candidatos,
)


class PlanConciliacionTests(SimpleTestCase):
    personas = [
        {"id": 1, "nombre": "Persona Álamo", "activo": True},
        {"id": 2, "nombre": "Otra Ficticia", "activo": False},
    ]

    def test_exactas_variantes_marcadores_sin_inventar_personas(self):
        self.assertEqual(candidatos("Persona Álamo", self.personas)[::2], ("exacta", 1))
        self.assertEqual(
            candidatos(" persona alamo ", self.personas)[::2], ("variante", 1)
        )
        self.assertEqual(
            candidatos("A confirmar", self.personas), ("marcador", [], None)
        )
        self.assertEqual(
            candidatos("ZZZZZZZZZZ", self.personas), ("sin_candidato", [], None)
        )
        self.assertIsNone(candidatos("Otra Ficticia", self.personas)[2])

    def test_coincidencia_ambigua_no_propone_id(self):
        duplicados = [self.personas[0], {**self.personas[0], "id": 3}]
        tipo, opciones, propuesta = candidatos("Persona Álamo", duplicados)
        self.assertEqual(tipo, "ambigua")
        self.assertEqual(len(opciones), 2)
        self.assertIsNone(propuesta)

    def test_destinos_resueltos_y_localizadores_no_se_aplican(self):
        comando = Command()
        resuelto = comando.unico(
            "reuniones.Asignacion", [{"id": 9, "persona_id": 1}], {}
        )
        self.assertEqual(resuelto["estado"], "ya_resuelto_revisar")
        pendiente = comando.unico(
            "reuniones.Apoyo", [], {"reunion_id": 7, "funcion": "Ficticia"}
        )
        self.assertIsNone(pendiente["id"])
        self.assertEqual(pendiente["estado"], "sin_registro_destino")
        self.assertEqual(pendiente["localizador"]["reunion_id"], 7)
