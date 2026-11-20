"""Diagnóstico local de datos: solo lectura PostgreSQL, sin publicación ni aplicación."""
import argparse
from collections import Counter, defaultdict
from datetime import datetime, timedelta, timezone as utc
from difflib import SequenceMatcher
import os
import re
import sys

from comun import RAIZ, escribir_json, ruta_privada


def verificar_identidad(cursor, base, rol, propietario, host, puerto):
    cursor.execute("""SELECT current_database(), current_user, pg_get_userbyid(datdba),
                      host(inet_server_addr()), inet_server_port(),
                      current_setting('transaction_read_only')
                      FROM pg_database WHERE datname=current_database()""")
    actual = cursor.fetchone()
    if actual != (base, rol, propietario, host, puerto, "on"):
        raise ValueError("Identidad, propietario o modo de lectura inesperados; detenido.")
    return dict(zip(("base", "rol", "propietario", "host", "puerto", "solo_lectura"), actual))


def diagnostico(hoy):
    from django.apps import apps
    from django.contrib.auth.models import User
    from django.core.exceptions import ValidationError
    from django.db import connection
    from django.db.models import Prefetch
    from django.db.migrations.executor import MigrationExecutor
    from congregacion.models import Persona, Grupo, Integrante, Precursor
    from congregacion.management.commands.preparar_plan_conciliacion import normalizar
    from reuniones.models import Reunion, Parte, Asignacion, Apoyo
    from reuniones.publicacion import validar_puestos
    from config.editor_reuniones import Entrada
    from predicacion.models import (Salida, Lugar, Territorio, Manzana, TelefonoManzana,
                                   TrabajoTerritorial, Campania, RestriccionVisita,
                                   TurnoExhibidor, validar_geometria)
    from organizacion.models import Limpieza, Responsabilidad

    with connection.cursor() as cursor:
        cursor.execute("SHOW transaction_read_only")
        if cursor.fetchone()[0] != "on":
            raise ValueError("El diagnóstico exige una transacción de solo lectura.")

    modelos = (Persona, User, Grupo, Integrante, Reunion, Parte, Asignacion, Apoyo,
               Salida, Lugar, Territorio, Manzana, TelefonoManzana, TrabajoTerritorial,
               Campania, RestriccionVisita, Limpieza, Responsabilidad, Precursor,
               TurnoExhibidor)
    resumen = {"entidades": {m._meta.label: m.objects.count() for m in modelos},
               "problemas": [], "fecha_referencia": str(hoy)}
    privado = {}

    def problema(codigo, cantidad, prioridad, significado):
        resumen["problemas"].append(dict(codigo=codigo, cantidad=cantidad,
                                          prioridad=prioridad, significado=significado))

    personas = list(Persona.objects.order_by("pk").values("id", "nombre", "activo", "usuario_id"))
    privado["personas"] = personas
    personas_id = {p["id"]: p for p in personas}
    normalizados = defaultdict(list)
    for p in personas:
        normalizados[normalizar(p["nombre"])].append(p["id"])
    duplicados = [v for v in normalizados.values() if len(v) > 1]
    similares = []
    for i, p in enumerate(personas):
        for q in personas[i + 1:]:
            a, b = normalizar(p["nombre"]), normalizar(q["nombre"])
            score = SequenceMatcher(None, a, b).ratio()
            if a != b and score >= .82:
                similares.append(dict(persona_a=p["id"], persona_b=q["id"], similitud=round(score, 3)))
    privado["duplicados_normalizados"] = duplicados
    privado["similitudes_sin_confirmar"] = similares
    resumen["personas"] = dict(activas=sum(p["activo"] for p in personas),
                                inactivas=sum(not p["activo"] for p in personas),
                                sin_cuenta=sum(p["usuario_id"] is None for p in personas))
    problema("PERSONAS_NOMBRE_NORMALIZADO", len(duplicados), "P1", "Grupos candidatos a revisar; no identidades confirmadas")
    problema("PERSONAS_SIMILARES", len(similares), "P2", "Pares por similitud textual; no fusionar ni sumar como personas únicas")

    usuarios = []
    for u in User.objects.only("id", "username", "is_active", "is_staff", "is_superuser",
                               "date_joined", "last_login").prefetch_related("groups", "user_permissions"):
        usuarios.append(dict(id=u.pk, usuario=u.username, activo=u.is_active, staff=u.is_staff,
                             superusuario=u.is_superuser, creado=u.date_joined, ultimo_acceso=u.last_login,
                             grupos=list(u.groups.values_list("name", flat=True)),
                             permisos_efectivos=sorted(u.get_all_permissions()),
                             persona_ids=[p["id"] for p in personas if p["usuario_id"] == u.pk],
                             posible_ensayo=u.username.startswith("uat_") or "ficticio" in u.username.casefold()))
    privado["cuentas"] = usuarios
    resumen["cuentas"] = dict(activas=sum(u["activo"] for u in usuarios),
                               sin_persona=sum(not u["persona_ids"] for u in usuarios),
                               posibles_ensayos=sum(u["posible_ensayo"] for u in usuarios))
    resumen["cuentas"]["vinculos_inactivos"] = sum(
        any(not personas_id[pk]["activo"] for pk in u["persona_ids"]) or
        (bool(u["persona_ids"]) and not u["activo"]) for u in usuarios)

    grupos = list(Grupo.objects.order_by("pk").values())
    integrantes = list(Integrante.objects.order_by("pk").values())
    privado.update(grupos=grupos, integrantes=integrantes)
    activos = {g["id"] for g in grupos if g["activo"]}
    pertenencias = defaultdict(set)
    for i in integrantes:
        if i["activo"] and i["grupo_id"] in activos:
            pertenencias[i["persona_id"]].add(i["grupo_id"])
    sin_grupo = [p["id"] for p in personas if p["activo"] and not pertenencias[p["id"]]]
    multiples = {pk: sorted(gs) for pk, gs in pertenencias.items() if len(gs) > 1}
    privado.update(personas_sin_grupo=sin_grupo, personas_multiples_grupos=multiples)
    resumen["grupos"] = dict(activos=len(activos), integrantes_activos=sum(i["activo"] for i in integrantes),
                              relaciones_inactivas=sum(not i["activo"] for i in integrantes),
                              roles_coincidentes=sum(g["superintendente_id"] is not None and g["superintendente_id"] == g["auxiliar_id"] for g in grupos))
    problema("GRUPOS_SIN_RESPONSABLE", sum(g["activo"] and g["superintendente_id"] is None for g in grupos), "P1", "Confirmar responsables de grupos activos")
    problema("PERSONAS_SIN_GRUPO", len(sin_grupo), "P1", "Personas activas sin pertenencia activa; confirmar necesidad")
    problema("PERSONAS_MULTIPLES_GRUPOS", len(multiples), "P2", "Revisar contexto; no eliminar pertenencias automáticamente")

    asignaciones = list(Asignacion.objects.order_by("pk").values())
    partes = list(Parte.objects.order_by("reunion_id", "orden", "pk").values())
    apoyos = list(Apoyo.objects.order_by("pk").values())
    reuniones = list(Reunion.objects.order_by("fecha", "pk").values("id", "fecha", "hora", "tipo", "titulo", "estado", "usa_imagenes"))
    puestos_por_parte = defaultdict(list)
    partes_por_reunion = defaultdict(list)
    apoyos_por_reunion = defaultdict(list)
    for a in asignaciones:
        puestos_por_parte[a["parte_id"]].append(a)
    for p in partes:
        p["asignaciones"] = puestos_por_parte[p["id"]]
        partes_por_reunion[p["reunion_id"]].append(p)
    for a in apoyos:
        apoyos_por_reunion[a["reunion_id"]].append(a)
    filas_a02, filas_programas = [], []
    for r in reuniones:
        ps, aps = partes_por_reunion[r["id"]], apoyos_por_reunion[r["id"]]
        validacion_partes = [dict(p, asignaciones=[dict(a, persona=a["persona_id"]) for a in p["asignaciones"]]) for p in ps]
        bloqueos = []
        try:
            validar_puestos(validacion_partes)
        except ValidationError:
            bloqueos.append("clasificacion_o_participantes")
        try:
            Entrada().validate({"partes": ps, "apoyos": aps, "accion": "publicar"})
        except Exception as e:
            # Solo las excepciones de validación conocidas son un bloqueo de datos.
            from rest_framework.exceptions import ValidationError as ErrorDRF
            if not isinstance(e, ErrorDRF):
                raise
            bloqueos.append("actividad_sin_contenido_o_apoyo_duplicado")
        puestos = [a for p in ps for a in p["asignaciones"]]
        inactivos = sum(a["persona_id"] is not None and not personas_id.get(a["persona_id"], {}).get("activo", False) for a in puestos)
        fila = dict(r, semana=r["fecha"] - timedelta(days=r["fecha"].weekday()),
                    actividades=len(ps), puestos=len(puestos), con_persona=sum(a["persona_id"] is not None for a in puestos),
                    por_definir=sum(a["requerido"] is None for a in puestos),
                    necesarios_vacios=sum(a["requerido"] is True and a["persona_id"] is None for a in puestos),
                    opcionales_vacios=sum(a["requerido"] is False and a["persona_id"] is None for a in puestos),
                    duraciones_pendientes=sum(p["tipo_actividad"] != "informativa" and p["duracion_minutos"] is None for p in ps),
                    tipos_sin_clasificar=sum(p["tipo_actividad"] == "sin_clasificar" for p in ps),
                    apoyos=len(aps), participantes_inactivos=inactivos, bloqueos=bloqueos,
                    potencialmente_publicable=not bloqueos,
                    fecha_pasada=r["fecha"] < hoy,
                    hora_habitual_distinta=r["hora"].strftime("%H:%M") != ("19:30" if r["tipo"] == "entre_semana" else "10:00"))
        filas_programas.append(fila)
        for p in ps:
            for a in p["asignaciones"]:
                filas_a02.append(dict(a, tipo=r["tipo"], fecha=r["fecha"], semana=fila["semana"],
                                      reunion_id=r["id"], estado_programa=r["estado"], actividad=p["titulo"], orden=p["orden"],
                                      clasificacion="por_definir" if a["requerido"] is None else "necesario" if a["requerido"] else "opcional"))
    privado.update(programas=filas_programas, a02=filas_a02, actividades=partes, apoyos=apoyos)
    resumen["periodos"] = {}
    def periodo(nombre, fechas):
        fechas = list(fechas)
        resumen["periodos"][nombre] = dict(desde=min(fechas) if fechas else None,
                                          hasta=max(fechas) if fechas else None,
                                          registros_futuros_o_hoy=sum(f >= hoy for f in fechas))
    periodo("reuniones", (r["fecha"] for r in reuniones))
    resumen["programas"] = dict(potencialmente_publicables=sum(r["potencialmente_publicable"] for r in filas_programas),
                                 con_apoyo=sum(r["apoyos"] > 0 for r in filas_programas),
                                 sin_apoyo=sum(r["apoyos"] == 0 for r in filas_programas),
                                 hora_habitual_distinta=sum(r["hora_habitual_distinta"] for r in filas_programas),
                                 tipos_sin_clasificar=sum(r["tipos_sin_clasificar"] for r in filas_programas),
                                 participantes_inactivos=sum(r["participantes_inactivos"] for r in filas_programas))
    resumen["programas_por_tipo_estado"] = dict(Counter(f"{r['tipo']}/{r['estado']}" for r in reuniones))
    resumen["puestos"] = {"total": len(asignaciones), "con_persona": sum(a["persona_id"] is not None for a in asignaciones),
                           "sin_persona": sum(a["persona_id"] is None for a in asignaciones),
                           "clasificaciones": dict(Counter(a["clasificacion"] for a in filas_a02))}
    problema("PROGRAMAS_BLOQUEADOS", sum(bool(r["bloqueos"]) for r in filas_programas), "P1", "Bloqueos existentes de publicación; no son fallos del editor")
    problema("PROGRAMAS_FECHA_PASADA", sum(r["fecha_pasada"] for r in filas_programas), "P1", "Revisión de vigencia; una fecha pasada no demuestra un error histórico")
    problema("DURACIONES_PENDIENTES", sum(r["duraciones_pendientes"] for r in filas_programas), "P2", "Impiden cálculo final completo; no se impone obligatoriedad nueva")

    lugares = list(Lugar.objects.order_by("pk").values("id", "nombre", "direccion", "activo"))
    lugares_id = {l["id"]: l for l in lugares}
    salidas = []
    for s in Salida.objects.only("id", "fecha", "hora", "modalidad", "estado", "conductor_id", "auxiliar_id", "lugar_id").prefetch_related(Prefetch("territorios", queryset=Territorio.objects.only("id", "activo"))):
        ts = [t.pk for t in s.territorios.all()]
        faltantes = (["conductor"] if not s.conductor_id else []) + (["territorios"] if not ts else [])
        lugar = lugares_id.get(s.lugar_id)
        if s.modalidad == "presencial" and not lugar:
            faltantes.append("lugar_presencial")
        elif s.modalidad == "presencial" and not lugar["direccion"].strip():
            faltantes.append("direccion_encuentro")
        salidas.append(dict(id=s.pk, fecha=s.fecha, semana=s.fecha - timedelta(days=s.fecha.weekday()), hora=s.hora,
                            modalidad=s.modalidad, estado=s.estado, conductor_id=s.conductor_id, auxiliar_id=s.auxiliar_id,
                            lugar_id=s.lugar_id, territorios=ts, pendientes=faltantes,
                            territorios_inactivos=any(not t.activo for t in s.territorios.all()),
                            conductor_inactivo=s.conductor_id is not None and not personas_id.get(s.conductor_id, {}).get("activo", False),
                            fecha_pasada=s.fecha < hoy))
    privado.update(lugares=lugares, salidas=salidas)
    resumen["salidas_por_modalidad_estado"] = dict(Counter(f"{s['modalidad']}/{s['estado']}" for s in salidas))
    periodo("salidas", (s["fecha"] for s in salidas))
    resumen["predicacion"] = dict(semanas=len({s["semana"] for s in salidas}),
                                  relaciones_territoriales=sum(len(s["territorios"]) for s in salidas),
                                  conductores_inactivos=sum(s["conductor_inactivo"] for s in salidas),
                                  territorios_inactivos=sum(s["territorios_inactivos"] for s in salidas),
                                  sin_punto_encuentro=sum(s["modalidad"] == "presencial" and any(f in s["pendientes"] for f in ("lugar_presencial", "direccion_encuentro")) for s in salidas))
    for campo in ("conductor", "territorios", "lugar_presencial", "direccion_encuentro"):
        problema("SALIDAS_SIN_" + campo.upper(), sum(campo in s["pendientes"] for s in salidas), "P1", "Pendiente de revisión; no todos los avisos son reglas obligatorias de publicación")

    territorios = list(Territorio.objects.order_by("pk").values("id", "codigo", "activo", "color", "geometria"))
    for t in territorios:
        t["geometria_ausente"] = not bool(t["geometria"])
        try:
            validar_geometria(t["geometria"])
            t["geometria_invalida"] = False
        except ValidationError:
            t["geometria_invalida"] = True
        t["color_invalido"] = not bool(re.fullmatch(r"#[0-9A-Fa-f]{6}", t["color"]))
    manzanas = list(Manzana.objects.order_by("pk").values())
    for m in manzanas:
        try:
            Manzana(**m).clean()
            m["coordenadas_invalidas"] = False
        except ValidationError:
            m["coordenadas_invalidas"] = True
    privado.update(territorios=territorios, manzanas=manzanas)
    def limites(geometria):
        coords = geometria.get("coordinates", [])
        if geometria.get("type") == "Polygon":
            coords = [coords]
        pts = [p for pol in coords for anillo in pol for p in anillo]
        return (min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts)) if pts else None
    cajas = {t["id"]: limites(t["geometria"]) for t in territorios if not t["geometria_invalida"] and not t["geometria_ausente"]}
    for m in manzanas:
        caja = cajas.get(m["territorio_id"])
        m["fuera_bbox_territorio"] = bool(caja and m["longitud"] is not None and m["latitud"] is not None and
                                          not (caja[0] <= m["longitud"] <= caja[2] and caja[1] <= m["latitud"] <= caja[3]))
    resumen["territorios"] = dict(activos=sum(t["activo"] for t in territorios),
                                   sin_geometria=sum(t["geometria_ausente"] for t in territorios),
                                   geometria_invalida=sum(t["geometria_invalida"] for t in territorios),
                                   color_invalido=sum(t["color_invalido"] for t in territorios))
    resumen["manzanas_por_territorio"] = dict(Counter(m["territorio_id"] for m in manzanas))
    resumen["manzanas"] = dict(territorios_con_puntos=len(resumen["manzanas_por_territorio"]),
                                territorios_sin_puntos=sum(t["id"] not in resumen["manzanas_por_territorio"] for t in territorios),
                                sin_coordenadas=sum(m["longitud"] is None and m["latitud"] is None for m in manzanas),
                                fuera_bbox=sum(m["fuera_bbox_territorio"] for m in manzanas),
                                duplicados_etiqueta=len(manzanas) - len({(m["territorio_id"], normalizar(m["etiqueta"])) for m in manzanas}))
    resumen["telefonos_metadatos"] = {"activos": TelefonoManzana.objects.filter(activo=True).count(),
                                      "inactivos": TelefonoManzana.objects.filter(activo=False).count()}
    # No se consultan ni exportan numero, observaciones o direcciones No llegar.
    privado["trabajos"] = list(TrabajoTerritorial.objects.order_by("pk").values("id", "territorio_id", "fecha", "terminado", "campania_id"))
    privado["limpieza"] = list(Limpieza.objects.order_by("pk").values("id", "inicio", "fin", "grupo_id", "estado"))
    privado["responsabilidades"] = list(Responsabilidad.objects.order_by("pk").values("id", "titulo", "persona_id", "activo"))
    privado["precursores"] = list(Precursor.objects.order_by("pk").values())
    periodo("limpieza", (f["fin"] for f in privado["limpieza"]))
    periodo("precursores_referencia", (f["fecha_referencia"] for f in privado["precursores"]))
    resumen["organizacion"] = dict(limpieza_por_estado=dict(Counter(f["estado"] for f in privado["limpieza"])),
                                   responsabilidades_activas=sum(f["activo"] for f in privado["responsabilidades"]),
                                   precursores_activos=sum(f["activo"] for f in privado["precursores"]),
                                   responsabilidades_persona_inactiva=sum(not personas_id.get(f["persona_id"], {}).get("activo", False) for f in privado["responsabilidades"]),
                                   precursores_persona_inactiva=sum(not personas_id.get(f["persona_id"], {}).get("activo", False) for f in privado["precursores"]))
    textos = []
    for model, campos in ((Persona, ("nombre",)), (Grupo, ("nombre",)), (Reunion, ("titulo", "notas")),
                          (Parte, ("titulo", "texto", "seccion")), (Asignacion, ("rol",)),
                          (Salida, ("notas",)), (Limpieza, ("notas",)), (Responsabilidad, ("titulo", "notas"))):
        for campo in campos:
            for pk in model.objects.exclude(**{campo: ""}).values_list("pk", flat=True):
                textos.append(dict(modelo=model._meta.label, id=pk, campo=campo,
                                   revision_semantica="pendiente; comprobar en origen, no exportar contenido"))
    privado["textos_publicos_a_revisar"] = textos
    resumen["campos_publicos_con_contenido"] = dict(Counter(f"{f['modelo']}.{f['campo']}" for f in textos))
    problema("TERRITORIOS_SIN_TRABAJO", Territorio.objects.filter(trabajos__isnull=True).count(), "P2", "No demuestra que nunca se trabajó; solo ausencia de registros")
    problema("MANZANAS_COORDENADAS", sum(m["coordenadas_invalidas"] for m in manzanas), "P1", "Revisar coordenadas; no mover puntos automáticamente")

    referencias = []
    for model in apps.get_models(include_auto_created=True):
        if model._meta.app_label not in {"congregacion", "reuniones", "predicacion", "organizacion"}:
            continue
        for f in model._meta.fields:
            if f.many_to_one or f.one_to_one:
                destino = f.remote_field.model._default_manager.values(f.target_field.name)
                n = model._default_manager.filter(**{f.attname + "__isnull": False}).exclude(**{f.attname + "__in": destino}).count()
                referencias.append(dict(modelo=model._meta.label, campo=f.name, inexistentes=n))
    resumen["integridad_referencial"] = referencias
    problema("REFERENCIAS_INEXISTENTES", sum(r["inexistentes"] for r in referencias), "P0", "Relaciones inválidas; detener cualquier propuesta de aplicación")
    executor = MigrationExecutor(connection)
    resumen["migraciones_pendientes"] = [f"{m.app_label}.{m.name}" for m, _ in executor.migration_plan(executor.loader.graph.leaf_nodes())]
    return resumen, privado


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--autorizar-lectura", action="store_true", help="No sustituye autorización expresa del propietario")
    p.add_argument("--autorizacion-ref", required=True)
    p.add_argument("--base-esperada", required=True)
    p.add_argument("--rol-esperado", required=True)
    p.add_argument("--propietario-esperado", required=True)
    p.add_argument("--host-esperado", default="127.0.0.1")
    p.add_argument("--puerto-esperado", type=int, default=5432)
    p.add_argument("--salida", required=True)
    args = p.parse_args()
    if not args.autorizar_lectura:
        p.error("Sin autorización de lectura no se abre ninguna conexión.")
    salida = ruta_privada(args.salida)
    if salida.exists():
        p.error("La salida existe: no se sobrescriben diagnósticos.")
    sys.path.insert(0, str(RAIZ / "backend"))
    from dotenv import load_dotenv
    load_dotenv(RAIZ / "backend/.env", override=True)
    os.environ["DJANGO_SETTINGS_MODULE"] = "config.settings"
    import django
    django.setup()
    from django.db import connection, transaction
    from django.utils import timezone
    cfg = connection.settings_dict
    if (cfg["NAME"], cfg["USER"], cfg["HOST"], str(cfg["PORT"])) != (args.base_esperada, args.rol_esperado, args.host_esperado, str(args.puerto_esperado)):
        raise ValueError("La configuración no coincide con el alcance autorizado.")
    with transaction.atomic():
        with connection.cursor() as cursor:
            cursor.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
            cursor.execute("SET LOCAL statement_timeout = 20000")
            cursor.execute("SET LOCAL lock_timeout = 3000")
            identidad = verificar_identidad(cursor, args.base_esperada, args.rol_esperado,
                                             args.propietario_esperado, args.host_esperado, args.puerto_esperado)
        resumen, detalle = diagnostico(timezone.localdate())
    meta = dict(identidad, fecha_utc=datetime.now(utc.utc).isoformat(),
                autorizacion=args.autorizacion_ref, modo="REPEATABLE READ READ ONLY",
                referencia_codigo="136ed8b", cambios_aplicados=0)
    salida.mkdir(parents=True, exist_ok=False)
    escribir_json(salida / "resumen.json", dict(metadatos=meta, **resumen))
    escribir_json(salida / "detalle-privado.json", dict(metadatos=meta, **detalle))
    print("Diagnóstico de solo lectura terminado; salida privada; cero cambios aplicados.")


if __name__ == "__main__":
    main()
