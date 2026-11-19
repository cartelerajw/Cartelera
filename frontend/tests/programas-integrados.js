// Solo contexto ficticio autenticado propio; no carga estados ni contraseñas.
async (page) => {
  const browser = page.context().browser();
  const root = new URL(page.url()).origin;
  if (root !== "http://127.0.0.5:18005") throw Error("Solo cierre aislado");
  page.on("dialog", (d) => d.accept());
  const resultados = [];
  const marca = "NOTA FICTICIA RENGLÓN " + Date.now();
  const ok = (caso, valor = true) => {
    if (!valor) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  const get = async (path) =>
    page.evaluate(async (path) => {
      const r = await fetch(path);
      if (!r.ok) throw Error("GET " + r.status);
      return r.json();
    }, path);
  const abrirReunion = async (tipo, titulo) => {
    await page.goto(
      root + "/#" + (tipo === "publica" ? "reunion-publica" : "entre-semana"),
    );
    await page
      .getByRole("button", { name: "Ver borradores y programas", exact: true })
      .click();
    const lista = await get("/api/editores/reuniones/?tipo=" + tipo);
    const r = lista.registros.find((r) => r.titulo === titulo);
    if (!r) throw Error("Fixture no encontrada");
    await page
      .locator(".editor-programa article.programa")
      .filter({ has: page.getByRole("heading", { name: titulo, exact: true }) })
      .getByRole("button", { name: "Editar", exact: true })
      .click();
    await page.locator("#actividad-editor-0").waitFor();
    return r.id;
  };
  let id = await abrirReunion("entre_semana", "UAT-entre_semana-borrador");
  const original = await get("/api/editores/reuniones/" + id + "/");
  ok(
    "Vida y Ministerio: actividades en lectura",
    (await page.locator(".hoja-parte input[role=combobox]").count()) === 0,
  );
  await page
    .getByRole("button", { name: "Editar actividad 2", exact: true })
    .click();
  let parte = page.locator("#actividad-editor-1");
  await parte
    .getByRole("button", { name: "Editar tema de actividad 2", exact: true })
    .click();
  let tema = parte.getByRole("textbox", {
    name: "tema de actividad 2",
    exact: true,
  });
  await tema.fill("CAMBIO CANCELADO");
  await tema.press("Enter");
  ok(
    "VM: solo un renglón editable",
    (await page.locator(".hoja-parte input[role=combobox]").count()) === 4,
  );
  await parte
    .getByRole("button", { name: "Cancelar edición", exact: true })
    .click();
  ok(
    "VM: cancelar restaura tema local",
    !(await parte.innerText()).includes("CAMBIO CANCELADO"),
  );
  ok(
    "VM: cancelar no modifica PostgreSQL",
    JSON.stringify(await get("/api/editores/reuniones/" + id + "/")) ===
      JSON.stringify(original),
  );
  await page
    .getByRole("button", { name: "Editar actividad 2", exact: true })
    .click();
  parte = page.locator("#actividad-editor-1");
  await parte
    .getByRole("button", { name: "Editar minutos de actividad 2", exact: true })
    .click();
  let mins = parte.getByRole("spinbutton", {
    name: "minutos de actividad 2",
    exact: true,
  });
  await mins.fill("-1");
  await mins.press("Enter");
  let respuesta = page.waitForResponse((r) => r.request().method() === "PUT");
  await parte
    .getByRole("button", { name: "Guardar programa", exact: true })
    .click();
  ok(
    "VM: duración inválida rechazada por Django",
    (await respuesta).status() === 400,
  );
  ok(
    "VM: error mantiene actividad editable",
    await parte
      .getByRole("button", { name: "Cancelar edición", exact: true })
      .isVisible(),
  );
  await parte
    .getByRole("button", { name: "Editar minutos de actividad 2", exact: true })
    .click();
  mins = parte.getByRole("spinbutton", {
    name: "minutos de actividad 2",
    exact: true,
  });
  await mins.fill("7");
  await mins.press("Enter");
  await page.waitForFunction(
    () =>
      document.activeElement?.getAttribute("aria-label") ===
      "Editar minutos de actividad 2",
  );
  const selector = parte.locator("input[role=combobox]").first();
  await selector.fill("uat02");
  await page
    .getByRole("option", { name: "Persona FICTICIA UAT02", exact: true })
    .waitFor();
  await selector.press("Enter");
  await page.waitForFunction(() =>
    document
      .querySelector("#actividad-editor-1 input[role=combobox]")
      ?.value.includes("UAT02"),
  );
  await selector.click();
  await page
    .getByRole("button", { name: "Consultar historial", exact: true })
    .click();
  await page.getByRole("dialog").waitFor();
  await page.getByRole("dialog").press("Escape");
  await selector.press("Escape");
  await page.waitForFunction(() =>
    document
      .querySelector("#actividad-editor-1 input[role=combobox]")
      ?.value.includes("UAT02"),
  );
  ok("VM: búsqueda e historial conservados", true);
  await selector.press("Escape");
  respuesta = page.waitForResponse((r) => r.request().method() === "PUT");
  await parte
    .getByRole("button", { name: "Guardar programa", exact: true })
    .click();
  ok("VM: guardado explícito persistente", (await respuesta).status() === 200);
  await parte
    .getByRole("button", { name: "Editar actividad 2", exact: true })
    .waitFor();
  let doc = await get("/api/editores/reuniones/" + id + "/");
  ok(
    "VM: conserva roles, tipo y puestos",
    doc.partes[1].duracion_minutos === 7 &&
      doc.partes[1].asignaciones.length === 4 &&
      doc.partes[1].tipo_actividad === original.partes[1].tipo_actividad,
  );
  await page.getByRole("button", { name: "Vista previa", exact: true }).click();
  await page.locator(".vista-previa-hoja .programa").waitFor();
  ok(
    "VM: vista previa conserva partes",
    (await page.locator(".vista-previa-hoja .actividad-programa").count()) ===
      doc.partes.length,
  );
  await page
    .getByRole("button", { name: "Volver a editar", exact: true })
    .click();
  id = await abrirReunion("publica", "UAT-publica-borrador");
  await page
    .getByRole("button", { name: "Editar actividad 1", exact: true })
    .click();
  parte = page.locator("#actividad-editor-0");
  const titulo = parte.getByRole("textbox", {
    name: "Tema o referencia principal",
    exact: true,
  });
  await titulo.fill("TEMA FICTICIO PÚBLICA");
  respuesta = page.waitForResponse((r) => r.request().method() === "PUT");
  await parte
    .getByRole("button", { name: "Guardar programa", exact: true })
    .click();
  ok(
    "Reunión Pública: guarda sin cambiar contrato",
    (await respuesta).status() === 200,
  );
  ok(
    "Reunión Pública: tema recuperable",
    (await get("/api/editores/reuniones/" + id + "/")).partes[0].titulo ===
      "TEMA FICTICIO PÚBLICA",
  );
  await page.goto(root + "/#predicacion");
  await page
    .getByRole("button", { name: "Editar semana y borradores", exact: true })
    .click();
  await page.locator(".salida-editor").first().waitFor();
  const semana = await page.getByLabel("Semana (elige un día)").inputValue();
  let periodo = await get(
    "/api/editores/predicacion/?desde=" +
      semana +
      "&hasta=" +
      new Date(Date.parse(semana + "T00:00:00Z") + 6 * 864e5)
        .toISOString()
        .slice(0, 10),
  );
  let indice = periodo.filas.findIndex((f) => f.estado === "borrador");
  if (indice < 0) indice = 0;
  await page
    .getByRole("button", {
      name: "Seleccionar conductor de salida " + (indice + 1),
      exact: true,
    })
    .click();
  let salida = page.locator("#salida-editor-" + indice);
  let persona = salida.getByRole("combobox", {
    name: "Conductor",
    exact: true,
  });
  await page.waitForFunction(
    () =>
      document
        .querySelector(".admin-edicion-salida input[role=combobox]")
        ?.getAttribute("aria-expanded") === "true",
  );
  ok("Predicación: triángulo abre selección real", true);
  await persona.fill("uat02");
  await persona.press("Enter");
  await salida.getByLabel("Notas públicas").fill("CAMBIO CANCELADO SALIDA");
  await salida
    .getByRole("button", { name: "Cancelar edición", exact: true })
    .click();
  ok(
    "Predicación: cancelar restaura la salida",
    !(await salida.innerText()).includes("CAMBIO CANCELADO SALIDA"),
  );
  await page
    .getByRole("button", { name: "Editar salida " + (indice + 1), exact: true })
    .click();
  salida = page.locator("#salida-editor-" + indice);
  await salida.getByLabel("Hora", { exact: true }).fill("");
  respuesta = page.waitForResponse((r) => r.request().method() === "POST");
  await salida
    .getByRole("button", {
      name: "Publicar corrección de la semana",
      exact: true,
    })
    .click();
  ok(
    "Predicación: validación de periodo conserva edición",
    (await respuesta).status() === 400 &&
      (await salida.getByLabel("Hora", { exact: true }).isVisible()),
  );
  await salida.getByLabel("Hora", { exact: true }).fill("10:00");
  persona = salida.getByRole("combobox", { name: "Conductor", exact: true });
  await persona.fill("uat02");
  await persona.press("Enter");
  await salida.getByLabel("Notas públicas").fill(marca);
  const publicoAntes = await get("/api/salidas/");
  ok(
    "Predicación: cambios locales no sustituyen publicado",
    !JSON.stringify(publicoAntes).includes(marca),
  );
  respuesta = page.waitForResponse((r) => r.request().method() === "POST");
  await salida
    .getByRole("button", {
      name: "Publicar corrección de la semana",
      exact: true,
    })
    .click();
  ok(
    "Predicación: corrección confirmada y atómica",
    (await respuesta).status() === 200,
  );
  await salida
    .getByRole("button", { name: "Editar salida " + (indice + 1), exact: true })
    .waitFor();
  ok(
    "Predicación: guardado actualiza lectura",
    (await salida.innerText()).includes(marca),
  );
  const anon = await browser.newContext();
  const a = await anon.newPage();
  await a.goto(root + "/#predicacion");
  await a
    .getByRole("heading", { name: "Salidas de predicación", exact: true })
    .waitFor();
  let pub = await a.evaluate(async () =>
    JSON.stringify(await (await fetch("/api/salidas/")).json()),
  );
  ok("API pública no expone marcadores privados", !pub.includes("PRIVADO_"));
  ok(
    "Anónimo no tiene lápices ni edición",
    (await a.locator(".admin-lapiz,.admin-figma").count()) === 0,
  );
  await anon.close();
  return resultados;
};
