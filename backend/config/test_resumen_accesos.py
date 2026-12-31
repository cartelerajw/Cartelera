from django.contrib.auth.models import Group, Permission, User
from django.test import TestCase


class ResumenAccesosTests(TestCase):
    url = "/api/accesos/"

    def setUp(self):
        self.admin = User.objects.create_superuser(username="admin_resumen_ficticio")
        self.editor = User.objects.create_user(username="editor_resumen_ficticio")
        self.client.force_login(self.admin)
        self.permisos = {
            f"{p.content_type.app_label}.{p.codename}": p.pk
            for p in Permission.objects.select_related("content_type")
        }

    def datos(self):
        respuesta = self.client.get(self.url)
        self.assertEqual(respuesta.status_code, 200)
        self.assertIn("no-store", respuesta["Cache-Control"])
        self.assertNotIn("clave_recuperacion", respuesta.content.decode())
        return respuesta.json()

    def test_seis_programas_con_codigos_de_la_matriz_y_sin_datos_privados(self):
        datos = self.datos()
        programas = datos["programas"]
        self.assertEqual([p["nombre"] for p in programas], [
            "Reuniones", "Predicación", "Exhibidores", "Limpieza", "Agasajo", "Anuncios",
        ])
        permisos = self.client.get("/api/permisos/").json()
        self.assertEqual({p["id"] for p in programas}, set(permisos["publicacion"]))
        self.assertEqual({p["id"] for p in programas if "retirar" in p}, set(permisos["retiro"]))
        codigos = {c for fila in datos["matriz"] for c in fila["acciones"].values()}
        codigos.update(p["codigo"] for p in datos["especiales"])
        for programa in programas:
            for accion, prefijo in (("crear", "add"), ("editar", "change")):
                requisitos = programa[accion]
                self.assertEqual(requisitos[0], programa["publicar"].replace(".publicar_", f".{prefijo}_"))
                self.assertEqual(len(requisitos), len(set(requisitos)))
                self.assertTrue(set(requisitos) <= codigos)
            self.assertIn(programa["publicar"], codigos)
            if "retirar" in programa:
                self.assertIn(programa["retirar"], codigos)

    def test_paridad_con_permisos_reales_al_quitar_cada_requisito(self):
        programas = self.datos()["programas"]
        self.client.force_login(self.editor)
        for programa in programas:
            modulo = programa["id"]
            acciones = {
                "creacion": programa["crear"], "edicion": programa["editar"],
                "publicacion": [programa["publicar"]],
            }
            if "retirar" in programa:
                acciones["retiro"] = [programa["retirar"]]
            for accion, codigos in acciones.items():
                # Deben ser suficientes por sí solos y cada uno debe ser necesario.
                for quitar in (None, *codigos):
                    with self.subTest(modulo=modulo, accion=accion, quitar=quitar):
                        self.editor.user_permissions.set(
                            self.permisos[c] for c in codigos if c != quitar
                        )
                        permisos = self.client.get("/api/permisos/").json()
                        self.assertEqual(permisos[accion][modulo], quitar is None)

    def test_lugares_generales_directos_y_roles_se_combinan_sin_reescribirlos(self):
        programas = {p["id"]: p for p in self.datos()["programas"]}
        for modulo, uso in (("salidas", "predicacion"), ("exhibidores", "exhibidores")):
            requisitos = programas[modulo]["editar"]
            especifico = f"predicacion.view_lugar_{uso}"
            self.assertIn(especifico, requisitos)
            grupo = Group.objects.create(name=f"Edición ficticia {uso}")
            grupo.permissions.set(self.permisos[c] for c in requisitos if c != especifico)
            self.editor.groups.add(grupo)
        self.client.force_login(self.editor)
        sin_lugar = self.client.get("/api/permisos/").json()["edicion"]
        self.assertFalse(sin_lugar["salidas"] or sin_lugar["exhibidores"])
        general = "predicacion.view_lugar"
        self.editor.user_permissions.add(self.permisos[general])
        ambos = self.client.get("/api/permisos/").json()["edicion"]
        self.assertTrue(ambos["salidas"] and ambos["exhibidores"])
        self.client.force_login(self.admin)
        cuenta = next(u for u in self.datos()["usuarios"] if u["id"] == self.editor.pk)
        self.assertEqual(cuenta["directos"], [general])
        self.assertEqual(len(cuenta["roles"]), 2)

    def test_post_devuelve_el_mismo_catalogo_sin_invalidar_versiones_ajenas(self):
        Group.objects.create(name="Rol ficticio anterior")
        anteriores = self.datos()
        respuesta = self.client.post(self.url, {
            "tipo": "rol", "id": None, "version": "", "nombre": "Otro rol ficticio",
            "permisos": ["reuniones.publicar_reunion"],
        }, content_type="application/json")
        self.assertEqual(respuesta.status_code, 201)
        self.assertNotIn("clave_recuperacion", respuesta.content.decode())
        actuales = respuesta.json()["datos"]
        self.assertEqual(actuales["programas"], anteriores["programas"])
        self.assertEqual(actuales["usuarios"], anteriores["usuarios"])
        self.assertIn(anteriores["roles"][0], actuales["roles"])
        self.assertEqual(self.datos(), actuales)

    def test_el_catalogo_de_requisitos_sigue_restringido_a_gestion_de_accesos(self):
        self.editor.is_staff = True
        self.editor.save(update_fields=["is_staff"])
        self.client.force_login(self.editor)
        self.assertEqual(self.client.get(self.url).status_code, 403)
        self.assertNotIn("programas", self.client.get("/api/permisos/").json())
        self.client.logout()
        self.assertEqual(self.client.get(self.url).status_code, 403)
