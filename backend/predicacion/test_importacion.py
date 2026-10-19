import json
from pathlib import Path
from tempfile import TemporaryDirectory
from io import StringIO
from django.core.management import call_command
from django.core.management.base import CommandError
from django.test import TestCase
from .models import Manzana, Territorio


class ImportacionTerritoriosTests(TestCase):
    def document(self):
        return {
            "type": "FeatureCollection",
            "features": [
                {
                    "type": "Feature",
                    "properties": {"name": "Aislado"},
                    "geometry": {
                        "type": "Polygon",
                        "coordinates": [
                            [[-56, -34], [-55, -34], [-55, -33], [-56, -34]]
                        ],
                    },
                }
            ],
        }

    def test_comprobar_no_escribe_y_aplicar_es_repetible(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "artificial.json"
            path.write_text(json.dumps(self.document()), encoding="utf-8")
            call_command("importar_territorios", str(path), stdout=StringIO())
            self.assertEqual(Territorio.objects.count(), 0)
            call_command(
                "importar_territorios", str(path), aplicar=True, stdout=StringIO()
            )
            obj = Territorio.objects.get()
            obj.enlace_casa = "https://example.com/privado"
            obj.save()
            call_command(
                "importar_territorios", str(path), aplicar=True, stdout=StringIO()
            )
            self.assertEqual(Territorio.objects.count(), 1)
            self.assertEqual(
                Territorio.objects.get().enlace_casa, "https://example.com/privado"
            )

    def test_duplicados_invalidos_no_importan_parcialmente(self):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "artificial.json"
            doc = self.document()
            doc["features"] *= 2
            path.write_text(json.dumps(doc), encoding="utf-8")
            with self.assertRaises(CommandError):
                call_command(
                    "importar_territorios", str(path), aplicar=True, stdout=StringIO()
                )
            self.assertEqual(Territorio.objects.count(), 0)


class ImportacionManzanasTests(TestCase):
    def ejecutar(self, rows, aplicar=True):
        with TemporaryDirectory() as directory:
            path = Path(directory) / "manzanas.json"
            path.write_text(json.dumps(rows), encoding="utf-8")
            call_command("importar_manzanas", str(path), aplicar=aplicar, stdout=StringIO())

    def fila(self):
        return {"territorio": "T", "etiqueta": "A", "longitud": -56.1, "latitud": -34.8}

    def test_simular_y_repetir_sin_duplicar(self):
        Territorio.objects.create(codigo="T")
        self.ejecutar([self.fila()], aplicar=False)
        self.assertFalse(Manzana.objects.exists())
        self.ejecutar([self.fila()])
        self.ejecutar([self.fila()])
        self.assertEqual(Manzana.objects.count(), 1)

    def test_conflicto_no_sobrescribe_ni_importa_parcialmente(self):
        territory = Territorio.objects.create(codigo="T")
        Manzana.objects.create(territorio=territory, etiqueta="A", longitud=-55, latitud=-34)
        with self.assertRaises(CommandError):
            self.ejecutar([{**self.fila(), "etiqueta": "B"}, self.fila()])
        self.assertEqual(Manzana.objects.count(), 1)
        self.assertEqual(Manzana.objects.get().longitud, -55)

    def test_duplicados_territorio_ausente_y_coordenadas_invalidas(self):
        Territorio.objects.create(codigo="T")
        for rows in ([self.fila(), self.fila()], [{**self.fila(), "territorio": "X"}], [{**self.fila(), "latitud": 91}], [{**self.fila(), "longitud": True}]):
            with self.subTest(rows=rows), self.assertRaises(CommandError):
                self.ejecutar(rows)
            self.assertFalse(Manzana.objects.exists())

