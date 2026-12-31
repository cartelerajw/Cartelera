// Playwright CLI con la sesión del administrador en el servidor de pruebas de historial.
async base => {
  const origen = "http://127.0.0.1:18764";
  if (new URL(base.url()).origin !== origen) throw Error("Solo se admite el servidor ficticio de historial");
  const contexto = await base.context().browser().newContext({
    storageState: await base.context().storageState(),
    timezoneId: "UTC",
  });
  try {
    const page = await contexto.newPage();
    page.setDefaultTimeout(7000);
    const probar = (ok, paso) => { if (!ok) throw Error(paso); };
    const sesion = await (await page.request.get(origen + "/api/sesion/")).json();
    probar(sesion.usuario?.nombre === "prueba_accesos", "Falta la sesión del administrador ficticio");

    const consultas = [];
    let escrituras = 0;
    let simularFallo = false;
    await page.route("**/api/**", route => {
      const peticion = route.request();
      if (peticion.method() !== "GET") {
        escrituras++;
        return route.abort();
      }
      const url = new URL(peticion.url());
      if (url.pathname === "/api/historial-cambios/") {
        consultas.push(url.searchParams);
        if (simularFallo) {
          simularFallo = false;
          return route.fulfill({ status: 503, body: "" });
        }
      }
      return route.continue();
    });

    await page.goto(origen + "/panel/");
    await page.getByRole("link", { name: "Historial de cambios", exact: true }).click();
    const historial = page.locator(".historial-cambios");
    await historial.getByRole("heading", { name: "Historial de cambios", exact: true }).waitFor();
    const boton = name => historial.getByRole("button", { name, exact: true });
    const campo = name => historial.getByLabel(name, { exact: true });
    const buscar = campo("Usuario o registro");
    const area = historial.getByRole("combobox", { name: "Área", exact: true });
    const accion = historial.getByRole("combobox", { name: "Acción", exact: true });
    const desde = campo("Desde");
    const hasta = campo("Hasta");
    const filas = historial.locator(".historial-lista > li");
    const estado = historial.getByRole("status");
    const pagina = n => estado.filter({ hasText: "Página " + n }).waitFor();
    const limpiar = async () => {
      await boton("Limpiar filtros").click();
      await filas.nth(19).waitFor();
      await pagina(1);
      for (const filtro of [buscar, area, accion, desde, hasta]) {
        probar(await filtro.inputValue() === "", "Limpiar debe restablecer todos los filtros");
      }
    };

    await pagina(1);
    const total = parseInt(await estado.innerText(), 10);
    probar(total >= 25 && await filas.count() === 20, "Primeros 20 registros");
    probar(await boton("Anterior").isDisabled(), "Primera página sin retroceso");
    await boton("Siguiente").click();
    await pagina(2);
    probar(await filas.count() === total - 20 && await boton("Siguiente").isDisabled(), "Última página");
    await boton("Anterior").click();
    await pagina(1);
    probar(await filas.count() === 20, "Regreso a la primera página");

    await buscar.fill("sin-coincidencias-historial-00000");
    await boton("Buscar").click();
    await estado.filter({ hasText: "No se encontraron cambios" }).waitFor();
    probar(!await filas.count(), "Búsqueda vacía sin resultados anteriores");
    await limpiar();

    await buscar.fill("Preparar reuniones");
    await area.selectOption("accesos");
    await accion.selectOption("cambio");
    simularFallo = true;
    await boton("Buscar").click();
    await historial.getByRole("alert").waitFor();
    await boton("Reintentar").click();
    const rol = filas.filter({ hasText: "Preparar reuniones" }).filter({ hasText: "Concedió" }).first();
    await rol.locator("summary").click();
    await rol.locator("details[open] li").filter({ hasText: "Concedió" }).first().waitFor();
    const reintento = consultas.at(-1);
    probar(reintento.get("buscar") === "Preparar reuniones" && reintento.get("area") === "accesos" &&
      reintento.get("accion") === "cambio" && String(reintento) === String(consultas.at(-2)),
      "El reintento conserva la búsqueda y los filtros del rol");

    for (const width of [1280, 390, 320]) {
      await page.setViewportSize({ width, height: 850 });
      await page.evaluate(() => document.fonts.ready.then(() => window.scrollTo(0, 0)));
      probar(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
        "Desborde horizontal a " + width + " px");
      await page.screenshot({ path: "output/playwright/historial-" + width + ".png", fullPage: true });
    }

    await limpiar();
    const previas = consultas.length;
    await desde.fill("2026-12-31");
    await hasta.fill("2026-12-30");
    await historial.getByRole("alert").filter({ hasText: "fecha final" }).waitFor();
    probar(await boton("Buscar").isDisabled() && consultas.length === previas, "Fechas invertidas sin consulta");
    await desde.fill("2026-12-30");
    await buscar.fill("#88123");
    await area.selectOption("reuniones");
    await boton("Buscar").click();
    await estado.filter({ hasText: "1 cambio · Página 1" }).waitFor();
    probar(await filas.count() === 1, "Una reasignación en el intervalo elegido");
    const resultado = await filas.innerText();
    probar(resultado.includes("Reasignó") && resultado.includes("Reunión #88123"), "Búsqueda por reunión");
    const hora = await filas.locator("time").innerText();
    probar(hora.includes("30/12/2026") && hora.includes("23:30"), "Hora de la congregación en un navegador UTC");
    const ultima = consultas.at(-1);
    probar(ultima.get("buscar") === "#88123" && ultima.get("area") === "reuniones" &&
      ultima.get("desde") === "2026-12-30" && ultima.get("hasta") === "2026-12-30", "Filtros de la reunión");
    await limpiar();
    probar(!escrituras, "El historial solo debe consultar información");
    return "Historial verificado con " + total + " cambios, dos páginas, filtros, detalles, reintento y hora local en tres anchos";
  } finally {
    await contexto.close();
  }
}
