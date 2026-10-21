"""Lectura conservadora de la Guía española: propone datos, nunca escribe."""

import hashlib
import re
import threading
import unicodedata
from datetime import date, timedelta

import pypdfium2 as pdfium

_pdf_lock = threading.Lock()  # PDFium no permite uso concurrente en hilos.
MAX_PDF_BYTES = 10 * 1024 * 1024
MESES = dict(
    zip(
        (
            "ENERO",
            "FEBRERO",
            "MARZO",
            "ABRIL",
            "MAYO",
            "JUNIO",
            "JULIO",
            "AGOSTO",
            "SEPTIEMBRE",
            "OCTUBRE",
            "NOVIEMBRE",
            "DICIEMBRE",
        ),
        range(1, 13),
    )
)
ENCABEZADO = re.compile(
    r"(?m)^\s*(?:(\d{1,2})\s*[-–]\s*(\d{1,2})\s+DE\s+([A-Z]+)|"
    r"(\d{1,2})\s+DE\s+([A-Z]+)\s+A\s+(\d{1,2})\s+DE\s+([A-Z]+))\s+(.+)$"
)
SECCIONES = [
    "Tesoros de la Biblia",
    "Seamos mejores maestros",
    "Nuestra vida cristiana",
]


def limpiar(texto):
    # Acentos redundantes de fuentes especiales, guiones de corte y ornamentos.
    texto = re.sub(r"\s*[´˜]\s*", "", texto)
    texto = texto.replace("\ufffe", "").replace("\u00ad", "")
    texto = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", texto.replace("\r", ""))
    texto = texto.replace("ı", "í")
    texto = re.sub(r"(?<=\w)-\s*\n\s*(?=\w)", "", texto)
    return re.sub(r"[ \t]+", " ", texto)


def plano(texto):
    return "".join(
        c
        for c in unicodedata.normalize("NFD", texto)
        if unicodedata.category(c) != "Mn"
    ).upper()


def detalle_sin_separadores(texto):
    # La Guía usa líneas largas de guiones bajos como separadores gráficos.
    # Solo se retiran líneas completas inequívocas, antes de unir el texto.
    # Los signos sueltos, guiones bajos internos y líneas breves se conservan.
    lineas = [
        linea for linea in texto.splitlines()
        if not re.fullmatch(r"[ \t]*_{20,}[ \t]*", linea)
    ]
    return " ".join("\n".join(lineas).split()).strip(" _")


def parte(seccion, tipo, titulo, minutos=None, roles=(), texto=""):
    return {
        "seccion": seccion,
        "tipo_actividad": tipo,
        "titulo": titulo[:250],
        "texto": texto,
        "duracion_minutos": minutos,
        "asignaciones": [
            {"rol": rol, "persona": None, "requerido": None} for rol in roles
        ],
    }


def analizar_semana(texto, inicio, fin, referencia, paginas):
    # Se permite salto de línea dentro de los rótulos de sección.
    etiquetas = [
        r"TESOROS\s+DE LA BIBLIA",
        r"SEAMOS\s+MEJORES MAESTROS",
        r"NUESTRA\s+VIDA CRISTIANA",
    ]
    marcas = [re.search(p, texto, re.I) for p in etiquetas]
    if not all(marcas) or not (
        marcas[0].start() < marcas[1].start() < marcas[2].start()
    ):
        raise ValueError("No se reconocieron las tres secciones de una semana.")
    apertura = re.search(
        r"Canción\s+(\d+)\s+y\s+oración\s+Palabras de introducción\s*\((\d+)\s+mins?\.?\)",
        texto,
        re.I,
    )
    cierre = re.search(
        r"Palabras de conclusión\s*\((\d+)\s+mins?\.?\)\s*[_ ]*\s*Canción\s+(\d+)\s+y\s+oración",
        texto,
        re.I,
    )
    if not apertura or not cierre:
        raise ValueError(
            "No se reconoce la apertura o el cierre; revisa el formato del PDF."
        )
    partes = [
        parte("Encabezado", "informativa", "Referencia semanal", texto=referencia),
        parte("Apertura", "cancion", f"Canción {apertura[1]}"),
        parte("Apertura", "oracion", "Oración inicial", roles=["Oración"]),
        parte(
            "Apertura",
            "introduccion",
            "Palabras de introducción",
            int(apertura[2]),
            ["Presidente"],
        ),
    ]
    numeros = []
    for indice, marca in enumerate(marcas):
        limite = marcas[indice + 1].start() if indice < 2 else cierre.start()
        bloque = texto[marca.end() : limite]
        if indice == 2:
            cancion = re.search(r"Canción\s+(\d+)", bloque, re.I)
            if not cancion:
                raise ValueError("No se reconoce la canción intermedia.")
            partes.append(parte(SECCIONES[indice], "cancion", f"Canción {cancion[1]}"))
        actividades = list(re.finditer(r"(?m)^\s*(\d+)\.\s+", bloque))
        if not actividades:
            raise ValueError("Una sección no contiene actividades reconocibles.")
        for posicion, actividad in enumerate(actividades):
            numero = int(actividad[1])
            numeros.append(numero)
            contenido = bloque[
                actividad.end() : actividades[posicion + 1].start()
                if posicion + 1 < len(actividades)
                else len(bloque)
            ]
            contenido = contenido.replace(apertura[0], "")
            duracion = re.search(r"\((\d+)\s+mins?\.?\)", contenido)
            if not duracion:
                raise ValueError(
                    f"No se reconoce la duración de la actividad {numero}."
                )
            titulo = " ".join(contenido[: duracion.start()].split()).strip(" _")
            detalle = detalle_sin_separadores(contenido[duracion.end() :])
            if not titulo or len(titulo) > 245:
                raise ValueError("Un título no se reconoce con seguridad.")
            tipo, roles = "expositiva", ["Encargado"]
            if "lectura de la biblia" in titulo.lower():
                tipo, roles = "lectura", ["Estudiante"]
            elif "estudio bíblico de la congregación" in titulo.lower():
                tipo, roles = "estudio", ["Conductor", "Lector"]
            elif indice == 1:
                if "análisis con el auditorio" in detalle.lower():
                    tipo, roles = "preguntas_respuestas", ["Encargado"]
                elif "discurso" in titulo.lower():
                    tipo, roles = "expositiva", ["Estudiante"]
                else:
                    tipo, roles = "demostracion", ["Estudiante", "Ayudante"]
            partes.append(
                parte(
                    SECCIONES[indice],
                    tipo,
                    f"{numero}. {titulo}",
                    int(duracion[1]),
                    roles,
                    detalle,
                )
            )
    if numeros != list(range(1, len(numeros) + 1)):
        raise ValueError("La numeración de actividades está incompleta o repetida.")
    partes.extend(
        [
            parte(
                "Cierre",
                "conclusion",
                "Palabras de conclusión",
                int(cierre[1]),
                ["Presidente"],
            ),
            parte("Cierre", "cancion", f"Canción {cierre[2]}"),
            parte("Cierre", "oracion", "Oración final", roles=["Oración"]),
        ]
    )
    return {
        "inicio": inicio.isoformat(),
        "fin": fin.isoformat(),
        "referencia": referencia,
        "paginas": paginas,
        "partes": partes,
        "advertencias": [
            "Revisa el texto extraído frente al PDF antes de guardar.",
            "Los tipos y puestos son sugeridos y editables; no establecen requisitos de publicación.",
            "Las canciones y oraciones no tienen duración indicada; revisa los horarios.",
        ],
    }


def analizar_paginas(paginas, anio):
    grupos, avisos, actual = [], [], None
    for numero, bruto in enumerate(paginas, 1):
        texto = limpiar(bruto)
        # La portada/material adicional no tienen una secuencia que empiece en 1.
        encabezado = ENCABEZADO.search(plano(texto))
        empieza = bool(re.search(r"(?m)^\s*1\.\s+", texto))
        if encabezado and empieza:
            if encabezado[1]:
                d1, d2, mes = (
                    int(encabezado[1]),
                    int(encabezado[2]),
                    MESES.get(encabezado[3]),
                )
                inicio, fin = date(anio, mes, d1), date(anio, mes, d2)
            else:
                m1, m2 = MESES.get(encabezado[5]), MESES.get(encabezado[7])
                inicio = date(anio, m1, int(encabezado[4]))
                fin = date(anio + (m2 < m1), m2, int(encabezado[6]))
            if inicio.weekday() != 0 or fin - inicio != timedelta(days=6):
                raise ValueError(
                    "El año o el intervalo semanal no concuerda con lunes a domingo."
                )
            if any(g["inicio"] == inicio for g in grupos):
                raise ValueError("Se detectaron semanas repetidas en el PDF.")
            # Quitar encabezado y número de página, incluso cuando están al final.
            lineas = texto.splitlines()
            lineas = [
                linea
                for linea in lineas
                if not ENCABEZADO.fullmatch(plano(linea))
                and not re.fullmatch(r"\s*\d+\s*", linea)
            ]
            referencia = re.sub(rf"\s+{numero}$", "", encabezado[8]).strip()
            actual = {
                "inicio": inicio,
                "fin": fin,
                "referencia": referencia,
                "texto": "\n".join(lineas),
                "paginas": [numero],
            }
            grupos.append(actual)
        elif (
            actual
            and not encabezado
            and not re.search(r"Palabras de conclusión", actual["texto"], re.I)
        ):
            actual["texto"] += "\n" + re.sub(r"(?m)^\s*\d+\s*$", "", texto)
            actual["paginas"].append(numero)
        else:
            avisos.append(
                f"Página {numero}: portada o material complementario no incorporado automáticamente."
            )
    if not grupos:
        raise ValueError(
            "No se reconocen semanas de la Guía española. No se admiten escaneos sin texto."
        )
    semanas = [
        analizar_semana(
            g["texto"], g["inicio"], g["fin"], g["referencia"], g["paginas"]
        )
        for g in grupos
    ]
    return {"semanas": semanas, "advertencias": avisos}


def leer_pdf(contenido, anio):
    if len(contenido) > MAX_PDF_BYTES:
        raise ValueError("La Guía supera el máximo de 10 MB. Selecciona un PDF más pequeño.")
    if not contenido.startswith(b"%PDF-"):
        raise ValueError("El archivo no es un PDF. Selecciona la Guía en PDF.")
    try:
        with _pdf_lock, pdfium.PdfDocument(contenido) as documento:
            if not 1 <= len(documento) <= 32:
                raise ValueError("La Guía debe tener entre 1 y 32 páginas.")
            textos = []
            for pagina in documento:
                texto = pagina.get_textpage()
                try:
                    if texto.count_chars() > 200000:
                        raise ValueError(
                            "El PDF contiene una página demasiado extensa."
                        )
                    textos.append(texto.get_text_range())
                finally:
                    texto.close()
                    pagina.close()
    except pdfium.PdfiumError as exc:
        raise ValueError(
            "No se pudo leer el PDF; verifica que no esté protegido o dañado."
        ) from exc
    return {
        **analizar_paginas(textos, anio),
        "sha256": hashlib.sha256(contenido).hexdigest(),
    }
