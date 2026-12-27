// Playwright CLI con la compilación de Vite y respuestas ficticias.
async base => {
  const origin = new URL(base.url()).origin;
  if (origin !== "http://127.0.0.1:4173") throw Error("Usar la vista previa de Vite");
  const context = await base.context().browser().newContext({serviceWorkers:"block"});
  const page = await context.newPage();
  page.setDefaultTimeout(3500);
  const cartelera = { nombre:"Punta Gorda", siglas:"PG", zona:"America/Montevideo", entre_semana:"19:30", publica:"10:00", salidas:[] };
  const permisos = {salidas:true, reuniones:true, grupos:true, anuncios:true, exhibidores:true};
  let autenticado = true;
  await page.route("**/api/**", route => {
    const ruta = new URL(route.request().url()).pathname;
    const json = ruta === "/api/sesion/" ? {autenticado, usuario: autenticado ? {es_personal:true,nombre:"Administrador"} : null, cartelera}
      : ruta === "/api/permisos/" ? {edicion:permisos,creacion:permisos}
      : {total:0,pagina:1,hay_mas:false,resultados:[],registros:[]};
    return route.fulfill({json});
  });
  const errores = [];
  page.on("pageerror", e => errores.push(e.message));
  const resultados = {};
  const comprobar = (ok, msg) => { if (!ok) throw Error(msg); };
  const cabe = async caso => comprobar(await page.evaluate(() =>
    document.documentElement.scrollWidth <= innerWidth &&
    [...document.querySelectorAll(".cabecera, .encabezado-seccion, .barra-periodo")].every(el => el.scrollWidth <= el.clientWidth + 1)),
    "Desborde en " + caso);
  const boton = name => page.getByRole("button", {name, exact:true});
  const fechas = page.locator(".fechas-consulta summary");
  const acceso = page.locator('summary[aria-label="Accesibilidad"]');
  try {
    await page.addInitScript(() => localStorage.setItem("cartelera-tema","oscuro"));
    await page.goto(origin + "/#predicacion");
    await page.getByText("Preparar semana", {exact:true}).waitFor();
    await page.evaluate(() => document.fonts.ready);
    for (const width of [1440,1024,768,390,320]) {
      await page.setViewportSize({width,height:844});
      await page.waitForFunction(compacta => !!document.querySelector(".mapa-cuenta") === compacta, width <= 1024);
      resultados[width] = await page.evaluate(() => ({
        finFechas:Math.round(document.querySelector(".periodo").getBoundingClientRect().bottom),
        desborde:document.documentElement.scrollWidth-innerWidth,
      }));
      await cabe(width);
      comprobar(resultados[width].finFechas < (width === 1440 ? 260 : 390), "Altura de cabecera a " + width);
      await fechas.press("Enter");
      await cabe("filtros " + width);
      await fechas.press("Enter");
    }
    await fechas.click();
    await page.locator(".selector-mes input").fill("12");
    await boton("Consultar mes").click();
    await page.getByRole("alert").filter({hasText:"cuatro cifras"}).waitFor();
    await page.locator(".selector-mes input").fill("2028");
    await page.locator(".selector-mes select").selectOption("02");
    await boton("Consultar mes").click();
    comprobar(await fechas.evaluate(el => !el.parentElement.open && document.activeElement === el), "Foco al filtrar");
    comprobar((await page.getByRole("link", {name:"Descargar PDF"}).getAttribute("href"))
      .endsWith("desde=2028-02-01&hasta=2028-02-29"), "PDF del mes");
    await acceso.click();
    await boton("Letra grande").click();
    await boton("Alto contraste").click();
    await page.keyboard.press("Escape");
    comprobar(await acceso.evaluate(el => !el.parentElement.open && document.activeElement === el), "Cerrar accesibilidad");
    await cabe("letra grande");
    await fechas.click();
    await cabe("filtros grandes");
    await page.locator('input[type="date"]').first().fill("2028-03-01");
    await boton("Consultar").click();
    await page.getByRole("alert").filter({hasText:"posterior"}).waitFor();
    await boton("Hoy").click();
    await page.emulateMedia({media:"print"});
    comprobar(await page.locator(".periodo-completo").isVisible() && !await fechas.locator("svg").isVisible(), "Impresión");
    await page.emulateMedia({media:"screen"});
    for (const seccion of ["entre-semana", "grupos", "anuncios", "exhibidores", "limpieza", "reunion-publica", "apoyo", "inicio"]) {
      await page.goto(origin + "/?seccion=" + seccion + "#" + seccion);
      await page.locator(seccion === "inicio" ? ".pagina-portada" : ".consulta-" + seccion).waitFor();
      await cabe(seccion + " a 320 con letra grande");
    }
    autenticado = false;
    await page.goto(origin + "/?anonimo#predicacion");
    await page.getByRole("link",{name:"Iniciar sesión"}).waitFor();
    await cabe("consulta anónima");
    comprobar(await page.locator(".edicion-en-pagina").count() === 0, "Acciones privadas");
    comprobar(!errores.length, errores.join(" | "));
    return resultados;
  } finally {await context.close();}
}
