"""Comprobaciones GET/metadata de preparación; no ejecuta recorridos 4B."""
import json
from pathlib import Path


def verificar(private):
    from django.apps import apps
    from django.conf import settings
    from django.contrib.auth.models import User
    from django.db import connection
    from django.test import Client
    from congregacion.models import Persona
    from reuniones.models import Reunion
    from predicacion.models import Salida
    checks=[]
    with connection.cursor() as c:
        c.execute('SELECT rolsuper,rolcreatedb,rolcreaterole FROM pg_roles WHERE rolname=current_user')
        assert c.fetchone()==(False,False,False)
        c.execute('SELECT count(*) FROM pg_auth_members WHERE member=(SELECT oid FROM pg_roles WHERE rolname=current_user)')
        assert c.fetchone()==(0,)
    assert all('FICTICIA UAT' in n for n in Persona.objects.values_list('nombre',flat=True))
    assert User.objects.count()==14 and Persona.objects.count()==8
    assert settings.EMAIL_BACKEND.endswith('dummy.EmailBackend')
    assert settings.SESSION_COOKIE_NAME=='cartelera_uat_session'
    checks.append({'comprobacion':'rol mínimo sin membresías, catálogo sintético y correo desactivado','resultado':'OK'})
    client=Client(REMOTE_ADDR='127.0.0.1',HTTP_HOST='127.0.0.2')
    pages=['/','/vida-y-ministerio.html','/reunion-publica.html','/predicacion.html','/territorios/','/limpieza.html','/publicadores.html','/responsabilidades.html','/precursores.html','/cuenta/ingresar/']
    for url in pages:
        response=client.get(url)
        assert response.status_code==200,(url,response.status_code)
        assert 'ENTORNO DE VALIDACIÓN — DATOS FICTICIOS' in response.content.decode()
    checks.append({'comprobacion':'10 entradas HTML y señalización exclusiva UAT','resultado':'OK'})
    for url in ['/api/reuniones/','/api/salidas/','/api/grupos/','/api/territorios/','/api/precursores/','/api/responsabilidades/','/api/limpieza/']:
        response=client.get(url); assert response.status_code==200,(url,response.status_code)
        assert b'PRIVADO_' not in response.content and b'DIRECCION_FICTICIA' not in response.content and b'CONTACTO_FICTICIO' not in response.content
    checks.append({'comprobacion':'7 consultas públicas sin marcadores restringidos','resultado':'OK'})
    credentials=json.loads((private/'credenciales.json').read_text())
    inventory=json.loads((private/'inventario.json').read_text())['registros']
    for name,password in credentials.items():
        client=Client(REMOTE_ADDR='127.0.0.1',HTTP_HOST='127.0.0.2')
        assert client.login(username=name,password=password), name
        response=client.get('/api/permisos/'); assert response.status_code==200
        data=response.json()
        su=name.startswith('uat_coordinacion')
        assert data['edicion']['reuniones']==(su or name.startswith('uat_reuniones'))
        assert data['edicion']['salidas']==(su or name.startswith('uat_predicacion'))
        assert data['reuniones_privadas']==(su or name=='uat_privado')
        assert data['administracion']==(su or name=='uat_admin_lectura')
        # GET autorizado/denegado: no intentar escrituras ni recorridos de aceptación.
        editor=client.get('/api/editores/reuniones/')
        assert (editor.status_code==200)==(su or name.startswith('uat_reuniones') or name in ('uat_lectura','uat_admin_lectura')), (name,editor.status_code)
        checks.append({'perfil':name,'login':'OK','permisos':'OK','editor_GET':editor.status_code})
        for key in ('salida_telefonica_publicado_-1','salida_telefonica_publicado_0','salida_telefonica_publicado_1','salida_telefonica_borrador_0','salida_presencial_publicado_0'):
            response=client.get(f'/api/salidas/{inventory[key]}/telefonos/')
            allowed=name=='uat_conductor_a' and key=='salida_telefonica_publicado_0'
            assert (response.status_code==200)==allowed,(name,key,response.status_code)
            if not allowed: assert b'NUMERO_FICTICIO_UAT_01' not in response.content
        checks[-1]['telefonos_GET']='OK: día/modalidad/conductor'
        client.logout()
    counts={m._meta.label:m.objects.count() for m in apps.get_models() if m._meta.app_label in ('congregacion','reuniones','predicacion','organizacion')}
    assert all(t.startswith('UAT-') for t in Reunion.objects.values_list('titulo',flat=True))
    assert Salida.objects.count()==5
    pdf=Path('C:/Users/David/Desktop/mwb_S_202611.pdf')
    report={'base':'cartelera_validacion_operativa','rol':'cartelera_validacion','comprobaciones':checks,'conteos':counts,'guia_disponible':pdf.is_file(),'alcance':'Solo 4A. Sin escrituras funcionales, publicación/corrección ni aceptación humana.'}
    (private/'comprobaciones.json').write_text(json.dumps(report,indent=2,ensure_ascii=False),encoding='utf-8')
    print(json.dumps(report,indent=2,ensure_ascii=False))
