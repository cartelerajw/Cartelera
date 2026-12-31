import json
from datetime import date, datetime, timezone
from unittest.mock import patch

from django.contrib.admin.models import ADDITION, CHANGE, DELETION, LogEntry
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group
from django.contrib.contenttypes.models import ContentType
from django.test import TestCase

from .historial_cambios import TAMANO
from .mensajes_historial import mensaje_historial
from .panel import MODULOS


Usuario = get_user_model()


class HistorialCambiosTests(TestCase):
    url = "/api/historial-cambios/"

    @classmethod
    def setUpTestData(cls):
        cls.admin = Usuario.objects.create_superuser("admin_de_prueba")
        cls.autor = Usuario.objects.create_user("editor_ficticio", is_staff=True)

    def setUp(self):
        self.client.force_login(self.admin)

    def registrar(self, modulo, mensaje="", accion=CHANGE, pk=100, **kwargs):
        modelo = MODULOS[modulo][0] if isinstance(modulo, str) else modulo
        return LogEntry.objects.create(
            content_type=ContentType.objects.get_for_model(modelo), user=self.autor,
            object_id=str(pk), object_repr="PRIVADO", action_flag=accion,
            change_message=mensaje, **kwargs,
        )

    def consultar(self, **filtros):
        respuesta = self.client.get(self.url, filtros)
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertIn("no-store", respuesta["Cache-Control"])
        self.assertNotContains(respuesta, "PRIVADO")
        return respuesta.json()

    def test_solo_lectura_superusuario_activo_con_acceso_administrativo(self):
        self.assertEqual(self.client.post(self.url, {}).status_code, 405)
        self.assertEqual(self.consultar()["total"], 0)
        self.client.logout()
        self.assertEqual(self.client.get(self.url).status_code, 403)
        for user in (self.autor, Usuario.objects.create_user("sin_acceso"),
                     Usuario.objects.create_user("sin_panel", is_superuser=True)):
            self.client.force_login(user)
            self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_filtros_invalidos(self):
        for filtros in ({"pagina": 0}, {"pagina": "x"}, {"area": "personas"}, {"accion": "editar"},
                        {"desde": "2027-02-29"}, {"hasta": "9999-12-31"}, {"desde": "0001-01-01"},
                        {"hasta": "2027-01-01", "desde": "2027-01-02"}, {"buscar": "a" * 151}):
            with self.subTest(filtros=filtros):
                self.assertEqual(self.client.get(self.url, filtros).status_code, 400)

    @patch("config.historial_cambios.actual")
    def test_dia_del_cambio_segun_sede_no_fecha_del_programa(self, actual):
        actual.return_value.perfil = {"zona": "America/Montevideo"}
        for hora, dia in ((2, 1), (3, 1), (2, 2), (3, 2)):
            self.registrar("salidas", mensaje_historial("retirar", fecha=date(2027, 3, 8)),
                           action_time=datetime(2027, 1, dia, hora, tzinfo=timezone.utc))
        filas = self.consultar(desde="2027-01-01", hasta="2027-01-01")["registros"]
        self.assertEqual([f["fecha"] for f in filas],
                         ["2027-01-02T02:00:00+00:00", "2027-01-01T03:00:00+00:00"])
        self.assertEqual(filas[0]["accion"], "Retiró")
        self.assertIn("08/03/2027", filas[0]["registro"])
        actual.return_value.perfil = {"zona": "UTC"}
        self.assertEqual(self.consultar(hasta="2027-01-01")["total"], 2)

    def test_orden_estable_filtros_y_paginacion(self):
        fecha = datetime(2027, 1, 1, tzinfo=timezone.utc)
        esperados = [self.registrar("exhibidores", accion=DELETION, pk=i+1, action_time=fecha).pk
                     for i in range(TAMANO+1)]
        self.registrar("exhibidores", accion=ADDITION)
        self.registrar("limpieza", accion=DELETION)
        filtros = dict(area="exhibidores", accion="eliminacion", buscar="EDITOR")
        primera = self.consultar(**filtros)
        segunda = self.consultar(**filtros, pagina=2)
        self.assertTrue(primera["hay_mas"])
        self.assertFalse(segunda["hay_mas"])
        self.assertEqual(segunda["pagina"], 2)
        self.assertEqual(primera["total"], len(esperados))
        self.assertEqual([r["id"] for r in primera["registros"] + segunda["registros"]], esperados[::-1])
        self.assertEqual(self.consultar(**filtros, pagina=3)["registros"], [])

    def test_reunion_y_sus_asignaciones_por_numero(self):
        self.registrar("reuniones", mensaje_historial("publicar", campos=["estado"]), pk=22)
        for pk in (22, 221):
            self.registrar("asignaciones", mensaje_historial("reemplazar", reunion=pk, orden=2,
                                                            campos=["persona", "PRIVADO"]))
        filas = self.consultar(buscar="#22", area="reuniones")["registros"]
        self.assertEqual([f["accion"] for f in filas], ["Reasignó", "Publicó"])
        self.assertEqual(filas[0]["usuario"], self.autor.username)
        self.assertIn("Reunión #22", filas[0]["registro"])
        self.assertIn("Orden 2", filas[0]["registro"])
        self.assertIn("persona", filas[0]["detalles"][0])
        self.assertEqual(self.consultar(buscar="100")["total"], 2)

    def test_detalle_de_permisos_roles_cuentas_y_baja_posterior(self):
        rol = Group.objects.create(name="Equipo de ejemplo")
        cuenta = Usuario.objects.create_user("cuenta_de_prueba")
        self.registrar(Group, mensaje_historial("editar", campos=["permisos"],
                       permisos_agregados=["reuniones.view_reunion"], permisos_quitados=["reuniones.change_reunion"]),
                       pk=rol.pk)
        self.registrar(Usuario, mensaje_historial("editar", campos=["activo", "roles", "persona", "clave"],
                       activo=False, roles_agregados=[rol.pk], roles_quitados=[999]), pk=cuenta.pk)
        registro = self.consultar(buscar="EQUIPO", area="accesos")["registros"][0]
        self.assertIn(rol.name, registro["registro"])
        self.assertIn("Concedió · Reuniones · ver", registro["detalles"])
        self.assertIn("Quitó · Reuniones · editar", registro["detalles"])
        usuario = self.consultar(buscar="cuenta_de_prueba")["registros"][0]
        self.assertIn("Cuenta desactivada", usuario["detalles"])
        self.assertIn(rol.name, str(usuario["detalles"]))
        self.assertIn("Rol #999", str(usuario["detalles"]))
        pk = rol.pk
        rol.delete()
        self.assertIn(f"Rol #{pk}", self.consultar()["registros"][1]["registro"])

    def test_compatibilidad_con_guia_clasificacion_y_panel(self):
        for modulo in ("reuniones", "partes", "asignaciones"):
            self.registrar(modulo, "Importación de Guía PDF · PRIVADO", ADDITION)
        self.registrar("asignaciones", json.dumps([{"clasificacion": {"anterior": None, "nuevo": False}}]))
        self.registrar("reuniones", "Editor integrado de reunión.")
        self.registrar("anuncios", "Publicado desde la selección de borradores de la Cartelera.")
        filas = self.consultar()["registros"]
        self.assertEqual([r["accion"] for r in filas], ["Publicó", "Guardó", "Modificó", "Creó"])
        self.assertIn("Por definir → Opcional", filas[2]["detalles"][0])
        self.assertIn("Guía", filas[3]["detalles"][0])
        self.assertEqual(LogEntry.objects.count(), 6)

    def test_no_expone_texto_libre_valores_desconocidos_o_modelos_ajenos(self):
        self.registrar("personas")
        for mensaje in ("[PRIVADO", "PRIVADO", "[]", "[null]", '[{"cartelera": "PRIVADO"}]',
                        json.dumps([{"changed": {"fields": ["PRIVADO"]}, "cartelera": {
                            "evento": [], "campos": ["PRIVADO", {}], "fecha": "PRIVADO",
                            "permisos_agregados": ["PRIVADO", []], "roles_quitados": ["PRIVADO"],
                        }}])):
            self.registrar(Group, mensaje, pk="PRIVADO")
        self.assertEqual(self.consultar()["total"], 6)
        self.assertEqual(self.consultar(buscar="PRIVADO")["total"], 0)
