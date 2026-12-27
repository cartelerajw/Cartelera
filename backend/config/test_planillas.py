import csv
import io
from unittest.mock import patch

from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import IntegrityError
from django.test import Client, TestCase

from congregacion.models import Persona
from predicacion.models import Lugar, Salida, Territorio, TurnoExhibidor
from reuniones.models import Reunion
from .planillas import COLUMNAS, errores_actividades


class PlanillasTests(TestCase):
    def setUp(self):
        self.admin = get_user_model().objects.create_user("admin_csv", is_staff=True, is_superuser=True)
        self.client.force_login(self.admin)
        self.persona = Persona.objects.create(nombre="Persona Prueba")
        self.lugar = Lugar.objects.create(nombre="Punto 1")
        self.turno = dict(fecha="05/01/2027", inicio="9:30:00", fin="11:30", lugar="Punto 1")
        self.salida = dict(fecha="2027-01-05", hora="9:30", modalidad="presencial", encuentro="Calle 1 y 2")

    def enviar(self, modulo, filas, revision=None, separador=";"):
        texto = io.StringIO()
        writer = csv.DictWriter(texto, COLUMNAS[modulo].split(), delimiter=separador)
        writer.writeheader()
        writer.writerows(filas)
        return self.client.post(f"/api/planillas/{modulo}/", {
            "archivo": SimpleUploadedFile("datos.csv", texto.getvalue().encode("utf-8-sig")),
            "accion": "crear" if revision is not None else "revisar",
            "revision": revision or "",
        })

    def guardar(self, modulo, filas):
        previa = self.enviar(modulo, filas)
        self.assertEqual(previa.status_code, 200, previa.content)
        self.assertFalse(LogEntry.objects.exists())
        resultado = self.enviar(modulo, filas, previa.json()["revision"])
        self.assertEqual(resultado.status_code, 201, resultado.content)
        return resultado.json()["creados"]

    def test_plantillas_permisos_csrf(self):
        for nombre, encabezado in COLUMNAS.items():
            respuesta = self.client.get(f"/api/planillas/{nombre}/")
            self.assertEqual(respuesta.content.decode("utf-8-sig").strip(), encabezado.replace(" ", ";"))
        self.assertEqual(self.client.get("/api/planillas/personas/").status_code, 400)
        url = "/api/planillas/exhibidores/"
        cliente = Client(enforce_csrf_checks=True)
        cliente.force_login(self.admin)
        self.assertEqual(cliente.post(url).status_code, 403)
        self.assertEqual(Client().get(url).status_code, 403)
        otro = get_user_model().objects.create_user("editor")
        otro.user_permissions.add(*Permission.objects.filter(codename__in=[
            "view_persona", "view_lugar", "view_turnoexhibidor", "add_turnoexhibidor"
        ]))
        self.client.force_login(otro)
        self.assertEqual(self.enviar("exhibidores", [self.turno]).status_code, 403)
        otro.is_staff = True
        otro.save()
        self.assertEqual(self.enviar("predicacion", [self.salida]).status_code, 403)
        self.assertEqual(self.enviar("exhibidores", [self.turno]).status_code, 200)

    def test_turnos_paralelos_participantes_y_duplicados(self):
        Lugar.objects.create(nombre="Otro punto")
        Persona.objects.create(nombre="Otra persona")
        filas = [dict(self.turno, participantes="Persona Prueba | Otra persona", evento="Feria", lluvia="Sí"),
                 dict(self.turno, lugar="Otro punto", notas="Nota, pública")]
        self.assertEqual(self.guardar("exhibidores", filas), 2)
        turno = TurnoExhibidor.objects.get(lugar=self.lugar)
        self.assertTrue(turno.lluvia)
        self.assertEqual(turno.participantes.count(), 2)
        self.assertEqual(TurnoExhibidor.objects.filter(estado="borrador").count(), 2)
        self.assertEqual(LogEntry.objects.count(), 2)
        self.assertEqual(self.enviar("exhibidores", filas).status_code, 400)

    def test_predicacion_y_horarios(self):
        territorio = Territorio.objects.create(codigo="T1")
        self.assertEqual(self.enviar("predicacion", [dict(self.salida, hora="9:45")]).status_code, 400)
        self.assertEqual(self.enviar("predicacion", [self.salida, self.salida]).status_code, 400)
        filas = [dict(self.salida, conductor=self.persona.nombre, territorios="T1"),
                 dict(self.salida, modalidad="Virtual", encuentro="")]
        self.assertEqual(self.guardar("predicacion", filas), 2)
        self.assertEqual(Salida.objects.get(modalidad="presencial").territorios.get(), territorio)
        self.assertIsNone(Salida.objects.get(modalidad="telefonica").conductor)
        self.assertEqual(self.enviar("predicacion", filas).status_code, 400)

    def test_reunion_agrupada_y_pendientes(self):
        base = dict(fecha="8/1/2027", hora="19:30", seccion="Apertura")
        filas = [dict(base, tipo="Canción", tema="Canción 1 y oración", rol="Oración"),
                 dict(base, tipo="introduccion", tema="Introducción", minutos="1",
                      rol="Participante", persona=self.persona.nombre),
                 dict(base, fecha="15/01/2027", tema="Tema")]
        self.assertEqual(self.guardar("entre-semana", filas), 2)
        primera = Reunion.objects.first()
        self.assertEqual(primera.estado, "borrador")
        self.assertEqual(list(primera.partes.values_list("duracion_minutos", flat=True)), [5, 1])
        self.assertIsNone(primera.partes.first().asignaciones.get().persona)
        self.assertEqual(primera.partes.last().asignaciones.get().persona, self.persona)
        self.assertEqual(self.enviar("entre-semana", filas).status_code, 400)

    def test_publica_invitado_sin_alta(self):
        fila = dict(fecha="10/01/2027", hora="10:00", discurso="Tema", cantico="7",
                    orador_invitado="Visita ficticia", congregacion="Ejemplo")
        self.assertEqual(self.enviar("reunion-publica", [dict(fila, orador=self.persona.nombre)]).status_code, 400)
        self.assertEqual(self.guardar("reunion-publica", [fila]), 1)
        reunion = Reunion.objects.get()
        self.assertEqual(reunion.partes.get(seccion="Discurso público").asignaciones.get().orador_externo, "Visita ficticia")
        self.assertEqual(reunion.partes.get(tipo_actividad="cancion").texto, "7")
        self.assertEqual(Persona.objects.count(), 1)

    def test_actividad_invalida_indica_la_fila_exacta(self):
        fila = dict(fecha="08/01/2027", hora="19:30", tema="Primera actividad")
        error = self.enviar("entre-semana", [fila, dict(fila, tema="Segunda", minutos="-1")])
        self.assertEqual(error.status_code, 400)
        self.assertTrue(error.json()["errores"][0].startswith("Fila 3 ·"))
        self.assertFalse(Reunion.objects.exists())

    def test_errores_de_actividades_en_ambos_formatos_de_drf(self):
        minutos = {"duracion_minutos": ["Duración inválida"]}
        rol = {"asignaciones": {0: {"rol": ["Falta el rol"]}}}
        for partes in ([{}, minutos, {}, rol], {1: minutos, 3: rol}):
            with self.subTest(partes=partes):
                self.assertEqual(
                    errores_actividades({"partes": partes}, [2, 4, 5, 8]),
                    ["Fila 4 · Duración inválida", "Fila 8 · Falta el rol"],
                )
        self.assertEqual(errores_actividades({"partes": {"non_field_errors": ["Error"]}}, [2]), [])

    def test_revalidar_y_no_sobrescribir(self):
        filas = [self.turno, dict(self.turno, fecha="06/01/2027")]
        revision = self.enviar("exhibidores", filas, separador=",").json()["revision"]
        self.assertFalse(TurnoExhibidor.objects.exists())
        self.assertEqual(self.enviar("exhibidores", filas, "").status_code, 400)
        self.assertEqual(self.enviar("exhibidores", filas[:1], revision).status_code, 400)
        TurnoExhibidor.objects.create(fecha="2027-01-06", inicio="09:30", fin="11:30", lugar=self.lugar, estado="publicado")
        self.assertEqual(self.enviar("exhibidores", filas, revision).status_code, 400)
        self.assertEqual(TurnoExhibidor.objects.get().estado, "publicado")

    def test_error_atomicidad(self):
        filas = [self.turno, dict(self.turno, fecha="06/01/2027")]
        revision = self.enviar("exhibidores", filas).json()["revision"]
        with patch.object(LogEntry.objects, "log_actions", side_effect=IntegrityError):
            self.assertEqual(self.enviar("exhibidores", filas, revision).status_code, 400)
        self.assertFalse(TurnoExhibidor.objects.exists())

    def test_cambio_de_identidad_entre_revision_y_alta(self):
        filas = [dict(self.turno, participantes=self.persona.nombre)]
        revision = self.enviar("exhibidores", filas).json()["revision"]
        Persona.objects.filter(pk=self.persona.pk).update(activo=False)
        Persona.objects.create(nombre=self.persona.nombre)
        self.assertEqual(self.enviar("exhibidores", filas, revision).status_code, 400)
        self.assertFalse(TurnoExhibidor.objects.exists())

    def test_limites_y_habilitaciones(self):
        from congregacion.models import ListaHabilitados
        ListaHabilitados.objects.create(rol="predicacion.conductor")
        filas = [dict(self.salida, conductor=self.persona.nombre)]
        self.assertEqual(self.enviar("predicacion", filas).status_code, 400)
        self.assertEqual(self.enviar("exhibidores", [self.turno] * 201).status_code, 400)
        self.assertEqual(self.enviar("exhibidores", [dict(self.turno, fin="09:00")]).status_code, 400)
        self.assertFalse(Salida.objects.exists())

    def test_archivos_invalidos_y_nombres_ambiguos(self):
        Persona.objects.create(nombre=self.persona.nombre)
        filas = [dict(self.turno, participantes=self.persona.nombre), dict(self.turno, lugar="No existe")]
        errores = self.enviar("exhibidores", filas).json()["errores"]
        self.assertIn("Fila 2", errores[0])
        self.assertIn("Fila 3", errores[1])
        for contenido in [b"fecha;estado\n01/02/2027;publicado", b"\xff", b"", b"x"*524289]:
            r = self.client.post("/api/planillas/exhibidores/", {
                "archivo": SimpleUploadedFile("datos.csv", contenido), "accion": "revisar",
            })
            self.assertEqual(r.status_code, 400)
        self.assertFalse(TurnoExhibidor.objects.exists())
