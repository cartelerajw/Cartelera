// Playwright CLI. Base descartable con dos cuentas. Primero ejecutar como persona_ficticia
// y después como responsable_ficticio. No se modifican los programas ni se envían avisos.
async base => {
  const origen = "http://127.0.0.1:18769";
  if (new URL(base.url()).origin !== origen) throw Error("Solo prueba local de participación");
  const contexto = await base.context().browser().newContext({
    storageState: {cookies:await base.context().cookies(), origins:[]},
  });
  try {
    const pagina = await contexto.newPage();
    contexto.setDefaultTimeout(8000);
    const verificar = (ok, mensaje) => { if (!ok) throw Error(mensaje); };
    const cuenta = (await (await pagina.request.get(origen + "/api/sesion/")).json()).usuario?.nombre;
    const personal = cuenta === "persona_ficticia";
    verificar(personal || cuenta === "responsable_ficticio", "Falta sesión de prueba");
    const errores = [], respuestas = [], denegadas = [];
    contexto.on("page", p => p.on("pageerror", e => errores.push(e.message)));
    pagina.on("pageerror", e => errores.push(e.message));
    await contexto.route("**/*", r => {
      const p = r.request();
      if (p.url().startsWith(origen + "/")) {
        if (p.method() === "GET") return r.continue();
        if (personal && p.method() === "POST" && p.url() === origen + "/api/mi-ficha/participacion/") {
          respuestas.push(p.postDataJSON());
          return r.continue();
        }
      }
      denegadas.push(p.url());
      return r.abort();
    });
    const boton = (zona, name) => zona.getByRole("button", { name, exact:true });
    const capturar = async (zona, nombre) => {
      for (const width of [1280, 390, 320]) {
        await pagina.setViewportSize({width, height:840});
        await pagina.evaluate(() => document.fonts.ready);
        await zona.evaluate(el => el.scrollIntoView({block:"center"}));
        verificar(await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Ancho " + width);
        verificar(await zona.evaluate(el => el.scrollWidth <= el.clientWidth + 1), "Desborde en " + nombre + width);
        await pagina.screenshot({path:"output/playwright/participacion-" + nombre + "-" + width + ".png"});
      }
    };
    if (personal) {
      const bloque = (tipo, p = pagina) => p.locator('.respuesta-participacion[data-tipo="' + tipo + '"]');
      const decidir = async (tipo, confirmar) => {
        const zona = bloque(tipo);
        const etiqueta = confirmar ? "Participación confirmada" : "No podés participar";
        const estado = await zona.getByRole("status").innerText();
        if (estado === etiqueta) return;
        if (estado !== "Pendiente de respuesta") await boton(zona, "Cambiar respuesta").click();
        if (!confirmar) pagina.once("dialog", d => d.accept());
        await boton(zona, confirmar ? "Confirmar participación" : "No puedo participar").click();
        await zona.getByText(etiqueta, {exact:true}).waitFor();
      };
      await pagina.goto(origen + "/#mi-ficha");
      await bloque("exhibidor").waitFor();
      verificar(await pagina.locator(".respuesta-participacion").count() === 4, "Una respuesta por tarea");
      verificar(!await pagina.locator(".ficha-asignaciones li").filter({hasText:"Cancelada de prueba"}).getByRole("button").count(), "Cancelada sin acciones");
      await capturar(pagina.locator(".ficha-asignaciones"), "ficha");
      await decidir("asignacion", true);
      await decidir("apoyo", true);
      const otra = await contexto.newPage();
      await otra.goto(origen + "/#mi-ficha");
      await bloque("apoyo", otra).getByText("Participación confirmada").waitFor();
      await boton(bloque("apoyo"), "Cambiar respuesta").click();
      const antes = respuestas.length;
      pagina.once("dialog", d => d.dismiss());
      await boton(bloque("apoyo"), "No puedo participar").click();
      verificar(respuestas.length === antes, "Cancelar el rechazo no escribe");
      pagina.once("dialog", d => d.accept());
      await boton(bloque("apoyo"), "No puedo participar").click();
      await bloque("apoyo").getByText("No podés participar").waitFor();
      await boton(bloque("apoyo", otra), "Cambiar respuesta").click();
      otra.once("dialog", d => d.accept());
      await boton(bloque("apoyo", otra), "No puedo participar").click();
      await boton(bloque("apoyo", otra), "Actualizar ficha").click();
      await bloque("apoyo", otra).getByText("No podés participar").waitFor();
      await otra.close();
      await decidir("salida", false);
      await decidir("exhibidor", true);
      await pagina.reload();
      await bloque("apoyo").getByText("No podés participar").waitFor();
      await bloque("asignacion").getByText("Participación confirmada").waitFor();
      await bloque("salida").getByText("No podés participar").waitFor();
      await bloque("exhibidor").getByText("Participación confirmada").waitFor();
      await pagina.goto(origen + "/#reunion-publica");
      await pagina.locator(".registro-cartelera").first().waitFor();
      verificar(!await boton(pagina, "Ver respuestas").count(), "Sin acceso al resumen de otros");
      verificar(respuestas.every(r => Object.keys(r).sort().join() === "id,respuesta,tipo,version"), "Sin identidad del cliente");
    } else {
      for (const [seccion, resultado] of [
        ["reunion-publica","rechazado"], ["apoyo","rechazado"], ["predicacion","rechazado"], ["exhibidores","confirmado"],
      ]) {
        await pagina.goto(origen + "/#" + seccion);
        const abrir = boton(pagina, "Ver respuestas").first();
        await abrir.click();
        const modal = pagina.getByRole("dialog", {name:"Respuestas de participación"});
        const grupo = estado => modal.locator(".respuestas-" + estado + " li");
        await grupo(resultado).getByText("Ana de Prueba").waitFor();
        if (seccion === "reunion-publica") {
          verificar((await grupo("rechazado").innerText()).includes("Audio"), "Apoyo rechazado");
          verificar((await grupo("confirmado").innerText()).includes("Lector"), "Parte confirmada");
          verificar((await grupo("pendiente").innerText()).includes("Luz"), "Pendiente");
          verificar((await grupo("sin_cuenta").innerText()).includes("Omar"), "Sin cuenta");
          await capturar(modal, "seguimiento");
        }
        const recarga = pagina.waitForResponse(r => r.url().includes("/api/participaciones/"));
        await boton(modal, "Actualizar").click();
        verificar((await recarga).ok(), "Actualizar " + seccion);
        await boton(modal, "Cerrar").click();
        await modal.waitFor({state:"detached"});
      }
    }
    verificar(!denegadas.length && !errores.length, "Red o JavaScript " + JSON.stringify({denegadas,errores}));
    return personal ? "Mi ficha, respuestas independientes, sustitución, recarga, cambio de opinión y dos pestañas OK"
      : "Seguimiento en reuniones, apoyo, predicación y exhibidores OK";
  } finally {
    await contexto.close();
  }
}
