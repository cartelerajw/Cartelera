// Playwright CLI: base autenticada con cuenta ficticia uat_, solo origen .8.
// Crea y publica exclusivamente un programa FICTICIO de regresión.
async base => {
 const origin='http://127.0.0.8:18008'; if(new URL(base.url()).origin!==origin) throw Error('Solo ficticio .8');
 const c=await base.context().browser().newContext({storageState:await base.context().storageState()}), p=await c.newPage(), res=[];
 const marca='ENSAYO FICTICIO EDICION '+Date.now();
 const ok=(caso,v=true)=>{if(!v)throw Error(caso);res.push(caso);};
 p.on('dialog',d=>d.accept());
 try {
 await p.clock.install({time:new Date('2026-12-04T15:00:00Z')});
 const session=await(await c.request.get(origin+'/api/sesion/')).json();if(!session.usuario?.nombre?.startsWith('uat_'))throw Error('Requiere cuenta ficticia uat_');
 await p.goto(origin+'/#entre-semana'); await p.getByRole('heading',{name:'Esta semana y próximos programas',exact:true}).waitFor();ok('Listado directo para editor');
 await p.getByRole('button',{name:'Ver borradores y programas',exact:true}).click();
 await p.getByText('Crear, importar o reutilizar un programa',{exact:true}).click();await p.getByRole('button',{name:'Programa vacío',exact:true}).click();await p.getByRole('button',{name:'Más opciones del programa',exact:true}).click();
 await p.getByLabel('Fecha de reunión',{exact:true}).fill('2026-12-05');
 await p.getByRole('button',{name:'Editar título del programa',exact:true}).click();await p.getByRole('textbox',{name:'título del programa',exact:true}).fill(marca);await p.getByRole('textbox',{name:'título del programa',exact:true}).press('Enter');
 await p.getByText('Agregar una actividad o excepción',{exact:true}).click();await p.getByRole('button',{name:'Agregar en Apertura',exact:true}).click();await p.getByRole('button',{name:'Agregar en Apertura',exact:true}).click();
 for(const i of [1,2]) {await p.getByRole('button',{name:'Editar tema de actividad '+i,exact:true}).click();await p.getByRole('textbox',{name:'tema de actividad '+i,exact:true}).fill('Tema FICTICIO '+i);await p.getByRole('textbox',{name:'tema de actividad '+i,exact:true}).press('Enter');await p.getByText('Ajustar actividad '+i,{exact:true}).click();await p.locator('#actividad-editor-'+(i-1)).getByRole('button',{name:'Agregar rol/puesto',exact:true}).click();}
 ok('Dos actividades editadas sin guardar renglones');ok('Sin guardado por renglón',await p.getByRole('button',{name:'Guardar programa',exact:true}).count()===0);
 await p.getByRole('button',{name:'Revisar para publicar',exact:true}).click();await p.getByRole('button',{name:'Confirmar publicación',exact:true}).waitFor();ok('Los puestos nuevos vacíos no bloquean la revisión',await p.getByRole('button',{name:'Confirmar publicación',exact:true}).isEnabled());
 await p.getByRole('button',{name:'Seguir editando',exact:true}).click();
 await p.getByRole('button',{name:'Guardar cambios',exact:true}).click();await p.getByText('Programa guardado correctamente.',{exact:false}).first().waitFor();ok('Guardado único');
 await p.getByRole('button',{name:'Volver a la cartelera de esta sección',exact:true}).click();await p.locator('.programas-proximos article').filter({hasText:marca}).first().getByRole('button',{name:'Editar',exact:true}).click();await p.getByRole('button',{name:'Más opciones del programa',exact:true}).click();await p.getByRole('button',{name:'Editar tema de actividad 2',exact:true}).waitFor();ok('Reapertura desde lista directa');
 await p.getByRole('button',{name:'Revisar para publicar',exact:true}).click();await p.getByRole('button',{name:'Confirmar publicación',exact:true}).waitFor();ok('Duraciones opcionales no bloquean',await p.getByRole('button',{name:'Confirmar publicación',exact:true}).isEnabled());
 await p.getByRole('button',{name:'Confirmar publicación',exact:true}).click();await p.getByText('La versión publicada sigue visible',{exact:false}).first().waitFor();ok('Publicación ficticia confirmada');
 const pubURL=origin+'/api/reuniones/?tipo=entre_semana&desde=2026-12-05&hasta=2026-12-05';
 await p.getByRole('button',{name:'Editar tema de actividad 1',exact:true}).click();await p.getByRole('textbox',{name:'tema de actividad 1',exact:true}).fill('CORRECCION FICTICIA '+Date.now());await p.getByRole('textbox',{name:'tema de actividad 1',exact:true}).press('Enter');
 const savedList=await(await p.request.get(origin+'/api/editores/reuniones/?tipo=entre_semana')).json();const ownId=savedList.registros.filter(r=>r.fecha==='2026-12-05'&&r.titulo.startsWith('ENSAYO FICTICIO EDICION')).sort((a,b)=>b.id-a.id)[0].id; const ownPublic=async()=>JSON.stringify((await(await base.request.get(pubURL)).json()).resultados.find(r=>r.id===ownId)); let visible=await ownPublic();ok('Corrección no sustituye antes de confirmar',!visible.includes('CORRECCION FICTICIA'));
 await p.getByRole('button',{name:'Revisar para publicar',exact:true}).click();await p.getByRole('button',{name:'Confirmar publicación de la corrección',exact:true}).waitFor();
 visible=await ownPublic();ok('Vista previa conserva publicación anterior',!visible.includes('CORRECCION FICTICIA'));
 await p.getByRole('button',{name:'Confirmar publicación de la corrección',exact:true}).click();await p.getByText('Programa guardado correctamente.',{exact:false}).first().waitFor();visible=await ownPublic();ok('Corrección visible tras confirmación',visible.includes('CORRECCION FICTICIA'));
 
 await p.setViewportSize({width:390,height:844});ok('Sin desborde móvil',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
 return res;
 } catch(e) {throw Error(e.message+'; último caso: '+res.at(-1));} finally {await c.close();}
}
