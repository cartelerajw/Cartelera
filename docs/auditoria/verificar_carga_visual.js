async(page)=>{
 await page.goto('https://puntagorda.github.io/cartelera/vida-y-ministerio.html');await page.waitForTimeout(12000);
 const original=await page.evaluate(()=>({cargando:document.body.innerText.includes('Cargando'),error:/error|no se pudo|failed/i.test(document.body.innerText),tablas:document.querySelectorAll('table').length}));
 for(const [disp,width,height] of [['escritorio',1280,900],['movil',390,844]]){await page.setViewportSize({width,height});await page.screenshot({path:'output/playwright/auditoria/original-vida-espera-'+disp+'.png',fullPage:true});}
 await page.goto('http://127.0.0.1:15174/#inicio');
 await page.getByRole('button',{name:'Cerrar sesión',exact:true}).click();
 for(const [disp,width,height] of [['escritorio',1280,900],['movil',390,844]]){
  await page.setViewportSize({width,height});await page.evaluate(()=>scrollTo(0,document.body.scrollHeight));await page.waitForTimeout(900);await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:'output/playwright/auditoria/nueva-portada-cargada-'+disp+'.png',fullPage:true});
 }
 const imagenes=await page.locator('.tarjeta-foto img').evaluateAll(es=>es.map(e=>({cargada:e.complete&&e.naturalWidth>0,ancho:e.naturalWidth})));
 return {original,imagenes};
}
