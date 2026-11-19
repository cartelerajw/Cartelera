// Contexto autenticado ficticio. No guarda ni publica; bloquea escrituras.
async (page) => {
  const origen = new URL(page.url()).origin;
  if (origen !== "http://127.0.0.4:18004") throw Error("Solo entorno ficticio");
  const resultados = [];
  let escrituras = 0;
  const ok = (caso, v) => {
    if (!v) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  await page.route("**/tile.openstreetmap.org/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#e7ecef"/></svg>',
    }),
  );
  await page.route("**/api/**", (route) => {
    if (route.request().method() === "GET") return route.continue();
    escrituras++;
    return route.abort();
  });
  await page.goto(`${origen}/?mapa-edicion#territorios`);
  await page.locator(".leaflet-overlay-pane path").first().waitFor();
  await page.locator(".mapa-controles > summary").click();
  const vista = page.getByLabel("Vista del mapa", { exact: true });
  await vista
    .locator('option[value="asignaciones"]')
    .waitFor({ state: "attached" });
  await vista.selectOption("asignaciones");
  await page.locator(".mapa-leyenda").waitFor();
  ok(
    "Vista de asignaciones y leyenda disponibles",
    await page
      .getByRole("button", { name: "Aplicar periodo", exact: true })
      .isVisible(),
  );
  await vista.selectOption("ultimo_trabajo");
  ok(
    "Vista de último trabajo conservada",
    (await vista.inputValue()) === "ultimo_trabajo",
  );
  await vista.selectOption("campania");
  ok("Vista de campañas conservada", (await vista.inputValue()) === "campania");
  await vista.selectOption("territorios");
  const territorios = page.getByLabel("Seleccionar territorio", {
    exact: true,
  });
  await territorios.selectOption({ index: 1 });
  await page.locator(".mapa-controles > summary").click();
  await page
    .getByRole("button", { name: "Editar territorio", exact: true })
    .click();
  const panel = page.getByRole("region", {
    name: "Editar datos territoriales",
    exact: true,
  });
  await panel.locator("#panel-codigo").waitFor();
  ok(
    "Editar abre panel sobre el mapa",
    (await panel.isVisible()) &&
      (await page.locator(".mapa-calles").isVisible()),
  );
  await panel
    .getByRole("button", { name: "Volver a esta sección", exact: true })
    .click();
  ok("Cerrar edición conserva el mapa", (await panel.count()) === 0);
  await page.waitForFunction(() =>
    document.activeElement?.matches(".mapa-controles > summary"),
  );
  await page.locator(".mapa-controles > summary").click();
  for (const nombre of ["Manzanas", "Historial de trabajo", "Campañas"]) {
    await page.getByRole("button", { name: nombre, exact: true }).click();
    await panel
      .getByRole("button", { name: "Volver a esta sección", exact: true })
      .waitFor();
    ok(`${nombre}: gestión accesible desde el mapa`, await panel.isVisible());
    await panel
      .getByRole("button", { name: "Volver a esta sección", exact: true })
      .click();
  }
  ok("Sin escrituras", escrituras === 0);
  return resultados;
};
