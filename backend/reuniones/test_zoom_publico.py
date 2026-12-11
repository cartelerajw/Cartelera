from datetime import date, time
from django.test import TestCase
from .models import Reunion
from .zoom import zoom_publico


class ZoomPublicoTests(TestCase):
    enlace = "https://us02web.zoom.us/j/11122233344?pwd=TOKEN_FICTICIO"

    def test_solo_proyecta_datos_zoom_no_texto_privado(self):
        result = zoom_publico(f"ID de reunión: 11122233344 Contraseña: CLAVE_FICTICIA {self.enlace} NOTA_PRIVADA_NO_PUBLICAR")
        self.assertEqual(result["id_reunion"], "11122233344")
        self.assertEqual(result["contrasena"], "CLAVE_FICTICIA")
        self.assertNotIn("NOTA_PRIVADA", str(result))

    def test_no_admite_hosts_similares_ni_codigos_inyectados(self):
        for url in ["https://zoom.us.example.invalid/j/11122233344", "https://example.invalid/j/11122233344", "http://zoom.us/j/11122233344", "https://user@zoom.us/j/11122233344", "javascript:alert(1)"]:
            self.assertIsNone(zoom_publico(url))

    def test_descarta_parametros_ajenos(self):
        self.assertEqual(zoom_publico(self.enlace + "&email=privado@example.invalid")["enlace"], self.enlace)

    def test_no_extrae_contrasenas_de_otras_lineas(self):
        self.assertEqual(zoom_publico("Nota privada. Contraseña: NO_PUBLICAR\n" + self.enlace)["contrasena"], "")

    def test_publica_zoom_solo_para_publica_y_no_filtra_el_campo_crudo(self):
        for tipo in ["publica", "entre_semana"]:
            reunion = Reunion.objects.create(fecha=date(2026, 11, 22), hora=time(10), tipo=tipo,
                titulo="PROGRAMA FICTICIO", estado="publicado", acceso_virtual=self.enlace+" NOTA_PRIVADA_NO_PUBLICAR")
            response = self.client.get(f"/api/reuniones/?tipo={tipo}&desde=2026-11-22&hasta=2026-11-22")
            self.assertEqual(response.status_code, 200)
            row = response.json()["resultados"][0]
            self.assertNotIn("acceso_virtual", row)
            self.assertNotIn("NOTA_PRIVADA", str(row))
            self.assertEqual(bool(row["zoom_publico"]), tipo == "publica")
            reunion.delete()
