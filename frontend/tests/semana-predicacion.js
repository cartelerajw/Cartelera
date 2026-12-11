// Playwright CLI: contexto uat_ autenticado en .8; solo borradores ficticios.
async base => {
  const origin = 'http://127.0.0.8:18008', endpoint = '/api/editores/predicacion/';
  if (new URL(base.url()).origin !== origin) throw Error('Solo entorno ficticio .8');
  const context = await base.context().browser().newContext({
    storageState: await base.context().storageState(), timezoneId: 'Asia/Tokyo',
  });
  const page = await context.newPage(), casos = [];
  let aceptar = true, confirmaciones = 0, liberar;
  const comprobar = (nombre, condicion) => {
    if (!condicion) throw Error(nombre);
    casos.push(nombre);
  };
  page.on('dialog', async dialog => { confirmaciones++; await (aceptar ? dialog.accept() : dialog.dismiss()); });
  try {
    // En Tokio ya es lunes 4; en Montevideo sigue siendo domingo 3.
    await page.clock.install({ time: new Date('2027-01-04T01:00:00Z') });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin);
    const sesion = await (await page.request.get(origin + '/api/sesion/')).json();
    if (!sesion.usuario?.nombre?.startsWith('uat_')) throw Error('Cuenta no ficticia');
    const csrf = (await context.cookies()).find(c => c.name === 'csrftoken')?.value;
    if (!csrf) throw Error('Falta CSRF');
    const get = async desde => {
      const hasta = desde === '2027-03-01' ? '2027-03-07' : '2027-03-14';
      const response = await page.request.get(origin + endpoint + '?desde=' + desde + '&hasta=' + hasta);
      if (!response.ok()) throw Error('GET ' + response.status());
      return response.json();
    };
    const post = (doc, filas) => page.request.post(origin + endpoint, {
      headers: { 'X-CSRFToken': csrf, 'If-Match': doc.version },
      data: { desde: doc.desde, hasta: doc.hasta, filas, eliminar: [], accion: 'guardar' },
    });
    const marca = 'SEMANA FICTICIA ' + Date.now();
    let semana = await get('2027-03-01');
    if (semana.filas.some(f => f.estado !== 'borrador')) throw Error('La semana de prueba debe contener solo borradores');
    const fila = { fecha: semana.desde, hora: '11:00', modalidad: 'telefonica', lugar: null,
      conductor: null, auxiliar: null, territorios: [], notas: marca, estado: 'borrador' };
    const creacion = await post(semana, [...semana.filas, fila]);
    if (!creacion.ok()) throw Error('Preparar ' + creacion.status());
    semana = await creacion.json();
    const id = semana.filas.find(f => f.notas === marca).id;
    let indice = semana.filas.findIndex(f => f.id === id);
    const filaGuardada = structuredClone(semana.filas[indice]);
    await page.goto(origin + '/#predicacion');
    await page.getByRole('button', { name: 'Editar semana y borradores', exact: true }).click();
    const fecha = page.getByLabel('Semana (elige un día)', { exact: true });
    const anterior = page.getByRole('button', { name: 'Semana anterior', exact: true });
    const siguiente = page.getByRole('button', { name: 'Semana siguiente', exact: true });
    const actual = page.getByRole('button', { name: 'Esta semana', exact: true });
    await fecha.fill(semana.desde);
    const tabla = page.locator('.hoja-tabla-predicacion tbody tr');
    await tabla.nth(indice).waitFor();
    const hora = () => tabla.nth(indice).getByLabel('Hora', { exact: true });
    const esperarRecarga = () => page.waitForFunction(indice =>
      document.querySelectorAll('.hoja-tabla-predicacion tbody tr')[indice]?.querySelector('input[type=time]')?.value === '12:31', indice);
    await hora().fill('12:31');
    const previas = confirmaciones;
    await fecha.fill('2027-03-04');
    comprobar('Elegir otro día de la misma semana conserva cambios sin preguntar',
      confirmaciones === previas && await fecha.inputValue() === '2027-03-01' && await hora().inputValue() === '12:31');
    aceptar = false;
    await siguiente.press('Enter');
    comprobar('Cancelar cambio de semana conserva fecha y edición',
      confirmaciones === previas + 1 && await fecha.inputValue() === '2027-03-01' && await hora().inputValue() === '12:31');
    aceptar = true;

    let recibida;
    const iniciada = new Promise(resolve => recibida = resolve), pendiente = new Promise(resolve => liberar = resolve);
    await page.route('**/api/editores/predicacion/', async route => {
      if (route.request().method() === 'POST') { recibida(); await pendiente; }
      await route.continue();
    });
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    await iniciada;
    comprobar('No permite cambiar semana mientras guarda', await fecha.isDisabled());
    comprobar('Los tres atajos también esperan al guardado', await anterior.isDisabled() && await siguiente.isDisabled() && await actual.isDisabled());
    comprobar('No permite salir del editor mientras guarda', await page.getByRole('button', { name: 'Volver al programa de predicación', exact: true }).isDisabled());
    comprobar('No permite agregar otra salida durante el guardado', await page.getByRole('button', { name: 'Agregar salida', exact: true }).isDisabled());
    const respuesta = page.waitForResponse(r => r.url().endsWith(endpoint) && r.request().method() === 'POST');
    liberar();
    comprobar('Guardado incompleto como borrador permitido', (await respuesta).status() === 200);
    await page.getByText('Programa del periodo guardado correctamente.', { exact: true }).waitFor();
    await page.unroute('**/api/editores/predicacion/');
    comprobar('Selector y documento conservan la misma semana', await fecha.inputValue() === '2027-03-01' &&
      (await page.locator('.admin-predicacion .barra-editor [role=status]').innerText()).includes('2027-03-01 a 2027-03-07'));
    comprobar('Selector se habilita al terminar', await fecha.isEnabled());
    semana = await get('2027-03-01');
    indice = semana.filas.findIndex(f => f.id === id);
    comprobar('Se conserva todo excepto la hora editada', JSON.stringify({ ...semana.filas[indice], hora: filaGuardada.hora }) === JSON.stringify(filaGuardada));

    await hora().fill('12:32');
    aceptar = false;
    await page.getByRole('button', { name: 'Descartar cambios', exact: true }).click();
    comprobar('Cancelar descarte conserva edición', await hora().inputValue() === '12:32');
    aceptar = true;
    await page.getByRole('button', { name: 'Descartar cambios', exact: true }).click();
    await esperarRecarga();
    comprobar('Confirmar descarte recupera lo guardado', await hora().inputValue() === '12:31');
    await page.getByRole('button', { name: 'Revisar para publicar', exact: true }).click();
    await page.getByRole('button', { name: 'Confirmar publicación', exact: true }).waitFor();
    comprobar('Revisión bloquea salidas sin conductor', await page.getByRole('button', { name: 'Confirmar publicación', exact: true }).isDisabled());
    comprobar('Vista previa no escribe en la base', (await get('2027-03-01')).version === semana.version);
    await page.getByRole('button', { name: 'Seguir editando', exact: true }).click();

    await hora().fill('12:33');
    const remoto = await post(semana, semana.filas.map(f => f.id === id ? { ...f, notas: marca + ' REMOTO' } : f));
    if (!remoto.ok()) throw Error('Segundo editor ' + remoto.status());
    const conflicto = page.waitForResponse(r => r.url().endsWith(endpoint) && r.request().method() === 'POST');
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    comprobar('Rechaza guardado con versión antigua', (await conflicto).status() === 409);
    await page.getByRole('alert').filter({ hasText: 'Otro responsable' }).waitFor();
    comprobar('Conflicto conserva edición y aviso visible', await hora().inputValue() === '12:33');
    await page.getByRole('button', { name: 'Descartar cambios', exact: true }).click();
    await esperarRecarga();
    comprobar('Descartar tras conflicto recupera versión nueva', await hora().inputValue() === '12:31' &&
      (await get('2027-03-01')).filas.find(f => f.id === id).notas === marca + ' REMOTO');

    await hora().fill('12:34');
    const cargada = desde => page.waitForFunction(desde =>
      document.querySelector('.admin-predicacion .barra-editor')?.textContent?.startsWith(desde + ' a '), desde);
    await siguiente.click();
    await cargada('2027-03-08');
    comprobar('Otra semana no conserva mensajes de guardado anteriores', await page.getByText('Programa del periodo guardado correctamente.', { exact: true }).count() === 0);
    comprobar('Cambiar de semana descartando no modifica el origen',
      (await get('2027-03-01')).filas.find(f => f.id === id).hora.startsWith('12:31'));
    await anterior.click();
    await cargada('2027-03-01');
    comprobar('Semana anterior recupera la hora guardada', await hora().inputValue() === '12:31');
    await actual.click();
    await cargada('2026-12-28');
    comprobar('Esta semana usa la fecha de Montevideo', await fecha.inputValue() === '2026-12-28' && await actual.isDisabled());
    await siguiente.click();
    await cargada('2027-01-04');
    comprobar('Semana siguiente cruza el año correctamente', await fecha.inputValue() === '2027-01-04' && await actual.isEnabled());
    comprobar('Los atajos caben en móvil', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    return { casos };
  } finally { liberar?.(); await context.close(); }
}
