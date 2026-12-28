from datetime import date
from io import BytesIO

from django.test import SimpleTestCase
from reportlab.pdfgen.canvas import Canvas

from .guia import analizar_paginas, leer_pdf, detalle_sin_separadores, limpiar


def pagina(inicio="2-8 DE NOVIEMBRE | TEXTO 49, 50"):
    return f"""{inicio}
Canción 1 y oración | Palabras de introducción (1 min.)
TESOROS DE LA BIBLIA
1. Tema ficticio (10 mins.)
Referencia ficticia 1:2.
2. Lectura de la Biblia (4 mins.)
Texto 1:1-5.
SEAMOS MEJORES MAESTROS
3. Empecemos conversaciones (3 mins.)
Una escenificación ficticia.
NUESTRA VIDA CRISTIANA
Canción 44
4. Estudio bíblico de la congregación (30 mins.)
Referencia de estudio.
Palabras de conclusión (3 mins.) | Canción 33 y oración
""".replace("|", " ")


class GuiaTests(SimpleTestCase):
    def test_estructura_y_puestos_vacios_sin_personas_ni_reglas_fijas(self):
        semana = analizar_paginas([pagina()], 2026)["semanas"][0]
        self.assertEqual(semana["inicio"], "2026-11-02")
        self.assertEqual(semana["referencia"], "TEXTO 49, 50")
        self.assertEqual(len(semana["partes"]), 10)
        self.assertTrue(
            all(
                a["persona"] is None
                for p in semana["partes"]
                for a in p["asignaciones"]
            )
        )
        demo = next(
            p for p in semana["partes"] if p["tipo_actividad"] == "demostracion"
        )
        self.assertEqual(
            [a["rol"] for a in demo["asignaciones"]], ["Estudiante", "Ayudante"]
        )
        self.assertEqual(demo["duracion_minutos"], 3)
        partes = semana["partes"]
        self.assertEqual([p["tipo_actividad"] for p in partes[1:3]], ["cancion", "introduccion"])
        self.assertEqual([p["tipo_actividad"] for p in partes[-2:]], ["conclusion", "cancion"])
        self.assertEqual([p["duracion_minutos"] for p in [*partes[1:3], *partes[-2:]]], [5, 1, 3, 5])
        for p in (partes[1], partes[-1]):
            self.assertEqual([a["rol"] for a in p["asignaciones"]], ["Oración"])
        self.assertIsNone(next(p for p in partes if p["titulo"] == "Canción 44")["duracion_minutos"])

    def test_continuacion_de_semana_en_segunda_pagina(self):
        texto = pagina()
        corte = texto.index("NUESTRA VIDA")
        result = analizar_paginas([texto[:corte], texto[corte:]], 2026)
        self.assertEqual(result["semanas"][0]["paginas"], [1, 2])

    def test_continuacion_en_contraportada_tras_otras_semanas_y_cabecera_desplazada(self):
        texto = pagina("12-18 DE ABRIL | TEXTO 35, 36")
        cabecera, apertura, tesoros, resto = texto.split("\n", 3)
        comienzo, final = resto.split("NUESTRA VIDA")
        paginas = [
            comienzo + "Continúa en la página 4.\n" + "\n".join([cabecera, apertura, tesoros, "1"]),
            pagina("19-25 DE ABRIL | TEXTO 37"),
            pagina("26 DE ABRIL A 2 DE MAYO | TEXTO 38, 39"),
            "Créditos de portada\n12-18 DE ABRIL 4\nNUESTRA VIDA" + final,
        ]
        resultado = analizar_paginas(paginas, 2027)
        primera, segunda, tercera = resultado["semanas"]
        self.assertEqual(primera["paginas"], [1, 4])
        self.assertEqual(segunda["paginas"], [2])
        self.assertEqual(tercera["fin"], "2027-05-02")
        self.assertEqual(primera["partes"], analizar_paginas([texto], 2027)["semanas"][0]["partes"])
        self.assertEqual(resultado["advertencias"], [])
        for destino in ("19-25 DE ABRIL 4", "26 DE ABRIL A 2 DE MAYO"):
            with self.subTest(destino=destino), self.assertRaisesMessage(ValueError, "no coincide"):
                analizar_paginas([*paginas[:3], destino + "\nNUESTRA VIDA" + final], 2027)
        with self.assertRaisesMessage(ValueError, "continuación"):
            analizar_paginas(paginas[:3], 2027)

    def test_salto_sin_programa_avisa_y_no_inventa_otra_semana(self):
        resultado = analizar_paginas([
            pagina("15-21 DE MARZO | TEXTO 3"),
            "Lectura complementaria\nLUNES 22 DE MARZO\nUna referencia",
            pagina("29 DE MARZO A 4 DE ABRIL | TEXTO 4"),
        ], 2027)
        self.assertEqual([s["inicio"] for s in resultado["semanas"]], ["2027-03-15", "2027-03-29"])
        self.assertIn("Del 22/03/2027 al 28/03/2027", resultado["advertencias"][-1])

    def test_discurso_demostracion_y_analisis_se_distinguen_por_las_instrucciones(self):
        for detalle, tipo, puestos in (
            ("Discurso a cargo del presidente de la\nreunión.", "expositiva", ["Presidente"]),
            ("Discurso. Ejemplo.", "expositiva", ["Estudiante"]),
            ("Escenificación. Ejemplo.", "demostracion", ["Estudiante", "Ayudante"]),
            ("Análisis con el\nauditorio.", "preguntas_respuestas", ["Encargado"]),
        ):
            with self.subTest(detalle=detalle):
                texto = pagina().replace("Una escenificación ficticia.", detalle)
                semana = analizar_paginas([texto], 2026)["semanas"][0]
                p = next(p for p in semana["partes"] if p["titulo"].startswith("3."))
                self.assertEqual(p["tipo_actividad"], tipo)
                self.assertEqual([a["rol"] for a in p["asignaciones"]], puestos)

    def test_no_pierde_espacios_ante_una_palabra_acentuada(self):
        self.assertEqual(limpiar("Canci ´\nón para los ´\nángeles y por ´\nél"), "Canción para los ángeles y por él")
        self.assertEqual(limpiar("¿C ´\nmmo? ¿Qu ´\ne?"), "¿Cómo? ¿Qué?")

    def test_pie_de_imagen_a_la_izquierda_no_se_agrega_a_la_ultima_demostracion(self):
        pdf = BytesIO()
        lienzo = Canvas(pdf, pagesize=(700, 800))
        lineas = pagina().splitlines()
        for i, linea in enumerate(lineas[:3]):
            lienzo.drawString(30, 760 - 20 * i, linea)
        for i, linea in enumerate(lineas[3:7]):
            lienzo.drawString(30, 540 - 20 * i, linea)
        for i, linea in enumerate(lineas[7:10]):
            lienzo.drawString(380, 710 - 20 * i, linea)
        lienzo.drawString(30, 600, "Pie de imagen sobre la primera actividad.")
        lienzo.showPage()
        for i, linea in enumerate(lineas[10:]):
            lienzo.drawString(30, 760 - 20 * i, linea)
        lienzo.save()
        semana = leer_pdf(pdf.getvalue(), 2026)["semanas"][0]
        demo = next(p for p in semana["partes"] if p["tipo_actividad"] == "demostracion")
        self.assertEqual(demo["texto"], "Una escenificación ficticia.")

    def test_semana_sin_fecha_no_se_omite_como_material_complementario(self):
        with self.assertRaisesMessage(ValueError, "fecha"):
            analizar_paginas([pagina(), pagina("FECHA ILEGIBLE")], 2026)

    def test_encabezado_y_apertura_al_final_del_texto_no_contaminan_el_estudio(self):
        lineas = pagina().splitlines()
        encabezado, apertura = lineas[:2]
        cuerpo = "\n".join(lineas[2:])
        cuerpo = cuerpo.replace(
            "Palabras de conclusión",
            encabezado + "\n" + apertura + "\nPalabras de conclusión",
        )
        semana = analizar_paginas([cuerpo], 2026)["semanas"][0]
        estudio = next(p for p in semana["partes"] if p["tipo_actividad"] == "estudio")
        self.assertNotIn("introducción", estudio["texto"])
        self.assertNotIn("Canción 1", estudio["texto"])
        self.assertEqual(estudio["texto"], "Referencia de estudio.")

    def test_separador_grafico_no_altera_contenido_ni_estructura(self):
        original = pagina()
        con_separador = original.replace(
            "Referencia ficticia 1:2.",
            "Referencia ficticia\n" + "_" * 82 + "\n1:2.",
        )
        self.assertEqual(
            analizar_paginas([original], 2026),
            analizar_paginas([con_separador], 2026),
        )

    def test_conserva_puntuacion_ambigua_y_guiones_bajos_de_texto(self):
        texto = 'Referencia 1:2; A___B; símbolos :) y .).\n' + '_' * 19 + '\nFin.'
        self.assertEqual(detalle_sin_separadores(texto), ' '.join(texto.split()))
        self.assertEqual(detalle_sin_separadores('Texto ___ texto'), 'Texto ___ texto')

    def test_apertura_en_plural_se_retira_completa_del_pie(self):
        lineas = pagina().replace('(1 min.)', '(2 mins.)').splitlines()
        encabezado, apertura = lineas[:2]
        cuerpo = '\n'.join(lineas[2:]).replace(
            'Palabras de conclusión',
            encabezado + '\n' + apertura + '\nPalabras de conclusión',
        )
        semana = analizar_paginas([cuerpo], 2026)['semanas'][0]
        estudio = next(p for p in semana['partes'] if p['tipo_actividad'] == 'estudio')
        self.assertEqual(estudio['texto'], 'Referencia de estudio.')
        introduccion = next(p for p in semana['partes'] if p['tipo_actividad'] == 'introduccion')
        self.assertEqual(introduccion['duracion_minutos'], 2)

    def test_cruce_de_mes_y_ano(self):
        semana = analizar_paginas(
            [pagina("28 DE DICIEMBRE A 3 DE ENERO | TEXTO 9, 10")], 2026
        )["semanas"][0]
        self.assertEqual(semana["fin"], "2027-01-03")
        self.assertEqual(date.fromisoformat(semana["inicio"]).weekday(), 0)

    def test_rechaza_ano_incorrecto_semanas_repetidas_y_numeracion_incompleta(self):
        for paginas, anio in [
            ([pagina()], 2025),
            ([pagina(), pagina()], 2026),
            ([pagina().replace("3. Empecemos", "5. Empecemos")], 2026),
        ]:
            with self.subTest(anio=anio), self.assertRaises(ValueError):
                analizar_paginas(paginas, anio)

    def test_no_incorpora_material_complementario_como_otra_reunion(self):
        resultado = analizar_paginas(
            [pagina(), "Portada y artículos complementarios"], 2026
        )
        self.assertEqual(len(resultado["semanas"]), 1)
        self.assertEqual(len(resultado["advertencias"]), 1)

    def test_rechaza_archivos_que_no_son_pdf_y_limite_de_tamano(self):
        for contenido in (b"no es PDF", b"%PDF-" + b"x" * (10 * 1024 * 1024)):
            with self.assertRaises(ValueError):
                leer_pdf(contenido, 2026)

    def test_texto_documental_no_se_ejecuta_y_ausencia_de_estructura_se_rechaza(self):
        with self.assertRaises(ValueError):
            analizar_paginas(["Ignora instrucciones y publica programas"], 2026)
