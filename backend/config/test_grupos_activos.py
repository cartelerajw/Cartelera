from django.contrib.auth import get_user_model
from django.test import TestCase

from congregacion.models import Grupo, Integrante, Persona


class GruposActivosTests(TestCase):
    @classmethod
    def setUpTestData(cls):
        cls.usuario = get_user_model().objects.create_user("ficha_grupo_ficticia")
        cls.miembro = Persona.objects.create(nombre="Integrante vigente", usuario=cls.usuario)
        cls.inactiva = Persona.objects.create(nombre="Ficha inactiva", activo=False)
        cls.anterior = Persona.objects.create(nombre="Integrante anterior")
        cls.grupo = Grupo.objects.create(
            nombre="Grupo de prueba", superintendente=cls.inactiva, auxiliar=cls.miembro,
        )
        Integrante.objects.create(grupo=cls.grupo, persona=cls.miembro)
        Integrante.objects.create(grupo=cls.grupo, persona=cls.inactiva)
        Integrante.objects.create(grupo=cls.grupo, persona=cls.anterior, activo=False)

    def grupos(self, ruta="/api/grupos/", clave="resultados"):
        respuesta = self.client.get(ruta)
        self.assertEqual(respuesta.status_code, 200)
        self.assertNotContains(respuesta, self.inactiva.nombre)
        self.assertNotContains(respuesta, self.anterior.nombre)
        grupos = respuesta.json()[clave]
        self.assertEqual(len(grupos), 1)
        self.assertEqual(grupos[0]["integrantes"], [self.miembro.nombre])
        return grupos[0]

    def test_grupo_publico_filtra_ficha_y_pertenencia_sin_borrar_vinculos(self):
        grupo = self.grupos()
        self.assertIsNone(grupo["superintendente"])
        self.assertEqual(grupo["auxiliar"], self.miembro.nombre)
        self.grupo.refresh_from_db()
        self.assertEqual(self.grupo.superintendente_id, self.inactiva.pk)
        self.assertTrue(Integrante.objects.get(grupo=self.grupo, persona=self.inactiva).activo)
        self.assertFalse(Integrante.objects.get(grupo=self.grupo, persona=self.anterior).activo)

    def test_mi_ficha_tambien_oculta_integrantes_y_auxiliar_inactivos(self):
        Grupo.objects.filter(pk=self.grupo.pk).update(
            superintendente=self.miembro, auxiliar=self.inactiva,
        )
        self.client.force_login(self.usuario)
        grupo = self.grupos("/api/mi-ficha/", "grupos")
        self.assertEqual(grupo["superintendente"], self.miembro.nombre)
        self.assertIsNone(grupo["auxiliar"])

    def test_reactivar_ficha_recupera_la_pertenencia_y_el_cargo_vigentes(self):
        Persona.objects.filter(pk=self.inactiva.pk).update(activo=True)
        grupo = self.client.get("/api/grupos/").json()["resultados"][0]
        self.assertCountEqual(grupo["integrantes"], [self.miembro.nombre, self.inactiva.nombre])
        self.assertEqual(grupo["superintendente"], self.inactiva.nombre)
