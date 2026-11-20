"""Archivos de revisión locales; ninguna función aplica decisiones a la base."""
import csv
import hashlib
import json
from pathlib import Path

RAIZ = Path(__file__).resolve().parents[3]
PRIVADO = RAIZ / "datos-locales"


def huella(valor):
    return hashlib.sha256(json.dumps(valor, ensure_ascii=False, sort_keys=True,
                                     default=str, separators=(",", ":")).encode()).hexdigest()


def ruta_privada(valor):
    ruta = (RAIZ / valor).resolve()
    if not ruta.is_relative_to(PRIVADO.resolve()) or ruta == PRIVADO.resolve():
        raise ValueError("La ruta debe estar dentro de datos-locales.")
    return ruta


def escribir_json(ruta, valor):
    with ruta.open("x", encoding="utf-8") as archivo:
        json.dump(valor, archivo, ensure_ascii=False, indent=2, default=str)
        archivo.write("\n")


def celda(valor):
    if valor is None:
        return ""
    if isinstance(valor, (dict, list)):
        valor = json.dumps(valor, ensure_ascii=False, default=str)
    texto = str(valor)
    # Las comillas CSV no impiden que Excel interprete una fórmula.
    if texto.lstrip().startswith(("=", "+", "-", "@")) or texto.startswith(("\t", "\r", "\n")):
        return "'" + texto
    return texto


def escribir_csv(ruta, filas, columnas):
    with ruta.open("x", encoding="utf-8-sig", newline="") as archivo:
        writer = csv.DictWriter(archivo, fieldnames=columnas, delimiter=";",
                                quoting=csv.QUOTE_ALL, extrasaction="raise")
        writer.writeheader()
        for fila in filas:
            writer.writerow({k: celda(fila.get(k)) for k in columnas})


def verificar_plan(plan):
    esperada = plan.get("huella_sha256")
    if not esperada or huella({k: v for k, v in plan.items() if k != "huella_sha256"}) != esperada:
        raise ValueError("El plan no conserva su huella canónica.")
    ids = [e["id_aparicion"] for e in plan["entradas"]]
    if len(set(ids)) != len(ids):
        raise ValueError("Hay IDs de aparición repetidos.")
    return esperada
