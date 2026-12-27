// Playwright CLI. Solo respuestas locales ficticias.
async base => {
  const origin = new URL(base.url()).origin;
  if (origin !== "http://127.0.0.1:4173") throw Error("Usar Vite preview local");
  const context = await base.context().browser().newContext({ serviceWorkers:"block" });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  const ok = (cond, mensaje) => { if (!cond) throw Error(mensaje); };
  const errores = [], envios = [];
  page.on("pageerror", e => errores.push(e.message));
  const opciones = (nombres, valores) => nombres.map((etiqueta, i) => ({valor:valores?.[i] ?? String(i+1), etiqueta}));
  const campos = [
    {nombre:"lugar",etiqueta:"Lugar",tipo:"select",opciones:opciones(["Plaza Central","Parque del Sur"])},
    {nombre:"participantes",etiqueta:"Participantes",tipo:"multiple",opciones:opciones(["Martín Ejemplo","Ana Prueba"])},
    {nombre:"estado",etiqueta:"Estado",tipo:"select",opciones:opciones(["Borrador","Publicado","Cancelado"],["borrador","publicado","cancelado"])},
  ];
  const registros = Array.from({length:121}, (_,i) => {
    const fecha = "2027-01-" + String(1+Math.floor(i/6)).padStart(2,"0");
    const inicio = String(10+2*(i%3))+":00";
    const lugar = i%2+1;
    return { id:i+1, version:"prueba"+i, titulo:fecha+" "+inicio+" — "+campos[0].opciones[lugar-1].etiqueta,
      datos:{fecha, inicio, fin:String(12+2*(i%3))+":00", lugar, participantes:i===120?[1]:i%3?[2]:[],
        cupo:2, especial:i===2?"Jornada":"", estado:i===3?"cancelado":i===4?"publicado":"borrador"} };
  });
  await page.route("**/api/**", async route => {
    const req=route.request(), url=new URL(req.url());
    const pagina=Number(url.searchParams.get("pagina") || 1);
    if (url.pathname==="/api/panel/exhibidores/editar-lote/") {
      envios.push(req.postDataJSON());
      return envios.length===1 ? route.fulfill({status:409,json:{detail:"Turno modificado"}})
        : route.fulfill({json:{editados:envios[1].turnos.length}});
    }
    const json = {
      "/api/sesion/": { autenticado:true, usuario:{es_personal:true,nombre:"Prueba"},
        cartelera:{nombre:"Prueba",siglas:"P",zona:"UTC",entre_semana:"19:00",publica:"11:00",salidas:["09:00"]} },
      "/api/permisos/": {administracion:true, edicion:{exhibidores:true}, creacion:{exhibidores:true}},
      "/api/panel/": {tareas:[{ id:"exhibidores",titulo:"Turnos de exhibidores",grupo:"Predicación",crear:true,editar:true }]},
      "/api/panel/exhibidores/": {campos, registros:registros.slice((pagina-1)*50,pagina*50), pagina, total:121, hay_mas:pagina<3, iniciales:{}},
    }[url.pathname];
    await route.fulfill(json && req.method()==="GET"?{json}:{status:404,json:{}});
  });
  const boton = name => page.getByRole("button",{name,exact:true});
  const campo = name => ["Agrupar por","Ordenar por","Estado"].includes(name)
    ? page.getByRole("combobox",{name,exact:true}) : page.getByLabel(name,{exact:true});
  const filas = page.locator(".fila-turno");
  const cabe = async () => ok(await page.evaluate(() => document.documentElement.scrollWidth<=innerWidth &&
    [...document.querySelectorAll(".fila-turno,.gestion-turnos,.filtros-turnos,dialog[open]")].every(x=>x.scrollWidth<=x.clientWidth+1)), "Desborde");
  try {
    await page.addInitScript(() => localStorage.setItem("cartelera-tema","oscuro"));
    await page.goto(origin+"/panel/");
    await page.locator("#acceso-panel-exhibidores").waitFor({state:"attached"});
    if (!await boton("Turnos de exhibidores").isVisible()) await page.locator("summary").filter({hasText:"Más herramientas"}).click();
    await boton("Turnos de exhibidores").click();
    await filas.first().waitFor();
    for (const width of [1440,390,320]) {
      await page.setViewportSize({width,height:844});
      await cabe();
      if(width!==320) await page.screenshot({path:"output/playwright/turnos-"+width+".png"});
    }
    ok(await filas.count()===121,"Todas las páginas");
    await campo("Buscar").fill("martin");
    ok(await filas.count()===1 && (await filas.first().innerText()).includes("Martín"),"Persona de la última página");
    await campo("Buscar").fill("");
    await page.getByRole("button",{name:/Filtros y orden/}).click();
    await cabe();
    await campo("Agrupar por").selectOption("lugar");
    ok(await page.locator(".grupo-turnos").count()===2,"Por lugar");
    await campo("Ordenar por").selectOption("horario");
    await boton("↑ Ascendente").click();
    ok((await filas.first().innerText()).includes("14:00"),"Orden inverso");
    await campo("Estado").selectOption("borrador");
    await campo("Hasta").fill("2027-01-01");
    await page.locator(".grupo-turnos h3 input").first().check();
    await boton("Publicar seleccionados (2)").click();
    await page.getByRole("dialog").getByText("Cancelar").click();
    await campo("Estado").selectOption("");
    ok(!await boton("Editar seleccionados").isVisible(),"Sin selección oculta");
    await campo("Seleccionar todos los turnos filtrados").check();
    await boton("Editar seleccionados").click();
    const dialogo = page.getByRole("dialog");
    await dialogo.getByRole("combobox",{name:"Participantes",exact:true}).selectOption("agregar");
    await campo("Persona a agregar").selectOption("1");
    await dialogo.getByRole("checkbox",{name:"Lugar",exact:true}).check();
    await campo("Nuevo lugar").selectOption("2");
    await cabe();
    await boton("Revisar cambios").click();
    await dialogo.getByText(/Agregar.*Martín|Martín Ejemplo/).first().waitFor();
    await dialogo.getByRole("button",{name:"Cancelar"}).click();
    ok(envios.length===0,"Cancelar no modifica asignaciones");
    for (let intento=0; intento<2; intento++) {
      await boton("Editar seleccionados").click();
      await campo("Personas previstas").check();
      await campo("Nuevo valor de Personas previstas").fill("3");
      await cabe();
      await boton("Revisar cambios").click();
      await cabe();
      ok(envios.length===intento,"Revisar no escribe");
      await boton("Confirmar cambios visibles").click();
      if (!intento) {
        await page.getByText("Turno modificado").waitFor();
        await boton("Actualizar y volver a seleccionar").click();
        await page.getByRole("dialog").waitFor({state:"hidden"});
        await campo("Seleccionar todos los turnos filtrados").check();
      }
    }
    await page.getByText("Se actualizaron 5 turnos.").waitFor();
    ok(envios[1].turnos.length===5 && envios[1].confirmar_publicados && JSON.stringify(envios[1].cambios)==='{"cupo":"3"}',"Solo los campos y registros elegidos");
    await filas.first().waitFor();
    ok(await filas.count()===6,"Se conservan filtros");
    await filas.first().getByRole("button").click();
    await page.locator(".panel-formulario").waitFor();
    ok(!errores.length, errores.join(" | "));
    return "121 turnos, filtros, selección por grupo, orden, revisión, conflicto, confirmación y edición individual";
  } catch (e) {
    throw Error(String(e)+" "+errores.join(" | ")+ " "+(await page.locator("body").innerText()).slice(0,400));
  } finally {await context.close();}
}
