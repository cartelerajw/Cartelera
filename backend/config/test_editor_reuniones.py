from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.test import TestCase, Client
from reuniones.models import Reunion, Parte, Asignacion
from congregacion.models import ListaHabilitados, Persona


class EditorReunionTests(TestCase):
    def test_edicion_delegada_no_requiere_administracion(self):
        editor = get_user_model().objects.create_user(
            username="editor_sin_administracion", is_staff=False
        )
        editor.user_permissions.set(
            Permission.objects.filter(
                content_type__app_label="reuniones",
                codename__regex=r"^(view|add|change)_",
            )
        )
        editor.user_permissions.add(
            Permission.objects.get(
                content_type__app_label="congregacion", codename="view_persona"
            )
        )
        self.client.force_login(editor)
        datos = {k: v for k, v in self.datos.items() if k != "acceso_virtual"}
        permisos = self.client.get("/api/permisos/").json()
        self.assertFalse(permisos["administracion"])
        self.assertTrue(permisos["edicion"]["reuniones"])
        self.assertEqual(
            self.client.post(
                "/api/editores/reuniones/", datos, content_type="application/json"
            ).status_code,
            201,
        )
        self.assertEqual(self.client.get("/api/panel/personas/").status_code, 403)
        self.assertEqual(self.client.get("/admin/").status_code, 302)

    def setUp(self):
        self.user = get_user_model().objects.create_superuser(
            username="editor_ficticio", password="Artificial-2026!"
        )
        self.client.force_login(self.user)
        self.persona = Persona.objects.create(nombre="Persona ficticia")
        self.datos = {
            "fecha": "2026-10-22",
            "hora": "19:00",
            "tipo": "entre_semana",
            "titulo": "Programa ficticio",
            "notas": "",
            "acceso_virtual": "PRIVADO",
            "usa_imagenes": False,
            "accion": "borrador",
            "apoyos": [],
            "partes": [
                {
                    "seccion": "Apertura",
                    "tipo_actividad": "demostracion",
                    "titulo": "Tema ficticio",
                    "texto": "Referencia",
                    "duracion_minutos": 4,
                    "asignaciones": [
                        {
                            "rol": "Estudiante",
                            "persona": self.persona.pk,
                            "requerido": True,
                        },
                        {"rol": "Ayudante", "persona": None, "requerido": False},
                    ],
                }
            ],
        }

    def crear(self):
        response = self.client.post(
            "/api/editores/reuniones/", self.datos, content_type="application/json"
        )
        self.assertEqual(response.status_code, 201, response.content)
        return response.json()

    def enviar(self, doc, accion="borrador"):
        data = {k: v for k, v in doc.items() if k not in ("id", "version", "estado")}
        data["accion"] = accion
        return self.client.put(
            f"/api/editores/reuniones/{doc['id']}/",
            data,
            content_type="application/json",
            HTTP_IF_MATCH=doc["version"],
        )

    def test_borrador_recupera_tipo_puestos_y_duracion(self):
        doc = self.crear()
        self.assertIsNotNone(doc["partes"][0]["id"])
        self.assertEqual(doc["partes"][0]["asignaciones"][1]["persona"], None)
        self.assertEqual(self.enviar(doc).status_code, 200)
        self.assertEqual(Asignacion.objects.count(), 2)
        self.assertEqual(Parte.objects.get().duracion_minutos, 4)

    def test_invitado_sin_ficha_en_borrador_vista_publicacion_y_correccion(self):
        self.datos["tipo"] = "publica"
        parte = self.datos["partes"][0]
        parte.update(seccion="Discurso público", tipo_actividad="expositiva", asignaciones=[{
            "rol": "Orador", "persona": None, "orador_externo": " Invitado ficticio ", "requerido": True,
        }])
        self.datos["partes"].extend([
            dict(parte, seccion="Datos", titulo="Congregación", texto="Norte ficticio",
                 asignaciones=[], tipo_actividad="informativa", duracion_minutos=None),
            dict(parte, seccion="Apertura", titulo="37", texto="", asignaciones=[], tipo_actividad="cancion"),
        ])
        ruta = "/api/editores/reuniones/"
        publica = "/api/reuniones/?tipo=publica&desde=2026-10-22&hasta=2026-10-22"
        doc = self.crear()
        self.assertEqual(Client().get(publica).json()["total"], 0)
        leido = self.client.get(f"{ruta}{doc['id']}/").json()
        self.assertEqual(leido, doc)
        self.assertEqual(leido["partes"][0]["asignaciones"][0]["orador_externo"], "Invitado ficticio")
        previa = self.client.post(ruta + "previsualizar/", self.datos, content_type="application/json").json()
        self.assertEqual(previa["revision_publicacion"]["bloqueos"], [])
        esperado = [{"rol": "Orador", "persona": "Invitado ficticio"}]
        self.assertEqual(previa["partes"][0]["asignaciones"], esperado)
        publicado = self.enviar(doc, "publicar").json()
        resultado = Client().get(publica).json()["resultados"][0]
        self.assertEqual(resultado["partes"][0]["asignaciones"], esperado)
        self.assertEqual(resultado["partes"][1]["texto"], "Norte ficticio")
        self.assertEqual(resultado["partes"][2]["titulo"], "37")
        self.assertEqual(Persona.objects.count(), 1)
        puesto = publicado["partes"][0]["asignaciones"][0]
        puesto.update(orador_externo=None, requerido=False)
        self.assertEqual(self.enviar(publicado, "corregir").status_code, 400)
        self.assertEqual(Asignacion.objects.get().orador_externo, "Invitado ficticio")
        puesto.update(persona=self.persona.pk, requerido=True)
        correccion = self.enviar(publicado, "corregir").json()
        self.assertEqual(Asignacion.objects.get().persona_id, self.persona.pk)
        correccion["partes"][0]["asignaciones"][0].update(persona=None, orador_externo="Otro invitado")
        self.assertEqual(self.enviar(correccion, "corregir").status_code, 200)
        self.assertEqual(Asignacion.objects.get().pk, puesto["id"])
        self.assertEqual(self.enviar(correccion, "corregir").status_code, 409)

    def test_invitado_no_sustituye_otros_roles_ni_admite_doble_identidad(self):
        ruta = "/api/editores/reuniones/"
        puesto = self.datos["partes"][0]["asignaciones"][0]
        puesto.update(rol="Orador", persona=None, orador_externo="Invitado ficticio")
        for tipo, rol, persona in [
            ("entre_semana", "Orador", None), ("especial", "Orador", None),
            ("publica", "Presidente", None), ("publica", "Orador", self.persona.pk),
        ]:
            self.datos["tipo"] = tipo
            puesto.update(rol=rol, persona=persona)
            for accion in ("", "previsualizar/"):
                respuesta = self.client.post(ruta + accion, self.datos, content_type="application/json")
                self.assertEqual(respuesta.status_code, 400)
        self.assertFalse(Reunion.objects.exists())
        puesto.update(persona=None, orador_externo="   ")
        doc = self.crear()
        self.assertEqual(self.enviar(doc, "publicar").status_code, 400)

    def test_orador_local_solo_si_integra_un_grupo_activo(self):
        from congregacion.models import Grupo, Integrante
        grupo = Grupo.objects.create(nombre="Grupo ficticio")
        integrante = Integrante.objects.create(persona=self.persona, grupo=grupo)
        def local():
            return self.client.get("/api/editores/reuniones/?tipo=publica").json()["personas"][0]["local"]
        self.assertTrue(local())
        integrante.activo = False
        integrante.save()
        self.assertFalse(local())

    def test_presidente_vida_y_ministerio_requiere_anciano_activo(self):
        self.datos["partes"][0]["asignaciones"][0]["rol"] = "Presidente"
        rechazado = self.client.post("/api/editores/reuniones/", self.datos, content_type="application/json")
        self.assertContains(rechazado, "anciano activo", status_code=400)
        self.assertFalse(Reunion.objects.exists())

        self.persona.nombramiento = Persona.Nombramiento.ANCIANO
        self.persona.save(update_fields=["nombramiento"])
        doc = self.crear()
        self.persona.activo = False
        self.persona.save(update_fields=["activo"])
        self.assertEqual(self.enviar(doc).status_code, 200)
        self.assertContains(self.enviar(doc, "publicar"), "anciano activo", status_code=400)

        self.datos["tipo"] = "publica"
        self.persona.activo = True
        self.persona.nombramiento = Persona.Nombramiento.SIERVO
        self.persona.save(update_fields=["activo", "nombramiento"])
        self.assertEqual(self.crear()["tipo"], "publica")

    def test_requisito_creado_en_administracion_filtra_y_valida_el_puesto(self):
        url = "/api/panel/requisitos-puestos/"
        respuesta = self.client.post(url, {
            "tipo": "publica", "rol": "  LECTOR  ", "requisito": "nombrado",
        }, content_type="application/json")
        self.assertEqual(respuesta.status_code, 201, respuesta.content)
        self.datos["tipo"] = "publica"
        self.datos["partes"][0]["asignaciones"][0]["rol"] = "Lector"
        catalogo = self.client.get("/api/editores/reuniones/", {"tipo": "publica"}).json()
        self.assertFalse(catalogo["personas"][0]["habilitaciones"]["lector"])
        rechazado = self.client.post("/api/editores/reuniones/", self.datos, content_type="application/json")
        self.assertEqual(rechazado.status_code, 400)
        self.persona.nombramiento = Persona.Nombramiento.SIERVO
        self.persona.save(update_fields=["nombramiento"])
        self.assertEqual(self.crear()["tipo"], "publica")

    def test_listas_de_puestos_y_apoyo_se_aplican_independientemente(self):
        puesto = ListaHabilitados.objects.create(rol="reunion.entre_semana.estudiante")
        audio = ListaHabilitados.objects.create(rol="apoyo.audio")
        self.datos["apoyos"] = [{"funcion": "audio", "persona": self.persona.pk}]

        def intentar():
            return self.client.post("/api/editores/reuniones/", self.datos, content_type="application/json")

        self.assertEqual(intentar().status_code, 400)
        puesto.personas.add(self.persona)
        self.assertEqual(intentar().status_code, 400)
        audio.personas.add(self.persona)
        self.assertEqual(intentar().status_code, 201)

    def test_mic_1_y_mic_2_comparten_la_misma_lista(self):
        from congregacion.habilitados import CLAVE_MICROFONOS

        microfonos = ListaHabilitados.objects.create(rol=CLAVE_MICROFONOS)
        url = "/api/editores/reuniones/"
        catalogo = self.client.get(url).json()
        self.assertEqual(catalogo["personas"][0]["habilitaciones_apoyo"], {
            "microfono_1": False, "microfono_2": False,
        })
        self.datos["apoyos"] = [{"funcion": "microfono_2", "persona": self.persona.pk}]
        rechazado = self.client.post(url, self.datos, content_type="application/json")
        self.assertEqual(rechazado.status_code, 400)
        microfonos.personas.add(self.persona)
        self.assertEqual(self.crear()["apoyos"][0]["funcion"], "microfono_2")

    def test_oraciones_comparten_lista_entre_reuniones_sin_unir_presidencias(self):
        from congregacion.habilitados import CLAVE_ORACIONES, opciones_roles

        ListaHabilitados.objects.create(rol="reunion.entre_semana.oración inicial")
        opciones = dict(opciones_roles())
        self.assertIn(CLAVE_ORACIONES, opciones)
        self.assertNotIn("reunion.entre_semana.oración inicial", opciones)
        self.assertNotIn("reunion.entre_semana.presidente", opciones)
        self.assertIn("reunion.publica.presidente", opciones)

        self.datos["tipo"] = "publica"
        self.datos["partes"][0]["asignaciones"][0]["rol"] = "Oración final"
        url = "/api/editores/reuniones/"
        rechazado = self.client.post(url, self.datos, content_type="application/json")
        self.assertContains(rechazado, "lista de habilitados", status_code=400)
        comun = ListaHabilitados.objects.create(rol=CLAVE_ORACIONES)
        comun.personas.add(self.persona)
        catalogo = self.client.get(url, {"tipo": "publica"}).json()
        self.assertTrue(catalogo["personas"][0]["habilitaciones"]["oracion final"])
        self.assertEqual(self.crear()["tipo"], "publica")

    def test_catalogo_excluye_funciones_no_asignables_y_no_aplica_listas_antiguas(self):
        from congregacion.habilitados import CLAVE_ORACIONES, opciones_roles

        excluidas = (
            "reunion.entre_semana.presidente",
            "reunion.especial.oración",
            "reunion.publica.orador visitante",
            "responsabilidad.coordinador",
        )
        for rol in (*excluidas, CLAVE_ORACIONES):
            ListaHabilitados.objects.create(rol=rol)
        self.assertTrue(set(excluidas).isdisjoint(dict(opciones_roles())))

        self.datos["tipo"] = "publica"
        self.datos["partes"][0]["asignaciones"][0]["rol"] = "Orador visitante"
        self.assertEqual(self.crear()["tipo"], "publica")
        self.datos["tipo"] = "especial"
        self.datos["partes"][0]["asignaciones"][0]["rol"] = "Oración"
        self.assertEqual(self.crear()["tipo"], "especial")
        self.datos["tipo"] = "entre_semana"
        self.datos["partes"][0]["asignaciones"][0]["rol"] = "Presidente"
        self.persona.nombramiento = Persona.Nombramiento.ANCIANO
        self.persona.save(update_fields=["nombramiento"])
        self.assertEqual(self.crear()["tipo"], "entre_semana")

    def test_conflicto_en_hijos_y_original_publicado_permanece(self):
        doc = self.crear()
        response = self.enviar(doc, "publicar")
        self.assertEqual(response.status_code, 200, response.content)
        doc = response.json()
        self.assertEqual(self.enviar(doc).status_code, 400)
        self.assertEqual(Reunion.objects.get().estado, "publicado")
        response = self.enviar(doc, "corregir")
        self.assertEqual(response.status_code, 200, response.content)
        doc = response.json()
        Parte.objects.update(texto="Otro responsable")
        self.assertEqual(self.enviar(doc, "corregir").status_code, 409)

    def test_reordenar_quitar_y_validacion_atomica(self):
        doc = self.crear()
        otra = dict(doc["partes"][0], id=None, asignaciones=[], titulo="Otra")
        doc["partes"].insert(0, otra)
        response = self.enviar(doc)
        self.assertEqual(response.status_code, 200, response.content)
        doc = response.json()
        doc["partes"].reverse()
        response = self.enviar(doc)
        self.assertEqual(response.status_code, 200, response.content)
        doc = response.json()
        doc["partes"][0]["duracion_minutos"] = 0
        self.assertEqual(self.enviar(doc).status_code, 400)
        self.assertEqual(Parte.objects.count(), 2)
        doc["partes"].pop(0)
        self.assertEqual(self.enviar(doc).status_code, 200)
        self.assertEqual(Parte.objects.count(), 1)

    def test_vista_previa_excluye_acceso_y_no_persiste(self):
        response = self.client.post(
            "/api/editores/reuniones/previsualizar/",
            self.datos,
            content_type="application/json",
        )
        self.assertEqual(response.status_code, 200, response.content)
        self.assertNotContains(response, "PRIVADO")
        self.assertEqual(response.json()["fin_previsto"], "2026-10-22T19:04:00")
        self.assertEqual(Reunion.objects.count(), 0)

    def test_csrf_permisos_y_ids_ajenos_no_escriben(self):
        protegido = Client(enforce_csrf_checks=True)
        protegido.force_login(self.user)
        self.assertEqual(
            protegido.post(
                "/api/editores/reuniones/", self.datos, content_type="application/json"
            ).status_code,
            403,
        )
        otro = get_user_model().objects.create_user(
            username="lector_ficticio", is_staff=True
        )
        self.client.force_login(otro)
        self.assertEqual(
            self.client.post(
                "/api/editores/reuniones/", self.datos, content_type="application/json"
            ).status_code,
            403,
        )
        self.client.force_login(self.user)
        doc = self.crear()
        otra = self.crear()
        doc["partes"][0]["id"] = otra["partes"][0]["id"]
        self.assertEqual(self.enviar(doc).status_code, 400)
        self.assertEqual(Parte.objects.count(), 2)

    def test_quitar_publicado_rechazado_retiro_explicito_conserva_hijos(self):
        doc = self.crear()
        doc = self.enviar(doc, "publicar").json()
        copia = dict(doc, partes=[])
        self.assertEqual(self.enviar(copia, "corregir").status_code, 400)
        respuesta = self.enviar(doc, "retirar")
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertEqual(respuesta.json()["estado"], "borrador")
        self.assertEqual(Asignacion.objects.count(), 2)
