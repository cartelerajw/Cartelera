"""Proyección pública acotada del acceso Zoom autorizado para Reunión Pública."""
import re
from urllib.parse import parse_qs, urlencode, urlsplit, urlunsplit


def zoom_publico(texto):
    for match in re.finditer(r'https://[^\s<>\[\]()"\x27]+', texto or ""):
        candidate = match.group()
        try:
            url = urlsplit(candidate)
            host = (url.hostname or "").lower()
            meeting = re.fullmatch(r"/j/(\d{9,11})/?", url.path)
            if (not meeting or not (host == "zoom.us" or host.endswith(".zoom.us"))
                    or url.username or url.password or url.port not in (None, 443)):
                continue
            token = parse_qs(url.query).get("pwd", [""])[0]
            if token and not re.fullmatch(r"[A-Za-z0-9_+/=-]{1,256}", token):
                continue
            enlace = urlunsplit(("https", host, url.path, urlencode({"pwd": token}) if token else "", ""))
            # No buscar claves en otras notas/líneas del campo restringido.
            inicio_linea = texto.rfind("\n", 0, match.start()) + 1
            fin_linea = texto.find("\n", match.end())
            linea = texto[inicio_linea:fin_linea if fin_linea >= 0 else len(texto)]
            clave = re.search(r"(?:contrase[ñn]a|password|clave)\s*:\s*([A-Za-z0-9_-]{1,64})(?![A-Za-z0-9_-])", linea, re.I)
            return {"enlace": enlace, "id_reunion": meeting.group(1),
                    "contrasena": clave.group(1) if clave else ""}
        except ValueError:
            continue
    return None
