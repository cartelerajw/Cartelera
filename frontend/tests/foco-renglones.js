// Ensayo con cuentas y datos exclusivamente ficticios. Los guardados son reales
// en la base técnica; no elimina registros ni publica programas reales.
async (page) => {
  const origen = new URL(page.url()).origin;
  if (origen !== "http://127.0.0.4:18004")
    throw Error("Solo entorno ficticio independiente");
  page.on("dialog", (d) => d.accept());
  const resultados = [];
  const ok = (caso, valor = true) => {
    if (!valor) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  const foco = async (selector) => {
    try {
      await page.waitForFunction(
        (selector) => document.activeElement?.matches(selector),
        selector,
        { timeout: 7000 },
      );
    } catch {
      throw Error(
        `Foco pendiente: ${selector}; casos aprobados: ${resultados.length}; activo: ${await page.evaluate(() => document.activeElement?.tagName + "#" + document.activeElement?.id)}`,
      );
    }
  };
  const esperarGuardado = () =>
    page.waitForResponse(
      (r) => r.request().method() === "PUT" || r.request().method() === "POST",
    );

  await page.goto(`${origen}/panel/`);
  await page
    .getByRole("button", { name: "Lugares de Predicación", exact: true })
    .click();
  const registros = await page.evaluate(
    async () => (await (await fetch("/api/panel/lugares/?uso=predicacion")).json()).registros,
  );
  const registro = registros[0];
  if (!registro) throw Error("Falta lugar ficticio para la prueba");
  const boton = `#registro-panel-lugares-${registro.id} .admin-lapiz`;
  await page.locator(boton).click();
  await page.locator("#panel-nombre").fill("CAMBIO QUE SE CANCELA");
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await foco(boton);
  ok("Panel: Cancelar devuelve foco al registro tras recargar la lista");
  const nombre = `UAT-FOCO-${Date.now()}`;
  await page.locator(boton).click();
  await page.locator("#panel-nombre").fill(nombre);
  let respuesta = esperarGuardado();
  await page
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  ok("Panel: guardado real confirmado", (await respuesta).status() === 200);
  await foco(boton);
  ok("Panel: Guardar devuelve foco al mismo registro");
  await page.locator(boton).click();
  await page.locator("#panel-nombre").fill(registro.datos.nombre);
  respuesta = esperarGuardado();
  await page
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  ok(
    "Panel: valor ficticio inicial restaurado",
    (await respuesta).status() === 200,
  );
  await foco(boton);

  await page.getByRole("button", { name: "Crear nuevo", exact: true }).click();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await foco("#panel-crear-registro");
  ok("Panel: cancelar creación vuelve a Crear nuevo");
  await page.getByRole("button", { name: "Crear nuevo", exact: true }).click();
  await page.locator("#panel-nombre").fill(nombre);
  respuesta = esperarGuardado();
  await page
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  const creacion = await respuesta,
    creado = await creacion.json();
  ok("Panel: creación real confirmada", creacion.status() === 201);
  const id = creado.registro.id,
    nuevo = `#registro-panel-lugares-${id} .admin-lapiz`;
  await foco(nuevo);
  ok("Panel: foco en el registro recién creado");
  await page.getByRole("textbox", { name: "Buscar", exact: true }).fill(nombre);
  await page.getByRole("button", { name: "Buscar", exact: true }).click();
  await page.locator(nuevo).click();
  await page.locator("#panel-nombre").fill(`UAT-FUERA-FILTRO-${Date.now()}`);
  respuesta = esperarGuardado();
  await page
    .getByRole("button", { name: "Guardar cambios", exact: true })
    .click();
  ok(
    "Panel: modificación filtrada confirmada",
    (await respuesta).status() === 200,
  );
  await foco("#panel-resultado");
  ok("Panel: si el registro sale del filtro, el foco va al resultado");

  for (const tipo of ["entre_semana", "publica"]) {
    await page.goto(
      `${origen}/?foco=${tipo}#${tipo === "publica" ? "reunion-publica" : "entre-semana"}`,
    );
    await page
      .getByRole("button", { name: "Ver borradores y programas", exact: true })
      .click();
    await page
      .locator(".editor-programa article.programa")
      .filter({
        has: page.getByRole("heading", {
          name: `UAT-${tipo}-borrador`,
          exact: true,
        }),
      })
      .getByRole("button", { name: "Editar", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Editar actividad 2", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Cancelar edición", exact: true })
      .click();
    await foco("#actividad-editor-1 .admin-lapiz");
    ok(`${tipo}: Cancelar devuelve el foco al lápiz`);
    await page.keyboard.press("Enter");
    await page
      .getByRole("button", { name: "Cancelar edición", exact: true })
      .waitFor();
    ok(`${tipo}: Enter permite retomar la edición desde el lápiz`);
    await page
      .getByRole("button", { name: "Cancelar edición", exact: true })
      .press("Enter");
    await foco("#actividad-editor-1 .admin-lapiz");

    await page
      .getByRole("button", { name: "Editar actividad 2", exact: true })
      .click();
    respuesta = esperarGuardado();
    await page
      .getByRole("button", { name: "Guardar programa", exact: true })
      .click();
    ok(
      `${tipo}: guardado real del renglón`,
      (await respuesta).status() === 200,
    );
    await foco("#actividad-editor-1 .admin-lapiz");
    ok(`${tipo}: Guardar permite seguir desde el mismo renglón`);
    await page
      .getByRole("button", { name: "Editar actividad 2", exact: true })
      .click();
    respuesta = esperarGuardado();
    await page
      .getByRole("button", { name: "Guardar borrador", exact: true })
      .click();
    ok(
      `${tipo}: guardar desde barra confirmado`,
      (await respuesta).status() === 200,
    );
    await foco("#actividad-editor-1 .admin-lapiz");
    ok(`${tipo}: la barra también devuelve foco al renglón`);
    if (tipo === "entre_semana") {
      await page
        .getByRole("button", { name: "Editar actividad 2", exact: true })
        .click();
      await page.locator("#actividad-editor-1 summary").click();
      await page
        .getByRole("button", { name: "Subir actividad", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Cancelar edición", exact: true })
        .click();
      await foco("#actividad-editor-1 .admin-lapiz");
      ok(
        "Vida y Ministerio: Cancelar reordenamiento enfoca la posición restaurada",
      );
    }
  }

  await page.goto(`${origen}/?foco=predicacion#predicacion`);
  await page
    .getByRole("button", { name: "Editar semana y borradores", exact: true })
    .click();
  const semana = page.getByLabel("Semana (elige un día)");
  if ((await semana.inputValue()) !== "2027-03-01") {
    const carga = page.waitForResponse((r) =>
      r.url().includes("desde=2027-03-01"),
    );
    await semana.fill("2027-03-01");
    await carga;
  }
  await page
    .getByRole("button", { name: "Agregar salida", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Cancelar edición", exact: true })
    .click();
  await foco("#agregar-salida-editor");
  ok("Predicación: cancelar salida nueva vuelve a Agregar salida");
  await page
    .getByRole("button", { name: "Agregar salida", exact: true })
    .click();
  const fila = page.locator(".admin-edicion-salida");
  await fila.getByLabel("Hora", { exact: true }).fill("10:00");
  await fila
    .getByRole("combobox", { name: "Modalidad", exact: true })
    .selectOption("telefonica");
  const notaPrueba = `SALIDA FICTICIA FOCO ${Date.now()}`;
  await fila.getByLabel("Notas públicas").fill(notaPrueba);
  respuesta = esperarGuardado();
  await fila
    .getByRole("button", { name: "Guardar semana", exact: true })
    .click();
  const guardado = await respuesta,
    doc = await guardado.json();
  ok("Predicación: borrador guardado realmente", guardado.status() === 200);
  const indice = doc.filas.findIndex((f) => f.notas === notaPrueba);
  await foco(`#salida-editor-${indice} .admin-lapiz`);
  ok("Predicación: foco en la salida nueva persistida");
  await page.locator(`#salida-editor-${indice} .admin-lapiz`).click();
  await page
    .getByRole("button", { name: "Cancelar edición", exact: true })
    .click();
  await foco(`#salida-editor-${indice} .admin-lapiz`);
  ok("Predicación: cancelar salida existente vuelve a su lápiz");
  await page.locator(`#salida-editor-${indice} .admin-lapiz`).click();
  await page.route("**/api/editores/predicacion/", (route) =>
    route.request().method() === "POST"
      ? route.abort("connectionfailed")
      : route.continue(),
  );
  await page
    .getByRole("button", { name: "Guardar semana", exact: true })
    .click();
  await foco(".admin-predicacion .aviso.error[role=alert]");
  ok(
    "Predicación: fallo de guardado enfoca el aviso y conserva edición",
    await page
      .getByRole("button", { name: "Cancelar edición", exact: true })
      .isVisible(),
  );
  await page.unrouteAll({ behavior: "wait" });
  return resultados;
};
