// Playwright CLI sobre una base descartable. Sesión editor_guia_temporal con un borrador
// de Vida y Ministerio para el 4/5/2027 que contiene una actividad y acceso virtual.
async base => {
  const origen = "http://127.0.0.1:18762";
  if (new URL(base.url()).origin !== origen) throw Error("Solo entorno local de pruebas");
  const contexto = await base.context().browser().newContext({
    storageState: { cookies: await base.context().cookies(), origins: [] },
  });
  try {
    const page = await contexto.newPage();
    page.setDefaultTimeout(6000);
    const comprobar = (ok, mensaje) => { if (!ok) throw Error(mensaje); };
    const sesion = await (await page.request.get(origen + "/api/sesion/")).json();
    comprobar(sesion.usuario?.nombre === "editor_guia_temporal", "Falta la cuenta ficticia");
    const boton = (zona, name) => zona.getByRole("button", { name, exact: true });
    const barra = page.locator(".barra-editor");
    const lista = page.locator(".recuperacion-reunion");
    const volver = page.locator("#volver-editor-reunion");
    const guardado = () => barra.getByText(/Copia en este dispositivo/).waitFor();
    const copias = () => page.evaluate(() => Object.keys(localStorage).filter(k => k.startsWith("cartelera:vm:")).length);
    const confirmar = () => page.once("dialog", d => d.accept());
    const entrada = page.getByLabel("Referencia semanal", {exact: true});
    const fecha = page.locator('.editor-programa input[type="date"]').first();
    const escrituras = [];
    page.on("request", r => {
      if (["POST", "PUT"].includes(r.method()) && /\/editores\/reuniones\/(\d+\/)?$/.test(r.url()))
        escrituras.push(r.method());
    });
    await page.goto(origen + "/#entre-semana");
    await boton(page, "Nuevo programa").click();
    await fecha.fill("2027-05-25");
    await entrada.fill("Referencia ficticia local");
    await guardado();
    comprobar(await copias() === 1, "Una copia para la misma edición");
    comprobar(!await page.evaluate(() => JSON.stringify(localStorage).includes("Referencia ficticia")), "Texto cifrado");
    confirmar();
    await page.reload();
    await boton(lista, "Recuperar cambios").waitFor();
    for (const width of [1280, 320]) {
      await page.setViewportSize({ width, height: 820 });
      await lista.scrollIntoViewIfNeeded();
      comprobar(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), "Desborde " + width);
      await page.screenshot({ path: "output/playwright/recuperar-" + width + ".png" });
    }
    await boton(lista, "Recuperar cambios").click();
    await guardado();
    comprobar(await entrada.inputValue() === "Referencia ficticia local", "Referencia recuperada");
    comprobar(await fecha.inputValue() === "2027-05-25", "Fecha recuperada");
    comprobar(!escrituras.length, "Recuperar no guarda ni publica");
    confirmar();
    await volver.click();
    comprobar(await copias() === 0, "Descarte confirmado al volver");
    await page.setViewportSize({ width: 1280, height: 820 });
    const api = origen + "/api/editores/reuniones/";
    const catalogo = await (await page.request.get(api + "?tipo=entre_semana")).json();
    const ruta = api + catalogo.borradores.find(b => b.fecha === "2027-05-04").id + "/";
    const actual = await (await page.request.get(ruta)).json();
    const anterior = actual.partes[0].titulo;
    const nuevo = anterior === "Edición de prueba" ? "Otro tema" : "Edición de prueba";
    const tema = page.getByLabel("Tema de actividad 1", {exact: true});
    await boton(page, "Ver borradores").click();
    await page.locator("#registro-panel-reuniones-" + actual.id + " .admin-lapiz").click();
    await tema.waitFor();
    await boton(page, "Más opciones del programa").click();
    await page.locator(".hoja-privado summary").click();
    const privado = page.locator(".hoja-privado textarea");
    comprobar((await privado.inputValue()) === actual.acceso_virtual, "Datos privados de prueba");
    await privado.fill("PRIVADO SIN GUARDAR");
    await barra.getByText(/El acceso virtual no se copia/).waitFor();
    comprobar(await copias() === 0, "No crea copia si solo cambian datos privados");
    await boton(page, "Preparar programa").click();
    await tema.fill(nuevo);
    await guardado();
    await contexto.setOffline(true);
    await boton(barra, "Guardar cambios").click();
    await page.locator(".aviso.error").first().waitFor();
    comprobar(await copias() === 1, "Guardar sin conexión conserva la copia");
    await contexto.setOffline(false);
    confirmar();
    await page.reload();
    await boton(lista, "Recuperar cambios").click();
    await guardado();
    comprobar(await tema.inputValue() === nuevo, "Edición recuperada tras desconexión");
    await boton(page, "Más opciones del programa").click();
    await page.locator(".hoja-privado summary").click();
    comprobar(await privado.inputValue() === actual.acceso_virtual, "Al recuperar conserva el acceso del servidor");
    await boton(page, "Preparar programa").click();
    await page.route(ruta, r => r.fulfill({status: 409, json: { detail: "Conflicto de prueba" }}), {times: 1});
    await boton(barra, "Guardar cambios").click();
    await page.getByText(/Conflicto de prueba/).waitFor();
    comprobar(await copias() === 1, "No elimina la copia al rechazar el guardado");
    await tema.fill(anterior);
    await barra.getByText(/borrador · Guardado/).waitFor();
    comprobar(await copias() === 0, "Se elimina al deshacer la edición recuperada");
    await tema.fill(nuevo);
    await guardado();
    const escritura = page.waitForResponse(r => r.url() === ruta && r.request().method() === "PUT");
    await boton(barra, "Guardar cambios").click();
    const respuesta = await escritura;
    comprobar(respuesta.ok() && (await respuesta.json()).estado === "borrador", "Guarda como borrador");
    await barra.getByText(/Programa guardado correctamente/).waitFor();
    comprobar(await copias() === 0, "Elimina la copia después de guardar");
    comprobar(escrituras.join(",") === "PUT,PUT,PUT", "Solo guardados manuales");
    await tema.fill("Texto local en conflicto");
    await guardado();
    confirmar();
    await page.reload();
    const servidor = await (await page.request.get(ruta)).json();
    await page.route(ruta, r => r.fulfill({json: {...servidor, version: "otra-version"}}), {times: 1});
    await boton(lista, "Recuperar cambios").click();
    await page.getByText(/Conservamos tu copia/).waitFor();
    comprobar(await tema.inputValue() === nuevo, "No pisa la edición del servidor");
    await page.getByText(/Consultar la copia del/).click();
    await lista.getByText("Texto local en conflicto", {exact: true}).waitFor();
    await volver.click();
    confirmar();
    await boton(lista, "Descartar copia").click();
    await lista.waitFor({state: "hidden"});
    comprobar(await copias() === 0, "Descarte de copia desactualizada");
    await boton(page, "Nuevo programa").click();
    await entrada.fill("Prueba de otra cuenta");
    await guardado();
    confirmar();
    await page.reload();
    await boton(lista, "Recuperar cambios").waitFor();
    const sesionAnterior = await contexto.cookies();
    await contexto.clearCookies();
    await page.goto(origen + "/cuenta/ingresar/?next=/");
    await page.getByRole("textbox", {name: "Usuario"}).fill("otro_editor_temporal");
    await page.getByRole("textbox", {name: "Contraseña"}).fill("prueba-local-3100");
    await page.getByRole("button", {name: "Iniciar sesión"}).click();
    await page.waitForURL(origen + "/");
    await page.goto(origen + "/#entre-semana");
    await boton(page, "Nuevo programa").waitFor();
    await page.locator(".programas-proximos article").first().waitFor();
    comprobar(!await lista.count() && await copias() === 1, "Otra cuenta no ve ni borra la copia");
    await contexto.clearCookies();
    await contexto.addCookies(sesionAnterior);
    await page.reload();
    await boton(lista, "Recuperar cambios").click();
    await guardado();
    comprobar(await entrada.inputValue() === "Prueba de otra cuenta", "Sigue disponible para la cuenta original");
    confirmar();
    await page.getByRole("link", {name:"Volver a la cartelera"}).first().click();
    await page.waitForURL(/#inicio/);
    // El navegador cambia el hash antes de que la aplicación confirme la salida.
    await barra.waitFor({state:"detached"});
    comprobar(await copias() === 0, "Descarte al navegar");
    await page.addInitScript(() => {
      Object.defineProperty(window, "localStorage", {get() { throw new Error("Bloqueado"); }});
    });
    await page.goto(origen + "/#entre-semana");
    await page.reload();
    await boton(page, "Nuevo programa").click();
    await entrada.fill("Sin almacenamiento");
    await barra.getByText(/No se pudo guardar la copia/).waitFor();
    comprobar(await boton(barra, "Guardar cambios").isEnabled(), "Puede seguir editando sin almacenamiento");

    return "Recuperación comprobada";
  } finally {
    await contexto.close();
  }
}
