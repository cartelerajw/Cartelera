// Geografías públicas en la base técnica. No modifica datos ni consulta teselas reales.
async (page) => {
  const origen = new URL(page.url()).origin;
  if (origen !== "http://127.0.0.4:18004") throw Error("Solo entorno técnico");
  const resultados = [];
  const ok = (caso, v) => {
    if (!v) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  let escrituras = 0;
  await page.route("**/tile.openstreetmap.org/**", (r) =>
    r.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"><rect width="256" height="256" fill="#e7ecef"/></svg>',
    }),
  );
  await page.route("**/api/**", (r) => {
    if (r.request().method() === "GET") return r.continue();
    escrituras++;
    return r.abort();
  });
  const codigos = [];
  for (let pagina = 1; ; pagina++) {
    const r = await page.request.get(
      `${origen}/api/territorios/?pagina=${pagina}`,
    );
    if (!r.ok()) throw Error("Fallo en API territorial");
    const d = await r.json();
    codigos.push(...d.resultados.map((r) => r.codigo));
    if (!d.hay_mas) break;
  }
  ok(
    "56 códigos públicos únicos, incluido Aislado",
    codigos.length === 56 &&
      new Set(codigos).size === 56 &&
      codigos.includes("Aislado"),
  );
  ok(
    "Los ficticios están apartados del mapa",
    !codigos.some((c) => c.startsWith("UAT-")),
  );
  for (const width of [1280, 390]) {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto(`${origen}/?region=${width}#territorios`);
    await page.waitForFunction(
      () => document.querySelectorAll(".etiqueta-territorio").length === 56,
    );
    ok(
      `${width}: se dibujan 56 polígonos`,
      (await page.locator(".leaflet-overlay-pane path").count()) === 56,
    );
    ok(
      `${width}: los códigos se muestran sobre el mapa`,
      (await page.locator(".etiqueta-territorio").count()) === 56,
    );
    ok(
      `${width}: los números miden al menos 18 px`,
      await page.locator(".etiqueta-territorio").first().evaluate(
        el => parseFloat(getComputedStyle(el).fontSize) >= 18,
      ),
    );
    const manzanas = page.getByLabel("Mostrar manzanas", { exact: true });
    await manzanas.uncheck();
    await page.locator(".etiqueta-manzana").first().waitFor({ state: "detached" });
    ok(`${width}: se pueden ocultar solo las manzanas`,
      (await page.locator(".etiqueta-territorio").count()) === 56);
    await manzanas.check();
    await page.locator(".mapa-controles > summary").click();
    const select = page.getByLabel("Seleccionar territorio", { exact: true });
    ok(
      `${width}: lista completa tras paginación`,
      (await select.locator("option").count()) === 57,
    );
    await select.selectOption("10");
    await page.locator(".mapa-controles > summary").click();
    await page.getByRole("button", { name: "Centrar territorio" }).click();
    await page.waitForFunction(() => {
      const letras = [...document.querySelectorAll(".etiqueta-manzana span")];
      return letras.length === 4 && letras.every(el => getComputedStyle(el).visibility === "visible");
    });
    ok(`${width}: se leen las manzanas del 10 sin pasar el cursor`,
      (await page.locator(".etiqueta-manzana span").allTextContents()).sort().join("") === "ABCD");
    if (width === 390) {
      await page.setViewportSize({ width: 320, height: 710 });
      await page.locator(".mapa-accesibilidad summary").click();
      const grande = page.getByRole("button", { name: "Letra grande" });
      const activar = (await grande.getAttribute("aria-pressed")) !== "true";
      if (activar) await grande.click();
      await page.waitForFunction(() =>
        document.querySelector(".mapa-ficha").getBoundingClientRect().bottom <
        document.querySelector(".mapa-capas").getBoundingClientRect().top,
      );
      ok("320: con letra grande la ficha deja libres los controles",
        await page.locator(".mapa-capas").evaluate(el => el.getBoundingClientRect().right <= innerWidth));
      if (activar) await grande.click();
      await page.locator(".mapa-accesibilidad summary").click();
      await page.setViewportSize({ width, height: 844 });
    }
    await page.getByRole("button", { name: "Cerrar ficha" }).click();
    await page.getByRole("button", { name: "Ver todos" }).click();
    await page.locator(".mapa-controles > summary").click();
    await select.selectOption("Aislado");
    await page
      .getByRole("complementary", { name: "Territorio Aislado", exact: true })
      .waitFor();
    await page.locator(".mapa-controles > summary").click();
    await page
      .getByRole("button", { name: "Cerrar ficha", exact: true })
      .click();
    ok(
      `${width}: códigos textuales seleccionables`,
      (await page.locator(".mapa-ficha").count()) === 0,
    );
    const menos = page.locator(".leaflet-control-zoom-out");
    for (
      let n = 0;
      n < 10 && (await menos.getAttribute("aria-disabled")) !== "true";
      n++
    ) {
      await menos.click();
      await page.waitForTimeout(300);
    }
    ok(
      `${width}: no permite alejarse por debajo de la región`,
      (await menos.getAttribute("aria-disabled")) === "true",
    );
    ok(
      `${width}: sin desbordamiento`,
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <= innerWidth &&
          document.documentElement.scrollHeight <= innerHeight + 2,
      ),
    );
    if (width === 390) {
      for (let n = 0; n < 2; n++) {
        await page.locator(".leaflet-control-zoom-in").click();
        await page.waitForTimeout(300);
      }
      const mapa = page.locator(".mapa-calles");
      await mapa.focus();
      for (let n = 0; n < 25; n++) {
        await mapa.press("ArrowLeft");
        await page.waitForTimeout(150);
      }
      await page.waitForTimeout(300);
      const x = await page
        .locator(".etiqueta-territorio")
        .first()
        .evaluate((el) => el.getBoundingClientRect().x);
      for (let n = 0; n < 8; n++) {
        await mapa.press("ArrowLeft");
        await page.waitForTimeout(250);
      }
      const despues = await page
        .locator(".etiqueta-territorio")
        .first()
        .evaluate((el) => el.getBoundingClientRect().x);
      ok(
        "El desplazamiento por teclado se detiene en el límite regional",
        Math.abs(despues - x) < 3,
      );
    }
    await page.getByRole("button", { name: "Ver todos", exact: true }).click();
  }
  await page.goto(
    `${origen}/?region=enlace-anterior#territorios?territorio=UAT-T01`,
  );
  await page.waitForFunction(
    () => document.querySelectorAll(".etiqueta-territorio").length === 56,
  );
  await page.locator(".mapa-controles > summary").click();
  ok(
    "Un código inactivo no se confunde con otro territorio",
    (await page
      .getByRole("button", { name: "Ver todos", exact: true })
      .isVisible()) &&
      (await page.locator(".mapa-ficha").count()) === 0 &&
      (await page.getByRole("status").innerText()).includes(
        "no está disponible",
      ),
  );
  ok("Sin escrituras", escrituras === 0);
  return resultados;
};
