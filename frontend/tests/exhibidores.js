// Playwright CLI. Solo en un PostgreSQL descartable con el usuario ficticio, 25 personas y un lugar.
async page => {
  const origen = new URL(page.url()).origin;
  if (origen !== "http://127.0.0.1:62439") throw Error("Usar la prueba local de exhibidores");
  const sesion = await page.evaluate(async () => (await (await fetch("/api/sesion/")).json()).usuario?.nombre);
  if (sesion !== "prueba_turnos") throw Error("Falta la sesión ficticia");
  const comprobar = (ok, msg) => { if (!ok) throw Error(msg); };
  const boton = name => page.getByRole("button", { name, exact: true });
  const cabe = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
  const horario = async (inicio, fin) => {
    await page.getByLabel("Desde", { exact: true }).fill(inicio);
    await page.getByLabel("Hasta", { exact: true }).fill(fin);
  };
  await page.goto(origen + "/");
  await page.locator('a[href="#exhibidores"]').click();
  await boton("Nuevo turno").click();
  const dia = await page.getByLabel("Fecha", { exact: true }).inputValue();
  await horario("10:00", "12:00");
  await page.locator("#lugar-1").selectOption({ label: "Punto de prueba" });
  await page.getByLabel("Buscar en participantes").fill("01");
  await page.getByLabel("Ensayo 01").check();
  await boton("+ Agregar ubicación").click();
  const segunda = page.getByRole("group", { name: "Ubicación 2", exact: true });
  await segunda.getByRole("button", { name: /Crear lugar/ }).click();
  const lugar = "Esquina ficticia " + Date.now();
  await segunda.getByLabel("Nombre público del lugar").fill(lugar);
  await segunda.getByLabel("Ensayo 01").check();
  await page.getByText(/más de un lugar a la misma hora/).waitFor();
  await segunda.getByLabel("Ensayo 01").uncheck();
  await segunda.getByLabel("Ensayo 02").check();
  await segunda.getByRole("button", { name: "Quitar ubicación 2" }).click();
  await boton("Seguir editando").click();
  for (const width of [1280, 390, 320]) {
    await page.setViewportSize({ width, height: 844 });
    comprobar(await cabe(), "Desborde del editor a " + width);
  }
  await horario("10:00", "09:00");
  await boton("Guardar 2 borradores").click();
  await page.getByRole("alert").filter({ hasText: "posterior" }).waitFor();
  comprobar(await segunda.getByLabel("Ensayo 02").isChecked(), "Perdió la selección");
  await horario("10:00", "12:00");
  await boton("Guardar 2 borradores").click();
  await boton("Otro turno este día").click();
  comprobar(await page.getByLabel("Fecha", { exact: true }).inputValue() === dia, "Cambió el día");
  comprobar(!(await page.locator(".nuevo-turno :checked[type=checkbox]").count()), "Copió personas");
  await horario("15:00", "16:00");
  await page.getByRole("combobox", { name: "Lugar" }).selectOption({ label: lugar });
  await boton("Guardar borrador").click();
  await boton("Revisar borradores para publicar").click();
  const seleccion = page.getByRole("checkbox", { name: /Seleccionar para publicar/ });
  await seleccion.first().waitFor();
  comprobar(await seleccion.count() === 3, "Se esperaban tres borradores");
  for (const check of await seleccion.all()) await check.check();
  await boton("Publicar seleccionados (3)").click();
  await boton("Confirmar publicación").click();
  await page.getByText("Se publicaron 3 borradores.").waitFor();
  await boton("Volver a esta sección").click();
  await page.locator(".dia-exhibidores").waitFor();
  await page.locator(".turno-exhibidores").first().getByRole("button", { name: /Agregar ubicación/ }).click();
  comprobar((await page.getByLabel("Desde", { exact: true }).inputValue()).startsWith("10:00"), "No conserva el turno");
  await boton("Cancelar").click();
  await page.context().clearCookies();
  await page.reload();
  const turnos = page.locator(".turno-exhibidores");
  await turnos.first().waitFor();
  comprobar(await turnos.count() === 2 && await page.locator(".dia-exhibidores").count() === 1, "Agrupación por día y rango");
  const ubicaciones = turnos.first().locator(".ubicaciones-exhibidores > div");
  comprobar(await ubicaciones.count() === 2 && (await ubicaciones.first().innerText()).includes("Ensayo 01") &&
    (await ubicaciones.last().innerText()).includes("Ensayo 02"), "Participantes por ubicación");
  comprobar(!(await boton("Nuevo turno").count()) && !(await page.locator(".dia-exhibidores button").count()), "Acciones anónimas");
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    comprobar(await cabe(), "Desborde de la cartelera a " + width);
  }
  return "Alta, validación, tres borradores, publicación y consulta pública verificadas";
}
