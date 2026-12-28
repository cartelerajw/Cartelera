"""Lectura conservadora de la Guía española: propone datos, nunca escribe."""

import hashlib
import re
import unicodedata
from datetime import date, timedelta

import pypdfium2 as pdfium
from config.pdf import pdf_lock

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
    r"(?m)^ *(?:(\d{1,2}) *[-–] *(\d{1,2}) DE ([A-Z]+)|"
    r"(\d{1,2}) DE ([A-Z]+) A (\d{1,2}) DE ([A-Z]+))(?: +(.*))?$"
)
CONTINUA = re.compile(r"(?im)^ *contin[uú]a en la p[aá]gina +(\d{1,3})\.? *$")
TESOROS = r"TESOROS\s+DE LA BIBLIA"
SECCIONES = [
    "Tesoros de la Biblia",
    "Seamos mejores maestros",
    "Nuestra vida cristiana",
]


def limpiar(texto):
    # Acentos redundantes de fuentes especiales, guiones de corte y ornamentos.
    # Algunas fuentes de preguntas duplican la consonante posterior a la tilde.
    for origen, destino in (("C´mmo", "Cómo"), ("Cu´ll", "Cuál"), ("Despu´ss", "Después"), ("Qu´e", "Qué")):
        texto = re.sub(r"\b" + origen.replace("´", r"\s*´\s*") + r"\b", destino, texto)
    # Cuando el acento abre la palabra, el espacio precedente sí es significativo.
    texto = re.sub(r"\b(el|los|en|por|sobre) +´\s*(?=él\b|ángel(?:es)?\b)", r"\1 ", texto, flags=re.I)
    texto = re.sub(r"\s*[´˜]\s*", "", texto)
    texto = texto.replace("\ufffe", "").replace("\u00ad", "")
    texto = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f]", "", texto.replace("\r", ""))
    texto = texto.replace("ı", "í").replace("˙", "•")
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


def clasificar(seccion, titulo, detalle):
    tema, instrucciones = plano(titulo), plano(detalle)
    if "LECTURA DE LA BIBLIA" in tema:
        return "lectura", ["Estudiante"]
    if "ESTUDIO BIBLICO DE LA CONGREGACION" in tema:
        return "estudio", ["Conductor", "Lector"]
    if instrucciones.startswith("DISCURSO A CARGO DEL PRESIDENTE"):
        return "expositiva", ["Presidente"]
    if "ANALISIS CON EL AUDITORIO" in instrucciones or "BUSQUEMOS PERLAS ESCONDIDAS" in tema:
        return "preguntas_respuestas", ["Encargado"]
    if seccion == "Seamos mejores maestros":
        if "DISCURSO" in tema or instrucciones.startswith("DISCURSO"):
            return "expositiva", ["Estudiante"]
        return "demostracion", ["Estudiante", "Ayudante"]
    return "expositiva", ["Encargado"]


def analizar_semana(texto, inicio, fin, referencia, paginas):
    # Se permite salto de línea dentro de los rótulos de sección.
    etiquetas = [
        TESOROS,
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
        parte("Apertura", "cancion", f"Canción {apertura[1]} y oración", 5, ["Oración"]),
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
            tipo, roles = clasificar(SECCIONES[indice], titulo, detalle)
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
            parte("Cierre", "cancion", f"Canción {cierre[2]} y oración", 5, ["Oración"]),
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
            "La canción intermedia queda con duración pendiente; revisa los horarios.",
        ],
    }


def intervalo(encabezado, anio):
    try:
        if encabezado[1]:
            mes = MESES[encabezado[3]]
            inicio = date(anio, mes, int(encabezado[1]))
            fin = date(anio, mes, int(encabezado[2]))
        else:
            mes, ultimo = MESES[encabezado[5]], MESES[encabezado[7]]
            inicio = date(anio, mes, int(encabezado[4]))
            fin = date(anio + (ultimo < mes), ultimo, int(encabezado[6]))
    except (ValueError, KeyError) as exc:
        raise ValueError("La fecha del encabezado de la Guía no es válida.") from exc
    if inicio.weekday() != 0 or fin - inicio != timedelta(days=6):
        raise ValueError("El año o el intervalo semanal no concuerda con lunes a domingo.")
    return inicio, fin


def cuerpo_pagina(texto):
    # PDFium puede entregar la franja superior DESPUÉS de las dos columnas.
    # Restaurarla antes de la actividad 1 evita incluirla en la última parte.
    lineas = [
        linea for linea in texto.splitlines()
        if not ENCABEZADO.fullmatch(plano(linea)) and not linea.strip().isdigit()
    ]
    cuerpo = CONTINUA.sub("", "\n".join(lineas)).strip()
    tesoros = re.search(TESOROS, cuerpo, re.I)
    primera = re.search(r"(?m)^ *1\.\s", cuerpo)
    if primera and tesoros and primera.start() < tesoros.start():
        cuerpo = cuerpo[tesoros.start():] + "\n" + cuerpo[:tesoros.start()]
    return cuerpo


def analizar_paginas(paginas, anio):
    grupos, continuaciones, avisos = {}, {}, []
    actual = None
    for numero, bruto in enumerate(paginas, 1):
        texto = limpiar(bruto)
        encabezado = ENCABEZADO.search(plano(texto))
        empieza = re.search(r"(?m)^ *1\.\s+", texto)
        destino = continuaciones.pop(numero, None)
        if encabezado:
            inicio, fin = intervalo(encabezado, anio)
            if destino and (empieza or destino["inicio"] != inicio):
                raise ValueError(f"La continuación de la página {numero} no coincide con su semana.")
            if empieza:
                if inicio in grupos:
                    raise ValueError("Se detectaron semanas repetidas en el PDF.")
                referencia = (encabezado[8] or "").strip(" |")
                if re.search(rf"\d +{numero}$", referencia):
                    referencia = referencia.rsplit(" ", 1)[0]
                if not referencia or referencia.isdigit():
                    raise ValueError(f"Falta la referencia semanal en la página {numero}.")
                destino = grupos[inicio] = {
                    "inicio": inicio, "fin": fin, "referencia": referencia,
                    "texto": "", "paginas": [],
                }
            else:
                # La contraportada puede retomar una semana anterior y repetir
                # solo las fechas. No incorporar los créditos que la preceden.
                destino = grupos.get(inicio)
                if destino and re.search(r"Palabras de conclusión", destino["texto"], re.I):
                    raise ValueError(f"La semana de la página {numero} ya está completa.")
                if destino:
                    texto = texto[encabezado.end():].lstrip()
                elif re.search(r"(?m)^ *\d+\. +|Palabras de introducción", texto, re.I):
                    raise ValueError(f"No se reconoce el inicio de la semana de la página {numero}.")
        elif not destino and actual and not empieza:
            destino = actual
        if not destino:
            if empieza and re.search(TESOROS, texto, re.I):
                raise ValueError(f"No se reconoce la fecha de la semana de la página {numero}.")
            avisos.append(
                f"Página {numero}: portada o material complementario no incorporado automáticamente."
            )
            continue
        destino["texto"] += "\n" + cuerpo_pagina(texto)
        destino["paginas"].append(numero)
        salto = CONTINUA.search(texto)
        if salto:
            siguiente = int(salto[1])
            if not numero < siguiente <= len(paginas) or siguiente in continuaciones:
                raise ValueError(f"No se puede ubicar la continuación de la página {numero}.")
            continuaciones[siguiente] = destino
        completa = re.search(r"Palabras de conclusión", destino["texto"], re.I)
        actual = None if completa or salto else destino

    if not grupos:
        raise ValueError(
            "No se reconocen semanas de la Guía española. No se admiten escaneos sin texto."
        )
    semanas, anterior = [], None
    for inicio, grupo in sorted(grupos.items()):
        if anterior and inicio > anterior + timedelta(days=1):
            desde, hasta = anterior + timedelta(days=1), inicio - timedelta(days=1)
            avisos.append(
                f"Del {desde:%d/%m/%Y} al {hasta:%d/%m/%Y} no se encontró un programa semanal "
                "en el PDF. No se creará un borrador para ese período."
            )
        try:
            semanas.append(analizar_semana(**grupo))
        except ValueError as exc:
            raise ValueError(f"Semana del {inicio:%d/%m/%Y}. {exc}") from exc
        anterior = grupo["fin"]
    return {"semanas": semanas, "advertencias": avisos}


def texto_pagina(pagina, texto):
    contenido = texto.get_text_range()
    # En las páginas de dos columnas el pie de una imagen de Tesoros
    # puede quedar al final del texto de la última demostración. Separarlo
    # solo si está físicamente a la izquierda y por encima de la parte 1.
    if "SEAMOS" not in contenido or "NUESTRA" in contenido:
        return contenido
    numeros = list(re.finditer(r"(?m)^\d{1,2}\. ", contenido))
    if not numeros or not numeros[0][0].startswith("1.") or not 0 <= contenido.find("TESOROS") < numeros[0].start():
        return contenido

    def posicion(indice):
        # El texto devuelto por PDFium excluye algunos caracteres de control.
        caracter = pdfium.raw.FPDFText_GetCharIndexFromTextIndex(texto, indice)
        if caracter < 0:
            return None
        return texto.get_charbox(caracter)

    centro = pagina.get_width() / 2
    primera, ultima = posicion(numeros[0].start()), posicion(numeros[-1].start())
    if not primera or not ultima or not primera[0] < centro < ultima[0]:
        return contenido
    corte = len(contenido)
    lineas = list(re.compile(r"(?m)^\S").finditer(contenido, numeros[-1].end()))
    for linea in reversed(lineas):
        caja = posicion(linea.start())
        if not caja or caja[0] >= centro or caja[1] <= primera[3]:
            break
        corte = linea.start()
    return contenido[:corte]


def leer_pdf(contenido, anio):
    if len(contenido) > MAX_PDF_BYTES:
        raise ValueError("La Guía supera el máximo de 10 MB. Selecciona un PDF más pequeño.")
    if not contenido.startswith(b"%PDF-"):
        raise ValueError("El archivo no es un PDF. Selecciona la Guía en PDF.")
    try:
        with pdf_lock, pdfium.PdfDocument(contenido) as documento:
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
                    textos.append(texto_pagina(pagina, texto))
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
