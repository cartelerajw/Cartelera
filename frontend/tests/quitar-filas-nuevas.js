// Playwright CLI con sesión uat_ en .8. Solo crea y modifica borradores ficticios.
async base => {
  const origin = 'http://127.0.0.8:18008';
  const reuniones = '/api/editores/reuniones/', predicacion = '/api/editores/predicacion/';
  if (new URL(base.url()).origin !== origin) throw Error('Solo entorno ficticio .8');
  const context = await base.context().browser().newContext({ storageState: await base.context().storageState() });
  const page = await context.newPage(), casos = [], escrituras = [];
  let confirmar = false, dialogos = 0;
  const comprobar = (caso, condicion) => {
    if (!condicion) throw Error(caso);
    casos.push(caso);
  };
  page.on('dialog', async dialogo => {
    dialogos++;
    await (confirmar ? dialogo.accept() : dialogo.dismiss());
  });
  page.on('request', r => {
    if ((r.url().includes(reuniones) || r.url().includes(predicacion)) &&
        ['POST', 'PUT', 'PATCH', 'DELETE'].includes(r.method())) escrituras.push(r.method());
  });
  try {
    await page.clock.install({ time: new Date('2026-12-09T15:00:00Z') });
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(origin);
    const sesion = await (await page.request.get(origin + '/api/sesion/')).json();
    if (!sesion.usuario?.nombre?.startsWith('uat_')) throw Error('Cuenta no ficticia');
    const csrf = (await context.cookies()).find(c => c.name === 'csrftoken')?.value;
    if (!csrf) throw Error('Falta CSRF');
    const headers = { 'X-CSRFToken': csrf };
    async function leer(ruta) {
      const respuesta = await page.request.get(origin + ruta);
      if (!respuesta.ok()) throw Error('Consultar borrador ' + respuesta.status());
      return respuesta.json();
    }
    async function guardar(metodo, ruta) {
      const pendiente = page.waitForResponse(r => r.request().method() === metodo && r.url().endsWith(ruta));
      await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
      const respuesta = await pendiente;
      if (!respuesta.ok()) throw Error('Guardar borrador ficticio ' + respuesta.status());
      return respuesta.json();
    }
    const boton = nombre => page.getByRole('button', { name: nombre, exact: true });
    const esperarFoco = texto => page.waitForFunction(texto =>
      document.activeElement?.tagName === 'BUTTON' && document.activeElement.textContent.trim() === texto, texto);

    const titulo = 'QUITAR FILAS FICTICIAS ' + Date.now();
    const creado = await page.request.post(origin + reuniones, { headers, data: {
      tipo: 'entre_semana', fecha: '2026-12-11', hora: '19:30', titulo, notas: '', usa_imagenes: false,
      partes: [{ seccion: 'Apertura', titulo: 'Tema FICTICIO guardado', texto: '',
        tipo_actividad: 'otra', duracion_minutos: null, asignaciones: [] }], apoyos: [], accion: 'borrador',
    } });
    if (creado.status() !== 201) throw Error('Preparar reunión ficticia ' + creado.status());
    const reunion = await creado.json();
    const rutaReunion = reuniones + reunion.id + '/';
    await page.goto(origin + '/#entre-semana');
    await page.locator('.programas-proximos article').filter({ hasText: titulo })
      .getByRole('button', { name: 'Editar', exact: true }).click();
    const temaGuardado = page.getByLabel('Tema de actividad 1', { exact: true });
    const temaNuevo = page.getByLabel('Tema de actividad 2', { exact: true });
    const quitarActividad = i => page.locator(`#actividad-editor-${i}`)
      .getByRole('button', { name: /^Quitar actividad nueva/ });
    await temaGuardado.waitFor();
    comprobar('Una actividad guardada no ofrece Quitar actividad nueva', await quitarActividad(0).count() === 0);
    await boton('Agregar actividad').click();
    await quitarActividad(1).click();
    await temaNuevo.waitFor({ state: 'hidden' });
    await esperarFoco('Agregar actividad');
    comprobar('Quitar una actividad nueva vacía devuelve el foco sin confirmar', dialogos === 0 && escrituras.length === 0);

    await temaGuardado.fill('Tema FICTICIO editado y conservado');
    await boton('Agregar actividad').click();
    await temaNuevo.fill('Actividad FICTICIA para descartar');
    await quitarActividad(1).click();
    comprobar('Cancelar conserva el contenido de la actividad nueva',
      dialogos === 1 && await temaNuevo.inputValue() === 'Actividad FICTICIA para descartar');
    confirmar = true;
    await quitarActividad(1).click();
    await temaNuevo.waitFor({ state: 'hidden' });
    comprobar('Confirmar quita solo la actividad nueva y no guarda otros cambios',
      dialogos === 2 && escrituras.length === 0 && (await leer(rutaReunion)).version === reunion.version &&
      await temaGuardado.inputValue() === 'Tema FICTICIO editado y conservado');
    const reunionGuardada = await guardar('PUT', rutaReunion);
    comprobar('Guardar mantiene el identificador de la actividad editada y no agrega la descartada',
      escrituras.join(',') === 'PUT' && reunionGuardada.partes.length === 1 &&
      reunionGuardada.partes[0].id === reunion.partes[0].id && reunionGuardada.partes[0].titulo === 'Tema FICTICIO editado y conservado');
    await page.getByText('Programa guardado correctamente.', { exact: false }).first().waitFor();

    await boton('Volver a la cartelera de esta sección').click();
    await boton('Nuevo programa').click();
    await boton('Agregar actividad').click();
    await quitarActividad(0).click();
    await boton('Volver a la cartelera de esta sección').click();
    await boton('Nuevo programa').waitFor();
    comprobar('Una hoja nueva vuelve a quedar intacta al quitar su única fila', dialogos === 2 && escrituras.join(',') === 'PUT');

    // Elegir una semana vacía para sembrar solo una salida propia.
    let semana, rutaSemana;
    for (let intento = 0; intento < 5; intento++) {
      const dia = offset => new Date(Date.UTC(2027, 4, 3 + intento * 7 + offset)).toISOString().slice(0, 10);
      rutaSemana = `${predicacion}?desde=${dia(0)}&hasta=${dia(6)}`;
      semana = await leer(rutaSemana);
      if (!semana.filas.length) break;
    }
    if (semana.filas.length) throw Error('No se encontró una semana ficticia vacía');
    const { desde, hasta, version } = semana;
    const sembrada = await page.request.post(origin + predicacion, { headers: { ...headers, 'If-Match': version }, data: {
      desde, hasta, eliminar: [], accion: 'guardar', filas: [{ fecha: desde, hora: '10:00', modalidad: 'telefonica',
        lugar: null, conductor: null, auxiliar: null, territorios: [], notas: 'Salida FICTICIA guardada', estado: 'borrador' }],
    } });
    if (!sembrada.ok()) throw Error('Preparar semana ficticia ' + sembrada.status());
    const inicial = await sembrada.json();
    await page.goto(origin + '/#predicacion');
    await boton('Editar semana y borradores').click();
    await page.getByLabel('Semana (elige un día)', { exact: true }).fill(desde);
    await page.waitForFunction(desde => document.querySelector('.admin-predicacion .barra-editor')?.textContent?.startsWith(desde + ' a '), desde);
    const hora = i => page.locator(`#salida-editor-${i}`).getByLabel('Hora', { exact: true });
    const quitarSalida = i => page.locator(`#salida-editor-${i}`).getByRole('button', { name: /^Quitar salida nueva/ });
    comprobar('Una salida guardada no ofrece Quitar salida nueva', await quitarSalida(0).count() === 0);
    confirmar = false;
    await boton('Agregar salida').click();
    await quitarSalida(1).click();
    await hora(1).waitFor({ state: 'hidden' });
    await esperarFoco('Agregar salida');
    comprobar('Quitar una salida nueva vacía devuelve el foco sin confirmar', dialogos === 2 && escrituras.join(',') === 'PUT');

    await hora(0).fill('10:15');
    await boton('Agregar salida').click();
    await hora(1).fill('11:45');
    await quitarSalida(1).click();
    comprobar('Cancelar conserva la hora de la salida nueva', dialogos === 3 && await hora(1).inputValue() === '11:45');
    confirmar = true;
    await quitarSalida(1).click();
    await hora(1).waitFor({ state: 'hidden' });
    comprobar('Confirmar quita solo la salida nueva y no guarda otros cambios',
      dialogos === 4 && escrituras.join(',') === 'PUT' && (await leer(rutaSemana)).version === inicial.version && await hora(0).inputValue() === '10:15');
    const semanaGuardada = await guardar('POST', predicacion);
    comprobar('Guardar mantiene el identificador y las notas de la salida editada sin agregar la descartada',
      escrituras.join(',') === 'PUT,POST' && semanaGuardada.filas.length === 1 &&
      semanaGuardada.filas[0].id === inicial.filas[0].id && semanaGuardada.filas[0].hora.startsWith('10:15') &&
      semanaGuardada.filas[0].notas === inicial.filas[0].notas && semanaGuardada.filas[0].estado === 'borrador');
    await boton('Agregar salida').click();
    const filaUno = page.locator('#salida-editor-1');
    await filaUno.getByText('Buscar y seleccionar territorios', { exact: true }).click();
    await filaUno.getByLabel('Buscar territorio por código', { exact: true }).fill('Filtro ficticio');
    await boton('Agregar salida').click();
    await hora(2).fill('13:20');
    await quitarSalida(1).click();
    await page.waitForFunction(() => document.activeElement?.matches('#salida-editor-1 input[type=time]'));
    comprobar('Al quitar una fila intermedia, la siguiente conserva su hora y sus propios controles',
      dialogos === 4 && await hora(1).inputValue() === '13:20' &&
      !await filaUno.getByLabel('Buscar territorio por código', { exact: true }).isVisible());
    return { casos };
  } finally { await context.close(); }
}
