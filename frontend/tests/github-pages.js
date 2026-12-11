// Playwright CLI. Abrir primero la compilación ficticia en /Cartelera/.
async base => {
  const origen = new URL(base.url());
  if (!["127.0.0.1", "localhost", "[::1]"].includes(origen.hostname) ||
      origen.protocol !== "http:" || origen.pathname !== "/Cartelera/") {
    throw Error("Solo la vista previa local de GitHub Pages bajo /Cartelera/.");
  }
  origen.hash = "";
  origen.search = "";

  const contexto = await base.context().browser().newContext({
    viewport: { width: 1280, height: 900 },
    serviceWorkers: "block",
  });
  const pagina = await contexto.newPage();
  const solicitudesInesperadas = [];
  const fallos = [];
  const resultados = [];
  const inicio = () => pagina.getByRole("link", { name: "Cartelera Digital, inicio" });
  const confirmar = (caso, condicion) => {
    if (!condicion) throw Error(caso);
    resultados.push(caso);
  };
  const comprobarControles = async () => {
    if (await pagina.locator(
      'a[href^="/cuenta/"], a[href^="/admin/"], a[href^="/panel/"], a[href="#mi-ficha"], .edicion-en-pagina',
    ).count()) throw Error("Apareció un control de sesión, edición o administración.");
    if (await pagina.getByRole("button", { name: /^Editar( |$)/ }).count())
      throw Error("Apareció un botón de edición.");
  };
  await contexto.route("**/*", async ruta => {
    const solicitud = ruta.request();
    const url = new URL(solicitud.url());
    if (url.origin !== origen.origin || !url.pathname.startsWith(origen.pathname) ||
        /\/(?:api|cuenta|admin|panel)\//.test(url.pathname) || solicitud.method() !== "GET") {
      solicitudesInesperadas.push(`${solicitud.method()} ${url.origin}${url.pathname}`);
      await ruta.abort();
      return;
    }
    await ruta.continue();
  });
  pagina.on("response", respuesta => {
    if (respuesta.status() >= 400) fallos.push(`HTTP ${respuesta.status()} ${respuesta.url()}`);
  });
  pagina.on("pageerror", error => fallos.push(error.message));
  await pagina.clock.setFixedTime(new Date("2026-12-07T15:00:00Z"));

  const secciones = [
    ["predicacion", ".programa-predicacion", "Punto de encuentro de ejemplo"],
    ["entre-semana", ".programa-entre-semana", "Presentación de ejemplo"],
    ["reunion-publica", ".programa-reunion-publica", "Discurso de ejemplo"],
    ["apoyo", ".programa-apoyo", "Persona de ejemplo"],
    ["limpieza", ".programa-limpieza", "Grupo de ejemplo"],
    ["grupos", ".programa-grupos", "Grupo de ejemplo A"],
    ["precursores", ".programa-precursores", "Persona de ejemplo"],
    ["responsabilidades", ".programa-responsabilidades", "Coordinación de ejemplo"],
    ["territorios", ".leaflet-tooltip.etiqueta-territorio", "DEMO-01"],
  ];

  try {
    await pagina.goto(origen.href);
    await pagina.getByText("Demostración · Datos ficticios", { exact: true }).waitFor();
    await pagina.waitForFunction(() => {
      const foto = document.querySelector(".tarjeta-foto img");
      return foto?.complete && foto.naturalWidth > 0;
    });
    confirmar("La portada sirve imágenes desde el subdirectorio de Pages",
      new URL(pagina.url()).pathname === origen.pathname);
    await comprobarControles();

    for (const [seccion, selector, dato] of secciones) {
      await pagina.locator(`.portada a[href="#${seccion}"]`).click();
      await pagina.locator(selector).filter({ hasText: dato }).first().waitFor();
      await comprobarControles();
      resultados.push(`Escritorio muestra datos ficticios en ${seccion}`);
      await inicio().click();
    }

    await pagina.locator('.portada a[href="#entre-semana"]').click();
    const reuniones = pagina.locator(".programa-entre-semana");
    await reuniones.nth(1).waitFor();
    await pagina.getByRole("button", { name: "Siguiente reunión", exact: true }).click();
    await pagina.waitForFunction(() => document.querySelectorAll(".programa-entre-semana").length === 1);
    confirmar("Siguiente reunión filtra al siguiente programa",
      (await reuniones.first().innerText()).includes("Presentación de ejemplo"));

    await inicio().click();
    await pagina.locator('.portada a[href="#predicacion"]').click();
    confirmar("Predicación conserva la impresión del navegador",
      await pagina.getByRole("button", { name: "Imprimir", exact: true }).isVisible() &&
      await pagina.getByRole("link", { name: "Descargar PDF", exact: true }).count() === 0);
    const salida = pagina.locator(".programa-predicacion")
      .filter({ hasText: "Punto de encuentro de ejemplo" }).first();
    await salida.getByRole("link", { name: "DEMO-01", exact: true }).click();
    const ficha = pagina.getByRole("complementary", { name: "Territorio DEMO-01" });
    await ficha.getByText("Manzanas: A, B", { exact: true }).waitFor();
    await pagina.locator(".punto-manzana").first().waitFor();
    confirmar("Enlace desde una salida selecciona el territorio y dibuja las manzanas",
      new URL(pagina.url()).hash === "#territorios?territorio=DEMO-01" &&
      await pagina.locator(".punto-manzana").count() === 2);
    await pagina.reload();
    await ficha.getByText("Manzanas: A, B", { exact: true }).waitFor();
    confirmar("El mapa conserva el territorio al recargar y no pide teselas externas",
      await pagina.getByRole("checkbox", { name: "Mostrar calles" }).count() === 0);

    for (const privada of ["panel", "sistema", "conductores", "mi-ficha", "exhibidores"]) {
      await pagina.goto(new URL(`#${privada}`, origen).href);
      await pagina.getByRole("heading", { name: "Página no disponible" }).waitFor();
    }
    resultados.push("Los enlaces directos a las secciones restringidas quedan fuera de la demostración");

    await pagina.setViewportSize({ width: 390, height: 844 });
    await pagina.goto(origen.href);
    for (const [seccion, selector, dato] of secciones) {
      await pagina.locator(`.portada a[href="#${seccion}"]`).click();
      await pagina.locator(selector).filter({ hasText: dato }).first().waitFor();
      confirmar(`Móvil muestra ${seccion} sin desbordamiento horizontal`,
        await pagina.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      await inicio().click();
    }

    if (solicitudesInesperadas.length) throw Error(solicitudesInesperadas.join(", "));
    if (fallos.length) throw Error(fallos.join(", "));
    resultados.push("La demostración carga sin solicitudes a la API ni a servicios externos");
    return { casos: resultados };
  } catch (error) {
    throw Error(`${error.message}. Última comprobación: ${resultados.at(-1) ?? "arranque"}`);
  } finally {
    await contexto.close();
  }
}
