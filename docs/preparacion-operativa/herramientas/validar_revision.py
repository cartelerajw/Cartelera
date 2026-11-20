"""Comprobación de una revisión privada. Sin conexión ni posibilidad de aplicación."""
import argparse
import csv
import json
from comun import ruta_privada, escribir_json
from matrices import validar_revision, comprobar_corte


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    for nombre in ("plan", "catalogo", "revision", "salida"):
        parser.add_argument("--" + nombre, required=True)
    a = parser.parse_args()
    plan_path, catalogo_path, revision_path, salida = map(ruta_privada, (a.plan, a.catalogo, a.revision, a.salida))
    if salida.exists():
        parser.error("El reporte existe: no se sobrescribe.")
    plan = json.loads(plan_path.read_text(encoding="utf-8"))
    catalogo = json.loads(catalogo_path.read_text(encoding="utf-8"))
    comprobar_corte(catalogo, plan)
    with revision_path.open(encoding="utf-8-sig", newline="") as archivo:
        filas = list(csv.DictReader(archivo, delimiter=";"))
    resultado = validar_revision(filas, plan, {p["id"] for p in catalogo["personas"]})
    por_id = {e["id_aparicion"]: e for e in plan["entradas"]}
    confirmadas = [f for f in filas if f.get("decision_revision") == "identidad_confirmada" and f.get("id_aparicion") in por_id]
    resultado.update(version_plan=plan["version_plan"], huella_plan=plan["huella_sha256"],
                     corte_catalogo=catalogo["metadatos"]["fecha_utc"],
                     identidades_confirmadas=len(confirmadas),
                     confirmadas_sin_destino=sum(por_id[f["id_aparicion"]]["destino"].get("id") is None for f in confirmadas),
                     operaciones_autorizadas=0, modo="Validación de archivo, sin aplicación")
    escribir_json(salida, resultado)
    print(json.dumps({"errores": len(resultado["errores"]), "decisiones": resultado["decisiones"],
                      "operaciones_autorizadas": 0, "cambios_aplicados": 0}))
    return 1 if resultado["errores"] else 0


if __name__ == "__main__":
    raise SystemExit(main())
