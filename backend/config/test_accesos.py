from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.test import Client, TestCase

from congregacion.models import Congregacion, Persona


Usuario = get_user_model()


class AccesosTests(TestCase):
    url = "/api/accesos/"
    clave = "Ejemplo!Senda-482"

    @classmethod
    def setUpTestData(cls):
        cls.admin = Usuario.objects.create_superuser(username="admin_ficticio")
        cls.editor = Usuario.objects.create_user(username="editor_ficticio")
        cls.rol = Group.objects.create(name="Equipo de prueba")
        cls.ficha = Persona.objects.create(
            nombre="Persona de prueba", telefono="000-1234", email="uno@example.org"
        )
        cls.homonimo = Persona.objects.create(
            nombre=cls.ficha.nombre, telefono="000-5678", email="dos@example.org"
        )

    def setUp(self):
        self.client.force_login(self.admin)

    def datos(self):
        respuesta = self.client.get(self.url)
        self.assertEqual(respuesta.status_code, 200)
        self.assertIn("no-store", respuesta["Cache-Control"])
        return respuesta.json()

    @staticmethod
    def buscar(filas, obj):
        return next(fila for fila in filas if fila["id"] == obj.pk)

    def cuenta(self, **cambios):
        versiones = {}
        if cambios.get("roles"):
            versiones = {str(g["id"]): g["version"] for g in self.datos()["roles"]
                         if g["id"] in cambios["roles"]}
        return {
            "tipo": "usuario", "id": None, "version": "",
            "usuario": "alta_ficticia", "clave": self.clave,
            "activo": True, "personal": False, "persona": None, "roles": [], "versiones": versiones,
            **cambios,
        }

    def editar(self, **cambios):
        fila = self.buscar(self.datos()["usuarios"], self.editor)
        return self.cuenta(
            id=self.editor.pk, version=fila["version"],
            usuario=self.editor.username, clave="", **cambios,
        )

    def rol_nuevo(self, **cambios):
        return {
            "tipo": "rol", "id": None, "version": "",
            "nombre": "Lectura de reuniones", "permisos": ["reuniones.view_reunion"],
            **cambios,
        }

    def enviar(self, datos, estado):
        respuesta = self.client.post(self.url, datos, content_type="application/json")
        self.assertIn(respuesta.status_code, estado if isinstance(estado, tuple) else (estado,))
        if respuesta.status_code >= 400:
            self.assertTrue(respuesta.json()["detail"])
        self.assertNotIn(self.clave, respuesta.content.decode())
        return respuesta.json()

    def test_solo_superusuario_activo_con_acceso_administrativo(self):
        self.assertTrue(self.client.get("/api/permisos/").json()["accesos"])
        self.client.logout()
        self.assertEqual(self.client.get(self.url).status_code, 403)
        self.enviar(self.rol_nuevo(), 403)
        self.editor.user_permissions.add(*Permission.objects.filter(
            content_type__app_label="auth", codename__in=["change_user", "change_group"]
        ))
        for personal, superusuario, activo in (
            (False, False, True), (True, False, True),
            (False, True, True), (True, True, False),
        ):
            with self.subTest(personal=personal, superusuario=superusuario, activo=activo):
                self.editor.is_staff = personal
                self.editor.is_superuser = superusuario
                self.editor.is_active = activo
                self.editor.save()
                self.client.force_login(self.editor)
                if activo:
                    self.assertFalse(self.client.get("/api/permisos/").json().get("accesos"))
                self.assertEqual(self.client.get(self.url).status_code, 403)
                self.enviar(self.cuenta(), 403)
                self.enviar(self.rol_nuevo(), 403)
        self.assertEqual(Usuario.objects.count(), 2)
        self.assertFalse(Group.objects.filter(name="Lectura de reuniones").exists())

    def test_post_exige_csrf_incluso_al_superusuario(self):
        cliente = Client(enforce_csrf_checks=True)
        cliente.force_login(self.admin)
        respuesta = cliente.post(self.url, self.cuenta(), content_type="application/json")
        self.assertEqual(respuesta.status_code, 403)
        self.assertEqual(Usuario.objects.count(), 2)

    def test_alta_con_rol_y_vinculo_por_id_sin_exponer_la_clave_ni_los_contactos(self):
        alta = self.enviar(self.cuenta(persona=self.homonimo.pk, roles=[self.rol.pk]), 201)
        usuario = Usuario.objects.get(pk=alta["id"])
        self.assertTrue(usuario.check_password(self.clave))
        self.assertFalse(usuario.is_superuser)
        self.assertFalse(usuario.is_staff)
        self.assertEqual(list(usuario.groups.all()), [self.rol])
        for datos in (alta["datos"], self.datos()):
            self.assertEqual(datos["actual"], self.admin.pk)
            self.assertNotIn(usuario.password, str(datos))
            self.assertNotIn(self.homonimo.email, str(datos))
            self.assertNotIn(self.homonimo.telefono, str(datos))
            fila = self.buscar(datos["usuarios"], usuario)
            self.assertEqual(fila["persona"], self.homonimo.pk)
            self.assertEqual(fila["roles"], [self.rol.pk])
            self.assertEqual(self.buscar(datos["roles"], self.rol)["usuarios"], 1)
        self.client.force_login(usuario)
        ficha = self.client.get("/api/mi-ficha/").json()
        self.assertEqual(ficha["email"], self.homonimo.email)
        self.assertEqual(ficha["telefono"], self.homonimo.telefono)

    def test_cuenta_sin_ficha_puede_iniciar_sesion_y_no_ve_fichas_ajenas(self):
        alta = self.enviar(self.cuenta(), 201)
        cuenta = Usuario.objects.get(pk=alta["id"])
        self.assertFalse(Persona.objects.filter(usuario=cuenta).exists())
        self.assertFalse(cuenta.groups.exists())
        cliente = Client()
        self.assertTrue(cliente.login(username=cuenta.username, password=self.clave))
        respuesta = cliente.get("/api/mi-ficha/", {"persona": self.ficha.pk})
        self.assertEqual(respuesta.status_code, 404)
        self.assertEqual(cliente.get(self.url).status_code, 403)

    def test_cambiar_vinculo_quitarlo_y_desactivar_sin_borrar_fichas_ni_permisos_directos(self):
        self.ficha.usuario = self.editor
        self.ficha.save()
        self.editor.set_password(self.clave)
        self.editor.save()
        self.editor.user_permissions.add(Permission.objects.get(codename="view_persona"))
        self.editor.groups.add(self.rol)
        self.enviar(self.editar(persona=self.homonimo.pk, personal=True), 200)
        self.ficha.refresh_from_db()
        self.homonimo.refresh_from_db()
        self.editor.refresh_from_db()
        self.assertIsNone(self.ficha.usuario_id)
        self.assertEqual(self.homonimo.usuario_id, self.editor.pk)
        self.assertTrue(self.editor.check_password(self.clave))
        self.assertTrue(self.editor.is_staff)
        self.assertFalse(self.editor.groups.exists())
        self.assertTrue(self.editor.has_perm("congregacion.view_persona"))
        cambio = self.editar(activo=False)
        cambio["clave"] = "Segunda!Bosque-978"
        self.enviar(cambio, 200)
        self.editor.refresh_from_db()
        self.assertTrue(self.editor.check_password(cambio["clave"]))
        self.assertFalse(self.editor.is_active)
        self.assertFalse(Persona.objects.filter(usuario=self.editor).exists())
        self.assertEqual(Persona.objects.filter(activo=True).count(), 2)

    def test_rechaza_claves_invalidas_duplicados_y_roles_inexistentes(self):
        for cambios in (
            {"clave": ""}, {"clave": "abc"}, {"clave": "123456789123"},
            {"usuario": self.editor.username}, {"usuario": "con espacios"},
            {"roles": [self.rol.pk + 5000]},
        ):
            with self.subTest(campos=list(cambios)):
                self.enviar(self.cuenta(persona=self.ficha.pk, **cambios), (400, 409))
        self.assertEqual(Usuario.objects.count(), 2)
        self.ficha.refresh_from_db()
        self.assertIsNone(self.ficha.usuario_id)

    def test_no_se_puede_reasignar_una_ficha_ocupada_externa_o_inactiva(self):
        self.ficha.usuario = self.editor
        self.ficha.save()
        externa = Persona.objects.create(
            nombre="Visitante", procedencia=Congregacion.objects.create(nombre="Otra sede")
        )
        inactiva = Persona.objects.create(nombre="Inactiva", activo=False)
        trasladada = Persona.objects.create(nombre="Trasladada", activo=False, trasladada=True)
        for ficha in (self.ficha, externa, inactiva, trasladada):
            with self.subTest(ficha=ficha.pk):
                self.enviar(self.cuenta(persona=ficha.pk), (400, 409))
        self.ficha.refresh_from_db()
        self.assertEqual(self.ficha.usuario_id, self.editor.pk)
        self.assertEqual(Usuario.objects.count(), 2)

    def test_protege_superusuarios_y_no_acepta_elevacion(self):
        otro = Usuario.objects.create_superuser(username="otro_admin")
        datos = self.datos()
        for usuario in (self.admin, otro):
            fila = self.buscar(datos["usuarios"], usuario)
            self.enviar(self.cuenta(
                id=usuario.pk, version=fila["version"], usuario=usuario.username,
                activo=False, clave="",
            ), (400, 403))
        self.enviar(self.cuenta(superusuario=True, is_superuser=True), 400)
        self.assertEqual(Usuario.objects.filter(is_superuser=True, is_active=True).count(), 2)

    def test_si_cambia_el_vinculo_en_otro_panel_no_se_pierde(self):
        cambio = self.editar(persona=self.homonimo.pk, activo=False)
        self.ficha.usuario = self.editor
        self.ficha.save()
        self.enviar(cambio, 409)
        self.editor.refresh_from_db()
        self.assertTrue(self.editor.is_active)
        self.assertEqual(Persona.objects.get(usuario=self.editor), self.ficha)

    def test_no_sobrescribe_roles_asignados_desde_otra_sesion(self):
        cambio = self.editar(persona=self.ficha.pk)
        self.editor.groups.add(self.rol)
        self.enviar(cambio, 409)
        self.assertEqual(list(self.editor.groups.all()), [self.rol])
        self.ficha.refresh_from_db()
        self.assertIsNone(self.ficha.usuario_id)

    def test_cambios_simultaneos_en_permisos_y_miembros(self):
        alta = self.cuenta(roles=[self.rol.pk])
        edicion = self.editar(roles=[self.rol.pk])
        self.rol.permissions.add(Permission.objects.get(codename="view_persona"))
        self.enviar(alta, 409)
        self.enviar(edicion, 409)
        self.assertFalse(self.editor.groups.exists())
        self.assertFalse(Usuario.objects.filter(username=alta["usuario"]).exists())
        fila = self.buscar(self.datos()["roles"], self.rol)
        self.editor.groups.add(self.rol)
        self.enviar(self.rol_nuevo(id=self.rol.pk, version=fila["version"]), 409)

    def test_publicar_se_puede_otorgar_independientemente(self):
        acciones = [f["acciones"]["publicar"] for f in self.datos()["matriz"] if "publicar" in f["acciones"]]
        self.assertEqual(len(acciones), 6)
        self.assertNotIn("auth.change_user", str(self.datos()["matriz"]))
        alta = self.enviar(self.rol_nuevo(permisos=["reuniones.publicar_reunion"]), 201)
        self.enviar(self.editar(roles=[alta["id"]]), 200)
        usuario = Usuario.objects.get(pk=self.editor.pk)
        self.assertTrue(usuario.has_perm("reuniones.publicar_reunion"))
        self.assertFalse(usuario.has_perm("reuniones.change_reunion"))

    def test_matriz_de_lugares_separa_actividades_sin_duplicar_permisos(self):
        datos = self.datos()
        filas = {f["nombre"]: f["acciones"] for f in datos["matriz"]}
        self.assertNotIn("Lugares de encuentro", filas)
        for nombre, uso in (("Predicación", "predicacion"), ("Exhibidores", "exhibidores")):
            self.assertEqual(filas[f"Lugares de {nombre}"], {
                "ver": f"predicacion.view_lugar_{uso}", "crear": f"predicacion.add_lugar_{uso}",
                "editar": f"predicacion.change_lugar_{uso}", "eliminar": f"predicacion.delete_lugar_{uso}",
            })
        self.assertFalse(any("_lugar" in p["codigo"] for p in datos["especiales"]))
        self.enviar(self.rol_nuevo(permisos=["predicacion.view_lugar"]), 400)
        permisos = ["predicacion.view_lugar_predicacion", "predicacion.view_lugar_exhibidores",
                    "predicacion.change_lugar_exhibidores"]
        alta = self.enviar(self.rol_nuevo(permisos=permisos), 201)
        rol = Group.objects.get(pk=alta["id"])
        self.assertCountEqual(rol.permissions.values_list("codename", flat=True),
                              [p.split(".")[1] for p in permisos])
        self.assertCountEqual(self.buscar(alta["datos"]["roles"], rol)["permisos"], permisos)

    def test_restringir_lugares_de_rol_anterior_sin_perder_permisos_ajenos(self):
        generales = [f"{a}_lugar" for a in ("view", "add", "change", "delete")]
        originales = [*generales, "view_lugar_predicacion", "view_group"]
        self.rol.permissions.add(*Permission.objects.filter(codename__in=originales))
        self.editor.user_permissions.add(Permission.objects.get(codename="view_lugar"))
        self.editor.groups.add(self.rol)
        inicial = self.buscar(self.datos()["roles"], self.rol)
        self.assertCountEqual(inicial["permisos"], [
            f"predicacion.{p}_{uso}" for uso in ("predicacion", "exhibidores") for p in generales
        ])
        self.assertEqual(inicial["adicionales"], ["auth.view_group"])

        # Cambiar el nombre conserva incluso la combinación de permisos generales y específicos.
        cambio = self.rol_nuevo(id=self.rol.pk, version=inicial["version"], permisos=inicial["permisos"])
        datos = self.enviar(cambio, 200)["datos"]
        self.assertCountEqual(self.rol.permissions.values_list("codename", flat=True), originales)
        anterior = self.buscar(datos["roles"], self.rol)
        solo_exhibidores = [f"predicacion.{p}_exhibidores" for p in generales]
        datos = self.enviar({**cambio, "version": anterior["version"], "permisos": solo_exhibidores}, 200)["datos"]
        self.assertCountEqual(self.rol.permissions.values_list("codename", flat=True),
                              ["view_group", *(f"{p}_exhibidores" for p in generales)])
        self.assertCountEqual(self.buscar(datos["roles"], self.rol)["permisos"], solo_exhibidores)
        self.assertEqual(self.buscar(datos["usuarios"], self.editor)["directos"], ["predicacion.view_lugar"])
        self.enviar({**cambio, "version": anterior["version"]}, 409)

    def test_version_de_rol_detecta_cambio_aunque_se_vean_las_mismas_casillas(self):
        self.rol.permissions.add(Permission.objects.get(codename="view_lugar"))
        original = self.buscar(self.datos()["roles"], self.rol)
        self.rol.permissions.set(Permission.objects.filter(
            codename__in=["view_lugar_predicacion", "view_lugar_exhibidores"]
        ))
        actual = self.buscar(self.datos()["roles"], self.rol)
        self.assertEqual(original["permisos"], actual["permisos"])
        self.assertNotEqual(original["version"], actual["version"])
        self.enviar(self.rol_nuevo(id=self.rol.pk, version=original["version"], permisos=[]), 409)

    def test_matriz_crea_y_restringe_permisos_reales_sin_perder_los_adicionales(self):
        datos = self.datos()
        self.assertTrue(any(
            fila["acciones"].get("ver") == "reuniones.view_reunion" for fila in datos["matriz"]
        ))
        privado = "reuniones.consultar_acceso_virtual"
        self.assertIn(privado, {p["codigo"] for p in datos["especiales"]})
        alta = self.enviar(self.rol_nuevo(), 201)
        rol = Group.objects.get(pk=alta["id"])
        rol.permissions.add(Permission.objects.get(codename="view_group", content_type__app_label="auth"))
        self.enviar(self.editar(roles=[rol.pk]), 200)
        self.assertTrue(Usuario.objects.get(pk=self.editor.pk).has_perm("reuniones.view_reunion"))
        fila = self.buscar(self.datos()["roles"], rol)
        self.assertEqual(fila["permisos"], ["reuniones.view_reunion"])
        self.assertTrue(fila["adicionales"])
        cambio = self.rol_nuevo(
            id=rol.pk, version=fila["version"], nombre="Acceso virtual", permisos=[privado]
        )
        self.enviar(cambio, 200)
        self.enviar({**cambio, "permisos": []}, 409)
        actualizado = Usuario.objects.get(pk=self.editor.pk)
        self.assertFalse(actualizado.has_perm("reuniones.view_reunion"))
        self.assertTrue(actualizado.has_perm(privado))
        self.assertTrue(actualizado.has_perm("auth.view_group"))
        rol.refresh_from_db()
        self.assertEqual(rol.name, "Acceso virtual")

    def test_copia_de_rol_con_ajustes_sin_usuarios_ni_permisos_avanzados(self):
        self.editor.groups.add(self.rol)
        self.rol.permissions.set(Permission.objects.filter(codename__in=[
            "view_reunion", "change_reunion", "consultar_acceso_virtual", "view_group",
        ]))
        original = self.buscar(self.datos()["roles"], self.rol)
        self.assertEqual(original["adicionales"], ["auth.view_group"])
        elegidos = [p for p in original["permisos"] if p != "reuniones.change_reunion"]
        alta = self.enviar(self.rol_nuevo(nombre="Consulta de reuniones", permisos=elegidos), 201)

        copia = Group.objects.get(pk=alta["id"])
        self.assertNotEqual(copia.pk, self.rol.pk)
        self.assertFalse(copia.user_set.exists())
        self.assertCountEqual(copia.permissions.values_list("codename", flat=True),
                              ["view_reunion", "consultar_acceso_virtual"])
        self.assertEqual(self.buscar(alta["datos"]["roles"], self.rol), original)
        self.assertEqual(self.buscar(alta["datos"]["usuarios"], self.editor)["roles"], [self.rol.pk])

    def test_rechaza_permisos_no_admitidos_y_roles_duplicados(self):
        for permiso in ("auth.change_user", "auth.add_group", "reuniones.no_existe"):
            with self.subTest(permiso=permiso):
                self.enviar(self.rol_nuevo(permisos=["reuniones.view_reunion", permiso]), 400)
        self.enviar(self.rol_nuevo(nombre=self.rol.name), (400, 409))
        self.assertFalse(Group.objects.filter(name="Lectura de reuniones").exists())
