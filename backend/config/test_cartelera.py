from datetime import timedelta
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.core.exceptions import ValidationError
from django.db.models.deletion import ProtectedError
from django.test import Client, TestCase
from django.utils import timezone
from congregacion.models import Grupo, Integrante, Persona, Precursor
from organizacion.models import Anuncio, Limpieza, Responsabilidad
from predicacion.admin import TrabajoForm
from predicacion.models import (
    Lugar,
    Manzana,
    RestriccionVisita,
    Salida,
    Territorio,
    TurnoExhibidor,
    validar_geometria,
)
from reuniones.models import Apoyo, Asignacion, Parte, Reunion


class CarteleraTests(TestCase):
    def test_anuncios_solo_muestra_publicados_vigentes(self):
        Anuncio.objects.create(titulo="Visible", contenido="Texto", estado="publicado")
        Anuncio.objects.create(titulo="Borrador privado", contenido="Texto")
        Anuncio.objects.create(titulo="Futuro", contenido="Texto", estado="publicado", fecha=self.hoy + timedelta(days=1))
        respuesta = self.client.get("/api/anuncios/")
        self.assertEqual([r["titulo"] for r in respuesta.json()["resultados"]], ["Visible"])
        with self.assertRaises(ValidationError):
            Anuncio(titulo="Invalido", documento="http://example.com/aviso.pdf").full_clean()

    def test_historial_reciente_excluye_borradores_y_cancelados(self):
        ayer = self.hoy - timedelta(days=1)
        Salida.objects.create(fecha=ayer, hora="10:00", lugar=self.lugar, estado="publicado")
        cancelada = Salida.objects.create(fecha=self.hoy, hora="11:00", lugar=self.lugar, estado="cancelado")
        fechas = {"desde": ayer.isoformat(), "hasta": self.hoy.isoformat()}
        normal = self.client.get("/api/salidas/", fechas).json()["resultados"]
        reciente = self.client.get("/api/salidas/", {**fechas, "orden": "reciente"}).json()["resultados"]
        self.assertIn(cancelada.pk, [r["id"] for r in normal])
        self.assertEqual([r["fecha"] for r in reciente], [self.hoy.isoformat(), ayer.isoformat()])

    @classmethod
    def setUpTestData(cls):
        cls.hoy = timezone.localdate()
        cls.usuario = get_user_model().objects.create_user(
            username="persona_a", password="Artificial-2026!"
        )
        cls.otro_usuario = get_user_model().objects.create_user(
            username="persona_b", password="Artificial-2026!"
        )
        cls.persona = Persona.objects.create(
            nombre="Persona artificial A",
            telefono="CONTACTO_PRIVADO_A",
            usuario=cls.usuario,
        )
        cls.otra = Persona.objects.create(
            nombre="Persona artificial B",
            telefono="CONTACTO_PRIVADO_B",
            usuario=cls.otro_usuario,
        )
        cls.lugar = Lugar.objects.create(
            nombre="Punto de prueba",
            direccion="ESQUINA_PUBLICA_FICTICIA",
            enlace="https://example.com/privado",
        )
        cls.territorio = Territorio.objects.create(
            codigo="Aislado", enlace_telefonos="https://example.com/telefonos"
        )
        cls.salida = Salida.objects.create(
            fecha=cls.hoy,
            hora="09:00",
            lugar=cls.lugar,
            conductor=cls.persona,
            estado="publicado",
            telefono_conductor="TELEFONO_PRIVADO",
            acceso_virtual="ACCESO_PRIVADO",
            notas_privadas="NOTA_PRIVADA",
        )
        cls.salida.territorios.add(cls.territorio)
        cls.borrador = Salida.objects.create(
            fecha=cls.hoy, hora="10:00", lugar=cls.lugar, conductor=cls.otra
        )
        cls.reunion = Reunion.objects.create(
            fecha=cls.hoy,
            hora="19:30",
            tipo="entre_semana",
            titulo="Reunión artificial",
            estado="publicado",
            acceso_virtual="REUNION_PRIVADA",
            usa_imagenes=True,
        )
        cls.parte = Parte.objects.create(
            reunion=cls.reunion,
            orden=2,
            titulo="Parte de prueba",
            texto="Texto libre\nSegunda línea",
        )
        Parte.objects.create(reunion=cls.reunion, orden=1, titulo="Primera parte")
        Asignacion.objects.create(parte=cls.parte, rol="Lector", persona=cls.persona)
        Apoyo.objects.create(reunion=cls.reunion, funcion="audio", persona=cls.persona)
        cls.grupo = Grupo.objects.create(
            nombre="Grupo artificial", superintendente=cls.persona
        )
        Integrante.objects.create(grupo=cls.grupo, persona=cls.persona)
        Limpieza.objects.create(
            inicio=cls.hoy - timedelta(days=2),
            fin=cls.hoy + timedelta(days=2),
            grupo=cls.grupo,
            estado="publicado",
        )
        cls.exhibidor = TurnoExhibidor.objects.create(
            fecha=cls.hoy,
            inicio="10:00",
            fin="12:00",
            lugar=cls.lugar,
            estado="publicado",
        )
        cls.exhibidor.participantes.add(cls.persona)
        Precursor.objects.create(persona=cls.persona, fecha_referencia=cls.hoy)
        Responsabilidad.objects.create(
            titulo="Responsabilidad de prueba", persona=cls.persona
        )
        RestriccionVisita.objects.create(
            territorio=cls.territorio, direccion="NO_LLEGAR_PRIVADO"
        )

    def dar_permiso(self, usuario, app, codename):
        usuario.user_permissions.add(
            Permission.objects.get(content_type__app_label=app, codename=codename)
        )

    def test_publico_no_expone_contactos_domicilios_restringidos_o_accesos(self):
        for path in (
            "salidas",
            "exhibidores",
            "reuniones",
            "grupos",
            "precursores",
            "responsabilidades",
            "territorios",
            "limpieza",
        ):
            r = self.client.get(f"/api/{path}/")
            self.assertEqual(r.status_code, 200)
            for secret in (
                "CONTACTO_PRIVADO",
                "TELEFONO_PRIVADO",
                "ACCESO_PRIVADO",
                "NOTA_PRIVADA",
                "REUNION_PRIVADA",
                "NO_LLEGAR_PRIVADO",
                "example.com",
            ):
                self.assertNotContains(r, secret)

    def test_direccion_encuentro_es_publica_pero_borrador_y_enlace_no(self):
        data = self.client.get("/api/salidas/").json()["resultados"]
        self.assertEqual(data[0]["direccion"], "ESQUINA_PUBLICA_FICTICIA")
        self.assertNotIn(self.borrador.pk, [r["id"] for r in data])
        self.assertNotIn("enlace", data[0])
        exhibidores = self.client.get("/api/exhibidores/").json()["resultados"]
        self.assertEqual(exhibidores[0]["direccion"], "ESQUINA_PUBLICA_FICTICIA")

    def test_telefonica_y_sin_lugar_no_muestran_direccion_presencial(self):
        self.salida.modalidad = "telefonica"
        self.salida.save()
        self.assertEqual(self.client.get("/api/salidas/").json()["resultados"][0]["direccion"], "")
        self.salida.modalidad = "presencial"
        self.salida.lugar = None
        self.salida.save()
        self.assertEqual(self.client.get("/api/salidas/").json()["resultados"][0]["direccion"], "")

    def test_pdf_direccion_publica_es_texto_y_no_marcado(self):
        import pypdfium2 as pdfium

        direccion = "Calle Ficticia & Otra <b>esquina</b>"
        self.lugar.direccion = direccion
        self.lugar.save(update_fields=["direccion"])
        respuesta = self.client.get("/api/salidas/pdf/")
        self.assertEqual(respuesta.status_code, 200)
        with pdfium.PdfDocument(respuesta.content) as documento:
            texto = "".join(p.get_textpage().get_text_range() for p in documento)
        self.assertIn(direccion, texto)
        self.assertNotIn("TELEFONO_PRIVADO", texto)

    def test_borradores_ocultos_y_cancelacion_visible(self):
        self.salida.estado = "cancelado"
        self.salida.save()
        data = self.client.get("/api/salidas/").json()["resultados"]
        self.assertEqual([r["id"] for r in data], [self.salida.pk])
        self.assertEqual(data[0]["estado"], "cancelado")

    def test_borradores_exigen_permiso_no_solo_staff(self):
        self.usuario.is_staff = True
        self.usuario.save()
        self.client.force_login(self.usuario)
        self.assertEqual(self.client.get("/api/borradores/").status_code, 403)
        self.dar_permiso(self.usuario, "predicacion", "view_salida")
        self.assertEqual(
            self.client.get("/api/borradores/").json()["resultados"][0]["id"],
            self.borrador.pk,
        )

    def test_privado_exige_permiso_especifico(self):
        url = f"/api/privado/salidas/{self.salida.pk}/"
        self.assertEqual(self.client.get(url).status_code, 403)
        self.client.force_login(self.usuario)
        self.assertEqual(self.client.get(url).status_code, 403)
        self.dar_permiso(self.usuario, "predicacion", "consultar_informacion_privada")
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        self.assertNotIn("direccion", response.json())
        self.assertEqual(response.json()["acceso_virtual"], "ACCESO_PRIVADO")
        self.assertEqual(
            self.client.get(f"/api/privado/salidas/{self.borrador.pk}/").status_code,
            404,
        )

    def test_permiso_predicacion_no_autoriza_reuniones(self):
        self.client.force_login(self.usuario)
        self.dar_permiso(self.usuario, "predicacion", "consultar_informacion_privada")
        url = f"/api/privado/reuniones/{self.reunion.pk}/"
        self.assertEqual(self.client.get(url).status_code, 403)
        self.dar_permiso(self.usuario, "reuniones", "consultar_acceso_virtual")
        self.assertEqual(
            self.client.get(url).json()["acceso_virtual"], "REUNION_PRIVADA"
        )

    def test_restricciones_solo_privadas(self):
        self.client.force_login(self.usuario)
        self.dar_permiso(self.usuario, "predicacion", "consultar_informacion_privada")
        self.assertContains(
            self.client.get(f"/api/privado/territorios/{self.territorio.pk}/"),
            "NO_LLEGAR_PRIVADO",
        )

    def test_ficha_deriva_identidad_de_sesion(self):
        self.assertEqual(self.client.get("/api/mi-ficha/").status_code, 403)
        self.client.force_login(self.usuario)
        response = self.client.get(
            f"/api/mi-ficha/?persona={self.otra.pk}&nombre=persona_b"
        )
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()["telefono"], "CONTACTO_PRIVADO_A")
        self.assertNotContains(response, "CONTACTO_PRIVADO_B")
        self.assertEqual(len(response.json()["asignaciones"]), 1)
        self.assertEqual(len(response.json()["salidas"]), 1)
        self.assertEqual(len(response.json()["apoyos"]), 1)
        self.assertEqual(len(response.json()["exhibidores"]), 1)

    def test_ficha_de_integrante_existe_antes_de_vincular_cuenta(self):
        integrante = Persona.objects.create(nombre="Integrante ficticio", telefono="CONTACTO_FICTICIO")
        pertenencia = Integrante.objects.create(grupo=self.grupo, persona=integrante)
        lista = f"/api/grupos/{self.grupo.pk}/fichas/"
        ficha = f"/api/fichas/{integrante.pk}/"
        self.assertEqual(self.client.get(lista).status_code, 403)
        self.assertEqual(self.client.get(ficha).status_code, 403)
        self.client.force_login(self.usuario)
        self.dar_permiso(self.usuario, "congregacion", "view_persona")
        self.assertEqual(self.client.get(ficha).status_code, 403)
        self.dar_permiso(self.usuario, "congregacion", "change_persona")
        self.assertIn({"persona_id": integrante.pk, "persona__nombre": integrante.nombre}, self.client.get(lista).json())
        respuesta = self.client.get(ficha)
        self.assertContains(respuesta, "CONTACTO_FICTICIO")
        self.assertIn("no-store", respuesta["Cache-Control"])
        self.assertFalse(respuesta.json()["cuenta_vinculada"])
        cuenta = get_user_model().objects.create_user("integrante_ficticio")
        integrante.usuario = cuenta
        integrante.save(update_fields=["usuario"])
        self.assertTrue(self.client.get(ficha).json()["cuenta_vinculada"])
        self.client.force_login(cuenta)
        self.assertContains(self.client.get("/api/mi-ficha/"), "CONTACTO_FICTICIO")
        self.assertEqual(self.client.get(ficha).status_code, 403)
        pertenencia.activo = False
        pertenencia.save(update_fields=["activo"])
        self.client.force_login(self.usuario)
        self.assertEqual(self.client.get(ficha).status_code, 404)

    def test_ficha_conserva_cancelacion_y_no_expone_asignaciones_en_borrador(self):
        self.client.force_login(self.usuario)
        self.reunion.estado = "cancelado"
        self.reunion.save()
        ficha = self.client.get("/api/mi-ficha/").json()
        self.assertEqual(ficha["asignaciones"][0]["estado"], "cancelado")
        self.assertEqual(ficha["apoyos"][0]["estado"], "cancelado")
        self.assertNotIn("REUNION_PRIVADA", str(ficha))
        self.reunion.estado = "borrador"
        self.reunion.save()
        ficha = self.client.get("/api/mi-ficha/").json()
        self.assertEqual(ficha["asignaciones"], [])
        self.assertEqual(ficha["apoyos"], [])

    def test_editor_personas_no_puede_cambiar_identidad_de_cuenta(self):
        self.usuario.is_staff = True
        self.usuario.save()
        for code in ("view_persona", "change_persona"):
            self.dar_permiso(self.usuario, "congregacion", code)
        self.client.force_login(self.usuario)
        response = self.client.post(
            f"/admin/congregacion/persona/{self.otra.pk}/change/",
            {
                "version_admin": self.client.get(
                    f"/admin/congregacion/persona/{self.otra.pk}/change/"
                )
                .context["adminform"]
                .form["version_admin"]
                .value(),
                "nombre": self.otra.nombre,
                "activo": "on",
                "usuario": self.usuario.pk,
                "_save": "Guardar",
            },
        )
        self.assertEqual(response.status_code, 302)
        self.otra.refresh_from_db()
        self.assertEqual(self.otra.usuario_id, self.otro_usuario.pk)

    def test_ficha_inactiva_o_sin_vinculo_no_disponible(self):
        self.persona.activo = False
        self.persona.save()
        self.client.force_login(self.usuario)
        self.assertEqual(self.client.get("/api/mi-ficha/").status_code, 404)

    def test_pertenencia_anterior_se_conserva_sin_publicarse_como_actual(self):
        membership = Integrante.objects.get(grupo=self.grupo, persona=self.persona)
        membership.activo = False
        membership.save()
        response = self.client.get("/api/grupos/")
        self.assertEqual(response.json()["resultados"][0]["integrantes"], [])
        self.client.force_login(self.usuario)
        self.assertEqual(self.client.get("/api/mi-ficha/").json()["grupos"], [])
        self.assertTrue(Integrante.objects.filter(pk=membership.pk).exists())

    def test_programa_preserva_orden_texto_e_imagenes(self):
        r = self.client.get("/api/reuniones/").json()["resultados"][0]
        self.assertEqual([p["orden"] for p in r["partes"]], [1, 2])
        self.assertIn("\n", r["partes"][1]["texto"])
        self.assertTrue(r["usa_imagenes"])

    def test_siguiente_reunion_omite_canceladas_y_borradores(self):
        self.reunion.estado = "cancelado"
        self.reunion.save()
        tomorrow = self.hoy + timedelta(days=1)
        Reunion.objects.create(
            fecha=tomorrow, hora="09:00", tipo="entre_semana", titulo="Borrador próximo"
        )
        Reunion.objects.create(
            fecha=tomorrow,
            hora="10:00",
            tipo="entre_semana",
            titulo="Próxima publicada",
            estado="publicado",
        )
        self.assertEqual(
            self.client.get("/api/reuniones/siguiente/?tipo=entre_semana").json()[
                "fecha"
            ],
            str(tomorrow),
        )
        self.assertIsNone(
            self.client.get("/api/reuniones/siguiente/?tipo=publica").json()["fecha"]
        )
        self.assertEqual(
            self.client.get("/api/reuniones/siguiente/?tipo=invalido").status_code, 400
        )

    def test_datos_personales_no_se_almacenan_en_cache(self):
        self.client.force_login(self.usuario)
        response = self.client.get("/api/mi-ficha/")
        self.assertIn("no-store", response["Cache-Control"])
        self.dar_permiso(self.usuario, "predicacion", "consultar_informacion_privada")
        response = self.client.get(f"/api/privado/salidas/{self.salida.pk}/")
        self.assertIn("no-store", response["Cache-Control"])

    def test_mas_de_una_reunion_por_fecha(self):
        Reunion.objects.create(
            fecha=self.hoy,
            hora="10:00",
            tipo="publica",
            titulo="Otra reunión",
            estado="publicado",
        )
        self.assertEqual(self.client.get("/api/reuniones/").json()["total"], 2)
        self.assertEqual(
            self.client.get("/api/reuniones/?tipo=publica").json()["total"], 1
        )

    def test_consulta_historica_no_borra_registros(self):
        yesterday = self.hoy - timedelta(days=1)
        self.salida.fecha = yesterday
        self.salida.save()
        self.assertEqual(self.client.get("/api/salidas/").json()["total"], 0)
        self.assertEqual(
            self.client.get(
                f"/api/salidas/?desde={yesterday}&hasta={yesterday}"
            ).json()["total"],
            1,
        )

    def test_fechas_pagina_y_tipo_invalidos(self):
        for query in (
            "desde=mal",
            "desde=2026-12-01&hasta=2026-01-01",
            "desde=2020-01-01&hasta=2026-12-31",
            "pagina=0",
            "pagina=no",
        ):
            self.assertEqual(self.client.get(f"/api/salidas/?{query}").status_code, 400)
        self.assertEqual(
            self.client.get("/api/reuniones/?tipo=desconocido").status_code, 400
        )

    def test_limpieza_incluye_semana_que_solapa(self):
        self.assertEqual(
            self.client.get(f"/api/limpieza/?desde={self.hoy}&hasta={self.hoy}").json()[
                "total"
            ],
            1,
        )

    def test_paginacion_sin_perder_registros(self):
        Salida.objects.bulk_create(
            [
                Salida(
                    fecha=self.hoy,
                    hora="15:00",
                    lugar=self.lugar,
                    conductor=self.persona,
                    estado="publicado",
                )
                for _ in range(51)
            ]
        )
        first = self.client.get("/api/salidas/").json()
        second = self.client.get("/api/salidas/?pagina=2").json()
        self.assertEqual(first["total"], 52)
        self.assertTrue(first["hay_mas"])
        self.assertEqual(len(first["resultados"]) + len(second["resultados"]), 52)
        self.assertFalse(
            set(r["id"] for r in first["resultados"])
            & set(r["id"] for r in second["resultados"])
        )

    def test_descarga_pdf_y_periodo_invalido(self):
        response = self.client.get("/api/salidas/pdf/")
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response["Content-Type"], "application/pdf")
        self.assertTrue(response.content.startswith(b"%PDF-"))
        self.assertIn("attachment", response["Content-Disposition"])
        self.assertEqual(
            self.client.get("/api/salidas/pdf/?desde=mal").status_code, 400
        )

    def test_personas_y_lugares_referenciados_protegidos(self):
        with self.assertRaises(ProtectedError):
            self.persona.delete()
        with self.assertRaises(ProtectedError):
            self.lugar.delete()

    def test_reglas_de_periodo_y_asignacion(self):
        self.salida.auxiliar = self.persona
        with self.assertRaises(ValidationError):
            self.salida.full_clean()
        obj = TurnoExhibidor(
            fecha=self.hoy, inicio="12:00", fin="10:00", lugar=self.lugar
        )
        with self.assertRaises(ValidationError):
            obj.full_clean()
        obj = Limpieza(
            inicio=self.hoy, fin=self.hoy - timedelta(days=1), grupo=self.grupo
        )
        with self.assertRaises(ValidationError):
            obj.full_clean()

    def test_geometria_y_codigo_textual(self):
        validar_geometria(
            {
                "type": "Polygon",
                "coordinates": [[[-56, -34], [-55, -34], [-55, -33], [-56, -34]]],
            }
        )
        for value in (
            {"type": "Point", "coordinates": [0, 0]},
            {"type": "Polygon", "coordinates": [[[0, 0], [1, 1], [2, 2]]]},
            {"type": "Polygon", "coordinates": [[[999, 0], [1, 1], [2, 2], [999, 0]]]},
        ):
            with self.assertRaises(ValidationError):
                validar_geometria(value)
        self.territorio.full_clean()

    def test_manzanas_identidad_por_territorio_y_trabajo(self):
        other = Territorio.objects.create(codigo="Otro")
        first = Manzana.objects.create(territorio=self.territorio, etiqueta="A")
        second = Manzana.objects.create(territorio=other, etiqueta="A")
        form = TrabajoForm(
            data={
                "territorio": self.territorio.pk,
                "fecha": self.hoy,
                "manzanas": [second.pk],
            }
        )
        self.assertFalse(form.is_valid())
        self.assertIn("manzanas", form.errors)
        form = TrabajoForm(
            data={
                "territorio": self.territorio.pk,
                "fecha": self.hoy,
                "manzanas": [first.pk],
            }
        )
        self.assertTrue(form.is_valid(), form.errors)

    def test_api_funcional_no_admite_escrituras(self):
        self.assertEqual(self.client.post("/api/salidas/", {}).status_code, 405)

    def test_editor_limitado_admin_y_csrf(self):
        self.usuario.is_staff = True
        self.usuario.save()
        for code in ("view_salida", "add_salida", "change_salida"):
            self.dar_permiso(self.usuario, "predicacion", code)
        for code in ("view_persona",):
            self.dar_permiso(self.usuario, "congregacion", code)
        self.dar_permiso(self.usuario, "predicacion", "view_lugar")
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.usuario)
        self.assertEqual(client.get("/admin/predicacion/salida/").status_code, 200)
        self.assertEqual(
            client.get("/admin/congregacion/persona/add/").status_code, 403
        )
        self.assertEqual(
            client.post("/admin/predicacion/salida/add/", {}).status_code, 403
        )
        response = client.get("/admin/predicacion/salida/add/")
        token = client.cookies["csrftoken"].value
        data = {
            "fecha": str(self.hoy),
            "hora": "15:00",
            "modalidad": "presencial",
            "lugar": self.lugar.pk,
            "conductor": self.persona.pk,
            "estado": "borrador",
            "_save": "Guardar",
        }
        response = client.post(
            "/admin/predicacion/salida/add/", data, HTTP_X_CSRFTOKEN=token
        )
        self.assertEqual(response.status_code, 302)
        self.assertTrue(Salida.objects.filter(hora="15:00", estado="borrador").exists())
