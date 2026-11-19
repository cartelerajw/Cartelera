// Ensayo sin escrituras: fallos de GET simulados una sola vez en cada pantalla.
async (page) => {
  const origen = new URL(page.url()).origin;
  if (origen !== "http://127.0.0.4:18004") throw Error("Solo entorno ficticio");
  const resultados = [];
  let fallos = 0,
    escrituras = 0;
  let objetivo = "";
  await page.route("**/api/**", (route) => {
    if (route.request().method() !== "GET") {
      escrituras++;
      return route.abort();
    }
    const url = new URL(route.request().url());
    if (objetivo && (url.pathname + url.search).startsWith(objetivo)) {
      objetivo = "";
      fallos++;
      return route.abort("failed");
    }
    return route.continue();
  });
  const ok = (caso, valor) => {
    if (!valor) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  objetivo = "/api/panel/";
  await page.goto(`${origen}/panel/?ensayo-carga`);
  await page
    .getByRole("button", { name: "Reintentar carga", exact: true })
    .waitFor();
  ok(
    "Panel informa fallo de conexión en español",
    (await page.getByRole("alert").innerText()).includes("No se pudo conectar"),
  );
  await page
    .getByRole("button", { name: "Reintentar carga", exact: true })
    .click();
  await page.getByRole("button", { name: "Grupos", exact: true }).waitFor();
  ok(
    "Panel recupera tareas sin recargar",
    (await page.getByRole("alert").count()) === 0,
  );
  for (const seccion of ["entre-semana", "reunion-publica", "predicacion"]) {
    await page.goto(`${origen}/?ensayo-carga=${seccion}#${seccion}`);
    objetivo =
      seccion === "predicacion"
        ? "/api/editores/predicacion/"
        : "/api/editores/reuniones/";
    await page
      .getByRole("button", {
        name:
          seccion === "predicacion"
            ? "Editar semana y borradores"
            : "Ver borradores y programas",
        exact: true,
      })
      .click();
    const reintentar = page.getByRole("button", {
      name: "Reintentar carga",
      exact: true,
    });
    await reintentar.waitFor();
    ok(
      `${seccion}: error recuperable visible`,
      (await page.getByRole("alert").innerText()).includes(
        "No se pudo conectar",
      ),
    );
    await reintentar.click();
    if (seccion === "predicacion")
      await page.locator("#agregar-salida-editor").waitFor();
    else
      await page.locator(".editor-programa article.programa").first().waitFor();
    ok(
      `${seccion}: carga restaurada sin cambiar de sección`,
      (await page.getByRole("alert").count()) === 0,
    );
  }
  for (const seccion of ["entre-semana", "reunion-publica"]) {
    await page.goto(`${origen}/?ensayo-carga=directo-${seccion}#${seccion}`);
    await page.locator("summary").filter({ hasText: "Más fechas" }).click();
    await page.getByLabel("Desde", { exact: true }).fill("2026-11-01");
    await page.getByLabel("Hasta", { exact: true }).fill("2026-11-30");
    await page.getByRole("button", { name: "Consultar", exact: true }).click();
    await page.locator(".editar-registro button").first().waitFor();
    // La siguiente petición de editores es el detalle; el catálogo usa otra URL.
    const datos = await page.evaluate(
      async (seccion) =>
        (
          await (
            await fetch(
              `/api/editores/reuniones/?tipo=${seccion === "entre-semana" ? "entre_semana" : "publica"}`,
            )
          ).json()
        ).registros,
      seccion,
    );
    const publicado = datos.find((r) => r.estado === "publicado");
    if (!publicado) throw Error("Falta programa ficticio publicado");
    // Interceptar cualquier detalle numérico, sin afectar el catálogo.
    const patron = /\/api\/editores\/reuniones\/\d+\/$/;
    await page.route(patron, async (route) => {
      fallos++;
      await page.unroute(patron);
      return route.abort("failed");
    });
    await page.locator(".editar-registro button").first().click();
    await page
      .getByRole("button", { name: "Reintentar carga", exact: true })
      .click();
    await page.locator(".barra-editor").waitFor();
    ok(
      `${seccion}: el programa individual se recupera`,
      (await page.getByRole("alert").count()) === 0,
    );
  }
  ok("Se reprodujeron los seis fallos previstos", fallos === 6);
  ok("Ningún guardado ni publicación", escrituras === 0);
  return resultados;
};
