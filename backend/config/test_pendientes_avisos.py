from datetime import time, timedelta

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from congregacion.models import Persona
from predicacion.models import Lugar, Salida, Territorio
from reuniones.models import Apoyo, Asignacion, Parte, Reunion
from .avisos_asignaciones import recuento_avisos


class PendientesAvisosTests(TestCase):
    url = "/api/panel/pendientes/"
    reuniones = ("view_reunion", "view_parte", "view_asignacion", "view_apoyo", "avisar_asignaciones")
    salidas = ("view_salida", "avisar_salidas")

    @classmethod
    def setUpTestData(cls):
        cls.usuario = get_user_model().objects.create_user("responsable_avisos", is_staff=True)
        cls.usuario.user_permissions.set(Permission.objects.filter(
            codename__in=["view_persona", *cls.reuniones, *cls.salidas]
        ))
        cls.fecha = timezone.localdate() + timedelta(days=1)
        cls.ana = Persona.objects.create(nombre="Ana Ejemplo", canal_avisos="whatsapp", telefono="099 123 456")
        cls.luz = Persona.objects.create(nombre="Luz Ejemplo", canal_avisos="correo", email="luz@example.org")
        cls.reunion = Reunion.objects.create(
            fecha=cls.fecha, hora=time(19), tipo="publica", titulo="Programa publicado", estado="publicado",
            acceso_virtual="CLAVE PRIVADA",
        )
        cls.parte = Parte.objects.create(reunion=cls.reunion, orden=1, titulo="Lectura individual")
        Asignacion.objects.create(parte=cls.parte, rol="Lectura", persona=cls.ana)
        Apoyo.objects.create(reunion=cls.reunion, persona=cls.ana, funcion="audio")
        cls.lugar = Lugar.objects.create(nombre="Encuentro de prueba")
        cls.salida = Salida.objects.create(
            fecha=cls.fecha, hora=time(9), lugar=cls.lugar, estado="publicado", conductor=cls.ana, auxiliar=cls.luz,
            notas_privadas="NOTAS INTERNAS", telefono_conductor="098987654",
        )
        cls.territorio = Territorio.objects.create(codigo="T-23")
        cls.salida.territorios.add(cls.territorio)
        cls.clave_reunion = ("reuniones", cls.reunion.pk)
        cls.clave_salida = ("salidas", cls.salida.pk)

    def setUp(self):
        self.client.force_login(self.usuario)

    def filas(self):
        respuesta = self.client.get(self.url)
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertIn("no-store", respuesta["Cache-Control"])
        for dato in (
            self.ana.nombre, self.luz.nombre, self.ana.telefono, "59899123456", self.luz.email,
            self.reunion.acceso_virtual, self.salida.notas_privadas, self.salida.telefono_conductor,
            "Hola,", "mensaje", "destino", "version", "TITULO RETIRADO", "ENCUENTRO RETIRADO",
        ):
            self.assertNotContains(respuesta, dato)
        filas = respuesta.json()["filas"]
        por_programa = {(f["tarea"], f["id"]): f for f in filas}
        self.assertEqual(len(por_programa), len(filas))
        return por_programa

    def ruta(self, clave):
        tarea, pk = clave
        seccion = "predicacion" if tarea == "salidas" else "reuniones"
        return f"/api/editores/{seccion}/{pk}/avisos/"

    def accion(self, clave, persona, accion="marcar"):
        url = self.ruta(clave)
        avisos = self.client.get(url).json()["avisos"]
        aviso = next(a for a in avisos if a["persona"] == persona.pk)
        respuesta = self.client.post(url, {
            "persona": persona.pk, "version": aviso["version"], "accion": accion,
        }, content_type="application/json")
        self.assertEqual(respuesta.status_code, 200, respuesta.content)

    def comprobar(self, reunion, salida):
        filas = self.filas()
        for clave, esperado in ((self.clave_reunion, reunion), (self.clave_salida, salida)):
            detalle = self.client.get(self.ruta(clave)).json()
            pendientes = [a for a in detalle["avisos"] if not a["avisado"]]
            listos = sum(bool(a["canal"]) and not a["motivo"] for a in pendientes)
            self.assertEqual((listos, len(pendientes) - listos + detalle["sin_ficha"]), esperado)
            if esperado == (0, 0):
                self.assertNotIn(clave, filas)
            else:
                fila = filas[clave]
                self.assertEqual((fila["avisos"], fila["revisar"]), esperado)
                self.assertFalse(fila["editable"])
                self.assertFalse(fila["borrador"])
                self.assertEqual(fila["vacantes"], 0)

    def test_agrupa_por_programa_y_separa_fichas_sin_canal_e_invitados(self):
        self.comprobar((1, 0), (2, 0))
        sin_canal = Persona.objects.create(nombre="Sin autorización", email="sin@example.org")
        Apoyo.objects.create(reunion=self.reunion, persona=sin_canal, funcion="video")
        Asignacion.objects.create(parte=self.parte, rol="Orador", orador_externo="Invitado")
        self.ana.canal_avisos = ""
        self.ana.save()
        self.comprobar((0, 3), (1, 1))
        self.accion(self.clave_salida, self.luz)
        self.comprobar((0, 3), (0, 1))

    def test_marca_cambio_y_deshacer_reflejan_la_ultima_version_vigente(self):
        self.accion(self.clave_reunion, self.ana)
        self.accion(self.clave_salida, self.ana)
        self.accion(self.clave_salida, self.luz)
        self.comprobar((0, 0), (0, 0))
        Parte.objects.filter(pk=self.parte.pk).update(titulo="Lectura corregida")
        self.salida.territorios.clear()
        self.comprobar((1, 0), (2, 0))
        self.accion(self.clave_reunion, self.ana)
        self.accion(self.clave_salida, self.luz)
        self.comprobar((0, 0), (1, 0))
        self.accion(self.clave_reunion, self.ana, "deshacer")
        self.accion(self.clave_salida, self.luz, "deshacer")
        self.comprobar((1, 0), (2, 0))
        Parte.objects.filter(pk=self.parte.pk).update(titulo=self.parte.titulo)
        self.salida.territorios.add(self.territorio)
        self.comprobar((0, 0), (0, 0))

    def test_retiro_solo_de_lo_comunicado_sin_revelar_el_borrador(self):
        self.accion(self.clave_reunion, self.ana)
        self.accion(self.clave_salida, self.luz)
        Reunion.objects.filter(pk=self.reunion.pk).update(estado="borrador", titulo="TITULO RETIRADO")
        Asignacion.objects.create(parte=self.parte, rol="Pendiente", requerido=True)
        Salida.objects.filter(pk=self.salida.pk).update(
            estado="borrador", lugar=None, encuentro="ENCUENTRO RETIRADO", conductor=None,
        )
        self.comprobar((1, 0), (1, 0))
        self.accion(self.clave_reunion, self.ana)
        self.accion(self.clave_salida, self.luz)
        self.comprobar((0, 0), (0, 0))

    def test_reemplazo_y_cancelacion_no_cuentan_dos_veces_las_bajas(self):
        self.accion(self.clave_salida, self.luz)
        relevo = Persona.objects.create(nombre="Relevo", canal_avisos="correo", email="otro@example.org")
        Salida.objects.filter(pk=self.salida.pk).update(auxiliar=relevo)
        self.comprobar((1, 0), (3, 0))
        self.accion(self.clave_salida, self.luz)
        self.accion(self.clave_salida, relevo)
        self.comprobar((1, 0), (1, 0))
        Salida.objects.filter(pk=self.salida.pk).update(estado="cancelado")
        Reunion.objects.filter(pk=self.reunion.pk).update(estado="cancelado")
        self.comprobar((0, 0), (1, 0))
        self.accion(self.clave_salida, relevo)
        self.comprobar((0, 0), (0, 0))

    def test_los_permisos_de_aviso_se_revalidan_por_area(self):
        for permiso, visible in (("avisar_salidas", self.clave_reunion), ("view_apoyo", self.clave_salida)):
            with self.subTest(permiso=permiso):
                quitar = Permission.objects.get(codename=permiso)
                self.usuario.user_permissions.remove(quitar)
                self.assertEqual(set(self.filas()), {visible})
                self.usuario.user_permissions.add(quitar)

    def test_consultas_acotadas_al_crecer_la_cantidad_de_programas_y_fichas(self):
        Apoyo.objects.create(reunion=self.reunion, persona=self.luz, funcion="video")
        self.accion(self.clave_reunion, self.ana)
        self.accion(self.clave_salida, self.luz)
        self.filas()
        with CaptureQueriesContext(connection) as base:
            self.filas()
        for i in range(6):
            persona = Persona.objects.create(nombre=f"Prueba {i}", canal_avisos="correo", email=f"p{i}@example.org")
            dia = self.fecha + timedelta(days=i + 1)
            reunion = Reunion.objects.create(
                fecha=dia, hora=time(19), tipo="entre_semana", titulo="Semana", estado="publicado",
            )
            parte = Parte.objects.create(reunion=reunion, orden=1, titulo="Lectura")
            Asignacion.objects.create(parte=parte, rol="Lectura", persona=persona)
            Apoyo.objects.create(reunion=reunion, persona=persona, funcion="audio")
            salida = Salida.objects.create(
                fecha=dia, hora=time(9), lugar=self.lugar, estado="publicado", conductor=persona,
            )
            salida.territorios.add(self.territorio)
        with CaptureQueriesContext(connection) as varias:
            self.assertEqual(len(self.filas()), 14)
        self.assertEqual(len(varias), len(base))
        for modelo in (Reunion, Salida):
            programas = list(modelo.objects.all())
            with CaptureQueriesContext(connection) as consultas:
                recuentos = recuento_avisos(programas)
            self.assertLessEqual(len(consultas), 4)
            self.assertEqual(set(recuentos), {p.pk for p in programas})
