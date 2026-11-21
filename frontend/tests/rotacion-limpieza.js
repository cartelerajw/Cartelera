// playwright-cli run-code --filename, página autenticada del entorno ficticio .8.
// No carga credenciales, no publica y no guarda asignaciones.
async (page) => {
  const origin = new URL(page.url()).origin;
  if (origin !== "http://127.0.0.8:18008") throw Error("Solo rotación ficticia aislada");
  const results = [];
  const ok = (caso, condition = true) => {
    if (!condition) throw Error(caso);
    results.push({ caso, resultado: "APROBADO" });
  };
  page.on("dialog", (dialog) => dialog.accept());
  const load = page.waitForResponse((r) => new URL(r.url()).pathname === "/api/panel/");
  await page.goto(origin + "/panel/");
  await load;
  const nav = page.getByRole("navigation", { name: "Tareas de edición" });
  if (!(await nav.isVisible())) {
    await page.locator("summary").filter({ hasText: "Elegir una tarea" }).click();
  }
  await nav.getByRole("button", { name: "Semanas de limpieza", exact: true }).click();
  await page.getByRole("button", { name: "Crear nuevo", exact: true }).waitFor();
  const data = async () => (await page.request.get(origin + "/api/panel/limpieza/")).json();
  const before = await data();
  await page.getByRole("button", { name: "Crear nuevo", exact: true }).click();
  for (const [fecha, grupo, fin] of [
    ["2026-11-23", "Grupo 2", "2026-11-29"],
    ["2026-11-30", "Grupo 3", "2026-12-06"],
    ["2026-12-28", "Grupo 2", "2027-01-03"],
    ["2026-11-09", "Grupo 5", "2026-11-15"],
  ]) {
    const response = page.waitForResponse((r) => r.url().includes("proponer_semana=" + fecha));
    await page.locator("#panel-inicio").fill(fecha);
    ok("Consulta " + fecha, (await response).status() === 200);
    await page.getByText("Propuesta del ciclo: " + grupo + ".", { exact: false }).waitFor();
    const expected = before.grupos_limpieza.find((g) => g.nombre === grupo);
    await page.waitForFunction((id) => document.querySelector("#panel-grupo")?.value === String(id), expected.id);
    ok("Domingo " + fin, (await page.locator("#panel-fin").inputValue()) === fin);
  }
  const manual = before.grupos_limpieza.find((g) => g.nombre === "Grupo 1");
  await page.locator("#panel-grupo").selectOption(String(manual.id));
  await page.getByText("Selección manual para esta semana", { exact: false }).waitFor();
  await page.getByRole("button", { name: "Cancelar", exact: true }).click();
  ok("Cancelar conserva todas las asignaciones", JSON.stringify((await data()).registros) === JSON.stringify(before.registros));
  return results;
};
