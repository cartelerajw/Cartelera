// Playwright CLI con vite preview en 127.0.0.1:14962. Toda la API es ficticia.
async base => {
  const origin = 'http://127.0.0.1:14962';
  const hechos = [];
  for (const [nombre, siglas, zona, entre_semana, publica, width] of [
    ['Ejemplo Norte', 'EN', 'Asia/Tokyo', '18:30', '11:00', 390],
    ['Ejemplo Sur', 'ES', 'America/Montevideo', '19:00', '09:30', 1280]
  ]) {
    const context = await base.context().browser().newContext({viewport:{width,height:844}});
    try {
      const page = await context.newPage();
      const issues = [];
      page.on('pageerror',e=>issues.push(e.message));
      page.setDefaultTimeout(4000);
      await page.route('**/api/**', async route=>{
        const req = route.request();
        const url = new URL(req.url());
        if(req.method()!=='GET'||url.origin!==origin) {issues.push('Request'); return route.abort();}
        const respuestas = {
          '/api/sesion/':{autenticado:true,usuario:{nombre:'editor_prueba',es_personal:true},cartelera:url.searchParams.get('perfil')==='1'?{nombre,siglas,zona,entre_semana,publica,salidas:['09:00']}:undefined},
          '/api/permisos/':{creacion:{reuniones:true},edicion:{reuniones:true}},
          '/api/editores/reuniones/':{puede_acceso_virtual:false,registros:[],personas:[],tipos:[],funciones:[]},
        };
        await route.fulfill({json:respuestas[url.pathname] || {resultados:[],total:0,pagina:1,hay_mas:false}});
      });
      await page.goto(origin);
      await page.getByRole('heading',{name:'Cartelera de '+nombre,exact:true}).waitFor({state:'attached'});
      if(!(await page.title()).includes(nombre) || (await page.locator('.marca-icono').innerText()).trim()!==siglas ||
        await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth)) throw Error('Identidad y ancho '+nombre);
      for(const [id,hora] of [['entre-semana',entre_semana],['reunion-publica',publica]]){
        await page.goto(origin+'/#'+id);
        await page.getByRole('button',{name:'Nuevo programa',exact:true}).click();
        const valor=await page.locator('input[type=time]').first().inputValue();
        if(valor!==hora) throw Error(nombre+' '+id+' '+valor);
        hechos.push([nombre,id,width,valor]);
      }
      if(issues.length) throw Error(issues.join(' '));
    } finally {await context.close();}
  }
  return hechos;
}
