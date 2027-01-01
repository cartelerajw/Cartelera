// Playwright CLI con salidas ficticias en el servidor de avisos. No se abren enlaces externos.
async base => {
  const origen = "http://127.0.0.1:18776";
  if (new URL(base.url()).origin !== origen) throw Error("Solo servidor ficticio de avisos");
  const contexto = await base.context().browser().newContext({storageState: await base.context().storageState()});
  const probar = (valor, paso) => { if (!valor) throw Error(paso); };
  try {
    const page = await contexto.newPage();
    page.setDefaultTimeout(5000);
    const sesion = await (await page.request.get(origen + "/api/sesion/")).json();
    probar(sesion.usuario?.nombre === "avisos_local", "Falta sesión de prueba");
    const bloqueadas = [];
    await contexto.route("**/*", ruta => {
      const peticion = ruta.request();
      const url = new URL(peticion.url());
      if (url.origin === origen && (peticion.method() === "GET" ||
        (peticion.method() === "POST" && /^\/api\/editores\/predicacion\/(?:\d+\/avisos|coincidencias)\/$/.test(url.pathname)))) {
        return ruta.continue();
      }
      bloqueadas.push(peticion.method() + " " + (url.origin === origen ? url.pathname : "externa"));
      return ruta.abort();
    });
    const dialogo = page.getByRole("dialog", {name:"Avisos de asignaciones"});
    const boton = nombre => page.getByRole("button", {name:nombre, exact:true});
    const revisar = boton("Revisar avisos");
    const cerrar = () => dialogo.getByRole("button", {name:"Cerrar"}).click();
    const mensaje = dialogo.locator(".avisos-mensaje");
    await page.goto(origen + "/#predicacion");
    await revisar.first().click();
    const texto = await mensaje.innerText();
    probar(texto.includes("Conductor") && texto.includes("Plaza de la prueba") && texto.includes("S-123"), "Asignación publicada");
    probar(!texto.includes("Luz") && !texto.includes("intern") && !await dialogo.getByRole("combobox").count(), "Ficha de escritorio");
    await page.screenshot({path:"output/playwright/salidas-avisos-escritorio.png"});
    await boton("Preparar aviso").click();
    await boton("Abrir WhatsApp").waitFor();
    probar(!await dialogo.locator("a").count() && (await dialogo.innerText()).includes("59899123456")
      && await mensaje.innerText() === texto, "Conductor por WhatsApp");
    await page.setViewportSize({width:360, height:780});
    await dialogo.getByRole("combobox").selectOption({label:"Luz Ejemplo · Pendiente"});
    probar(!await boton("Abrir WhatsApp").count() && !(await dialogo.innerText()).includes("59899123456")
      && (await mensaje.innerText()).includes("Auxiliar"), "Cambiar de ficha");
    probar(await dialogo.evaluate(d => d.scrollWidth <= d.clientWidth + 1), "Sin desborde horizontal");
    await page.screenshot({path:"output/playwright/salidas-avisos-movil.png"});
    await boton("Preparar aviso").click();
    await boton("Abrir correo").waitFor();
    probar(!await dialogo.locator("a").count() && (await dialogo.innerText()).includes("@") &&
      (await mensaje.innerText()).includes("Auxiliar"), "Auxiliar por correo");
    await boton("Ya avisé").click();
    await boton("Deshacer marca").waitFor();
    await cerrar();
    await revisar.first().click();
    await dialogo.getByRole("combobox").selectOption({label:"Luz Ejemplo · Ya avisé"});
    await boton("Deshacer marca").click();
    await boton("Ya avisé").waitFor();
    await cerrar();
    await revisar.last().click();
    await dialogo.getByText(/2 por revisar/).waitFor();
    probar(!await boton("Preparar aviso").count(), "Sin canal habilitado");
    await cerrar();
    await page.setViewportSize({width:1280, height:840});
    await boton("Editar esta semana").first().click();
    await revisar.nth(2).waitFor();
    probar(await revisar.count() === 3, "Solo dos publicadas y la retirada previamente avisada");
    await revisar.last().click();
    probar((await mensaje.innerText()).includes("Se retiró") && (await mensaje.innerText()).includes("15:00"), "Retiro");
    await cerrar();
    await boton("Más opciones de la semana").click();
    await revisar.first().click();
    probar((await mensaje.innerText()).includes("Conductor"), "Edición detallada");
    await cerrar();
    await page.locator('input[value="Plaza de la prueba"]').first().fill("Cambio sin guardar");
    probar(!await revisar.count(), "Ocultar avisos con cambios sin guardar");
    probar(!bloqueadas.length, "Hubo solicitudes inesperadas " + bloqueadas.join(", "));
    return "Salidas, canales, marcas, retiro, dos editores y dos anchos verificados sin envíos";
  } finally {
    await contexto.close();
  }
}
