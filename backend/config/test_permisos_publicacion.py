from importlib import import_module
from io import StringIO
from types import SimpleNamespace

from django.contrib.auth.models import Group, Permission, User
from django.core.management import call_command
from django.db import connection
from django.db.migrations.loader import MigrationLoader
from django.test import TestCase

from congregacion.models import Grupo
from organizacion.models import Agasajo, Anuncio
from predicacion.models import Lugar, Salida, TurnoExhibidor
from reuniones.models import Reunion
from .panel import PUBLICACION_LOTE


class PermisosPublicacionTests(TestCase):
    def setUp(self):
        self.editor = User.objects.create_user("editor_borradores", is_staff=True)
        self.client.force_login(self.editor)

    def permitir(self, *codigos):
        self.editor.user_permissions.add(*Permission.objects.filter(codename__in=codigos))

    def test_ningun_modulo_publica_solo_con_edicion(self):
        self.editor.user_permissions.set(Permission.objects.filter(
            content_type__app_label__in=["congregacion", "organizacion", "reuniones", "predicacion"],
            codename__regex=r"^(view|add|change)_",
        ))
        for nombre in PUBLICACION_LOTE:
            with self.subTest(nombre=nombre):
                ruta = f"/api/panel/{nombre}/"
                estado = next(c for c in self.client.get(ruta).json()["campos"] if c["nombre"] == "estado")
                self.assertEqual([o["valor"] for o in estado["opciones"]], ["borrador"])
                self.assertEqual(self.client.post(ruta + "publicar/", {}, content_type="application/json").status_code, 403)

    def test_formulario_no_convierte_ni_retira_publicados_sin_permiso(self):
        self.permitir("view_anuncio", "add_anuncio", "change_anuncio")
        ruta = "/api/panel/anuncios/"
        datos = {"fecha": "2027-03-02", "titulo": "Ejemplo", "contenido": "Aviso", "estado": "publicado"}
        self.assertEqual(self.client.post(ruta, datos, content_type="application/json").status_code, 403)
        r = self.client.post(ruta, dict(datos, estado="borrador"), content_type="application/json")
        self.assertEqual(r.status_code, 201, r.content)
        anuncio = Anuncio.objects.get()
        anuncio.estado = "publicado"
        anuncio.save()
        version = self.client.get(ruta).json()["registros"][0]["version"]
        for estado in ("publicado", "cancelado", "borrador"):
            r = self.client.put(f"{ruta}{anuncio.pk}/", dict(datos, estado=estado, titulo="Cambio"),
                                content_type="application/json", HTTP_IF_MATCH=version)
            self.assertEqual(r.status_code, 403)
        anuncio.refresh_from_db()
        self.assertEqual((anuncio.titulo, anuncio.estado), ("Ejemplo", "publicado"))

    def test_editores_no_publican_por_una_accion_directa(self):
        self.permitir("view_persona", "view_lugar", "view_territorio", "view_salida", "change_salida",
                      "view_reunion", "add_reunion", "change_reunion", *(
                          f"{accion}_{modelo}" for modelo in ("parte", "asignacion", "apoyo")
                          for accion in ("view", "add", "change")
                      ))
        fecha = "2027-03-02"
        programa = {
            "fecha": fecha, "hora": "19:00", "tipo": "entre_semana", "titulo": "Ejemplo",
            "accion": "publicar", "notas": "", "usa_imagenes": False, "apoyos": [],
            "partes": [{"seccion": "", "tipo_actividad": "lectura", "titulo": "Texto",
                        "texto": "", "duracion_minutos": 4, "asignaciones": []}],
        }
        r = self.client.post("/api/editores/reuniones/", programa, content_type="application/json")
        self.assertEqual(r.status_code, 403, r.content)
        self.assertFalse(Reunion.objects.exists())
        r = self.client.post("/api/editores/reuniones/", dict(programa, accion="borrador"),
                             content_type="application/json")
        self.assertEqual(r.status_code, 201, r.content)
        salida = Salida.objects.create(fecha=fecha, hora="11:00", modalidad="telefonica")
        ruta = "/api/editores/predicacion/"
        periodo = {"desde": fecha, "hasta": fecha}
        datos = self.client.get(ruta, periodo).json()
        for accion in ("publicar", "corregir"):
            r = self.client.post(ruta, dict(periodo, accion=accion, filas=datos["filas"]),
                                 content_type="application/json", HTTP_IF_MATCH=datos["version"])
            self.assertEqual(r.status_code, 403)
        salida.refresh_from_db()
        self.assertEqual(salida.estado, "borrador")

    def test_retirar_no_habilita_exponer_un_borrador_como_cancelado(self):
        self.permitir("view_persona", "view_lugar", "view_territorio", "view_salida", "change_salida",
                      "retirar_salidas")
        fecha = "2027-03-02"
        salida = Salida.objects.create(fecha=fecha, hora="11:00", modalidad="telefonica")
        ruta = "/api/editores/predicacion/"
        periodo = {"desde": fecha, "hasta": fecha}

        def cancelar():
            datos = self.client.get(ruta, periodo).json()
            return self.client.post(ruta, dict(periodo, accion="cancelar", objetivos=[salida.pk], filas=[]),
                                    content_type="application/json", HTTP_IF_MATCH=datos["version"])

        self.assertEqual(cancelar().status_code, 403)
        salida.refresh_from_db()
        self.assertEqual(salida.estado, "borrador")
        salida.estado = "publicado"
        salida.save()
        self.assertEqual(cancelar().status_code, 200)
        salida.refresh_from_db()
        self.assertEqual(salida.estado, "cancelado")

    def test_exhibidores_no_modifica_turnos_publicados_individuales_ni_en_lote(self):
        self.permitir("view_turnoexhibidor", "change_turnoexhibidor", "view_persona", "view_lugar")
        turno = TurnoExhibidor.objects.create(
            fecha="2027-03-02", inicio="11:00", fin="12:00", estado="publicado",
            lugar=Lugar.objects.create(nombre="Ejemplo"),
        )
        ruta = "/api/panel/exhibidores/"
        registro = self.client.get(ruta).json()["registros"][0]
        datos = {"turnos": [{"id": turno.pk, "version": registro["version"]}],
                 "cambios": {"lluvia": True}, "confirmar_publicados": True}
        self.assertEqual(self.client.post(ruta + "editar-lote/", datos, content_type="application/json").status_code, 403)
        self.assertEqual(self.client.put(f"/api/editores/exhibidores/{turno.pk}/", {},
                                         content_type="application/json").status_code, 403)
        turno.refresh_from_db()
        self.assertFalse(turno.lluvia)

    def test_admin_solo_permite_borradores(self):
        self.permitir("view_agasajo", "add_agasajo", "change_agasajo", "view_grupo")
        url = "/admin/organizacion/agasajo/add/"
        datos = {"fecha": "2027-03-07", "grupo": Grupo.objects.create(nombre="Grupo ficticio").pk, "_save": "Guardar"}
        for estado in ("cancelado", "publicado"):
            r = self.client.post(url, dict(datos, estado=estado))
            self.assertIn("estado", r.context["adminform"].form.errors)
            self.assertFalse(Agasajo.objects.exists())
        self.assertEqual(self.client.post(url, dict(datos, estado="borrador")).status_code, 302)
        agasajo = Agasajo.objects.get()
        agasajo.estado = "publicado"
        agasajo.save()
        self.assertEqual(self.client.post(f"/admin/organizacion/agasajo/{agasajo.pk}/change/",
                                          dict(datos, estado="borrador")).status_code, 403)

    def test_migracion_conserva_origen_de_cada_permiso(self):
        self.permitir("add_anuncio", "view_agasajo")
        grupo = Group.objects.create(name="Mi grupo")
        grupo.permissions.add(Permission.objects.get(codename="change_reunion"))
        self.editor.groups.add(grupo)
        nombre = "0009_preservar_publicacion"
        apps = MigrationLoader(connection).project_state([("congregacion", nombre)]).apps
        migracion = import_module(f"congregacion.migrations.{nombre}")
        migracion.preservar_publicacion(apps, SimpleNamespace(connection=connection))
        self.assertTrue(self.editor.has_perm("reuniones.publicar_reunion"))
        self.assertTrue(self.editor.has_perm("organizacion.publicar_anuncio"))
        self.assertFalse(self.editor.has_perm("organizacion.publicar_agasajo"))
        self.assertFalse(self.editor.user_permissions.filter(codename="publicar_reunion").exists())
        self.assertFalse(grupo.permissions.filter(codename="publicar_anuncio").exists())

    def test_configurar_no_pisa_la_personalizacion_sin_restablecer(self):
        call_command("configurar_permisos", stdout=StringIO())
        grupo = Group.objects.get(name="Predicación")
        privado = Group.objects.get(name="Consulta privada")
        grupo.permissions.clear()
        privado.permissions.clear()
        call_command("configurar_permisos", stdout=StringIO())
        self.assertFalse(grupo.permissions.exists())
        self.assertFalse(privado.permissions.exists())
        call_command("configurar_permisos", restablecer=True, stdout=StringIO())
        self.assertTrue(grupo.permissions.filter(codename="publicar_salida").exists())
        self.assertTrue(grupo.permissions.filter(codename="publicar_turnoexhibidor").exists())
        self.assertTrue(privado.permissions.filter(codename="consultar_acceso_virtual").exists())
        self.assertFalse(Group.objects.filter(permissions__codename__startswith="delete_").exists())
