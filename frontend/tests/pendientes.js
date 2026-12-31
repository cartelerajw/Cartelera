// Playwright CLI sobre la base local descartable de pendientes. No sigue enlaces de contacto.
async base => {
  const origen = "http://127.0.0.1:18778";
  const comprobar = (ok, motivo) => { if (!ok) throw Error(motivo); };
  comprobar(new URL(base.url()).origin === origen, "Solo prueba local");
  const contexto = await base.context().browser().newContext({ storageState: await base.context().storageState() });
  try {
    const page = await contexto.newPage();
    page.setDefaultTimeout(5000);
    const sesion = await (await page.request.get(origen + "/api/sesion/")).json();
    comprobar(sesion.usuario?.nombre === "pendientes_local", "Falta sesión ficticia");
    const bloqueos = [];
    let simularFallo = false;
    await contexto.route("**/*", route => {
      const request = route.request();
      if (!request.url().startsWith(origen + "/") || (request.method() !== "GET" &&
        !/\/api\/editores\/(?:predicacion\/\d+\/avisos|reuniones\/coincidencias|exhibidores\/\d+)\/$/.test(request.url()))) {
        bloqueos.push(request.method());
        return route.abort();
      }
      if (simularFallo && request.url().includes("/api/panel/pendientes/")) {
        simularFallo = false;
        return route.fulfill({status:503, json:{}});
      }
      return route.continue();
    });
    const b = name => page.getByRole("button", { name, exact:true });
    const resumen = page.locator(".pendientes-panel");
    const categoria = texto => resumen.locator(".pendientes-categoria").filter({hasText:texto});
    const filtro = page.getByLabel("Filtrar pendientes por área");
    const area = label => filtro.selectOption({label});
    const lista = resumen.locator(".pendientes-fila");
    const cargado = () => page.locator('.pendientes-panel[aria-busy="false"]').waitFor();
    const contar = async esperados => {
      // Comprobar los cuatro contadores de este escenario por nombre, independientemente del orden.
      const nombres = ["Borradores", "Puestos sin cubrir", "Avisos pendientes", "Contactos por revisar"];
      await page.waitForFunction(({nombres, esperados}) => {
        const botones = [...document.querySelectorAll(".pendientes-categoria")];
        return nombres.map(nombre => botones.find(n => n.textContent.includes(nombre))
          ?.querySelector("strong")?.textContent).join() === esperados;
      }, {nombres, esperados});
      await cargado();
      const actual = await Promise.all(nombres.map(nombre => categoria(nombre).locator("strong").textContent()));
      comprobar(actual.join() === esperados, "Totales " + actual.join() + " en vez de " + esperados);
    };
    await page.goto(origen + "/panel/");
    await contar("10,10,10,8");
    await b("Ver todos").click();
    comprobar(await lista.count() === 6, "Primeros seis programas");
    await resumen.getByText("Ver más (10)").click();
    comprobar(await lista.count() === 12, "Mostrar más");
    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({width,height:850});
      await page.evaluate(() => document.fonts.ready);
      comprobar(await resumen.evaluate(r => [r, ...r.querySelectorAll("article,button")].every(n => n.scrollWidth <= n.clientWidth + 1)), "Desborde " + width);
      await page.screenshot({path:"output/playwright/pendientes-" + width + ".png"});
    }
    await page.setViewportSize({width:1280,height:860});
    await categoria("Puestos sin cubrir").click();
    for (const nombre of ["Vida y Ministerio","Reunión Pública","Reunión especial","Predicación","Exhibidores"]) {
      await area(nombre);
      await lista.first().getByRole("button",{name:"Completar"}).click();
      const editor = page.locator("#editor-pendiente");
      await editor.waitFor();
      if (nombre === "Exhibidores") {
        await editor.locator('input[type=date]').first().waitFor();
        await b("← Volver a pendientes").click();
      } else {
        await editor.locator('input[type=date]').first().waitFor();
        if (nombre === "Predicación") await editor.locator('tr:focus input[value="Plaza del mercado"]').waitFor();
        await b("← Volver al panel").click();
      }
      await cargado();
      comprobar(await filtro.inputValue() === nombre, "Filtro al volver de " + nombre);
    }
    await categoria("Borradores").click();
    for (const nombre of ["Anuncios","Agasajo","Limpieza"]) {
      await area(nombre);
      await lista.first().getByRole("button",{name:"Abrir borrador"}).click();
      await page.locator('#editor-pendiente input[type=date]').first().waitFor();
      await b("← Volver a pendientes").click();
      await cargado();
    }
    await categoria("Avisos pendientes").click();
    await area("Exhibidores");
    await lista.first().getByRole("button",{name:"Revisar avisos"}).click();
    await b("Aviso de lluvia").waitFor();
    comprobar(await b("Aviso de lluvia").getAttribute("aria-pressed") === "true", "Solo falta avisar lluvia");
    const marca = page.getByRole("checkbox", {name:"Ya avisé"});
    for (const estado of [true, false]) {
      const guardado = page.waitForResponse(r => r.request().method() === "PUT" && r.url().includes("/api/editores/exhibidores/"));
      await marca.click();
      comprobar((await guardado).ok(), "Guardar marca de Exhibidores");
      await page.waitForFunction(estado => document.querySelector("dialog .ex-check input")?.checked === estado, estado);
    }
    await page.keyboard.press("Escape");
    await cargado();
    await area("Predicación");
    const aviso = lista.filter({hasText:"Plaza de la prueba"}).getByRole("button",{name:"Revisar avisos"});
    await aviso.click();
    await b("Ya avisé").click();
    await b("Deshacer marca").waitFor();
    await page.keyboard.press("Escape");
    await contar("10,10,9,8");
    await aviso.click();
    await page.locator(".avisos-personas button").filter({hasText:"Ana Ejemplo"}).click();
    await b("Deshacer marca").click();
    await b("Ya avisé").waitFor();
    await page.keyboard.press("Escape");
    await contar("10,10,10,8");
    await page.getByLabel("Período de pendientes").selectOption("7");
    await contar("8,8,10,8");
    await page.getByLabel("Período de pendientes").selectOption("90");
    await contar("11,10,10,8");
    simularFallo = true;
    await b("Actualizar pendientes").click();
    await resumen.getByRole("alert").waitFor();
    await resumen.getByRole("button",{name:"Reintentar"}).click();
    await contar("11,10,10,8");
    comprobar(!bloqueos.length,"Solicitudes inesperadas " + bloqueos.join());
    return "Ocho áreas, tres anchos, períodos, marcas, avisos de lluvia, filtros y reintento verificados";
  } finally {
    await contexto.close();
  }
}
