// Playwright CLI. Base temporal con tres borradores de mayo y un turno publicado de prueba.
async page => {
  const origen = "http://127.0.0.1:18761";
  if (new URL(page.url()).origin !== origen) throw Error("Solo entorno ficticio");
  const sesion = await (await page.request.get(origen + "/api/sesion/")).json();
  if (sesion.usuario?.nombre !== "editor_guia_temporal") throw Error("Falta la cuenta ficticia");
  page.setDefaultTimeout(6000);
  const boton = (zona, name) => zona.getByRole("button", { name });
  const comprobar = (ok, paso) => { if (!ok) throw Error(paso); };
  const ruta = origen + "/api/editores/reuniones/";
  const fichas = page.locator(".admin-renglon").filter({ hasText: "de mayo de 2027" });
  const primera = fichas.first();
  const barra = page.locator(".barra-editor");
  const sinDesborde = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  await page.goto(origen + "/#entre-semana");
  await page.reload();
  await boton(page, "Ver borradores").click();
  await primera.getByText("Sin comenzar", {exact: true}).waitFor();
  comprobar((await primera.innerText()).includes("1 necesario · 1 opcional · 1 sin clasificar"), "Clasificación");
  await fichas.nth(1).getByText("En preparación", {exact: true}).waitFor();
  await fichas.last().getByText("Completa", {exact: true}).waitFor();
  comprobar(await boton(fichas, "Completar pendientes").count() === 2, "Completa sin botón");
  for (const width of [1280, 320]) {
    await page.setViewportSize({width, height: 820});
    await primera.evaluate(el => el.scrollIntoView({block:"start"}));
    comprobar(await sinDesborde(), "Desborde en lista " + width);
    await page.screenshot({path: "output/playwright/avance-lista-" + width + ".png"});
  }
  await boton(primera, "Completar pendientes").click();
  const focoEnPuesto = i => page.waitForFunction(i => document.activeElement?.matches(
    "#puesto-editor-" + i + "-0 input[role=combobox]"), i, {timeout: 5000});
  await focoEnPuesto(0);
  const campo = page.locator("#puesto-editor-0-0 input[role=combobox]");
  await campo.fill("Participante ficticio");
  const cruce = page.waitForResponse(r => r.url() === ruta + "coincidencias/");
  await page.getByRole("option", {name: "Participante ficticio", exact: true}).click();
  comprobar((await cruce).ok(), "Comprobar horarios");
  const aviso = page.locator("#puesto-editor-0-0 .coincidencia-persona");
  await aviso.waitFor();
  comprobar((await aviso.innerText()).includes("Exhibidores · 19:00–20:00"), "Detalle del cruce");
  await barra.getByText(/Coincidencia de horario/).first().waitFor();
  for (const width of [320, 1280]) {
    await page.setViewportSize({width, height: 820});
    await aviso.evaluate(el => el.scrollIntoView({block:"center"}));
    comprobar(await sinDesborde(), "Desborde en editor " + width);
    await page.screenshot({path: "output/playwright/avance-avisos-" + width + ".png"});
  }
  const hora = page.locator('.editor-programa input[type="time"]').first();
  await hora.fill("20:00");
  await aviso.waitFor({state:"detached"});
  await page.route(ruta + "coincidencias/", route => route.fulfill({status: 503, json: {}}), {times: 1});
  await hora.fill("19:30");
  await boton(barra, "Reintentar").click();
  await aviso.waitFor();
  const lista = (await (await page.request.get(ruta + "?tipo=entre_semana")).json()).borradores;
  const url = fecha => ruta + lista.find(b => b.fecha === fecha).id + "/";
  const primero = url("2027-05-04");
  const segundo = url("2027-05-11");
  const ultimo = url("2027-05-18");
  await page.route(primero, route => route.fulfill({
    status: 409, json: { detail: "Conflicto simulado de guardado" }
  }), {times: 1});
  const guardar = boton(barra, /Guardar y continuar/);
  await guardar.click();
  await page.getByText("Conflicto simulado de guardado").first().waitFor();
  comprobar(await campo.inputValue() === "Participante ficticio", "Conserva la asignación ante error");
  comprobar((await guardar.innerText()).includes("11/05"), "Sigue en la misma reunión");
  const escritura = page.waitForResponse(r => r.url() === primero && r.request().method() === "PUT");
  await guardar.click();
  const r = await escritura;
  comprobar(r.ok() && (await r.json()).estado === "borrador", "Se guardó como borrador");
  await focoEnPuesto(1);
  await aviso.waitFor({state:"detached"});
  const continuar = boton(barra, /^Continuar/);
  comprobar((await continuar.innerText()).includes("18/05"), "Salta el puesto ya asignado");
  const final = await (await page.request.get(ultimo)).json();
  await page.route(ultimo, route => route.fulfill({json: {...final, estado: "publicado"}}), {times: 1});
  await continuar.click();
  await page.getByText(/El siguiente borrador cambió/).waitFor();
  comprobar((await continuar.innerText()).includes("18/05"), "Evita editar una reunión ya publicada");
  await continuar.click();
  await continuar.waitFor({state:"detached"});
  comprobar(await page.locator('.editor-programa input[type="date"]').first().inputValue() === "2027-05-18", "Último borrador");
  await boton(page, "Volver a borradores").click();
  await primera.getByText("En preparación", {exact: true}).waitFor();
  for (const ruta of [primero, segundo, ultimo]) {
    comprobar((await (await page.request.get(ruta)).json()).estado === "borrador", "No publica");
  }
  return "Avance, foco, avisos, reintentos, navegación y guardado sin publicación correctos";
}
