"""Genera propuestas privadas, sin ninguna operación de aplicación."""

import hashlib
import json
import unicodedata
from collections import Counter
from datetime import datetime, timezone
from difflib import SequenceMatcher
from pathlib import Path

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import connection, transaction
from congregacion.models import Persona, Precursor
from reuniones.models import Reunion, Parte, Asignacion, Apoyo
from predicacion.models import Salida
from organizacion.models import Responsabilidad


def normalizar(texto):
    return " ".join(
        "".join(
            c
            for c in unicodedata.normalize("NFD", texto)
            if not unicodedata.combining(c)
        )
        .casefold()
        .split()
    )


def huella(valor):
    return hashlib.sha256(
        json.dumps(
            valor,
            ensure_ascii=False,
            sort_keys=True,
            default=str,
            separators=(",", ":"),
        ).encode()
    ).hexdigest()


def candidatos(nombre, personas):
    if normalizar(nombre) in {
        "a confirmar",
        "por confirmar",
        "pendiente",
        "sin asignar",
        "vacante",
        "a definir",
        "por definir",
    }:
        return "marcador", [], None
    exactos = [p for p in personas if p["nombre"] == nombre]
    variantes = [p for p in personas if normalizar(p["nombre"]) == normalizar(nombre)]
    if exactos or variantes:
        lista = exactos or variantes
        tipo = "exacta" if exactos else "variante"
        return (
            (tipo if len(lista) == 1 else "ambigua"),
            lista,
            lista[0]["id"] if len(lista) == 1 and lista[0]["activo"] else None,
        )
    similares = [
        {
            **p,
            "similitud_textual": round(
                SequenceMatcher(
                    None, normalizar(nombre), normalizar(p["nombre"])
                ).ratio(),
                3,
            ),
        }
        for p in personas
    ]
    similares = sorted(
        (p for p in similares if p["similitud_textual"] >= 0.60),
        key=lambda p: (-p["similitud_textual"], p["id"]),
    )[:3]
    return ("ambigua" if similares else "sin_candidato"), similares, None


class Command(BaseCommand):
    help = (
        "Prepara un plan privado de conciliación READ ONLY. No aplica correspondencias."
    )

    def add_arguments(self, parser):
        parser.add_argument(
            "--fuentes", default="datos-locales/carga-publica-2026-10-16"
        )
        parser.add_argument("--salida")

    def handle(self, *args, **options):
        raiz = settings.BASE_DIR.parent
        privado = (raiz / "datos-locales").resolve()
        fecha = datetime.now(timezone.utc).strftime("%Y%m%dT%H%M%SZ")
        fuente = (raiz / options["fuentes"]).resolve()
        salida = (
            raiz
            / (options["salida"] or f"datos-locales/planes-conciliacion/plan-{fecha}")
        ).resolve()
        if not fuente.is_relative_to(privado) or not salida.is_relative_to(privado):
            raise CommandError(
                "Fuentes y salida deben permanecer dentro de datos-locales, fuera de Git."
            )
        if salida.exists():
            raise CommandError(
                "La salida ya existe; no se sobrescriben planes ni revisiones."
            )
        nombres = [
            "conciliacion-nombres.json",
            "vida-importada.json",
            "vida-preparada.json",
            "reunion-publica-importada.json",
            "apoyo-importado.json",
            "organizacion-importada.json",
            "predicacion-importada.json",
        ]
        archivos = {n: (fuente / n).read_bytes() for n in nombres}
        datos = {n: json.loads(b) for n, b in archivos.items()}
        with transaction.atomic():
            with connection.cursor() as cursor:
                cursor.execute(
                    "SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY"
                )
            personas = list(
                Persona.objects.order_by("pk").values("id", "nombre", "activo")
            )
            snapshot = {
                m._meta.label: list(m.objects.order_by("pk").values())
                for m in [
                    Persona,
                    Reunion,
                    Parte,
                    Asignacion,
                    Apoyo,
                    Salida,
                    Responsabilidad,
                    Precursor,
                ]
            }
            entradas = []
            for grupo in datos["conciliacion-nombres.json"]["entradas"]:
                for aparicion in grupo["apariciones"]:
                    tipo, opciones, propuesto = candidatos(
                        grupo["nombre_fuente"], personas
                    )
                    destino = self.destino(aparicion, datos)
                    actual = destino.get("persona_actual_id")
                    if actual is not None:
                        destino["estado"] = "ya_resuelto_revisar"
                        propuesto = (
                            actual  # Nunca proponer sobrescribir un puesto ya resuelto.
                        )
                    entradas.append(
                        {
                            "id_aparicion": huella(
                                {"informe": aparicion["informe"], "origen": aparicion}
                            )[:24],
                            "origen": aparicion,
                            "nombre_fuente": grupo["nombre_fuente"],
                            "tipo_coincidencia": tipo,
                            "candidatos_no_confirmados": opciones,
                            "destino": destino,
                            "valores_actuales": {"persona_id": actual},
                            "valores_propuestos": {"persona_id": propuesto},
                            "decision": "pendiente",
                            "persona_confirmada_id": None,
                            "advertencia": "Propuesta textual sin autorización de aplicación. No crear personas ni aplicar cambios.",
                        }
                    )
            if len(entradas) != datos["conciliacion-nombres.json"][
                "apariciones_pendientes"
            ] or len({e["id_aparicion"] for e in entradas}) != len(entradas):
                raise CommandError(
                    "La cobertura o las claves de apariciones no son coherentes; revisar fuentes sin aplicar cambios."
                )
            plan = {
                "schema_version": 1,
                "version_plan": f"a02-{fecha}",
                "creado_utc": fecha,
                "modo": "solo_lectura",
                "autorizacion_aplicacion": None,
                "fuentes": {
                    n: hashlib.sha256(b).hexdigest() for n, b in archivos.items()
                },
                "huella_datos_consultados": huella(snapshot),
                "entradas": entradas,
            }
        plan["huella_sha256"] = huella(plan)
        resumen = {
            "nombres_fuente": len({e["nombre_fuente"] for e in entradas}),
            "version": plan["version_plan"],
            "huella_sha256": plan["huella_sha256"],
            "apariciones": len(entradas),
            "coincidencias": dict(Counter(e["tipo_coincidencia"] for e in entradas)),
            "destinos": dict(Counter(e["destino"]["estado"] for e in entradas)),
            "confirmaciones": 0,
            "cambios_aplicados": 0,
        }
        contenido_plan = json.dumps(plan, ensure_ascii=False, indent=2, default=str)
        salida.mkdir(parents=True)
        (salida / "plan.json").write_text(contenido_plan, encoding="utf-8")
        (salida / "resumen.json").write_text(
            json.dumps(resumen, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        revision = {
            "version_plan": plan["version_plan"],
            "huella_plan": plan["huella_sha256"],
            "revisiones": [
                {
                    "id_aparicion": e["id_aparicion"],
                    "decision": "pendiente",
                    "persona_confirmada_id": None,
                    "revisor": "",
                    "evidencia": "",
                }
                for e in entradas
            ],
        }
        (salida / "revision.json").write_text(
            json.dumps(revision, ensure_ascii=False, indent=2), encoding="utf-8"
        )
        lineas = [
            "# Plan privado de conciliación",
            "",
            f"Versión: {plan['version_plan']}",
            f"Huella canónica del plan: {plan['huella_sha256']}",
            "",
            "No editar plan.json: es la propuesta inmutable. Revisar cada aparición y completar revision.json por ID; no autoriza aplicación. Cualquier aplicación requiere autorización posterior sobre este plan y la revisión concreta. No crear personas. Conservar las fuentes originales.",
            "",
            "| ID | Nombre fuente | Coincidencia | Destino | Persona actual ID | Propuesta ID | Candidatos (ID y nombre) |",
            "|---|---|---|---|---|---|---|",
        ]
        esc = lambda t: str(t).replace("|", "/").replace("\n", " ")
        for e in entradas:
            d = e["destino"]
            lineas.append(
                "| "
                + " | ".join(
                    esc(v)
                    for v in [
                        e["id_aparicion"],
                        e["nombre_fuente"],
                        e["tipo_coincidencia"],
                        f"{d['modelo']} {d.get('id')} · {d['estado']}",
                        e["valores_actuales"]["persona_id"],
                        e["valores_propuestos"]["persona_id"],
                        "; ".join(
                            f"{p['id']}: {p['nombre']}"
                            for p in e["candidatos_no_confirmados"]
                        ),
                    ]
                )
                + " |"
            )
        (salida / "LEEME.md").write_text("\n".join(lineas) + "\n", encoding="utf-8")
        self.stdout.write(json.dumps(resumen, ensure_ascii=False))
        self.stdout.write(f"Plan privado: {salida.relative_to(raiz)}")

    def destino(self, o, datos):
        informe = o["informe"]
        if informe in ("vida-importada.json", "reunion-publica-importada.json"):
            reuniones = [
                r for r in datos[informe]["reuniones"] if r["fecha"] == o["fecha"]
            ]
            ids = [r["id"] for r in reuniones]
            qs = Asignacion.objects.filter(
                parte__reunion_id__in=ids,
                parte__reunion__fecha=o["fecha"],
                rol=o["rol"],
            )
            if informe == "vida-importada.json":
                partes = [
                    (i, p)
                    for programa in datos["vida-preparada.json"]["programas"]
                    if programa["fecha"] == o["fecha"]
                    for i, p in enumerate(programa["partes"], 1)
                    if any(
                        a.get("fila") == o.get("fila")
                        and a["rol"] == o["rol"]
                        and a["nombre_fuente"] == o["nombre_fuente"]
                        for a in p["asignaciones"]
                    )
                ]
                if len(partes) != 1:
                    return {
                        "modelo": "reuniones.Asignacion",
                        "id": None,
                        "estado": "origen_ambiguo",
                        "localizador": o,
                    }
                orden, p = partes[0]
                qs = qs.filter(
                    parte__orden=orden,
                    parte__titulo=p["titulo"],
                    parte__seccion=p["seccion"],
                    parte__texto=p["texto"],
                )
            rows = list(qs.values("id", "parte_id", "persona_id", "requerido"))
            return self.unico(
                "reuniones.Asignacion",
                rows,
                {"reuniones_ids": ids, "fecha": o["fecha"], "rol": o["rol"]},
            )
        if informe == "predicacion-importada.json":
            originales = [
                r for r in datos[informe]["salidas"] if r["fila"] == o["fila"]
            ]
            rows = list(
                Salida.objects.filter(pk__in=[r["id"] for r in originales]).values(
                    "id", "fecha", "hora", "conductor_id"
                )
            )
            rows = [
                r
                for r in rows
                if any(
                    r["id"] == a["id"]
                    and str(r["fecha"]) == a["fecha"]
                    and str(r["hora"])[:5] == a["hora"][:5]
                    for a in originales
                )
            ]
            return self.unico(
                "predicacion.Salida",
                rows,
                {"fila": o["fila"], "campo": "conductor"},
                "conductor_id",
            )
        if informe == "apoyo-importado.json":
            ids = list(
                Reunion.objects.filter(
                    pk__in=datos[informe]["reuniones_encontradas"], fecha=o["fecha"]
                ).values_list("pk", flat=True)
            )
            if len(ids) != 1:
                return {
                    "modelo": "reuniones.Apoyo",
                    "id": None,
                    "estado": "destino_ambiguo",
                    "localizador": {"reuniones_ids": ids, "funcion": o["funcion"]},
                }
            return self.unico(
                "reuniones.Apoyo",
                list(
                    Apoyo.objects.filter(
                        reunion_id=ids[0], funcion=o["funcion"]
                    ).values("id", "persona_id")
                ),
                {"reunion_id": ids[0], "funcion": o["funcion"]},
            )
        if (
            informe == "organizacion-importada.json"
            and o["fuente"] == "responsabilidades"
        ):
            titulo = o["funcion"].strip() + " · " + o["rol"]
            return self.unico(
                "organizacion.Responsabilidad",
                list(
                    Responsabilidad.objects.filter(titulo=titulo).values(
                        "id", "persona_id"
                    )
                ),
                {"titulo": titulo},
            )
        if informe != "organizacion-importada.json" or o.get("fuente") != "precursores":
            raise CommandError(
                "Hay una fuente no soportada; revisar el plan sin aplicar correspondencias."
            )
        return {
            "modelo": "congregacion.Precursor",
            "id": None,
            "estado": "sin_registro_destino",
            "localizador": {
                "fecha_referencia": o.get("fecha_referencia"),
                "tipo": "regular",
                "persona_id": "por confirmar",
            },
            "persona_actual_id": None,
        }

    def unico(self, modelo, filas, localizador, campo="persona_id"):
        if len(filas) != 1:
            return {
                "modelo": modelo,
                "id": None,
                "estado": "sin_registro_destino" if not filas else "destino_ambiguo",
                "candidatos_destino": filas,
                "localizador": localizador,
                "persona_actual_id": None,
            }
        row = filas[0]
        return {
            "modelo": modelo,
            "id": row["id"],
            "estado": "ya_resuelto_revisar"
            if row[campo] is not None
            else "pendiente_de_asignar",
            "persona_actual_id": row[campo],
            "datos_actuales": row,
            "localizador": localizador,
        }
