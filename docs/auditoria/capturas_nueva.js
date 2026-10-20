async(page)=>{
 const datos=[];
 for(const [name,hash] of [['portada','inicio'],['vida','entre-semana'],['publica','reunion-publica'],['predicacion','predicacion'],['limpieza','limpieza'],['grupos','grupos'],['precursores','precursores'],['responsabilidades','responsabilidades'],['territorios','territorios']]){
  await page.goto('http://127.0.0.1:15174/#'+hash);await page.waitForTimeout(400);
  for(const [disp,width,height] of [['escritorio',1280,900],['movil',390,844]]){
   await page.setViewportSize({width,height});await page.screenshot({path:'output/playwright/auditoria/nueva-'+name+'-'+disp+'.png',fullPage:true});
   datos.push(await page.evaluate(({name,disp})=>({pagina:name,dispositivo:disp,ancho:innerWidth,contenido:document.documentElement.scrollWidth,fuente:getComputedStyle(document.body).fontFamily,fondo:getComputedStyle(document.body).backgroundColor,h1:document.querySelector('h1')?{color:getComputedStyle(document.querySelector('h1')).color,tamano:getComputedStyle(document.querySelector('h1')).fontSize}:null,imagenes:document.images.length,campos:document.querySelectorAll('input,select,textarea').length,botonesSinNombre:[...document.querySelectorAll('button')].filter(e=>!e.textContent.trim()&&!e.getAttribute('aria-label')).length,camposSinEtiqueta:[...document.querySelectorAll('input,select,textarea')].filter(e=>!e.labels?.length&&!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')).length}),{name,disp}));
  }
 }
 return datos;
}
