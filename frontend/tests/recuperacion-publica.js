// Playwright CLI, base local de recuperación con dos borradores y dos cruces ficticios.
async base => {
  const origen = "http://127.0.0.1:18762";
  if (new URL(base.url()).origin !== origen) throw Error("Solo servidor local de recuperación");
  const contexto = await base.context().browser().newContext({
    storageState: { cookies: await base.context().cookies(), origins: [] },
  });
  try {
    const page = await contexto.newPage();
    page.setDefaultTimeout(6000);
    const verificar = (ok, paso) => { if (!ok) throw Error(paso); };
    const sesion = await (await page.request.get(origen + "/api/sesion/")).json();
    verificar(sesion.usuario?.nombre === "editor_guia_temporal", "Falta sesión ficticia");
    const boton = name => page.getByRole("button", {name, exact:true});
    const campo = name => page.getByLabel(name, {exact:true});
    const tema = campo("Tema del discurso");
    const zoom = campo("Zoom de Reunión Pública");
    const orador = campo("Nombre del orador invitado");
    const barra = page.locator(".barra-editor");
    const copia = () => barra.getByText(/Copia en este dispositivo/).waitFor();
    const copias = () => page.evaluate(() => Object.keys(localStorage).filter(s => s.startsWith("cartelera:publica:")).length);
    const volver = page.locator("#volver-editor-reunion");
    const abrir = titulo => page.locator(".programas-proximos article").filter({hasText:titulo}).getByRole("button",{name:"Editar"}).click();
    const recuperar = () => boton("Recuperar cambios").click();
    const confirmar = () => page.once("dialog", d => d.accept());
    const recargar = async () => {
      confirmar();
      await page.reload();
      await boton("Recuperar cambios").waitFor();
    };
    const api = origen + "/api/editores/reuniones/";
    const catalogo = await (await page.request.get(api + "?tipo=publica")).json();
    const ruta = api + catalogo.registros.find(r => r.titulo === "Pública de prueba").id + "/";
    const original = await (await page.request.get(ruta)).json();
    const consultas = [], escrituras = [];
    let guardar = false;
    await contexto.route("**/*", r => {
      const peticion = r.request();
      if (!peticion.url().startsWith(origen + "/")) return r.abort();
      if (peticion.method() === "GET") return r.continue();
      if (peticion.url() === api + "coincidencias/") {
        consultas.push(peticion.postDataJSON());
        return r.continue();
      }
      escrituras.push(peticion.method());
      return guardar && peticion.method() === "PUT" && peticion.url() === ruta ? r.continue() : r.abort();
    });

    await page.goto(origen + "/#reunion-publica");
    await abrir("Otra Pública");
    await barra.getByText(/solo se comprueba el inicio/).waitFor();
    await volver.click();
    await abrir("Pública de prueba");
    const avisos = page.locator(".coincidencias-reunion");
    await avisos.getByText(/2 coincidencias de horario/).click();
    const texto = await avisos.innerText();
    verificar(texto.includes("Exhibidores") && texto.includes("Predicación"), "Cruces de parte y apoyo");
    const consulta = consultas.at(-1);
    verificar(consulta.personas.length === 2 && consulta.duracion_minutos === 30 &&
      consulta.reunion === original.id && !JSON.stringify(consulta).includes("Invitado"), "Consulta por fichas");
    await page.locator('#datos-programa-editor input[type=time]').fill("12:00");
    await avisos.getByText(/coincidencias de horario/).waitFor({state:"hidden"});
    await page.locator('#datos-programa-editor input[type=time]').fill("10:00");
    await avisos.getByText(/2 coincidencias de horario/).waitFor();
    await zoom.fill("ZOOM LOCAL SIN GUARDAR");
    await barra.getByText(/El acceso virtual no se copia/).waitFor();
    verificar(await copias() === 0, "El acceso virtual por sí solo no crea copia");
    const nuevo = original.partes[0].titulo === "Tema recuperado" ? "Otro tema" : "Tema recuperado";
    await tema.fill(nuevo);
    await orador.fill("Invitado local");
    await copia();
    verificar(await copias() === 1, "Una copia por edición");
    verificar(!await page.evaluate(() => /Invitado local|ZOOM LOCAL/.test(JSON.stringify(localStorage))), "No escribir texto plano");
    await recargar();
    await page.goto(origen + "/#entre-semana");
    await page.locator(".programas-proximos article").first().waitFor();
    verificar(!await boton("Recuperar cambios").count(), "Pública no se ofrece en Vida y Ministerio");
    await boton("Nuevo programa").click();
    await campo("Referencia semanal").fill("Copia independiente de Vida y Ministerio");
    await copia();
    await recargar();
    await page.goto(origen + "/#reunion-publica");
    await boton("Recuperar cambios").waitFor();
    verificar(await page.locator(".copia-reunion").count() === 1, "Lista aislada por tipo");
    await recuperar();
    await copia();
    verificar(await tema.inputValue() === nuevo && await orador.inputValue() === "Invitado local", "Restaurar orador y tema");
    verificar(await zoom.inputValue() === original.acceso_virtual, "Recuperar Zoom solo del servidor");
    verificar(!escrituras.length, "Sin guardar al recuperar");
    await avisos.getByText(/2 coincidencias de horario/).click();
    for (const width of [1280,390,320]) {
      await page.setViewportSize({width,height:840});
      await page.evaluate(() => document.fonts.ready);
      await barra.scrollIntoViewIfNeeded();
      verificar(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Desborde horizontal " + width);
      await page.screenshot({path:"output/playwright/publica-recuperada-" + width + ".png"});
    }
    await page.setViewportSize({width:1280,height:840});
    guardar = true;
    const respuesta = page.waitForResponse(r => r.url() === ruta && r.request().method() === "PUT");
    await barra.getByRole("button",{name:"Guardar cambios"}).click();
    const r = await respuesta;
    verificar(r.ok() && (await r.json()).estado === "borrador", "Guardar como borrador");
    await barra.getByText(/guardado correctamente/).waitFor();
    verificar(await copias() === 0 && escrituras.join() === "PUT", "Retiro de la copia guardada");
    const servidor = await (await page.request.get(ruta)).json();
    verificar(servidor.acceso_virtual === original.acceso_virtual, "Zoom intacto");
    await orador.fill("Invitado en conflicto");
    await copia();
    await recargar();
    await page.route(ruta, r => r.fulfill({json:{...servidor,version:"version-distinta"}}),{times:1});
    await recuperar();
    await page.getByText(/Conservamos tu copia/).waitFor();
    verificar(await orador.inputValue() === "Invitado local", "No mezclar con otra versión");
    await page.getByText(/Consultar la copia del/).click();
    await page.locator("aside").getByText(/Invitado en conflicto/).waitFor();
    await volver.click();
    confirmar();
    await boton("Descartar copia").click();
    await boton("Descartar copia").waitFor({state:"hidden"});
    await boton("Nuevo programa").click();
    await tema.fill("Discurso aún sin fecha");
    await boton("Escribir orador invitado").click();
    await orador.fill("Nuevo invitado");
    await zoom.fill("NO COPIAR");
    await copia();
    await recargar();
    await recuperar();
    await copia();
    verificar(await orador.inputValue() === "Nuevo invitado" && !await zoom.inputValue(), "Alta nueva sin Zoom");
    confirmar();
    await volver.click();
    verificar(await copias() === 0, "Descarte de Pública");
    await page.goto(origen + "/#entre-semana");
    await recuperar();
    verificar(await campo("Referencia semanal").inputValue() === "Copia independiente de Vida y Ministerio", "VM sigue disponible");
    verificar(escrituras.join() === "PUT", "Sin guardar ni publicar automáticamente");
    return "Recuperación de Pública, aislamiento de VM, Zoom, invitado, conflictos y horarios en tres anchos";
  } finally {
    await contexto.close();
  }
}
