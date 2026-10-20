import json,sys
from pathlib import Path
sys.path.insert(0,str(Path('docs/auditoria').resolve()));import sonda_aislada as a;a.seleccionar()
from django.contrib.auth import get_user_model
from django.test import Client
from django.db import connection
from django.test.utils import CaptureQueriesContext
from congregacion.models import Persona
from predicacion.models import Salida
from django.utils import timezone
from datetime import timedelta
c=Client();c.force_login(get_user_model().objects.get(username='ficticio_superusuario'))
p=Persona.objects.get(pk=2);url='/admin/congregacion/persona/2/change/'
assert c.get(url).status_code==200
inicial={'nombre':p.nombre,'activo':'on','telefono':p.telefono,'email':p.email,'usuario':'','_save':'Guardar'}
a1=c.post(url,{**inicial,'telefono':'CAMBIO_FICTICIO_A'})
a2=c.post(url,{**inicial,'email':'cambio-b@example.invalid'})
p.refresh_from_db();out={'admin_guardado_A':a1.status_code,'admin_guardado_B_obsoleto':a2.status_code,'cambio_A_perdido':p.telefono==inicial['telefono']}
hoy=timezone.localdate();url=f'/api/editores/predicacion/?desde={hoy}&hasta={hoy+timedelta(days=6)}'
with CaptureQueriesContext(connection) as q:c.get(url)
out['consultas_predicacion_2_filas']=len(q)
s=Salida.objects.get(pk=1)
for i in range(20):
 nuevo=Salida.objects.create(fecha=hoy,hora='12:00',modalidad='telefonica',conductor=s.conductor,estado='borrador');nuevo.territorios.set(s.territorios.all())
with CaptureQueriesContext(connection) as q:c.get(url)
out['consultas_predicacion_22_filas']=len(q)
Path('output/playwright/auditoria/concurrencia-rendimiento.json').write_text(json.dumps(out,indent=2));print(json.dumps(out))
