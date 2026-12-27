// Playwright CLI. Solo frontend local con sesión, territorios y teselas simulados.
async page => {
  const { origin, hostname } = new URL(page.url());
  if (hostname !== "127.0.0.1") throw Error("Solo entorno local");
  const resultados = [];
  const cartelera = { nombre: "Punta Gorda", siglas: "PG", zona: "America/Montevideo",
    entre_semana: "19:30", publica: "10:00", salidas: [] };
  let sesion;
  await page.route("**/api/**", route => {
    const url = new URL(route.request().url());
    if (url.origin !== origin || route.request().method() !== "GET") return route.abort();
    if (url.pathname === "/api/sesion/") return route.fulfill({ json: sesion });
    if (url.pathname === "/api/permisos/") return route.fulfill({ json: {} });
    if (url.pathname !== "/api/territorios/") return route.abort();
    const geometria = { type: "Polygon", coordinates: [[
      [-56.1,-34.9], [-56.08,-34.9], [-56.08,-34.88], [-56.1,-34.88], [-56.1,-34.9],
    ]] };
    return route.fulfill({ json: { resultados: [{ id: 1, codigo: "1", color: "#2D9865", geometria, manzanas: [] }], hay_mas: false } });
  });
  await page.route("https://tile.openstreetmap.org/**", route => route.fulfill({
    contentType: "image/svg+xml",
    body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#e7ecef"/></svg>',
  }));
  const acceso = page.locator(".mapa-accesibilidad summary");
  const cuenta = page.locator(".mapa-cuenta summary");
  const nav = page.locator(".mapa-navegacion");
  const revisar = async () => {
    const cabe = await nav.evaluate(el => {
      const r = el.getBoundingClientRect();
      const marca = document.querySelector("header .marca").getBoundingClientRect();
      const abierto = el.querySelector("details[open] > div")?.getBoundingClientRect();
      return r.right <= innerWidth && marca.right <= r.left && r.height <= 60 &&
        (!abierto || (abierto.left >= 0 && abierto.right <= innerWidth && abierto.bottom <= innerHeight));
    });
    if (!cabe) throw Error("Desborde en cabecera o menú");
  };
  page.setDefaultTimeout(3500);
  for (const [width, rol, tema] of [
    [1440,"admin","oscuro"], [1280,"publico","claro"], [1025,"admin","grande"],
    [768,"miembro","claro"], [390,"admin","oscuro"], [320,"admin","grande"],
    [320,"publico","grande"], [360,"admin","contraste"],
  ]) {
    const admin = rol === "admin", autenticado = rol !== "publico";
    sesion = { cartelera, autenticado, usuario: autenticado ? { nombre: "Prueba", es_personal: admin } : null };
    await page.setViewportSize({ width, height: 760 });
    await page.evaluate(tema => {
      localStorage.setItem("cartelera-tema", tema === "claro" ? "claro" : "oscuro");
      localStorage.setItem("letraGrande", String(tema === "grande"));
      localStorage.setItem("contraste", String(tema === "contraste"));
    }, tema);
    await page.goto(origin + "/?prueba=" + width + "-" + rol + "#territorios");
    await page.locator(".leaflet-overlay-pane path").first().waitFor();
    await revisar();
    if (autenticado && width <= 1024) {
      await cuenta.click();
      await revisar();
    }
    if (await nav.getByText("Administración", { exact: true }).isVisible() !== admin ||
        await nav.getByText("Mi ficha", { exact: true }).isVisible() !== autenticado ||
        await nav.getByText("Cerrar sesión").isVisible() !== autenticado ||
        await nav.getByText("Iniciar sesión").isVisible() !== !autenticado)
      throw Error("Accesos incorrectos " + rol + width);
    await acceso.click();
    await revisar();
    if (await nav.locator("details[open]").count() !== 1) throw Error("Menús superpuestos");
    if (tema === "contraste" && autenticado) {
      const legible = await nav.locator(".preferencias .ayuda").evaluate(el =>
        getComputedStyle(el).color !== getComputedStyle(el.parentElement).backgroundColor);
      if (!legible) throw Error("Nombre de usuario sin contraste");
    }
    const boton = nav.getByRole("button", { name: "Letra grande" });
    await boton.click();
    await revisar();
    await boton.press("Escape");
    if (await boton.isVisible() || !await acceso.evaluate(el => el === document.activeElement))
      throw Error("Escape o foco incorrectos");
    await acceso.click();
    await page.locator(".mapa-calles").click({ position: { x: 60, y: 450 } });
    if (await boton.isVisible()) throw Error("Menú abierto al volver al mapa");
    resultados.push([width, rol, tema]);
  }
  return resultados;
}
