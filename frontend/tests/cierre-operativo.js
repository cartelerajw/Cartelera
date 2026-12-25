// Contexto autenticado ficticio propio. Escribe solo en el nuevo aislamiento de cierre.
async (page) => {
  const origin = new URL(page.url()).origin;
  if (origin !== "http://127.0.0.5:18005") throw Error("Solo cierre aislado");
  const resultados = [];
  const ok = (caso, valor) => {
    if (!valor) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  page.on("dialog", (dialog) => dialog.accept());
  await page.goto(`${origin}/panel/`);
  await page.getByRole("button", { name: "Personas", exact: true }).click();
  await page.locator(".admin-lapiz").first().click();
  const nombre = page.locator("#panel-nombre");
  const texto = `${await nombre.inputValue()} DOBLE CLIC`;
  await nombre.fill(texto);
  let envios = 0;
  let perderRespuesta = false;
  await page.route("**/api/panel/personas/*/", async (route) => {
    if (route.request().method() !== "PUT") return route.continue();
    envios++;
    const respuesta = await route.fetch();
    if (perderRespuesta) return route.abort("connectionreset");
    return route.fulfill({ response: respuesta });
  });
  await page
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .dblclick();
  await page.locator(".panel-formulario").waitFor({ state: "hidden" });
  ok("Doble clic envía una única escritura", envios === 1);
  await page.reload();
  await page.getByRole("button", { name: "Personas", exact: true }).click();
  await page.getByRole("heading", { name: texto, exact: true }).waitFor();
  ok("Doble clic conserva un único resultado recuperable", true);
  await page.getByRole("button", { name: `Editar ${texto}`, exact: true }).click();
  const cambiado = `${texto} RESPUESTA INTERRUMPIDA`;
  await nombre.fill(cambiado);
  perderRespuesta = true;
  await page
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  await page.locator('.panel-formulario [role="alert"]').waitFor();
  ok(
    "Respuesta perdida conserva edición local",
    (await nombre.inputValue()) === cambiado,
  );
  const persistido = await page.evaluate(async (texto) => {
    const r = await fetch(
      `/api/panel/personas/?buscar=${encodeURIComponent(texto)}`,
    );
    return (await r.json()).registros;
  }, cambiado);
  ok(
    "Se distingue confirmación perdida de escritura fallida",
    persistido.length === 1,
  );
  perderRespuesta = false;
  const conflicto = page.waitForResponse(
    (r) =>
      r.request().method() === "PUT" &&
      r.url().includes("/api/panel/personas/"),
  );
  await page
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  ok(
    "Reintento obsoleto se rechaza sin sobrescribir",
    (await conflicto).status() === 409,
  );
  ok(
    "Conflicto mantiene valores locales",
    (await nombre.inputValue()) === cambiado,
  );
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.reload();
  await page.getByRole("button", { name: "Personas", exact: true }).click();
  await page.getByRole("heading", { name: cambiado, exact: true }).waitFor();
  ok("Reabrir permite comprobar qué quedó guardado", true);
  return resultados;
};
