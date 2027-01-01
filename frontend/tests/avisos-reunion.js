// Playwright CLI. Programa ficticio publicado con una parte y un apoyo de Ana,
// otro apoyo de Luz y dos contactos sin canal. Nunca abrir un enlace externo.
async base => {
  const origen = "http://127.0.0.1:18776";
  if (new URL(base.url()).origin !== origen) throw Error("Solo servidor ficticio de avisos");
  const contexto = await base.context().browser().newContext({ storageState: await base.context().storageState() });
  try {
    const page = await contexto.newPage();
    page.setDefaultTimeout(5500);
    const sesion = await (await page.request.get(origen + "/api/sesion/")).json();
    const probar = (ok, paso) => { if (!ok) throw Error(paso); };
    probar(sesion.usuario?.nombre === "avisos_local", "Falta sesión de prueba");
    const externas = [];
    let conflicto = false;
    await contexto.route("**/*", ruta => {
      const r = ruta.request();
      if (!r.url().startsWith(origen + "/")) {
        externas.push(new URL(r.url()).origin);
        return ruta.abort();
      }
      if (r.method() === "GET") return ruta.continue();
      if (!/\/api\/editores\/reuniones\/\d+\/avisos\/$/.test(r.url())) return ruta.abort();
      if (conflicto) {
        conflicto = false;
        return ruta.fulfill({ status:409, json:{detail:"Versión anterior"} });
      }
      return ruta.continue();
    });
    const dialogo = page.getByRole("dialog", {name:"Avisos de asignaciones"});
    const boton = name => dialogo.getByRole("button", { name, exact:true });
    const persona = nombre => dialogo.locator(".avisos-personas button").filter({hasText:nombre});
    const abrir = page.locator(".programas-proximos article").filter({hasText:"Programa con avisos"})
      .getByRole("button", {name:"Revisar avisos"});
    await page.goto(origen + "/#entre-semana");
    await abrir.click();
    await persona("Ana Ejemplo").click();
    const mensaje = await dialogo.locator(".avisos-mensaje").innerText();
    probar(mensaje.includes("Lectura semanal") && mensaje.includes("Audio"), "Agrupación de tareas");
    probar((await dialogo.innerText()).includes("2 por avisar") && (await dialogo.innerText()).includes("2 por revisar"), "Totales");
    probar(!await dialogo.locator("a").count(), "No anticipar el destino");
    for (const width of [1280,390,320]) {
      await page.setViewportSize({ width, height:840 });
      await page.evaluate(() => document.fonts.ready);
      probar(await dialogo.evaluate(el => [el, ...el.querySelectorAll(".avisos-contenido,.avisos-ficha")].every(
        n => n.scrollWidth <= n.clientWidth+1)), "Desborde del diálogo a " + width);
      await page.screenshot({path:"output/playwright/avisos-reunion-" + width + ".png"});
    }
    await dialogo.getByRole("combobox").selectOption({label:"Luz Ejemplo · Pendiente"});
    probar((await dialogo.locator(".avisos-mensaje").innerText()).includes("Video"), "Selector móvil");
    await dialogo.getByRole("combobox").selectOption({label:"Ana Ejemplo · Pendiente"});
    await page.setViewportSize({ width:1280, height:840 });
    await boton("Preparar aviso").click();
    await boton("Abrir WhatsApp").waitFor();
    probar((await dialogo.innerText()).includes("59899123456") && !await dialogo.locator("a").count() &&
      await dialogo.locator(".avisos-mensaje").innerText() === mensaje, "WhatsApp pendiente de revalidación");
    await persona("Luz Ejemplo").click();
    probar(!await boton("Abrir WhatsApp").count() && !(await dialogo.innerText()).includes("59899123456"),
      "No reutilizar el destinatario anterior");
    await boton("Preparar aviso").click();
    await boton("Abrir correo").waitFor();
    probar(!await dialogo.locator("a").count() && (await dialogo.innerText()).includes("luz+avisos@example.org") &&
      (await dialogo.locator(".avisos-mensaje").innerText()).includes("Video"), "Correo individual");
    for (const nombre of ["Persona de la prueba", "Sin teléfono"]) {
      await persona(nombre).click();
      probar(!await boton("Preparar aviso").count() && !await boton("Ya avisé").count(), "Contacto bloqueado");
    }
    await persona("Ana Ejemplo").click();
    conflicto = true;
    await boton("Preparar aviso").click();
    await dialogo.getByRole("alert").filter({hasText:"cambiaron"}).waitFor();
    await boton("Ya avisé").click();
    await boton("Deshacer marca").waitFor();
    await page.keyboard.press("Escape");
    await dialogo.waitFor({state:"hidden"});
    await abrir.click();
    await persona("Ana Ejemplo").click();
    await boton("Deshacer marca").click();
    await boton("Ya avisé").waitFor();
    await boton("Cerrar").click();
    await page.goto(origen + "/#reunion-publica");
    await abrir.click();
    await persona("Luz Ejemplo").waitFor();
    await boton("Cerrar").click();
    probar(!externas.length, "No debe haber solicitudes externas");
    return "Avisos de reuniones, canales, destinatarios, marcas, conflicto y tres anchos verificados sin envíos";
  } finally {
    await contexto.close();
  }
}
