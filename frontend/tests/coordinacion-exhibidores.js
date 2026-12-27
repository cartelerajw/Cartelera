// Continuación de exhibidores.js con sesión ficticia nueva en el mismo entorno descartable.
async page => {
  if (new URL(page.url()).origin !== "http://127.0.0.1:62439") throw Error("Solo para PostgreSQL descartable");
  const sesion = await page.evaluate(async () => (await (await fetch("/api/sesion/")).json()).usuario?.nombre);
  if (sesion !== "prueba_turnos") throw Error("Sesión de prueba requerida");
  const boton = name => page.getByRole("button", { name, exact: true });
  page.setDefaultTimeout(4500);
  const campo = name => ["Sustituto", "Asistencia del sustituto", "Trato", "Avisar a través de", "Repetir"].includes(name)
    ? page.getByRole("combobox", { name, exact: true }) : page.getByLabel(name, {exact:true});
  const cabe = async () => {
    for (const width of [1280,390,320]) {
      await page.setViewportSize({width,height:844});
      if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth ||
          [...document.querySelectorAll("dialog[open]")].some(d => d.scrollWidth > d.clientWidth))) throw Error("Desborde " + width);
    }
  };
  await page.goto("http://127.0.0.1:62439/#exhibidores");
  await boton("Por punto").click();
  await page.locator("summary").filter({hasText:"Punto de prueba"}).click();
  await boton("Coordinar").first().click();
  await campo("No va").check();
  await campo("Sustituto").selectOption({ label:"Ensayo 03" });
  await campo("Asistencia del sustituto").selectOption({label:"Fue"});
  await campo("Mostrar aviso de lluvia en este turno").check();
  await cabe();
  await boton("Confirmar cambios en la cartelera pública").click();
  await page.locator(".ex-punto").filter({hasText:"Ensayo 03"}).waitFor();
  await boton("Disponibilidad").click();
  await page.getByRole("dialog").getByRole("textbox").waitFor();
  await boton("Cerrar").click();
  await boton("Hermanos").click();
  await boton("Agregar persona").click();
  const nueva = "Alta de ensayo " + Date.now();
  await campo("Nombre").fill(nueva);
  await boton("Guardar").click();
  await page.getByText(nueva, { exact: true }).waitFor();
  await campo("Buscar participantes").fill("Ensayo 03");
  await boton("Editar contacto").click();
  await campo("Trato").selectOption("hermana");
  await campo("Avisar a través de").selectOption({label:"Ensayo 02"});
  await page.getByRole("textbox", {name:"Nota interna"}).fill("Solo ensayo privado");
  await boton("Guardar").click();
  await page.getByText("Contacto guardado.").waitFor();
  await boton("Avisos").click();
  await boton("Aviso de lluvia").click();
  await page.getByText(/Avisar a través de Ensayo 02/).waitFor();
  await campo("Ya avisé").click();
  await page.getByText("1 de 1 avisados").waitFor();
  await cabe();
  await page.reload();
  await boton("Avisos").click();
  await boton("Aviso de lluvia").click();
  await page.getByText("1 de 1 avisados").waitFor();
  await boton("Especial").click();
  await boton("+ Nuevo evento especial").click();
  await campo("Nombre del evento especial").fill("Evento de ensayo");
  await campo("Repetir").selectOption("semanal");
  const fecha = await campo("Fecha").inputValue();
  await campo("Repetir hasta").fill(new Date(Date.parse(fecha)+14*86400000).toISOString().slice(0,10));
  await campo("Desde").fill("16:00");
  await campo("Hasta").fill("17:00");
  await boton("+ Otro horario").click();
  await campo("Desde · horario 2").fill("17:00");
  await campo("Hasta · horario 2").fill("18:00");
  await page.locator("#lugar-1").selectOption({label:"Punto de prueba"});
  await cabe();
  await boton("Guardar 6 borradores").click();
  await boton("Revisar borradores para publicar").click();
  const checks = page.getByRole("checkbox", {name:/Seleccionar para publicar/});
  await checks.first().waitFor();
  for (const check of await checks.all()) await check.check();
  await boton("Publicar seleccionados (6)").click();
  await boton("Confirmar publicación").click();
  await page.getByText("Se publicaron 6 borradores.").waitFor();
  await boton("Volver a esta sección").click();
  await page.context().clearCookies();
  await page.reload();
  await boton("Especial").click();
  await page.getByText("0 de 24 plazas asignadas").waitFor();
  if (await boton("Avisos").count() || await boton("Coordinar").count() || await boton("Hermanos").count()) throw Error("Controles privados");
  await cabe();
  return "Sustitución, asistencia, lluvia, agenda, avisos, evento de 3 fechas y 2 horarios, privacidad y anchos verificados";
}
