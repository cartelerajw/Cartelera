"""Parámetros de una instalación. Solo los de presentación llegan al navegador."""
import json
import re
from contextvars import ContextVar
from dataclasses import dataclass
from datetime import date
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError

from django.conf import settings
from django.core.exceptions import ImproperlyConfigured


def verificar_destino(env, base, original):
    # Evita arrancar otra instalación con una conexión heredada por accidente.
    esperado = env.get("CARTELERA_DB_ESPERADA", "").strip()
    if original and not esperado:
        return
    if esperado != f"{base['HOST']}:{base['PORT']}/{base['NAME']}":
        raise ImproperlyConfigured(
            "La conexión no coincide con CARTELERA_DB_ESPERADA (host:puerto/base). "
            "Comprueba el destino independiente de esta congregación."
        )


@dataclass(frozen=True)
class Rotacion:
    grupos: tuple[str, ...]
    referencia: date
    desde: date

    def grupo(self, fecha):
        return self.grupos[((fecha - self.referencia).days // 7) % len(self.grupos)]


def leer_rotacion(env, tipo, original):
    prefijo = f"CARTELERA_{tipo}"
    limpieza = tipo == "LIMPIEZA"
    orden = (1, 2, 3, 4, 5) if limpieza else (1, 4, 3, 5, 2)
    predeterminado = "|".join(f"Grupo {n}" for n in orden) if original else ""
    grupos = env.get(prefijo + "_GRUPOS", predeterminado).strip()
    if not grupos:
        return None
    nombres = tuple(nombre.strip() for nombre in grupos.split("|"))
    if not all(nombres) or len({n.casefold() for n in nombres}) != len(nombres):
        raise ImproperlyConfigured(f"{prefijo}_GRUPOS contiene nombres vacíos o repetidos.")
    base = "2026-11-16" if limpieza else "2026-11-29"
    try:
        referencia = date.fromisoformat(env.get(prefijo + "_REFERENCIA", base if original else ""))
        historico = original and limpieza and prefijo + "_REFERENCIA" not in env
        desde = date.fromisoformat(env.get(
            prefijo + "_DESDE", "2026-12-07" if historico else referencia.isoformat()
        ))
    except ValueError:
        raise ImproperlyConfigured(f"Revisa {prefijo}_REFERENCIA y {prefijo}_DESDE (AAAA-MM-DD).") from None
    if limpieza and (referencia.weekday() != 0 or desde.weekday() != 0):
        raise ImproperlyConfigured("La rotación de limpieza debe comenzar un lunes.")
    if not limpieza and (referencia.weekday() != 6 or desde.weekday() != 6):
        raise ImproperlyConfigured("La rotación de agasajo debe comenzar un domingo.")
    return Rotacion(nombres, referencia, desde)


def leer_perfil(env):
    nombre = env.get("CARTELERA_NOMBRE", "Punta Gorda").strip()
    if not nombre or len(nombre) > 80 or not nombre.isprintable():
        raise ImproperlyConfigured("CARTELERA_NOMBRE debe tener entre 1 y 80 caracteres visibles.")
    iniciales = "".join(p[0] for p in nombre.split())[:2]
    siglas = env.get("CARTELERA_SIGLAS", iniciales).strip().upper()
    if not siglas.isalnum() or len(siglas) > 3:
        raise ImproperlyConfigured("CARTELERA_SIGLAS admite de 1 a 3 letras o números.")
    zona = env.get("CARTELERA_ZONA", "America/Montevideo").strip()
    try:
        ZoneInfo(zona)
    except (ValueError, ZoneInfoNotFoundError):
        raise ImproperlyConfigured("CARTELERA_ZONA debe ser una zona horaria IANA válida.") from None

    def hora(valor, clave, redonda=False):
        if not re.fullmatch(r"(?:[01][0-9]|2[0-3]):[0-5][0-9]", valor) or (
            redonda and valor[-2:] not in {"00", "30"}
        ):
            raise ImproperlyConfigured(f"Horario inválido en {clave}. Utiliza HH:MM.")
        return valor

    salidas = env.get("CARTELERA_HORAS_SALIDAS", "09:30,10:00,16:00,16:30,17:00,18:00")
    return {
        "nombre": nombre,
        "siglas": siglas,
        "zona": zona,
        "entre_semana": hora(env.get("CARTELERA_HORA_SEMANA", "19:30"), "CARTELERA_HORA_SEMANA"),
        "publica": hora(env.get("CARTELERA_HORA_PUBLICA", "10:00"), "CARTELERA_HORA_PUBLICA"),
        "salidas": list(dict.fromkeys(
            hora(h.strip(), "CARTELERA_HORAS_SALIDAS", True) for h in salidas.split(",")
        )),
    }


def leer_utm(env):
    try:
        codigo = int(env.get("CARTELERA_UTM_EPSG", "32721"))
        if 32601 <= codigo <= 32660 or 32701 <= codigo <= 32760:
            return codigo
    except ValueError:
        pass
    raise ImproperlyConfigured("CARTELERA_UTM_EPSG debe ser un código UTM WGS84 válido.")


@dataclass(frozen=True)
class Sede:
    esquema: str
    perfil: dict
    limpieza: Rotacion | None
    agasajo: Rotacion | None
    utm: int
    prueba: bool = False


sede_actual = ContextVar("cartelera_sede", default=None)


def actual():
    return sede_actual.get() or Sede(
        "public", settings.CARTELERA, settings.ROTACION_LIMPIEZA,
        settings.ROTACION_AGASAJO, settings.MAPA_UTM,
    )


def leer_sedes(texto, hosts, principal):
    if not texto.strip():
        return {}

    def sin_repetidos(pares):
        if len(dict(pares)) != len(pares):
            raise ImproperlyConfigured("Clave repetida en CARTELERA_SEDES.")
        return dict(pares)

    try:
        datos = json.loads(texto, object_pairs_hook=sin_repetidos)
    except ValueError:
        raise ImproperlyConfigured("CARTELERA_SEDES debe ser JSON válido.") from None
    if not isinstance(datos, dict) or len(datos) < 2 or set(datos) != set(hosts):
        raise ImproperlyConfigured("Configura cada host permitido exactamente una vez en CARTELERA_SEDES.")
    permitidas = {
        "esquema", "nombre", "siglas", "zona", "hora_semana", "hora_publica", "prueba",
        "horas_salidas", "utm_epsg", "limpieza_grupos", "limpieza_referencia",
        "limpieza_desde", "agasajo_grupos", "agasajo_referencia", "agasajo_desde",
    }
    sedes = {}
    for host, opciones in datos.items():
        if (not re.fullmatch(r"[a-z0-9-]+(?:\.[a-z0-9-]+)*", host)
                or not isinstance(opciones, dict) or opciones.keys() - permitidas
                or not all(isinstance(v, str) for v in opciones.values())):
            raise ImproperlyConfigured("Host u opciones inválidas en CARTELERA_SEDES.")
        esquema = opciones.get("esquema", "")
        if opciones == {"esquema": "public"}:
            sede = principal
        else:
            if not re.fullmatch(r"sede_[a-z0-9_]{1,40}", esquema) or not opciones.get("nombre"):
                raise ImproperlyConfigured("Cada sede adicional requiere nombre y esquema sede_…")
            env = {"CARTELERA_" + k.upper(): v for k, v in opciones.items()}
            if opciones.get("prueba", "no") not in ("si", "no"):
                raise ImproperlyConfigured("El indicador prueba debe ser si o no.")
            sede = Sede(esquema, leer_perfil(env), leer_rotacion(env, "LIMPIEZA", False),
                        leer_rotacion(env, "AGASAJO", False), leer_utm(env), opciones.get("prueba") == "si")
        sedes[host] = sede
    esquemas = {s.esquema for s in sedes.values()}
    if ("public" not in esquemas or len(esquemas) != len(sedes)
            or len({s.perfil["nombre"].casefold() for s in sedes.values()}) != len(sedes)):
        raise ImproperlyConfigured("Se requiere una sede public y nombres y esquemas únicos.")
    return sedes


def identidad(request):
    perfil = actual().perfil
    return {"congregacion": perfil["nombre"], "siglas_congregacion": perfil["siglas"]}
