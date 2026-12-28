// Solo entorno técnico. Todas las escrituras se interceptan; no modifica registros.
async (page) => {
  const origen = new URL(page.url()).origin;
  if (origen !== "http://127.0.0.4:18004") throw Error("Solo entorno ficticio");
  const resultados = [];
  const ok = (caso, valor = true) => {
    if (!valor) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  let fallo = {
    status: 400,
    errores: { nombre: ["Nombre ficticio no válido."] },
  };
  let escrituras = 0;
  await page.route("**/api/panel/**", async (route) => {
    if (["GET", "HEAD"].includes(route.request().method()))
      return route.continue();
    escrituras++;
    if (!fallo) return route.abort("failed");
    return route.fulfill({
      status: fallo.status,
      contentType: "application/json",
      body: JSON.stringify({ errores: fallo.errores }),
    });
  });
  await page.goto(`${origen}/panel/`);
  await page
    .getByRole("button", { name: "Lugares de Predicación", exact: true })
    .click();
  await page.locator(".admin-lapiz").first().click();
  const nombre = page.locator("#panel-nombre");
  await nombre.fill("VALOR LOCAL FICTICIO");
  const guardar = page.getByRole("button", {
    name: "Guardar cambios",
    exact: true,
  });
  const resumen = page.locator(".panel-formulario [role=alert]");
  const esperarFoco = (selector) =>
    page.waitForFunction((s) => document.activeElement?.matches(s), selector);
  await guardar.click();
  await esperarFoco(".panel-formulario [role=alert]");
  ok("El error de campo recibe foco después de habilitar el formulario");
  ok(
    "El valor local se conserva",
    (await nombre.inputValue()) === "VALOR LOCAL FICTICIO",
  );
  await resumen.getByRole("button").first().press("Enter");
  await esperarFoco("#panel-nombre");
  ok("Enter en el resumen lleva al campo afectado");
  ok(
    "El campo conserva su descripción de error",
    (await nombre.getAttribute("aria-describedby")).includes(
      "panel-nombre-error",
    ),
  );
  fallo = {
    status: 409,
    errores: { __all__: ["Conflicto ficticio: vuelve a revisar."] },
  };
  await guardar.click();
  await esperarFoco(".panel-formulario [role=alert]");
  ok(
    "El conflicto general recibe foco",
    (await resumen.innerText()).includes("Conflicto ficticio"),
  );
  ok(
    "Los errores generales no crean enlaces a campos inexistentes",
    (await resumen.getByRole("button").count()) === 0,
  );
  fallo = null;
  await guardar.click();
  await esperarFoco(".panel-formulario [role=alert]");
  ok(
    "El error de red recibe foco y conserva la edición",
    (await nombre.inputValue()) === "VALOR LOCAL FICTICIO",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  fallo = { status: 400, errores: { nombre: ["Revisa este nombre."] } };
  await guardar.click();
  await esperarFoco(".panel-formulario [role=alert]");
  await resumen.getByRole("button").first().click();
  await esperarFoco("#panel-nombre");
  ok("Resumen y salto al campo funcionan en móvil");
  ok("Todas las escrituras fueron interceptadas", escrituras === 4);
  return resultados;
};
