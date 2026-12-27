"""Adaptador de Excel para la revisión y la creación de borradores del panel."""
import unicodedata
from contextlib import closing
from datetime import date, datetime, time
from zipfile import BadZipFile, ZipFile
from zlib import error as ErrorCompresion
from xml.etree.ElementTree import ParseError

from defusedxml.common import DefusedXmlException
from openpyxl import load_workbook
from openpyxl.utils.exceptions import InvalidFileException
from rest_framework.exceptions import ValidationError


def encabezado(texto):
    texto = unicodedata.normalize("NFD", str(texto).casefold())
    return "_".join("".join(c for c in texto if not unicodedata.combining(c)).split())


def valor(celda, campo):
    dato = celda.value
    if dato is None:
        return ""
    if celda.data_type in ("f", "e"):
        raise ValidationError(f"Celda {celda.coordinate}. Pegá el valor sin fórmulas ni errores.")
    if isinstance(dato, datetime) and dato.time() == time.min:
        dato = dato.date()
    if campo == "fecha" and isinstance(dato, date) and not isinstance(dato, datetime):
        return dato.strftime("%d/%m/%Y")
    if campo in ("hora", "inicio", "fin") and isinstance(dato, time):
        if not dato.second and not dato.microsecond:
            return dato.strftime("%H:%M")
        raise ValidationError(f"Celda {celda.coordinate}. Indicá horas y minutos sin segundos.")
    if isinstance(dato, date | time) or celda.is_date:
        raise ValidationError(f"Celda {celda.coordinate}. Revisá el formato de fecha u hora.")
    if isinstance(dato, float) and dato.is_integer():
        dato = int(dato)
    return str(dato).strip()


def filas_excel(hoja, columnas, max_filas):
    # Algunos editores exportan un rango usado incorrecto o lleno de filas vacías.
    hoja.reset_dimensions()
    indices = {}
    filas = []
    caracteres = 0
    for numero, fila in enumerate(hoja.iter_rows(), 1):
        if numero > 1000 or (not indices and numero > 20):
            break
        presentes = {i for i, celda in enumerate(fila)
                     if celda.value is not None and str(celda.value).strip()}
        if not presentes:
            continue
        if not indices:
            campos = {i: encabezado(fila[i].value) for i in presentes}
            if sorted(campos.values()) == sorted(columnas):
                indices = {campo: i for i, campo in campos.items()}
            continue
        if presentes.difference(indices.values()):
            raise ValidationError(f"Fila {numero}. Hay datos en una columna sin encabezado.")
        if len(filas) >= max_filas:
            raise ValidationError(f"Dividí el archivo en lotes de hasta {max_filas} filas.")
        datos = {c: valor(fila[indices[c]], c) if indices[c] in presentes else "" for c in columnas}
        caracteres += sum(map(len, datos.values()))
        if caracteres > 512 * 1024:
            raise ValidationError("Hay demasiado texto. Dividí la planilla en archivos más pequeños.")
        filas.append((numero, datos))
    else:
        if filas:
            return filas
        if indices:
            raise ValidationError("Completá al menos una fila debajo de los encabezados.")
    if indices:
        raise ValidationError("Ubicá los datos dentro de las primeras 1000 filas de la hoja Datos.")
    raise ValidationError(
        "Busqué los encabezados en las primeras 20 filas. Copiá todos los de la plantilla "
        "de esta sección, sin agregar ni repetir columnas."
    )


def leer_excel(archivo, columnas, max_filas):
    try:
        with ZipFile(archivo) as paquete:
            archivos = paquete.infolist()
            if len(archivos) > 200 or sum(a.file_size for a in archivos) > 8 * 1024 * 1024:
                raise ValidationError("El libro es demasiado grande. Copiá la hoja Datos a un libro nuevo.")
            if any(a.flag_bits & 1 or a.filename.lower().endswith(".bin") for a in archivos):
                raise ValidationError("Usá un archivo .xlsx sin macros ni contraseña.")
        archivo.seek(0)
        with closing(load_workbook(archivo, read_only=True, data_only=False, keep_links=False)) as libro:
            if "Datos" not in libro.sheetnames or libro["Datos"].sheet_state != "visible":
                raise ValidationError("El archivo debe tener una hoja visible llamada Datos.")
            return filas_excel(libro["Datos"], columnas, max_filas)
    except (BadZipFile, InvalidFileException, ErrorCompresion, DefusedXmlException, ParseError,
            OSError, ValueError, TypeError, IndexError, KeyError, OverflowError, EOFError,
            AttributeError, NotImplementedError) as exc:
        raise ValidationError("No se pudo leer el libro. Guardalo como Excel (.xlsx) sin contraseña.") from exc
