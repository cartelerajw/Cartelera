// Usar exclusivamente con el servidor descartable y las fichas ficticias del ensayo CSV.
async (page, librosDePrueba = {}) => {
  const origen = new URL(page.url()).origin;
  if (new URL(origen).hostname !== "127.0.0.1") throw Error("Solo ensayo local");
  const sesion = await page.evaluate(async () => (await (await fetch("/api/sesion/")).json()).usuario);
  if (sesion?.nombre !== "ensayo_csv_temporal") throw Error("Requiere una cuenta descartable");
  page.setDefaultTimeout(8000);
  const casos = [
    ["exhibidores", [{inicio:"10:00", fin:"12:00", lugar:"Punto ficticio", participantes:"Persona ficticia"},
      {inicio:"10:00", fin:"12:00", lugar:"Segundo punto"}]],
    ["predicacion", [{hora:"09:30", modalidad:"presencial", encuentro:"Esquina de prueba"}]],
    ["entre-semana", [{hora:"19:30", tema:"Parte de prueba", minutos:"3", rol:"Lector"},
      {hora:"19:30", tema:"Segunda actividad", tipo:"lectura"}]],
    ["reunion-publica", [{hora:"10:00", discurso:"Prueba", cantico:"10", orador_invitado:"Visita ficticia"}]],
  ];
  for (const [seccion, filas] of casos) {
    await page.goto(origen + "/#" + seccion);
    const boton = page.getByRole("button", {name:"Importar planilla", exact:true});
    await boton.click();
    const dialogo = page.getByRole("dialog");
    const excel = page.waitForEvent("download");
    await dialogo.getByText("Descargar plantilla de Excel (.xlsx)").click();
    const libro = await excel;
    if (libro.suggestedFilename() !== "plantilla-" + seccion + ".xlsx") throw Error("Plantilla Excel errónea");
    const partes = [];
    for await (const bytes of await libro.createReadStream()) partes.push(bytes);
    await dialogo.locator("input").setInputFiles({
      name:libro.suggestedFilename(), mimeType:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer:Buffer.concat(partes),
    });
    await dialogo.getByRole("alert").getByText(/Completá al menos una fila/).waitFor();
    await dialogo.locator("summary").click();
    const descarga = page.waitForEvent("download");
    await dialogo.getByText("plantilla CSV", {exact:true}).click();
    const archivo = await descarga;
    if (archivo.suggestedFilename() !== "plantilla-" + seccion + ".csv") throw Error("Plantilla errónea");
    let cabecera = "";
    for await (const chunk of await archivo.createReadStream()) cabecera += chunk.toString("utf8");
    const columnas = cabecera.trim().split(";");
    const contenido = cabecera + filas.map(f => columnas.map(c =>
      c === "fecha" ? "10/01/2027" : f[c] || "").join(";")).join("\r\n");
    const cargar = texto => dialogo.locator("input").setInputFiles({
      name:"carga.csv", mimeType:"text/csv", buffer:Buffer.from(texto)
    });
    const cargarPlanilla = () => librosDePrueba[seccion]
      ? dialogo.locator("input").setInputFiles(librosDePrueba[seccion])
      : cargar(contenido);
    await cargar("fecha;estado\n10/01/2027;publicado");
    await dialogo.getByRole("alert").waitFor();
    if (await dialogo.getByRole("button",{name:/Crear/}).count()) throw Error("Aceptó formato incorrecto");
    await cargarPlanilla();
    await dialogo.locator("tbody tr").last().waitFor();
    if (await dialogo.locator("tbody tr").count() !== filas.length) throw Error("Vista previa incompleta");
    await dialogo.getByText("Cancelar").click();
    await boton.click();
    await cargarPlanilla();
    const guardar = dialogo.getByRole("button",{name:seccion === "exhibidores" ? "Crear 2 borradores" : "Crear 1 borrador"});
    await guardar.waitFor();
    for (const width of [1280,390,320]) {
      await page.setViewportSize({width, height:844});
      if (await dialogo.evaluate(d => d.scrollWidth > d.clientWidth + 1)) throw Error("Desborde en " + seccion);
    }
    await guardar.click();
    await dialogo.getByText(/No se publicó nada/).waitFor();
    await dialogo.getByText("Listo").click();
    await boton.click();
    await cargarPlanilla();
    await dialogo.getByRole("alert").waitFor();
    await page.keyboard.press("Escape");
    await page.setViewportSize({width:1280,height:844});
  }
}
