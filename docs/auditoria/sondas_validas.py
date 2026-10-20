import sys,os,json
from pathlib import Path
sys.path.insert(0,str(Path('docs/auditoria').resolve()))
import sonda_aislada as a
a.seleccionar()
from django.conf import settings
from django.core.management import call_command
from django.test import Client
from django.contrib.auth import get_user_model
from config.editor_reuniones import documento
from reuniones.models import Reunion
from django.utils import timezone
from datetime import timedelta
U=get_user_model();r=Reunion.objects.get(pk=1)
out=[]
for n in ['sin_permisos','lectura','editor_predicacion','editor_reuniones']:
 c=Client();c.force_login(U.objects.get(username='ficticio_'+n))
 d=documento(r);v=d.pop('version');d.pop('id');d.pop('estado');d.pop('acceso_virtual',None);d['accion']='borrador';d['titulo']='INTENTO_FICTICIO_'+n
 resp=c.put('/api/editores/reuniones/1/',d,content_type='application/json',HTTP_IF_MATCH=v)
 r.refresh_from_db();out.append({'perfil':n,'escritura_valida':resp.status_code,'cambio_guardado':r.titulo==d['titulo']})
# Rechazo CSRF independiente de permisos, seguido de token válido con datos inválidos.
c=Client(enforce_csrf_checks=True);c.force_login(U.objects.get(username='ficticio_editor_reuniones'))
resp=c.post('/api/editores/reuniones/',{},content_type='application/json');assert resp.status_code==403
c.get('/api/sesion/');token=c.cookies['csrftoken'].value
resp=c.post('/api/editores/reuniones/',{},content_type='application/json',HTTP_X_CSRFTOKEN=token);assert resp.status_code==400
out.append({'csrf_sin_token':403,'csrf_con_token_validacion':400})
# Mantener estado publicado mientras una corrección inválida se rechaza.
c=Client();c.force_login(U.objects.get(username='ficticio_editor_reuniones'))
r=Reunion.objects.get(pk=2);d=documento(r);v=d.pop('version');d.pop('id');d.pop('estado');d.pop('acceso_virtual',None);d['accion']='corregir';d['titulo']='CORRECCION_INVALIDA';d['partes'][0]['asignaciones'][0]['persona']=None
resp=c.put('/api/editores/reuniones/2/',d,content_type='application/json',HTTP_IF_MATCH=v);assert resp.status_code==400
r.refresh_from_db();assert r.estado=='publicado' and r.titulo!='CORRECCION_INVALIDA'
out.append({'correccion_invalida':400,'publicado_conservado':True})
# Notas públicas en API, vista previa y PDF; privados separados permanecen fuera.
import pypdfium2 as pdfium
c=Client();hoy=timezone.localdate();q=f'?desde={hoy}&hasta={hoy}'
resp=c.get('/api/salidas/'+q);assert b'NOTA_PUBLICA_SALIDA' in resp.content and b'SECRETO_NOTA_SALIDA' not in resp.content
pdf=c.get('/api/salidas/pdf/'+q);
with pdfium.PdfDocument(pdf.content) as documento_pdf:
 texto=''.join(p.get_textpage().get_text_range() for p in documento_pdf)
out.append({'notas_publicas_api':True,'notas_publicas_pdf':'NOTA_PUBLICA_SALIDA' in texto,'privados_pdf_ausentes':all(s not in texto for s in ['SECRETO_NOTA_SALIDA','CONTACTO_SALIDA_FICTICIO','SECRETO_SALIDA_FICTICIO'])})
p=Path('output/playwright/auditoria/sondas-validas.json');p.write_text(json.dumps(out,indent=2));print(json.dumps(out))
call_command('makemigrations',check=True,dry_run=True,verbosity=1)
call_command('migrate',check=True,verbosity=0)
# check --deploy con configuración simulada, sin tocar env ni infra.
from django.test import override_settings
with override_settings(DEBUG=False,SECRET_KEY='ficticio-solo-auditoria-'+('x7Yq9Z'*15),ALLOWED_HOSTS=['cartelera.example.invalid'],SESSION_COOKIE_SECURE=True,CSRF_COOKIE_SECURE=True,SECURE_SSL_REDIRECT=True,SECURE_HSTS_SECONDS=3600):
 call_command('check',deploy=True,verbosity=1)
