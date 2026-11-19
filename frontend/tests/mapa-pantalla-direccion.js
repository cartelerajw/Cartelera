// Solo base ficticia independiente. Teselas simuladas; no carga masiva al proveedor.
async (page) => {
  const origen = new URL(page.url()).origin;
  if (origen !== "http://127.0.0.4:18004") throw Error("Solo entorno ficticio");
  const resultados = [],
    errores = [];
  const ok = (caso, valor) => {
    if (!valor) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  page.on("pageerror", (e) => errores.push(e.message));
  let bloquearCalles = false,
    escrituras = 0,
    referencias = [];
  await page.route("**/tile.openstreetmap.org/**", async (route) => {
    referencias.push((await route.request().allHeaders()).referer);
    return route.fulfill(
      bloquearCalles
        ? {
            status: 403,
            contentType: "text/plain",
            body: "Bloqueado para prueba",
          }
        : {
            status: 200,
            contentType: "image/png",
            body: Buffer.from(
              "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+j31kAAAAASUVORK5CYII=",
              "base64",
            ),
          },
    );
  });
  await page.route("**/api/**", (route) => {
    if (route.request().method() === "GET") return route.continue();
    escrituras++;
    return route.abort();
  });
  for (const ancho of [1280, 390]) {
    await page.setViewportSize({
      width: ancho,
      height: ancho === 390 ? 844 : 900,
    });
    await page.goto(`${origen}/?mapa-pantalla=${ancho}#territorios`);
    await page.locator(".leaflet-overlay-pane path").first().waitFor();
    await page.locator(".leaflet-tile-loaded").first().waitFor();
    const medidas = await page.evaluate(() => {
      const mapa = document
          .querySelector(".mapa-calles")
          .getBoundingClientRect(),
        header = document
          .querySelector("header.cabecera")
          .getBoundingClientRect();
      return {
        altura: mapa.height,
        fondo: mapa.bottom,
        inicio: mapa.top,
        cabecera: header.bottom,
        viewport: innerHeight,
        scroll: document.documentElement.scrollHeight,
        ancho: document.documentElement.scrollWidth,
      };
    });
    ok(
      `${ancho}: mapa ocupa la altura bajo cabecera`,
      medidas.altura > 350 &&
        Math.abs(medidas.fondo - medidas.viewport) < 3 &&
        Math.abs(medidas.inicio - medidas.cabecera) < 3,
    );
    ok(
      `${ancho}: sin scroll de página`,
      medidas.scroll <= medidas.viewport + 2 && medidas.ancho <= ancho,
    );
    ok(
      `${ancho}: sin tarjetas, contador ni pie fuera del mapa`,
      (await page
        .locator(
          "footer,.consulta-mapa > .encabezado-seccion,.consulta-mapa > .lista-programas,.mapa-ficha",
        )
        .count()) === 0,
    );
    const opciones = page.locator(".mapa-controles > summary");
    await opciones.click();
    const territorios = page.getByLabel("Seleccionar territorio", {
      exact: true,
    });
    const codigo = await territorios
      .locator("option")
      .nth(1)
      .getAttribute("value");
    await territorios.selectOption(codigo);
    await page
      .getByRole("complementary", { name: `Territorio ${codigo}` })
      .waitFor();
    ok(
      `${ancho}: seleccionar abre ficha superpuesta`,
      await page.locator(".mapa-ficha").isVisible(),
    );
    await opciones.click();
    await page
      .getByRole("button", { name: "Cerrar ficha", exact: true })
      .click();
    ok(
      `${ancho}: cerrar vuelve al mapa sin tarjetas`,
      (await page.locator(".mapa-ficha").count()) === 0,
    );
    await page.waitForFunction(() =>
      document.activeElement?.matches(".mapa-controles > summary"),
    );
    ok(
      `${ancho}: imágenes envían solo el origen`,
      (await page
        .locator(".leaflet-tile")
        .first()
        .getAttribute("referrerpolicy")) === "origin",
    );
  }
  bloquearCalles = true;
  await page.getByLabel("Mostrar calles", { exact: true }).uncheck();
  await page.locator(".leaflet-tile").first().waitFor({ state: "detached" });
  await page.getByLabel("Mostrar calles", { exact: true }).check();
  // Disparar el error de imagen también si el navegador reutiliza una tesela ya decodificada.
  await page
    .locator(".leaflet-tile")
    .first()
    .evaluate((img) => img.dispatchEvent(new Event("error")));
  await page
    .getByRole("button", { name: "Reintentar calles", exact: true })
    .waitFor();
  ok(
    "Fallo del proveedor retira las teselas y conserva polígonos",
    (await page.locator(".leaflet-tile").count()) === 0 &&
      (await page.locator(".leaflet-overlay-pane path").count()) > 0,
  );
  bloquearCalles = false;
  await page
    .getByRole("button", { name: "Reintentar calles", exact: true })
    .click();
  await page.locator(".leaflet-tile-loaded").first().waitFor();
  ok(
    "Se puede reintentar calles explícitamente",
    (await page
      .getByRole("button", { name: "Reintentar calles", exact: true })
      .count()) === 0,
  );
  ok(
    "Referer limitado al origen local",
    referencias.length > 0 && referencias.every((r) => r === `${origen}/`),
  );
  await page.goto(`${origen}/?direccion-publica#predicacion`);
  const datos = await page.evaluate(
    async () =>
      (
        await (
          await fetch("/api/salidas/?desde=2026-11-01&hasta=2026-11-30")
        ).json()
      ).resultados,
  );
  const salida = datos.find((s) => s.modalidad === "presencial" && s.direccion);
  if (!salida) throw Error("Falta salida ficticia presencial con dirección");
  await page.locator("summary").filter({ hasText: "Más fechas" }).click();
  await page.getByLabel("Desde", { exact: true }).fill("2026-11-01");
  await page.getByLabel("Hasta", { exact: true }).fill("2026-11-30");
  await page.getByRole("button", { name: "Consultar", exact: true }).click();
  await page
    .locator(".direccion-encuentro")
    .filter({ hasText: salida.direccion })
    .first()
    .waitFor();
  ok(
    "Dirección visible sin abrir información privada",
    await page
      .locator(".direccion-encuentro")
      .filter({ hasText: salida.direccion })
      .isVisible(),
  );
  ok("Sin escrituras", escrituras === 0);
  ok("Sin excepciones JavaScript", errores.length === 0);
  return resultados;
};
