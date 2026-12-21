from django.test import SimpleTestCase
from shapely import union_all
from shapely.geometry import Point, box

from .geometria_manzanas import rellenar_calles


class RellenoCallesTests(SimpleTestCase):
    def test_pinta_la_calle_interna_hasta_los_extremos(self):
        oeste, este = box(0, 0, 80, 100), box(100, 0, 180, 100)
        resultado = rellenar_calles({"A": union_all([oeste, este])}, [oeste, este])["A"]
        self.assertTrue(resultado.equals(box(0, 0, 180, 100)))

    def test_respeta_una_manzana_de_otro_territorio(self):
        oeste, este = box(0, 0, 80, 100), box(110, 0, 190, 100)
        tercero = box(85, 0, 105, 100)
        resultado = rellenar_calles({"A": union_all([oeste, este])}, [oeste, este, tercero])["A"]
        self.assertFalse(resultado.covers(Point(95, 50)))
        self.assertEqual(resultado.intersection(tercero).area, 0)

    def test_cierra_el_cruce_interior_entre_cuatro_manzanas(self):
        manzanas = [box(x, y, x + 80, y + 80) for x in (0, 120) for y in (0, 120)]
        resultado = rellenar_calles({"A": union_all(manzanas)}, manzanas)["A"]
        self.assertTrue(resultado.equals(box(0, 0, 200, 200)))
