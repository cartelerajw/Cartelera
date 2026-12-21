from threading import Lock

import pypdfium2 as pdfium


pdf_lock = Lock()  # PDFium exige serializar las llamadas de distintos hilos.


def pdf_legible(contenido):
    if not contenido.startswith(b"%PDF-") or b"%%EOF" not in contenido[-1024:]:
        return False
    try:
        with pdf_lock, pdfium.PdfDocument(contenido) as documento:
            if not len(documento):
                return False
            pagina = documento[0]
            pagina.close()
            return True
    except pdfium.PdfiumError:
        return False
