"""Datos ficticios; ejecutar únicamente con el corredor de PostgreSQL de pruebas."""
from datetime import date
import unittest
from django.db import connection, transaction, DatabaseError
from django.test import TransactionTestCase
from congregacion.models import Persona
from reuniones.models import Reunion, Parte, Asignacion
from comun import celda, verificar_plan, huella, ruta_privada
from diagnosticar import diagnostico, verificar_identidad


class ArchivosRevisionTests(unittest.TestCase):
    def test_celdas_no_ejecutan_formulas(self):
        for valor in ("=1+1", "+SUM(A1)", "-cmd", "@SUM(A1)", " \t=1", "\tvalor"):
            self.assertTrue(celda(valor).startswith("'"))
        self.assertEqual(celda("Persona FICTICIA"), "Persona FICTICIA")
        self.assertEqual(celda(None), "")

    def test_no_permite_salida_publica(self):
        with self.assertRaises(ValueError):
            ruta_privada("docs/salida-prohibida")

    def test_integridad_del_plan(self):
        base = {"entradas": [{"id_aparicion": "FICTICIO"}]}
        plan = dict(base, huella_sha256=huella(base))
        self.assertEqual(verificar_plan(plan), plan["huella_sha256"])
        plan["entradas"][0]["id_aparicion"] = "ALTERADO"
        with self.assertRaises(ValueError):
            verificar_plan(plan)

    def test_identidad_no_equivalente_se_rechaza(self):
        class Cursor:
            def execute(self, _):
                pass
            def fetchone(self):
                return ("otra_base", "rol", "rol", "127.0.0.1", 5432, "on")
        with self.assertRaises(ValueError):
            verificar_identidad(Cursor(), "base_autorizada", "rol", "rol", "127.0.0.1", 5432)


class DiagnosticoSoloLecturaTests(TransactionTestCase):
    def setUp(self):
        self.persona = Persona.objects.create(nombre="Persona FICTICIA DIAGNOSTICO",
                                              telefono="PRIVADO_NO_EXPORTAR", email="privado@example.invalid")
        reunion = Reunion.objects.create(fecha=date(2026, 11, 19), hora="19:30", tipo="entre_semana",
                                          titulo="Programa FICTICIO", estado="borrador")
        parte = Parte.objects.create(reunion=reunion, orden=1, titulo="Actividad FICTICIA",
                                      seccion="Excepción", tipo_actividad="expositiva", duracion_minutos=None)
        self.puesto = Asignacion.objects.create(parte=parte, rol="Responsable", persona=self.persona, requerido=True)

    def recoger(self):
        with transaction.atomic():
            with connection.cursor() as c:
                c.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
            return diagnostico(date(2026, 11, 19))

    def test_puesto_necesario_asignado_y_duracion_pendiente_no_bloquean(self):
        resumen, privado = self.recoger()
        self.assertTrue(privado["programas"][0]["potencialmente_publicable"])
        self.assertEqual(resumen["puestos"]["con_persona"], 1)
        self.assertEqual(privado["programas"][0]["duraciones_pendientes"], 1)
        self.assertNotIn("PRIVADO_NO_EXPORTAR", str(privado))
        self.assertNotIn("privado@example.invalid", str(privado))
        self.assertNotIn(self.persona.nombre, str(resumen))

    def test_por_definir_bloquea_aunque_tenga_persona(self):
        self.puesto.requerido = None
        self.puesto.save(update_fields=["requerido"])
        _, privado = self.recoger()
        self.assertFalse(privado["programas"][0]["potencialmente_publicable"])
        self.assertEqual(privado["programas"][0]["por_definir"], 1)

    def test_postgresql_impide_escritura_en_transaccion_protegida(self):
        with self.assertRaises(DatabaseError):
            with transaction.atomic():
                with connection.cursor() as c:
                    c.execute("SET TRANSACTION READ ONLY")
                Persona.objects.filter(pk=self.persona.pk).update(nombre="CAMBIO PROHIBIDO")
        self.persona.refresh_from_db()
        self.assertEqual(self.persona.nombre, "Persona FICTICIA DIAGNOSTICO")

    def test_diagnostico_rechaza_transaccion_sin_proteccion(self):
        with self.assertRaises(ValueError):
            diagnostico(date(2026, 11, 19))
