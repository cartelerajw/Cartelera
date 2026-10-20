import json,sys
from pathlib import Path
sys.path.insert(0,str(Path('docs/auditoria').resolve()));import sonda_aislada as a;a.seleccionar()
from django.test import Client
from django.contrib.auth import get_user_model
c=Client(raise_request_exception=False);c.force_login(get_user_model().objects.get(username='ficticio_editor_predicacion'))
p={'desde':'2026-11-02','hasta':'2026-11-08'};d=c.get('/api/editores/predicacion/',p).json()
r=c.post('/api/editores/predicacion/',{**p,'accion':'guardar','filas':[None],'eliminar':[]},content_type='application/json',HTTP_IF_MATCH=d['version'])
out={'filas_con_null':r.status_code,'alias_mapa_html':Client().get('/territorios/mapa.html').status_code}
Path('output/playwright/auditoria/robustez.json').write_text(json.dumps(out,indent=2));print(json.dumps(out))
