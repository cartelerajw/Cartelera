// Playwright CLI: contexto uat_ en .8. Solo crea/edita borradores FICTICIOS.
async base => {
  const origin = 'http://127.0.0.8:18008';
  if (new URL(base.url()).origin !== origin) throw Error('Solo entorno ficticio .8');
  const context = await base.context().browser().newContext({ storageState: await base.context().storageState() });
  const page = await context.newPage(), casos = [];
  const comprobar = (nombre, condicion) => { if (!condicion) throw Error(nombre); casos.push(nombre); };
  const enfocado = control => control.evaluate(e => e === document.activeElement);
  const visible = control => control.evaluate(e => {
    const rect = e.getBoundingClientRect();
    const barra = e.closest('.editor-programa')?.querySelector('.barra-editor');
    const limite = barra && getComputedStyle(barra).position === 'sticky' ? Math.max(0, barra.getBoundingClientRect().bottom) : 0;
    return rect.top >= limite && rect.bottom <= innerHeight;
  });
  page.on('dialog', d => d.accept());
  try {
    await page.clock.install({ time: new Date('2026-12-08T15:00:00Z') });
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto(origin);
    const sesion = await (await page.request.get(origin + '/api/sesion/')).json();
    if (!sesion.usuario?.nombre?.startsWith('uat_')) throw Error('Cuenta no ficticia');
    const csrf = (await context.cookies()).find(c => c.name === 'csrftoken')?.value;
    if (!csrf) throw Error('Falta CSRF');
    const get = async ruta => {
      const r = await page.request.get(origin + ruta);
      if (!r.ok()) throw Error('GET ' + r.status());
      return r.json();
    };
    const catalogo = await get('/api/editores/reuniones/?tipo=entre_semana');
    const persona = catalogo.personas.find(p => p.activo);
    if (!persona) throw Error('Falta persona ficticia');
    const titulo = 'ALTAS FICTICIAS ' + Date.now();
    const parte = i => ({ seccion: 'Apertura', titulo: 'Tema FICTICIO ' + i, texto: '', tipo_actividad: 'otra', duracion_minutos: null, asignaciones: [] });
    const creado = await page.request.post(origin + '/api/editores/reuniones/', {
      headers: { 'X-CSRFToken': csrf }, data: { fecha: '2026-12-11', hora: '19:30', tipo: 'entre_semana', titulo,
        notas: 'Nota FICTICIA conservada', usa_imagenes: false, partes: Array.from({ length: 8 }, (_, i) => parte(i + 1)), apoyos: [], accion: 'borrador' },
    });
    if (creado.status() !== 201) throw Error('Crear VM ' + creado.status());
    const inicial = await creado.json();
    await page.goto(origin + '/#entre-semana');
    await page.locator('.programas-proximos article').filter({ hasText: titulo }).getByRole('button', { name: 'Editar', exact: true }).click();
    const tema = n => page.getByLabel('Tema de actividad ' + n, { exact: true });
    const referencia = n => page.getByLabel('Referencia de actividad ' + n, { exact: true });
    await tema(1).waitFor();
    comprobar('Referencia vacía disponible con tema existente', await referencia(1).count() === 1);
    await tema(1).focus(); await tema(1).press('Tab');
    comprobar('Tab pasa del tema a la referencia', await enfocado(referencia(1)));
    await referencia(1).fill('Referencia FICTICIA inicial');
    let put = 0, post = 0;
    page.on('request', r => {
      if (r.method() === 'PUT' && r.url().includes('/api/editores/reuniones/')) put++;
      if (r.method() === 'POST' && r.url().endsWith('/api/editores/predicacion/')) post++;
    });
    await page.getByRole('button', { name: 'Agregar actividad', exact: true }).click();
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Tema de actividad 9');
    comprobar('Nueva actividad enfocada y visible en escritorio', await visible(tema(9)));
    await tema(9).fill('Nueva actividad FICTICIA'); await tema(9).press('Tab');
    comprobar('Completar tema no oculta referencia ni rompe Tab', await enfocado(referencia(9)));
    await referencia(9).fill('Referencia FICTICIA nueva');
    await page.locator('#actividad-editor-8').getByRole('button', { name: 'Agregar participante', exact: true }).click();
    const participante = page.locator('#puesto-editor-8-0 input[role=combobox]');
    await page.waitForFunction(() => document.activeElement?.closest('#puesto-editor-8-0'));
    comprobar('Puesto nuevo enfocado y visible', await visible(participante));
    await participante.fill(persona.nombre); await page.getByRole('option').filter({ hasText: persona.nombre }).first().click();
    comprobar('Agregar y completar no guarda automáticamente', put === 0);
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    await page.getByText('Programa guardado correctamente.', { exact: false }).first().waitFor();
    const guardado = await get('/api/editores/reuniones/' + inicial.id + '/');
    comprobar('Un guardado conserva temas, referencias, persona y notas', put === 1 && guardado.partes.length === 9 &&
      guardado.partes[0].texto === 'Referencia FICTICIA inicial' && guardado.partes[8].titulo === 'Nueva actividad FICTICIA' &&
      guardado.partes[8].texto === 'Referencia FICTICIA nueva' && guardado.partes[8].asignaciones[0].persona === persona.id && guardado.notas === 'Nota FICTICIA conservada');
    comprobar('A02 y duración pendiente se conservan', guardado.partes[8].asignaciones[0].requerido === null && guardado.partes[8].duracion_minutos === null);
    await page.reload();
    await page.locator('.programas-proximos article').filter({ hasText: titulo }).getByRole('button', { name: 'Editar', exact: true }).click();
    await tema(9).waitFor();
    comprobar('Reabrir recupera ambas referencias', await referencia(1).inputValue() === 'Referencia FICTICIA inicial' && await referencia(9).inputValue() === 'Referencia FICTICIA nueva');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: 'Agregar actividad', exact: true }).click();
    await page.waitForFunction(() => document.activeElement?.getAttribute('aria-label') === 'Tema de actividad 10');
    comprobar('Actividad nueva móvil visible sin desborde', await visible(tema(10)) && await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    await page.screenshot({ path: 'datos-locales/altas-hojas-20261208/vm-movil.png' });

    await page.goto(origin + '/#predicacion');
    await page.getByRole('button', { name: 'Editar semana y borradores', exact: true }).click();
    await page.getByLabel('Semana (elige un día)', { exact: true }).fill('2027-03-15');
    await page.waitForFunction(() => document.querySelector('.admin-predicacion .barra-editor')?.textContent?.includes('2027-03-15 a 2027-03-21'));
    const semana = await get('/api/editores/predicacion/?desde=2027-03-15&hasta=2027-03-21');
    if (semana.filas.some(f => f.estado !== 'borrador')) throw Error('Se requieren borradores ficticios');
    const indice = semana.filas.length, filas = page.locator('.hoja-tabla-predicacion tbody tr');
    await page.getByRole('button', { name: 'Agregar salida', exact: true }).click();
    const hora = filas.nth(indice).getByLabel('Hora', { exact: true });
    await page.waitForFunction(i => document.activeElement === document.querySelectorAll('.hoja-tabla-predicacion tbody tr')[i]?.querySelector('input[type=time]'), indice);
    comprobar('Salida nueva móvil enfoca hora visible', await visible(hora));
    await hora.fill('12:34');
    await filas.nth(indice).getByRole('combobox', { name: 'Modalidad de salida ' + (indice + 1), exact: true }).selectOption('telefonica');
    comprobar('Agregar salida y editar no guarda automáticamente', post === 0);
    await page.getByRole('button', { name: 'Más opciones de la semana', exact: true }).click();
    await page.getByRole('button', { name: 'Preparar semana', exact: true }).click();
    comprobar('Cambiar de vista conserva fila nueva', await hora.inputValue() === '12:34');
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    await page.getByText('Programa del periodo guardado correctamente.', { exact: true }).waitFor();
    const resultado = await get('/api/editores/predicacion/?desde=2027-03-15&hasta=2027-03-21');
    const nuevos = resultado.filas.filter(f => !semana.filas.some(a => a.id === f.id));
    comprobar('Salida incompleta guardada una vez en borrador', post === 1 && nuevos.length === 1 && nuevos[0].hora.startsWith('12:34') && nuevos[0].conductor === null && nuevos[0].estado === 'borrador');
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.getByRole('button', { name: 'Más opciones de la semana', exact: true }).click();
    await page.getByRole('button', { name: 'Agregar salida', exact: true }).click();
    await page.waitForFunction(() => document.activeElement?.matches('input[type=time]'));
    comprobar('Editor completo también enfoca la salida nueva', await page.locator('.salida-editor').last().getByLabel('Hora', { exact: true }).evaluate(e => e === document.activeElement));
    return { casos };
  } finally { await context.close(); }
}
