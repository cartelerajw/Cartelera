from copy import deepcopy
from django.test import TestCase
from django.contrib.auth.models import User
from rest_framework.test import APIClient
from reuniones.models import Reunion


class RevisionPublicacionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.user = User.objects.create_user(username='FICTICIO', is_staff=True, is_superuser=True)
        self.client.force_authenticate(self.user)
        self.data = dict(fecha='2026-12-04', hora='19:30', tipo='entre_semana', titulo='FICTICIO', notas='', usa_imagenes=False, partes=[dict(seccion='Apertura', titulo='Actividad FICTICIA', texto='', tipo_actividad='otra', duracion_minutos=None, asignaciones=[dict(rol='Participante', persona=None, requerido=None)])], apoyos=[])

    def test_revision_es_solo_lectura_y_sin_clasificar_no_bloquea(self):
        original = deepcopy(self.data)
        response = self.client.post('/api/editores/reuniones/previsualizar/', self.data, format='json')
        self.assertEqual(response.status_code, 200)
        revision = response.json()['revision_publicacion']
        self.assertEqual(revision['bloqueos'], [])
        self.assertEqual(len(revision['avisos']), 1)
        self.assertEqual(Reunion.objects.count(), 0)
        self.assertEqual(self.data, original)

    def test_opcional_vacio_y_duracion_pendiente_no_bloquean(self):
        self.data['partes'][0]['asignaciones'][0]['requerido'] = False
        r = self.client.post('/api/editores/reuniones/previsualizar/', self.data, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['revision_publicacion']['bloqueos'], [])
        self.assertTrue(r.json()['revision_publicacion']['avisos'])

    def test_puesto_necesario_vacio_se_rechaza_tambien_al_publicar(self):
        self.data['partes'][0]['asignaciones'][0]['requerido'] = True
        r = self.client.post('/api/editores/reuniones/previsualizar/', self.data, format='json')
        bloqueo = r.json()['revision_publicacion']['bloqueos'][0]
        self.assertIn('sin participante', bloqueo['mensaje'])
        self.assertEqual(bloqueo['actividad'], 0)
        self.assertEqual(bloqueo['puesto'], 0)
        r = self.client.post('/api/editores/reuniones/', {**self.data, 'accion': 'publicar'}, format='json')
        self.assertEqual(r.status_code, 400)
        self.assertFalse(Reunion.objects.exists())

    def test_revision_ubica_todas_las_actividades_sin_tema_ni_texto(self):
        parte = self.data['partes'][0]
        self.data['partes'].extend([
            {**parte, 'titulo': ' ', 'texto': '', 'seccion': 'Tesoros'},
            {**parte, 'titulo': '', 'texto': 'Referencia FICTICIA'},
            {**parte, 'titulo': '', 'texto': '', 'seccion': ''},
        ])
        r = self.client.post('/api/editores/reuniones/previsualizar/', self.data, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['revision_publicacion']['bloqueos'], [
            {'mensaje': 'Completa el tema o texto de la actividad 2 (Tesoros).', 'actividad': 1},
            {'mensaje': 'Completa el tema o texto de la actividad 4.', 'actividad': 3},
        ])
        self.assertFalse(Reunion.objects.exists())
        r = self.client.post('/api/editores/reuniones/', {**self.data, 'accion': 'publicar'}, format='json')
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.json()['non_field_errors'], ['Completa el tema o texto de la actividad 2 (Tesoros).'])
        self.assertFalse(Reunion.objects.exists())

    def test_revision_sin_actividades_mantiene_bloqueo_general(self):
        self.data['partes'] = []
        r = self.client.post('/api/editores/reuniones/previsualizar/', self.data, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['revision_publicacion']['bloqueos'], [
            {'mensaje': 'Agrega al menos una actividad antes de publicar.'},
        ])

    def test_revision_rechaza_anonimos(self):
        self.client.force_authenticate(None)
        self.assertEqual(self.client.post('/api/editores/reuniones/previsualizar/', self.data, format='json').status_code, 403)

    def test_predicacion_revision_conductor_sin_escribir(self):
        from predicacion.models import Territorio, Salida
        from config.editor_predicacion import documento
        t = Territorio.objects.create(codigo='FICTICIO')
        payload = dict(desde='2026-12-03', hasta='2026-12-09', accion='previsualizar', eliminar=[], filas=[dict(fecha='2026-12-04', hora='10:00', modalidad='telefonica', conductor=None, auxiliar=None, lugar=None, territorios=[t.pk], notas='', estado='borrador')])
        r = self.client.post('/api/editores/predicacion/', payload, format='json')
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()['revision_publicacion']['bloqueos'][0]['salida'], 0)
        self.assertNotIn('ErrorDetail', str(r.json()))
        self.assertFalse(Salida.objects.exists())
