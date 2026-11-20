"""Prepara CSV privados para revisar en una hoja de cálculo; no conecta a PostgreSQL."""
import argparse
from collections import Counter
import json
from comun import ruta_privada, escribir_csv, escribir_json, verificar_plan, huella

DECISIONES = {"pendiente", "identidad_confirmada", "rechazar_propuesta", "sin_correspondencia",
              "marcador_no_persona", "requiere_investigacion"}
CONTROL = ["decision_revision", "motivo", "revisor", "fecha_revision",
           "autorizacion_aplicacion", "estado_aplicacion"]


def comprobar_corte(detalle, plan):
    """No mezclar candidatos o destinos con un catálogo de otro corte."""
    personas = {p["id"]: p for p in detalle["personas"]}
    destinos = {
        "reuniones.Asignacion": ({f["id"]: f for f in detalle.get("a02", [])}, "persona_id"),
        "predicacion.Salida": ({f["id"]: f for f in detalle.get("salidas", [])}, "conductor_id"),
        "reuniones.Apoyo": ({f["id"]: f for f in detalle.get("apoyos", [])}, "persona_id"),
        "organizacion.Responsabilidad": ({f["id"]: f for f in detalle.get("responsabilidades", [])}, "persona_id"),
        "congregacion.Precursor": ({f["id"]: f for f in detalle.get("precursores", [])}, "persona_id"),
    }
    for e in plan["entradas"]:
        for candidato in e.get("candidatos_no_confirmados", []):
            actual = personas.get(candidato["id"])
            if actual is None or any(actual[campo] != candidato[campo] for campo in ("nombre", "activo")):
                raise ValueError("Candidato distinto al catálogo del corte: detener y revalidar plan.")
        d = e["destino"]
        if d.get("id") is not None:
            filas, campo = destinos[d["modelo"]]
            if d["id"] not in filas or filas[d["id"]][campo] != e["valores_actuales"]["persona_id"]:
                raise ValueError("El destino cambió respecto al plan: no generar ni validar decisiones.")


def preparar(diagnostico, plan, salida):
    detalle = json.loads((diagnostico / "detalle-privado.json").read_text(encoding="utf-8"))
    resumen = json.loads((diagnostico / "resumen.json").read_text(encoding="utf-8"))
    referencia = verificar_plan(plan)
    comprobar_corte(detalle, plan)
    salida.mkdir(parents=True, exist_ok=False)
    inventario = {}

    def exportar(nombre, filas, columnas):
        filas = [dict(f, decision_revision="pendiente", motivo="", revisor="", fecha_revision="",
                      autorizacion_aplicacion="no_concedida", estado_aplicacion="no_aplicado") for f in filas]
        escribir_csv(salida / nombre, filas, columnas + CONTROL)
        inventario[nombre] = len(filas)

    identidades = []
    for e in plan["entradas"]:
        d = e["destino"]
        identidades.append(dict(id_aparicion=e["id_aparicion"], version_plan=plan["version_plan"],
                                huella_plan=referencia, tipo=e["tipo_coincidencia"], nombre_fuente=e["nombre_fuente"],
                                procedencia=e["origen"], modelo_destino=d["modelo"], destino_id=d.get("id"),
                                localizador=d["localizador"], estado_destino=d["estado"],
                                persona_actual_id=e["valores_actuales"]["persona_id"],
                                propuesta_no_confirmada=e["valores_propuestos"]["persona_id"],
                                candidatos=e["candidatos_no_confirmados"], persona_confirmada_id="",
                                requiere_creacion=d.get("id") is None, autorizacion_creacion="no_concedida"))
    exportar("00-identidades.csv", identidades, list(identidades[0]) if identidades else [])
    lote = [f for f in identidades if f["tipo"] == "variante"][:10]
    exportar("lote-01-variantes.csv", lote, list(identidades[0]) if identidades else [])
    persona_cols = ["id", "nombre", "activo", "usuario_id"]
    personas = [dict(f, nombre_propuesto="", activo_propuesto="") for f in detalle["personas"]]
    exportar("01-personas.csv", personas, persona_cols + ["nombre_propuesto", "activo_propuesto"])
    cuentas = [dict(f, persona_propuesta_id="", rol_propuesto="") for f in detalle["cuentas"]]
    exportar("02-cuentas.csv", cuentas, list(cuentas[0]) if cuentas else ["id", "usuario", "persona_propuesta_id", "rol_propuesto"])
    for nombre, clave in [("03-grupos.csv", "grupos"), ("03b-integrantes.csv", "integrantes"),
                          ("04-a02.csv", "a02"), ("05-programas.csv", "programas"),
                          ("06-predicacion.csv", "salidas"), ("06b-lugares.csv", "lugares"),
                          ("08-limpieza.csv", "limpieza"), ("09-responsabilidades.csv", "responsabilidades"),
                          ("10-precursores.csv", "precursores"), ("11-textos-publicos.csv", "textos_publicos_a_revisar")]:
        filas = [dict(f) for f in detalle[clave]]
        for f in filas:
            if clave == "a02":
                f.update(clasificacion_propuesta="", persona_propuesta_id="",
                         dependencias_identidad=[e["id_aparicion"] for e in plan["entradas"] if e["destino"]["modelo"] == "reuniones.Asignacion" and e["destino"].get("id") == f["id"]])
            elif clave == "programas":
                f.update(decision_vigencia="", semana_objetivo_nueva="")
            elif clave == "grupos":
                f.update(superintendente_propuesto_id="", auxiliar_propuesto_id="")
            elif clave == "integrantes":
                f.update(grupo_propuesto_id="", pertenencia_activa_propuesta="")
            elif clave == "salidas":
                f.update(conductor_propuesto_id="", lugar_propuesto_id="", territorios_propuestos="", punto_encuentro_propuesto="")
        exportar(nombre, filas, list(filas[0]) if filas else ["id"])
    territorios = [{k: v for k, v in t.items() if k != "geometria"} for t in detalle["territorios"]]
    exportar("07-territorios.csv", territorios, list(territorios[0]) if territorios else ["id"])
    exportar("07b-manzanas.csv", detalle["manzanas"], list(detalle["manzanas"][0]) if detalle["manzanas"] else ["id"])
    metadata = dict(base=detalle["metadatos"]["base"], fecha_corte=detalle["metadatos"]["fecha_utc"],
                    version_plan=plan["version_plan"], huella_plan=referencia,
                    huella_detalle=huella(detalle), matrices=inventario,
                    decisiones_precargadas=0, cambios_aplicados=0)
    escribir_json(salida / "manifest.json", metadata)
    (salida / "LEEME.md").write_text(
        "# Revisión privada, sin aplicación\n\n"
        "Estos CSV contienen datos identificables. No subirlos a Git ni enviarlos a servicios externos.\n\n"
        "1. Conservar los originales y trabajar en una copia local. Abrir como UTF-8, separador punto y coma; mantener IDs como texto.\n"
        "2. Revisar por ID la procedencia y los candidatos del plan. La similitud no confirma identidad.\n"
        "3. Registrar decision_revision, motivo, revisor y fecha. Para identidad_confirmada indicar persona_confirmada_id existente.\n"
        "4. Confirmar una identidad no autoriza crear un registro, aplicar correspondencias, reclasificar ni publicar.\n"
        "5. Autorizaciones permanecen no_concedida y estado_aplicacion no_aplicado. Ningún programa lee estos CSV para escribir en la base.\n"
        "6. Dejar dudas pendientes. Los registros sin destino se revisan por separado aunque la identidad sea conocida.\n"
        "7. Los programas con fecha pasada no deben trasladarse de semana por suposición. Revisar si son historia o contenido a actualizar.\n"
        "8. Antes de una futura aplicación autorizada habrá que revalidar la base y los valores actuales; este corte no evita cambios posteriores.\n"
        "9. En 04-a02 usar clasificacion_propuesta: necesario, opcional o por_definir. Vacío significa sin decisión; nunca equivale a opcional.\n"
        "10. lote-01-variantes.csv es un subconjunto de lectura de diez casos, no un plan adicional. Registrar por ID en el archivo completo y validar ese archivo de 123 filas.\n"
        "11. Para otras áreas, anotar cambios en las columnas de propuesta o motivo. Conservar los valores de origen y no conceder autorizaciones desde una celda.\n",
        encoding="utf-8")
    return metadata


def validar_revision(filas, plan, personas):
    """Valida estructura y decisiones de una copia; no las aplica ni las aprueba."""
    referencia = verificar_plan(plan)
    esperadas = {e["id_aparicion"]: e for e in plan["entradas"]}
    ids = [f.get("id_aparicion") for f in filas]
    errores = []
    if Counter(ids) != Counter(esperadas.keys()):
        errores.append("IDs faltantes, nuevos o repetidos: la cobertura debe coincidir con el plan.")
    destinos = {}
    for fila in filas:
        pk = fila.get("id_aparicion")
        if pk not in esperadas:
            continue
        e = esperadas[pk]
        if fila.get("huella_plan") != referencia or fila.get("version_plan") != plan["version_plan"]:
            errores.append(f"{pk}: referencia de plan distinta.")
        if fila.get("modelo_destino") != e["destino"]["modelo"] or str(fila.get("destino_id") or "") != str(e["destino"].get("id") or ""):
            errores.append(f"{pk}: destino alterado; no modificar procedencia.")
        decision = fila.get("decision_revision")
        if decision not in DECISIONES:
            errores.append(f"{pk}: decisión no admitida.")
        persona = fila.get("persona_confirmada_id")
        if decision == "identidad_confirmada":
            if not str(persona).isdigit() or int(persona) not in personas:
                errores.append(f"{pk}: la persona no pertenece al catálogo del corte.")
            if not all(fila.get(c, "").strip() for c in ("motivo", "revisor", "fecha_revision")):
                errores.append(f"{pk}: falta motivo, revisor o fecha.")
            destino = (e["destino"]["modelo"], e["destino"].get("id"))
            if destino[1] is not None and destino in destinos and destinos[destino] != persona:
                errores.append(f"{pk}: decisiones incompatibles sobre un mismo destino.")
            destinos[destino] = persona
        elif persona not in (None, ""):
            errores.append(f"{pk}: persona confirmada sin confirmar identidad.")
        if any(fila.get(c) != "no_concedida" for c in ("autorizacion_creacion", "autorizacion_aplicacion")) or fila.get("estado_aplicacion") != "no_aplicado":
            errores.append(f"{pk}: el archivo no puede conceder autorización ni marcar aplicación.")
    return {"errores": errores, "decisiones": dict(Counter(f.get("decision_revision") for f in filas)),
            "autorizacion_aplicacion": False, "cambios_aplicados": 0,
            "limite": "Valida contra el catálogo del corte, no contra una base actual ni una aprobación humana."}


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--diagnostico", required=True)
    p.add_argument("--plan", required=True)
    p.add_argument("--salida", required=True)
    a = p.parse_args()
    diagnostico_dir, plan_path, salida = map(ruta_privada, (a.diagnostico, a.plan, a.salida))
    plan = json.loads(plan_path.read_text(encoding="utf-8"))
    if salida.exists():
        p.error("La salida existe; no sobrescribir revisiones.")
    metadata = preparar(diagnostico_dir, plan, salida)
    print(json.dumps(metadata, ensure_ascii=False))


if __name__ == "__main__":
    main()
