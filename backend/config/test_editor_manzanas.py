from django.contrib.admin.models import LogEntry
from django.contrib.auth import get_user_model
from django.test import Client, TestCase
from shapely.geometry import Point, shape

from predicacion.models import ContornoManzana, Manzana, TelefonoManzana, Territorio, TrabajoTerritorial
from predicacion.traslado_manzanas import recalcular_limites


class EditorManzanasTests(TestCase):
    url = "/api/editores/manzanas/"

    def setUp(self):
        self.usuario = get_user_model().objects.create_superuser(username="cartografo_ficticio")
        self.origen = Territorio.objects.create(codigo="Origen", definido_por_manzanas=True)
        self.destino = Territorio.objects.create(codigo="Destino", definido_por_manzanas=True)
        self.crear_punto(self.origen, "1", -56.1040)
        self.movida = self.crear_punto(self.origen, "2", -56.1031)
        self.segundo_punto = Manzana.objects.create(
            territorio=self.origen, etiqueta="2 bis", contorno=self.movida.contorno
        )
        self.crear_punto(self.destino, "3", -56.1022)
        self.contacto = TelefonoManzana.objects.create(manzana=self.movida, numero="FICTICIO")
        self.trabajo = TrabajoTerritorial.objects.create(territorio=self.origen, fecha="2026-10-01")
        self.trabajo.manzanas.add(self.movida)
        recalcular_limites([self.origen.pk, self.destino.pk])
        self.datos = {"contorno": self.movida.contorno_id, "origen": self.origen.pk, "destino": self.destino.pk}

    def crear_punto(self, territorio, etiqueta, x):
        oeste, este = x, x + 0.0007
        sur, norte = -34.900, -34.899
        contorno = ContornoManzana.objects.create(
            codigo=etiqueta,
            geometria={"type": "Polygon", "coordinates": [[
                [oeste, sur], [este, sur], [este, norte], [oeste, norte], [oeste, sur],
            ]]},
        )
        return Manzana.objects.create(territorio=territorio, etiqueta=etiqueta, contorno=contorno)

    def guardar(self, datos=None, client=None):
        return (client or self.client).post(self.url, datos or self.datos, content_type="application/json")

    def test_traslado_recalcula_calles_conserva_contactos_y_audita(self):
        self.client.force_login(self.usuario)
        self.origen.refresh_from_db()
        self.assertTrue(shape(self.origen.geometria).covers(Point(-56.1032, -34.8995)))
        respuesta = self.guardar()
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertNotContains(respuesta, "FICTICIO")
        for punto in (self.movida, self.segundo_punto):
            punto.refresh_from_db()
            self.assertEqual(punto.territorio_id, self.destino.pk)
        self.origen.refresh_from_db()
        self.destino.refresh_from_db()
        self.assertFalse(shape(self.origen.geometria).covers(Point(-56.1032, -34.8995)))
        self.assertTrue(shape(self.destino.geometria).covers(Point(-56.1023, -34.8995)))
        self.assertEqual(self.contacto.manzana_id, self.movida.pk)
        self.assertTrue(self.trabajo.manzanas.filter(pk=self.movida.pk).exists())
        self.assertIn("Origen → Destino", LogEntry.objects.get().change_message)
        self.assertEqual(self.guardar().status_code, 409)

    def test_permisos_y_csrf(self):
        self.assertEqual(self.client.get(self.url).status_code, 403)
        self.client.force_login(get_user_model().objects.create_user(username="sin_permiso"))
        self.assertEqual(self.guardar().status_code, 403)
        cliente = Client(enforce_csrf_checks=True)
        cliente.force_login(self.usuario)
        self.assertEqual(self.guardar(client=cliente).status_code, 403)

    def test_colision_conserva_la_etiqueta_del_destino_y_distingue_la_trasladada(self):
        self.client.force_login(self.usuario)
        residente = Manzana.objects.get(territorio=self.destino)
        residente.etiqueta = self.movida.etiqueta
        residente.save(update_fields=["etiqueta"])
        respuesta = self.guardar()
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        residente.refresh_from_db()
        self.movida.refresh_from_db()
        self.assertEqual(self.movida.territorio_id, self.destino.pk)
        self.assertEqual(residente.etiqueta, "2")
        self.assertEqual(self.movida.etiqueta, "2 (Origen)")
        self.assertEqual(respuesta.json()["renombradas"], [{"anterior": "2", "nueva": "2 (Origen)"}])

    def test_traslado_con_ejes_disuelve_caras_y_conserva_el_limite_compartido(self):
        for codigo, oeste in [("1", -56.1040), ("2", -56.1031), ("3", -56.1022)]:
            este = oeste + 0.0009
            if codigo == "2":
                este = -56.1022
            ContornoManzana.objects.filter(codigo=codigo).update(limite_vial={
                "type": "Polygon", "coordinates": [[
                    [oeste, -34.900], [este, -34.900], [este, -34.899],
                    [oeste, -34.899], [oeste, -34.900],
                ]],
            })
        Territorio.objects.update(delimitado_por_ejes=True)
        self.client.force_login(self.usuario)
        respuesta = self.guardar()
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.origen.refresh_from_db()
        self.destino.refresh_from_db()
        g = shape(self.destino.geometria)
        self.assertEqual(g.geom_type, "Polygon")
        self.assertEqual(len(g.interiors), 0)
        self.assertTrue(g.covers(Point(-56.1022, -34.8995)))
        self.assertEqual(g.intersection(shape(self.origen.geometria)).area, 0)
