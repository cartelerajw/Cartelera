// Playwright CLI. Semana ficticia de dos borradores del 10/05/2027.
// El primero tiene un apoyo y un turno coincidentes. Solo se permite guardar un borrador.
async base => {
  const origen = "http://127.0.0.1:18762";
  if (new URL(base.url()).origin !== origen) throw Error("Solo servidor local de pruebas");
  const contexto = await base.context().browser().newContext({
    storageState: { cookies: await base.context().cookies(), origins: [] },
  });
  try {
    const page = await contexto.newPage();
    page.setDefaultTimeout(7000);
    const verificar = (ok, paso) => { if (!ok) throw Error(paso); };
    const sesion = await (await page.request.get(origen + "/api/sesion/")).json();
    verificar(sesion.usuario?.nombre === "editor_guia_temporal", "Falta la cuenta ficticia");
    const api = origen + "/api/editores/predicacion/";
    const ruta = api + "?desde=2027-05-10&hasta=2027-05-16";
    const original = await (await page.request.get(ruta)).json();
    verificar(original.filas.length === 2 && original.filas.every(f => f.estado === "borrador"), "Semana de prueba");
    const cambios = [], horarios = [], errores = [];
    let guardar = false;
    page.on("pageerror", e => errores.push(e.message));
    await contexto.route("**/*", r => {
      const p = r.request();
      if (!p.url().startsWith(origen + "/")) return r.abort();
      if (p.method() === "GET") return r.continue();
      if (p.url() === api + "coincidencias/") {
        horarios.push(p.postDataJSON());
        return r.continue();
      }
      const accion = p.url() === api && p.postDataJSON().accion;
      cambios.push(accion);
      return guardar && accion === "guardar_salida" ? r.continue() : r.abort();
    });
    const boton = name => page.getByRole("button", { name, exact: true });
    const fila = i => page.locator("#salida-editor-" + i);
    const hora = i => fila(i).locator("[data-hora-salida]");
    const nota = i => fila(i).getByLabel("Notas públicas");
    const barra = page.locator(".barra-editor");
    const confirmar = () => page.once("dialog", d => d.accept());
    const opciones = () => boton("Más opciones de la semana").click();
    const copia = () => barra.getByText(/Copia en este dispositivo/).waitFor();
    const copias = () => page.evaluate(() =>
      Object.keys(localStorage).filter(k => k.startsWith("cartelera:predicacion:")).length);
    const recargar = async () => {
      confirmar();
      await page.reload();
      await boton("Recuperar cambios").waitFor();
    };
    const abrir = async () => {
      await boton("Recuperar cambios").click();
      await copia();
      await opciones();
    };
    await page.goto(origen + "/#predicacion");
    await boton("Editar semana").click();
    await page.getByLabel("Semana (elige un día)").fill("2027-05-10");
    await fila(0).getByText(/Coincide con Reunión/).waitFor();
    await fila(0).getByText(/Coincide con Exhibidores/).waitFor();
    await hora(1).selectOption("10:00");
    await page.getByText("2 salidas con coincidencias de horario").click();
    await fila(1).getByText(/otra salida de Predicación/).waitFor();
    await page.locator(".coincidencias-reunion").getByRole("button").last().click();
    await page.locator("#salida-editor-1:focus").waitFor();
    await hora(1).selectOption("11:30");
    await fila(1).getByText(/otra salida de Predicación/).waitFor({state:"hidden"});
    await opciones();
    await fila(0).getByText("Información restringida").click();
    const privada = fila(0).getByLabel("Notas privadas");
    await privada.fill("Nota secreta de prueba");
    await barra.getByText(/información restringida no se copia/).waitFor();
    verificar(!await copias(), "Una nota privada sola no crea una copia");
    const texto = original.filas[0].notas === "Nueva nota" ? "Otra nota" : "Nueva nota";
    await nota(0).fill(texto);
    await nota(1).fill("Falta guardar esta salida");
    await copia();
    verificar(await copias() === 1, "Copia única para las dos filas");
    verificar(!await page.evaluate(() => /Nota secreta|Falta guardar/.test(JSON.stringify(localStorage))), "Sin texto plano");
    await recargar();
    await page.route(origen + "/api/permisos/", r => r.fulfill({json:{}}), {times:1});
    await boton("Recuperar cambios").click();
    await page.getByText(/sesión o tus permisos cambiaron/).waitFor();
    await abrir();
    verificar(await privada.inputValue() === original.filas[0].notas_privadas, "Información restringida del servidor");
    verificar(!await barra.getByText(/información restringida no se copia/).count(), "Sin advertencia cuando no hay cambios privados");
    verificar(await nota(0).inputValue() === texto && await nota(1).inputValue() === "Falta guardar esta salida", "Dos filas recuperadas");
    verificar(!cambios.length, "Recuperar no guarda");
    await fila(0).getByText(/Coincide con Reunión/).waitFor();
    await page.locator(".modo-preparacion").getByText("Preparar semana").click();
    for (const width of [1280,390,320]) {
      await page.setViewportSize({width,height:840});
      await page.evaluate(() => document.fonts.ready);
      await barra.scrollIntoViewIfNeeded();
      verificar(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Desborde " + width);
      await page.locator(".coincidencias-reunion").evaluate(el => el.scrollIntoView({block:"center"}));
      await page.screenshot({path:"output/playwright/salidas-recuperadas-" + width + ".png"});
    }
    await page.setViewportSize({width:1280,height:840});
    guardar = true;
    const respuesta = page.waitForResponse(r => r.url() === api && r.request().method() === "POST");
    await boton("Guardar salida 1").click();
    const r = await respuesta;
    verificar(r.ok(), "El guardado individual falló " + await r.text());
    guardar = false;
    await page.getByText("Salida guardada como borrador.").waitFor();
    await copia();
    await recargar();
    await abrir();
    const servidor = await (await page.request.get(ruta)).json();
    verificar(servidor.filas[0].notas === texto && servidor.filas[0].estado === "borrador" &&
      servidor.filas[1].notas === original.filas[1].notas, "Se guardó una sola salida");
    verificar(await nota(1).inputValue() === "Falta guardar esta salida", "La copia preserva la salida pendiente");
    await recargar();
    await page.route(ruta, r => r.fulfill({json:{...servidor,version:"otra-version"}}), {times:1});
    await boton("Recuperar cambios").click();
    await page.getByText(/La semana cambió/).waitFor();
    await page.getByText(/Consultar la copia del/).click();
    await page.locator("aside").getByText("Falta guardar esta salida").waitFor();
    await opciones();
    verificar(await nota(1).inputValue() === servidor.filas[1].notas, "No se aplicó la versión anterior");
    await boton("Volver al programa de predicación").click();
    confirmar();
    await boton("Descartar copia").click();
    await boton("Descartar copia").waitFor({state:"hidden"});
    verificar(!await copias(), "Copia antigua descartada");
    await boton("Editar semana").click();
    await page.getByLabel("Semana (elige un día)").fill("2027-05-10");
    await barra.getByText(/2027-05-10/).waitFor();
    await boton("Agregar salida").click();
    await fila(2).locator("[data-hora-salida]:focus").waitFor();
    await copia();
    await recargar();
    await abrir();
    verificar(!await hora(2).inputValue(), "Alta incompleta");
    // Simular la respuesta de una cancelación sin publicar ni cancelar ninguna salida.
    await page.route(api, r => {
      const { accion, objetivos } = r.request().postDataJSON();
      if (accion !== "cancelar" || objetivos[0] !== servidor.filas[0].id) return r.abort();
      return r.fulfill({json:{ ...servidor, version:"cancelada", filas:servidor.filas.map((f, i) =>
        i === 0 ? {...f,estado:"cancelado"} : f) }});
    }, {times:1});
    await nota(1).fill("Otra fila pendiente");
    confirmar();
    await fila(0).getByText("Cancelar salida").click();
    await page.getByText("Salida cancelada.", {exact:true}).waitFor();
    await copia();
    verificar(await nota(1).inputValue() === "Otra fila pendiente" && !await hora(2).inputValue(),
      "Se conservan las otras salidas al cancelar una");
    confirmar();
    await boton("Semana siguiente").click();
    await barra.getByText(/2027-05-17/).waitFor();
    verificar(!await copias(), "Descarte al cambiar de semana");
    await page.evaluate(() => {
      const escribir = Storage.prototype.setItem;
      Storage.prototype.setItem = function(k, v) {
        if (k.startsWith("cartelera:predicacion:")) throw Error("Almacenamiento bloqueado");
        escribir.call(this, k, v);
      };
    });
    await boton("Agregar salida").click();
    await barra.getByRole("alert").filter({hasText:/No se pudo guardar la copia/}).waitFor();
    confirmar();
    await boton("Volver al programa de predicación").click();
    verificar(horarios.length && horarios.every(c => c.filas.every(f =>
      Object.keys(f).sort().join() === "auxiliar,conductor,fecha,hora,id")), "Solo datos mínimos para cruces");
    verificar(cambios.join() === "guardar_salida" && !errores.length, "Sin escrituras adicionales ni errores de JS " + errores);
    return "Predicación OK. Dos responsables, cruces entre filas, copia, permisos, guardado parcial, versión anterior, alta y descarte.";
  } finally {
    await contexto.close();
  }
}
