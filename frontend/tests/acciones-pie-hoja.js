// Playwright CLI con sesión uat_ en .8. El programa publicado de prueba es ficticio.
async base => {
  const origin = 'http://127.0.0.8:18008';
  if (new URL(base.url()).origin !== origin) throw Error('Solo entorno ficticio .8');
  const context = await base.context().browser().newContext({ storageState: await base.context().storageState() });
  const page = await context.newPage();
  const casos = [];
  const comprobar = (nombre, condicion) => {
    if (!condicion) throw Error(nombre);
    casos.push(nombre);
  };
  try {
    await page.clock.install({ time: new Date('2026-12-08T15:00:00Z') });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin);
    const sesion = await (await page.request.get(origin + '/api/sesion/')).json();
    if (!sesion.usuario?.nombre?.startsWith('uat_')) throw Error('Cuenta no ficticia');
    const csrf = (await context.cookies()).find(c => c.name === 'csrftoken')?.value;
    if (!csrf) throw Error('Falta CSRF');
    const endpoint = '/api/editores/reuniones/';
    const get = async path => {
      const response = await page.request.get(origin + path);
      if (!response.ok()) throw Error('GET ' + response.status());
      return response.json();
    };
    const titulo = 'PIE HOJA FICTICIA ' + Date.now();
    const partes = Array.from({ length: 12 }, (_, i) => ({ seccion: 'Apertura', titulo: `Parte FICTICIA ${i + 1}`,
      texto: '', tipo_actividad: 'otra', duracion_minutos: null, asignaciones: [] }));
    const creado = await page.request.post(origin + endpoint, {
      headers: { 'X-CSRFToken': csrf }, data: { tipo: 'entre_semana', titulo, fecha: '2026-12-11', hora: '19:30',
        notas: 'Nota FICTICIA conservada', usa_imagenes: false, partes, apoyos: [], accion: 'borrador' },
    });
    if (creado.status() !== 201) throw Error('Preparar programa ' + creado.status());
    const { id } = await creado.json();
    await page.goto(origin + '/#entre-semana');
    await page.locator('.programas-proximos article').filter({ hasText: titulo })
      .getByRole('button', { name: 'Editar', exact: true }).click();
    const pie = page.getByRole('group', { name: 'Acciones al final de la hoja' });
    const guardar = pie.getByRole('button', { name: /Guardar cambios/ });
    const revisar = pie.getByRole('button', { name: /Revisar para publicar/ });
    const tema = page.getByLabel('Tema de actividad 12', { exact: true });
    await tema.fill('Última parte FICTICIA editada');
    comprobar('El pie indica cambios pendientes en una hoja larga', await pie.getByText('Cambios sin guardar', { exact: true }).isVisible());
    const guardado = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith(endpoint + id + '/'));
    await guardar.click();
    if (!(await guardado).ok()) throw Error('No se guardó el borrador');
    await pie.getByText('Guardado', { exact: true }).waitFor();
    const documento = await get(endpoint + id + '/');
    comprobar('Guardar desde el pie persiste la última parte en borrador', documento.estado === 'borrador' && documento.partes[11].titulo === 'Última parte FICTICIA editada');
    await revisar.press('Enter');
    const confirmar = page.getByRole('button', { name: 'Confirmar publicación', exact: true });
    await confirmar.waitFor();
    comprobar('Revisar abre la confirmación separada y oculta el pie', await pie.count() === 0 && (await get(endpoint + id + '/')).version === documento.version);
    await confirmar.click();
    await pie.getByText('Publicado', { exact: true }).waitFor();
    comprobar('Los programas publicados solo ofrecen revisar desde el pie', await revisar.isVisible() && await guardar.count() === 0);
    await tema.fill('Corrección FICTICIA sin publicar');
    await revisar.click();
    await page.getByRole('button', { name: 'Confirmar publicación de la corrección', exact: true }).waitFor();
    comprobar('Revisar una corrección conserva el contenido publicado', (await get(endpoint + id + '/')).partes[11].titulo === 'Última parte FICTICIA editada');
    await page.getByRole('button', { name: 'Seguir editando', exact: true }).click();
    comprobar('Volver de la revisión recupera el pie y la edición local', await revisar.isVisible() && await tema.inputValue() === 'Corrección FICTICIA sin publicar');
    await page.setViewportSize({ width: 1280, height: 900 });
    comprobar('En escritorio queda la barra superior como único grupo de acciones', await pie.count() === 0 &&
      await page.getByRole('button', { name: 'Revisar para publicar', exact: true }).isVisible());
    page.once('dialog', dialog => dialog.accept());

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin + '/#predicacion');
    await page.getByRole('button', { name: 'Editar semana y borradores', exact: true }).click();
    await page.getByLabel('Semana (elige un día)', { exact: true }).fill('2027-04-12');
    await page.waitForFunction(() => document.querySelector('.admin-predicacion .barra-editor')?.textContent?.includes('2027-04-12 a 2027-04-18'));
    await page.getByRole('button', { name: 'Agregar salida', exact: true }).click();
    const fila = page.locator('.hoja-tabla-predicacion tbody tr').last();
    await fila.getByLabel('Hora', { exact: true }).fill('19:19');
    await fila.getByRole('combobox', { name: /Modalidad de salida/ }).selectOption('telefonica');
    await guardar.click();
    await pie.getByText('Guardado', { exact: true }).waitFor();
    const semana = await get('/api/editores/predicacion/?desde=2027-04-12&hasta=2027-04-18');
    comprobar('Guardar desde el pie de Predicación conserva una salida incompleta', semana.filas.some(f => f.hora.startsWith('19:19') && f.estado === 'borrador' && f.conductor === null));
    await revisar.click();
    await confirmar.waitFor();
    comprobar('La misma revisión bloquea publicar sin conductor', await confirmar.isDisabled() &&
      (await get('/api/editores/predicacion/?desde=2027-04-12&hasta=2027-04-18')).version === semana.version);
    return { casos };
  } finally { await context.close(); }
}
