// Playwright con PostgreSQL descartable, editor sin permisos de administración
// y una única ficha «Participante ficticio». El PDF se recibe por ruta local.
import assert from "node:assert/strict";

export async function probarGuia(page, archivo) {
  const { hostname, origin } = new URL(page.url());
  assert.equal(hostname, "127.0.0.1");
  const sesion = await (await page.request.get(origin + "/api/sesion/")).json();
  assert.equal(sesion.usuario?.nombre, "editor_guia_temporal");
  const ruta = origin + "/api/editores/reuniones/guia/";
  const boton = (raiz, name) => raiz.getByRole("button", { name, exact: true });
  const dialogo = page.getByRole("dialog", { name: "Importar Guía (PDF)" });
  const filas = dialogo.locator(".guia-semana");
  async function analizar(raiz) {
    await raiz.getByLabel(/Guía en PDF/).setInputFiles(archivo);
    assert.equal(await raiz.getByLabel("Año de la Guía").inputValue(), "2027");
    const respuesta = page.waitForResponse(r => r.url() === ruta);
    await boton(raiz, "Analizar Guía").click();
    const r = await respuesta;
    assert.equal(r.status(), 200);
    const { semanas } = await r.json();
    assert.deepEqual(semanas.map(s => s.paginas), [[2, 3], [4, 5], [6, 7], [10], [11], [12, 16], [13], [14, 15]]);
    assert.equal(semanas.flatMap(s => s.partes).filter(p => /^\d+\./.test(p.titulo)).length, 69);
    assert.ok(semanas.flatMap(s => s.partes).flatMap(p => p.asignaciones).every(a => a.persona === null));
    return semanas;
  }
  async function abrirLote() {
    await boton(page, "Importar Guía (PDF)").click();
    const semanas = await analizar(dialogo);
    await dialogo.getByText(/Del 22\/03\/2027 al 28\/03\/2027/).waitFor();
    assert.equal(await filas.count(), 8);
    return semanas;
  }

  await page.goto(origin + "/#entre-semana");
  await boton(page, "Nuevo programa").click();
  await page.getByText("Precargar desde la Guía (PDF)", { exact: true }).click();
  assert.ok((await analizar(page)).every(s => !s.existentes.length));
  await page.getByLabel("Semana de la Guía").selectOption("5");
  await boton(page, "Preparar esta semana en el editor").click();
  assert.equal(await page.getByLabel("Referencia semanal").inputValue(), "EZEQUIEL 35, 36");
  page.once("dialog", d => d.accept());
  await page.locator("#volver-editor-reunion").click();

  assert.ok((await abrirLote()).every(s => !s.existentes.length));
  for (const width of [320, 390, 1280]) {
    await page.setViewportSize({ width, height: 844 });
    assert.ok(await dialogo.locator(".guia-contenido").evaluate(el => el.scrollWidth <= el.clientWidth + 1));
  }
  await dialogo.getByLabel(/Todas las semanas/).uncheck();
  assert.ok(await boton(dialogo, "Crear 0 borradores").isDisabled());
  await filas.first().getByRole("checkbox").check();
  await boton(dialogo, "Crear 1 borrador").waitFor();
  await boton(dialogo, "Cancelar").click();
  assert.ok((await abrirLote()).every(s => !s.existentes.length));
  await dialogo.getByLabel("Día habitual").selectOption({ label: "Miércoles" });
  await dialogo.getByLabel("Hora habitual").fill("20:00");
  await dialogo.getByLabel("Minutos de la canción intermedia").fill("3");
  const fecha = filas.first().locator("input[type=date]");
  assert.equal(await fecha.inputValue(), "2027-03-03");
  await fecha.fill("2027-03-08");
  assert.ok(await boton(dialogo, "Crear 8 borradores").isDisabled());
  await fecha.fill("2027-03-04");
  await filas.first().locator("input[type=time]").fill("18:45");
  await filas.nth(5).locator(".guia-partes > summary").click();
  await filas.nth(5).getByText(/Canción 10 · 3 min/).waitFor();
  const alta = page.waitForResponse(r => r.url() === ruta);
  await boton(dialogo, "Crear 8 borradores").click();
  assert.equal((await alta).status(), 201);
  await dialogo.getByText("Se crearon 8 borradores.").waitFor();
  await boton(dialogo, "Asignar participantes").first().click();
  await page.getByRole("button", { name: /Siguiente puesto sin persona/ }).click();
  await page.waitForFunction(() => document.activeElement?.matches("#puesto-editor-1-0 input[role=combobox]"));
  await page.locator("#puesto-editor-1-0 input").fill("Participante ficticio");
  await page.getByRole("option", { name: "Participante ficticio", exact: true }).click();
  const edicion = page.waitForResponse(r => r.request().method() === "PUT" && r.url().includes("/api/editores/reuniones/"));
  await boton(page, "Guardar cambios").first().click();
  assert.equal((await (await edicion).json()).estado, "borrador");
  await page.reload();
  assert.ok((await abrirLote()).every(s => s.existentes.length === 1));
  assert.equal(await filas.locator("input[type=checkbox]:disabled").count(), 8);
  assert.equal(await dialogo.getByRole("button", { name: /Crear/ }).count(), 0);
  await boton(dialogo, "Listo").click();
}
