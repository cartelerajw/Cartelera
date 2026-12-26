from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from shapely.geometry import shape

from predicacion.models import ContornoManzana, Manzana, Territorio


def cuadro(x, derecha):
    return {"type": "Polygon", "coordinates": [[[x, 0], [derecha, 0],
            [derecha, 1], [x, 1], [x, 0]]]}


class EditorLimitesTests(TestCase):
    url = "/api/editores/limites/"

    def setUp(self):
        self.usuario = get_user_model().objects.create_superuser(username="editor_ficticio")
        self.client.force_login(self.usuario)
        self.a = Territorio.objects.create(codigo="A", geometria=cuadro(0, 1))
        self.b = Territorio.objects.create(codigo="B", geometria=cuadro(1, 2))
        self.revision = self.client.get(self.url).json()["revision"]
        self.paso = {"accion": "insertar", "punto": [1, .5], "destino": [1.2, .5]}

    def enviar(self, *pasos, confirmar=True, cliente=None):
        return (cliente or self.client).post(self.url, {
            "revision": self.revision, "pasos": pasos, "confirmar": confirmar,
        }, content_type="application/json")

    def test_previsualizar_guardar_desactualizado(self):
        preview = self.enviar(self.paso, confirmar=False)
        self.assertEqual(len(preview.json()["cambios"]), 2)
        self.assertFalse(LogEntry.objects.exists())
        self.a.refresh_from_db()
        self.assertEqual(self.a.geometria, cuadro(0, 1))
        mover = {"accion": "mover", "punto": [1.2, .5], "destino": [1.3, .5]}
        self.assertEqual(self.enviar(self.paso, mover).status_code, 200)
        self.a.refresh_from_db()
        self.b.refresh_from_db()
        a, b = shape(self.a.geometria), shape(self.b.geometria)
        self.assertTrue(a.touches(b))
        self.assertAlmostEqual(a.area, 1.15)
        self.assertTrue(a.union(b).equals(shape(cuadro(0, 2))))
        self.assertEqual(LogEntry.objects.count(), 2)
        self.assertEqual(self.enviar(self.paso).status_code, 409)
        self.revision = self.client.get(self.url).json()["revision"]
        self.assertEqual(self.enviar({"accion": "quitar", "punto": [1.3, .5]}).status_code, 200)
        self.a.refresh_from_db()
        self.assertEqual(self.a.geometria, cuadro(0, 1))

    def test_protege_contornos_y_rechaza_superposiciones(self):
        Territorio.objects.create(codigo="C", geometria=cuadro(2.1, 3))
        self.revision = self.client.get(self.url).json()["revision"]
        for punto in ([2.5, .5], [-1, -.5], [0, 0]):
            self.assertEqual(self.enviar({"accion": "mover", "punto": [2, 0],
                                          "destino": punto}).status_code, 400)
        self.assertFalse(LogEntry.objects.exists())

    def test_senala_solo_el_solapamiento_nuevo_y_conserva_el_mapa(self):
        vecino = Territorio.objects.create(codigo="C", geometria=cuadro(1.95, 3))
        self.revision = self.client.get(self.url).json()["revision"]
        paso = {"accion": "mover", "punto": [2, 0], "destino": [2.4, 0]}
        for confirmar in (False, True):
            respuesta = self.enviar(paso, confirmar=confirmar)
            self.assertEqual(respuesta.status_code, 400)
            datos = respuesta.json()
            self.assertIn("territorio B", datos["detail"])
            self.assertIn("territorio C", datos["detail"])
            self.assertEqual(datos["conflicto"]["piezas"], [f"t{self.b.pk}", f"t{vecino.pk}"])
            self.assertNotIn("recorte", datos["conflicto"])
            zona = shape(datos["conflicto"]["zona"])
            self.assertAlmostEqual(zona.area, .2)
            self.assertEqual(zona.bounds, (2, 0, 2.4, 1))
        self.assertEqual(self.client.get(self.url).json()["revision"], self.revision)
        self.assertFalse(LogEntry.objects.exists())

    def test_identifica_manzanas_del_mismo_territorio_al_dibujar(self):
        self.a.definido_por_manzanas = self.a.delimitado_por_ejes = True
        self.a.save()
        c = ContornoManzana.objects.create(codigo="ficticio", geometria=self.a.geometria,
                                           limite_vial=self.a.geometria)
        Manzana.objects.create(territorio=self.a, etiqueta="X", contorno=c)
        self.revision = self.client.get(self.url).json()["revision"]
        paso = {"accion": "dibujar", "territorio": self.a.pk, "letra": "Y",
                "trazo": [[-1, 0], [.5, 0], [.5, 1], [-1, 1]]}
        datos = self.enviar(paso, confirmar=False).json()
        self.assertIn("A · X", datos["detail"])
        self.assertIn("A · Y", datos["detail"])
        self.assertEqual(shape(datos["conflicto"]["zona"]).bounds, (0, 0, .5, 1))
        paso["trazo"] = datos["conflicto"]["recorte"]
        self.assertEqual(shape({"type":"Polygon", "coordinates":[paso["trazo"]]}).bounds, (-1, 0, 0, 1))
        self.assertEqual(self.enviar(paso, confirmar=False).status_code, 200)
        self.assertEqual(Manzana.objects.count(), 1)
        self.assertEqual(self.client.get(self.url).json()["revision"], self.revision)

    def test_no_sugiere_recortes_que_rompen_o_borran_el_dibujo(self):
        for trazo in (
            [[-.1, 0], [.8, 0], [.8, 1], [-.1, 1]],  # Quedaría solo una franja.
            [[-2, .2], [3, .2], [3, .8], [-2, .8]],  # Dos partes.
            [[-1, -1], [3, -1], [3, 2], [-1, 2]],  # Un hueco interior.
        ):
            with self.subTest(trazo=trazo):
                paso = {"accion":"dibujar", "codigo":"C", "color":"#012345", "letra":"X", "trazo":trazo}
                respuesta = self.enviar(paso, confirmar=False)
                self.assertEqual(respuesta.status_code, 400)
                self.assertNotIn("recorte", respuesta.json()["conflicto"])
        self.assertFalse(LogEntry.objects.exists())

    def test_varios_borrados_incluido_cierre_y_frontera_compartida(self):
        self.a.geometria["coordinates"][0] = [[0, 0], [.3, 0], [.6, 0], [1, 0],
                                               [1, .5], [1, 1], [0, 1], [0, 0]]
        self.a.save()
        self.b.geometria["coordinates"][0].insert(-1, [1, .5])
        self.b.save()
        self.revision = self.client.get(self.url).json()["revision"]
        pasos = [{"accion": "quitar", "punto": p} for p in ([0, 0], [.6, 0], [1, .5])]
        preview = self.enviar(*pasos, confirmar=False)
        self.assertEqual(preview.status_code, 200, preview.content)
        self.assertEqual(self.client.get(self.url).json()["revision"], self.revision)
        self.assertEqual(self.enviar(*pasos, {"accion": "quitar", "punto": [1, 1]}).status_code, 400)
        self.assertFalse(LogEntry.objects.exists())
        self.assertEqual(self.client.get(self.url).json()["revision"], self.revision)
        self.assertEqual(self.enviar(*pasos).status_code, 200)
        resultado = self.client.get(self.url).json()["piezas"]
        self.assertEqual(resultado, preview.json()["cambios"])
        self.assertEqual(resultado[0]["geometria"]["coordinates"][0],
                         [[.3, 0], [1, 0], [1, 1], [0, 1], [.3, 0]])
        self.assertEqual(resultado[1]["geometria"], cuadro(1, 2))
        self.assertEqual(LogEntry.objects.count(), 2)

    def test_manzanas_comparten_vertice_y_se_conserva_catastro(self):
        for i, t in enumerate([self.a, self.b]):
            t.definido_por_manzanas = t.delimitado_por_ejes = True
            t.save()
            c = ContornoManzana.objects.create(codigo=t.codigo, geometria=t.geometria,
                                               limite_vial=t.geometria)
            Manzana.objects.create(territorio=t, etiqueta="X", contorno=c)
        self.revision = self.client.get(self.url).json()["revision"]
        respuesta = self.enviar(self.paso)
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        for i, t in enumerate([self.a, self.b]):
            t.refresh_from_db()
            c = t.manzanas.get().contorno
            self.assertEqual(c.geometria, cuadro(i, i+1))
            self.assertIn([1.2, .5], c.limite_vial["coordinates"][0])
            self.assertTrue(shape(t.geometria).equals(shape(c.limite_vial)))

    def test_cierra_hueco_solo_donde_se_eligen_los_extremos(self):
        self.b.geometria = cuadro(1.1, 2)
        self.b.save()
        self.revision = self.client.get(self.url).json()["revision"]
        pasos = [{"accion": "mover", "punto": [1, y], "destino": [1.1, y]} for y in [0, 1]]
        self.assertEqual(self.enviar(*pasos).status_code, 200)
        self.a.refresh_from_db()
        self.assertTrue(shape(self.a.geometria).touches(shape(self.b.geometria)))

    def test_permisos_csrf(self):
        self.assertEqual(Client().get(self.url).status_code, 403)
        cliente = Client(enforce_csrf_checks=True)
        cliente.force_login(self.usuario)
        self.assertEqual(self.enviar(self.paso, cliente=cliente).status_code, 403)
        self.client.force_login(get_user_model().objects.create_user(username="lector"))
        self.assertEqual(self.enviar(self.paso).status_code, 403)

    def test_distintas_divisiones_no_abren_una_grieta(self):
        self.b.geometria["coordinates"][0].insert(-1, [1, .75])
        self.b.save()
        self.revision = self.client.get(self.url).json()["revision"]
        respuesta = self.enviar({"accion": "insertar", "punto": [1, .5], "destino": [.8, .5]})
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.a.refresh_from_db()
        self.b.refresh_from_db()
        a, b = shape(self.a.geometria), shape(self.b.geometria)
        self.assertTrue(a.touches(b))
        self.assertTrue(a.union(b).equals(shape(cuadro(0, 2))))

    def test_no_quita_un_cruce_ni_sobrescribe_un_limite_derivado(self):
        Territorio.objects.create(codigo="C", geometria={"type":"Polygon", "coordinates":[
            [[0, 1], [2, 1], [2, 2], [0, 2], [0, 1]],
        ]})
        self.revision = self.client.get(self.url).json()["revision"]
        self.assertEqual(self.enviar({"accion":"quitar", "punto":[1,1]}).status_code, 400)
        self.a.definido_por_manzanas = True
        self.a.save()
        self.revision = self.client.get(self.url).json()["revision"]
        self.assertEqual(self.enviar(self.paso).status_code, 400)
        self.assertFalse(LogEntry.objects.exists())
