import json
from django.contrib.auth import get_user_model
from django.core.exceptions import ImproperlyConfigured, ValidationError
from django.core.management import call_command, CommandError
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.test import Client, SimpleTestCase, TestCase, TransactionTestCase, override_settings
from django.utils import timezone

from congregacion.models import Grupo, Integrante, ListaHabilitados, Persona, Precursor, Traslado
from organizacion.models import Anuncio
from reuniones.models import Apoyo, Reunion
from .instancia import actual, leer_sedes, Sede, leer_perfil
from .sedes import en_sede


PRINCIPAL = Sede("public", leer_perfil({"CARTELERA_NOMBRE": "Ejemplo Sur"}), None, None, 32721)
DATOS = {
    "sur.test": {"esquema": "public"},
    "norte.test": {"esquema": "sede_prueba", "nombre": "Ejemplo Norte",
                   "zona": "Europe/Madrid", "hora_publica": "12:00"},
}
SEDES = leer_sedes(json.dumps(DATOS), DATOS, PRINCIPAL)
ADMIN = "/admin/traslados/"


class MigracionIdentidadesTests(TransactionTestCase):
    def test_cada_ficha_existente_conserva_su_clave_y_recibe_un_uuid(self):
        antes = [("congregacion", "0005_ampliar_listas_habilitados")]
        ejecutor = MigrationExecutor(connection)
        ejecutor.migrate(antes)
        try:
            modelo = ejecutor.loader.project_state(antes).apps.get_model("congregacion", "Persona")
            claves = [modelo.objects.create(nombre="Homónimo ficticio").pk for _ in range(2)]
        finally:
            ejecutor = MigrationExecutor(connection)
            ejecutor.migrate(ejecutor.loader.graph.leaf_nodes())
        fichas = Persona.objects.filter(pk__in=claves, activo=True, trasladada=False)
        self.assertEqual(len(set(fichas.values_list("identidad", flat=True))), 2)


class ConfiguracionTests(SimpleTestCase):
    def test_no_admite_alias_ni_inyeccion_ni_sede_sin_nombre(self):
        for opciones in [{"esquema": "public"}, {"esquema": "sede_norte"},
                         {"esquema": "sede_norte,public", "nombre": "Norte"},
                         {"esquema": "sede_norte", "nombre": "Ejemplo Sur"}]:
            with self.assertRaises(ImproperlyConfigured):
                leer_sedes(json.dumps({**DATOS, "norte.test": opciones}), DATOS, PRINCIPAL)
        with self.assertRaises(ImproperlyConfigured):
            leer_sedes(json.dumps(DATOS), ["*"], PRINCIPAL)
        with self.assertRaises(ImproperlyConfigured):
            leer_sedes('{"sur.test": {}, "sur.test": {}}', DATOS, PRINCIPAL)


@override_settings(CARTELERA_SEDES=SEDES, ALLOWED_HOSTS=[*DATOS, "sin.test"],
                   CSRF_TRUSTED_ORIGINS=[], PASSWORD_HASHERS=["django.contrib.auth.hashers.MD5PasswordHasher"])
class SedesTests(TestCase):
    def test_catalogos_de_nombramientos_independientes(self):
        from congregacion.models import TipoNombramiento
        with en_sede("sede_prueba"):
            TipoNombramiento.objects.create(nombre="Solo Norte")
            TipoNombramiento.objects.filter(codigo="anciano").update(activo=False)
        with en_sede("public"):
            self.assertFalse(TipoNombramiento.objects.filter(nombre="Solo Norte").exists())
            self.assertTrue(TipoNombramiento.objects.get(codigo="anciano").activo)

    @classmethod
    def setUpTestData(cls):
        call_command("sedes", crear="sede_prueba")
        for sede in SEDES.values():
            with en_sede(sede.esquema):
                nombre = sede.perfil["nombre"]
                Grupo.objects.create(pk=5, nombre=nombre)
                Anuncio.objects.create(pk=1, titulo=nombre, contenido="Texto de prueba", estado="publicado")
                get_user_model().objects.create_superuser(username="admin", password="solo-ficticia")

    def setUp(self):
        self.sur = Client(HTTP_HOST="sur.test")
        self.norte = Client(HTTP_HOST="norte.test")

    def entrar(self, cliente, esquema):
        with en_sede(esquema):
            cliente.force_login(get_user_model().objects.get(username="admin"))

    def test_perfil_y_datos_segun_host(self):
        for cliente, nombre in [(self.norte, "Ejemplo Norte"), (self.sur, "Ejemplo Sur")]:
            self.assertEqual(cliente.get("/api/sesion/?perfil=1").json()["cartelera"]["nombre"], nombre)
            for recurso in ["grupos", "anuncios"]:
                filas = cliente.get(f"/api/{recurso}/?sede=public").json()["resultados"]
                self.assertEqual(len(filas), 1)
                self.assertEqual(filas[0]["nombre" if recurso == "grupos" else "titulo"], nombre)
            self.assertContains(cliente.get("/cuenta/ingresar/"), nombre.upper())
        self.assertEqual(self.client.get("/api/grupos/", HTTP_HOST="sin.test").status_code, 400)
        with self.settings(CARTELERA_SEDES={**SEDES, "sin.test": Sede("sede_ausente", leer_perfil({}), None, None, 32721)}):
            self.assertEqual(self.client.get("/api/grupos/", HTTP_HOST="sin.test").status_code, 503)

    def test_contexto_restaura_incluso_tras_error(self):
        with self.assertRaises(ValueError), en_sede("sede_prueba"):
            self.assertEqual(timezone.get_current_timezone_name(), "Europe/Madrid")
            self.assertEqual(actual().perfil["publica"], "12:00")
            Grupo.objects.create(nombre="Temporal")
            raise ValueError
        self.assertEqual(Grupo.objects.get().nombre, "Ejemplo Sur")
        self.assertEqual(actual().esquema, "public")
        with en_sede("sede_prueba"):
            self.assertEqual(Grupo.objects.count(), 1)

    def test_provision_no_sobrescribe(self):
        from migrar_neon_ci import sedes_configuradas

        for esquema in ("public", "sede_prueba", "sede_inventada"):
            with self.assertRaises(CommandError):
                call_command("sedes", crear=esquema)
        sedes_configuradas(solo_lectura=False)
        with self.assertNumQueries(0):
            with self.settings(CARTELERA_SEDES={}):
                sedes_configuradas(solo_lectura=False)
        sedes_configuradas(solo_lectura=True)
        with en_sede("sede_prueba"):
            self.assertEqual(Grupo.objects.get().nombre, "Ejemplo Norte")

    def test_sesiones_aisladas_y_escritura_en_una_sede(self):
        self.entrar(self.sur, "public")
        self.norte.cookies.update(self.sur.cookies)
        self.assertFalse(self.norte.get("/api/sesion/").json()["autenticado"])
        self.assertEqual(self.norte.get("/api/panel/personas/").status_code, 403)
        self.entrar(self.norte, "sede_prueba")
        r = self.norte.post("/api/panel/personas/", {"nombre": "Solo Norte", "activo": True},
                            content_type="application/json")
        self.assertIn(r.status_code, [200, 201], r.content)
        self.assertFalse(Persona.objects.exists())
        with en_sede("sede_prueba"):
            self.assertEqual(Persona.objects.get().nombre, "Solo Norte")

    def test_borradores_y_datos_privados_no_cruzan(self):
        self.entrar(self.norte, "sede_prueba")
        r = Reunion.objects.create(fecha="2026-12-01", hora="10:00", tipo="especial",
                                   titulo="Borrador Sur", acceso_virtual="PRIVADO_SUR")
        self.assertEqual(self.norte.get(f"/api/privado/reuniones/{r.pk}/").status_code, 404)
        self.assertNotContains(self.norte.get("/api/panel/reuniones/"), "Borrador Sur")
        with en_sede("sede_prueba"):
            Reunion.objects.create(pk=r.pk, fecha=r.fecha, hora=r.hora, tipo=r.tipo,
                                   titulo="Borrador Norte", acceso_virtual="PRIVADO_NORTE")
        self.assertEqual(self.norte.get(f"/api/privado/reuniones/{r.pk}/").json(),
                         {"acceso_virtual": "PRIVADO_NORTE"})

    def test_fallo_cerrado_si_el_catalogo_diverge(self):
        with en_sede("sede_prueba"), connection.cursor() as cursor:
            cursor.execute("INSERT INTO django_content_type(app_label,model) VALUES ('test','extra')")
        self.assertEqual(self.norte.get("/api/grupos/").status_code, 503)
        self.assertEqual(self.sur.get("/api/grupos/").status_code, 200)

    def test_acceso_y_csrf(self):
        self.assertEqual(self.sur.get(ADMIN).status_code, 302)
        self.sur.force_login(get_user_model().objects.create_user("personal", is_staff=True))
        self.assertEqual(self.sur.get(ADMIN).status_code, 403)
        self.assertNotIn("traslados", self.sur.get("/api/permisos/").json())
        c = Client(enforce_csrf_checks=True, HTTP_HOST="norte.test")
        self.entrar(c, "sede_prueba")
        self.assertContains(c.get(ADMIN), "Ejemplo Norte")
        self.assertTrue(c.get("/api/permisos/").json()["traslados"])
        self.assertEqual(c.post(ADMIN).status_code, 403)
        self.assertEqual(c.post(ADMIN, HTTP_ORIGIN="https://sur.test",
                                HTTP_X_CSRFTOKEN=c.cookies["csrftoken"].value, secure=True).status_code, 403)

    def test_ensayo_no_puede_recibir_ni_enviar_fichas(self):
        datos = {**DATOS, "norte.test": {**DATOS["norte.test"], "prueba": "si"}}
        self.entrar(self.sur, "public")
        self.entrar(self.norte, "sede_prueba")
        ficha = Persona.objects.create(nombre="Persona local")
        with self.settings(CARTELERA_SEDES=leer_sedes(json.dumps(datos), datos, PRINCIPAL)):
            for cliente in (self.sur, self.norte):
                self.assertNotIn("traslados", cliente.get("/api/permisos/").json())
                self.assertEqual(cliente.get(ADMIN).status_code, 403)
            self.assertEqual(self.sur.post(ADMIN, {"accion": "solicitar", "persona": ficha.identidad,
                             "destino": "sede_prueba", "confirmar": "si"}).status_code, 403)
            self.assertFalse(Traslado.objects.exists())
            self.assertIn("noindex", self.norte.get("/api/estado/")["X-Robots-Tag"])

    def test_bloquea_cargos_vigentes_cuenta_administrativa_y_falta_de_confirmacion(self):
        self.entrar(self.sur, "public")
        persona = Persona.objects.create(nombre="Ejemplo", usuario=get_user_model().objects.get())
        datos = {"accion": "solicitar", "persona": persona.identidad, "destino": "sede_prueba"}
        self.sur.post(ADMIN, {**datos, "confirmar": "si"})
        self.assertFalse(Traslado.objects.exists())
        persona.usuario = None
        persona.save()
        self.sur.post(ADMIN, datos)
        self.assertFalse(Traslado.objects.exists())
        Grupo.objects.update(auxiliar=persona)
        self.sur.post(ADMIN, {**datos, "confirmar": "si"})
        self.assertFalse(Traslado.objects.exists())

    def solicitar(self, ficha):
        self.entrar(self.sur, "public")
        self.entrar(self.norte, "sede_prueba")
        respuesta = self.sur.post(ADMIN, {"accion": "solicitar", "persona": ficha.identidad,
                                          "destino": "sede_prueba", "confirmar": "si"})
        self.assertRedirects(respuesta, ADMIN, fetch_redirect_response=False)
        return Traslado.objects.get(estado="pendiente")

    def resolver(self, cliente, solicitud, accion="aceptar"):
        respuesta = cliente.post(ADMIN, {"accion": accion, "id": solicitud.pk, "confirmar": "si"})
        self.assertEqual(respuesta.status_code, 302)
        solicitud.refresh_from_db()
        return solicitud.estado

    def test_traslado_y_regreso_preservan_historial_sin_exportar_acceso(self):
        cuenta = get_user_model().objects.create_user("personal", password="ficticia")
        persona = Persona.objects.create(nombre="Ejemplo local", usuario=cuenta, nombramiento="anciano",
                                         telefono="PRIVADO", email="privado@example.invalid")
        integrante = Integrante.objects.create(grupo=Grupo.objects.get(), persona=persona)
        lista = ListaHabilitados.objects.create(rol="predicacion.conductor")
        lista.personas.add(persona)
        precursor = Precursor.objects.create(persona=persona, fecha_referencia="2025-01-01")
        reunion = Reunion.objects.create(fecha="2026-01-02", hora="19:00", tipo="especial", titulo="Anterior")
        apoyo = Apoyo.objects.create(persona=persona, reunion=reunion, funcion="audio")
        solicitud = self.solicitar(persona)
        self.assertContains(self.norte.get(ADMIN), persona.nombre)
        self.assertNotContains(self.norte.get(ADMIN), "PRIVADO")
        self.assertEqual(self.resolver(self.sur, solicitud), "pendiente")
        self.assertTrue(Persona.objects.get().activo)
        self.assertEqual(self.resolver(self.norte, solicitud), "aceptado")
        self.assertEqual(self.resolver(self.norte, solicitud, "rechazar"), "aceptado")
        for obj in (cuenta, persona, integrante, precursor):
            obj.refresh_from_db()
        self.assertFalse(cuenta.is_active or persona.activo or integrante.activo or precursor.activo)
        self.assertFalse(lista.personas.exists())
        self.assertEqual(Apoyo.objects.get(pk=apoyo.pk).persona_id, persona.pk)
        persona.activo = True
        with self.assertRaises(ValidationError):
            persona.full_clean()
        with en_sede("sede_prueba"):
            llegada = Persona.objects.get()
            self.assertEqual(llegada.identidad, persona.identidad)
            self.assertTrue(llegada.activo)
            self.assertFalse(llegada.usuario_id or llegada.telefono or llegada.email or llegada.nombramiento)
            self.assertFalse(get_user_model().objects.filter(username="personal").exists())
        self.norte.post(ADMIN, {"accion": "solicitar", "persona": llegada.identidad,
                                "destino": "public", "confirmar": "si"})
        self.assertEqual(self.resolver(self.sur, Traslado.objects.get(estado="pendiente")), "aceptado")
        self.assertEqual(Persona.objects.get(activo=True).pk, persona.pk)
        self.assertFalse(Integrante.objects.get().activo)

    def test_conflicto_revierte_y_se_puede_cancelar_o_rechazar(self):
        ficha = Persona.objects.create(nombre="Coincidencia")
        integrante = Integrante.objects.create(grupo=Grupo.objects.get(), persona=ficha)
        solicitud = self.solicitar(ficha)
        with en_sede("sede_prueba"):
            Persona.objects.create(nombre="COINCIDENCIA")
        self.assertEqual(self.resolver(self.norte, solicitud), "pendiente")
        self.assertTrue(Persona.objects.get().activo)
        self.assertTrue(Integrante.objects.get(pk=integrante.pk).activo)
        self.assertEqual(self.resolver(self.norte, solicitud, "cancelar"), "pendiente")
        self.assertEqual(self.resolver(self.sur, solicitud, "cancelar"), "cancelado")
        solicitud = self.solicitar(ficha)
        ficha.nombre = "Cambio"
        ficha.save()
        self.assertEqual(self.resolver(self.norte, solicitud), "pendiente")
        self.assertEqual(self.resolver(self.norte, solicitud, "rechazar"), "rechazado")
