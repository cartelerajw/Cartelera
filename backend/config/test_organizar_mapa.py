from datetime import date
from unittest.mock import patch

from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.core.exceptions import ValidationError
from django.test import TestCase
from shapely.geometry import shape

from predicacion.models import ContornoManzana, Manzana, TelefonoManzana, Territorio, TrabajoTerritorial
from predicacion.organizar_mapa import etiqueta_automatica
from .test_editor_limites import cuadro


class OrganizarMapaTests(TestCase):
    url = "/api/editores/limites/"

    def setUp(self):
        self.client.force_login(get_user_model().objects.create_superuser(username="editor_geo"))
        self.a = self.grupo("A", 0)
        self.b = self.grupo("B", 2)
        self.revision = self.client.get(self.url).json()["revision"]
        self.dibujar = {"accion": "dibujar", "codigo": "C", "color": "#334488", "letra": "X",
                        "trazo": [[4, 0], [5, 0], [5, 1], [4, 1]]}

    def grupo(self, codigo, x):
        t = Territorio.objects.create(codigo=codigo, geometria=cuadro(x, x+2),
                                       definido_por_manzanas=True, delimitado_por_ejes=True)
        for i, letra in enumerate("XY"):
            g = cuadro(x+i, x+i+1)
            c = ContornoManzana.objects.create(codigo=codigo+letra, geometria=g, limite_vial=g)
            Manzana.objects.create(territorio=t, etiqueta=letra, contorno=c)
        return t

    def clave(self, codigo):
        return "m" + str(ContornoManzana.objects.get(codigo=codigo).pk)

    def enviar(self, *pasos, confirmar=True, estado=200):
        r = self.client.post(self.url, {"revision": self.revision, "pasos": pasos, "confirmar": confirmar},
                             content_type="application/json")
        self.assertEqual(r.status_code, estado, r.content)
        return r.json()

    def test_dibujar_dividir_editar_y_confirmar_una_vez(self):
        pasos = [self.dibujar, {"accion": "dividir", "ids": ["n1"], "letra": "Y",
                                "trazo": [[4.5, 0], [4.5, 1]]},
                 {"accion": "editar_territorio", "territorio": -1, "codigo": "D", "color": "#234567"}]
        self.assertEqual(len(self.enviar(*pasos, confirmar=False)["piezas"]), 6)
        self.assertFalse(LogEntry.objects.exists())
        self.assertEqual(Territorio.objects.count(), 2)
        self.enviar(*pasos)
        d = Territorio.objects.get(codigo="D")
        self.assertEqual(d.manzanas.count(), 2)
        self.assertTrue(shape(d.geometria).equals(shape(cuadro(4, 5))))
        self.assertEqual(d.color, "#234567")
        self.assertTrue(LogEntry.objects.exists())
        self.enviar(*pasos, estado=409)

    def test_renombrar_sin_mover_ni_recrear(self):
        x = self.a.manzanas.get(etiqueta="X")
        op = {"accion": "renombrar_manzana", "territorio": self.a.pk, "puntos": [x.pk], "letra": " A1 "}
        preview = self.enviar(op, confirmar=False)
        self.assertEqual(preview["avisos"], ["Territorio A · X → A1"])
        self.assertTrue(self.a.manzanas.filter(pk=x.pk, etiqueta="X").exists())
        self.assertFalse(LogEntry.objects.exists())
        self.enviar(op)
        self.assertTrue(self.a.manzanas.filter(pk=x.pk, etiqueta="A1", contorno=x.contorno).exists())
        self.a.refresh_from_db()
        self.assertEqual(self.a.geometria, cuadro(0, 2))
        self.assertIn("renombrar_manzana", LogEntry.objects.get().change_message)
        self.enviar(op, estado=409)

    def test_intercambio_atomico_conserva_historial_y_telefonos(self):
        x, y = self.a.manzanas.order_by("etiqueta")
        tel = TelefonoManzana.objects.create(manzana=x, numero="FICTICIO")
        trabajo = TrabajoTerritorial.objects.create(territorio=self.a, fecha=date(2026, 1, 1))
        trabajo.manzanas.add(y)
        op = {"accion": "intercambiar_etiquetas", "territorio": self.a.pk, "puntos": [x.pk, y.pk]}
        with patch("predicacion.edicion_limites.recalcular_limites", side_effect=ValidationError("Prueba")):
            self.enviar(op, estado=400)
        self.assertEqual(self.a.manzanas.get(pk=x.pk).etiqueta, "X")
        self.assertEqual(self.a.manzanas.get(pk=y.pk).etiqueta, "Y")
        self.enviar(op)
        tel.refresh_from_db()
        self.assertEqual((tel.manzana_id, tel.manzana.etiqueta, tel.manzana.contorno_id), (x.pk, "Y", x.contorno_id))
        marcado = trabajo.manzanas.get()
        self.assertEqual((marcado.pk, marcado.etiqueta, marcado.contorno_id), (y.pk, "X", y.contorno_id))

    def test_renumerar_orden_geografico_y_reservas(self):
        x, y = self.a.manzanas.order_by("etiqueta")
        Manzana.objects.create(territorio=self.a, etiqueta="a", activa=False)
        self.revision = self.client.get(self.url).json()["revision"]
        op = {"accion": "renumerar_manzanas", "territorio": self.a.pk, "formato": "letras"}
        trazo = {"accion": "dibujar", "territorio": self.a.pk, "letra": "Norte",
                 "trazo": [[1, 1], [2, 1], [2, 2], [1, 2]]}
        self.enviar(trazo, op)
        self.assertEqual(self.a.manzanas.get(pk=x.pk).etiqueta, "C")
        self.assertEqual(self.a.manzanas.get(pk=y.pk).etiqueta, "D")
        self.assertTrue(self.a.manzanas.filter(etiqueta="B", latitud__gt=1).exists())
        self.assertEqual(etiqueta_automatica(26, "letras"), "Z")
        self.assertEqual(etiqueta_automatica(27, "letras"), "AA")
        self.revision = self.client.get(self.url).json()["revision"]
        self.enviar({**op, "formato": "numeros"})
        self.assertEqual(self.a.manzanas.get(pk=x.pk).etiqueta, "2")
        self.assertEqual(self.a.manzanas.get(pk=y.pk).etiqueta, "3")
        self.assertTrue(self.a.manzanas.filter(etiqueta="a", activa=False).exists())

    def test_etiqueta_individual_en_fusion_y_reutilizacion(self):
        x, y = self.a.manzanas.order_by("etiqueta")
        renombrar = {"accion": "renombrar_manzana", "territorio": self.a.pk}
        self.enviar({"accion": "fusionar_manzanas", "ids": [self.clave("AX"), self.clave("AY")]},
                    {**renombrar, "puntos": [y.pk], "letra": "Patio"},
                    {**renombrar, "puntos": [x.pk], "letra": "Y"})
        x.refresh_from_db()
        y.refresh_from_db()
        self.assertEqual((x.etiqueta, y.etiqueta), ("Y", "Patio"))
        self.assertEqual(x.contorno_id, y.contorno_id)

    def test_traslado_y_renumeracion_en_el_mismo_lote(self):
        primero, segundo = self.a.manzanas.order_by("etiqueta")
        self.enviar({"accion": "renombrar_manzana", "territorio": self.a.pk,
                     "puntos": [primero.pk], "letra": "1"})
        self.revision = self.client.get(self.url).json()["revision"]
        self.enviar({"accion": "trasladar", "ids": [self.clave("AX")], "territorio": self.b.pk},
                    {"accion": "renumerar_manzanas", "territorio": self.a.pk, "formato": "numeros"})
        self.assertEqual(self.a.manzanas.get(pk=segundo.pk).etiqueta, "1")
        self.assertEqual(self.b.manzanas.get(pk=primero.pk).etiqueta, "1")

    def test_etiquetas_invalidas_y_ajenas(self):
        x = self.a.manzanas.get(etiqueta="X")
        ajena = self.b.manzanas.first()
        op = {"accion": "renombrar_manzana", "territorio": self.a.pk, "puntos": [x.pk], "letra": "Z"}
        for letra in ("y", "X", " ", "L"*51):
            self.enviar({**op, "letra": letra}, estado=400)
        self.enviar({**op, "puntos": [ajena.pk]}, estado=400)
        for puntos in ([x.pk], [x.pk, x.pk], [x.pk, ajena.pk]):
            self.enviar({"accion": "intercambiar_etiquetas", "territorio": self.a.pk, "puntos": puntos}, estado=400)
        self.assertEqual(self.client.get(self.url).json()["revision"], self.revision)
        self.assertFalse(LogEntry.objects.exists())

    def test_fusionar_conserva_identidad_y_telefonos(self):
        punto = self.a.manzanas.get(etiqueta="Y")
        tel = TelefonoManzana.objects.create(manzana=punto, numero="FICTICIO")
        self.enviar({"accion": "fusionar_manzanas", "ids": [self.clave("AX"), self.clave("AY")]})
        self.assertEqual(len(set(self.a.manzanas.values_list("contorno_id", flat=True))), 1)
        self.assertEqual(TelefonoManzana.objects.get(pk=tel.pk).manzana_id, punto.pk)
        self.assertEqual(len(self.client.get(self.url).json()["piezas"]), 3)

    def test_nuevo_desde_seleccion_y_traslado(self):
        self.enviar({"accion": "crear_territorio", "ids": [self.clave("AY")], "codigo": "T", "color": "#123456"},
                    {"accion": "trasladar", "ids": [self.clave("BX")], "territorio": -1})
        t = Territorio.objects.get(codigo="T")
        for territorio, l, r in [(self.a, 0, 1), (t, 1, 3), (self.b, 3, 4)]:
            territorio.refresh_from_db()
            self.assertTrue(shape(territorio.geometria).equals(shape(cuadro(l, r))))

    def test_absorcion_resuelve_letras_sin_borrar(self):
        op = {"accion": "fusionar_territorios", "territorio": self.b.pk, "ids": [self.clave("AX")]}
        self.assertTrue(self.enviar(op, confirmar=False)["avisos"])
        self.enviar(op)
        self.a.refresh_from_db()
        self.assertFalse(self.a.activo)
        self.assertEqual(set(self.b.manzanas.values_list("etiqueta", flat=True)), {"X", "Y", "X (A)", "Y (A)"})

    def test_bajas_conservan_trabajo_y_no_reaparecen(self):
        punto = self.a.manzanas.get(etiqueta="X")
        trabajo = TrabajoTerritorial.objects.create(territorio=self.a, fecha=date(2025, 1, 1))
        trabajo.manzanas.add(punto)
        self.enviar({"accion": "baja_manzana", "ids": [self.clave("AX")]},
                    {"accion": "baja_territorio", "territorio": self.b.pk})
        self.assertFalse(trabajo.manzanas.get().activa)
        self.assertEqual(len(self.client.get(self.url).json()["piezas"]), 1)
        self.a.refresh_from_db()
        self.assertTrue(shape(self.a.geometria).equals(shape(cuadro(1, 2))))
        mapa = self.client.get("/api/territorios/").json()["resultados"]
        self.assertEqual([m["etiqueta"] for t in mapa for m in t["manzanas"]], ["Y"])

    def test_rechaza_trazos_conflictos_y_territorios_vacios(self):
        for op in [
            {**self.dibujar, "trazo": [[0, 0], [1, 0], [1, 1]]},
            {**self.dibujar, "trazo": [[4, 0], [4, 1], [5, 0], [5, 1]]},
            {**self.dibujar, "codigo": "A"},
            {"accion": "dividir", "ids": [self.clave("AX")], "letra": "Z", "trazo": [[2, 0], [2, 1]]},
            {"accion": "fusionar_manzanas", "ids": [self.clave("AX"), self.clave("BX")]},
            {"accion": "trasladar", "territorio": self.b.pk, "ids": [self.clave("AX"), self.clave("AY")]},
            {"accion": "baja_territorio", "territorio": 0},
            {"accion": "dibujar", "trazo": []},
        ]:
            self.enviar(op, estado=400)
        self.assertEqual(self.client.get(self.url).json()["revision"], self.revision)

    def test_permiso_alta_y_rollback(self):
        with patch("predicacion.edicion_limites.recalcular_limites", side_effect=ValidationError("Error")):
            self.enviar(self.dibujar, estado=400)
        self.assertEqual(Territorio.objects.count(), 2)
        self.assertEqual(Manzana.objects.count(), 4)
        usuario = get_user_model().objects.create_user(username="sin_altas")
        usuario.user_permissions.add(*Permission.objects.filter(codename__in=[
            "view_territorio", "change_territorio", "view_manzana", "change_manzana"]))
        self.client.force_login(usuario)
        self.enviar(self.dibujar, estado=403)
        usuario.user_permissions.add(Permission.objects.get(codename="add_manzana"))
        self.enviar(self.dibujar, confirmar=False, estado=403)

    def test_cambiar_codigo_y_color_no_recalcula_ni_mueve_puntos(self):
        contornos = list(ContornoManzana.objects.values_list("limite_vial", flat=True))
        self.enviar({"accion": "editar_territorio", "territorio": self.a.pk,
                     "codigo": "Otra referencia", "color": "#333333"})
        self.a.refresh_from_db()
        self.assertEqual(self.a.codigo, "Otra referencia")
        self.assertEqual(self.a.geometria, cuadro(0, 2))
        self.assertEqual(contornos, list(ContornoManzana.objects.values_list("limite_vial", flat=True)))
        self.assertFalse(Manzana.objects.filter(longitud__isnull=False).exists())

    def test_avisa_hueco_sin_publicar(self):
        anillo = [[5, 0], [8, 0], [8, 3], [5, 3], [5, 0]]
        Territorio.objects.create(codigo="U", geometria={"type": "Polygon", "coordinates": [anillo]})
        self.revision = self.client.get(self.url).json()["revision"]
        # Rodear un espacio entre tres caras y cerrar el cuarto lado.
        pasos = [{**self.dibujar, "trazo": [[5, 3], [6, 3], [6, 4], [5, 4]]},
                 {"accion": "dibujar", "territorio": -1, "letra": "Y",
                  "trazo": [[7, 3], [8, 3], [8, 4], [7, 4]]},
                 {"accion": "dibujar", "territorio": -1, "letra": "Z",
                  "trazo": [[5, 4], [8, 4], [8, 5], [5, 5]]}]
        resultado = self.enviar(*pasos, confirmar=False)
        self.assertIn("sin cobertura", resultado["avisos"][0])
        self.assertFalse(Territorio.objects.filter(codigo="C").exists())
