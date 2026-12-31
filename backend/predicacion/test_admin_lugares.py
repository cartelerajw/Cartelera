from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import TestCase

from .models import Lugar


class PermisosLugaresAdminTests(TestCase):
    url = "/admin/predicacion/lugar/"

    def setUp(self):
        self.usuario = get_user_model().objects.create_user("admin_lugares", is_staff=True)
        self.client.force_login(self.usuario)
        self.salida = Lugar.objects.create(nombre="Punto salida", uso=Lugar.Uso.PREDICACION)
        self.turno = Lugar.objects.create(nombre="Punto turno", uso=Lugar.Uso.EXHIBIDORES)
        self.ambos = Lugar.objects.create(nombre="Punto compartido", uso=Lugar.Uso.AMBOS)
        self.pendiente = Lugar.objects.create(nombre="Punto sin uso", uso=Lugar.Uso.PENDIENTE)

    def permitir(self, *codigos):
        self.usuario.user_permissions.add(*Permission.objects.filter(
            content_type__app_label="predicacion", codename__in=codigos
        ))

    def autocompletar(self, modelo):
        respuesta = self.client.get("/admin/autocomplete/", {
            "app_label": "predicacion", "model_name": modelo, "field_name": "lugar",
        })
        self.assertEqual(respuesta.status_code, 200)
        return {fila["text"] for fila in respuesta.json()["results"]}

    def test_listado_formulario_y_edicion_limitados_a_la_actividad(self):
        self.permitir("view_lugar_predicacion", "change_lugar_predicacion", "add_lugar_predicacion")
        listado = self.client.get(self.url)
        self.assertContains(listado, self.salida.nombre)
        self.assertContains(listado, self.ambos.nombre)
        self.assertNotContains(listado, self.turno.nombre)
        self.assertNotContains(listado, self.pendiente.nombre)
        self.assertEqual(self.client.get(f"{self.url}{self.turno.pk}/change/").status_code, 302)

        alta = self.client.get(self.url + "add/").context["adminform"].form
        self.assertEqual(alta["uso"].value(), "predicacion")
        self.assertEqual([v for v, _ in alta.fields["uso"].choices if v], ["predicacion"])
        datos = {"nombre": "Punto nuevo", "uso": "exhibidores", "activo": "on"}
        self.assertEqual(self.client.post(self.url + "add/", datos).status_code, 200)
        self.assertFalse(Lugar.objects.filter(nombre="Punto nuevo").exists())
        datos["uso"] = "predicacion"
        self.assertEqual(self.client.post(self.url + "add/", datos).status_code, 302)

        url = f"{self.url}{self.salida.pk}/change/"
        datos["version_admin"] = self.client.get(url).context["adminform"].form["version_admin"].value()
        datos.update(nombre="Otro nombre", uso="ambos")
        self.assertEqual(self.client.post(url, datos).status_code, 200)
        self.salida.refresh_from_db()
        self.assertEqual(self.salida.uso, "predicacion")
        datos["uso"] = "predicacion"
        self.assertEqual(self.client.post(url, datos).status_code, 302)
        self.salida.refresh_from_db()
        self.assertEqual(self.salida.nombre, "Otro nombre")
        self.assertEqual(self.client.post(f"{self.url}{self.ambos.pk}/change/", datos).status_code, 403)

    def test_revalida_el_uso_original_al_guardar_un_formulario_abierto(self):
        self.permitir("view_lugar", "change_lugar_exhibidores")
        url = f"{self.url}{self.turno.pk}/change/"
        version = self.client.get(url).context["adminform"].form["version_admin"].value()
        Lugar.objects.filter(pk=self.turno.pk).update(uso="ambos")
        r = self.client.post(url, {"nombre": "Cambio tardío", "uso": "exhibidores", "version_admin": version})
        self.assertEqual(r.status_code, 403)
        self.turno.refresh_from_db()
        self.assertEqual((self.turno.nombre, self.turno.uso), ("Punto turno", "ambos"))

    def test_borrado_individual_requiere_privacidad_y_no_habilita_borrado_masivo(self):
        self.permitir("view_lugar", "delete_lugar_predicacion")
        url = f"{self.url}{self.salida.pk}/delete/"
        self.assertEqual(self.client.post(url, {"post": "yes"}).status_code, 403)
        self.permitir("consultar_informacion_privada")
        self.assertNotContains(self.client.get(self.url), "delete_selected")
        self.client.post(self.url, {
            "action": "delete_selected", "post": "yes", "_selected_action": [self.salida.pk, self.ambos.pk],
        })
        self.assertEqual(Lugar.objects.count(), 4)
        self.assertEqual(self.client.post(f"{self.url}{self.ambos.pk}/delete/", {"post": "yes"}).status_code, 403)
        self.assertEqual(self.client.post(url, {"post": "yes"}).status_code, 302)
        self.assertFalse(Lugar.objects.filter(pk=self.salida.pk).exists())

    def test_programas_autocompletado_y_filtro_segun_actividad(self):
        self.permitir("view_lugar_exhibidores", "view_salida", "add_salida",
                      "view_turnoexhibidor", "add_turnoexhibidor")
        self.assertEqual(self.autocompletar("salida"), set())
        self.assertEqual(self.autocompletar("turnoexhibidor"), {self.turno.nombre, self.ambos.nombre})
        self.assertEqual(self.client.get("/admin/predicacion/salida/").status_code, 403)
        self.assertEqual(self.client.get("/admin/predicacion/salida/add/").status_code, 403)
        turnos = self.client.get("/admin/predicacion/turnoexhibidor/")
        self.assertContains(turnos, self.turno.nombre)
        self.assertNotContains(turnos, self.salida.nombre)
        self.assertNotContains(turnos, self.pendiente.nombre)
        self.permitir("view_lugar_predicacion", "add_lugar_predicacion")
        self.assertEqual(self.autocompletar("salida"), {self.salida.nombre, self.ambos.nombre})
        alta = self.client.get("/admin/predicacion/turnoexhibidor/add/").context["adminform"].form
        self.assertFalse(alta.fields["lugar"].widget.can_add_related)
        self.assertCountEqual(alta.fields["lugar"].queryset, [self.turno, self.ambos])

    def test_ambos_permisos_permiten_clasificar_lugares_anteriores(self):
        self.permitir("view_lugar", "change_lugar_exhibidores", "change_lugar_predicacion")
        url = f"{self.url}{self.pendiente.pk}/change/"
        version = self.client.get(url).context["adminform"].form["version_admin"].value()
        datos = {"nombre": self.pendiente.nombre, "uso": "ambos", "version_admin": version}
        self.assertEqual(self.client.post(url, datos).status_code, 302)
        self.pendiente.refresh_from_db()
        self.assertEqual(self.pendiente.uso, "ambos")
