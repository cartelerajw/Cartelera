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

    def enviar(self, *pasos, confirmar=True, cliente=None, ajustar=False):
        return (cliente or self.client).post(self.url, {
            "revision": self.revision, "pasos": pasos, "confirmar": confirmar, "ajustar_bordes": ajustar,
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

    def test_alinea_franja_milimetrica_solo_al_revisar_y_confirmar_con_iman(self):
        self.b.geometria = cuadro(1.01, 2)
        self.b.save()
        self.revision = self.client.get(self.url).json()["revision"]
        pasos = [{"accion":"mover", "punto":[1, y], "destino":[1.01000004, y]} for y in (0, 1)]
        self.assertEqual(self.enviar(*pasos, confirmar=False).status_code, 400)
        vista = self.enviar(*pasos, confirmar=False, ajustar=True)
        self.assertEqual(vista.status_code, 200, vista.content)
        self.assertIn("10 cm", vista.json()["avisos"][0])
        self.assertEqual(self.client.get(self.url).json()["revision"], self.revision)
        self.assertFalse(LogEntry.objects.exists())
        self.assertEqual(self.enviar(*pasos, ajustar=True).status_code, 200)
        self.a.refresh_from_db()
        self.b.refresh_from_db()
        self.assertEqual(self.b.geometria, cuadro(1.01, 2))
        self.assertEqual(self.a.geometria, vista.json()["cambios"][0]["geometria"])
        self.assertTrue(shape(self.a.geometria).touches(shape(self.b.geometria)))

    def test_destino_sobre_el_lado_sin_esquina_elimina_la_franja_real(self):
        self.b.geometria = cuadro(1.01, 2)
        self.b.save()
        self.revision = self.client.get(self.url).json()["revision"]
        paso = {"accion":"insertar", "punto":[1, .5], "destino":[1.01000004, .5]}
        respuesta = self.enviar(paso, ajustar=True, confirmar=False)
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertIn("Se alineó el borde", respuesta.json()["avisos"][0])
        forma = shape(respuesta.json()["cambios"][0]["geometria"])
        self.assertTrue(forma.touches(shape(self.b.geometria)))
        self.assertEqual(forma.bounds[2], 1.01)
        self.assertEqual(self.enviar(paso, ajustar=True).status_code, 200)
        self.a.refresh_from_db()
        self.assertTrue(forma.equals(shape(self.a.geometria)))

    def test_manzanas_a_y_c_corrigen_el_borde_al_quitar_el_punto_numero_60(self):
        self.b.delete()
        self.a.definido_por_manzanas = self.a.delimitado_por_ejes = True
        self.a.save()
        contornos = []
        for letra, superficie, x in (("A", cuadro(0, 1), .999999), ("C", cuadro(1, 2), .99999996)):
            superficie["coordinates"][0].insert(2 if letra == "A" else 4, [x, .5])
            c = ContornoManzana.objects.create(codigo=letra, geometria=superficie, limite_vial=superficie)
            Manzana.objects.create(territorio=self.a, etiqueta=letra, contorno=c)
            contornos.append(c)
        self.revision = self.client.get(self.url).json()["revision"]
        pasos = [{"accion":"mover", "punto":[-i/1000, 0], "destino":[-(i+1)/1000, 0]} for i in range(59)]
        pasos.append({"accion":"quitar", "punto":[.999999, .5]})
        self.assertEqual(self.enviar(*pasos, confirmar=False).status_code, 400)
        vista = self.enviar(*pasos, ajustar=True, confirmar=False)
        self.assertEqual(vista.status_code, 200, vista.content)
        self.assertIn("A · C", vista.json()["avisos"][0])
        self.assertFalse(LogEntry.objects.exists())
        self.assertEqual(self.enviar(*pasos, ajustar=True).status_code, 200)
        a, c = contornos
        a.refresh_from_db()
        c.refresh_from_db()
        self.assertEqual(c.limite_vial, c.geometria)
        self.assertIn([-.059, 0], a.limite_vial["coordinates"][0])
        self.assertIn([.99999996, .5], a.limite_vial["coordinates"][0])
        self.assertTrue(shape(a.limite_vial).touches(shape(c.limite_vial)))

    def test_solape_profundo_aunque_sea_angosto_no_se_recorta(self):
        self.b.geometria = cuadro(1.01, 2)
        self.b.save()
        self.revision = self.client.get(self.url).json()["revision"]
        for distancia in (0.000002, 0.001):
            paso = {"accion":"insertar", "punto":[1, .5], "destino":[1.01+distancia, .5]}
            datos = self.enviar(paso, ajustar=True)
            self.assertEqual(datos.status_code, 400)
            self.assertIn("conflicto", datos.json())
        self.assertFalse(LogEntry.objects.exists())

    def test_reserva_para_corregir_puntos_despues_de_60(self):
        pasos = [{"accion":"mover", "punto":[-i/1000, 0], "destino":[-(i+1)/1000, 0]} for i in range(81)]
        self.assertEqual(self.enviar(*pasos[:80], confirmar=False).status_code, 200)
        self.assertEqual(self.enviar(*pasos).status_code, 400)
        cambio = {"accion":"editar_territorio", "territorio":self.a.pk, "codigo":"Z", "color":"#123456"}
        self.assertEqual(self.enviar(*pasos[:60], cambio).status_code, 400)
        self.assertFalse(LogEntry.objects.exists())
        self.assertEqual(self.enviar(*pasos[:61]).status_code, 200)

    def test_simplifica_curva_densa_en_un_paso_y_conserva_las_esquinas(self):
        from math import pi, sin
        from shapely.affinity import scale

        aro = self.a.geometria["coordinates"][0]
        aro[1:1] = [[i / 400, -.0001 * sin(pi*i/400)] for i in range(1, 400)]
        self.a.save()
        self.revision = self.client.get(self.url).json()["revision"]
        paso = {"accion":"simplificar", "objetivo":f"p{self.a.pk}"}
        previa = self.enviar(paso, confirmar=False)
        self.assertEqual(previa.status_code, 200, previa.content)
        self.assertEqual(self.client.get(self.url).json()["revision"], self.revision)
        self.assertFalse(LogEntry.objects.exists())
        reducido = previa.json()["cambios"][0]["geometria"]
        self.assertLess(len(reducido["coordinates"][0]), 40)
        self.assertGreater(len(reducido["coordinates"][0]), 5)
        for punto in cuadro(0, 1)["coordinates"][0]:
            self.assertIn(punto, reducido["coordinates"][0])
        original, final = [scale(shape(g), 111320, 111320, origin=(0, 0)) for g in (self.a.geometria, reducido)]
        self.assertLessEqual(original.boundary.hausdorff_distance(final.boundary), .25)
        self.assertEqual(self.enviar(paso).status_code, 200)
        self.a.refresh_from_db()
        self.assertEqual(self.a.geometria, reducido)
        self.assertEqual(LogEntry.objects.count(), 1)

    def test_lote_de_perimetros_simplifica_frontera_comun_y_rechaza_selecciones_invalidas(self):
        self.a.geometria["coordinates"][0].insert(2, [1, .5])
        self.b.geometria["coordinates"][0].insert(4, [1, .5])
        self.a.save()
        self.b.save()
        self.revision = self.client.get(self.url).json()["revision"]
        a, b = f"p{self.a.pk}", f"p{self.b.pk}"
        paso = {"accion": "simplificar_varias", "objetivos": [a, b]}
        for ids in ([], [a, a], [a, "p999999"], [a, "m1"]):
            self.assertEqual(self.enviar({**paso, "objetivos": ids}).status_code, 400)
        previa = self.enviar(paso, confirmar=False)
        self.assertEqual(previa.status_code, 200, previa.content)
        self.assertEqual(len(previa.json()["cambios"]), 2)
        self.assertFalse(LogEntry.objects.exists())
        self.assertEqual(self.enviar(paso).status_code, 200)
        self.a.refresh_from_db()
        self.b.refresh_from_db()
        self.assertEqual(self.a.geometria, cuadro(0, 1))
        self.assertEqual(self.b.geometria, cuadro(1, 2))
        self.assertEqual(self.enviar(paso).status_code, 409)
        self.assertEqual(LogEntry.objects.count(), 2)

    def test_simplifica_ambos_lados_del_borde_y_respeta_el_interior_del_territorio(self):
        self.b.delete()
        self.a.definido_por_manzanas = self.a.delimitado_por_ejes = True
        self.a.save()
        contornos = []
        borde = [[1, i/100] for i in range(1, 100)]
        for i, letra in enumerate("AC"):
            geo = cuadro(i, i+1)
            posicion = 2 if not i else 4
            geo["coordinates"][0][posicion:posicion] = borde if not i else borde[::-1]
            c = ContornoManzana.objects.create(codigo=letra, geometria=geo, limite_vial=geo)
            Manzana.objects.create(territorio=self.a, etiqueta=letra, contorno=c)
            contornos.append(c)
        self.revision = self.client.get(self.url).json()["revision"]
        self.assertEqual(self.enviar({"accion":"simplificar", "objetivo":f"p{self.a.pk}"}).status_code, 400)
        lote = {"accion": "simplificar_varias", "objetivos": [f"m{c.pk}" for c in contornos]}
        self.assertEqual(len(self.enviar(lote, confirmar=False).json()["cambios"]), 2)
        self.assertFalse(LogEntry.objects.exists())
        paso = {"accion":"simplificar", "objetivo":f"m{contornos[0].pk}"}
        resp = self.enviar(paso)
        self.assertEqual(resp.status_code, 200, resp.content)
        for i, c in enumerate(contornos):
            c.refresh_from_db()
            self.assertEqual(c.limite_vial, cuadro(i, i+1))
            self.assertEqual(len(c.geometria["coordinates"][0]), 104)
        self.assertEqual(Manzana.objects.count(), 2)

    def test_simplificar_conserva_vecinos_protegidos_y_contactos_en_mitad_de_lado(self):
        self.b.definido_por_manzanas = True
        self.b.save()
        self.a.geometria["coordinates"][0][2:2] = [[1, .25], [1, .75]]
        self.a.geometria["coordinates"][0].insert(1, [.5, 0])
        self.a.save()
        self.revision = self.client.get(self.url).json()["revision"]
        for objetivo in (f"p{self.b.pk}", "p99999", "t1"):
            self.assertEqual(self.enviar({"accion":"simplificar", "objetivo":objetivo}).status_code, 400)
        paso = {"accion":"simplificar", "objetivo":f"p{self.a.pk}"}
        self.assertEqual(self.enviar(paso).status_code, 200)
        self.a.refresh_from_db()
        self.assertIn([1, .25], self.a.geometria["coordinates"][0])
        self.assertIn([1, .75], self.a.geometria["coordinates"][0])
        self.assertNotIn([.5, 0], self.a.geometria["coordinates"][0])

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
