"""Auditoría reproducible, solo fixtures ficticios. No se ejecuta al importar.

Desde raíz: backend/.venv/Scripts/python.exe docs/auditoria/sonda_aislada.py
La base fija debe no existir. Al terminar: mismo comando con limpiar.
No copia ni modifica datos operativos. Evidencias en output/playwright/auditoria.
"""
import json
import os
import secrets
import sys
from datetime import timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
NAME = "cartelera_auditoria_20261019"
sys.path.insert(0, str(ROOT / "backend"))
os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings")
import django
django.setup()
from django.conf import settings
from django.db import connection, connections
from django.core.management import call_command
from psycopg import sql


def seleccionar():
    connections.close_all()
    settings.DATABASES["default"]["NAME"] = NAME
    settings.ALLOWED_HOSTS = ["testserver", "127.0.0.1", "localhost"]
    settings.CSRF_TRUSTED_ORIGINS = ["http://127.0.0.1:15174"]
    with connection.cursor() as c:
        c.execute("select current_database()")
        assert c.fetchone()[0] == NAME


def ejecutar():
    from django.contrib.auth import get_user_model
    from django.contrib.auth.models import Group, Permission
    from django.test import Client
    from django.test.utils import CaptureQueriesContext
    from django.utils import timezone
    from django.urls import get_resolver, URLResolver
    from congregacion.models import Persona, Grupo, Integrante, Precursor
    from reuniones.models import Reunion, Parte, Asignacion
    from organizacion.models import Limpieza, Responsabilidad
    from predicacion.models import Salida, Territorio, Manzana, TelefonoManzana, Lugar
    from config.panel import MODULOS
    U = get_user_model()
    clave = secrets.token_urlsafe(24)
    users = {}
    for n in ["sin_permisos", "lectura", "editor_reuniones", "editor_predicacion", "privado", "admin_lectura", "superusuario", "conductor"]:
        users[n] = U.objects.create_user(username="ficticio_"+n, password=clave,
            is_staff=n in {"admin_lectura", "superusuario"}, is_superuser=n=="superusuario")
    vistas=Permission.objects.filter(codename__startswith="view_")
    for n in ["lectura", "admin_lectura"]: users[n].user_permissions.set(vistas)
    users["editor_reuniones"].groups.add(Group.objects.get(name="Reuniones"))
    users["editor_predicacion"].groups.add(Group.objects.get(name="Predicación"))
    users["privado"].groups.add(Group.objects.get(name="Consulta privada"))
    personas=[Persona.objects.create(nombre=f"Persona Ficticia {i:02}", telefono="MARCADOR_CONTACTO_FICTICIO", email=f"ficticio{i}@example.invalid") for i in range(1,25)]
    personas[0].usuario=users["conductor"];personas[0].save()
    grupo=Grupo.objects.create(nombre="Grupo ficticio",superintendente=personas[0])
    Integrante.objects.create(grupo=grupo,persona=personas[0])
    Precursor.objects.create(persona=personas[0],tipo="regular",fecha_referencia="2026-10-19")
    Responsabilidad.objects.create(titulo="Responsabilidad ficticia",persona=personas[0],notas="NOTA_PUBLICA_RESPONSABILIDAD")
    hoy=timezone.localdate()
    Limpieza.objects.create(inicio=hoy,fin=hoy+timedelta(days=6),grupo=grupo,estado="publicado",notas="NOTA_PUBLICA_LIMPIEZA")
    territorio=Territorio.objects.create(codigo="FICTICIO-01",geometria={"type":"Polygon","coordinates":[[[-56.15,-34.88],[-56.14,-34.88],[-56.14,-34.87],[-56.15,-34.88]]]},color="#236e8b",enlace_casa="https://example.invalid/privado")
    manzana=Manzana.objects.create(territorio=territorio,etiqueta="Ficticia A",longitud=-56.145,latitud=-34.876)
    TelefonoManzana.objects.create(manzana=manzana,numero="NUMERO_FICTICIO_RESTRINGIDO",observaciones="FICTICIO")
    lugar=Lugar.objects.create(nombre="Punto ficticio",direccion="DIRECCION_PRIVADA_FICTICIA",enlace="https://example.invalid/ubicacion")
    reuniones=[]
    for tipo in ["entre_semana","publica"]:
        for estado in ["borrador","publicado"]:
            r=Reunion.objects.create(fecha=hoy,hora="19:30" if tipo=="entre_semana" else "10:00",tipo=tipo,titulo=f"PRUEBA {tipo} {estado}",estado=estado,acceso_virtual="SECRETO_REUNION_FICTICIO",notas="NOTA_PUBLICA_REUNION")
            p=Parte.objects.create(reunion=r,orden=1,seccion="Apertura",tipo_actividad="lectura",duracion_minutos=4,titulo="Actividad ficticia",texto="Referencia ficticia")
            Asignacion.objects.create(parte=p,rol="Lector",persona=personas[1],requerido=True)
            reuniones.append(r)
    salidas=[]
    for estado,fecha in [("borrador",hoy),("publicado",hoy),("publicado",hoy-timedelta(days=1))]:
        s=Salida.objects.create(fecha=fecha,hora="10:00",modalidad="telefonica",conductor=personas[0],lugar=lugar,estado=estado,notas="NOTA_PUBLICA_SALIDA",notas_privadas="SECRETO_NOTA_SALIDA",acceso_virtual="SECRETO_SALIDA_FICTICIO",telefono_conductor="CONTACTO_SALIDA_FICTICIO")
        s.territorios.add(territorio);salidas.append(s)
    out=ROOT/"output/playwright/auditoria";out.mkdir(parents=True,exist_ok=True)
    (ROOT/"datos-locales/auditoria-credencial.json").write_text(json.dumps({"usuario":users["editor_reuniones"].username,"clave":clave}),encoding="utf-8")
    fechas=f"desde={hoy-timedelta(days=1)}&hasta={hoy+timedelta(days=6)}"
    rutas=["/", "/panel/", "/api/estado/", "/api/sesion/", "/api/comprobacion/", "/api/permisos/", "/api/mi-ficha/", "/cuenta/ingresar/", "/cuenta/salir/", "/admin/", "/admin/autocomplete/", "/api/panel/", "/api/editores/reuniones/", "/api/editores/reuniones/guia/", "/api/editores/reuniones/previsualizar/",f"/api/editores/reuniones/{reuniones[0].pk}/",f"/api/editores/reuniones/{reuniones[1].pk}/",f"/api/personas/{personas[0].pk}/asignaciones/?{fechas}",f"/api/editores/predicacion/?desde={hoy}&hasta={hoy+timedelta(days=6)}"]
    rutas += [f"/api/{n}/?{fechas}" for n in ["salidas","salidas/pdf","borradores","exhibidores","reuniones","reuniones/siguiente","limpieza","grupos","precursores","responsabilidades","territorios","territorios/actividad"]]
    rutas += [f"/api/salidas/{s.pk}/telefonos/" for s in salidas]
    rutas += [f"/api/privado/{n}/{pk}/" for n,pk in [("reuniones",r.pk) for r in reuniones[:2]]+[("salidas",s.pk) for s in salidas[:2]]+[("territorios",territorio.pk)]]
    rutas += [f"/api/panel/{n}/?buscar=FICTICIO&pagina=1" for n in MODULOS]
    rutas += [f"/api/panel/{n}/{pk}/" for n,pk in [("reuniones",reuniones[0].pk),("salidas",salidas[0].pk),("personas",personas[0].pk)]]
    rutas += [f"/admin/{app}/{model}/{pk}/change/" for app,model,pk in [("reuniones","reunion",reuniones[0].pk),("reuniones","reunion",reuniones[1].pk),("predicacion","salida",salidas[0].pk),("predicacion","telefonomanzana",1),("congregacion","persona",personas[0].pk)]]
    matrix=[];sondas=[]
    for perfil,user in [("anonimo",None),*users.items()]:
        c=Client()
        if user:c.force_login(user)
        for ruta in rutas:
            with CaptureQueriesContext(connection) as q:r=c.get(ruta)
            raw=r.content.decode(errors="replace") if "pdf" not in r.get("Content-Type","") else ""
            matrix.append({"perfil":perfil,"metodo":"GET","ruta":ruta,"status":r.status_code,"sql":len(q),"cache":r.get("Cache-Control",""),"secreto_reunion":"SECRETO_REUNION_FICTICIO" in raw,"secreto_salida":"SECRETO_SALIDA_FICTICIO" in raw,"contacto":"MARCADOR_CONTACTO_FICTICIO" in raw,"numero":"NUMERO_FICTICIO_RESTRINGIDO" in raw,"nota_publica":"NOTA_PUBLICA_SALIDA" in raw})
        for ruta,method in [("/api/editores/reuniones/","post"),(f"/api/editores/reuniones/{reuniones[0].pk}/","put"),("/api/editores/reuniones/previsualizar/","post"),("/api/editores/reuniones/guia/","post"),(f"/api/editores/predicacion/?desde={hoy}&hasta={hoy+timedelta(days=6)}","post"),("/api/panel/personas/","post"),(f"/api/panel/personas/{personas[0].pk}/","put"),("/api/comprobacion/","post")]:
            r=getattr(c,method)(ruta,{},content_type="application/json")
            matrix.append({"perfil":perfil,"metodo":method.upper(),"ruta":ruta,"status":r.status_code,"carga":"vacia_no_es_prueba_de_guardado_valido"})
        csrf=Client(enforce_csrf_checks=True)
        if user:csrf.force_login(user)
        r=csrf.post('/api/editores/reuniones/',{},content_type='application/json')
        sondas.append({"perfil":perfil,"csrf_sin_token":r.status_code})
    (out/"matriz-perfiles.json").write_text(json.dumps(matrix,indent=2),encoding="utf-8")
    (out/"csrf.json").write_text(json.dumps(sondas,indent=2),encoding="utf-8")
    inventario=[]
    def recorrer(resolver,prefix=""):
        for p in resolver.url_patterns:
            path=prefix+str(p.pattern)
            if isinstance(p,URLResolver):recorrer(p,path)
            else:
                cls=getattr(p.callback,"cls",None) or getattr(p.callback,"view_class",None)
                methods=getattr(cls,"http_method_names",None)
                inventario.append({"ruta":path,"nombre":p.name,"vista":getattr(p.callback,"__module__","")+"."+getattr(p.callback,"__name__",""),"metodos_clase":methods})
    recorrer(get_resolver())
    (out/"rutas-resueltas.json").write_text(json.dumps(inventario,indent=2),encoding="utf-8")
    print(json.dumps({"base_aislada":NAME,"peticiones":len(matrix),"perfiles":9,"rutas_resueltas":len(inventario),"csrf":sondas}),flush=True)


if __name__=="__main__":
    if len(sys.argv)>1 and sys.argv[1]=="limpiar":
        with connection.cursor() as c:c.execute(sql.SQL("DROP DATABASE IF EXISTS {} WITH (FORCE)").format(sql.Identifier(NAME)))
        print("Base ficticia retirada")
    elif len(sys.argv)>1 and sys.argv[1]=="servir":
        seleccionar()
        call_command("runserver","127.0.0.1:18001",use_reloader=False,verbosity=0)
    else:
        with connection.cursor() as c:c.execute(sql.SQL("CREATE DATABASE {}").format(sql.Identifier(NAME)))
        seleccionar()
        call_command("migrate",verbosity=0)
        call_command("configurar_permisos",verbosity=0)
        ejecutar()
        call_command("runserver","127.0.0.1:18001",use_reloader=False,verbosity=0)
