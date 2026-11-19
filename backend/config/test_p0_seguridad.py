from copy import deepcopy
from django.test import TestCase, TransactionTestCase, Client
from django.contrib.auth import get_user_model
from django.contrib.auth.models import Permission
from django.contrib.admin.models import LogEntry
from django.utils import timezone
from congregacion.models import Persona, Grupo, Integrante
from predicacion.models import Salida, Lugar, Territorio
from predicacion.privacidad import CAMPOS_SALIDA
from reuniones.models import Reunion, Parte, Asignacion


def formulario_admin(client, url):
    response = client.get(url)
    datos = {}

    def agregar(form):
        for name, field in form.fields.items():
            valor = form[name].value()
            key = form.add_prefix(name)
            if isinstance(valor, bool):
                if valor:
                    datos[key] = "on"
            else:
                datos[key] = "" if valor is None else valor

    agregar(response.context["adminform"].form)
    for inline in response.context["inline_admin_formsets"]:
        agregar(inline.formset.management_form)
        for form in inline.formset.forms:
            agregar(form)
    datos["_save"] = "Guardar"
    return datos


class PrivacidadPredicacionP0Tests(TestCase):
    def setUp(self):
        U = get_user_model()
        self.user = U.objects.create_user(username="editor_ficticio_p0", is_staff=True)
        self.user.user_permissions.set(
            Permission.objects.filter(
                codename__in=[
                    "view_salida",
                    "add_salida",
                    "change_salida",
                    "view_persona",
                    "view_lugar",
                    "view_territorio",
                ]
            )
        )
        self.client.force_login(self.user)
        self.persona = Persona.objects.create(nombre="Persona ficticia")
        self.lugar = Lugar.objects.create(
            nombre="Punto ficticio", direccion="DIRECCION_PUBLICA_FICTICIA", enlace="https://example.invalid/SECRETO_ENLACE"
        )
        self.territorio = Territorio.objects.create(codigo="FICTICIO")
        self.salida = Salida.objects.create(
            fecha=timezone.localdate(),
            hora="10:00",
            modalidad="telefonica",
            conductor=self.persona,
            acceso_virtual="SECRETO_ACCESO",
            notas_privadas="SECRETO_NOTA",
            telefono_conductor="SECRETO_CONTACTO",
        )
        self.salida.territorios.add(self.territorio)
        fecha = self.salida.fecha.isoformat()
        self.url = f"/api/editores/predicacion/?desde={fecha}&hasta={fecha}"
        self.admin = f"/admin/predicacion/salida/{self.salida.pk}/change/"

    def privado(self):
        self.user.user_permissions.add(
            Permission.objects.get(codename="consultar_informacion_privada")
        )
        self.client.force_login(self.user)

    def enviar(self, d, accion="guardar"):
        return self.client.post(
            "/api/editores/predicacion/",
            {
                **{k: d[k] for k in ["desde", "hasta", "filas"]},
                "accion": accion,
                "eliminar": [],
            },
            content_type="application/json",
            HTTP_IF_MATCH=d["version"],
        )

    def test_matriz_lectores_y_privado_en_editor_panel_admin(self):
        for privado in [False, True]:
            if privado:
                self.privado()
            documento = self.client.get(self.url).json()
            self.assertEqual(documento["puede_privado"], privado)
            for campo in CAMPOS_SALIDA:
                self.assertEqual(campo in documento["filas"][0], privado)
            panel = self.client.get("/api/panel/salidas/").json()
            for campo in CAMPOS_SALIDA:
                self.assertEqual(campo in panel["registros"][0]["datos"], privado)
            admin = self.client.get(self.admin)
            self.assertEqual(
                "acceso_virtual" in admin.context["adminform"].form.fields, privado
            )
            if not privado:
                self.assertNotContains(admin, "SECRETO_ACCESO")
                self.assertEqual(
                    self.client.get(
                        f"/api/privado/salidas/{self.salida.pk}/"
                    ).status_code,
                    403,
                )

    def test_omision_y_envio_explicito_incluso_vacio(self):
        for valor in ["", "SECRETO_ACCESO", "INTENTO"]:
            d = self.client.get(self.url).json()
            d["filas"][0]["acceso_virtual"] = valor
            self.assertEqual(self.enviar(d).status_code, 403)
        d = self.client.get(self.url).json()
        d["filas"][0]["notas"] = "Nota pública ficticia"
        self.assertEqual(self.enviar(d).status_code, 200)
        self.salida.refresh_from_db()
        self.assertEqual(self.salida.acceso_virtual, "SECRETO_ACCESO")
        self.assertFalse(
            any(
                "SECRETO_" in (e.object_repr + e.change_message)
                for e in LogEntry.objects.all()
            )
        )

    def test_privado_modifica_omite_y_borra_explicitamente(self):
        self.privado()
        d = self.client.get(self.url).json()
        d["filas"][0]["acceso_virtual"] = "NUEVO_SECRETO"
        self.assertEqual(self.enviar(d).status_code, 200)
        d = self.client.get(self.url).json()
        d["filas"][0].pop("acceso_virtual")
        self.assertEqual(self.enviar(d).status_code, 200)
        self.salida.refresh_from_db()
        self.assertEqual(self.salida.acceso_virtual, "NUEVO_SECRETO")
        d = self.client.get(self.url).json()
        d["filas"][0]["acceso_virtual"] = ""
        self.assertEqual(self.enviar(d).status_code, 200)
        self.salida.refresh_from_db()
        self.assertEqual(self.salida.acceso_virtual, "")

    def test_panel_admin_y_filtros_no_eluden_politica(self):
        p = self.client.get("/api/panel/salidas/").json()["registros"][0]
        url = f"/api/panel/salidas/{self.salida.pk}/"
        r = self.client.put(
            url,
            {**p["datos"], "acceso_virtual": ""},
            content_type="application/json",
            HTTP_IF_MATCH=p["version"],
        )
        self.assertEqual(r.status_code, 403)
        r = self.client.put(
            url, p["datos"], content_type="application/json", HTTP_IF_MATCH=p["version"]
        )
        self.assertEqual(r.status_code, 200, r.content)
        self.salida.refresh_from_db()
        self.assertEqual(self.salida.acceso_virtual, "SECRETO_ACCESO")
        datos = formulario_admin(self.client, self.admin)
        datos["acceso_virtual"] = ""
        self.assertEqual(self.client.post(self.admin, datos).status_code, 403)
        self.assertEqual(
            self.client.get(
                "/admin/predicacion/salida/?acceso_virtual__contains=SECRETO"
            ).status_code,
            400,
        )
        self.assertEqual(
            self.client.get(
                "/admin/predicacion/salida/?lugar__direccion__contains=SECRETO"
            ).status_code,
            400,
        )

    def test_version_cubre_privados_y_previa_no_los_expone(self):
        d = self.client.get(self.url).json()
        Salida.objects.filter(pk=self.salida.pk).update(acceso_virtual="OTRO_SECRETO")
        self.assertEqual(self.enviar(d).status_code, 409)
        d = self.client.get(self.url).json()
        r = self.enviar(d, "previsualizar")
        self.assertEqual(r.status_code, 200)
        self.assertNotContains(r, "OTRO_SECRETO")
        self.assertEqual(r.json()["resultados"][0]["direccion"], "")
        Salida.objects.filter(pk=self.salida.pk).update(modalidad="presencial", lugar=self.lugar)
        d = self.client.get(self.url).json()
        presencial = self.enviar(d, "previsualizar")
        self.assertEqual(presencial.status_code, 200)
        self.assertEqual(presencial.json()["resultados"][0]["direccion"], "DIRECCION_PUBLICA_FICTICIA")
        self.assertNotContains(presencial, "OTRO_SECRETO")

    def test_admin_omision_conserva_privado_y_catalogos_no_filtran(self):
        datos = formulario_admin(self.client, self.admin)
        self.assertNotIn("acceso_virtual", datos)
        self.assertEqual(self.client.post(self.admin, datos).status_code, 302)
        self.salida.refresh_from_db()
        self.assertEqual(self.salida.acceso_virtual, "SECRETO_ACCESO")
        url = f"/admin/predicacion/lugar/{self.lugar.pk}/change/"
        r = self.client.get(url)
        self.assertContains(r, "DIRECCION_PUBLICA_FICTICIA")
        self.assertNotContains(r, "SECRETO_ENLACE")
        self.assertContains(
            self.client.get("/api/panel/lugares/"), "DIRECCION_PUBLICA_FICTICIA"
        )

    def test_publico_y_pdf_no_contienen_privados(self):
        Salida.objects.filter(pk=self.salida.pk).update(
            estado="publicado", notas="NOTA_PUBLICA_FICTICIA"
        )
        self.client.logout()
        fecha = self.salida.fecha.isoformat()
        self.assertNotContains(
            self.client.get(f"/api/salidas/?desde={fecha}&hasta={fecha}"), "SECRETO_"
        )
        self.assertEqual(
            self.client.get(f"/api/salidas/{self.salida.pk}/telefonos/").status_code,
            403,
        )

        import pypdfium2 as pdfium
        pdf = self.client.get(f"/api/salidas/pdf/?desde={fecha}&hasta={fecha}")
        self.assertEqual(pdf.status_code, 200)
        with pdfium.PdfDocument(pdf.content) as documento:
            texto = "".join(p.get_textpage().get_text_range() for p in documento)
        self.assertIn("NOTA_PUBLICA_FICTICIA", texto)
        self.assertNotIn("DIRECCION_PUBLICA_FICTICIA", texto)
        self.assertNotIn("SECRETO_", texto)
        Salida.objects.filter(pk=self.salida.pk).update(modalidad="presencial", lugar=self.lugar)
        presencial = self.client.get(f"/api/salidas/pdf/?desde={fecha}&hasta={fecha}")
        with pdfium.PdfDocument(presencial.content) as documento:
            texto_presencial = "".join(p.get_textpage().get_text_range() for p in documento)
        self.assertIn("DIRECCION_PUBLICA_FICTICIA", texto_presencial)
        self.assertNotIn("SECRETO_", texto_presencial)

    def test_lectura_sin_staff_y_otro_modulo(self):
        self.user.is_staff = False
        self.user.save()
        self.user.user_permissions.set(
            Permission.objects.filter(
                codename__in=[
                    "view_salida",
                    "view_persona",
                    "view_lugar",
                    "view_territorio",
                ]
            )
        )
        self.client.force_login(self.user)
        self.assertNotContains(self.client.get(self.url), "SECRETO_")
        self.assertEqual(self.client.get("/api/panel/salidas/").status_code, 403)
        self.user.user_permissions.clear()
        self.client.force_login(self.user)
        self.assertEqual(self.client.get(self.url).status_code, 403)

    def test_confirmacion_eliminacion_no_expone_relaciones_privadas(self):
        self.user.user_permissions.add(Permission.objects.get(codename="delete_territorio"))
        self.client.force_login(self.user)
        r = self.client.get(f"/admin/predicacion/territorio/{self.territorio.pk}/delete/")
        self.assertEqual(r.status_code, 403)
        self.assertTrue(Territorio.objects.filter(pk=self.territorio.pk).exists())


class ConcurrenciaAdminP0Tests(TestCase):
    def setUp(self):
        U = get_user_model()
        self.a = Client()
        self.b = Client()
        self.ua = U.objects.create_superuser(username="admin_ficticio_a")
        self.ub = U.objects.create_superuser(username="admin_ficticio_b")
        self.a.force_login(self.ua)
        self.b.force_login(self.ub)
        self.persona = Persona.objects.create(
            nombre="Persona ficticia", telefono="ORIGINAL"
        )
        self.url = f"/admin/congregacion/persona/{self.persona.pk}/change/"

    def test_dos_sesiones_rechazan_obsoleto_sin_auditoria_parcial(self):
        a = formulario_admin(self.a, self.url)
        b = formulario_admin(self.b, self.url)
        a["telefono"] = "CAMBIO_A"
        b["email"] = "intento-b@example.invalid"
        self.assertEqual(self.a.post(self.url, a).status_code, 302)
        logs = LogEntry.objects.count()
        r = self.b.post(self.url, b)
        self.assertEqual(r.status_code, 200)
        self.assertContains(r, "Otro responsable modificó")
        self.assertEqual(r.context["adminform"].form["email"].value(), b["email"])
        self.persona.refresh_from_db()
        self.assertEqual(self.persona.telefono, "CAMBIO_A")
        self.assertEqual(self.persona.email, "")
        self.assertEqual(LogEntry.objects.count(), logs)

    def test_token_omitido_y_alterado_no_escriben(self):
        for valor in [None, "alterado"]:
            d = formulario_admin(self.a, self.url)
            d["nombre"] = "INTENTO"
            if valor is None:
                d.pop("version_admin")
            else:
                d["version_admin"] = valor
            self.assertEqual(self.a.post(self.url, d).status_code, 200)
            self.persona.refresh_from_db()
            self.assertEqual(self.persona.nombre, "Persona ficticia")

    def test_cambio_panel_invalida_formulario_admin(self):
        d = formulario_admin(self.a, self.url)
        p = self.b.get("/api/panel/personas/").json()["registros"][0]
        r = self.b.put(
            f"/api/panel/personas/{self.persona.pk}/",
            {**p["datos"], "nombre": "CAMBIO_PANEL"},
            content_type="application/json",
            HTTP_IF_MATCH=p["version"],
        )
        self.assertEqual(r.status_code, 200)
        self.assertContains(self.a.post(self.url, d), "Otro responsable modificó")
        self.persona.refresh_from_db()
        self.assertEqual(self.persona.nombre, "CAMBIO_PANEL")

    def test_inline_y_m2m_cambian_version_sin_escrituras_parciales(self):
        grupo = Grupo.objects.create(nombre="Grupo ficticio")
        url = f"/admin/congregacion/grupo/{grupo.pk}/change/"
        d = formulario_admin(self.a, url)
        d["nombre"] = "NO_GUARDAR"
        Integrante.objects.create(grupo=grupo, persona=self.persona)
        self.assertContains(self.a.post(url, d), "Otro responsable modificó")
        grupo.refresh_from_db()
        self.assertEqual(grupo.nombre, "Grupo ficticio")
        t = Territorio.objects.create(codigo="FICTICIO")
        s = Salida.objects.create(
            fecha=timezone.localdate(), hora="10:00", modalidad="telefonica"
        )
        url = f"/admin/predicacion/salida/{s.pk}/change/"
        d = formulario_admin(self.a, url)
        s.territorios.add(t)
        self.assertContains(self.a.post(url, d), "Otro responsable modificó")
        self.assertEqual(list(s.territorios.all()), [t])

    def test_cambio_puesto_invalida_reunion_y_parte(self):
        r = Reunion.objects.create(
            fecha=timezone.localdate(),
            hora="19:30",
            tipo="entre_semana",
            titulo="Ficticia",
        )
        p = Parte.objects.create(reunion=r, orden=1, titulo="Ficticia")
        a = Asignacion.objects.create(parte=p, rol="Lector")
        url = f"/admin/reuniones/reunion/{r.pk}/change/"
        d = formulario_admin(self.a, url)
        Asignacion.objects.filter(pk=a.pk).update(requerido=True)
        self.assertContains(self.a.post(url, d), "Otro responsable modificó")
        url = f"/admin/reuniones/parte/{p.pk}/change/"
        d = formulario_admin(self.a, url)
        Asignacion.objects.filter(pk=a.pk).update(persona=self.persona)
        self.assertContains(self.a.post(url, d), "Otro responsable modificó")

    def test_formulario_cuenta_tambien_rechaza_obsoleto(self):
        url = f"/admin/auth/user/{self.ub.pk}/change/"
        a = formulario_admin(self.a, url)
        b = formulario_admin(self.b, url)
        for datos in (a, b):
            datos.pop("date_joined", None)
            datos["date_joined_0"] = timezone.localtime(self.ub.date_joined).strftime(
                "%Y-%m-%d"
            )
            datos["date_joined_1"] = timezone.localtime(self.ub.date_joined).strftime(
                "%H:%M:%S"
            )
        a["first_name"] = "Cambio ficticio A"
        response = self.a.post(url, a)
        self.assertEqual(
            response.status_code,
            302,
            str(response.context and response.context["adminform"].form.errors),
        )
        b["last_name"] = "Intento ficticio B"
        self.assertContains(self.b.post(url, b), "Otro responsable modificó")
        self.ub.refresh_from_db()
        self.assertEqual(self.ub.first_name, "Cambio ficticio A")
        self.assertEqual(self.ub.last_name, "")

    def test_cambio_password_ficticio_invalida_formulario_previo(self):
        url=f"/admin/auth/user/{self.ub.pk}/change/"
        datos=formulario_admin(self.a,url)
        self.assertEqual(self.a.get("/admin/password_change/").status_code,200)
        r=self.a.post(f"/admin/auth/user/{self.ub.pk}/password/",{
            "password1":"Clave-Ficticia-P0-Temporal-2026!",
            "password2":"Clave-Ficticia-P0-Temporal-2026!",
        })
        self.assertEqual(r.status_code,302)
        self.assertContains(self.a.post(url,datos),"Otro responsable modificó")
        self.ub.refresh_from_db()
        self.assertTrue(self.ub.check_password("Clave-Ficticia-P0-Temporal-2026!"))


class TransaccionAdminP0Tests(TransactionTestCase):
    def test_dos_conexiones_comparan_despues_de_commit_sin_perder_cambios(self):
        from concurrent.futures import ThreadPoolExecutor
        from threading import Event
        from unittest.mock import patch
        from django.db import transaction, connections
        from .panel import bloquear_edicion

        u = get_user_model().objects.create_superuser(username="concurrente_ficticio")
        p = Persona.objects.create(nombre="Concurrente ficticio", telefono="ANTERIOR")
        url = f"/admin/congregacion/persona/{p.pk}/change/"
        c = Client()
        c.force_login(u)
        datos = formulario_admin(c, url)
        datos["email"] = "intento@example.invalid"
        escrito = Event()
        liberar = Event()
        entrando = Event()

        def escritor():
            try:
                with transaction.atomic():
                    bloquear_edicion(Persona)
                    Persona.objects.filter(pk=p.pk).update(telefono="OTRA_CONEXION")
                    escrito.set()
                    if not liberar.wait(10):
                        raise AssertionError("Falta liberar escritor")
            finally:
                connections.close_all()

        def guardado():
            try:
                cliente = Client()
                cliente.force_login(get_user_model().objects.get(pk=u.pk))

                def bloqueo(model):
                    entrando.set()
                    return bloquear_edicion(model)

                with patch("config.panel.bloquear_edicion", side_effect=bloqueo):
                    r = cliente.post(url, datos)
                return r.status_code, "Otro responsable modificó" in r.content.decode()
            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as pool:
            a = pool.submit(escritor)
            self.assertTrue(escrito.wait(10))
            b = pool.submit(guardado)
            try:
                self.assertTrue(entrando.wait(10))
            finally:
                liberar.set()
            a.result(timeout=10)
            self.assertEqual(b.result(timeout=10), (200, True))
        p.refresh_from_db()
        self.assertEqual(p.telefono, "OTRA_CONEXION")
        self.assertEqual(p.email, "")
