from datetime import datetime, timedelta


def calcular(fecha, hora, partes):
    tiempo = datetime.combine(fecha, hora)
    inicios = []
    for p in partes:
        inicios.append(
            tiempo.isoformat()
            if tiempo and p["tipo_actividad"] != "informativa"
            else None
        )
        if p["tipo_actividad"] != "informativa":
            tiempo = (
                tiempo + timedelta(minutes=p["duracion_minutos"])
                if tiempo and p["duracion_minutos"] is not None
                else None
            )
    return inicios, tiempo.isoformat() if tiempo else None
