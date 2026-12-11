// Playwright CLI con sesión uat_ en .8. Guarda únicamente un borrador ficticio.
async base => {
  const origin = 'http://127.0.0.8:18008', endpoint = '/api/editores/reuniones/';
  if (new URL(base.url()).origin !== origin) throw Error('Solo entorno ficticio .8');
  const context = await base.context().browser().newContext({ storageState: await base.context().storageState() });
  const page = await context.newPage(), casos = [];
  const comprobar = (nombre, condicion) => { if (!condicion) throw Error(nombre); casos.push(nombre); };
  let escrituras = 0, confirmaciones = 0, aceptar = false;
  page.on('dialog', async dialog => { confirmaciones++; await (aceptar ? dialog.accept() : dialog.dismiss()); });
  page.on('request', r => {
    if (r.method() === 'POST' && r.url().endsWith(endpoint)) escrituras++;
  });
  try {
    await page.clock.install({ time: new Date('2026-12-08T15:00:00Z') });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin);
    const sesion = await (await page.request.get(origin + '/api/sesion/')).json();
    if (!sesion.usuario?.nombre?.startsWith('uat_')) throw Error('Cuenta no ficticia');
    const nuevo = page.getByRole('button', { name: 'Nuevo programa', exact: true });
    const volver = page.getByRole('button', { name: 'Volver a la cartelera de esta sección', exact: true });
    const fecha = page.locator('#datos-programa-editor input[type=date]');
    const hora = page.locator('#datos-programa-editor input[type=time]');
    async function abrirNuevo() {
      await nuevo.press('Enter');
      await page.waitForFunction(() => document.activeElement?.matches('#datos-programa-editor input[type=date]'));
    }

    await page.goto(origin + '/#reunion-publica');
    await abrirNuevo();
    comprobar('Nuevo programa abre Pública directamente con el foco en fecha y hora habitual',
      await fecha.inputValue() === '' && await hora.inputValue() === '10:00' && await page.getByLabel('Tema del discurso').isVisible());
    await volver.click();
    await page.waitForFunction(() => document.activeElement?.id === 'nuevo-programa-cartelera');
    comprobar('Salir de una hoja intacta vuelve al botón sin confirmar ni guardar', confirmaciones === 0 && escrituras === 0);
    await abrirNuevo();
    const tema = `Discurso FICTICIO ${Date.now()}`;
    await fecha.fill('2026-12-27');
    await page.getByLabel('Tema del discurso').fill(tema);
    await volver.click();
    comprobar('Cancelar la salida conserva lo escrito', confirmaciones === 1 && await page.getByLabel('Tema del discurso').inputValue() === tema && escrituras === 0);
    const guardado = page.waitForResponse(r => r.request().method() === 'POST' && r.url().endsWith(endpoint));
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    const response = await guardado;
    if (response.status() !== 201) throw Error('Guardar Pública ' + response.status());
    const doc = await response.json();
    comprobar('Guardar crea un solo borrador de Pública con el texto y la fecha elegidos', escrituras === 1 &&
      doc.estado === 'borrador' && doc.tipo === 'publica' && doc.fecha === '2026-12-27' && doc.partes[0].titulo === tema);
    await volver.click();

    await page.goto(origin + '/#entre-semana');
    await abrirNuevo();
    comprobar('Vida y Ministerio abre la hoja con su hora habitual y acceso a la Guía',
      await hora.inputValue() === '19:30' && await page.getByText('Precargar desde la Guía (PDF)', { exact: true }).isVisible());
    // Aislar la navegación del importador. Esta prueba no evalúa el analizador de PDF.
    await page.route('**/api/editores/reuniones/guia/', route => route.fulfill({ json: {
      advertencias: [], semanas: [{ inicio: '2026-12-07', fin: '2026-12-13', referencia: 'Guía FICTICIA', paginas: [1],
        advertencias: [], existentes: [], partes: [{ seccion: 'Apertura', titulo: 'Actividad FICTICIA de Guía',
          texto: '', tipo_actividad: 'otra', duracion_minutos: 5, asignaciones: [] }] }],
    } }));
    await fecha.fill('2026-12-10');
    await page.getByText('Precargar desde la Guía (PDF)', { exact: true }).click();
    await page.getByLabel(/Guía en PDF/).setInputFiles({ name: 'Guia-FICTICIA.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-fixture') });
    await page.getByRole('button', { name: 'Analizar Guía', exact: true }).click();
    const importar = page.getByRole('button', { name: 'Preparar esta semana en el editor', exact: true });
    await importar.click();
    comprobar('Cancelar la importación conserva la fecha ya escrita', confirmaciones === 2 && await fecha.inputValue() === '2026-12-10');
    aceptar = true;
    await importar.click();
    comprobar('Aceptar prepara las actividades en la misma hoja sin guardar',
      await page.getByLabel('Tema de actividad 1', { exact: true }).inputValue() === 'Actividad FICTICIA de Guía' && escrituras === 1);
    return { casos };
  } finally { await context.close(); }
}
