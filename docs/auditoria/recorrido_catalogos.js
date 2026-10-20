async(page)=>{
 const resultados=[];
 for(const [hash,tarea] of [['limpieza','limpieza'],['grupos','grupos'],['precursores','precursores'],['responsabilidades','responsabilidades'],['territorios','territorios']]){
  await page.goto('http://127.0.0.1:15174/#'+hash);
  await page.getByRole('button',{name:hash==='territorios'?'Editar territorio':'Editar',exact:true}).first().click();
  const form=page.locator('.panel-formulario');await form.waitFor();
  const respuesta=page.waitForResponse(r=>r.url().includes('/api/panel/'+tarea+'/')&&r.request().method()==='PUT');
  await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();
  const r=await respuesta;if(r.status()!==200)throw Error('Guardado '+hash+' '+r.status());
  resultados.push({modulo:hash,guardadoSinCambiarValores:200});
 }
 await page.goto('http://127.0.0.1:15174/#grupos');await page.getByRole('button',{name:'Gestionar personas',exact:true}).click();
 await page.getByRole('button',{name:'Editar',exact:true}).first().click();
 await page.locator('.panel-formulario').waitFor();
 await page.screenshot({path:'output/playwright/auditoria/personas-formulario-movil.png'});
 const r=page.waitForResponse(r=>r.url().includes('/api/panel/personas/')&&r.request().method()==='PUT');await page.getByRole('button',{name:'Guardar cambios',exact:true}).click();
 if((await r).status()!==200)throw Error('Personas');resultados.push({modulo:'personas',guardado:200});
 return resultados;
}
