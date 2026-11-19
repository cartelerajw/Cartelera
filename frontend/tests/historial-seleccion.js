// Prueba exclusivamente local: bloquea escrituras y no altera asignaciones guardadas.
async (page) => {
  const origen = new URL(page.url()).origin;
  if (origen !== "http://127.0.0.4:18004") throw Error("Solo entorno ficticio");
  let escrituras = 0;
  await page.route("**/api/**", (route) => {
    if (route.request().method() === "GET") return route.continue();
    escrituras++;
    return route.abort();
  });
  const resultados = [];
  const ok = (caso, valor) => {
    if (!valor) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  for (const movil of [false, true]) {
    await page.setViewportSize(
      movil ? { width: 390, height: 844 } : { width: 1280, height: 900 },
    );
    await page.goto(`${origen}/?ensayo-historial=${movil}#entre-semana`);
    await page
      .getByRole("button", { name: "Ver borradores y programas", exact: true })
      .click();
    await page
      .locator(".editor-programa article.programa")
      .filter({
        has: page.getByRole("heading", {
          name: "UAT-entre_semana-borrador",
          exact: true,
        }),
      })
      .getByRole("button", { name: "Editar", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Editar actividad 2", exact: true })
      .click();
    const combo = page.locator("#actividad-editor-1 [role=combobox]").first();
    const inicial = await combo.inputValue();
    await combo.click();
    const historial = page.getByRole("button", {
      name: "Consultar historial",
      exact: true,
    });
    await historial.click();
    const dialogo = page.getByRole("dialog");
    await dialogo.getByRole("button", { name: "Cerrar", exact: true }).click();
    await page.waitForFunction(
      () => document.activeElement?.textContent === "Consultar historial",
    );
    ok(
      `${movil ? "Móvil" : "Escritorio"}: cerrar conserva el selector y su foco`,
      await historial.isVisible(),
    );
    await historial.click();
    const personas = dialogo.getByLabel("Persona a consultar");
    const opciones = await personas
      .locator("option")
      .evaluateAll((os) =>
        os
          .filter((o) => o.value && !o.textContent.includes("inactivo"))
          .map((o) => ({ id: o.value, nombre: o.textContent.trim() })),
      );
    const persona = opciones.find((p) => p.nombre !== inicial);
    if (!persona) throw Error("Falta persona ficticia distinta");
    await personas.selectOption(persona.id);
    await dialogo
      .getByRole("button", { name: "Asignar esta persona", exact: true })
      .click();
    await page.waitForFunction(
      () => document.activeElement?.getAttribute("role") === "combobox",
    );
    ok(
      `${movil ? "Móvil" : "Escritorio"}: asignar cierra historial y lista`,
      (await dialogo.count()) === 0 &&
        (await combo.getAttribute("aria-expanded")) === "false",
    );
    ok(
      `${movil ? "Móvil" : "Escritorio"}: campo muestra la persona elegida`,
      (await combo.inputValue()) === persona.nombre,
    );
    await combo.press("ArrowDown");
    ok(
      `${movil ? "Móvil" : "Escritorio"}: se puede continuar con teclado`,
      (await combo.getAttribute("aria-expanded")) === "true",
    );
    await combo.press("Escape");
    await page
      .locator("#actividad-editor-1")
      .getByRole("button", { name: "Cancelar edición", exact: true })
      .click();
    // La cancelación restaura la copia local; no se guarda ni se publica.
    await page.getByRole("button", { name: "Editar actividad 2", exact: true }).click();
    ok(`${movil ? "Móvil" : "Escritorio"}: Cancelar restaura la persona original`, await combo.inputValue() === inicial);
    await page.locator("#actividad-editor-1").getByRole("button", { name: "Cancelar edición", exact: true }).click();
  }
  ok("No se enviaron escrituras", escrituras === 0);
  return resultados;
};
