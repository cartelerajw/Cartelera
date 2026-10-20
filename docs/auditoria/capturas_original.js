async(page)=>{
 const base='https://puntagorda.github.io/cartelera/';const out='output/playwright/auditoria/';
 const datos=[];
 for(const [name,path] of [['portada',''],['vida','vida-y-ministerio.html'],['publica','reunion-publica.html'],['predicacion','predicacion.html'],['limpieza','limpieza.html'],['grupos','publicadores.html'],['precursores','precursores.html'],['responsabilidades','responsabilidades.html'],['territorios','territorios/mapa.html']]){
  await page.goto(base+path,{waitUntil:'domcontentloaded'});
  await page.waitForTimeout(900);
  for(const [disp,width,height] of [['escritorio',1280,900],['movil',390,844]]){
   await page.setViewportSize({width,height});await page.screenshot({path:out+'original-'+name+'-'+disp+'.png',fullPage:true});
   datos.push(await page.evaluate(({name,disp})=>({pagina:name,dispositivo:disp,url:location.href,ancho:innerWidth,contenido:document.documentElement.scrollWidth,fuente:getComputedStyle(document.body).fontFamily,fondo:getComputedStyle(document.body).backgroundColor,h1:document.querySelector('h1')?{color:getComputedStyle(document.querySelector('h1')).color,tamano:getComputedStyle(document.querySelector('h1')).fontSize}:null,imagenes:document.images.length,campos:document.querySelectorAll('input,select,textarea').length}),{name,disp}));
  }
 }
 return datos;
}
