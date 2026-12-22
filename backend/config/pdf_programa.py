"""PDF público de predicación: mismos filtros y campos que la consulta web."""

from io import BytesIO
from pathlib import Path
from xml.sax.saxutils import escape
import reportlab
from .instancia import actual
from django.http import HttpResponse
from reportlab.lib import colors
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import cm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import KeepTogether, Paragraph, SimpleDocTemplate, Spacer
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from .cartelera import periodo, salidas_queryset


@api_view(["GET"])
@permission_classes([AllowAny])
def programa_predicacion(request):
    start, end = periodo(request)
    qs = salidas_queryset().exclude(estado="borrador").filter(fecha__range=(start, end))
    if "Cartelera" not in pdfmetrics.getRegisteredFontNames():
        font = Path(reportlab.__file__).parent / "fonts" / "Vera.ttf"
        pdfmetrics.registerFont(TTFont("Cartelera", str(font)))
    stream = BytesIO()
    nombre = actual().perfil["nombre"]
    doc = SimpleDocTemplate(
        stream,
        title=f"Programa de predicación - {nombre}",
        author=f"Congregación {nombre}",
        leftMargin=1.8 * cm,
        rightMargin=1.8 * cm,
        topMargin=1.8 * cm,
        bottomMargin=1.8 * cm,
    )
    styles = getSampleStyleSheet()
    body = ParagraphStyle(
        "programa",
        parent=styles["Normal"],
        fontName="Cartelera",
        fontSize=10,
        leading=15,
        spaceAfter=8,
    )
    title = ParagraphStyle(
        "titulo",
        parent=body,
        fontSize=19,
        leading=24,
        textColor=colors.HexColor("#163f5c"),
        spaceAfter=12,
    )
    heading = ParagraphStyle(
        "fecha",
        parent=body,
        fontSize=12,
        leading=17,
        textColor=colors.HexColor("#163f5c"),
        spaceBefore=12,
    )

    def text(value):
        return escape(str(value or "")).replace("\n", "<br/>")

    story = [
        Paragraph("Programa de predicación", title),
        Paragraph(f"Congregación {text(nombre)}", body),
        Paragraph(f"{start:%d/%m/%Y} al {end:%d/%m/%Y}", body),
    ]
    previous = None
    for obj in qs:
        bloque = []
        if previous != obj.fecha:
            bloque.append(Paragraph(obj.fecha.strftime("%d/%m/%Y"), heading))
            previous = obj.fecha
        bloque.append(
            Paragraph(
                f"{obj.hora:%H:%M} - {text(obj.get_modalidad_display())}"
                + (" - CANCELADA" if obj.estado == "cancelado" else ""),
                heading,
            )
        )
        bloque.append(
            Paragraph(
                "Lugar: "
                + text(obj.nombre_encuentro or obj.get_modalidad_display())
                + (
                    "<br/>Dirección: " + text(obj.lugar.direccion)
                    if obj.modalidad == "presencial" and obj.lugar and obj.lugar.direccion
                    else ""
                )
                + "<br/>Conductor: "
                + text(obj.conductor)
                + ("<br/>Auxiliar: " + text(obj.auxiliar) if obj.auxiliar else ""),
                body,
            )
        )
        territories = ", ".join(t.codigo for t in obj.territorios.all())
        if territories:
            bloque.append(Paragraph("Territorios: " + text(territories), body))
        if obj.notas:
            bloque.append(Paragraph(text(obj.notas), body))
        bloque.append(Spacer(1, 4))
        # Si una salida cabe en una página, no separar su hora del punto de encuentro.
        # ReportLab permite dividir bloques que exceden una página completa.
        story.append(KeepTogether(bloque))
    if not qs:
        story.append(Paragraph("No hay salidas publicadas en este periodo.", body))

    def footer(canvas, document):
        canvas.setFont("Cartelera", 8)
        canvas.drawString(1.8 * cm, 1 * cm, f"Cartelera Digital - {nombre}")
        canvas.drawRightString(
            document.pagesize[0] - 1.8 * cm, 1 * cm, f"Página {document.page}"
        )

    doc.build(story, onFirstPage=footer, onLaterPages=footer)
    response = HttpResponse(stream.getvalue(), content_type="application/pdf")
    response["Content-Disposition"] = (
        f'attachment; filename="predicacion-{start}-{end}.pdf"'
    )
    return response
