// Ejecutar con playwright-cli run-code --filename, en una página ya autenticada
// de una base ficticia independiente. No contiene credenciales ni crea cuentas.
async (page) => {
  const origen = new URL(page.url()).origin;
  if (origen !== "http://127.0.0.4:18004")
    throw Error("Solo entorno ficticio admin-figma");
  const resultados = [];
  const comprobar = (caso, valor) => {
    if (!valor) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  page.on("dialog", (d) => d.accept());
  await page.goto(`${origen}/panel/`);
  await page
    .getByRole("heading", { name: "Administración", exact: true })
    .waitFor();
  const tareas = await page.evaluate(
    async () => (await (await fetch("/api/panel/")).json()).tareas,
  );
  const escrituras = [];
  page.on("request", (r) => {
    if (["POST", "PUT", "DELETE"].includes(r.method()))
      escrituras.push(r.url());
  });
  for (const tarea of tareas) {
    const menu = page.getByRole("navigation", { name: "Tareas de edición" });
    if (!(await menu.isVisible()))
      await page
        .locator("summary")
        .filter({ hasText: /Cambiar tarea|Elegir una tarea/ })
        .click();
    const carga = page.waitForResponse((r) =>
      r.url().includes(`/api/panel/${tarea.id}/?`),
    );
    await menu.getByRole("button", { name: tarea.titulo, exact: true }).click();
    const datos = await (await carga).json();
    if (!tarea.editar && !tarea.crear) continue;
    const botones = page.locator(".admin-renglon .admin-lapiz");
    const antes = escrituras.length;
    if (datos.registros.length && tarea.editar) await botones.first().click();
    else if (tarea.crear)
      await page
        .getByRole("button", { name: "Crear nuevo", exact: true })
        .click();
    else continue;
    const formulario = page.locator(".panel-formulario");
    await formulario.waitFor();
    comprobar(
      `${tarea.id}: un solo formulario por renglón`,
      (await formulario.count()) === 1,
    );
    for (const campo of datos.campos)
      comprobar(
        `${tarea.id}: conserva campo ${campo.nombre}`,
        (await formulario.locator(`#panel-${campo.nombre}`).count()) === 1,
      );
    comprobar(
      `${tarea.id}: otras filas en lectura`,
      (await page
        .locator(".admin-renglon .admin-lapiz:not(:disabled)")
        .count()) === 0,
    );
    await formulario
      .getByRole("button", { name: "Cancelar", exact: true })
      .click();
    await formulario.waitFor({ state: "hidden" });
    comprobar(`${tarea.id}: cancelar no escribe`, escrituras.length === antes);
  }
  // Error real del formulario Django: espacios pasan required de HTML y Django rechaza el nombre.
  const menu = page.getByRole("navigation", { name: "Tareas de edición" });
  if (!(await menu.isVisible()))
    await page
      .locator("summary")
      .filter({ hasText: /Cambiar tarea|Elegir una tarea/ })
      .click();
  await menu.getByRole("button", { name: "Personas", exact: true }).click();
  await page.locator(".admin-lapiz").first().click();
  const nombre = page.locator("#panel-nombre");
  const anterior = await nombre.inputValue();
  await nombre.fill("   ");
  const rechazo = page.waitForResponse((r) => r.request().method() === "PUT");
  await page
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  comprobar(
    "Error 400 conserva renglón en edición",
    (await rechazo).status() === 400 && (await nombre.isVisible()),
  );
  comprobar(
    "Error específico asociado al nombre",
    (await nombre.getAttribute("aria-invalid")) === "true",
  );
  await nombre.fill(`${anterior} ENSAYO RENGLÓN`);
  const guardado = page.waitForResponse((r) => r.request().method() === "PUT");
  await page
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  comprobar(
    "Guardar confirmado por servidor",
    (await guardado).status() === 200,
  );
  await page.locator(".panel-formulario").waitFor({ state: "hidden" });
  await page
    .getByRole("heading", { name: `${anterior} ENSAYO RENGLÓN`, exact: true })
    .waitFor();
  comprobar(
    "Actualiza lista sin recargar página",
    await page
      .getByRole("heading", { name: `${anterior} ENSAYO RENGLÓN`, exact: true })
      .isVisible(),
  );
  await page.reload();
  const nav = page.getByRole("navigation", { name: "Tareas de edición" });
  await nav.getByRole("button", { name: "Personas", exact: true }).click();
  await page
    .getByRole("heading", { name: `${anterior} ENSAYO RENGLÓN`, exact: true })
    .waitFor();
  comprobar("Nombre recuperado desde PostgreSQL tras recarga", true);
  return resultados;
};
