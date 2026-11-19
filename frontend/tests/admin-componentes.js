// Prueba de componentes en navegador, sin bibliotecas ni escrituras.
// El catálogo extenso es una respuesta sintética SOLO dentro de este ensayo.
async (page) => {
  const origin = new URL(page.url()).origin;
  if (origin !== "http://127.0.0.4:18004")
    throw Error("Solo base ficticia independiente");
  const resultados = [];
  const ok = (caso, valor) => {
    if (!valor) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  let escrituras = 0;
  page.on("request", (r) => {
    if (["PUT", "POST", "DELETE"].includes(r.method())) escrituras++;
  });
  await page.route("**/api/panel/grupos/?*", async (route) => {
    const respuesta = await route.fetch();
    const datos = await respuesta.json();
    datos.campos
      .find((c) => c.nombre === "superintendente")
      .opciones.push(
        ...Array.from({ length: 75 }, (_, i) => ({
          valor: String(20000 + i),
          etiqueta: `OPCIÓN FICTICIA COMPONENTE ${String(i).padStart(3, "0")}`,
        })),
      );
    await route.fulfill({ response: respuesta, json: datos });
  });
  await page.goto(`${origin}/panel/`);
  await page.getByRole("button", { name: "Grupos", exact: true }).click();
  await page.locator(".admin-lapiz").first().click();
  const buscar = page.getByLabel("Buscar en superintendente", { exact: true });
  await buscar.fill("COMPONENTE 025");
  const select = page.locator("#panel-superintendente");
  await select
    .locator("option")
    .filter({ hasText: "COMPONENTE 025" })
    .waitFor({ state: "attached" });
  ok(
    "Selector extenso filtra y conserva la opción actual",
    (await select.locator("option").count()) === 3,
  );
  await select.focus();
  await select.press("End");
  await select.press("Enter");
  ok(
    "Selector admite navegación y elección con teclado",
    (await select.inputValue()) === "20025",
  );
  await select.press("Escape");
  ok(
    "Cambios locales visibles",
    (await page.locator(".panel-formulario").innerText()).includes(
      "Cambios sin guardar",
    ),
  );
  page.once("dialog", (d) => d.accept());
  const recarga = page.waitForResponse(
    (r) =>
      r.url().includes("/api/panel/grupos/?") && r.request().method() === "GET",
  );
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await recarga;
  await page.locator(".panel-formulario").waitFor({ state: "hidden" });
  ok("Cancelar no envía opciones sintéticas al servidor", escrituras === 0);
  await page.unrouteAll({ behavior: "wait" });
  return resultados;
};
