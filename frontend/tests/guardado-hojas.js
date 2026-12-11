// Playwright CLI: contexto autenticado uat_, exclusivamente .8.
// Crea borradores FICTICIOS; no publica ni altera cuentas.
async base => {
  const origin = 'http://127.0.0.8:18008';
  if (new URL(base.url()).origin !== origin) throw Error('Solo entorno ficticio .8');
  const context = await base.context().browser().newContext({ storageState: await base.context().storageState() });
  const page = await context.newPage(), casos = [];
  const comprobar = (nombre, condicion) => {
    if (!condicion) throw Error(nombre);
    casos.push(nombre);
  };
  page.on('dialog', dialog => dialog.accept());
  try {
    await page.clock.install({ time: new Date('2026-12-08T15:00:00Z') });
    await page.goto(origin);
    const sesion = await (await page.request.get(origin + '/api/sesion/')).json();
    if (!sesion.usuario?.nombre?.startsWith('uat_')) throw Error('Cuenta no ficticia');
    const csrf = (await context.cookies()).find(cookie => cookie.name === 'csrftoken')?.value;
    if (!csrf) throw Error('Falta CSRF');
    const headers = { 'X-CSRFToken': csrf };
    const get = async ruta => {
      const response = await page.request.get(origin + ruta);
      if (!response.ok()) throw Error('GET ' + response.status());
      return response.json();
    };
    const personas = (await get('/api/editores/reuniones/?tipo=publica')).personas.filter(p => p.activo);
    if (personas.length < 3) throw Error('Se requieren tres personas ficticias');
    const crear = async (titulo, partes) => {
      const response = await page.request.post(origin + '/api/editores/reuniones/', {
        headers, data: { fecha: '2026-12-13', hora: '10:00', tipo: 'publica', titulo,
          notas: 'Nota FICTICIA inicial', usa_imagenes: false, partes, apoyos: [], accion: 'borrador' },
      });
      if (response.status() !== 201) throw Error('Crear borrador ' + response.status());
      return response.json();
    };
    const abrir = async titulo => {
      await page.goto(origin + '/#reunion-publica');
      // El segundo programa se crea por API; recargar también si el hash no cambia.
      await page.reload();
      await page.locator('.programas-proximos article').filter({ hasText: titulo })
        .getByRole('button', { name: 'Editar', exact: true }).click();
      await page.getByRole('textbox', { name: 'Tema del discurso', exact: true }).waitFor();
    };
    const guardar = async () => {
      const respuesta = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().includes('/api/editores/reuniones/'));
      await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
      if ((await respuesta).status() !== 200) throw Error('Guardado rechazado');
      await page.getByText('Programa guardado correctamente.', { exact: false }).first().waitFor();
    };
    const tema = { seccion: 'Discurso público', titulo: 'Discurso FICTICIO', texto: 'Referencia FICTICIA',
      tipo_actividad: 'expositiva', duracion_minutos: 10, asignaciones: [] };

    const titulo = 'GUARDADO FICTICIO ' + Date.now();
    const nuevo = await crear(titulo, [tema]);
    await abrir(titulo);
    await page.getByRole('combobox', { name: 'Orador', exact: true }).fill(personas[0].nombre);
    await page.getByRole('option').filter({ hasText: personas[0].nombre }).first().click();
    await guardar();
    let documento = await get('/api/editores/reuniones/' + nuevo.id + '/');
    comprobar('Tema y orador se guardan en un único discurso', documento.partes.length === 1 && documento.partes[0].asignaciones.length === 1);
    comprobar('Un puesto nuevo se conserva sin exigir clasificación', documento.partes[0].asignaciones[0].requerido === null);
    const { id, version, estado, ...datos } = documento;
    const revision = await page.request.post(origin + '/api/editores/reuniones/previsualizar/', {
      headers, data: { ...datos, accion: 'previsualizar' },
    });
    if (!revision.ok()) throw Error('Vista previa ' + revision.status());
    comprobar('Sin actividad vacía que bloquee publicación', (await revision.json()).revision_publicacion.bloqueos.length === 0);
    comprobar('Vista previa no altera el borrador guardado', (await get('/api/editores/reuniones/' + id + '/')).version === version);

    const aliasTitulo = 'ALIAS FICTICIOS ' + Date.now();
    const original = await crear(aliasTitulo, [
      { ...tema, asignaciones: [{ rol: 'Conferenciante', persona: personas[0].id, requerido: true }] },
      { ...tema, seccion: 'Estudio', titulo: 'Estudio FICTICIO', tipo_actividad: 'estudio',
        asignaciones: [{ rol: 'Conductor del estudio', persona: personas[1].id, requerido: true }] },
    ]);
    await abrir(aliasTitulo);
    const orador = page.getByRole('combobox', { name: /^Conferenciante/ });
    comprobar('Orador existente reconocido', await orador.inputValue() === personas[0].nombre);
    comprobar('Conductor del estudio reconocido', await page.getByRole('combobox', { name: /^Conductor del estudio/ }).inputValue() === personas[1].nombre);
    await orador.fill(personas[2].nombre);
    await page.getByRole('option').filter({ hasText: personas[2].nombre }).first().click();
    await guardar();
    documento = await get('/api/editores/reuniones/' + original.id + '/');
    const puesto = documento.partes[0].asignaciones[0];
    comprobar('Sustituir conserva ID, función y clasificación', documento.partes.length === 2 &&
      documento.partes[0].asignaciones.length === 1 && puesto.id === original.partes[0].asignaciones[0].id &&
      puesto.rol === 'Conferenciante' && puesto.requerido === true && puesto.persona === personas[2].id);

    await page.getByRole('textbox', { name: 'Tema del discurso', exact: true }).fill('CAMBIO LOCAL FICTICIO');
    const { id: remotoId, version: remotoVersion, estado: remotoEstado, ...remoto } = documento;
    const cambioRemoto = await page.request.put(origin + '/api/editores/reuniones/' + remotoId + '/', {
      headers: { ...headers, 'If-Match': remotoVersion }, data: { ...remoto, notas: 'CAMBIO REMOTO FICTICIO', accion: 'borrador' },
    });
    if (cambioRemoto.status() !== 200) throw Error('Segundo editor ' + cambioRemoto.status());
    const conflicto = page.waitForResponse(r => r.request().method() === 'PUT' && r.url().endsWith('/api/editores/reuniones/' + remotoId + '/'));
    const catalogo = page.waitForResponse(r => r.request().method() === 'GET' && r.url().includes('/api/editores/reuniones/?tipo=publica'));
    await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click();
    comprobar('Servidor rechaza conflicto', (await conflicto).status() === 409);
    await catalogo;
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    await page.getByRole('alert').filter({ hasText: 'Otro editor' }).waitFor();
    comprobar('Conflicto permanece visible tras actualizar catálogo', true);
    comprobar('Conflicto conserva trabajo local', await page.getByRole('textbox', { name: 'Tema del discurso', exact: true }).inputValue() === 'CAMBIO LOCAL FICTICIO');
    await page.getByRole('button', { name: 'Descartar cambios', exact: true }).click();
    await page.waitForFunction(() => document.querySelector('input[aria-label="Tema del discurso"]')?.value === 'Discurso FICTICIO');
    documento = await get('/api/editores/reuniones/' + remotoId + '/');
    comprobar('Descartar recupera versión vigente sin sobrescribir al otro editor', documento.notas === 'CAMBIO REMOTO FICTICIO' && documento.partes[0].titulo === 'Discurso FICTICIO');
    return { casos };
  } finally { await context.close(); }
}
