// Contexto técnico ficticio autenticado; no escribe registros.
async (page) => {
  const origen = new URL(page.url()).origin;
  if (origen !== "http://127.0.0.5:18005") throw Error("Solo cierre aislado");
  const resultados = [];
  let escrituras = 0;
  const ok = (caso, valor) => {
    if (!valor) throw Error(caso);
    resultados.push({ caso, resultado: "APROBADO" });
  };
  page.on("request", (r) => {
    if (["POST", "PUT", "DELETE", "PATCH"].includes(r.method())) escrituras++;
  });
  for (const ancho of [390, 320]) {
    await page.setViewportSize({ width: ancho, height: 844 });
    await page.goto(`${origen}/panel/?movil=${ancho}`);
    const menus = page.locator('nav[aria-label="Tareas de edición"], nav[aria-label="Herramientas adicionales"]');
    await menus.first().waitFor({ state: "attached" });
    const tareas = await page.evaluate(
      async () => (await (await fetch("/api/panel/")).json()).tareas,
    );
    const adicionales = page.locator('nav[aria-label="Herramientas adicionales"]');
    const tieneAdicionales = (await adicionales.count()) > 0;
    const disponibles = tareas.filter((t) => t.id !== "exhibidores");
    const volver = page.getByRole("button", { name: /Volver a Administración/ });
    ok(`${ancho}: el menú muestra cada tarea disponible una sola vez`,
      (await menus.getByRole("button", { includeHidden: true }).count()) === disponibles.length,
    );
    if (tieneAdicionales) {
      const principales = page.locator('nav[aria-label="Tareas de edición"]');
      const secundarias = ["reuniones", "partes", "asignaciones", "salidas", "limpieza", "territorios", "manzanas"];
      const esperados = disponibles.filter((t) => !secundarias.includes(t.id) && (t.editar || t.crear));
      ok(`${ancho}: solo las tareas habituales editables están a la vista`,
        (await principales.getByRole("button").count()) === esperados.length &&
        (await Promise.all(esperados.map((t) => principales.getByRole("button", { name: t.titulo, exact: true }).isVisible()))).every(Boolean),
      );
      ok(`${ancho}: Más herramientas comienza cerrado`,
        (await adicionales.locator("xpath=ancestor::details[1]").getAttribute("open")) === null,
      );
      ok(`${ancho}: los turnos de exhibidores quedan fuera del menú`,
        (await menus.getByRole("button", { name: "Turnos de exhibidores", exact: true, includeHidden: true }).count()) === 0,
      );
    }
    for (const tarea of disponibles) {
      const boton = menus.getByRole("button", {
        name: tarea.titulo,
        exact: true,
        includeHidden: true,
      });
      await boton.waitFor({ state: "attached" });
      const resumen = boton.locator("xpath=ancestor::details[not(@open)][1]/summary");
      if (await resumen.count()) await resumen.click();
      const carga = page.waitForResponse((r) =>
        r.url().includes(`/api/panel/${tarea.id}/?`),
      );
      await boton.click();
      const datos = await (await carga).json();
      if (datos.registros.length) await page.locator(".admin-renglon").first().waitFor();
      else await page.getByText("No hay registros.", { exact: false }).waitFor();
      ok(
        `${ancho}/${tarea.id}: lectura sin desbordamiento`,
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      if (datos.registros.length && tarea.editar) await page.locator(".admin-lapiz").first().click();
      else if (tarea.crear) await page.getByRole("button", { name: tarea.id === "personas" ? "Agregar persona" : tarea.id === "nombramientos" ? "Crear nombramiento" : "Crear nuevo", exact: true }).click();
      else {
        await volver.click();
        continue;
      }
      await page.locator(".panel-formulario").waitFor();
      ok(
        `${ancho}/${tarea.id}: edición sin desbordamiento`,
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.getByRole("button", { name: "Cancelar", exact: true }).click();
      await page.locator(".panel-formulario").waitFor({ state: "hidden" });
      ok(`${ancho}/${tarea.id}: cancelación disponible`, true);
      await volver.click();
    }
  }
  ok("Ninguna escritura", escrituras === 0);
  return resultados;
};
