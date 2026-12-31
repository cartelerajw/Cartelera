// Playwright CLI. Sesión local con borradores titulados «Prueba de <tipo>».
async base => {
  const origen = "http://127.0.0.1:18776";
  if (new URL(base.url()).origin !== origen) throw Error("Solo servidor ficticio");
  const contexto = await base.context().browser().newContext({ storageState: await base.context().storageState() });
  try {
    const page = await contexto.newPage();
    page.setDefaultTimeout(6000);
    const sesion = await (await page.request.get(origen + "/api/sesion/")).json();
    if (sesion.usuario?.nombre !== "avisos_local") throw Error("Falta la sesión de prueba");
    const escrituras = [];
    await page.route("**/api/**", ruta => {
      const peticion = ruta.request();
      if (peticion.method() === "GET" || peticion.url().endsWith("/coincidencias/")) return ruta.continue();
      escrituras.push(peticion.url());
      return ruta.abort();
    });
    const tipos = ["entre_semana", "publica", "especial"];
    const editar = tipo => page.getByRole("button", { name: new RegExp("Editar .*Prueba de " + tipo + "$") });
    const lista = () => page.waitForResponse(r => r.url().startsWith(origen + "/api/panel/reuniones/?"));
    for (const [seccion, filtro] of [["apoyo", null], ["reunion-publica", "publica"], ["entre-semana", "entre_semana"]]) {
      await page.goto(origen + "/#" + seccion);
      await page.locator("#ver-borradores-cartelera").click();
      for (const tipo of filtro ? [filtro] : tipos) {
        await editar(tipo).waitFor();
        const catalogo = page.waitForResponse(r => r.url().startsWith(origen + "/api/editores/reuniones/?tipo="));
        const ficha = page.waitForResponse(r => /\/api\/editores\/reuniones\/\d+\/$/.test(r.url()));
        await editar(tipo).click();
        const doc = await (await ficha).json();
        const consulta = await catalogo;
        if (doc.tipo !== tipo || doc.estado !== "borrador" || !consulta.ok() ||
            new URL(consulta.url()).searchParams.get("tipo") !== tipo) {
          throw Error("Catálogo incorrecto al abrir " + tipo + " desde " + seccion);
        }
        await page.locator(".barra-editor").waitFor();
        const regreso = lista();
        await page.getByRole("button", { name: "Volver a borradores", exact: true }).click();
        const params = new URL((await regreso).url()).searchParams;
        if (params.get("estado") !== "borrador" || params.get("tipo") !== filtro) {
          throw Error("Se perdió el listado de origen de " + seccion);
        }
        for (const visible of filtro ? [filtro] : tipos) await editar(visible).waitFor();
      }
    }
    if (escrituras.length) throw Error("Intento de escritura al consultar borradores");
    return "Cinco aperturas y regresos con el catálogo y el listado correctos";
  } finally {
    await contexto.close();
  }
}
