import csv
from importlib import import_module
from io import BytesIO, StringIO
from types import SimpleNamespace

from django.contrib.auth import get_user_model
from django.contrib.auth.models import Group, Permission
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import connection
from django.db.migrations.loader import MigrationLoader
from django.test import TestCase
from openpyxl import load_workbook

from predicacion.models import Lugar, Salida, TurnoExhibidor
from .planillas import COLUMNAS


class LugaresTests(TestCase):
    lugares = "/api/panel/lugares/"
    turnos = "/api/panel/exhibidores/"
    salidas = "/api/panel/salidas/"
    editor = "/api/editores/predicacion/"
    fecha = "2027-01-05"
    periodo = {"desde": fecha, "hasta": fecha}
    horario = {"fecha": fecha, "inicio": "10:00", "fin": "12:00"}
    salida = {"fecha": fecha, "hora": "09:00", "modalidad": "presencial", "estado": "borrador"}

    @classmethod
    def setUpTestData(cls):
        cls.admin = get_user_model().objects.create_superuser(username="lugares_ficticios")
        cls.pred = Lugar.objects.create(nombre="Casa de prueba", uso="predicacion")
        cls.exh = Lugar.objects.create(nombre="Puesto de prueba", uso="exhibidores")
        cls.ambos = Lugar.objects.create(nombre="Punto compartido", uso="ambos")
        cls.pendiente = Lugar.objects.create(nombre="Por clasificar", uso="pendiente")

    def setUp(self):
        self.client.force_login(self.admin)

    def enviar(self, url, datos):
        return self.client.post(url, datos, content_type="application/json")

    def editar(self, url, registro, **cambios):
        return self.client.put(
            f"{url}{registro['id']}/", {**registro["datos"], **cambios},
            content_type="application/json", HTTP_IF_MATCH=registro["version"],
        )

    def cuenta(self, nombre, *codigos, personal=True):
        usuario = get_user_model().objects.create_user(nombre, is_staff=personal)
        usuario.user_permissions.set(Permission.objects.filter(codename__in=codigos))
        self.client.force_login(usuario)
        return usuario

    def tareas(self):
        return {t["id"]: t for t in self.client.get("/api/panel/").json()["tareas"]}

    def test_gestion_por_actividad_filtra_busquedas_y_revalida_origen_y_destino(self):
        for propio, ajeno in ((self.pred, self.exh), (self.exh, self.pred)):
            with self.subTest(uso=propio.uso):
                self.cuenta(propio.uso, *(f"{a}_lugar_{propio.uso}" for a in ("view", "add", "change")))
                self.assertEqual(self.tareas()["lugares"]["usos"], {
                    propio.uso: {"crear": True, "editar": True},
                })
                registros = self.client.get(self.lugares).json()["registros"]
                filas = {r["id"]: r for r in registros}
                self.assertCountEqual(filas, [propio.pk, self.ambos.pk])
                for filtro in ({"buscar": ajeno.nombre}, {"registro": ajeno.pk}):
                    self.assertEqual(self.client.get(self.lugares, filtro).json()["total"], 0)
                for uso in (ajeno.uso, "pendiente"):
                    self.assertEqual(self.client.get(self.lugares, {"uso": uso}).status_code, 403)
                for uso in (ajeno.uso, "ambos"):
                    datos = {"uso": uso, "nombre": "Fuera de alcance"}
                    self.assertEqual(self.enviar(self.lugares, datos).status_code, 403)
                    self.assertEqual(self.editar(self.lugares, filas[propio.pk], **datos).status_code, 403)
                self.assertEqual(self.editar(self.lugares, filas[self.ambos.pk], uso=propio.uso).status_code, 403)
                self.assertEqual(self.editar(self.lugares, filas[self.ambos.pk], activo=False).status_code, 403)
                self.assertEqual(self.client.put(
                    f"{self.lugares}{ajeno.pk}/", {"uso": propio.uso}, content_type="application/json",
                ).status_code, 404)
                self.assertEqual(self.editar(self.lugares, filas[propio.pk], direccion="Calle ficticia").status_code, 200)
                nuevo = self.enviar(self.lugares, {"nombre": "Nuevo", "uso": propio.uso, "activo": True})
                self.assertEqual(nuevo.status_code, 201)
                Lugar.objects.filter(pk=nuevo.json()["registro"]["id"]).delete()
        self.ambos.refresh_from_db()
        self.assertEqual((self.ambos.uso, self.ambos.activo), ("ambos", True))
        self.assertFalse(Lugar.objects.filter(nombre="Fuera de alcance").exists())

    def test_los_permisos_se_suman_por_accion_y_conservan_los_generales(self):
        usuario = self.cuenta("mixto", "view_lugar", "add_lugar_predicacion", "change_lugar_exhibidores")
        self.assertEqual(self.tareas()["lugares"]["usos"], {
            "predicacion": {"crear": True, "editar": False},
            "exhibidores": {"crear": False, "editar": True},
        })
        filas = {r["id"]: r for r in self.client.get(self.lugares).json()["registros"]}
        self.assertEqual(self.editar(self.lugares, filas[self.pred.pk], activo=False).status_code, 403)
        self.assertEqual(self.editar(self.lugares, filas[self.pendiente.pk], uso="exhibidores").status_code, 403)
        self.assertEqual(self.editar(self.lugares, filas[self.exh.pk], uso="predicacion").status_code, 403)
        self.assertEqual(self.editar(self.lugares, filas[self.exh.pk], activo=False).status_code, 200)
        rol = Group.objects.create(name="Edición complementaria")
        rol.permissions.add(Permission.objects.get(codename="change_lugar_predicacion"))
        usuario.groups.add(rol)
        self.assertEqual(self.editar(self.lugares, filas[self.pendiente.pk], uso="ambos").status_code, 200)
        self.assertEqual(self.enviar(self.lugares, {"uso": "ambos", "nombre": "Nuevo"}).status_code, 403)

    def test_lectura_para_editores_y_planillas_corresponde_a_cada_actividad(self):
        comunes = ("view_persona", "view_territorio", "view_salida", "change_salida", "add_salida",
                   "view_turnoexhibidor", "change_turnoexhibidor", "add_turnoexhibidor")
        for uso in ("predicacion", "exhibidores"):
            with self.subTest(uso=uso):
                self.cuenta(uso, *comunes, f"view_lugar_{uso}")
                permisos = self.client.get("/api/permisos/").json()
                tareas = self.tareas()
                for seccion, actividad in (("salidas", "predicacion"), ("exhibidores", "exhibidores")):
                    visible = actividad == uso
                    self.assertEqual(seccion in tareas, visible)
                    self.assertEqual(permisos["edicion"][seccion], visible)
                    self.assertEqual(permisos["creacion"][seccion], visible)
                    estado = 200 if visible else 403
                    self.assertEqual(self.client.get(f"/api/panel/{seccion}/").status_code, estado)
                    self.assertEqual(self.client.get(f"/api/planillas/{actividad}/").status_code, estado)
                r = self.client.get(self.editor, self.periodo)
                self.assertEqual(r.status_code, 200 if uso == "predicacion" else 403)

    def test_alta_rapida_exige_crear_en_exhibidores_y_ver_no_da_gestion(self):
        cuenta = self.cuenta("turnos", "view_persona", "view_turnoexhibidor", "add_turnoexhibidor",
                             "view_lugar", "add_lugar_predicacion", personal=False)
        self.assertEqual(list(self.tareas()["lugares"]["usos"]), ["predicacion"])
        datos = {**self.horario, "ubicaciones": [{"nuevo_lugar": "Parque de prueba"}]}
        self.assertEqual(self.enviar(self.turnos, datos).status_code, 403)
        self.assertFalse(TurnoExhibidor.objects.exists())
        self.assertFalse(Lugar.objects.filter(nombre="Parque de prueba").exists())
        cuenta.user_permissions.remove(Permission.objects.get(codename="add_lugar_predicacion"))
        self.assertNotIn("lugares", self.tareas())
        self.assertEqual(self.client.get(self.lugares).status_code, 403)
        cuenta.user_permissions.add(Permission.objects.get(codename="add_lugar_exhibidores"))
        self.assertEqual(self.enviar(self.turnos, datos).status_code, 201)
        self.assertEqual(TurnoExhibidor.objects.get().lugar.uso, "exhibidores")

    def test_migracion_clasifica_por_referencias_y_conserva_lugares_sin_uso(self):
        Lugar.objects.update(uso="ambos")
        for lugar in (self.pred, self.ambos):
            Salida.objects.create(**self.salida, lugar=lugar)
        for lugar in (self.exh, self.ambos):
            TurnoExhibidor.objects.create(**self.horario, lugar=lugar)
        # Un encuentro de texto libre no es una referencia al lugar homónimo.
        Salida.objects.create(**self.salida, encuentro=self.pendiente.nombre)
        nombre = "0014_lugar_uso"
        apps = MigrationLoader(connection).project_state([("predicacion", nombre)]).apps
        migracion = import_module(f"predicacion.migrations.{nombre}")
        migracion.clasificar_lugares(apps, SimpleNamespace(connection=connection))
        self.assertEqual(dict(Lugar.objects.values_list("pk", "uso")), {
            self.pred.pk: "predicacion", self.exh.pk: "exhibidores",
            self.ambos.pk: "ambos", self.pendiente.pk: "pendiente",
        })
        self.assertCountEqual(Salida.objects.values_list("lugar_id", flat=True),
                              [self.pred.pk, self.ambos.pk, None])
        self.assertCountEqual(TurnoExhibidor.objects.values_list("lugar_id", flat=True),
                              [self.exh.pk, self.ambos.pk])

    def test_panel_filtros_incluyen_los_compartidos(self):
        for uso, lugares in (
            (None, [self.pred, self.exh, self.ambos, self.pendiente]),
            ("predicacion", [self.pred, self.ambos]),
            ("exhibidores", [self.exh, self.ambos]),
            ("ambos", [self.ambos]),
            ("pendiente", [self.pendiente]),
        ):
            with self.subTest(uso=uso):
                datos = self.client.get(self.lugares, {"uso": uso} if uso else {}).json()
                self.assertEqual(datos["total"], len(lugares))
                self.assertEqual(
                    {r["id"]: r["datos"]["uso"] for r in datos["registros"]},
                    {lugar.pk: lugar.uso for lugar in lugares},
                )
        self.assertEqual(self.client.get(self.lugares, {"uso": "otro"}).status_code, 400)

    def test_panel_alta_reclasificacion_y_conflicto(self):
        alta = {"nombre": "Punto nuevo", "uso": "predicacion", "activo": True}
        self.assertEqual(self.enviar(self.lugares, dict(alta, uso="otro")).status_code, 400)
        respuesta = self.enviar(self.lugares, alta)
        self.assertEqual(respuesta.status_code, 201, respuesta.content)
        registro = respuesta.json()["registro"]
        self.assertEqual(registro["datos"]["uso"], "predicacion")
        cambio = self.editar(self.lugares, registro, uso="exhibidores")
        self.assertEqual(cambio.status_code, 200, cambio.content)
        self.assertEqual(self.editar(self.lugares, registro, uso="ambos").status_code, 409)
        self.assertEqual(Lugar.objects.get(pk=registro["id"]).uso, "exhibidores")

    def test_catalogos_de_panel_y_editor_separan_lugares_sin_quitar_compartidos(self):
        for url, propio in ((self.salidas, self.pred), (self.turnos, self.exh)):
            campos = self.client.get(url).json()["campos"]
            opciones = next(c["opciones"] for c in campos if c["nombre"] == "lugar")
            self.assertCountEqual([int(o["valor"]) for o in opciones if o["valor"]],
                                  [propio.pk, self.ambos.pk])
        catalogo = self.client.get(self.editor, self.periodo).json()["lugares"]
        self.assertCountEqual([lugar["id"] for lugar in catalogo], [self.pred.pk, self.ambos.pk])

    def guardar_salida(self, fila):
        version = self.client.get(self.editor, self.periodo).json()["version"]
        return self.client.post(
            self.editor, {**self.periodo, "accion": "guardar", "filas": [fila], "eliminar": []},
            content_type="application/json", HTTP_IF_MATCH=version,
        )

    def test_salidas_validan_el_destino_y_respetan_el_lugar_previo(self):
        for lugar in (self.exh, self.pendiente):
            fila = dict(self.salida, lugar=lugar.pk)
            self.assertEqual(self.guardar_salida(fila).status_code, 400)
            self.assertEqual(self.enviar(self.salidas, fila).status_code, 400)
        self.assertFalse(Salida.objects.exists())
        creada = self.guardar_salida(dict(self.salida, lugar=self.pred.pk))
        self.assertEqual(creada.status_code, 200, creada.content)
        fila = creada.json()["filas"][0]
        Lugar.objects.filter(pk=self.pred.pk).update(uso="exhibidores")
        respuesta = self.guardar_salida(dict(fila, notas="Ajuste"))
        self.assertEqual(respuesta.status_code, 200, respuesta.content)
        self.assertEqual(Salida.objects.get().lugar_id, self.pred.pk)
        self.assertEqual(self.guardar_salida(dict(fila, lugar=self.exh.pk)).status_code, 400)
        registro = self.client.get(self.salidas).json()["registros"][0]
        self.assertEqual(self.editar(self.salidas, registro, notas="Segunda nota").status_code, 200)
        self.assertEqual(Salida.objects.get().lugar_id, self.pred.pk)

    def test_alta_desde_exhibidores_solo_crea_lugares_para_exhibidores(self):
        nuevo = {"nuevo_lugar": "Puesto agregado al crear turno"}
        for lugar in (self.pred, self.pendiente):
            datos = {**self.horario, "ubicaciones": [nuevo, {"lugar": lugar.pk}]}
            self.assertEqual(self.enviar(self.turnos, datos).status_code, 400)
            self.assertFalse(TurnoExhibidor.objects.exists())
            self.assertFalse(Lugar.objects.filter(nombre=nuevo["nuevo_lugar"]).exists())
        alta = self.enviar(self.turnos, {**self.horario, "ubicaciones": [nuevo]})
        self.assertEqual(alta.status_code, 201, alta.content)
        lugar = TurnoExhibidor.objects.get().lugar
        self.assertEqual(lugar.uso, "exhibidores")
        self.assertEqual(lugar.nombre, nuevo["nuevo_lugar"])

    def test_ubicacion_homonima_no_reutiliza_el_lugar_de_predicacion(self):
        def alta(nombre):
            return self.enviar(self.turnos, {**self.horario, "ubicaciones": [{"nuevo_lugar": nombre}]})

        self.assertEqual(alta(self.ambos.nombre).status_code, 400)
        self.assertEqual(alta(self.pred.nombre).status_code, 201)
        lugar = TurnoExhibidor.objects.get().lugar
        self.assertNotEqual(lugar.pk, self.pred.pk)
        self.assertEqual(lugar.uso, "exhibidores")
        self.pred.refresh_from_db()
        self.assertEqual(self.pred.uso, "predicacion")

    def test_turno_y_edicion_en_lote_conservan_anteriores_y_validan_nuevos_lugares(self):
        turno = TurnoExhibidor.objects.create(**self.horario, lugar=self.exh)
        Lugar.objects.filter(pk=self.exh.pk).update(uso="predicacion")
        registro = self.client.get(self.turnos).json()["registros"][0]
        self.assertEqual(self.editar(self.turnos, registro, lugar=self.pred.pk).status_code, 400)
        cambio = self.editar(self.turnos, registro, notas="Solo la nota")
        self.assertEqual(cambio.status_code, 200, cambio.content)

        def lote(**cambios):
            fila = self.client.get(self.turnos, {"vista": "turnos"}).json()["registros"][0]
            return self.enviar(self.turnos + "editar-lote/", {
                "turnos": [{"id": fila["id"], "version": fila["version"]}],
                "cambios": cambios, "confirmar_publicados": False,
            })

        self.assertEqual(lote(cupo=3).status_code, 200)
        for lugar in (self.pred, self.pendiente):
            self.assertEqual(lote(lugar=lugar.pk, cupo=4).status_code, 400)
        turno.refresh_from_db()
        self.assertEqual((turno.lugar_id, turno.cupo), (self.exh.pk, 3))
        self.assertEqual(lote(lugar=self.ambos.pk).status_code, 200)
        turno.refresh_from_db()
        self.assertEqual(turno.lugar_id, self.ambos.pk)

    def planilla(self, modulo, nombre, formato):
        url = f"/api/planillas/{modulo}/"
        fila = {"fecha": self.fecha, "lugar": nombre}
        if modulo == "predicacion":
            fila.update(hora="09:00", modalidad="presencial")
        else:
            fila.update(inicio="10:00", fin="12:00")
        columnas = COLUMNAS[modulo].split()
        if formato == "csv":
            texto = StringIO()
            escritor = csv.DictWriter(texto, columnas, delimiter=";")
            escritor.writeheader()
            escritor.writerow(fila)
            contenido = texto.getvalue().encode("utf-8-sig")
        else:
            libro = load_workbook(BytesIO(self.client.get(url).content))
            for col, campo in enumerate(columnas, 2):
                libro["Datos"].cell(9, col, fila.get(campo))
            archivo = BytesIO()
            libro.save(archivo)
            contenido = archivo.getvalue()

        def enviar(revision=""):
            return self.client.post(url, {
                "archivo": SimpleUploadedFile(f"datos.{formato}", contenido),
                "accion": "crear" if revision else "revisar", "revision": revision,
            })
        return enviar

    def test_planillas_resuelven_homonimos_por_uso_y_rechazan_otras_categorias(self):
        igual = Lugar.objects.create(nombre=self.pred.nombre, uso="exhibidores")
        otra = Lugar.objects.create(nombre="Otra casa", uso="predicacion")
        for modulo, formato, modelo, propio, ajeno in (
            ("predicacion", "csv", Salida, self.pred, self.exh),
            ("exhibidores", "xlsx", TurnoExhibidor, igual, otra),
        ):
            with self.subTest(modulo=modulo):
                for lugar in (ajeno, self.pendiente):
                    enviar = self.planilla(modulo, lugar.nombre, formato)
                    self.assertEqual(enviar().status_code, 400)
                enviar = self.planilla(modulo, propio.nombre, formato)
                previa = enviar()
                self.assertEqual(previa.status_code, 200, previa.content)
                alta = enviar(previa.json()["revision"])
                self.assertEqual(alta.status_code, 201, alta.content)
                self.assertEqual(modelo.objects.get().lugar_id, propio.pk)

    def test_planilla_no_confirma_un_lugar_reclasificado_despues_de_la_revision(self):
        enviar = self.planilla("predicacion", self.pred.nombre, "xlsx")
        previa = enviar()
        self.assertEqual(previa.status_code, 200, previa.content)
        Lugar.objects.filter(pk=self.pred.pk).update(uso="exhibidores")
        self.assertIn(enviar(previa.json()["revision"]).status_code, (400, 409))
        self.assertFalse(Salida.objects.exists())
