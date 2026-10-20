async(page)=>{
 const resultados=[];
 for(const [hash,titulo] of [['entre-semana','INTENTO_FICTICIO_editor_reuniones'],['reunion-publica','PRUEBA publica borrador']]){
  await page.goto('http://127.0.0.1:15174/#'+hash);
  await page.getByRole('button',{name:'Ver borradores y programas',exact:true}).click();
  await page.locator('article.programa').filter({has:page.getByRole('heading',{name:titulo,exact:true})}).getByRole('button',{name:'Editar',exact:true}).click();
  await page.getByRole('combobox',{name:'Ir a sección',exact:true}).selectOption('datos');
  const nuevo='AUDITORIA FICTICIA '+hash;
  await page.getByRole('textbox',{name:'Título',exact:true}).fill(nuevo);
  await page.getByRole('button',{name:'Guardar borrador',exact:true}).click();
  await page.getByRole('status').filter({hasText:'Programa guardado correctamente'}).waitFor();
  await page.getByRole('button',{name:'Vista previa',exact:true}).click();
  await page.getByText(/Vista previa; estos cambios no se han publicado/).waitFor();
  if((await page.locator('main').innerText()).includes('SECRETO_REUNION_FICTICIO'))throw Error('Privado en previa');
  await page.getByRole('button',{name:'Volver a editar',exact:true}).click();
  await page.getByRole('button',{name:'Elegir otro programa',exact:true}).click();
  await page.locator('article.programa').filter({has:page.getByRole('heading',{name:nuevo,exact:true})}).getByRole('button',{name:'Editar',exact:true}).click();
  await page.getByRole('combobox',{name:'Ir a sección',exact:true}).selectOption('datos');
  if(await page.getByRole('textbox',{name:'Título',exact:true}).inputValue()!==nuevo)throw Error('Perdió título');
  for(const [disp,width,height] of [['escritorio',1280,900],['movil',390,844]]){
   await page.setViewportSize({width,height});await page.screenshot({path:'output/playwright/auditoria/editor-'+hash+'-'+disp+'.png',fullPage:true});
   resultados.push(await page.evaluate(({hash,disp})=>({editor:hash,dispositivo:disp,ancho:innerWidth,contenido:document.documentElement.scrollWidth,camposSinEtiqueta:[...document.querySelectorAll('input,select,textarea')].filter(e=>!e.labels?.length&&!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')).length}),{hash,disp}));
  }
  await page.getByRole('button',{name:'Elegir otro programa',exact:true}).click();
 }
 return {guardadoReapertura:true,previasSinPrivados:true,medidas:resultados};
}
