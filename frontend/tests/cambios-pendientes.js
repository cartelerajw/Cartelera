// Ensayo exclusivo del entorno técnico. Los dos guardados de notas se realizan
// en un borrador ficticio y restauran su valor inicial; no publica ni elimina datos.
async (page) => {
  const origen = new URL(page.url()).origin;
  if (origen !== "http://127.0.0.4:18004")
    throw Error("Solo entorno ficticio independiente");
  const resultados = [],
    dialogos = [],
    errores = [];
  let aceptar = false;
  page.on("pageerror", (e) => errores.push(e.message));
  page.on("dialog", (d) => {
    dialogos.push(d.type());
    return aceptar ? d.accept() : d.dismiss();
  });
  const ok = (caso, v = true) => {
    if (!v) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  async function panelPendiente(esperado) {
    await page.waitForFunction((esperado) => {
      const texto =
        document.querySelector('.panel-formulario [role="status"]')
          ?.textContent || "";
      return esperado
        ? texto.includes("Cambios sin guardar")
        : texto.includes("sin cambios");
    }, esperado);
  }
  async function predPendiente(esperado) {
    await page.waitForFunction((esperado) => {
      const texto =
        document.querySelector('.barra-editor [role="status"]')?.textContent ||
        "";
      return esperado
        ? texto.includes("Cambios sin guardar")
        : texto.includes("Guardado") && !texto.includes("Cambios sin guardar");
    }, esperado);
  }
  const navegar = () =>
    page.evaluate(() =>
      window.dispatchEvent(
        new Event("cartelera:antes-de-navegar", { cancelable: true }),
      ),
    );
  async function tarea(nombre) {
    const menu = page.getByRole("navigation", {
      name: "Tareas de edición",
      includeHidden: true,
    });
    try {
      await menu.waitFor({ state: "attached", timeout: 7000 });
    } catch {
      throw Error(
        `Tarea ${nombre}; casos aprobados ${resultados.length}; errores UI: ${errores.join(" / ")}`,
      );
    }
    if (!(await menu.isVisible()))
      await page
        .locator("summary")
        .filter({ hasText: /Cambiar tarea|Elegir una tarea/ })
        .click();
    const tareas = await page.evaluate(
      async () => (await (await fetch("/api/panel/")).json()).tareas,
    );
    const id = tareas.find((t) => t.titulo === nombre)?.id;
    if (!id) throw Error("Falta tarea autorizada del fixture");
    const carga = page.waitForResponse((r) =>
      r.url().includes(`/api/panel/${id}/?`),
    );
    await menu.getByRole("button", { name: nombre, exact: true }).click();
    await carga;
    await page.locator(".admin-renglon").first().waitFor();
  }
  await page.goto(`${origen}/panel/`);
  await tarea("Grupos");
  await page.locator(".admin-lapiz").first().click();
  await panelPendiente(false);
  const nombre = page.locator("#panel-nombre"),
    original = await nombre.inputValue();
  await nombre.fill(`${original} MODIFICADO`);
  await panelPendiente(true);
  ok("Panel: modificación real sigue pendiente");
  const antes = dialogos.length;
  ok(
    "Panel: la navegación sigue protegida",
    (await navegar()) === false && dialogos.length === antes + 1,
  );
  await nombre.fill(original);
  await panelPendiente(false);
  ok("Panel: deshacer texto elimina el aviso falso");
  const sinCambios = dialogos.length;
  ok(
    "Panel: valores restaurados no piden descartar",
    (await navegar()) === true && dialogos.length === sinCambios,
  );
  const persona = page.locator("#panel-superintendente"),
    valor = await persona.inputValue();
  await persona.selectOption(valor);
  await panelPendiente(false);
  ok("Panel: mismo identificador seleccionado no cuenta como cambio");
  const activo = page.locator("#panel-activo"),
    marcado = await activo.isChecked();
  await activo.setChecked(!marcado);
  await panelPendiente(true);
  await activo.setChecked(marcado);
  await panelPendiente(false);
  ok("Panel: restaurar una casilla elimina el aviso");
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page.getByRole("button", { name: "Crear nuevo", exact: true }).click();
  await panelPendiente(false);
  await page.locator("#panel-nombre").fill("BORRADOR LOCAL");
  await panelPendiente(true);
  await page.locator("#panel-nombre").fill("");
  await panelPendiente(false);
  ok("Panel: creación vacía vuelve a su estado inicial");
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();

  await tarea("Campañas");
  await page.locator(".admin-lapiz").first().click();
  const territorios = page.locator("#panel-territorios input:checked");
  const territorio = territorios.first();
  if ((await territorios.count()) < 2)
    throw Error("Falta campaña ficticia con varios territorios");
  const etiqueta = await territorio.locator("..").innerText();
  const opcion = page
    .locator("#panel-territorios")
    .getByRole("checkbox", { name: etiqueta.trim(), exact: true });
  await opcion.uncheck();
  await panelPendiente(true);
  await opcion.check();
  await panelPendiente(false);
  ok("Panel: volver a elegir un territorio no genera cambios por su orden");
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();

  await tarea("Salidas y conductores");
  await page.locator(".admin-lapiz").first().click();
  const hora = page.locator("#panel-hora"),
    horaInicial = await hora.inputValue();
  await hora.fill(horaInicial.slice(0, 5));
  await panelPendiente(false);
  ok("Panel: hora equivalente sin segundos cero no genera aviso");
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  await page
    .getByRole("button", { name: "Usar como base", exact: true })
    .first()
    .click();
  await panelPendiente(true);
  ok("Panel: usar como base sigue siendo una creación pendiente");
  aceptar = true;
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  aceptar = false;

  await page.goto(`${origen}/?pendientes=predicacion#predicacion`);
  await page
    .getByRole("button", { name: "Editar semana y borradores", exact: true })
    .click();
  const semana = page.getByLabel("Semana (elige un día)");
  async function abrirSemana(fecha) {
    if ((await semana.inputValue()) === fecha) return;
    const carga = page.waitForResponse((r) =>
      r.url().includes(`desde=${fecha}`),
    );
    await semana.fill(fecha);
    await carga;
  }
  await abrirSemana("2026-11-02");
  await predPendiente(false);
  await page
    .getByRole("button", { name: "Editar salida 1", exact: true })
    .click();
  const notas = page
      .locator(".admin-edicion-salida")
      .getByLabel("Notas públicas"),
    nota = await notas.inputValue();
  await notas.fill(`${nota} MODIFICADO`);
  await predPendiente(true);
  ok("Predicación: modificación real sigue pendiente");
  await notas.fill(nota);
  await predPendiente(false);
  ok("Predicación: restaurar notas elimina el aviso falso");
  const sinDialogos = dialogos.length;
  ok(
    "Predicación: navegación libre al restaurar",
    (await navegar()) === true && dialogos.length === sinDialogos,
  );
  const horaSalida = page
      .locator(".admin-edicion-salida")
      .getByLabel("Hora", { exact: true }),
    h = await horaSalida.inputValue();
  await horaSalida.fill(h === "00:01" ? "00:02" : "00:01");
  await predPendiente(true);
  await horaSalida.fill(h);
  await predPendiente(false);
  ok("Predicación: hora equivalente no genera aviso");
  await page
    .getByRole("button", { name: "Cancelar edición", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Agregar salida", exact: true })
    .click();
  await predPendiente(true);
  await page
    .getByRole("button", { name: "Cancelar edición", exact: true })
    .click();
  await predPendiente(false);
  ok("Predicación: cancelar salida nueva restaura el estado limpio");
  const filasAntes = await page.locator(".salida-editor").count();
  await page
    .getByRole("button", { name: "Duplicar estructura de salida", exact: true })
    .first()
    .click();
  await predPendiente(true);
  await page
    .getByRole("button", { name: "Editar salida 1", exact: true })
    .click();
  await page
    .locator(".admin-edicion-salida")
    .getByLabel("Notas públicas")
    .fill("CAMBIO LOCAL");
  await page
    .getByRole("button", { name: "Cancelar edición", exact: true })
    .click();
  await predPendiente(true);
  ok("Predicación: cancelar un renglón no oculta otro pendiente");
  aceptar = true;
  await page
    .locator(`#salida-editor-${filasAntes}`)
    .getByRole("button", { name: "Quitar salida", exact: true })
    .click();
  aceptar = false;
  await predPendiente(false);
  ok("Predicación: quitar duplicado no guardado restaura el estado limpio");

  await abrirSemana("2027-03-01");
  await predPendiente(false);
  const getSemana = () =>
    page.evaluate(
      async () =>
        await (
          await fetch(
            "/api/editores/predicacion/?desde=2027-03-01&hasta=2027-03-07",
          )
        ).json(),
    );
  const inicial = await getSemana();
  if (!inicial.filas.length)
    throw Error("Falta borrador ficticio para guardado");
  await page
    .getByRole("button", { name: "Editar salida 1", exact: true })
    .click();
  const campo = page
    .locator(".admin-edicion-salida")
    .getByLabel("Notas públicas");
  await campo.fill(`NOTA FICTICIA PENDIENTES ${Date.now()}`);
  await predPendiente(true);
  let respuesta = page.waitForResponse((r) => r.request().method() === "POST");
  await page
    .getByRole("button", { name: "Guardar semana", exact: true })
    .click();
  ok("Predicación: guardado confirmado", (await respuesta).status() === 200);
  await predPendiente(false);
  ok("Predicación: guardar actualiza la base de comparación");
  await page
    .getByRole("button", { name: "Editar salida 1", exact: true })
    .click();
  await campo.fill(inicial.filas[0].notas);
  await predPendiente(true);
  respuesta = page.waitForResponse((r) => r.request().method() === "POST");
  await page
    .getByRole("button", { name: "Guardar semana", exact: true })
    .click();
  ok(
    "Predicación: nota ficticia inicial restaurada",
    (await respuesta).status() === 200,
  );
  await predPendiente(false);
  const previo = (await getSemana()).filas.length;
  aceptar = true;
  await page
    .locator("#salida-editor-0")
    .getByRole("button", { name: "Quitar salida", exact: true })
    .click();
  aceptar = false;
  await predPendiente(true);
  ok(
    "Predicación: quitar registro existente conserva el aviso",
    (await getSemana()).filas.length === previo,
  );
  aceptar = true;
  await abrirSemana("2026-11-02");
  aceptar = false;
  await predPendiente(false);
  ok(
    "Predicación: descartar el cambio local no elimina el registro del servidor",
    (await getSemana()).filas.length === previo,
  );
  for (const tipo of ["entre_semana", "publica"]) {
    await page.goto(
      `${origen}/?pendientes=directo-${tipo}#${tipo === "publica" ? "reunion-publica" : "entre-semana"}`,
    );
    await page.locator("summary").filter({ hasText: "Más fechas" }).click();
    await page.getByLabel("Desde", { exact: true }).fill("2026-11-01");
    await page.getByLabel("Hasta", { exact: true }).fill("2026-11-30");
    await page.getByRole("button", { name: "Consultar", exact: true }).click();
    await page.locator(".editar-registro button").first().click();
    await page.locator(".barra-editor").waitFor();
    if (tipo === "publica")
      await page.locator("#datos-programa-editor summary").click();
    const hora = page.getByLabel("Hora de inicio", { exact: true }),
      h = await hora.inputValue();
    await hora.fill(h === "00:01" ? "00:02" : "00:01");
    await predPendiente(true);
    await hora.fill(h);
    await predPendiente(false);
    ok(`${tipo}: apertura directa compara correctamente la hora equivalente`);
    if (tipo === "entre_semana") {
      await page
        .getByRole("button", {
          name: "Editar título del programa",
          exact: true,
        })
        .click();
      const titulo = page.getByRole("textbox", {
          name: "título del programa",
          exact: true,
        }),
        t = await titulo.inputValue();
      await titulo.fill(t + " CAMBIO");
      await predPendiente(true);
      await titulo.fill(t);
      await titulo.press("Enter");
      await predPendiente(false);
      ok("Vida y Ministerio: restaurar el título elimina el aviso");
      const revision = page.locator(".hoja-revision");
      if (!(await revision.evaluate((d) => d.open)))
        await revision.locator("summary").click();
      const puesto = revision.locator("select").first(),
        inicial = await puesto.inputValue();
      await puesto.selectOption(inicial === "unknown" ? "true" : "unknown");
      await predPendiente(true);
      ok("Vida y Ministerio: clasificación modificada sigue pendiente");
      await puesto.selectOption(inicial);
      await predPendiente(false);
      ok("Vida y Ministerio: restaurar clasificación elimina solo ese cambio");
    }
  }
  return resultados;
};
