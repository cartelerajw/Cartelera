"""Medición reproducible: requiere la base ficticia de sonda_aislada.py.

Desde raíz: backend/.venv/Scripts/python.exe docs/auditoria/medir_entrega2.py antes
Repetir con después sin recrear ni modificar el conjunto de datos.
"""
import json
import statistics
import sys
import time
from datetime import date, timedelta
from pathlib import Path

import sonda_aislada as aislada

aislada.seleccionar()
from django.contrib.auth import get_user_model
from django.db import connection
from django.test import Client
from django.test.utils import CaptureQueriesContext
from predicacion.models import Salida

fase = sys.argv[1]
assert fase in {"antes", "despues"}
inicio = date(2027, 2, 1)
fin = inicio + timedelta(days=6)
if fase == "antes":
    assert not Salida.objects.filter(fecha__range=(inicio, fin)).exists()
    from predicacion.models import Territorio
    t = Territorio.objects.first()
    for i in range(22):
        s = Salida.objects.create(fecha=inicio if i < 2 else fin,
                                  hora="10:00", modalidad="telefonica")
        s.territorios.add(t)

c = Client()
c.force_login(get_user_model().objects.get(username="ficticio_superusuario"))
resultados = []
for hasta in (inicio, fin):
    url = f"/api/editores/predicacion/?desde={inicio}&hasta={hasta}"
    c.get(url)  # Calentamiento: importaciones, conexión y resolución de rutas.
    tiempos, consultas = [], []
    for _ in range(9):
        with CaptureQueriesContext(connection) as sql:
            reloj = time.perf_counter()
            r = c.get(url)
            tiempos.append((time.perf_counter() - reloj) * 1000)
        assert r.status_code == 200
        consultas.append(len(sql))
    resultados.append({"endpoint": url, "registros": len(r.json()["filas"]),
                        "consultas": consultas, "mediana_ms": round(statistics.median(tiempos), 3),
                        "muestras_ms": [round(v, 3) for v in tiempos],
                        "documento": r.json()})

out = aislada.ROOT / "output/playwright/entrega2"
out.mkdir(parents=True, exist_ok=True)
(out / f"rendimiento-{fase}.json").write_text(json.dumps(resultados, indent=2), encoding="utf-8")
print(json.dumps([{k: v for k, v in r.items() if k != "documento"} for r in resultados]))
