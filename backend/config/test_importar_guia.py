import json
from datetime import date
from io import BytesIO
from unittest.mock import patch

from django.contrib.admin.models import ADDITION, LogEntry
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import IntegrityError
from django.test import TestCase, Client
from reportlab.pdfgen.canvas import Canvas

from reuniones.models import Asignacion, Parte, Reunion
from reuniones.guia import MAX_PDF_BYTES, analizar_semana, leer_pdf


SEMANA = (
    "Canción 10 y oración Palabras de introducción (1 min.)\n"
    "TESOROS DE LA BIBLIA\n1. Parte inicial (8 mins.)\n"
    "SEAMOS MEJORES MAESTROS\n2. Demostración (3 mins.)\n"
    "NUESTRA VIDA CRISTIANA\nCanción 20\n3. Parte final (10 mins.)\n"
    "Palabras de conclusión (3 mins.) Canción 30 y oración"
)


def pdf_ficticio():
    archivo = BytesIO()
    pdf = Canvas(archivo)
    for dia in (2, 9):
        pdf.drawString(30, 800, f"{dia}-{dia + 6} DE NOVIEMBRE TEXTO {dia}")
        for i, linea in enumerate(SEMANA.splitlines(), 1):
            pdf.drawString(30, 800 - 17 * i, linea)
        pdf.showPage()
    pdf.save()
    return archivo.getvalue()


class ImportarGuiaTests(TestCase):
    url = "/api/editores/reuniones/guia/"

    def setUp(self):
        self.usuario = get_user_model().objects.create_superuser(
            username="guia_ficticia"
        )
        self.client.force_login(self.usuario)

    def archivo(self):
        return SimpleUploadedFile(
            "guia.pdf", b"%PDF-ficticio", content_type="application/pdf"
        )

    def test_cancion_y_oracion_duran_cinco_minutos_sin_absorber_las_palabras(self):
        partes = analizar_semana(SEMANA, date(2026, 11, 2), date(2026, 11, 8), "Referencia", [1])["partes"]
        por_titulo = {parte["titulo"]: parte for parte in partes}
        for titulo in ("Canción 10 y oración", "Canción 30 y oración"):
            self.assertEqual(por_titulo[titulo]["duracion_minutos"], 5)
            self.assertEqual(por_titulo[titulo]["asignaciones"][0]["rol"], "Oración")
        self.assertEqual(por_titulo["Palabras de introducción"]["duracion_minutos"], 1)
        self.assertEqual(por_titulo["Palabras de conclusión"]["duracion_minutos"], 3)
        self.assertIsNone(por_titulo["Canción 20"]["duracion_minutos"])

    @patch("config.importar_guia.leer_pdf")
    def test_analizar_no_escribe_y_avisa_programas_existentes(self, leer):
        Reunion.objects.create(
            fecha="2026-11-06", hora="19:30", tipo="entre_semana", titulo="Existente"
        )
        leer.return_value = {
            "semanas": [{"inicio": "2026-11-02", "fin": "2026-11-08", "partes": []}],
            "advertencias": [],
        }
        respuesta = self.client.post(
            self.url, {"archivo": self.archivo(), "anio": 2026}
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(len(respuesta.json()["semanas"][0]["existentes"]), 1)
        self.assertEqual(Reunion.objects.count(), 1)
        self.assertIn("no-store", respuesta["Cache-Control"])

    def test_exige_sesion_permisos_y_csrf(self):
        self.client.logout()
        self.assertEqual(self.client.post(self.url).status_code, 403)
        lector = get_user_model().objects.create_user(username="lector_guia")
        self.client.force_login(lector)
        self.assertEqual(
            self.client.post(
                self.url, {"archivo": self.archivo(), "anio": 2026}
            ).status_code,
            403,
        )
        estricto = Client(enforce_csrf_checks=True)
        estricto.force_login(self.usuario)
        self.assertEqual(
            estricto.post(
                self.url, {"archivo": self.archivo(), "anio": 2026}
            ).status_code,
            403,
        )

    def test_rechaza_faltantes_ano_invalido_y_pdf_danado(self):
        for datos in (
            {"anio": 2026},
            {"archivo": self.archivo(), "anio": 1800},
            {"archivo": self.archivo(), "anio": 2026},
        ):
            self.assertEqual(self.client.post(self.url, datos).status_code, 400)
        self.assertFalse(Reunion.objects.exists())

    @patch("config.importar_guia.leer_pdf")
    def test_limite_de_archivo_incluye_maximo_y_excluye_exceso(self, leer):
        leer.return_value = {"semanas": [], "advertencias": []}
        for tamano in (3 * 1024 * 1024, MAX_PDF_BYTES, MAX_PDF_BYTES + 1):
            with self.subTest(tamano=tamano):
                leer.reset_mock()
                archivo = SimpleUploadedFile("guia.pdf", b"%PDF-" + b" " * (tamano - 5), content_type="application/pdf")
                r = self.client.post(self.url, {"archivo": archivo, "anio": 2026})
                self.assertEqual(r.status_code, 400 if tamano > MAX_PDF_BYTES else 200)
                if tamano > MAX_PDF_BYTES:
                    leer.assert_not_called()
                    self.assertIn("10 MB", str(r.json()))
                else:
                    self.assertEqual(len(leer.call_args.args[0]), tamano)
        self.assertFalse(Reunion.objects.exists())

    def test_tipo_real_no_confia_en_nombre_o_mime_y_lector_limita_tamano(self):
        falso = SimpleUploadedFile("guia.pdf", b"<html>no es PDF</html>", content_type="application/pdf")
        r = self.client.post(self.url, {"archivo": falso, "anio": 2026})
        self.assertEqual(r.status_code, 400)
        self.assertIn("no es un PDF", str(r.json()))
        with self.assertRaisesMessage(ValueError, "10 MB"):
            leer_pdf(b"%PDF-" + b" " * MAX_PDF_BYTES, 2026)
        self.assertFalse(Reunion.objects.exists())


class LoteGuiaTests(TestCase):
    url = ImportarGuiaTests.url

    def setUp(self):
        self.editor = get_user_model().objects.create_user("editor_guia")
        self.editor.user_permissions.add(*Permission.objects.filter(codename__in=[
            "view_persona", "view_reunion", "add_reunion",
            "view_parte", "add_parte", "change_parte",
            "view_asignacion", "add_asignacion", "change_asignacion",
            "view_apoyo", "add_apoyo", "change_apoyo",
        ]))
        self.client.force_login(self.editor)
        self.pdf = pdf_ficticio()
        self.seleccion = [
            {"inicio": "2026-11-02", "fecha": "2026-11-06", "hora": "19:30"},
            {"inicio": "2026-11-09", "fecha": "2026-11-10", "hora": "18:15"},
        ]

    def enviar(self, **datos):
        archivo = SimpleUploadedFile("guia.pdf", self.pdf, content_type="application/pdf")
        return self.client.post(self.url, {"archivo": archivo, "anio": 2026, **datos})

    def analizar(self):
        respuesta = self.enviar()
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.revision = respuesta.json()["revision"]
        return respuesta.json()["semanas"]

    def crear(self, **datos):
        return self.enviar(**{
            "accion": "crear", "revision": self.revision,
            "seleccion": json.dumps(self.seleccion), **datos,
        })

    def test_lote_editor_sin_permisos_privados_ni_administracion(self):
        self.analizar()
        self.assertFalse(Reunion.objects.exists())
        self.assertFalse(LogEntry.objects.exists())
        r = self.crear(minutos_intermedia=4)
        self.assertEqual(r.status_code, 201, r.content)
        self.assertIn("no-store", r["Cache-Control"])
        self.assertEqual(r.json(), {"creados": 2, "programas": [
            {"id": obj.pk, "fecha": obj.fecha.isoformat()} for obj in Reunion.objects.all()
        ]})
        self.assertEqual(Reunion.objects.count(), 2)
        for obj, seleccion in zip(Reunion.objects.all(), self.seleccion):
            self.assertEqual((obj.estado, obj.tipo), ("borrador", "entre_semana"))
            self.assertEqual(obj.fecha.isoformat(), seleccion["fecha"])
            self.assertEqual(obj.hora.strftime("%H:%M"), seleccion["hora"])
            self.assertFalse(obj.apoyos.exists())
            self.assertEqual(obj.acceso_virtual, "")
            self.assertEqual(
                list(obj.partes.values_list("duracion_minutos", flat=True)),
                [None, 5, 1, 8, 3, 4, 10, 3, 5],
            )
            demo = obj.partes.get(tipo_actividad="demostracion")
            self.assertEqual(list(demo.asignaciones.order_by("pk").values_list("rol", flat=True)),
                             ["Estudiante", "Ayudante"])
        self.assertFalse(Asignacion.objects.exclude(persona=None, requerido=None).exists())
        self.assertEqual(LogEntry.objects.filter(
            user=self.editor, action_flag=ADDITION, content_type__model="reunion"
        ).count(), 2)
        self.assertEqual(self.crear().status_code, 400)
        self.assertEqual(Reunion.objects.count(), 2)

    def test_conflicto_en_otra_fecha_de_la_semana_y_subconjunto_libre(self):
        self.analizar()
        publicado = Reunion.objects.create(
            fecha="2026-11-15", hora="08:00", tipo="entre_semana",
            titulo="Conservar", estado="publicado",
        )
        self.assertEqual(self.crear().status_code, 400)
        self.assertEqual(Reunion.objects.get().pk, publicado.pk)
        self.assertFalse(LogEntry.objects.exists())
        Reunion.objects.create(fecha="2026-11-06", hora="19:30", tipo="publica", titulo="Pública")
        primera, segunda = self.analizar()
        self.assertEqual(primera["existentes"], [])
        self.assertEqual(segunda["existentes"][0]["id"], publicado.pk)
        r = self.crear(seleccion=json.dumps(self.seleccion[:1]))
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.json()["creados"], 1)
        self.assertIsNone(Parte.objects.get(titulo="Canción 20").duracion_minutos)
        publicado.refresh_from_db()
        self.assertEqual((publicado.estado, publicado.titulo), ("publicado", "Conservar"))

    def test_exige_semanas_unicas_reconocidas_con_fechas_y_horas_validas(self):
        self.analizar()
        primera = self.seleccion[0]
        for seleccion in (
            [], [primera, primera], [dict(primera, inicio="2026-11-16", fecha="2026-11-16")],
            [dict(primera, fecha="2026-11-09")], [dict(primera, fecha="2026-11-01")],
            [dict(primera, hora="24:00")], [dict(primera, hora="09:00:01")],
            [dict(primera, partes=[])], [dict(primera, estado="publicado")],
        ):
            with self.subTest(seleccion=seleccion):
                self.assertEqual(self.crear(seleccion=json.dumps(seleccion)).status_code, 400)
        for cambios in ({"accion": "publicar"}, {"seleccion": "{"}, {"partes": "[]"},
                        {"minutos_intermedia": 0}, {"minutos_intermedia": 32768}):
            with self.subTest(cambios=cambios):
                self.assertEqual(self.crear(**cambios).status_code, 400)
        self.assertFalse(Reunion.objects.exists())

    def test_revision_vinculada_a_sede_usuario_ano_pdf_y_contenido_detectado(self):
        with patch("django.core.signing.TimestampSigner.timestamp", return_value="1"):
            self.analizar()
        self.assertEqual(self.crear().status_code, 400)
        self.analizar()
        self.assertEqual(self.crear(revision="invalida").status_code, 400)
        self.assertEqual(self.crear(anio=2037).status_code, 400)
        otro = SimpleUploadedFile("guia.pdf", self.pdf + b"\n")
        self.assertEqual(self.crear(archivo=otro).status_code, 400)
        with patch("config.importar_guia.actual") as actual:
            actual.return_value.esquema = "otra"
            self.assertEqual(self.crear().status_code, 400)
        self.client.force_login(get_user_model().objects.create_superuser("otro_editor"))
        self.assertEqual(self.crear().status_code, 400)
        self.client.force_login(self.editor)
        resultado = leer_pdf(self.pdf, 2026)
        resultado["semanas"][1]["partes"][1]["titulo"] = "Detectado de otra manera"
        with patch("config.importar_guia.leer_pdf", return_value=resultado):
            self.assertEqual(self.crear().status_code, 400)
        self.assertFalse(Reunion.objects.exists())

    def test_revalida_permisos_para_guardar(self):
        self.analizar()
        self.editor.user_permissions.remove(Permission.objects.get(codename="change_asignacion"))
        self.assertEqual(self.crear().status_code, 403)
        self.assertFalse(Reunion.objects.exists())

    def test_error_en_segunda_semana_revierte_programas_partes_puestos_y_auditoria(self):
        resultado = leer_pdf(self.pdf, 2026)
        resultado["semanas"][1]["partes"][1]["duracion_minutos"] = -1
        self.enterContext(patch("config.importar_guia.leer_pdf", return_value=resultado))
        self.analizar()
        r = self.crear()
        self.assertEqual(r.status_code, 400)
        self.assertIn("09/11/2026", str(r.json()))
        for modelo in (Reunion, Parte, Asignacion, LogEntry):
            self.assertFalse(modelo.objects.exists())
        with patch.object(LogEntry.objects, "log_actions", side_effect=IntegrityError):
            self.assertEqual(self.crear().status_code, 400)
        self.assertFalse(Reunion.objects.exists())
