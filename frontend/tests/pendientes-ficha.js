// Playwright CLI, en la base descartable de participaciones con la salida a las 08:00.
// Las cuatro tareas de la persona deben estar sin responder y su ficha en un grupo de prueba.
async base => {
  const origen = "http://127.0.0.1:18769";
  const verificar = (ok, error) => { if (!ok) throw Error(error); };
  verificar(new URL(base.url()).origin === origen, "Solo servidor de prueba");
  const contexto = await base.context().browser().newContext({storageState: await base.context().storageState()});
  try {
    const pagina = await contexto.newPage();
    pagina.setDefaultTimeout(8000);
    const cuenta = (await (await pagina.request.get(origen + "/api/sesion/")).json()).usuario?.nombre;
    const personal = cuenta === "persona_ficticia";
    verificar(personal || cuenta === "responsable_ficticio", "Se requiere una cuenta ficticia");
    const errores = [], envios = [];
    let lecturas = 0, errorDeRed = true, liberar;
    const demorar = new Promise(resolve => { liberar = resolve; });
    pagina.on("pageerror", e => errores.push(e.message));
    await contexto.route("**/*", async ruta => {
      const req = ruta.request();
      const url = new URL(req.url());
      if (url.origin === origen) {
        if (req.method() === "GET") {
          if (url.pathname === "/api/mi-ficha/") lecturas++;
          return ruta.continue();
        }
        if (personal && req.method() === "POST" && url.pathname === "/api/mi-ficha/participacion/") {
          if (errorDeRed) {
            errorDeRed = false;
            return ruta.abort();
          }
          envios.push(req.postDataJSON().tipo);
          if (envios.length === 1) await demorar;
          return ruta.continue();
        }
      }
      errores.push(req.method() + " inesperado");
      return ruta.abort();
    });
    const b = (zona, name) => zona.getByRole("button", {name, exact:true});
    const resumen = pagina.locator(".por-responder");
    const tareas = resumen.locator("li");
    const abrir = b(pagina, "Ver pendientes");
    const volver = b(pagina, "Ver ficha completa");
    if (!personal) {
      await pagina.goto(origen + "/#grupos");
      await b(pagina, "Ver fichas del grupo").click();
      await pagina.getByLabel("Seleccioná un integrante").selectOption({label:"Ana de Prueba"});
      await pagina.locator(".ficha-datos").getByText("Ana de Prueba").waitFor();
      verificar(!await resumen.count() && !await pagina.locator(".respuesta-participacion").count(),
        "La ficha ajena incluye controles personales");
      verificar(!errores.length, errores.join());
      return "Ficha de Grupos sin respuestas ni contador";
    }
    await pagina.goto(origen + "/#mi-ficha");
    await abrir.waitFor();
    const inicio = lecturas;
    await abrir.click();
    const orden = await resumen.locator(".respuesta-participacion").evaluateAll(nodos => nodos.map(n => n.dataset.tipo));
    verificar(orden.join() === "salida,asignacion,apoyo,exhibidor", "Orden de las tareas " + orden);
    verificar(!await pagina.getByText("Reunión cancelada").isVisible(), "Apareció una cancelación");
    verificar(await pagina.locator(".respuesta-participacion").count() === 4, "Controles duplicados");
    for (const width of [1280, 390, 320]) {
      await pagina.setViewportSize({width,height:870});
      await pagina.evaluate(() => document.fonts.ready);
      verificar(await resumen.evaluate(r => [r,...r.querySelectorAll("button,li")].every(n =>
        n.scrollWidth <= n.clientWidth + 1)), "Desborde " + width);
      await resumen.screenshot({path:"output/playwright/por-responder-" + width + ".png"});
    }
    await volver.click();
    await pagina.getByText("Reunión cancelada").waitFor();
    verificar(inicio === lecturas, "Se volvió a descargar la ficha al cambiar de vista");
    await abrir.click();
    await b(tareas.first(), "Confirmar participación").click();
    await b(tareas.first(), "Actualizar ficha").waitFor();
    verificar(await tareas.count() === 4, "El error descontó una tarea");
    await volver.click();
    await b(pagina, "Actualizar ficha").waitFor();
    await abrir.click();
    await b(tareas.first(), "Actualizar ficha").click();
    await b(tareas.first(), "Confirmar participación").click();
    await tareas.first().getByText("Guardando respuesta…").waitFor();
    verificar(await volver.isDisabled(), "Se puede interrumpir el envío");
    liberar();
    await resumen.getByText("3 asignaciones por responder").waitFor();
    verificar(await tareas.first().locator("h3").evaluate(n => n === document.activeElement), "Foco en la siguiente tarea");
    pagina.once("dialog", d => d.dismiss());
    await b(tareas.nth(1), "No puedo participar").click();
    verificar(envios.length === 1 && await tareas.count() === 3, "Se guardó un rechazo cancelado");
    pagina.once("dialog", d => d.accept());
    await b(tareas.nth(1), "No puedo participar").click();
    await resumen.getByText("2 asignaciones por responder").waitFor();
    await volver.click();
    await pagina.locator('[data-tipo="apoyo"]').getByText("No podés participar").waitFor();
    await b(pagina.locator('[data-tipo="asignacion"]'), "Confirmar participación").click();
    await resumen.getByText("1 asignación por responder").waitFor();
    await abrir.click();
    await b(tareas.first(), "Confirmar participación").click();
    await resumen.getByText("Sin respuestas pendientes").waitFor();
    verificar(await volver.evaluate(n => n === document.activeElement), "Foco al completar la lista");
    await volver.click();
    await pagina.getByText("Mis asignaciones").waitFor();
    verificar(await pagina.locator(".ficha-datos h2").evaluate(n => n === document.activeElement),
      "Foco al volver a la ficha completa");
    verificar(!await resumen.count(), "Quedó un resumen vacío");
    await pagina.reload();
    await pagina.locator('[data-tipo="apoyo"]').getByText("No podés participar").waitFor();
    verificar(!await resumen.count() && await pagina.getByText("Participación confirmada").count() === 3,
      "La ficha no conservó las decisiones");
    verificar(envios.join() === "salida,apoyo,asignacion,exhibidor", "Envíos " + envios);
    verificar(!errores.length, errores.join());
    return "Orden, errores, foco, sincronización, confirmaciones y rechazo verificados";
  } finally {
    await contexto.close();
  }
}
