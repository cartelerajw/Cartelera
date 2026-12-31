// Playwright CLI. Solo con una base local descartable y pdf_ocho_semanas().
async (page) => {
  const origen = "http://127.0.0.1:18749";
  if (!page.url().startsWith(origen + "/")) throw Error("Solo para el entorno de prueba");
  const sesion = await (await page.request.get(origen + "/api/sesion/")).json();
  if (sesion.usuario?.nombre !== "editor_guia_temporal") throw Error("Se requiere el editor ficticio");

  const ruta = origen + "/api/editores/reuniones/guia/";
  const dialogo = page.getByRole("dialog", { name: "Importar Guía (PDF)" });
  const boton = name => dialogo.getByRole("button", { name, exact: true });
  async function abrir() {
    await page.getByRole("button", { name: "Importar Guía (PDF)" }).click();
    await dialogo.getByLabel(/Guía en PDF/).setInputFiles("output/playwright/mwb_S_202703-ficticio.pdf");
    await boton("Analizar Guía").click();
    await dialogo.getByText("8 semanas reconocidas").waitFor();
  }
  async function revisarAnchos(estado) {
    for (const width of [320, 390, 1280]) {
      await page.setViewportSize({ width, height: 844 });
      const cabe = await dialogo.locator(".guia-acciones").evaluate(el =>
        el.scrollWidth <= el.clientWidth + 1 && el.getBoundingClientRect().bottom <= window.innerHeight);
      if (!cabe) throw Error(estado + " fuera de pantalla a " + width);
      if (width !== 320) await page.screenshot({ path: "output/playwright/guia-" + estado + "-" + width + ".png" });
    }
  }

  await page.goto(origen + "/#entre-semana");
  await page.reload();
  // Primero se pierde la solicitud. Después se pierde solo la respuesta de una creación real.
  for (const guardar of [false, true]) {
    await abrir();
    await dialogo.getByLabel("Minutos de la canción intermedia").fill("3");
    await dialogo.getByLabel("Día habitual").selectOption({ label: "Martes" });
    // Dejar que el navegador envíe el multipart original, incluido el archivo local.
    await page.evaluate(guardar => {
      const enviar = window.fetch;
      const prueba = window.pruebaGuia = { envios: 0, consultas: 0, restaurar: () => { window.fetch = enviar; } };
      const espera = new Promise(resolve => { prueba.liberar = resolve; });
      window.fetch = async (url, opciones) => {
        if (url === "/api/editores/reuniones/guia/" && opciones?.body instanceof FormData) {
          if (opciones.body.has("archivo")) {
            prueba.envios++;
            if (guardar && prueba.envios === 1) prueba.estado = (await enviar(url, opciones)).status;
            await espera;
            throw new TypeError("Corte de conexión simulado");
          }
          prueba.consultas++;
          if (prueba.vencida) return Response.json({ detail: "Revisión vencida" }, { status: 400 });
        }
        return enviar(url, opciones);
      };
    }, guardar);
    try {
      await boton("Crear 8 borradores").click();
      await dialogo.getByText("Guardando 8 borradores…").waitFor();
      await dialogo.getByRole("progressbar").waitFor();
      await page.keyboard.press("Escape");
      if (!await dialogo.getByLabel("Día habitual").isDisabled()) throw Error("La selección cambió");
      if (guardar) await revisarAnchos("guardando");
      await page.evaluate(() => window.pruebaGuia.liberar());
      if (guardar) {
        await dialogo.getByText("Se crearon 8 borradores.").waitFor({ timeout: 10000 });
        const { estado, consultas } = await page.evaluate(() => window.pruebaGuia);
        if (estado !== 201 || consultas !== 1) throw Error("No se recuperó la respuesta perdida");
        if (await boton("Asignar participantes").count() !== 8) throw Error("Faltan reuniones");
        await boton("Listo").click();
      } else {
        const comprobar = boton("Comprobar guardado");
        await comprobar.waitFor({ timeout: 15000 });
        await revisarAnchos("pendiente");
        const verificacion = page.waitForResponse(r => r.url() === ruta);
        await comprobar.click();
        if ((await verificacion).status() !== 202 || await page.evaluate(() => window.pruebaGuia.consultas) !== 4)
          throw Error("Comprobación incorrecta");
        await page.evaluate(() => { window.pruebaGuia.vencida = true; });
        await comprobar.click();
        await dialogo.getByText(/Ya no se puede comprobar el guardado/).waitFor();
        if (await comprobar.count()) throw Error("La revisión ya venció");
        await boton("Cerrar").click();
      }
      if (await page.evaluate(() => window.pruebaGuia.envios) !== 1) throw Error("Se volvió a enviar el archivo");
    } finally {
      await page.evaluate(() => {
        window.pruebaGuia.liberar();
        window.pruebaGuia.restaurar();
        delete window.pruebaGuia;
      });
    }
  }
  await page.reload();
  await abrir();
  if (await dialogo.locator(".guia-semana input[type=checkbox]:disabled").count() !== 8 ||
      await dialogo.getByRole("button", { name: /Crear/ }).count()) throw Error("Se pueden duplicar semanas");
  await boton("Listo").click();
  return "Ocho borradores confirmados tras el corte, sin reenvío del PDF";
}
