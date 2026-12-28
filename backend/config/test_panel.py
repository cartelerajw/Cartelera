from io import BytesIO

import pypdfium2 as pdfium
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.contrib.admin.models import LogEntry
from django.test import Client, TestCase
from django.core.files.uploadedfile import SimpleUploadedFile
from congregacion.models import Grupo, Integrante, ListaHabilitados, Persona, TipoNombramiento
from predicacion.models import Lugar, Salida, Territorio, Manzana, TrabajoTerritorial
from reuniones.models import Reunion
from .panel import MODULOS, formulario


class PanelTests(TestCase):
    def test_lote_nombramientos_permisos_versiones_y_auditoria(self):
        self.permisos("congregacion", "view_persona")
        url = "/api/panel/personas/"
        segunda = Persona.objects.create(nombre="Segunda", email="privado@example.test", usuario=self.user)
        def seleccion():
            return [{"id": p["id"], "version": p["version"]} for p in self.client.get(url).json()["registros"]]
        def enviar(personas, **extra):
            datos = {"personas": personas, "nombramiento": "anciano", "etiqueta": "Anciano", **extra}
            return self.client.post(url + "nombramiento/", datos, content_type="application/json", **self.headers)
        lote = seleccion()
        self.assertEqual(enviar(lote).status_code, 403)
        self.permisos("congregacion", "change_persona")
        self.assertEqual(self.client.post(url + "nombramiento/", {}).status_code, 403)
        for invalida in [[], lote * 2, [None], [{"id": True, "version": "x"}], lote * 101]:
            self.assertEqual(enviar(invalida).status_code, 400)
        self.assertEqual(enviar(lote, activo=False).status_code, 400)
        self.assertEqual(enviar(lote, etiqueta="otro").status_code, 409)
        segunda.telefono = "ficticio"
        segunda.save()
        self.assertEqual(enviar(lote).status_code, 409)
        self.assertFalse(Persona.objects.exclude(nombramiento="").exists())
        self.assertFalse(LogEntry.objects.exists())
        self.assertEqual(enviar(seleccion()).json(), {"actualizadas": 2})
        self.assertEqual(enviar(seleccion()).json(), {"actualizadas": 0})
        self.assertEqual(LogEntry.objects.filter(user=self.user, action_flag=2).count(), 2)
        segunda.refresh_from_db()
        self.assertEqual((segunda.telefono, segunda.email, segunda.usuario_id, segunda.nombramiento),
                         ("ficticio", "privado@example.test", self.user.pk, "anciano"))
        self.assertEqual(enviar(lote).status_code, 409)
        self.assertEqual(enviar(seleccion(), nombramiento="ninguno", etiqueta="Sin nombramiento").status_code, 200)

    def test_catalogo_solo_superusuario_desactiva_sin_borrar(self):
        from reuniones.habilitaciones import error_habilitacion
        url = "/api/panel/nombramientos/"
        def enviar(ruta, datos):
            return self.client.post(ruta, datos, content_type="application/json", **self.headers)
        datos = {"nombre": "Ejemplo", "activo": True}
        self.assertEqual(self.client.get(url).status_code, 403)
        self.assertEqual(enviar(url, datos).status_code, 403)
        self.assertNotIn("nombramientos", [t["id"] for t in self.client.get("/api/panel/").json()["tareas"]])
        self.user.is_superuser = True
        self.user.save()
        nuevo = enviar(url, datos).json()["registro"]
        self.assertEqual(enviar(url, dict(datos, nombre=" EJEMPLO ")).status_code, 400)
        self.assertEqual(enviar(url, dict(datos, codigo="anciano")).status_code, 400)
        codigo = TipoNombramiento.objects.get(pk=nuevo["id"]).codigo
        personas = "/api/panel/personas/"
        ficha = self.client.get(personas).json()["registros"][0]
        lote = {"personas": [{"id": ficha["id"], "version": ficha["version"]}],
                "nombramiento": codigo, "etiqueta": "Ejemplo"}
        reglas = "/api/panel/requisitos-puestos/"
        regla = {"tipo": "publica", "rol": "lector", "requisito": codigo}
        self.assertEqual(enviar(reglas, regla).status_code, 201)
        self.assertTrue(error_habilitacion("publica", "lector", self.persona))
        self.assertEqual(enviar(personas + "nombramiento/", lote).status_code, 200)
        cambio = self.client.put(f"{url}{nuevo['id']}/", {"nombre": "Otro", "activo": False},
                                 HTTP_IF_MATCH=nuevo["version"], content_type="application/json", **self.headers)
        self.assertEqual(cambio.status_code, 200)
        self.persona.refresh_from_db()
        self.assertEqual(self.persona.nombramiento, codigo)
        self.assertIsNone(error_habilitacion("publica", "lector", self.persona))
        self.assertTrue(error_habilitacion("entre_semana", "presidente", self.persona))
        self.assertEqual(enviar(personas + "nombramiento/", lote).status_code, 409)
        self.assertEqual(enviar(personas, {"nombre": "Otra", "nombramiento": codigo}).status_code, 400)
        self.assertEqual(enviar(reglas, dict(regla, rol="otro")).status_code, 400)
        ficha = self.client.get(personas).json()["registros"][0]
        respuesta = self.client.put(f"{personas}{ficha['id']}/", dict(ficha["datos"], nombre="Nuevo"),
                                    HTTP_IF_MATCH=ficha["version"], content_type="application/json", **self.headers)
        self.assertEqual(respuesta.status_code, 200)

    def test_orden_personas_en_todo_el_catalogo(self):
        self.permisos("congregacion", "view_persona")
        url = "/api/panel/personas/"
        Persona.objects.bulk_create([
            Persona(nombre="Ágata", nombramiento="ninguno"),
            Persona(nombre="Óscar", activo=False, nombramiento="anciano"),
            Persona(nombre="Ñandú", nombramiento="siervo_ministerial"),
            Persona(nombre="nuria", nombramiento="anciano"),
        ])

        def titulos(**params):
            respuesta = self.client.get(url, params)
            self.assertEqual(respuesta.status_code, 200)
            return [obj["titulo"] for obj in respuesta.json()["registros"]]

        self.assertEqual(titulos(), ["Ágata", "nuria", "Ñandú", "Óscar", self.persona.nombre])
        self.assertEqual(titulos(orden="-nombre"), titulos()[::-1])
        self.assertEqual(titulos(orden="nombramiento"), ["nuria", "Óscar", "Ñandú", "Ágata", self.persona.nombre])
        self.assertEqual(titulos(orden="activas")[-1], "Óscar")
        self.assertEqual(titulos(orden="inactivas")[0], "Óscar")
        self.assertEqual(titulos(orden="recientes")[0], "nuria")
        self.assertEqual(self.client.get(url, {"orden": "telefono"}).status_code, 400)
        Persona.objects.bulk_create([Persona(nombre=f"Ficha {i:02d}") for i in range(55, 0, -1)])
        self.assertEqual(titulos(buscar="Ficha", pagina=2), [f"Ficha {i}" for i in range(51, 56)])
        self.assertEqual(titulos(buscar="Ficha", orden="-nombre")[0], "Ficha 55")

    def test_baja_y_vigencia_de_anuncio_tambien_ocultan_el_pdf(self):
        from datetime import timedelta
        from django.utils import timezone
        from organizacion.models import Anuncio

        self.permisos("organizacion", "view_anuncio", "change_anuncio", "publicar_anuncio")
        hoy = timezone.localdate()
        anuncio = Anuncio.objects.create(
            titulo="Anuncio temporal", contenido="Aviso", fecha=hoy,
            visible_hasta=hoy, estado="publicado", pdf_nombre="prueba.pdf",
            pdf_datos=b"PDF de prueba para comprobar acceso",
        )
        visitante = Client()
        pdf = f"/api/anuncios/{anuncio.pk}/pdf/"
        url = f"/api/panel/anuncios/{anuncio.pk}/"
        ficha = "/api/panel/anuncios/"

        def guardar(**cambios):
            registro = self.client.get(ficha, {"registro": anuncio.pk}).json()["registros"][0]
            return self.client.put(
                url, {**registro["datos"], **cambios}, content_type="application/json",
                HTTP_IF_MATCH=registro["version"], **self.headers,
            )

        self.assertEqual(visitante.get(pdf).status_code, 200)
        self.assertEqual(guardar(visible_hasta=str(hoy - timedelta(days=1))).status_code, 400)
        self.assertEqual(guardar(estado="cancelado").status_code, 200)
        self.assertEqual(visitante.get(pdf).status_code, 404)
        self.assertEqual(visitante.get("/api/anuncios/").json()["resultados"], [])
        bajas = self.client.get(ficha, {"estado": "cancelado"}).json()["registros"]
        self.assertEqual([r["id"] for r in bajas], [anuncio.pk])
        self.assertEqual(guardar(
            estado="publicado", fecha=str(hoy - timedelta(days=2)),
            visible_hasta=str(hoy - timedelta(days=1)),
        ).status_code, 200)
        self.assertEqual(visitante.get(pdf, {"vista": "1"}).status_code, 404)
        self.assertEqual(visitante.get("/api/anuncios/").json()["resultados"], [])
        self.assertEqual(guardar(visible_hasta="").status_code, 200)
        self.assertEqual(visitante.get(pdf).status_code, 200)

    def test_importar_pdf_externo_solo_consulta_el_recurso_autorizado(self):
        from unittest.mock import patch
        from organizacion.models import Anuncio

        url = "/api/panel/anuncios/importar-pdf/"
        enlace = "https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf"
        datos = {"enlace": enlace, "existente": True}
        with patch("config.panel.HTTPSConnection") as conexion:
            self.assertEqual(self.client.post(url, datos, content_type="application/json", **self.headers).status_code, 403)
            self.permisos("organizacion", "view_anuncio", "change_anuncio")
            self.assertEqual(self.client.post(url, datos, content_type="application/json").status_code, 403)
            self.assertEqual(self.client.post(url, {**datos, "enlace": "https://example.test/otro.pdf"}, content_type="application/json", **self.headers).status_code, 400)
            conexion.assert_not_called()
            respuesta_remota = conexion.return_value.getresponse.return_value
            respuesta_remota.status = 200
            respuesta_remota.headers.get_content_type.return_value = "application/pdf"
            with pdfium.PdfDocument.new() as documento:
                documento.new_page(200, 200).close()
                archivo = BytesIO()
                documento.save(archivo)
            respuesta_remota.read.return_value = archivo.getvalue()
            respuesta = self.client.post(url, datos, content_type="application/json", **self.headers)
            self.assertEqual(respuesta.status_code, 200)
            self.assertEqual(respuesta.content, archivo.getvalue())
            conexion.assert_called_once_with("www.w3.org", timeout=5)
            self.assertFalse(Anuncio.objects.exists())

    def test_publica_borradores_de_distintos_modulos_con_sus_reglas(self):
        from congregacion.models import Grupo
        from organizacion.models import Agasajo, Limpieza
        from predicacion.models import TurnoExhibidor
        from reuniones.models import Parte

        grupo = Grupo.objects.create(nombre="Grupo ficticio")
        vm = Reunion.objects.create(
            titulo="Reunión ficticia", fecha="2026-10-23", hora="19:30", tipo="entre_semana",
        )
        Parte.objects.create(reunion=vm, titulo="Actividad ficticia", orden=3)
        publica = Reunion.objects.create(
            titulo="Otra reunión", fecha="2026-10-25", hora="10:00", tipo="publica",
        )
        salida = Salida.objects.create(
            fecha="2026-10-25", hora="10:00", lugar=self.lugar, conductor=self.persona,
            notas_privadas="Nota ficticia restringida",
        )
        territorio = Territorio.objects.create(codigo="TEST")
        salida.territorios.add(territorio)
        limpieza = Limpieza.objects.create(inicio="2026-10-19", fin="2026-10-25", grupo=grupo)
        agasajo = Agasajo.objects.create(fecha="2026-10-25", grupo=grupo)
        turno = TurnoExhibidor.objects.create(fecha="2026-10-25", inicio="10:00", fin="11:00", lugar=self.lugar)
        self.permisos("reuniones", "view_reunion", "change_reunion", "publicar_reunion", *(
            f"{accion}_{modelo}"
            for modelo in ("parte", "asignacion", "apoyo")
            for accion in ("view", "add", "change")
        ))
        self.permisos("predicacion", "view_salida", "change_salida", "view_lugar", "view_territorio", "view_turnoexhibidor", "change_turnoexhibidor")
        self.permisos("congregacion", "view_persona", "view_grupo")
        self.permisos("organizacion", "view_limpieza", "change_limpieza", "view_agasajo", "change_agasajo")
        self.permisos("organizacion", "publicar_limpieza", "publicar_agasajo")
        self.permisos("predicacion", "publicar_salida", "publicar_turnoexhibidor")

        def publicar(modulo, tipo=""):
            url = f"/api/panel/{modulo}/"
            respuesta = self.client.get(url, {"estado": "borrador", **({"tipo": tipo} if tipo else {})})
            self.assertEqual(respuesta.status_code, 200)
            registros = respuesta.json()["registros"]
            self.assertEqual(len(registros), 1)
            borradores = [{"id": r["id"], "version": r.get("version_publicacion", r["version"])} for r in registros]
            return self.client.post(f"{url}publicar/", {"borradores": borradores}, content_type="application/json", **self.headers)

        self.assertEqual(publicar("reuniones", "publica").status_code, 400)
        for modulo, obj, tipo in (
            ("reuniones", vm, "entre_semana"), ("salidas", salida, ""),
            ("limpieza", limpieza, ""), ("agasajo", agasajo, ""), ("exhibidores", turno, ""),
        ):
            with self.subTest(modulo=modulo):
                respuesta = publicar(modulo, tipo)
                self.assertEqual(respuesta.status_code, 200, respuesta.content)
                obj.refresh_from_db()
                self.assertEqual(obj.estado, "publicado")
        publica.refresh_from_db()
        self.assertEqual(publica.estado, "borrador")
        self.assertEqual(vm.partes.get().orden, 3)
        self.assertEqual(salida.notas_privadas, "Nota ficticia restringida")

    def test_publicar_anuncios_en_lote_valida_todos_y_respeta_versiones(self):
        from organizacion.models import Anuncio

        url = "/api/panel/anuncios/publicar/"
        primero = Anuncio.objects.create(titulo="Primero", contenido="Aviso")
        segundo = Anuncio.objects.create(titulo="Segundo")
        self.permisos("organizacion", "view_anuncio")
        self.assertEqual(self.client.post(url, {}, content_type="application/json", **self.headers).status_code, 403)
        self.permisos("organizacion", "change_anuncio", "publicar_anuncio")

        def obtener_seleccion():
            respuesta = self.client.get("/api/panel/anuncios/?estado=borrador")
            return {"anuncios": [
                {"id": r["id"], "version": r["version"]} for r in respuesta.json()["registros"]
            ]}

        seleccion = obtener_seleccion()
        self.assertEqual(self.client.post(url, seleccion, content_type="application/json").status_code, 403)
        self.assertEqual(self.client.post(url, seleccion, content_type="application/json", **self.headers).status_code, 400)
        primero.refresh_from_db()
        self.assertEqual(primero.estado, "borrador")
        segundo.contenido = "Aviso corregido"
        segundo.save()
        self.assertEqual(self.client.post(url, seleccion, content_type="application/json", **self.headers).status_code, 409)
        respuesta = self.client.post(url, obtener_seleccion(), content_type="application/json", **self.headers)
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertEqual(respuesta.json()["publicados"], 2)
        self.assertEqual(Anuncio.objects.filter(estado="publicado").count(), 2)
        self.assertEqual(LogEntry.objects.filter(user=self.user, action_flag=2).count(), 2)

    def test_vista_de_borradores_de_anuncios_requiere_edicion(self):
        from django.utils import timezone
        from organizacion.models import Anuncio

        fecha = timezone.localdate()
        borrador = Anuncio.objects.create(titulo="Borrador", fecha=fecha)
        publicado = Anuncio.objects.create(
            titulo="Publicado", contenido="Aviso público", fecha=fecha, estado="publicado"
        )
        url = "/api/panel/anuncios/?estado=borrador"
        visitante = Client()
        self.assertEqual(visitante.get(url).status_code, 403)
        self.permisos("organizacion", "view_anuncio", "add_anuncio")
        self.assertEqual(self.client.get(url).status_code, 403)

        self.permisos("organizacion", "change_anuncio")
        respuesta = self.client.get(url)
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual([r["id"] for r in respuesta.json()["registros"]], [borrador.pk])
        carteleras = visitante.get("/api/anuncios/").json()
        self.assertEqual([r["id"] for r in carteleras["resultados"]], [publicado.pk])

    def test_pdf_de_anuncio_se_guarda_y_solo_se_descarga_al_publicar(self):
        from organizacion.models import Anuncio

        self.permisos("organizacion", "view_anuncio", "add_anuncio", "change_anuncio", "publicar_anuncio")
        url = "/api/panel/anuncios/"
        with pdfium.PdfDocument.new() as documento:
            pagina = documento.new_page(200, 200)
            pagina.close()
            buffer = BytesIO()
            documento.save(buffer)
        pdf = buffer.getvalue()
        datos = {"titulo": "Aviso de prueba", "fecha": "2026-10-18", "estado": "borrador"}
        falso = self.client.post(url, {
            **datos, "archivo_pdf": SimpleUploadedFile("danado.pdf", b"%PDF-1.4\n%%EOF\n"),
        }, **self.headers)
        self.assertEqual(falso.status_code, 400)
        respuesta = self.client.post(url, {**datos, "archivo_pdf": SimpleUploadedFile("aviso.pdf", pdf)}, **self.headers)
        self.assertEqual(respuesta.status_code, 201, respuesta.content)
        registro = respuesta.json()["registro"]
        self.assertEqual(registro["pdf_nombre"], "aviso.pdf")
        anuncio = Anuncio.objects.get(pk=registro["id"])
        descarga = f"/api/anuncios/{anuncio.pk}/pdf/"
        self.assertEqual(Client().get(descarga).status_code, 404)
        self.assertEqual(Client().get(descarga, {"vista": "1"}).status_code, 404)
        respuesta = self.client.put(
            f"{url}{anuncio.pk}/", {**datos, "estado": "publicado"},
            content_type="application/json", HTTP_IF_MATCH=registro["version"], **self.headers,
        )
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        publico = Client().get(descarga)
        self.assertEqual(publico.status_code, 200)
        self.assertEqual(b"".join(publico.streaming_content), pdf)
        self.assertIn("attachment", publico["Content-Disposition"])
        vista = Client().get(descarga, {"vista": "1"})
        self.assertEqual(vista.status_code, 200)
        self.assertIn("inline", vista["Content-Disposition"])
        self.assertEqual(vista["X-Frame-Options"], "SAMEORIGIN")
        self.assertEqual(b"".join(vista.streaming_content), pdf)

    def preparar_reunion_base(self):
        self.permisos(
            "reuniones", "view_reunion", "add_reunion", "view_parte", "add_parte"
        )
        self.permisos("reuniones", "view_asignacion", "add_asignacion")
        reunion = Reunion.objects.create(
            fecha="2026-10-12",
            hora="19:00",
            tipo="entre_semana",
            titulo="Tema anterior",
            estado="publicado",
            acceso_virtual="ACCESO_PRIVADO_ANTERIOR",
        )
        from reuniones.models import Parte, Asignacion, Apoyo

        parte = Parte.objects.create(
            reunion=reunion,
            orden=3,
            seccion="Sección fija",
            titulo="Tema por revisar",
            texto="Texto anterior",
        )
        Asignacion.objects.create(parte=parte, rol="Lector", persona=self.persona)
        Apoyo.objects.create(reunion=reunion, funcion="audio", persona=self.persona)
        data = {
            "fecha": "2026-10-19",
            "hora": "19:00",
            "tipo": "entre_semana",
            "titulo": "Nuevo tema",
            "estado": "borrador",
        }
        return reunion, data

    def test_reutilizar_reunion_conserva_formato_sin_personas_ni_accesos(self):
        anterior, data = self.preparar_reunion_base()
        response = self.client.post(
            f"/api/panel/reuniones/?base={anterior.pk}",
            data,
            content_type="application/json",
            **self.headers,
        )
        self.assertEqual(response.status_code, 201, response.content)
        nueva = Reunion.objects.get(pk=response.json()["registro"]["id"])
        self.assertEqual(nueva.estado, "borrador")
        self.assertEqual(nueva.acceso_virtual, "")
        self.assertEqual(
            list(nueva.partes.values_list("orden", "seccion", "titulo", "texto")),
            [(3, "Sección fija", "", "")],
        )
        self.assertEqual(nueva.partes.first().asignaciones.count(), 1)
        self.assertIsNone(nueva.partes.first().asignaciones.first().persona_id)
        self.assertEqual(nueva.apoyos.count(), 0)
        anterior.refresh_from_db()
        self.assertEqual(anterior.titulo, "Tema anterior")
        self.assertEqual(anterior.partes.first().asignaciones.count(), 1)
        self.assertEqual(
            self.client.get("/api/reuniones/?desde=2026-10-19&hasta=2026-10-19").json()[
                "total"
            ],
            0,
        )

    def test_base_exige_nueva_fecha_mismo_tipo_y_borrador(self):
        anterior, data = self.preparar_reunion_base()
        for cambios, campo in [
            ({"fecha": "2026-10-12"}, "fecha"),
            ({"estado": "publicado"}, "estado"),
            ({"tipo": "publica"}, "tipo"),
        ]:
            response = self.client.post(
                f"/api/panel/reuniones/?base={anterior.pk}",
                dict(data, **cambios),
                content_type="application/json",
                **self.headers,
            )
            self.assertEqual(response.status_code, 400)
            self.assertIn(campo, response.json()["errores"])
        self.assertEqual(Reunion.objects.count(), 1)

    def test_base_reunion_exige_permiso_de_partes_y_csrf(self):
        anterior, data = self.preparar_reunion_base()
        self.user.user_permissions.remove(Permission.objects.get(codename="add_parte"))
        self.assertEqual(
            self.client.post(
                f"/api/panel/reuniones/?base={anterior.pk}",
                data,
                content_type="application/json",
                **self.headers,
            ).status_code,
            403,
        )
        self.permisos("reuniones", "add_parte")
        self.assertEqual(
            self.client.post(
                f"/api/panel/reuniones/?base={anterior.pk}",
                data,
                content_type="application/json",
            ).status_code,
            403,
        )
        self.assertEqual(Reunion.objects.count(), 1)

    def test_base_salida_no_modifica_el_programa_anterior(self):
        self.habilitar_salidas()
        original = Salida.objects.create(
            fecha="2026-10-12",
            hora="09:00",
            modalidad="presencial",
            lugar=self.lugar,
            conductor=self.persona,
            telefono_conductor="CONTACTO_ANTERIOR",
            estado="publicado",
        )
        data = self.datos_salida()
        data.update(fecha="2026-10-19", telefono_conductor="")
        response = self.client.post(
            f"/api/panel/salidas/?base={original.pk}",
            data,
            content_type="application/json",
            **self.headers,
        )
        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(response.json()["registro"]["datos"]["telefono_conductor"], "")
        original.refresh_from_db()
        self.assertEqual(original.estado, "publicado")
        self.assertEqual(original.telefono_conductor, "CONTACTO_ANTERIOR")

    def test_base_inexistente_o_no_valida(self):
        self.habilitar_salidas()
        self.assertEqual(
            self.client.post(
                "/api/panel/salidas/?base=no-valido",
                self.datos_salida(),
                content_type="application/json",
                **self.headers,
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.post(
                "/api/panel/salidas/?base=999999",
                self.datos_salida(),
                content_type="application/json",
                **self.headers,
            ).status_code,
            404,
        )
        self.assertFalse(Salida.objects.exists())

    def test_creacion_y_edicion_de_todas_las_tareas(self):
        self.user.is_superuser = True
        self.user.save()
        creados = {}

        def guardar(nombre, data):
            response = self.client.post(
                f"/api/panel/{nombre}/",
                data,
                content_type="application/json",
                **self.headers,
            )
            self.assertEqual(response.status_code, 201, (nombre, response.content))
            registro = response.json()["registro"]
            creados[nombre] = registro["id"]
            response = self.client.put(
                f"/api/panel/{nombre}/{registro['id']}/",
                registro["datos"],
                content_type="application/json",
                HTTP_IF_MATCH=registro["version"],
                **self.headers,
            )
            self.assertEqual(response.status_code, 200, (nombre, response.content))
            return registro["id"]

        persona = guardar("personas", {"nombre": "Persona artificial", "activo": True})
        guardar("congregaciones", {"nombre": "Congregación artificial"})
        guardar("nombramientos", {"nombre": "Nombramiento de ejemplo", "activo": True})
        guardar("habilitados", {"rol": "predicacion.conductor", "personas": [persona]})
        guardar("requisitos-puestos", {"tipo": "publica", "rol": "Lector", "requisito": "nombrado"})
        lugar = guardar("lugares", {"nombre": "Lugar artificial", "uso": "ambos", "activo": True})
        grupo = guardar(
            "grupos",
            {"nombre": "Grupo artificial", "superintendente": persona, "activo": True},
        )
        guardar("integrantes", {"grupo": grupo, "persona": persona, "activo": True})
        guardar("agasajo", {"fecha": "2026-10-18", "grupo": grupo, "estado": "borrador"})
        guardar("anuncios", {"titulo": "Aviso ficticio", "contenido": "Texto ficticio", "fecha": "2026-10-18", "estado": "borrador"})
        territorio = guardar(
            "territorios", {"codigo": "ENSAYO", "color": "#163f5c", "activo": True}
        )
        manzana = guardar(
            "manzanas",
            {
                "territorio": territorio,
                "etiqueta": "1",
                "longitud": -56.1,
                "latitud": -34.8,
            },
        )
        guardar(
            "trabajos",
            {
                "territorio": territorio,
                "fecha": "2026-10-12",
                "manzanas": [manzana],
                "terminado": False,
            },
        )
        guardar(
            "restricciones",
            {
                "territorio": territorio,
                "direccion": "Domicilio artificial",
                "activo": True,
            },
        )
        guardar(
            "salidas",
            {
                "fecha": "2026-10-12",
                "hora": "09:00",
                "modalidad": "presencial",
                "lugar": lugar,
                "conductor": persona,
                "territorios": [territorio],
                "estado": "borrador",
            },
        )
        guardar(
            "exhibidores",
            {
                "fecha": "2026-10-12",
                "inicio": "10:00",
                "fin": "12:00",
                "lugar": lugar,
                "participantes": [persona],
                "estado": "borrador",
            },
        )
        reunion = guardar(
            "reuniones",
            {
                "fecha": "2026-10-12",
                "hora": "19:00",
                "tipo": "entre_semana",
                "titulo": "Reunión artificial",
                "estado": "borrador",
            },
        )
        parte = guardar(
            "partes", {"reunion": reunion, "orden": 1, "titulo": "Parte artificial"}
        )
        guardar("asignaciones", {"parte": parte, "rol": "Lector", "persona": persona})
        guardar("apoyos", {"reunion": reunion, "funcion": "audio", "persona": persona})
        guardar(
            "limpieza",
            {
                "inicio": "2026-10-12",
                "fin": "2026-10-18",
                "grupo": grupo,
                "estado": "borrador",
            },
        )
        guardar(
            "precursores",
            {
                "persona": persona,
                "tipo": "regular",
                "fecha_referencia": "2026-10-12",
                "activo": True,
            },
        )
        guardar(
            "responsabilidades",
            {"titulo": "Tarea artificial", "persona": persona, "activo": True},
        )
        guardar(
            "campanias",
            {
                "nombre": "Campaña ficticia",
                "inicio": "2026-10-01",
                "fin": "2026-10-31",
                "activo": True,
            },
        )
        self.assertEqual(set(creados), set(MODULOS))
        for nombre in MODULOS:
            response = self.client.get(f"/api/panel/{nombre}/")
            self.assertEqual(response.status_code, 200, nombre)
            self.assertIn(
                creados[nombre], [r["id"] for r in response.json()["registros"]]
            )

    def setUp(self):
        self.user = get_user_model().objects.create_user(
            "editor_panel", password="Artificial-panel-2026!", is_staff=True
        )
        self.client = Client(enforce_csrf_checks=True)
        self.client.force_login(self.user)
        self.client.get("/api/sesion/")
        self.headers = {"HTTP_X_CSRFTOKEN": self.client.cookies["csrftoken"].value}
        self.persona = Persona.objects.create(nombre="Persona de ensayo")
        self.lugar = Lugar.objects.create(
            nombre="Lugar de ensayo", direccion="DIRECCION_PRIVADA"
        )

    def permisos(self, app, *codes):
        self.user.user_permissions.add(
            *Permission.objects.filter(content_type__app_label=app, codename__in=codes)
        )

    def permisos_grupo(self):
        self.permisos("congregacion", "view_persona", "view_grupo", "add_grupo", "change_grupo",
                      "view_integrante", "add_integrante", "change_integrante")

    def test_grupo_integrado_conserva_historial_y_detecta_conflictos(self):
        self.permisos_grupo()
        url = "/api/panel/grupos/"
        otra = Persona.objects.create(nombre="Otra ficha")
        datos = {"nombre": "Grupo de prueba", "activo": True, "superintendente": self.persona.pk,
                 "miembros": [str(self.persona.pk), otra.pk]}
        self.assertEqual(self.client.post(url, datos, content_type="application/json").status_code, 403)
        respuesta = self.client.post(url, datos, content_type="application/json", **self.headers)
        self.assertEqual(respuesta.status_code, 201, respuesta.content)
        grupo = Grupo.objects.get()
        pertenencia = Integrante.objects.get(grupo=grupo, persona=otra)
        self.assertEqual(Integrante.objects.count(), 2)
        registro = self.client.get(url).json()["registros"][0]
        self.assertEqual(registro, respuesta.json()["registro"])
        self.assertCountEqual(registro["datos"]["miembros"], [self.persona.pk, otra.pk])

        def editar(version, **cambios):
            return self.client.put(
                f"{url}{grupo.pk}/", {**datos, **cambios}, content_type="application/json",
                HTTP_IF_MATCH=version, **self.headers,
            )

        baja = editar(registro["version"], miembros=[self.persona.pk])
        self.assertEqual(baja.status_code, 200, baja.content)
        self.assertFalse(Integrante.objects.get(pk=pertenencia.pk).activo)
        self.assertEqual(editar(registro["version"]).status_code, 409)
        alta = editar(baja.json()["registro"]["version"])
        self.assertEqual(alta.status_code, 200, alta.content)
        self.assertTrue(Integrante.objects.get(pk=pertenencia.pk).activo)
        self.assertEqual(LogEntry.objects.filter(content_type__model="integrante").count(), 4)
        Integrante.objects.filter(pk=pertenencia.pk).update(activo=False)
        self.assertEqual(editar(alta.json()["registro"]["version"], nombre="Obsoleto").status_code, 409)
        self.assertEqual(Grupo.objects.get().nombre, datos["nombre"])

    def test_grupo_sin_permisos_de_integrantes_y_cliente_anterior(self):
        self.permisos("congregacion", "view_grupo", "add_grupo", "change_grupo", "view_persona")
        url = "/api/panel/grupos/"
        datos = {"nombre": "Grupo de prueba", "activo": True}
        self.assertNotIn("miembros", self.client.get(url).json()["iniciales"])
        respuesta = self.client.post(url, {**datos, "miembros": [self.persona.pk]},
                                     content_type="application/json", **self.headers)
        self.assertEqual(respuesta.status_code, 403)
        self.assertFalse(Grupo.objects.exists())
        grupo = Grupo.objects.create(**datos)
        Integrante.objects.create(grupo=grupo, persona=self.persona)
        for integrado in [False, True]:
            if integrado:
                self.permisos_grupo()
            registro = self.client.get(url).json()["registros"][0]
            self.assertEqual("miembros" in registro["datos"], integrado)
            respuesta = self.client.put(f"{url}{grupo.pk}/", datos, content_type="application/json",
                                        HTTP_IF_MATCH=registro["version"], **self.headers)
            self.assertEqual(respuesta.status_code, 200, respuesta.content)
            self.assertTrue(Integrante.objects.get().activo)

    def test_fallo_al_auditar_revierte_grupo_y_pertenencias(self):
        from unittest.mock import patch

        self.permisos_grupo()
        datos = {"nombre": "Ejemplo", "activo": True, "miembros": [self.persona.pk]}
        with patch.object(LogEntry.objects, "log_actions", side_effect=RuntimeError("Fallo simulado")):
            with self.assertRaisesMessage(RuntimeError, "Fallo simulado"):
                self.client.post("/api/panel/grupos/", datos, content_type="application/json", **self.headers)
        self.assertFalse(Grupo.objects.exists())
        self.assertFalse(Integrante.objects.exists())

    def test_grupo_rechaza_seleccion_invalida_y_preserva_fichas_inactivas(self):
        self.permisos_grupo()
        url = "/api/panel/grupos/"
        inactiva = Persona.objects.create(nombre="Inactiva", activo=False)
        datos = {"nombre": "Ejemplo", "activo": True}
        for miembros in [None, False, "1", [inactiva.pk], [self.persona.pk, 999999]]:
            respuesta = self.client.post(url, {**datos, "miembros": miembros},
                                         content_type="application/json", **self.headers)
            self.assertEqual(respuesta.status_code, 400)
            self.assertFalse(Grupo.objects.exists())
        grupo = Grupo.objects.create(**datos)
        Integrante.objects.create(grupo=grupo, persona=inactiva)
        Integrante.objects.create(grupo=grupo, persona=self.persona)
        registro = self.client.get(url).json()["registros"][0]
        self.assertEqual(registro["datos"]["miembros"], [self.persona.pk])
        respuesta = self.client.put(f"{url}{grupo.pk}/", {**datos, "miembros": []},
                                    content_type="application/json", HTTP_IF_MATCH=registro["version"], **self.headers)
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(Integrante.objects.get(activo=True).persona, inactiva)

    def test_listas_habilitados_panel_con_permisos_y_control_de_version(self):
        url = "/api/panel/habilitados/"
        data = {"rol": "predicacion.conductor", "personas": [self.persona.pk]}
        self.assertEqual(self.client.get(url).status_code, 403)
        self.permisos("congregacion", "view_listahabilitados", "add_listahabilitados", "change_listahabilitados")
        self.assertEqual(self.client.get(url).status_code, 403)
        self.permisos("congregacion", "view_persona")
        self.assertEqual(self.client.post(url, data, content_type="application/json").status_code, 403)
        respuesta = self.client.post(url, data, content_type="application/json", **self.headers)
        self.assertEqual(respuesta.status_code, 201, respuesta.content)
        registro = respuesta.json()["registro"]
        lista = ListaHabilitados.objects.get(pk=registro["id"])
        self.assertEqual(list(lista.personas.all()), [self.persona])
        catalogo = self.client.get(url)
        self.assertContains(catalogo, "Persona de ensayo")
        detalle = f"{url}{lista.pk}/"
        editado = {**data, "personas": []}
        respuesta = self.client.put(detalle, editado, content_type="application/json",
                                    HTTP_IF_MATCH=registro["version"], **self.headers)
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertFalse(lista.personas.exists())
        conflicto = self.client.put(detalle, data, content_type="application/json",
                                    HTTP_IF_MATCH=registro["version"], **self.headers)
        self.assertEqual(conflicto.status_code, 409)

    def habilitar_salidas(self):
        self.permisos(
            "predicacion",
            "view_salida",
            "add_salida",
            "change_salida",
            "view_lugar",
            "view_territorio",
        )
        self.permisos("congregacion", "view_persona")
        # Estos casos ejercitan edición legítima de contactos privados.
        self.permisos("predicacion", "consultar_informacion_privada")

    def datos_salida(self):
        return {
            "fecha": "2026-10-12",
            "hora": "09:00",
            "modalidad": "presencial",
            "lugar": self.lugar.pk,
            "conductor": self.persona.pk,
            "estado": "borrador",
            "telefono_conductor": "CONTACTO_PRIVADO",
        }

    def test_sin_permiso_staff_no_puede_leer_ni_escribir(self):
        self.assertEqual(self.client.get("/api/panel/").json()["tareas"], [])
        self.assertEqual(self.client.get("/api/panel/salidas/").status_code, 403)
        self.assertEqual(
            self.client.post(
                "/api/panel/salidas/",
                self.datos_salida(),
                content_type="application/json",
                **self.headers,
            ).status_code,
            403,
        )

    def test_catalogo_solo_anuncia_restricciones_con_permiso_privado(self):
        self.permisos(
            "predicacion", "view_restriccionvisita", "change_restriccionvisita", "view_territorio"
        )
        catalogo = self.client.get("/api/panel/")
        self.assertEqual(catalogo.status_code, 200)
        tareas = {tarea["id"] for tarea in catalogo.json()["tareas"]}
        self.assertIn("territorios", tareas)
        self.assertNotIn("restricciones", tareas)
        self.assertEqual(self.client.get("/api/panel/restricciones/").status_code, 403)

        self.permisos("predicacion", "consultar_informacion_privada")
        catalogo = self.client.get("/api/panel/")
        self.assertEqual(catalogo.status_code, 200)
        self.assertIn("restricciones", {tarea["id"] for tarea in catalogo.json()["tareas"]})
        self.assertEqual(self.client.get("/api/panel/restricciones/").status_code, 200)

    def test_editor_delegado_sin_staff_y_anonimo(self):
        self.habilitar_salidas()
        self.user.is_staff = False
        self.user.save()
        self.assertEqual(self.client.get("/api/panel/salidas/").status_code, 200)
        self.assertEqual(self.client.get("/api/panel/personas/").status_code, 403)
        self.assertFalse(self.client.get("/api/permisos/").json()["administracion"])
        self.client.logout()
        self.assertEqual(self.client.get("/api/panel/").status_code, 403)

    def test_crear_validar_publicar_y_registrar_historial(self):
        self.habilitar_salidas()
        self.permisos("predicacion", "publicar_salida")
        data = self.datos_salida()
        data["territorios"] = [
            Territorio.objects.create(codigo="Ficticio para publicar").pk
        ]
        invalid = dict(data, auxiliar=self.persona.pk)
        response = self.client.post(
            "/api/panel/salidas/",
            invalid,
            content_type="application/json",
            **self.headers,
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("auxiliar", response.json()["errores"])
        response = self.client.post(
            "/api/panel/salidas/", data, content_type="application/json", **self.headers
        )
        self.assertEqual(response.status_code, 201, response.content)
        created = response.json()["registro"]
        self.assertEqual(
            self.client.get("/api/salidas/?desde=2026-10-12&hasta=2026-10-12").json()[
                "total"
            ],
            0,
        )
        response = self.client.put(
            f"/api/panel/salidas/{created['id']}/",
            dict(data, estado="publicado"),
            content_type="application/json",
            HTTP_IF_MATCH=created["version"],
            **self.headers,
        )
        self.assertEqual(response.status_code, 200, response.content)
        public = self.client.get("/api/salidas/?desde=2026-10-12&hasta=2026-10-12")
        self.assertEqual(public.json()["total"], 1)
        self.assertNotContains(public, "CONTACTO_PRIVADO")
        self.assertEqual(LogEntry.objects.filter(user=self.user).count(), 2)

    def test_csrf_y_campos_no_permitidos(self):
        self.habilitar_salidas()
        self.assertEqual(
            self.client.post(
                "/api/panel/salidas/",
                self.datos_salida(),
                content_type="application/json",
            ).status_code,
            403,
        )
        response = self.client.post(
            "/api/panel/salidas/",
            dict(self.datos_salida(), usuario=99),
            content_type="application/json",
            **self.headers,
        )
        self.assertEqual(response.status_code, 400)
        self.assertFalse(Salida.objects.exists())

    def test_editor_no_puede_reasignar_cuentas(self):
        self.permisos("congregacion", "view_persona", "add_persona", "change_persona")
        response = self.client.post(
            "/api/panel/personas/",
            {"nombre": "Prueba", "usuario": self.user.pk},
            content_type="application/json",
            **self.headers,
        )
        self.assertEqual(response.status_code, 400)

    def test_evitar_sobrescribir_otro_editor(self):
        self.habilitar_salidas()
        created = self.client.post(
            "/api/panel/salidas/",
            self.datos_salida(),
            content_type="application/json",
            **self.headers,
        ).json()["registro"]
        Salida.objects.filter(pk=created["id"]).update(notas="Cambio de otro editor")
        response = self.client.put(
            f"/api/panel/salidas/{created['id']}/",
            self.datos_salida(),
            content_type="application/json",
            HTTP_IF_MATCH=created["version"],
            **self.headers,
        )
        self.assertEqual(response.status_code, 409)
        self.assertEqual(
            Salida.objects.get(pk=created["id"]).notas, "Cambio de otro editor"
        )

    def test_formularios_cubren_tareas_y_no_cache(self):
        from predicacion.privacidad import campos

        for config in MODULOS.values():
            form = formulario(config)
            esperados = set(config[3].split())
            esperados -= campos(config[0])
            if config[0] is Reunion:
                esperados.remove("acceso_virtual")
            self.assertEqual(set(form.fields), esperados)
        self.habilitar_salidas()
        response = self.client.get("/api/panel/salidas/")
        self.assertEqual(response.status_code, 200)
        self.assertIn("no-store", response["Cache-Control"])
        self.assertEqual(response.json()["iniciales"]["estado"], "borrador")

    def test_trabajo_reutiliza_validacion_manzanas(self):
        self.permisos(
            "predicacion",
            "view_trabajoterritorial",
            "add_trabajoterritorial",
            "view_territorio",
            "view_manzana",
        )
        a = Territorio.objects.create(codigo="A")
        b = Territorio.objects.create(codigo="B")
        manzana = Manzana.objects.create(territorio=b, etiqueta="1")
        response = self.client.post(
            "/api/panel/trabajos/",
            {"territorio": a.pk, "fecha": "2026-10-12", "manzanas": [manzana.pk]},
            content_type="application/json",
            **self.headers,
        )
        self.assertEqual(response.status_code, 400)
        self.assertIn("manzanas", response.json()["errores"])
        self.assertFalse(TrabajoTerritorial.objects.exists())

    def test_sin_catalogos_ni_permiso_change(self):
        self.permisos("predicacion", "view_salida", "add_salida")
        self.assertEqual(self.client.get("/api/panel/salidas/").status_code, 403)
        self.habilitar_salidas()
        created = self.client.post(
            "/api/panel/salidas/",
            self.datos_salida(),
            content_type="application/json",
            **self.headers,
        ).json()["registro"]
        self.user.user_permissions.remove(
            Permission.objects.get(codename="change_salida")
        )
        self.assertEqual(
            self.client.put(
                f"/api/panel/salidas/{created['id']}/",
                self.datos_salida(),
                content_type="application/json",
                HTTP_IF_MATCH=created["version"],
                **self.headers,
            ).status_code,
            403,
        )

    def test_exhibidores_turnos_paralelos_por_lugar(self):
        from predicacion.models import TurnoExhibidor

        url = "/api/panel/exhibidores/"
        otra = Persona.objects.create(nombre="Otra persona de ensayo")
        horario = {"fecha": "2027-01-05", "inicio": "10:00", "fin": "12:00"}
        primera = {"lugar": self.lugar.pk, "participantes": [self.persona.pk], "notas": "Nota A"}
        segunda = {"nuevo_lugar": "Esquina ficticia", "participantes": [otra.pk]}

        def enviar(filas, **extra):
            return self.client.post(url, {**horario, "ubicaciones": filas, **extra},
                                    content_type="application/json", **self.headers)

        self.assertEqual(enviar([primera]).status_code, 403)
        self.permisos("predicacion", "view_turnoexhibidor", "add_turnoexhibidor", "view_lugar")
        self.assertEqual(enviar([primera]).status_code, 403)
        self.permisos("congregacion", "view_persona")
        self.assertEqual(enviar([primera, segunda]).status_code, 403)
        self.permisos("predicacion", "add_lugar", "change_turnoexhibidor", "publicar_turnoexhibidor")
        self.assertEqual(self.client.post(url, {}).status_code, 403)
        self.assertEqual(enviar([primera], fin="09:00").status_code, 400)
        self.assertEqual(enviar([primera], estado="publicado").status_code, 400)
        self.assertEqual(enviar([primera, primera]).status_code, 400)
        self.assertEqual(enviar([segunda, dict(primera, participantes=[987654])]).status_code, 400)
        self.assertFalse(TurnoExhibidor.objects.exists())
        self.assertEqual(Lugar.objects.count(), 1)
        self.assertFalse(LogEntry.objects.exists())
        respuesta = enviar([primera, segunda])
        self.assertEqual(respuesta.status_code, 201, respuesta.content)
        self.assertEqual(len(respuesta.json()["borradores"]), 2)
        self.assertEqual(LogEntry.objects.count(), 3)
        self.assertEqual(enviar([primera]).status_code, 400)
        self.assertEqual(enviar([{"lugar": self.lugar.pk}], inicio="15:00", fin="16:30").status_code, 201)
        publico = Client()
        def consultar():
            return publico.get("/api/exhibidores/", {"desde": horario["fecha"], "hasta": horario["fecha"]}).json()["resultados"]
        self.assertEqual(consultar(), [])
        registros = self.client.get(url, {"estado": "borrador"}).json()["registros"]
        seleccion = [{"id": r["id"], "version": r["version"]} for r in registros]
        publicar = self.client.post(url + "publicar/", {"borradores": seleccion},
                                    content_type="application/json", **self.headers)
        self.assertEqual(publicar.status_code, 200, publicar.content)
        self.assertEqual([(r["inicio"], r["lugar"], r["participantes"], r["notas"]) for r in consultar()], [
            ("10:00:00", self.lugar.nombre, [self.persona.nombre], "Nota A"),
            ("10:00:00", segunda["nuevo_lugar"], [otra.nombre], ""),
            ("15:00:00", self.lugar.nombre, [], ""),
        ])
        primero = self.client.get(url, {"registro": respuesta.json()["borradores"][0]}).json()["registros"][0]
        def corregir():
            return self.client.put(
                f"{url}{primero['id']}/", dict(primero["datos"], participantes=[otra.pk, self.persona.pk]),
                HTTP_IF_MATCH=primero["version"], content_type="application/json", **self.headers,
            )
        self.assertEqual(corregir().status_code, 200)
        self.assertEqual(corregir().status_code, 409)
        ajustes = consultar()
        self.assertCountEqual(ajustes[0]["participantes"], [otra.nombre, self.persona.nombre])
        self.assertEqual(ajustes[1]["participantes"], [otra.nombre])
        self.assertEqual(enviar([primera], fin="10:30").status_code, 201)
        self.assertEqual(consultar(), ajustes)

    def test_participantes_multiples_y_persona_privada(self):
        self.permisos(
            "predicacion", "view_turnoexhibidor", "add_turnoexhibidor", "view_lugar"
        )
        self.permisos("congregacion", "view_persona")
        response = self.client.post(
            "/api/panel/exhibidores/",
            {
                "fecha": "2026-10-12",
                "inicio": "10:00",
                "fin": "12:00",
                "lugar": self.lugar.pk,
                "participantes": [self.persona.pk],
                "estado": "borrador",
            },
            content_type="application/json",
            **self.headers,
        )
        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(
            response.json()["registro"]["datos"]["participantes"], [self.persona.pk]
        )
