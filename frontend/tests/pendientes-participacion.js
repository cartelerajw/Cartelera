// Playwright CLI con sesión de Administración o de consulta de salidas en una base ficticia.
// Tres programas de mañana tienen un rechazo y una tarea pendiente cada uno.
// Otras dos salidas con rechazo están a 10 y 35 días. No se guarda ninguna edición.
async base => {
  const origen = "http://127.0.0.1:18771";
  const verificar = (ok, motivo) => { if (!ok) throw Error(motivo); };
  verificar(new URL(base.url()).origin === origen, "Solo prueba local");
  const contexto = await base.context().browser().newContext({storageState: await base.context().storageState()});
  try {
    const p = await contexto.newPage();
    p.setDefaultTimeout(8500);
    const usuario = (await (await p.request.get(origen + "/api/sesion/")).json()).usuario?.nombre;
    const admin = usuario === "responsable_ficticio";
    verificar(admin || usuario === "solo_consulta_ficticio", "Falta una cuenta ficticia");
    const errores = [];
    p.on("pageerror", e => errores.push(e.message));
    await contexto.route("**/*", r => {
      const req = r.request();
      if (req.url().startsWith(origen + "/") &&
          (req.method() === "GET" || /^\/api\/editores\/(reuniones|predicacion)\/coincidencias\/$/.test(new URL(req.url()).pathname))) {
        return r.continue();
      }
      errores.push(req.method() + " inesperado");
      return r.abort();
    });
    const panel = p.locator(".pendientes-panel");
    const filas = panel.locator("article");
    const boton = (l, name) => l.getByRole("button", {name, exact:true});
    const periodo = panel.getByLabel("Período de pendientes");
    const filtro = panel.getByLabel("Filtrar pendientes por área");
    const totales = async extra => {
      const proximas = admin ? 3 : 1;
      await boton(panel, (proximas + extra) + " Necesitan reemplazo").waitFor();
      await boton(panel, proximas + " Por confirmar Próximas 48 h").waitFor();
      await p.locator('.pendientes-panel[aria-busy="false"]').waitFor();
    };
    await p.goto(origen + "/panel/");
    await totales(1);
    await periodo.selectOption("90");
    await totales(2);
    await periodo.selectOption("7");
    await totales(0);
    await panel.getByRole("button", {name:/Por confirmar/}).click();
    verificar(await filas.count() === (admin ? 3 : 1), "Confirmaciones por área");
    verificar(!await boton(panel, "Gestionar reemplazo").count(), "Edición fuera de contexto");
    await panel.getByRole("button", {name:/Necesitan reemplazo/}).click();
    for (const width of [1280, 768, 390, 320]) {
      await p.setViewportSize({width, height:850});
      await p.evaluate(() => document.fonts.ready);
      verificar(await panel.evaluate(r => [r, ...r.querySelectorAll("button, article")].every(
        n => n.scrollWidth <= n.clientWidth + 1)), "Desborde a " + width);
      if (admin) await panel.screenshot({path:"output/playwright/pendientes-respuestas-" + width + ".png"});
    }
    await p.setViewportSize({width:1280, height:860});
    for (const area of admin ? ["Reunión Pública", "Predicación", "Exhibidores"] : ["Predicación"]) {
      if (admin) await filtro.selectOption({label:area});
      verificar(await filas.count() === 1 && (await filas.innerText()).includes(area), "Área " + area);
      verificar(!(await panel.innerText()).includes("Ana de Prueba"), "Nombre en el resumen");
      await boton(filas, "Ver respuestas").click();
      const dialogo = p.getByRole("dialog", {name:"Respuestas de participación"});
      await dialogo.locator(".respuestas-rechazado").getByText("Ana de Prueba").waitFor();
      await dialogo.locator(".respuestas-pendiente").getByText("Luz de Prueba").waitFor();
      const recarga = p.waitForResponse(r => r.url().includes("/api/panel/pendientes/"));
      await p.keyboard.press("Escape");
      verificar((await recarga).ok(), "Actualizar al cerrar respuestas");
      await totales(0);
      const gestionar = boton(filas, "Gestionar reemplazo");
      if (!admin) {
        verificar(!await gestionar.count() && !await filtro.count(), "Acción ajena al permiso");
        continue;
      }
      await gestionar.click();
      await p.locator("#editor-pendiente input[type=date]").first().waitFor();
      await boton(p, area === "Exhibidores" ? "← Volver a pendientes" : "← Volver al panel").click();
      await totales(0);
      verificar(await filtro.inputValue() === area, "Conservar filtro de " + area);
    }
    verificar(!errores.length, errores.join());
    return usuario + " · períodos, permisos, respuestas y navegación verificados";
  } finally {
    await contexto.close();
  }
}
