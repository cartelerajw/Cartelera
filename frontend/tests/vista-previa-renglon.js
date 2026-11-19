// playwright-cli run-code: página ya autenticada del entorno ficticio independiente.
// No guarda ni publica: solo consulta y solicita vista previa al servidor real.
async (page) => {
  const origen = new URL(page.url()).origin;
  if (origen !== "http://127.0.0.4:18004")
    throw Error("Solo entorno ficticio independiente");
  page.on("dialog", (d) => d.accept());
  const resultados = [];
  const ok = (caso, valor) => {
    if (!valor) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  const escrituras = [];
  page.on("request", (r) => {
    const esPrevia =
      r.url().endsWith("/previsualizar/") ||
      (r.url().endsWith("/api/editores/predicacion/") &&
        r.method() === "POST" &&
        r.postDataJSON().accion === "previsualizar");
    if (
      r.method() === "PUT" ||
      r.method() === "DELETE" ||
      (r.method() === "POST" && !esPrevia)
    )
      escrituras.push(r.url());
  });
  const documento = (id) =>
    page.evaluate(
      async (id) =>
        await (await fetch(`/api/editores/reuniones/${id}/`)).json(),
      id,
    );

  for (const tipo of ["entre_semana", "publica"]) {
    for (const estado of ["borrador", "publicado"]) {
      await page.goto(
        `${origen}/?prueba-previa=${tipo}-${estado}#${tipo === "publica" ? "reunion-publica" : "entre-semana"}`,
      );
      await page
        .getByRole("button", {
          name: "Ver borradores y programas",
          exact: true,
        })
        .click();
      const titulo = `UAT-${tipo}-${estado}`;
      const lista = await page.evaluate(
        async (tipo) =>
          await (await fetch(`/api/editores/reuniones/?tipo=${tipo}`)).json(),
        tipo,
      );
      const registro = lista.registros.find((r) => r.titulo === titulo);
      if (!registro) throw Error("Falta fixture de reunión");
      const antes = await documento(registro.id);
      await page
        .locator(".editor-programa article.programa")
        .filter({
          has: page.getByRole("heading", { name: titulo, exact: true }),
        })
        .getByRole("button", { name: "Editar", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Editar actividad 2", exact: true })
        .click();
      const fila = page.locator("#actividad-editor-1");
      const marca = "CAMBIO LOCAL PARA VISTA PREVIA";
      if (tipo === "entre_semana") {
        await fila
          .getByRole("button", {
            name: "Editar tema de actividad 2",
            exact: true,
          })
          .click();
        const tema = fila.getByRole("textbox", {
          name: "tema de actividad 2",
          exact: true,
        });
        await tema.fill(marca);
        await tema.press("Enter");
      } else
        await fila
          .getByRole("textbox", { name: "Tema del discurso", exact: true })
          .fill(marca);

      for (let vuelta = 1; vuelta <= 2; vuelta++) {
        await page
          .getByRole("button", { name: "Vista previa", exact: true })
          .click();
        const volver = page.getByRole("button", {
          name: "Volver a editar",
          exact: true,
        });
        await volver.waitFor();
        ok(
          `${tipo}/${estado}: preview ${vuelta} muestra el cambio local`,
          (await page.locator(".programa").allTextContents()).some((t) =>
            t.includes(marca),
          ),
        );
        await volver.click();
        await fila
          .getByRole("button", { name: "Cancelar edición", exact: true })
          .waitFor();
        await page.waitForFunction(
          () => !!document.activeElement?.closest("#actividad-editor-1"),
        );
        ok(
          `${tipo}/${estado}: retorno ${vuelta} conserva edición y foco`,
          true,
        );
      }
      await fila
        .getByRole("button", { name: "Cancelar edición", exact: true })
        .click();
      await fila
        .getByRole("button", { name: "Editar actividad 2", exact: true })
        .waitFor();
      ok(
        `${tipo}/${estado}: Cancelar restaura el tema original`,
        (await fila.innerText()).includes(antes.partes[1].titulo) &&
          !(await fila.innerText()).includes(marca),
      );
      ok(
        `${tipo}/${estado}: no se modificó el documento del servidor`,
        JSON.stringify(await documento(registro.id)) === JSON.stringify(antes),
      );
      await page
        .getByRole("button", { name: "Vista previa", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Volver a editar", exact: true })
        .click();
      await page.waitForFunction(() =>
        document.activeElement?.classList.contains("barra-editor"),
      );
      ok(
        `${tipo}/${estado}: retorno sin renglón enfoca la barra de trabajo`,
        true,
      );
    }
  }
  for (const caso of ["existente", "nueva"]) {
    await page.goto(`${origen}/?prueba-previa=predicacion-${caso}#predicacion`);
    await page
      .getByRole("button", { name: "Editar semana y borradores", exact: true })
      .click();
    await page.locator(".barra-editor").waitFor();
    const fecha = caso === "existente" ? "2026-11-02" : "2030-01-07";
    const semana = page.getByLabel("Semana (elige un día)");
    if ((await semana.inputValue()) !== fecha) {
      const carga = page.waitForResponse((r) =>
        r.url().includes(`/api/editores/predicacion/?desde=${fecha}`),
      );
      await semana.fill(fecha);
      await carga;
    }
    const getPeriodo = () =>
      page.evaluate(async (desde) => {
        const hasta = new Date(Date.parse(desde + "T00:00:00Z") + 6 * 86400000)
          .toISOString()
          .slice(0, 10);
        return await (
          await fetch(
            `/api/editores/predicacion/?desde=${desde}&hasta=${hasta}`,
          )
        ).json();
      }, fecha);
    const antes = await getPeriodo();
    if (caso === "nueva")
      await page
        .getByRole("button", { name: "Agregar salida", exact: true })
        .click();
    else
      await page
        .getByRole("button", { name: "Editar salida 1", exact: true })
        .click();
    const indice = caso === "nueva" ? antes.filas.length : 0;
    const fila = page.locator(`#salida-editor-${indice}`);
    if (caso === "nueva") {
      await fila.getByLabel("Hora", { exact: true }).fill("10:00");
      await fila
        .getByRole("combobox", { name: "Modalidad", exact: true })
        .selectOption("telefonica");
    }
    await fila
      .getByLabel("Notas públicas")
      .fill("CAMBIO LOCAL PARA VISTA PREVIA");
    for (let vuelta = 1; vuelta <= 2; vuelta++) {
      await page
        .getByRole("button", { name: "Vista previa", exact: true })
        .click();
      await page
        .getByRole("button", { name: "Volver a editar", exact: true })
        .waitFor();
      await page
        .locator(".programa")
        .filter({ hasText: "CAMBIO LOCAL PARA VISTA PREVIA" })
        .first()
        .waitFor();
      ok(
        `predicacion/${caso}: preview ${vuelta} muestra el cambio`,
        (await page.locator(".programa").allTextContents()).some((t) =>
          t.includes("CAMBIO LOCAL PARA VISTA PREVIA"),
        ),
      );
      await page
        .getByRole("button", { name: "Volver a editar", exact: true })
        .click();
      await fila
        .getByRole("button", { name: "Cancelar edición", exact: true })
        .waitFor();
      await page.waitForFunction(
        (indice) =>
          !!document.activeElement?.closest(`#salida-editor-${indice}`),
        indice,
      );
      ok(
        `predicacion/${caso}: retorno ${vuelta} conserva nota y foco`,
        (await fila.getByLabel("Notas públicas").inputValue()) ===
          "CAMBIO LOCAL PARA VISTA PREVIA",
      );
    }
    await fila
      .getByRole("button", { name: "Cancelar edición", exact: true })
      .click();
    if (caso === "nueva") {
      await fila.waitFor({ state: "hidden" });
      ok(
        "predicacion/nueva: Cancelar retira solo el renglón local",
        (await page.locator(".salida-editor").count()) === antes.filas.length,
      );
    } else {
      await fila
        .getByRole("button", { name: "Editar salida 1", exact: true })
        .waitFor();
      ok(
        "predicacion/existente: Cancelar restaura notas",
        !(await fila.innerText()).includes("CAMBIO LOCAL PARA VISTA PREVIA"),
      );
    }
    ok(
      `predicacion/${caso}: servidor intacto`,
      JSON.stringify(await getPeriodo()) === JSON.stringify(antes),
    );
    await page
      .getByRole("button", { name: "Vista previa", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Volver a editar", exact: true })
      .click();
    await page.waitForFunction(
      () => !!document.activeElement?.closest(".barra-editor"),
    );
    ok(`predicacion/${caso}: retorno sin renglón enfoca acciones`, true);
  }
  ok(
    "Ninguna escritura ni publicación en las pruebas",
    escrituras.length === 0,
  );
  return resultados;
};
