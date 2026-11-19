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
    const tareas = await page.evaluate(
      async () => (await (await fetch("/api/panel/")).json()).tareas,
    );
    ok(`${ancho}: están disponibles las 18 tareas`, tareas.length === 18);
    for (const tarea of tareas) {
      const menu = page.locator('nav[aria-label="Tareas de edición"]');
      const boton = menu.getByRole("button", {
        name: tarea.titulo,
        exact: true,
        includeHidden: true,
      });
      await boton.waitFor({ state: "attached" });
      if (!(await boton.isVisible()))
        await page
          .locator("summary")
          .filter({ hasText: /Cambiar tarea|Elegir una tarea/ })
          .click();
      const carga = page.waitForResponse((r) =>
        r.url().includes(`/api/panel/${tarea.id}/?`),
      );
      await boton.click();
      await carga;
      await page.locator(".admin-renglon").first().waitFor();
      ok(
        `${ancho}/${tarea.id}: lectura sin desbordamiento`,
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await page.locator(".admin-lapiz").first().click();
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
    }
  }
  ok("Ninguna escritura", escrituras === 0);
  return resultados;
};
